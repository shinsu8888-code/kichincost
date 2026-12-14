/* ===== rockcost FREE · core ===== */
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
const UNITS={
  g:{label:'g',base:'g',f:1}, kg:{label:'kg',base:'g',f:1000}, oz:{label:'oz',base:'g',f:28.3495}, lb:{label:'lb',base:'g',f:453.592},
  ml:{label:'ml',base:'ml',f:1}, L:{label:'L',base:'ml',f:1000}, tsp:{label:'tsp',base:'ml',f:5}, tbsp:{label:'tbsp',base:'ml',f:15},
  cup:{label:'cup',base:'ml',f:240}, floz:{label:'fl oz',base:'ml',f:29.5735}, gal:{label:'gal',base:'ml',f:3785.41},
  ea:{label:'개',base:'ea',f:1}, pack:{label:'팩',base:'ea',f:1}, bottle:{label:'병',base:'ea',f:1},
  bag:{label:'봉',base:'ea',f:1}, box:{label:'박스',base:'ea',f:1}, roll:{label:'롤',base:'ea',f:1}
};
const FAM={g:['g','kg','oz','lb'], ml:['ml','L','tsp','tbsp','cup','floz','gal'], ea:['ea','pack','bottle','bag','box','roll']};
const BASE_LABEL={g:'g',ml:'ml',ea:'개'};
const KEY='rockcost.v1';
let S=null, TAB='recipes', Q='', SORT='recent', FOLDER='all';

/* ---------- utils ---------- */
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const today=()=>{ const d=new Date(); const p=n=>String(n).padStart(2,'0'); return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate()); };
function nf(v,d=0){ if(!isFinite(v)) return '0';
  return Number(v).toLocaleString('ko-KR',{minimumFractionDigits:d,maximumFractionDigits:d}); }
function money(v){
  if(!isFinite(v)) return S.currency+'0';
  const a=Math.abs(v);
  let d = (a>0 && a<1000 && Math.abs(a-Math.round(a))>0.004) ? 2 : 0;
  return S.currency+nf(v,d);
}
function pct(v,d=1){ return (isFinite(v)?nf(v,d):'0')+'%'; }
function num(v){ const n=parseFloat(String(v).replace(/[^0-9.\-]/g,'')); return isFinite(n)?n:0; }
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function toast(msg){ const t=$('#toast'); t.textContent=msg; t.classList.add('on'); clearTimeout(t._t); t._t=setTimeout(()=>t.classList.remove('on'),1900); }

/* ---------- store ---------- */
function blank(){
  return {currency:'₩',taxRate:10,priceTaxMode:'incl',targetCostRate:30,
    commissions:[{id:'c1',name:'카드 수수료',rate:2.5,on:false},{id:'c2',name:'배달앱',rate:12,on:false}],
    ingredients:[],semis:[],recipes:[],folders:[],groups:[],sales:{},onboard:false};
}
function load(){
  try{ const raw=localStorage.getItem(KEY); S = raw? Object.assign(blank(),JSON.parse(raw)) : blank(); }
  catch(e){ S=blank(); }
  if(!S.ingredients.length && !S.recipes.length && !S.onboard) seed();
}
function save(){ try{ localStorage.setItem(KEY,JSON.stringify(S)); }catch(e){ toast('저장 공간이 부족합니다'); } }

function seed(){
  S.onboard=true;
  const mk=(name,buyQty,unit,buyPrice)=>{ const i={id:uid(),name,buyQty,unit,buyPrice,history:[{d:today(),q:buyQty,p:buyPrice}]}; S.ingredients.push(i); return i; };
  const flour=mk('밀가루(중력분)',1,'kg',2200);
  const butter=mk('무염버터',450,'g',8900);
  const sugar=mk('설탕',1,'kg',1800);
  const milk=mk('우유',1,'L',2800);
  const egg=mk('달걀',30,'ea',7500);
  const bp=mk('베이킹파우더',170,'g',2400);
  const cream=mk('생크림',1,'L',5200);
  const choco=mk('다크 초콜릿',1,'kg',14500);
  const semi={id:uid(),name:'초코 가나슈',outputQty:500,outputUnit:'g',
    ingredients:[{refType:'ing',refId:choco.id,qty:300,unit:'g'},{refType:'ing',refId:cream.id,qty:200,unit:'ml'}]};
  S.semis.push(semi);
  S.recipes.push({id:uid(),name:'플레인 스콘',folder:'스콘',outputQty:12,outputUnit:'ea',price:3800,taxMode:'',
    ingredients:[{refType:'ing',refId:flour.id,qty:500,unit:'g'},{refType:'ing',refId:butter.id,qty:150,unit:'g'},
      {refType:'ing',refId:sugar.id,qty:60,unit:'g'},{refType:'ing',refId:milk.id,qty:200,unit:'ml'},
      {refType:'ing',refId:bp.id,qty:8,unit:'g'}],commissions:[],monthlyQty:400,createdAt:Date.now()});
  S.recipes.push({id:uid(),name:'초코 스콘',folder:'스콘',outputQty:10,outputUnit:'ea',price:4500,taxMode:'',
    ingredients:[{refType:'ing',refId:flour.id,qty:500,unit:'g'},{refType:'ing',refId:butter.id,qty:150,unit:'g'},
      {refType:'ing',refId:sugar.id,qty:80,unit:'g'},{refType:'semi',refId:semi.id,qty:250,unit:'g'}],
    commissions:[],monthlyQty:250,createdAt:Date.now()});
  S.folders=['스콘','음료'];
  save();
}

/* ---------- lookups ---------- */
const findIng=id=>S.ingredients.find(x=>x.id===id);
const findSemi=id=>S.semis.find(x=>x.id===id);
const findRecipe=id=>S.recipes.find(x=>x.id===id);
function refOf(l){ return l.refType==='semi' ? findSemi(l.refId) : findIng(l.refId); }
function refList(){ return S.recipes.concat([]); }

/* ---------- cost engine ---------- */
function ingBaseCost(i){ // 구매 단가 → base 단위당 원가
  if(!i) return 0;
  const u=UNITS[i.unit]||UNITS.g;
  const baseQty=num(i.buyQty)*u.f;
  if(!baseQty) return 0;
  return num(i.buyPrice)/baseQty;
}
function semiTotal(s,depth=0){
  if(!s||depth>6) return 0;
  return (s.ingredients||[]).reduce((a,l)=>a+lineCost(l,depth+1),0);
}
function semiUnitCost(s,depth=0){
  if(!s) return 0;
  const out=num(s.outputQty)||0;
  return out? semiTotal(s,depth)/out : 0;
}
function lineCost(l,depth=0){
  if(!l||depth>6) return 0;
  const r=refOf(l); if(!r) return 0;
  const useUnit=l.unit||(l.refType==='semi'? r.outputUnit : r.unit);
  const U=UNITS[useUnit]||UNITS.g;
  const qty=num(l.qty)*U.f;                    // base 단위 환산
  if(l.relType==='semi'||l.refType==='semi'){
    const SU=UNITS[r.outputUnit]||UNITS.ea;
    return semiUnitCost(r,depth)*(num(l.qty)*U.f/SU.f);
  }
  return ingBaseCost(r)*qty;
}
function recipeTotal(r,depth=0){
  if(!r) return 0;
  return (r.ingredients||[]).reduce((a,l)=>a+lineCost(l,depth),0);
}
function recipeCostPerUnit(r){
  const out=num(r.outputQty)||1;
  return recipeTotal(r)/out;
}
function commRate(r){
  let sum=0;
  (S.commissions||[]).forEach(c=>{ if(c.on && (!r.commissions || r.commissions.includes(c.id))) sum+=num(c.rate); });
  return sum;
}
function econ(r){
  const cost=recipeCostPerUnit(r);
  const price=num(r.price);
  const mode=r.taxMode || S.priceTaxMode;
  const tr=num(S.taxRate)/100;
  const net = mode==='incl' ? price/(1+tr) : price;
  const vat = net*tr;
  const cr = net>0 ? cost/net*100 : 0;
  const cRate=commRate(r);
  const comm = net*cRate/100;
  const margin = net - cost - comm;
  const mr = net>0 ? margin/net*100 : 0;
  const out=num(r.outputQty)||1;
  const target=num(S.targetCostRate)||30;
  const sugNet = cost/(target/100);
  const sugGross = mode==='incl' ? sugNet*(1+tr) : sugNet;
  return {cost,price,mode,net,vat,cr,cRate,comm,margin,mr,out,batchCost:cost*out,batchRevenue:net*out,
          batchMargin:margin*out,batchComm:comm*out,target,sugNet,sugGross,profitRate:mr};
}
function unitFamily(u){ const U=UNITS[u]; return U? U.base : 'g'; }
function unitOptions(u){ return FAM[unitFamily(u)]||FAM.g; }

/* ---------- sheet ---------- */
let SHEET={title:'',body:'',footer:''};
function openSheet(title,body,footer){
  SHEET={title,body,footer};
  const m=$('#modal'); m.classList.add('on');
  m.innerHTML='<div class="sheet"><header><b>'+esc(title)+'</b><button class="btn ghost sm" data-act="closeSheet">닫기</button></header>'+
    '<div class="body">'+body+'</div>'+(footer?'<footer>'+footer+'</footer>':'')+'</div>';
  m.querySelector('.body').scrollTop=0;
}
function closeSheet(){ $('#modal').classList.remove('on'); $('#modal').innerHTML=''; }

/* ---------- router ---------- */
function setTab(t){
  TAB=t; Q='';
  $$('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.tab===t));
  window.scrollTo(0,0);
  render();
}
function render(){
  closeSheet();
  const v=$('#view');
  if(TAB==='recipes') v.innerHTML=viewRecipes();
  else if(TAB==='ingredients') v.innerHTML=viewIngredients();
  else if(TAB==='semis') v.innerHTML=viewSemis();
  else if(TAB==='calc') v.innerHTML=viewCalc();
  else if(TAB==='report') v.innerHTML=viewReport();
  else v.innerHTML=viewSettings();
  renderTop();
  if(TAB==='calc') calcWire();
  if(TAB==='settings') settingsWire();
}
function renderTop(){
  const t=$('#topActions');
  if(TAB==='recipes') t.innerHTML='<button class="btn sm" data-act="newRecipe">+ 레시피</button>';
  else if(TAB==='ingredients') t.innerHTML='<button class="btn sm" data-act="newIng">+ 재료</button>';
  else if(TAB==='semis') t.innerHTML='<button class="btn sm" data-act="newSemi">+ 반제품</button>';
  else if(TAB==='report') t.innerHTML='<button class="btn ghost sm" data-act="exportCsv">CSV</button>';
  else t.innerHTML='';
}

/* ---------- recipes list ---------- */
function recipeCard(r){
  const e=econ(r);
  const cls = e.cr>e.target ? 'bad' : 'good';
  return '<div class="card" data-act="openRecipe" data-id="'+r.id+'">'+
    '<div class="row"><div style="min-width:0">'+
      '<div style="font-weight:800;font-size:15.5px;letter-spacing:-.3px">'+esc(r.name)+'</div>'+
      '<div class="muted">'+esc(r.folder||'미분류')+' · '+nf(r.outputQty)+'개 기준</div>'+
    '</div><div style="text-align:right">'+
      '<div class="big mono">'+money(e.cost)+'</div>'+
      '<div class="muted">개당 원가</div>'+
    '</div></div>'+
    '<div class="sep"></div>'+
    '<div class="row"><span class="pill '+cls+'">원가율 '+pct(e.cr)+'</span>'+
      '<span class="muted">판매가 '+money(e.price)+' · 마진 <b style="color:var(--ink)">'+money(e.margin)+'</b></span></div>'+
  '</div>';
}
function viewRecipes(){
  let list=S.recipes.slice();
  if(Q) list=list.filter(r=>r.name.toLowerCase().includes(Q.toLowerCase()));
  if(FOLDER!=='all') list=list.filter(r=>(r.folder||'')===FOLDER);
  if(SORT==='rate') list.sort((a,b)=>econ(b).cr-econ(a).cr);
  else if(SORT==='cost') list.sort((a,b)=>econ(b).cost-econ(a).cost);
  else if(SORT==='name') list.sort((a,b)=>a.name.localeCompare(b.name,'ko'));
  else list.sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
  const folders=Array.from(new Set(S.recipes.map(r=>r.folder).filter(Boolean)));
  let h='<div class="card" style="padding:11px">'+
    '<input id="q" placeholder="레시피 검색" value="'+esc(Q)+'" oninput="Q=this.value;renderList()">'+
    '<div class="chips" style="margin-top:9px">'+
      ['all'].concat(folders).map(f=>'<button class="chip '+(FOLDER===f?'on':'')+'" data-act="folder" data-f="'+esc(f)+'">'+(f==='all'?'전체':esc(f))+'</button>').join('')+
    '</div></div>';
  h+='<div id="rlist">'+list.map(recipeCard).join('')+'</div>';
  if(!list.length) h+='<div class="empty"><div class="em">🍰</div>레시피가 없습니다.<br>오른쪽 위 <b>+ 레시피</b>로 첫 메뉴를 만들어 보세요.</div>';
  h+='<div class="note" style="margin-top:14px">표시되는 남는 금액은 <b>재료비·수수료</b> 기준입니다. 인건비·월세·세금까지 뺀 순이익은 아닙니다.</div>';
  return h;
}
function renderList(){
  const v=$('#rlist'); if(!v) return;
  let list=S.recipes.slice();
  if(Q) list=list.filter(r=>r.name.toLowerCase().includes(Q.toLowerCase()));
  if(FOLDER!=='all') list=list.filter(r=>(r.folder||'')===FOLDER);
  if(SORT==='rate') list.sort((a,b)=>econ(b).cr-econ(a).cr);
  else if(SORT==='cost') list.sort((a,b)=>econ(b).cost-econ(a).cost);
  else if(SORT==='name') list.sort((a,b)=>a.name.localeCompare(b.name,'ko'));
  else list.sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
  v.innerHTML=list.map(recipeCard).join('')||'<div class="empty"><div class="em">🔍</div>결과 없음</div>';
}
