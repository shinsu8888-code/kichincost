/* ===== rockcost FREE · views part 2 ===== */
let IQ='', CALC={recipeId:'',mode:'qty',value:'',expand:false};

/* ---------- ingredients ---------- */
function unitPriceLabel(i){
  const b=ingBaseCost(i), base=UNITS[i.unit].base;
  const d = b>0 && b<100 ? 2 : (b<1000?1:0);
  return S.currency+nf(b,d)+'/'+BASE_LABEL[base];
}
function usedBy(i){
  const a=S.recipes.filter(r=>(r.ingredients||[]).some(l=>l.refType==='ing'&&l.refId===i.id)).length;
  const b=S.semis.filter(s=>(s.ingredients||[]).some(l=>l.refType==='ing'&&l.refId===i.id)).length;
  return a+b;
}
function ingCard(i){
  const n=usedBy(i);
  return '<div class="card" data-act="openIng" data-id="'+i.id+'">'+
    '<div class="row"><div style="min-width:0"><div style="font-weight:700">'+esc(i.name)+'</div>'+
    '<div class="muted">'+nf(num(i.buyQty))+' '+UNITS[i.unit].label+' · '+money(num(i.buyPrice))+'</div></div>'+
    '<div style="text-align:right"><div style="font-weight:800" class="mono">'+unitPriceLabel(i)+'</div>'+
    '<div class="muted">'+(n?n+'곳에서 사용':'미사용')+'</div></div></div></div>';
}
function viewIngredients(){
  let list=S.ingredients.slice().sort((a,b)=>a.name.localeCompare(b.name,'ko'));
  if(IQ) list=list.filter(i=>i.name.toLowerCase().includes(IQ.toLowerCase()));
  let h='<div class="card" style="padding:11px"><input placeholder="재료 검색" value="'+esc(IQ)+'" oninput="IQ=this.value;renderIngList()"></div>';
  h+='<div class="card"><div class="row"><span class="muted">재료 '+S.ingredients.length+'개</span>'+
     '<span class="muted">단가 수정 시 모든 레시피에 자동 반영</span></div></div>';
  h+='<div id="ilist">'+list.map(ingCard).join('')+'</div>';
  if(!list.length) h+='<div class="empty"><div class="em">🧾</div>재료가 없습니다.<br>오른쪽 위 <b>+ 재료</b>로 추가하세요.</div>';
  return h;
}
function renderIngList(){
  const v=$('#ilist'); if(!v) return;
  let list=S.ingredients.slice().sort((a,b)=>a.name.localeCompare(b.name,'ko'));
  if(IQ) list=list.filter(i=>i.name.toLowerCase().includes(IQ.toLowerCase()));
  v.innerHTML=list.map(ingCard).join('')||'<div class="empty"><div class="em">🔍</div>결과 없음</div>';
}

/* ---------- semis ---------- */
function semiCard(s){
  const total=semiTotal(s), unit=semiUnitCost(s);
  const uses=S.recipes.filter(r=>(r.ingredients||[]).some(l=>l.refType==='semi'&&l.refId===s.id)).length;
  return '<div class="card" data-act="openSemi" data-id="'+s.id+'">'+
    '<div class="row"><div><div style="font-weight:700">'+esc(s.name)+'</div>'+
    '<div class="muted">'+nf(num(s.outputQty))+' '+(UNITS[s.outputUnit]?UNITS[s.outputUnit].label:s.outputUnit)+' 생산 · '+
    (s.ingredients||[]).length+'개 재료</div></div>'+
    '<div style="text-align:right"><div class="big mono">'+money(total)+'</div>'+
    '<div class="muted">총원가 · '+money(unit)+'/'+(UNITS[s.outputUnit]?UNITS[s.outputUnit].label:'')+'</div></div></div>'+
    '<div class="sep"></div><span class="pill acc">'+(uses?uses+'개 메뉴에 사용':'아직 미사용')+'</span>'+
    '</div>';
}
function viewSemis(){
  let h='<div class="card"><div class="row"><span class="muted">소스·크림·청처럼 여러 메뉴에 들어가는 것</span></div>'+
    '<div class="sep"></div><div class="muted">한 번만 만들어 두면, 단가를 고칠 때 그 반제품을 쓰는 모든 메뉴 원가가 함께 바뀝니다.</div></div>';
  h+=S.semis.map(semiCard).join('');
  if(!S.semis.length) h+='<div class="empty"><div class="em">🥣</div>반제품이 없습니다.<br>오른쪽 위 <b>+ 반제품</b>으로 추가하세요.</div>';
  return h;
}

/* ---------- production calculator ---------- */
function viewCalc(){
  const opts=S.recipes.map(r=>'<option value="'+r.id+'"'+(CALC.recipeId===r.id?' selected':'')+'>'+esc(r.name)+' ('+nf(r.outputQty)+'개 기준)</option>').join('');
  if(!S.recipes.length) return '<div class="empty"><div class="em">🧮</div>먼저 레시피를 만들어 주세요.</div>';
  return '<div class="card">'+
    '<label class="fld"><span class="lb">레시피</span><select id="calcRecipe">'+opts+'</select></label>'+
    '<div class="chips" style="margin-bottom:4px">'+
      '<button class="chip '+(CALC.mode==='qty'?'on':'')+'" data-act="calcMode" data-m="qty">목표 생산량으로</button>'+
      '<button class="chip '+(CALC.mode==='mult'?'on':'')+'" data-act="calcMode" data-m="mult">배율로</button>'+
    '</div>'+
    '<label class="fld"><span class="lb">'+(CALC.mode==='qty'?'만들 개수':'배율 (×)')+'</span>'+
      '<input id="calcValue" type="number" inputmode="decimal" placeholder="'+(CALC.mode==='qty'?'예: 60':'예: 5')+'" value="'+esc(CALC.value)+'"></label>'+
    '<button class="btn wide" data-act="calcRun">계산하기</button>'+
    '<div style="margin-top:9px" class="row"><span class="muted">반제품을 원재료로 펼쳐 보기</span>'+
      '<div class="sw '+(CALC.expand?'on':'')+'" data-act="calcExpand"><i></i></div></div>'+
  '</div><div id="calcOut"></div>';
}
function calcWire(){
  const r=$('#calcRecipe'); if(r) r.onchange=()=>{ CALC.recipeId=r.value; render(); };
  if(!CALC.recipeId && S.recipes[0]) CALC.recipeId=S.recipes[0].id;
  const v=$('#calcValue'); if(v) v.oninput=()=>{ CALC.value=v.value; };
  if(CALC.value) calcRun(true);
}
function expandLines(lines,acc,depth){
  acc=acc||[]; depth=depth||0;
  (lines||[]).forEach(l=>{
    const r=refOf(l); if(!r) return;
    if(l.refType==='semi' && CALC.expand && depth<6){
      const SU=UNITS[r.outputUnit]||UNITS.ea, U=UNITS[l.unit||r.outputUnit]||UNITS.ea;
      const portion = (num(l.qty)*U.f)/SU.f;      // 반제품 몇 배분
      const baseOut = SEMI_SCALE(l,r);
      expandLines(r.ingredients, acc, depth+1);
      // scale: multiply last added? -> handled by carrying multiplier instead
      return;
    }
    acc.push(l);
  });
  return acc;
}
function SEMI_SCALE(){ return 1; }
function calcRun(silent){
  const r=findRecipe(CALC.recipeId); if(!r) return;
  const out=num(r.outputQty)||1;
  const val=num(CALC.value);
  const factor = CALC.mode==='mult' ? val : (val>0 ? val/out : 0);
  const box=$('#calcOut'); if(!box) return;
  if(!factor||factor<=0){ box.innerHTML='<div class="card muted">수량을 입력하고 계산하기를 눌러 주세요.</div>'; return; }
  const rows=[];
  (r.ingredients||[]).forEach(l=>{
    const ref=refOf(l); if(!ref) return;
    const isSemi=l.refType==='semi';
    const U=UNITS[l.unit|| (isSemi?ref.outputUnit:ref.unit)]||UNITS.g;
    const needBase=num(l.qty)*U.f*factor;
    const base=isSemi? (UNITS[ref.outputUnit]||UNITS.ea).base : U.base;
    const cost=lineCost(l)*factor;
    rows.push({name:ref.name, semi:isSemi, qty:needBase, unit:BASE_LABEL[base], cost});
    if(isSemi && CALC.expand){
      const SU=UNITS[ref.outputUnit]||UNITS.ea;
      const portion=(num(l.qty)*U.f)/SU.f*factor;
      (ref.ingredients||[]).forEach(sl=>{
        const sr=refOf(sl); if(!sr) return;
        const sU=UNITS[sl.unit|| (sl.refType==='semi'? sr.outputUnit : sr.unit)]||UNITS.g;
        rows.push({name:'&nbsp;&nbsp;└ '+sr.name, semi:false, qty:num(sl.qty)*sU.f*portion, unit:BASE_LABEL[sU.base], cost:lineCost(sl)*portion});
      });
    }
  });
  const total=rows.reduce((a,x)=>a+x.cost,0);
  const batch=recipeTotal(r);
  let h='<div class="card" style="margin-top:10px">'+
    '<div class="row"><span class="pill acc">'+(CALC.mode==='mult'? '×'+nf(factor,2)+' 배율' : nf(val)+'개 = 기준 배합의 ×'+nf(factor,2))+'</span>'+
    '<span class="big mono">'+money(total)+'</span></div>'+
    '<div class="sep"></div>'+
    '<table><thead><tr><th>재료</th><th>필요량</th><th>재료비</th></tr></thead><tbody>'+
    rows.map(x=>'<tr><td>'+x.name+'</td><td>'+nf(x.qty,x.qty<10?1:0)+' '+x.unit+'</td><td>'+money(x.cost)+'</td></tr>').join('')+
    '</tbody></table>'+
    '<div class="sep"></div>'+
    '<div class="kv"><span>기준 배합 1회 재료비</span><b>'+money(batch)+'</b></div>'+
    '<div class="kv"><span>개당 재료비</span><b>'+money(batch/out)+'</b></div>'+
    '<div class="kv"><span>총 필요 재료비</span><b style="color:var(--accent)">'+money(total)+'</b></div>'+
    '<button class="btn ghost wide" style="margin-top:11px" data-act="calcCopy">장보기 목록으로 복사</button>'+
  '</div>';
  box.innerHTML=h;
  box._rows=rows;
  if(!silent) toast('계산 완료');
}

/* ---------- report ---------- */
function monthlyData(){
  return S.recipes.map(r=>{
    const e=econ(r), q=num(r.monthlyQty);
    return {r,e,q,rev:e.net*q,cost:e.cost*q,comm:e.comm*q,margin:e.margin*q};
  });
}
function viewReport(){
  const d=monthlyData();
  const rev=d.reduce((a,x)=>a+x.rev,0), cost=d.reduce((a,x)=>a+x.cost,0),
        comm=d.reduce((a,x)=>a+x.comm,0), mg=d.reduce((a,x)=>a+x.margin,0);
  const cr = rev>0 ? cost/rev*100 : 0;
  const mx=Math.max(rev,1);
  let h='';
  if(!rev) h+='<div class="card" style="background:#fff8f2;border-color:#ffe0c4"><b>월 예상 판매량</b>을 입력하면 리포트가 채워집니다.<div class="muted" style="margin-top:4px">레시피 → 메뉴 편집 → 월 예상 판매량</div></div>';
  h+='<div class="card"><div class="muted">월 예상 매출 (부가세 제외)</div><div class="big mono" style="font-size:26px;margin:2px 0 10px">'+money(rev)+'</div>'+
     '<div class="grid3">'+
       '<div><div class="muted">재료비</div><b class="mono">'+money(cost)+'</b></div>'+
       '<div><div class="muted">수수료</div><b class="mono">'+money(comm)+'</b></div>'+
       '<div><div class="muted">남는 금액</div><b class="mono" style="color:var(--good)">'+money(mg)+'</b></div>'+
     '</div>'+
     '<div class="sep"></div>'+
     '<div class="row"><span class="muted">평균 원가율</span><b>'+pct(cr)+'</b></div>'+
     '<div class="row" style="margin-top:6px"><span class="muted">남는 비율</span><b>'+pct(rev?mg/rev*100:0)+'</b></div>'+
  '</div>';
  if(d.length){
    h+='<h2 class="sec">메뉴별 기여도</h2><div class="card">';
    d.slice().sort((a,b)=>b.margin-a.margin).forEach(x=>{
      const w=x.rev>0?Math.max(3,x.rev/mx*100):0;
      h+='<div style="margin-bottom:12px"><div class="row"><span style="font-weight:600">'+esc(x.r.name)+'</span>'+
         '<span class="muted mono">'+money(x.margin)+'</span></div>'+
         '<div class="bar" style="margin-top:5px"><i style="width:'+w+'%;background:'+(x.e.cr>x.e.target?'var(--bad)':'var(--accent)')+'"></i></div>'+
         '<div class="muted" style="margin-top:3px">'+nf(x.q)+'개 · 매출 '+money(x.rev)+' · 원가율 '+pct(x.e.cr)+'</div></div>';
    });
    h+='</div>';
    h+='<h2 class="sec">메뉴별 상세</h2><div class="card" style="overflow:auto"><table><thead><tr>'+
       '<th>메뉴</th><th>판매가</th><th>원가</th><th>원가율</th><th>월 마진</th></tr></thead><tbody>'+
       d.map(x=>'<tr><td>'+esc(x.r.name)+'</td><td>'+money(x.e.price)+'</td><td>'+money(x.e.cost)+'</td>'+
       '<td>'+pct(x.e.cr)+'</td><td>'+money(x.margin)+'</td></tr>').join('')+
       '</tbody></table></div>';
    const drivers={};
    d.forEach(x=>{ if(!x.q) x.q=1;
      (x.r.ingredients||[]).forEach(l=>{
        const ref=refOf(l); if(!ref) return;
        const c=lineCost(l)*x.q;
        drivers[ref.name]=(drivers[ref.name]||0)+c;
      });
    });
    const top=Object.entries(drivers).sort((a,b)=>b[1]-a[1]).slice(0,8);
    if(top.length){
      const tmax=top[0][1]||1;
      h+='<h2 class="sec">원가를 많이 먹는 재료</h2><div class="card">';
      top.forEach(([n,c])=>{
        h+='<div style="margin-bottom:10px"><div class="row"><span>'+esc(n)+'</span><b class="mono">'+money(c)+'</b></div>'+
           '<div class="bar" style="margin-top:4px"><i style="width:'+Math.max(3,c/tmax*100)+'%;background:#111"></i></div></div>';
      });
      h+='</div>';
    }
  }
  h+='<div class="note" style="margin-top:14px">이 리포트는 <b>입력한 재료비·수수료</b> 기준입니다. 인건비·월세·공과금·세금은 포함되지 않습니다.</div>';
  return h;
}
async function exportCsv(){
  const d=monthlyData();
  const rows=[['메뉴','폴더','생산량','개당원가','판매가','원가율%','개당마진','월판매량','월재료비','월매출','월마진']];
  d.forEach(x=>rows.push([x.r.name,x.r.folder||'',num(x.r.outputQty),x.e.cost.toFixed(2),num(x.r.price),
    x.e.cr.toFixed(2),x.e.margin.toFixed(2),x.q,x.cost.toFixed(2),x.rev.toFixed(2),x.margin.toFixed(2)]));
  const csv='\uFEFF'+rows.map(r=>r.map(c=>'"'+String(c).replace(/"/g,'""')+'"').join(',')).join('\r\n');
  const ok=await downloadFile('rockcost-report-'+today()+'.csv', csv, 'text/csv');
  if(ok!==false) toast('CSV 내보내기 완료 (Pro 기능 무료 개방)');
}
function downloadFile(name,text,mime){
  if(xlIsNative()) return xlSaveText(name,text,mime);
  const b=new Blob([text],{type:mime+';charset=utf-8'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(b); a.download=name;
  document.body.appendChild(a); a.click(); setTimeout(()=>{URL.revokeObjectURL(a.href); a.remove();},800);
  return Promise.resolve(true);
}

/* ---------- settings ---------- */
function viewSettings(){
  const cs=(S.commissions||[]).map(c=>
    '<div class="row" style="padding:9px 0;border-bottom:1px solid var(--line)">'+
      '<div class="row" style="gap:9px;flex:1"><div class="sw '+(c.on?'on':'')+'" data-act="toggleComm" data-id="'+c.id+'"><i></i></div>'+
      '<span>'+esc(c.name)+'</span></div>'+
      '<div class="row" style="gap:8px"><input class="cm" data-id="'+c.id+'" type="number" step="0.1" value="'+num(c.rate)+'" style="width:74px;padding:6px 8px;font-size:13px"><span class="muted">%</span>'+
      '<button class="x" style="color:#c0c4cb;font-size:17px" data-act="delComm" data-id="'+c.id+'">×</button></div>'+
    '</div>').join('');
  return ''+
  '<h2 class="sec">가격 · 원가 기준</h2><div class="card">'+
    '<label class="fld"><span class="lb">통화</span><select id="stCur">'+
      ['₩','$','€','¥'].map(c=>'<option '+(S.currency===c?'selected':'')+'>'+c+'</option>').join('')+'</select></label>'+
    '<div class="grid2">'+
      '<label class="fld"><span class="lb">부가세율 (%)</span><input id="stTax" type="number" step="0.1" value="'+num(S.taxRate)+'"></label>'+
      '<label class="fld"><span class="lb">목표 원가율 (%)</span><input id="stTarget" type="number" step="1" value="'+num(S.targetCostRate)+'"></label>'+
    '</div>'+
    '<label class="fld"><span class="lb">판매가 입력 기준</span><select id="stMode">'+
      '<option value="incl" '+(S.priceTaxMode==='incl'?'selected':'')+'>부가세 포함</option>'+
      '<option value="excl" '+(S.priceTaxMode==='excl'?'selected':'')+'>부가세 별도</option></select></label>'+
  '</div>'+
  '<h2 class="sec">판매 수수료</h2><div class="card">'+
    (cs||'<div class="muted">등록된 수수료 없음</div>')+
    '<button class="btn ghost sm" style="margin-top:10px" data-act="addComm">+ 수수료 추가</button>'+
    '<div class="muted" style="margin-top:9px">켜 둔 수수료는 선택한 메뉴 마진에서 차감됩니다.</div>'+
  '</div>'+
  '<h2 class="sec">데이터</h2><div class="card">'+
    '<div class="row"><div><div style="font-weight:600">백업 파일 만들기</div><div class="muted">모든 재료·레시피를 JSON으로</div></div>'+
      '<button class="btn ghost sm" data-act="backup">내보내기</button></div>'+
    '<div class="sep"></div>'+
    '<div class="row"><div><div style="font-weight:600">백업 복원</div><div class="muted">다른 기기로 옮길 때</div></div>'+
      '<button class="btn ghost sm" data-act="restore">불러오기</button></div>'+
    '<input type="file" id="fileIn" accept=".json,application/json" class="hidden">'+
    '<div class="sep"></div>'+
    '<div class="row"><div><div style="font-weight:600">예시 데이터 다시 넣기</div><div class="muted">현재 데이터는 지워집니다</div></div>'+
      '<button class="btn ghost sm" data-act="resetSeed">불러오기</button></div>'+
  '</div>'+
  '<h2 class="sec">이 앱에 대해</h2><div class="card">'+
    '<div class="kv"><span>버전</span><b>1.0 (개인용)</b></div>'+
    '<div class="kv"><span>Pro 잠금</span><b style="color:var(--good)">전부 해제</b></div>'+
    '<div class="kv"><span>저장 위치</span><b>이 브라우저</b></div>'+
    '<div class="sep"></div>'+
    '<div class="muted">동기화·Excel/CSV 내보내기·원가표 이전 대행까지 전부 무료로 열어 둔 개인용 버전입니다. 데이터는 이 기기에 저장되며, 기기를 옮길 때는 백업 파일을 사용하세요.</div>'+
  '</div>';
}
function settingsWire(){
  const bind=(id,fn,k)=>{
    const el=$('#'+id); if(!el) return;
    const ev = el.tagName==='SELECT'?'change':'input';
    el.addEventListener(ev,()=>{ fn(el.value); save(); });
  };
  bind('stCur',v=>{S.currency=v;});
  bind('stTax',v=>{S.taxRate=num(v);});
  bind('stTarget',v=>{S.targetCostRate=num(v);});
  bind('stMode',v=>{S.priceTaxMode=v;});
  $$('.cm').forEach(inp=>inp.addEventListener('input',()=>{
    const c=S.commissions.find(x=>x.id===inp.dataset.id); if(c){ c.rate=num(inp.value); save(); }
  }));
  const f=$('#fileIn'); if(f) f.onchange=()=>{ const fl=f.files[0]; if(!fl) return; restoreFile(fl); };
}
function restoreFile(file){
  const rd=new FileReader();
  rd.onload=()=>{ try{
      const d=JSON.parse(rd.result);
      if(!d || !Array.isArray(d.recipes)) throw 0;
      S=Object.assign(blank(),d); save(); render(); toast('복원 완료');
    }catch(e){ toast('파일을 읽을 수 없습니다'); } };
  rd.readAsText(file);
}
