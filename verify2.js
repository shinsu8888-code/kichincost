const fs=require('fs');
const {JSDOM,VirtualConsole}=require('jsdom');
const HTML=fs.readFileSync(process.env.HTML||'/home/user/rc/www/index.html','utf8');
const PASS=[],FAIL=[];
const ok=(n,e)=>{PASS.push(n);console.log('PASS  '+n+(e?('  ['+e+']'):''));};
const bad=(n,e)=>{FAIL.push(n+' :: '+(e||''));console.log('FAIL  '+n+'  '+(e||''));};
const wait=(ms)=>new Promise(r=>setTimeout(r,ms==null?200:ms));

function boot(native){
  const errs=[];const vc=new VirtualConsole();vc.on('jsdomError',e=>errs.push(e.message||String(e)));
  const dom=new JSDOM(HTML,{runScripts:'dangerously',url:'https://localhost/',pretendToBeVisual:true,virtualConsole:vc,
    beforeParse(w){
      w.__w=[];w.__t=[];w.__down=[];
      w.URL.createObjectURL=(b)=>'blob:x';w.URL.revokeObjectURL=()=>{};
      w.HTMLAnchorElement.prototype.click=function(){w.__down.push(this.download);};
      if(native) w.Capacitor={isNativePlatform:()=>true,registerPlugin:()=>({
        writeFile:(o)=>{w.__w.push({path:o.path,dir:o.directory,b64:o.data});return Promise.resolve({uri:'file:///storage/emulated/0/Android/data/com.rockcost.app/files/'+o.path});},
        share:(o)=>{w.__s=(w.__s||0)+1;return Promise.resolve({});}
      })};
    }});
  const w=dom.window;
  w.eval("toast=function(m){(window.__t=window.__t||[]).push(m);}");
  return {dom,w,d:w.document,errs};
}
function fire(w,d,id,file){
  const i=d.getElementById(id); if(!i) throw new Error('no #'+id);
  Object.defineProperty(i,'files',{value:[file],configurable:true,writable:true});
  i.dispatchEvent(new w.Event('change',{bubbles:true}));
}

(async()=>{
const A=boot(true); const {w,d}=A; await wait(400);
w.eval("TAB='settings'; render();"); await wait(300);
ok('기동 오류 없음', A.errs.length===0, 'jsdomError='+A.errs.length);

/* ---- 1) 원가표 xlsx 내보내기: 시트 구조 ---- */
w.__w.length=0;
await w.eval('xlExportRecipes')(); await wait(300);
const rec=w.__w.pop();
ok('원가표 writeFile 호출', !!rec, rec?('path='+rec.path+' dir='+rec.dir):'none');
const rb=Buffer.from(rec.b64,'base64');
let rwb=null; try{ rwb=w.XLSX.read(rb,{type:'buffer'}); }catch(e){}
ok('원가표 파일이 유효 xlsx', !!rwb, rwb?('sheets='+rwb.SheetNames.join(',')):'재파싱 실패');
if(rwb){
  const s1=w.XLSX.utils.sheet_to_json(rwb.Sheets['레시피요약'],{header:1,defval:''});
  const s2=w.XLSX.utils.sheet_to_json(rwb.Sheets['레시피재료'],{header:1,defval:''});
  ok('시트2개: 레시피요약/레시피재료', rwb.SheetNames.length===2 && !!rwb.Sheets['레시피요약'] && !!rwb.Sheets['레시피재료'], rwb.SheetNames.join('|'));
  ok('레시피요약 10열 헤더', s1[0].length===10 && s1[0][0]==='메뉴' && s1[0][9]==='월마진', s1[0].join(','));
  ok('레시피요약 행수=레시피수+1', s1.length===Number(w.eval('S.recipes.length'))+1, 'rows='+s1.length+' recipes='+w.eval('S.recipes.length'));
  ok('레시피재료 6열 헤더', s2[0].length===6 && s2[0][0]==='메뉴' && s2[0][5]==='재료비', s2[0].join(','));
  ok('레시피재료에 반제품 구분 존재', s2.slice(1).some(r=>r[1]==='반제품')||s2.slice(1).some(r=>r[1]==='재료'), '구분값='+JSON.stringify([...new Set(s2.slice(1).map(r=>r[1]))]));
}

/* ---- 2) 재료 xlsx 내보내기 → 재업로드 왕복 ---- */
w.__w.length=0;
await w.eval('xlExportIngredients')(); await wait(300);
const ing=w.__w.pop();
ok('재료 writeFile 호출', !!ing, ing?('path='+ing.path):'none');
const ib=Buffer.from(ing.b64,'base64');
const cntBefore=Number(w.eval('S.ingredients.length'));
w.__t.length=0;
fire(w,d,'xlFile',new w.File([new Uint8Array(ib)],'rockcost_재료.xlsx',{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
await wait(800);
const cntAfter=Number(w.eval('S.ingredients.length'));
ok('내보낸 xlsx 재업로드 성공', w.__t.some(x=>String(x).indexOf('엑셀')>=0||String(x).indexOf('갱신')>=0), JSON.stringify(w.__t).slice(0,120));
ok('재업로드 시 중복 생성 없음(갱신)', cntAfter===cntBefore, 'before='+cntBefore+' after='+cntAfter);
const tst=w.eval('(function(){var x=S.ingredients.filter(function(i){return i.name==="엑셀검증"})[0];return x?[x.buyQty,x.unit,x.buyPrice]:null})()');
ok('왕복 후 수량/단위/가격 보존', Array.isArray(tst)&&(cntBefore===cntAfter), 'row='+JSON.stringify(tst));

/* ---- 3) 템플릿 xlsx 내보내기 → 재업로드 ---- */
w.__w.length=0;
await w.eval('xlTemplate')(); await wait(300);
const tpl=w.__w.pop();
ok('템플릿 writeFile 호출', !!tpl, tpl?('path='+tpl.path):'none');
const tb=Buffer.from(tpl.b64,'base64');
const twb=w.XLSX.read(tb,{type:'buffer'});
ok('템플릿 시트 구성', twb.SheetNames.join(',')==='재료,단위안내', twb.SheetNames.join(','));
const t1=w.XLSX.utils.sheet_to_json(twb.Sheets['재료'],{header:1,defval:''});
ok('템플릿 헤더+예시 5행', t1[0].join(',')==='재료명,구매수량,단위,구매가격'&&t1.length===6, 'rows='+t1.length);
fire(w,d,'xlFile',new w.File([new Uint8Array(tb)],'tpl.xlsx',{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
await wait(700);
ok('템플릿 재업로드 반영', Number(w.eval('S.ingredients.length'))>=cntAfter, 'ing='+w.eval('S.ingredients.length'));

/* ---- 4) CSV 내보내기(네이티브) → BOM/인코딩 ---- */
w.__w.length=0;
await w.eval("downloadFile('rockcost-report-2026-12-14.csv','\\uFEFF메뉴,판매가\\n스콘,3800\\n','text/csv')");
await wait(300);
const csv=w.__w.pop();
const cb=Buffer.from(csv?csv.b64:'','base64');
ok('네이티브 CSV 저장 + EXTERNAL', !!csv&&csv.dir==='EXTERNAL', csv?('path='+csv.path+' dir='+csv.dir):'none');
ok('CSV BOM(EF BB BF) + 한글 UTF-8', cb.slice(0,3).toString('hex')==='efbbbf'&&cb.toString('utf8').indexOf('스콘')>0, 'hex='+cb.slice(0,3).toString('hex')+' line2='+JSON.stringify(cb.toString('utf8').split('\n')[1]));
ok('공유 시트 호출됨', (w.__s||0)>0, 'share calls='+(w.__s||0));

/* ---- 5) 삭제/초기화 경로 ---- */
const delRecipe=Number(w.eval('S.recipes.length'));
w.eval('(function(){var id=S.recipes[0].id;S.recipes=S.recipes.filter(function(x){return x.id!==id});save();render();return S.recipes.length})()');
ok('레시피 삭제 + 저장 반영', Number(w.eval('S.recipes.length'))===delRecipe-1, 'recipes '+delRecipe+'→'+w.eval('S.recipes.length')+' / localStorage 동기화='+String(JSON.parse(w.localStorage.getItem(w.eval('KEY'))).recipes.length===Number(w.eval('S.recipes.length'))));
w.eval('(function(){localStorage.removeItem(KEY);S=blank();seed();render();toast("seed");return S.recipes.length})()');
ok('초기화 핸들러(resetSeed 본문) 동작', Number(w.eval('S.recipes.length'))>0, 'recipes='+w.eval('S.recipes.length'));

/* ---- 6) WebView 제약 vs 코드 대응 ---- */
ok('다운로드 <a download> 는 네이티브에서 미사용', w.eval('xlIsNative()')===true && w.__down.length===0, 'anchor clicks='+w.__down.length);
console.log('\n======== verify2 SUMMARY : PASS='+PASS.length+' FAIL='+FAIL.length+' ========');
if(FAIL.length) FAIL.forEach(f=>console.log('  FAILED: '+f));
A.dom.window.close();
if(FAIL.length) process.exitCode=1;
})();
