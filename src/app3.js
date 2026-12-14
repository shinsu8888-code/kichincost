/* ===== rockcost FREE · editors & actions ===== */
let ED=null, EDMODE='recipe';

/* ---------- shared bits ---------- */
function refSel(selectedType,selectedId,i){
  const gi=S.ingredients.slice().sort((a,b)=>a.name.localeCompare(b.name,'ko'));
  const gs=S.semis;
  return '<select class="selRef" data-i="'+i+'">'+
    '<option value="">재료 선택…</option>'+
    (gi.length?'<optgroup label="재료">'+gi.map(x=>'<option value="ing:'+x.id+'" '+((selectedType==='ing'&&selectedId===x.id)?'selected':'')+'>'+esc(x.name)+'</option>').join('')+'</optgroup>':'')+
    (gs.length?'<optgroup label="반제품">'+gs.map(x=>'<option value="semi:'+x.id+'" '+((selectedType==='semi'&&selectedId===x.id)?'selected':'')+'>'+esc(x.name)+'</option>').join('')+'</optgroup>':'')+
    '<option value="__new">＋ 새 재료 만들기</option>'+
  '</select>';
}
function lineBlock(l,i){
  const ref=refOf(l);
  const fam=ref? (l.refType==='semi'? ref.outputUnit : ref.unit) : 'g';
  const units=unitOptions(fam);
  const u=l.unit||units[0];
  return '<div style="border:1px solid var(--line);border-radius:13px;padding:9px;margin-bottom:8px">'+
    '<div class="row" style="gap:6px">'+refSel(l.refType,l.refId,i)+
      '<button style="color:#c0c4cb;font-size:19px;padding:0 5px" data-act="delLine" data-i="'+i+'">×</button></div>'+
    '<div class="row" style="gap:6px;margin-top:7px">'+
      '<input class="lnQty" data-i="'+i+'" type="number" step="0.1" inputmode="decimal" value="'+(num(l.qty)||'')+'" style="flex:1;padding:8px 10px;font-size:14px">'+
      '<select class="lnUnit" data-i="'+i+'" style="width:86px;padding:8px 6px;font-size:13px">'+
        units.map(u2=>'<option '+(u2===u?'selected':'')+'>'+UNITS[u2].label+'</option>').join('')+'</select>'+
      '<span class="lnCost muted mono" data-i="'+i+'" style="width:82px;text-align:right;font-size:13px">'+money(lineCost(l))+'</span>'+
    '</div></div>';
}
function edLines(){
  return (ED.ingredients||[]).map((l,i)=>lineBlock(l,i)).join('') ||
    '<div class="muted" style="padding:10px 2px">아직 재료가 없습니다.</div>';
}
function edRefreshLines(){
  const box=$('#edLines'); if(box) box.innerHTML=edLines();
  wireLines();
}
function edSummary(){
  const isRecipe=EDMODE==='recipe';
  if(isRecipe){
    const total=recipeTotal(ED), out=num(ED.outputQty)||1, cpu=total/out;
    const e=econ(ED);
    const cls=e.cr>e.target?'bad':'good';
    return '<div class="card" id="edSum" style="background:#fffdfa;border-color:#ffe6d0">'+
      '<div class="row"><span class="muted">총원가 / 개당</span>'+
        '<b class="mono" style="font-size:16px">'+money(total)+' · '+money(cpu)+'</b></div>'+
      '<div class="sep"></div>'+
      '<div class="kv"><span class="muted">원가율</span><b><span class="pill '+cls+'">'+pct(e.cr)+'</span> <span class="muted">(목표 '+pct(e.target,0)+')</span></b></div>'+
      '<div class="kv"><span class="muted">개당 남는 금액</span><b style="color:'+(e.margin>=0?'var(--good)':'var(--bad)')+'">'+money(e.margin)+'</b></div>'+
      '<div class="kv"><span class="muted">참고 판매가 (목표 원가율 기준)</span><b>'+money(e.sugGross)+'</b></div>'+
      '</div>';
  }
  const total=semiTotal(ED), out=num(ED.outputQty)||1;
  return '<div class="card" id="edSum" style="background:#fffdfa;border-color:#ffe6d0">'+
    '<div class="kv"><span class="muted">총원가</span><b>'+money(total)+'</b></div>'+
    '<div class="kv"><span class="muted">단위당 원가</span><b>'+money(total/out)+' / '+UNITS[ED.outputUnit].label+'</b></div>'+
    '</div>';
}
function redrawSum(){ const el=$('#edSum'); if(el) el.outerHTML=edSummary(); else { const b=$('.sheet .body'); if(b) b.insertAdjacentHTML('afterbegin',''); } }

/* ---------- recipe editor ---------- */
function openRecipe(id, keepEd){
  const src=id?findRecipe(id):null;
  const prev=ED, prevMode=EDMODE;
  EDMODE='recipe';
  if(keepEd && prev && prevMode==='recipe'){ ED=prev; }
  else ED = src? JSON.parse(JSON.stringify(src)) :
    {id:uid(),name:'',folder:(FOLDER!=='all'?FOLDER:''),outputQty:1,outputUnit:'ea',price:0,taxMode:'',
     ingredients:[],commissions:[],monthlyQty:0,createdAt:Date.now()};
  ED.ingredients=ED.ingredients||[]; ED.commissions=ED.commissions||[];
  const folderOpts=S.folders.map(f=>'<option value="'+esc(f)+'">').join('');
  const body=
   '<div class="card">'+
     '<label class="fld"><span class="lb">메뉴 이름</span><input id="edName" value="'+esc(ED.name)+'" placeholder="예: 플레인 스콘" oninput="ED.name=this.value"></label>'+
     '<div class="grid2">'+
       '<label class="fld"><span class="lb">폴더</span><input id="edFolder" list="fdl" value="'+esc(ED.folder||'')+'" placeholder="미분류" oninput="ED.folder=this.value"><datalist id="fdl">'+folderOpts+'</datalist></label>'+
       '<label class="fld"><span class="lb">월 예상 판매량</span><input id="edMonthly" type="number" inputmode="numeric" value="'+(num(ED.monthlyQty)||'')+'" placeholder="0" oninput="ED.monthlyQty=num(this.value)"></label>'+
     '</div>'+
     '<label class="fld"><span class="lb">한 배합 생산량</span><div style="display:flex;gap:7px">'+
       '<input id="edOut" type="number" step="0.1" inputmode="decimal" value="'+(num(ED.outputQty)||1)+'" oninput="ED.outputQty=num(this.value);redrawSum()" style="flex:1">'+
       '<select id="edOutUnit" style="width:104px" onchange="ED.outputUnit=this.value;edRefreshLines();redrawSum()">'+
         unitOptions(ED.outputUnit).map(u=>'<option '+(u===ED.outputUnit?'selected':'')+'>'+UNITS[u].label+'</option>').join('')+
       '</select></div></label>'+
   '</div>'+
   '<h2 class="sec">재료 / 반제품</h2><div id="edLines">'+edLines()+'</div>'+
   '<button class="btn ghost wide" data-act="addLine" style="margin-top:6px">+ 재료 추가</button>'+
   '<h2 class="sec">가격</h2><div class="card">'+
     '<div class="grid2">'+
       '<label class="fld"><span class="lb">판매가</span><input id="edPrice" type="number" inputmode="decimal" value="'+(num(ED.price)||'')+'" placeholder="0" oninput="ED.price=num(this.value);redrawSum()"></label>'+
       '<label class="fld"><span class="lb">부가세</span><select id="edTax" onchange="ED.taxMode=this.value;redrawSum()">'+
         '<option value="" '+(!ED.taxMode?'selected':'')+'>가게 기본</option>'+
         '<option value="incl" '+(ED.taxMode==='incl'?'selected':'')+'>포함</option>'+
         '<option value="excl" '+(ED.taxMode==='excl'?'selected':'')+'>별도</option></select></label>'+
     '</div>'+
     '<div class="muted">적용할 판매 수수료</div>'+
     '<div class="chips" style="margin-top:6px">'+
       ((S.commissions||[]).map(c=>{
          const on=(ED.commissions||[]).includes(c.id);
          return '<button class="chip '+(on?'on':'')+'" data-act="edComm" data-id="'+c.id+'">'+esc(c.name)+' '+nf(num(c.rate),1)+'%</button>';
        }).join('') || '<span class="muted">설정에서 수수료를 추가하세요</span>')+
     '</div>'+
   '</div>'+
   edSummary();
  const footer='<button class="btn ghost" data-act="closeSheet">취소</button>'+
    (findRecipe(ED.id)?'<button class="btn ghost" data-act="delRecipe" data-id="'+ED.id+'" style="color:var(--bad)">삭제</button>':'')+
    '<button class="btn" style="flex:1" data-act="saveRecipe">저장</button>';
  openSheet(findRecipe(ED.id)?'메뉴 편집':'새 메뉴', body, footer);
  wireLines();
}
function wireLines(){
  $$('.selRef').forEach(s=>{
    s.onchange=()=>{
      const i=+s.dataset.i, v=s.value;
      if(v==='__new'){ quickIng(i); return; }
      if(!v){ ED.ingredients[i].refId=''; ED.ingredients[i].refType='ing'; }
      else { const [t,id]=v.split(':'); ED.ingredients[i].refType=t; ED.ingredients[i].refId=id;
        const r=refOf(ED.ingredients[i]);
        const fam=r? (t==='semi'? r.outputUnit : r.unit) : 'g';
        ED.ingredients[i].unit=unitOptions(fam)[0]; }
      edRefreshLines(); redrawSum();
    };
  });
  $$('.lnQty').forEach(inp=>inp.oninput=()=>{
    const i=+inp.dataset.i; ED.ingredients[i].qty=num(inp.value);
    const c=$('.lnCost[data-i="'+i+'"]'); if(c) c.textContent=money(lineCost(ED.ingredients[i]));
    redrawSum();
  });
  $$('.lnUnit').forEach(s=>s.onchange=()=>{
    const i=+s.dataset.i; ED.ingredients[i].unit=s.value;
    const c=$('.lnCost[data-i="'+i+'"]'); if(c) c.textContent=money(lineCost(ED.ingredients[i]));
    redrawSum();
  });
}
function quickIng(lineIndex){
  const body='<div class="card">'+
    '<label class="fld"><span class="lb">재료 이름</span><input id="qiName" placeholder="예: 무염버터"></label>'+
    '<div class="grid3">'+
      '<label class="fld"><span class="lb">구매량</span><input id="qiQty" type="number" step="0.1" value="1"></label>'+
      '<label class="fld"><span class="lb">단위</span><select id="qiUnit">'+FAM.g.map(u=>'<option>'+UNITS[u].label+'</option>').join('')+
        FAM.ml.map(u=>'<option>'+UNITS[u].label+'</option>').join('')+FAM.ea.map(u=>'<option>'+UNITS[u].label+'</option>').join('')+'</select></label>'+
      '<label class="fld"><span class="lb">가격</span><input id="qiPrice" type="number" step="1" placeholder="0"></label>'+
    '</div><div class="muted">저장하면 지금 편집 중인 메뉴에 바로 추가됩니다.</div></div>';
  openSheet('새 재료', body, '<button class="btn ghost" data-act="closeQuick">취소</button><button class="btn" style="flex:1" data-act="saveQuick" data-i="'+lineIndex+'">추가</button>');
}
function saveRecipe(){
  if(!ED.name.trim()){ toast('메뉴 이름을 넣어 주세요'); return; }
  const lines=(ED.ingredients||[]).filter(l=>l.refId);
  if(!lines.length){ toast('재료를 하나 이상 넣어 주세요'); return; }
  ED.ingredients=lines;
  const ex=findRecipe(ED.id);
  if(ex) Object.assign(ex,ED); else S.recipes.unshift(ED);
  if(ED.folder && !S.folders.includes(ED.folder)) S.folders.push(ED.folder);
  save(); render(); toast('저장했습니다');
}

/* ---------- ingredient editor ---------- */
function openIng(id){
  const src=id?findIng(id):null;
  const it = src? JSON.parse(JSON.stringify(src)) : {id:uid(),name:'',buyQty:1,unit:'g',buyPrice:0,history:[]};
  it.history=it.history||[];
  const hist=it.history.slice(-8).reverse().map(h=>'<div class="kv"><span class="muted">'+esc(h.d)+'</span><b>'+money(num(h.p))+' / '+nf(num(h.q))+' '+it.unit+'</b></div>').join('')||'<div class="muted">기록 없음</div>';
  const body='<div class="card">'+
    '<label class="fld"><span class="lb">재료 이름</span><input id="ingName" value="'+esc(it.name)+'" placeholder="예: 밀가루(중력분)" oninput="INGD.name=this.value"></label>'+
    '<div class="grid2">'+
      '<label class="fld"><span class="lb">구매 수량</span><input id="ingQty" type="number" step="0.1" value="'+(num(it.buyQty)||'')+'" oninput="INGD.buyQty=num(this.value);ingSum()"></label>'+
      '<label class="fld"><span class="lb">단위</span><select id="ingUnit" onchange="INGD.unit=this.value;ingSum()">'+
        Object.keys(UNITS).map(u=>'<option value="'+u+'" '+(u===it.unit?'selected':'')+'>'+UNITS[u].label+'</option>').join('')+'</select></label>'+
    '</div>'+
    '<label class="fld"><span class="lb">구매 가격</span><input id="ingPrice" type="number" step="1" value="'+(num(it.buyPrice)||'')+'" placeholder="0" oninput="INGD.buyPrice=num(this.value);ingSum()"></label>'+
    '<div id="ingSum"></div>'+
  '</div>'+
  '<h2 class="sec">가격 변경 이력</h2><div class="card">'+hist+'</div>';
  const footer='<button class="btn ghost" data-act="closeSheet">취소</button>'+
    (findIng(it.id)?'<button class="btn ghost" data-act="delIng" data-id="'+it.id+'" style="color:var(--bad)">삭제</button>':'')+
    '<button class="btn" style="flex:1" data-act="saveIng">저장</button>';
  window.INGD=it;
  openSheet(findIng(it.id)?'재료 편집':'새 재료', body, footer);
  ingSum();
}
function ingSum(){
  const el=$('#ingSum'); if(!el||!window.INGD) return;
  const b=ingBaseCost(window.INGD), base=UNITS[window.INGD.unit].base;
  el.innerHTML='<div class="sep"></div><div class="kv"><span class="muted">단위 원가</span><b>'+S.currency+nf(b,2)+' / '+BASE_LABEL[base]+'</b></div>'+
    '<div class="kv"><span class="muted">100g·100ml·100개당</span><b>'+money(b*100)+'</b></div>';
}
function saveIng(){
  const it=window.INGD;
  if(!it.name.trim()){ toast('이름을 넣어 주세요'); return; }
  const ex=findIng(it.id);
  if(ex){
    if(num(ex.buyPrice)!==num(it.buyPrice)) it.history=((ex.history||[]).concat([{d:today(),q:num(it.buyQty),p:num(it.buyPrice)}]));
    Object.assign(ex,it);
  } else { it.history=it.history&&it.history.length?it.history:[{d:today(),q:num(it.buyQty),p:num(it.buyPrice)}]; S.ingredients.push(it); }
  save(); render(); toast('저장했습니다');
}

/* ---------- semi editor ---------- */
function openSemi(id, keepEd){
  const src=id?findSemi(id):null;
  const prev=ED, prevMode=EDMODE;
  EDMODE='semi';
  if(keepEd && prev && prevMode==='semi'){ ED=prev; }
  else ED = src? JSON.parse(JSON.stringify(src)) : {id:uid(),name:'',outputQty:1,outputUnit:'g',ingredients:[]};
  ED.ingredients=ED.ingredients||[];
  const body='<div class="card">'+
    '<label class="fld"><span class="lb">반제품 이름</span><input id="edName" value="'+esc(ED.name)+'" placeholder="예: 초코 가나슈" oninput="ED.name=this.value"></label>'+
    '<label class="fld"><span class="lb">한 번 만들면 나오는 양</span><div style="display:flex;gap:7px">'+
      '<input type="number" step="0.1" value="'+(num(ED.outputQty)||1)+'" oninput="ED.outputQty=num(this.value);redrawSum()" style="flex:1">'+
      '<select style="width:104px" onchange="ED.outputUnit=this.value;redrawSum()">'+
        FAM.g.map(u=>'<option '+(u===ED.outputUnit?'selected':'')+'>'+UNITS[u].label+'</option>').join('')+
        FAM.ml.map(u=>'<option '+(u===ED.outputUnit?'selected':'')+'>'+UNITS[u].label+'</option>').join('')+
        FAM.ea.map(u=>'<option '+(u===ED.outputUnit?'selected':'')+'>'+UNITS[u].label+'</option>').join('')+
      '</select></div></label>'+
  '</div>'+
  '<h2 class="sec">구성 재료</h2><div id="edLines">'+edLines()+'</div>'+
  '<button class="btn ghost wide" data-act="addLine" style="margin-top:6px">+ 재료 추가</button>'+edSummary();
  const footer='<button class="btn ghost" data-act="closeSheet">취소</button>'+
    (findSemi(ED.id)?'<button class="btn ghost" data-act="delSemi" data-id="'+ED.id+'" style="color:var(--bad)">삭제</button>':'')+
    '<button class="btn" style="flex:1" data-act="saveSemi">저장</button>';
  openSheet(findSemi(ED.id)?'반제품 편집':'새 반제품', body, footer);
  wireLines();
}
function saveSemi(){
  if(!ED.name.trim()){ toast('이름을 넣어 주세요'); return; }
  ED.ingredients=(ED.ingredients||[]).filter(l=>l.refId);
  if(!ED.ingredients.length){ toast('재료를 넣어 주세요'); return; }
  const ex=findSemi(ED.id);
  if(ex) Object.assign(ex,ED); else S.semis.unshift(ED);
  save(); EDMODE='recipe'; render(); toast('저장했습니다');
}

/* ---------- action router ---------- */
document.addEventListener('click',ev=>{
  const el=ev.target.closest('[data-act]');
  if(!el) return;
  const a=el.dataset.act, id=el.dataset.id;
  switch(a){
    case 'closeSheet': closeSheet(); break;
    case 'newRecipe': openRecipe(null); break;
    case 'openRecipe': openRecipe(id); break;
    case 'newIng': openIng(null); break;
    case 'openIng': openIng(id); break;
    case 'newSemi': openSemi(null); break;
    case 'openSemi': openSemi(id); break;
    case 'folder': FOLDER=el.dataset.f; render(); break;
    case 'addLine': ED.ingredients.push({refType:'ing',refId:'',qty:'',unit:'g'}); edRefreshLines(); break;
    case 'delLine': ED.ingredients.splice(+el.dataset.i,1); edRefreshLines(); redrawSum(); break;
    case 'edComm': {
      const cid=id; ED.commissions=ED.commissions||[];
      const k=ED.commissions.indexOf(cid);
      if(k>=0) ED.commissions.splice(k,1); else ED.commissions.push(cid);
      el.classList.toggle('on'); redrawSum(); break;
    }
    case 'saveRecipe': saveRecipe(); break;
    case 'saveIng': saveIng(); break;
    case 'saveSemi': saveSemi(); break;
    case 'delRecipe': if(confirm('이 메뉴를 삭제할까요?')){ S.recipes=S.recipes.filter(x=>x.id!==id); save(); render(); toast('삭제했습니다'); } break;
    case 'delIng': if(confirm('이 재료를 삭제할까요? 레시피에서도 빠집니다.')){ S.ingredients=S.ingredients.filter(x=>x.id!==id); save(); render(); toast('삭제했습니다'); } break;
    case 'delSemi': if(confirm('이 반제품을 삭제할까요?')){ S.semis=S.semis.filter(x=>x.id!==id); save(); EDMODE='recipe'; render(); toast('삭제했습니다'); } break;
    case 'saveQuick': {
      const nm=$('#qiName').value.trim(); if(!nm){ toast('이름을 넣어 주세요'); return; }
      const ni={id:uid(),name:nm,buyQty:num($('#qiQty').value),unit:$('#qiUnit').value,buyPrice:num($('#qiPrice').value),history:[{d:today(),q:num($('#qiQty').value),p:num($('#qiPrice').value)}]};
      S.ingredients.push(ni); save();
      if(window.INGD) delete window.INGD;
      const i=+el.dataset.i;
      if(ED && ED.ingredients[i]){ ED.ingredients[i].refType='ing'; ED.ingredients[i].refId=ni.id; ED.ingredients[i].unit=ni.unit; }
      if(EDMODE==='semi') openSemi(null,true); else openRecipe(null,true);
      toast('재료를 추가했습니다'); break;
    }
    case 'closeQuick': if(EDMODE==='semi') openSemi(null,true); else openRecipe(null,true); break;
    case 'calcMode': CALC.mode=el.dataset.m; render(); break;
    case 'calcRun': calcRun(); break;
    case 'calcExpand': CALC.expand=!CALC.expand; render(); break;
    case 'calcCopy': {
      const box=$('#calcOut'), rows=box&&box._rows?box._rows:[];
      const txt=rows.map(x=>x.name.replace(/&nbsp;|└/g,'').trim()+'  '+nf(x.qty,x.qty<10?1:0)+x.unit).join('\n');
      navigator.clipboard.writeText(txt).then(()=>toast('복사했습니다'),()=>toast('복사 실패'));
      break;
    }
    case 'exportCsv': exportCsv(); break;
    case 'backup': downloadFile('rockcost-backup-'+today()+'.json', JSON.stringify(S,null,2),'application/json').then(ok=>{ if(ok!==false) toast('백업 파일을 만들었습니다'); }); break;
    case 'restore': { const f=$('#fileIn'); if(f) f.click(); break; }
    case 'resetSeed': if(confirm('현재 데이터를 지우고 예시 데이터를 넣을까요?')){
        localStorage.removeItem(KEY); S=blank(); seed(); render(); toast('예시 데이터를 넣었습니다'); } break;
    case 'addComm': {
      const nm=prompt('수수료 이름','예: 배달앱'); if(!nm) return;
      const rt=parseFloat(prompt('수수료율 (%)','10')||'0');
      S.commissions.push({id:uid(),name:nm,rate:isFinite(rt)?rt:0,on:false}); save(); render(); break;
    }
    case 'toggleComm': { const c=S.commissions.find(x=>x.id===id); if(c){ c.on=!c.on; save(); render(); } break; }
    case 'delComm': { S.commissions=S.commissions.filter(x=>x.id!==id); save(); render(); break; }
    case 'sort': break;
  }
});

/* ---------- boot ---------- */
$$('#tabs button').forEach(b=>b.onclick=()=>setTab(b.dataset.tab));
window.addEventListener('beforeunload',save);
load();
if(!localStorage.getItem(KEY)) save();
render();
