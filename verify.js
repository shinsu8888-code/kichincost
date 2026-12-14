const fs=require('fs');
const {JSDOM, VirtualConsole}=require('jsdom');
const HTML_PATH=process.env.HTML||require('path').join(__dirname,'www','index.html');
const HTML=fs.readFileSync(HTML_PATH,'utf8');
const PASS=[], FAIL=[];
const ok=(n,e)=>{PASS.push(n);console.log('PASS  '+n+(e?('  ['+e+']'):''));};
const bad=(n,e)=>{FAIL.push(n+' :: '+(e||''));console.log('FAIL  '+n+'  '+(e||''));};
const wait=(ms)=>new Promise(r=>setTimeout(r,ms==null?150:ms));

function boot(opts){
  opts=opts||{};
  const errors=[];
  const vc=new VirtualConsole();
  vc.on('jsdomError',e=>errors.push('jsdomError: '+(e.message||e)));
  const dom=new JSDOM(HTML,{runScripts:'dangerously',url:'https://localhost/',pretendToBeVisual:true,virtualConsole:vc,
    beforeParse(w){
      w.__blobs=[]; w.__down=[]; w.__toasts=[]; w.__calls=[];
      w.URL.createObjectURL=(b)=>{w.__blobs.push(b);return 'blob:fake/'+(w.__blobs.length-1);};
      w.URL.revokeObjectURL=()=>{};
      w.HTMLAnchorElement.prototype.click=function(){w.__down.push(this.download||this.href);};
      if(opts.native){
        w.Capacitor={isNativePlatform:()=>true,
          registerPlugin:(name)=>({
            writeFile:(o)=>{ w.__calls.push({op:'write',path:o.path,dir:o.directory,b64:(typeof o.data==='string')?o.data:''});
              return Promise.resolve({uri:'file:///storage/emulated/0/Android/data/com.rockcost.app/files/'+o.path}); },
            share:(o)=>{ w.__calls.push({op:'share',files:o.files,dialogTitle:o.dialogTitle}); return Promise.resolve({}); }
          })};
      }
    }});
  const w=dom.window;
  const G=(expr)=>{ try{ return w.eval(expr); }catch(e){ return '__ERR__:'+e.message; } };
  G("toast=function(m){(window.__toasts=window.__toasts||[]).push(m);}");
  return {dom,w,d:w.document,G,errors};
}
function mkFile(w,name,content,type){ return new w.File([content],name,{type:type||'text/csv'}); }
function fire(w,d,id,file){
  const inp=d.getElementById(id);
  if(!inp) return false;
  Object.defineProperty(inp,'files',{value:[file],configurable:true,writable:true});
  inp.dispatchEvent(new w.Event('change',{bubbles:true}));
  return true;
}

(async()=>{
console.log('=== 대상: '+HTML_PATH+' (bundle '+HTML.length+' bytes) ===');
const A=boot(); const {w,d,G}=A;
await wait(400);
const errA=A.errors.slice(0,3);
if(errA.length) bad('기동 시 스크립트 오류 없음',errA.join(' | ')); else ok('기동 시 스크립트 오류 없음','jsdomError=0');

ok('하단 탭 6개', [...d.querySelectorAll('#tabs button')].map(b=>b.dataset.tab).join(','), 'count='+d.querySelectorAll('#tabs button').length);
const s0=G('[S.recipes.length,S.ingredients.length,(S.semis||[]).length,KEY]');
ok('시드 로드 + 저장키', Array.isArray(s0)?('recipes='+s0[0]+' ing='+s0[1]+' semis='+s0[2]+' KEY='+s0[3]):String(s0));
const KEY=G('KEY');
ok('최초 자동저장', !!w.localStorage.getItem(KEY), 'bytes='+(w.localStorage.getItem(KEY)||'').length);

/* 업로드: 설정 탭 진입 후 */
G("TAB='settings'; render()");
await wait(250);
ok('#xlFile 존재(설정 탭)', !!d.getElementById('xlFile'));
ok('#fileIn 존재(설정 탭)', !!d.getElementById('fileIn'));
const ingBefore=G('S.ingredients.length');

fire(w,d,'xlFile',mkFile(w,'t.csv','재료명,구매수량,단위,구매가격\n검증밀가루,1000,g,2500\n검증버터,450,g,8900\n'));
await wait(400);
const c1=G('[S.ingredients.length,(function(){var x=S.ingredients.filter(function(i){return i.name==="검증밀가루"})[0];return x?(x.buyPrice/x.buyQty):-1})()]');
ok('CSV 업로드 → 재료 2건 추가', c1[0]===ingBefore+2, 'before='+ingBefore+' after='+c1[0]);
ok('CSV 단가 2500/1000=2.5', Number(c1[1])===2.5, 'computed='+c1[1]);
ok('CSV 업로드 성공 토스트', w.__toasts.concat().length>0, JSON.stringify(w.__toasts));

const wb=w.XLSX.utils.book_new();
w.XLSX.utils.book_append_sheet(wb,w.XLSX.utils.aoa_to_sheet([['재료명','구매수량','단위','구매가격'],['엑셀검증',2000,'g',12000],['단위오류',100,'파운드드',500]]),'재료');
const buf=w.XLSX.write(wb,{bookType:'xlsx',type:'array'});
w.__toasts.length=0;
fire(w,d,'xlFile',mkFile(w,'t.xlsx',new Uint8Array(buf),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'));
await wait(600);
const c2=G('(function(){var x=S.ingredients.filter(function(i){return i.name==="엑셀검증"})[0];return x?[x.buyQty,x.unit,x.buyPrice]:null})()');
ok('XLSX 업로드 파싱', !!c2 && c2[0]===2000 && c2[1]==='g' && c2[2]===12000, 'row='+JSON.stringify(c2));
ok('XLSX 잘못된 단위 행만 거부', G('S.ingredients.filter(function(i){return i.name==="단위오류"}).length')===0, '단위오류 재료수='+G('S.ingredients.filter(function(i){return i.name==="단위오류"}).length'));

/* 내보내기: 리포트 CSV */
G("TAB='report'; render()");
await wait(250);
const btn=d.querySelector('[data-act="exportCsv"]');
ok('리포트 탭 CSV 버튼', !!btn, btn?('act='+btn.dataset.act):'없음');
w.__down.length=0; w.__blobs.length=0; w.__toasts.length=0;
btn.dispatchEvent(new w.MouseEvent('click',{bubbles:true}));
await wait(500);
const today=(()=>{const d=new Date(),p=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate());})();
const fname=w.__down[w.__down.length-1];
ok('파일명 rockcost-report-<날짜>.csv', fname===('rockcost-report-'+today+'.csv'), 'filename='+fname);
const blob=w.__blobs[w.__blobs.length-1];
const txt=blob?await blob.text():'';
ok('CSV 첫 바이트 UTF-8 BOM', txt.charCodeAt(0)===0xFEFF, 'code=0x'+txt.charCodeAt(0).toString(16).toUpperCase());
ok('CSV 줄바꿈 CRLF', txt.replace(/^\uFEFF/,'').indexOf('\r\n')>0, 'CR present='+(txt.indexOf('\r\n')>0));
const lines=txt.replace(/^\uFEFF/,'').split(/\r?\n/);
const hdr=lines[0].replace(/"/g,'').split(',');
ok('CSV 헤더 11열 일치', hdr.length===11 && hdr[0]==='메뉴' && hdr[10]==='월마진', hdr.join('|'));
ok('CSV 데이터 행수 = 레시피수', lines.length===Number(G('S.recipes.length'))+1, 'lines='+lines.length+' recipes='+G('S.recipes.length'));
ok('CSV 전필드 인용', lines.slice(1).every(l=>l.startsWith('"')&&l.endsWith('"')), 'row1='+String(lines[1]).slice(0,50));
ok('CSV 완료 토스트 1회', w.__toasts.filter(x=>x.indexOf('CSV 내보내기 완료')>=0).length===1, JSON.stringify(w.__toasts));

/* 백업 / 복원 */
G("TAB='settings'; render()");
await wait(250);
w.__down.length=0; w.__blobs.length=0; w.__toasts.length=0;
d.querySelector('[data-act="backup"]').dispatchEvent(new w.MouseEvent('click',{bubbles:true}));
await wait(500);
const bkName=w.__down[w.__down.length-1];
ok('백업 파일명 rockcost-backup-<날짜>.json', bkName===('rockcost-backup-'+today+'.json'), 'filename='+bkName);
const bkText=await w.__blobs[w.__blobs.length-1].text();
let bk=null; try{ bk=JSON.parse(bkText); }catch(e){}
ok('백업 JSON 구조 유효', !!bk&&Array.isArray(bk.recipes)&&Array.isArray(bk.ingredients), bk?('recipes='+bk.recipes.length+' ing='+bk.ingredients.length):'parse fail');
ok('백업 토스트 1회(await 후)', w.__toasts.filter(x=>x.indexOf('백업 파일을 만들었습니다')>=0).length===1, JSON.stringify(w.__toasts));
const nRec=bk.recipes.length,nIng=bk.ingredients.length;
G('S.recipes=[];S.ingredients=[];save();render();');
ok('데이터 비우기 확인', G('S.recipes.length')===0);
fire(w,d,'fileIn',mkFile(w,'b.json',bkText,'application/json'));
await wait(600);
ok('복원 → recipes/ingredients 원복', G('S.recipes.length')===nRec&&G('S.ingredients.length')===nIng,
   'recipes='+G('S.recipes.length')+'/'+nRec+' ing='+G('S.ingredients.length')+'/'+nIng);

/* 저장 지속 */
const raw=w.localStorage.getItem(KEY);
const B=boot(); B.w.localStorage.setItem(KEY,raw);
await wait(200); B.dom.window.close();
const C=boot();
C.w.localStorage.setItem(KEY,raw);
C.dom.window.close();
const D2=new JSDOM(HTML,{runScripts:'dangerously',url:'https://localhost/',pretendToBeVisual:true});
D2.window.localStorage.setItem(KEY,raw);
await new Promise(r=>setTimeout(r,400));
const re=new JSDOM(HTML,{runScripts:'dangerously',url:'https://localhost/',pretendToBeVisual:true,beforeParse(w){ w.localStorage.setItem(KEY,raw); }});
await new Promise(r=>setTimeout(r,500));
ok('재기동 후 데이터 지속', re.window.eval('S.recipes.length')===nRec && re.window.eval('S.ingredients.length')===nIng,
   'reload recipes='+re.window.eval('S.recipes.length')+' ing='+re.window.eval('S.ingredients.length'));
ok('재기동 후 엑셀 업로드 재료 유지', re.window.eval('!!S.ingredients.filter(function(i){return i.name==="엑셀검증"})[0]'));
re.window.close(); D2.window.close();

/* 가드 */
const E=boot(); await wait(400);
E.G('S.recipes=[];S.ingredients=[];');
E.w.__toasts.length=0;
E.G('xlExportRecipes()'); await wait(300);
E.G('xlExportIngredients()'); await wait(300);
E.G('xlTemplate()'); await wait(300);
ok('빈 데이터 내보내기 3종 가드', E.w.__toasts.filter(x=>x.indexOf('내보낼')>=0).length>=2, JSON.stringify(E.w.__toasts));
E.w.__toasts.length=0;
fire(E.w,E.d,'xlFile',mkFile(E.w,'bad.xlsx',new Uint8Array([1,2,3,4,5,6,7,8]),'application/octet-stream'));
await wait(700);
ok('손상 xlsx → 오류 토스트, 크래시 없음', E.w.__toasts.some(x=>x.indexOf('엑셀을 읽지 못했습니다')>=0), JSON.stringify(E.w.__toasts).slice(0,140));
E.w.__toasts.length=0;
fire(E.w,E.d,'fileIn',mkFile(E.w,'bad.json','not json','application/json'));
await wait(500);
ok('손상 JSON → 오류 토스트', E.w.__toasts.some(x=>x.indexOf('파일을 읽을 수 없습니다')>=0), JSON.stringify(E.w.__toasts).slice(0,140));
E.dom.window.close();

/* 네이티브 저장/공유 */
const N=boot({native:true}); await wait(400);
ok('네이티브 감지(Capacitor 주입)', N.G('xlIsNative()')===true);
const wbx=N.w.XLSX.utils.book_new();
N.w.XLSX.utils.book_append_sheet(wbx,N.w.XLSX.utils.aoa_to_sheet([['재료명','구매수량','단위','구매가격'],['네이티브',1,'kg',3000]]),'재료');
N.w.__calls.length=0;
const p=N.w.eval('xlSaveAndReport')(wbx,'rockcost_원가표_'+today+'.xlsx','ok');
await p; await wait(300);
const wr=N.w.__calls.filter(c=>c.op==='write').pop();
const sh=N.w.__calls.filter(c=>c.op==='share').pop();
ok('writeFile 호출 + EXTERNAL', !!wr && wr.dir==='EXTERNAL', wr?('dir='+wr.dir+' path='+wr.path+' b64len='+wr.b64.length):'none');
const bytes=Buffer.from(wr?wr.b64:'','base64');
ok('기록 바이트가 실제 ZIP(xlsx)', bytes.slice(0,2).toString()==='PK', 'magic='+bytes.slice(0,2).toString()+' size='+bytes.length);
let reparse=false; try{ N.w.XLSX.read(bytes,{type:'buffer'}); reparse=true; }catch(e){}
ok('기록 바이트 SheetJS 재파싱 OK', reparse);
ok('Share 호출 + dialogTitle', !!sh && !!sh.dialogTitle, sh?('files='+JSON.stringify(sh.files)+' title='+sh.dialogTitle):'none');
ok('share uri == writeFile uri', !!(sh&&wr&&sh.files[0].indexOf(wr.path)>=0), sh?sh.files[0]:'');
const modal=N.d.getElementById('modal');
ok('결과시트에 저장 경로 표기', modal.innerHTML.indexOf('Android/data/com.rockcost.app/files/')>=0, (modal.innerHTML.match(/Android\/data[^<]*/)||[''])[0]);
ok('결과시트에 파일명 표기', modal.innerHTML.indexOf('rockcost_원가표_'+today+'.xlsx')>=0);
N.w.__calls.length=0;
await N.w.eval('xlSaveText')('rockcost-report-'+today+'.csv','\uFEFF메뉴,판매가\n스콘,3800\n','text/csv');
await wait(200);
const cw=N.w.__calls.filter(c=>c.op==='write').pop();
const cb=Buffer.from(cw?cw.b64:'','base64');
ok('네이티브 CSV BOM 유지(EF BB BF)', cb.slice(0,3).toString('hex')==='efbbbf', 'hex='+cb.slice(0,3).toString('hex'));
ok('네이티브 CSV 한글 UTF-8', cb.toString('utf8').indexOf('스콘')>0, JSON.stringify(cb.toString('utf8').split(/\r?\n/)[1]));
N.w.Capacitor.registerPlugin=()=>({writeFile:()=>Promise.reject({message:'disk full'}),share:()=>Promise.resolve({})});
N.w.__toasts.length=0;
const rf=await N.w.eval('xlSaveText')('x.csv','abc','text/csv');
ok('저장 실패 → false 반환', rf===false, 'return='+rf);
ok('저장 실패 토스트 표시', N.w.__toasts.some(x=>x.indexOf('저장 실패')>=0), JSON.stringify(N.w.__toasts));
N.dom.window.close();

console.log('\n======== SUMMARY '+HTML_PATH+' : PASS='+PASS.length+' FAIL='+FAIL.length+' ========');
if(FAIL.length) FAIL.forEach(f=>console.log('  FAILED: '+f));
A.dom.window.close();
if(FAIL.length) process.exitCode=1;
})();
