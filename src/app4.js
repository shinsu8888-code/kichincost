/* ===== rockcost · Excel 재료 일괄 입력 / 내보내기 ===== */
function xlHas(){ return typeof window!=='undefined' && window.XLSX && window.XLSX.utils; }
function r2(v){ return Math.round(((+v)||0)*100)/100; }
const XL_HDR={
  name:['재료명','재료','이름','품목','name','ingredient'],
  qty:['구매수량','수량','구매량','qty','quantity','amount'],
  unit:['단위','unit','uom'],
  price:['구매가격','가격','단가','금액','price','cost']
};
function xn(s){ return String(s==null?'':s).replace(/[\s()\[\]_.]/g,'').toLowerCase(); }
function xlUnits(){
  const m={};
  Object.keys(UNITS).forEach(k=>{ m[xn(k)]=k; m[xn(UNITS[k].label)]=k; });
  const extra={'그램':'g','킬로그램':'kg','킬로':'kg','밀리리터':'ml','리터':'L','개':'ea','입':'ea',
    '팩':'pack','봉지':'bag','봉':'bag','병':'bottle','박스':'box','롤':'roll',
    '온스':'oz','파운드':'lb','작은술':'tsp','티스푼':'tsp','큰술':'tbsp','테이블스푼':'tbsp','컵':'cup'};
  Object.keys(extra).forEach(k=>{ m[xn(k)]=extra[k]; });
  return m;
}

/* ---------- csv helpers ---------- */
function csvCell(v){ const s=String(v==null?'':v); return /[",\n\r]/.test(s)? '"'+s.replace(/"/g,'""')+'"' : s; }
function dlCsv(name,rows){ downloadFile(name,'\ufeff'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n'),'text/csv'); }
function parseCsv(text){
  const out=[]; let row=[],cur='',q=false;
  text=String(text).replace(/^\ufeff/,'');
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(q){ if(c==='"'){ if(text[i+1]==='"'){cur+='"';i++;} else q=false; } else cur+=c; }
    else if(c==='"') q=true;
    else if(c===','){ row.push(cur); cur=''; }
    else if(c==='\n'){ row.push(cur); out.push(row); row=[]; cur=''; }
    else if(c==='\r'){ /* skip */ }
    else cur+=c;
  }
  if(cur!==''||row.length){ row.push(cur); out.push(row); }
  return out;
}

/* ---------- template ---------- */
async function xlTemplate(){
  const rows=[['재료명','구매수량','단위','구매가격'],
    ['밀가루(중력분)',1,'kg',2200],
    ['무염버터',450,'g',8900],
    ['우유',1,'L',2800],
    ['달걀',30,'ea',7500],
    ['생크림',1,'L',5200]];
  if(!xlHas()){ dlCsv('rockcost_재료_템플릿.csv',rows); toast('CSV 템플릿을 내려받았습니다'); return; }
  const X=window.XLSX, wb=X.utils.book_new();
  const ws=X.utils.aoa_to_sheet(rows);
  ws['!cols']=[{wch:24},{wch:10},{wch:9},{wch:12}];
  X.utils.book_append_sheet(wb,ws,'재료');
  const g=[['단위코드','의미']].concat(Object.keys(UNITS).map(k=>[k,UNITS[k].label]));
  const gs=X.utils.aoa_to_sheet(g); gs['!cols']=[{wch:12},{wch:16}];
  X.utils.book_append_sheet(wb,gs,'단위안내');
  await xlSaveAndReport(wb,'rockcost_재료_템플릿.xlsx','엑셀 템플릿을 내려받았습니다');
}

/* ---------- export ingredients ---------- */
async function xlExportIngredients(){
  const rows=[['재료명','구매수량','단위','구매가격','단위원가']];
  S.ingredients.slice().sort((a,b)=>a.name.localeCompare(b.name,'ko')).forEach(i=>{
    rows.push([i.name,num(i.buyQty),i.unit,num(i.buyPrice),r2(ingBaseCost(i))]);
  });
  if(rows.length===1){ toast('내보낼 재료가 없습니다'); return; }
  if(!xlHas()){ dlCsv('rockcost_재료_'+today()+'.csv',rows); toast('CSV로 내보냈습니다'); return; }
  const X=window.XLSX, wb=X.utils.book_new();
  const ws=X.utils.aoa_to_sheet(rows); ws['!cols']=[{wch:24},{wch:10},{wch:9},{wch:12},{wch:12}];
  X.utils.book_append_sheet(wb,ws,'재료');
  await xlSaveAndReport(wb,'rockcost_재료_'+today()+'.xlsx','엑셀로 내보냈습니다');
}

/* ---------- export recipes ---------- */
async function xlExportRecipes(){
  if(!S.recipes.length){ toast('내보낼 레시피가 없습니다'); return; }
  const s1=[['메뉴','폴더','생산량','개당원가','판매가','원가율%','개당마진','월판매량','월매출','월마진']];
  S.recipes.forEach(r=>{
    const e=econ(r), q=num(r.monthlyQty);
    s1.push([r.name,r.folder||'',num(r.outputQty),r2(e.cost),num(r.price),r2(e.cr),r2(e.margin),q,r2(e.net*q),r2(e.margin*q)]);
  });
  const s2=[['메뉴','구분','재료','사용량','단위','재료비']];
  S.recipes.forEach(r=>{
    (r.ingredients||[]).forEach(l=>{
      const ref=refOf(l); if(!ref) return;
      const isSemi=l.refType==='semi';
      const u=UNITS[l.unit||(isSemi?ref.outputUnit:ref.unit)]||UNITS.g;
      s2.push([r.name,isSemi?'반제품':'재료',ref.name,r2(num(l.qty)),u.label,r2(lineCost(l))]);
    });
  });
  if(!xlHas()){ dlCsv('rockcost_원가표_'+today()+'.csv',s1); toast('CSV로 내보냈습니다'); return; }
  const X=window.XLSX, wb=X.utils.book_new();
  const w1=X.utils.aoa_to_sheet(s1); w1['!cols']=[{wch:20},{wch:12},{wch:9},{wch:11},{wch:10},{wch:9},{wch:11},{wch:10},{wch:12},{wch:12}];
  X.utils.book_append_sheet(wb,w1,'레시피요약');
  const w2=X.utils.aoa_to_sheet(s2); w2['!cols']=[{wch:20},{wch:9},{wch:22},{wch:9},{wch:8},{wch:11}];
  X.utils.book_append_sheet(wb,w2,'레시피재료');
  await xlSaveAndReport(wb,'rockcost_원가표_'+today()+'.xlsx','원가표를 내보냈습니다');
}

/* ---------- import ---------- */
function xlParseAoa(aoa){
  if(!aoa || !aoa.length) return {fatal:'파일이 비어 있습니다'};
  let hi=-1, map={};
  for(let r=0;r<Math.min(aoa.length,8);r++){
    const row=aoa[r]||[], tmp={}; let hits=0;
    row.forEach((c,ci)=>{
      const n=xn(c); if(!n) return;
      Object.keys(XL_HDR).forEach(k=>{
        if(tmp[k]==null && XL_HDR[k].some(a=>xn(a)===n)){ tmp[k]=ci; hits++; }
      });
    });
    if(tmp.name!=null && tmp.unit!=null && hits>=2){ hi=r; map=tmp; break; }
  }
  if(hi<0) return {fatal:'헤더를 찾지 못했습니다. 1행에 재료명 / 구매수량 / 단위 / 구매가격 을 넣어 주세요.'};
  const um=xlUnits(), ok=[], errs=[];
  for(let r=hi+1;r<aoa.length;r++){
    const row=aoa[r]||[];
    const name=String(row[map.name]==null?'':row[map.name]).trim();
    const uk=String(row[map.unit]==null?'':row[map.unit]).trim();
    const qty=num(row[map.qty]);
    const price=map.price!=null?num(row[map.price]):0;
    const rawQ=(row[map.qty]==null?'':String(row[map.qty]).trim());
    if(!name && !uk && !rawQ && !price) continue;
    if(!name){ errs.push({row:r+1,msg:'재료명이 비어 있습니다'}); continue; }
    if(!(qty>0)){ errs.push({row:r+1,msg:'구매수량이 0이거나 비어 있습니다'}); continue; }
    const unit=um[xn(uk)];
    if(!unit || !UNITS[unit]){ errs.push({row:r+1,msg:'단위 "'+uk+'" 를 알 수 없습니다'}); continue; }
    if(price<0){ errs.push({row:r+1,msg:'구매가격이 음수입니다'}); continue; }
    ok.push({name:name,qty:qty,unit:unit,price:price});
  }
  return {ok:ok,errs:errs,headerRow:hi+1};
}

function xlApply(parsed){
  if(parsed.fatal){ xlReport(0,0,[{row:'-',msg:parsed.fatal}]); return; }
  let add=0, upd=0;
  parsed.ok.forEach(it=>{
    const ex=S.ingredients.filter(i=>xn(i.name)===xn(it.name))[0];
    if(ex){
      if(num(ex.buyPrice)!==it.price){
        ex.history=(ex.history||[]).concat([{d:today(),q:it.qty,p:it.price}]);
      }
      ex.buyQty=it.qty; ex.unit=it.unit; ex.buyPrice=it.price; upd++;
    } else {
      S.ingredients.push({id:uid(),name:it.name,buyQty:it.qty,unit:it.unit,buyPrice:it.price,
        history:[{d:today(),q:it.qty,p:it.price}]}); add++;
    }
  });
  save();
  xlReport(add,upd,parsed.errs);
  if($('#ilist')) renderIngList();
  if($('#view') && TAB==='report') render();
}

function xlReport(add,upd,errs){
  errs=errs||[];
  let h='<div class="card">'+
    '<div class="row"><span class="pill good">새로 추가 '+add+'</span>'+
    '<span class="pill acc">단가 갱신 '+upd+'</span>'+
    '<span class="pill '+(errs.length?'bad':'good')+'">건너뜀 '+errs.length+'</span></div>';
  if(errs.length){
    h+='<div class="sep"></div><table><thead><tr><th>행</th><th>이유</th></tr></thead><tbody>'+
      errs.slice(0,60).map(e=>'<tr><td>'+esc(e.row)+'</td><td style="text-align:left">'+esc(e.msg)+'</td></tr>').join('')+
      '</tbody></table>';
    if(errs.length>60) h+='<div class="muted" style="margin-top:8px">외 '+(errs.length-60)+'건 더 있습니다.</div>';
    h+='<div class="muted" style="margin-top:10px">잘못된 행은 저장되지 않았습니다. 엑셀에서 고쳐 다시 올리면 됩니다.</div>';
  }
  h+='</div><div class="note" style="margin-top:10px">같은 이름의 재료는 새로 만들지 않고 수량·단위·가격만 갱신하며, 가격이 바뀌면 이력에 남습니다.</div>'+
     '<button class="btn wide" style="margin-top:12px" data-act="closeSheet">확인</button>';
  openSheet('엑셀 가져오기 결과', h, '');
}

function xlHandleFile(f){
  const nm=(f.name||'').toLowerCase();
  if(/\.csv$/.test(nm)){
    const rd=new FileReader();
    rd.onload=function(){
      try{ xlApply(xlParseAoa(parseCsv(String(rd.result)))); }
      catch(e){ toast('CSV를 읽지 못했습니다'); }
    };
    rd.readAsText(f);
    return;
  }
  if(!xlHas()){ toast('엑셀 엔진이 없어 CSV만 읽을 수 있습니다'); return; }
  const rd=new FileReader();
  rd.onload=function(){
    try{
      const X=window.XLSX;
      const wb=X.read(new Uint8Array(rd.result),{type:'array'});
      const ws=wb.Sheets[wb.SheetNames[0]];
      const aoa=X.utils.sheet_to_json(ws,{header:1,blankrows:false,defval:''});
      xlApply(xlParseAoa(aoa));
    }catch(e){ toast('엑셀을 읽지 못했습니다: '+(e&&e.message?e.message:'')); }
  };
  rd.readAsArrayBuffer(f);
}

/* ---------- settings section + wiring ---------- */
function xlSection(){
  return '<h2 class="sec">엑셀 · 재료 일괄 입력</h2><div class="card">'+
    '<div class="row"><div><div style="font-weight:600">재료 템플릿 받기</div>'+
      '<div class="muted">재료명 · 구매수량 · 단위 · 구매가격</div></div>'+
      '<button class="btn ghost sm" data-xl="tpl">템플릿</button></div>'+
    '<div class="sep"></div>'+
    '<div class="row"><div><div style="font-weight:600">엑셀 올려서 재료 넣기</div>'+
      '<div class="muted">같은 이름은 단가만 갱신</div></div>'+
      '<button class="btn sm" data-xl="pick">엑셀 올리기</button></div>'+
    '<div class="sep"></div>'+
    '<div class="row"><div><div style="font-weight:600">재료 목록 엑셀 내보내기</div>'+
      '<div class="muted">단위원가 포함</div></div>'+
      '<button class="btn ghost sm" data-xl="exp">내보내기</button></div>'+
    '<div class="sep"></div>'+
    '<div class="row"><div><div style="font-weight:600">원가표 엑셀 내보내기</div>'+
      '<div class="muted">레시피 요약 + 재료 상세</div></div>'+
      '<button class="btn ghost sm" data-xl="repx">내보내기</button></div>'+
    '<input type="file" id="xlFile" accept=".xlsx,.xls,.csv" style="display:none">'+
    '<div class="muted" style="margin-top:10px">'+(xlHas()?'엑셀 엔진 준비됨 (.xlsx 직접 읽기/쓰기)':'엑셀 엔진 없음 → CSV로 대체')+'</div>'+
  '</div>';
}

(function(){
  var orig=viewSettings;
  viewSettings=function(){
    var h=orig();
    var anchor='<h2 class="sec">\uc774 \uc571\uc5d0 \ub300\ud574</h2>';
    if(h.indexOf(anchor)>=0) h=h.replace(anchor, xlSection()+anchor);
    return h;
  };
})();

document.addEventListener('click',function(ev){
  const t=ev.target, el=(t&&t.closest)?t.closest('[data-xl]'):null;
  if(!el) return;
  const a=el.dataset.xl;
  if(a==='tpl') xlTemplate();
  else if(a==='pick'){ const f=$('#xlFile'); if(f) f.click(); }
  else if(a==='exp') xlExportIngredients();
  else if(a==='repx') xlExportRecipes();
});

document.addEventListener('change',function(ev){
  if(ev.target && ev.target.id==='xlFile'){
    const f=ev.target.files && ev.target.files[0];
    if(f) xlHandleFile(f);
    ev.target.value='';
  }
});
