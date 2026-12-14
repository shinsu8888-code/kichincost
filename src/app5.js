/* ---------- native save / share (Capacitor Filesystem + Share) ---------- */
var XL_LAST=null;

function xlCap(){ return (typeof window!=='undefined' && window.Capacitor) ? window.Capacitor : null; }
function xlIsNative(){
  const C=xlCap(); if(!C) return false;
  try{ if(typeof C.isNativePlatform==='function') return !!C.isNativePlatform(); return !!C.isNative; }catch(e){ return false; }
}
function xlNativePlugin(name){
  const C=xlCap(); if(!C) return null;
  try{ if(C.Plugins && C.Plugins[name]) return C.Plugins[name]; }catch(e){}
  try{ if(typeof C.registerPlugin==='function') return C.registerPlugin(name); }catch(e){}
  return null;
}
function xlB64(text){ try{ return btoa(unescape(encodeURIComponent(text))); }catch(e){ return ''; } }
function xlShowPath(dir, name){
  if(dir==='EXTERNAL') return 'Android/data/com.rockcost.app/files/'+name;
  if(dir==='DOCUMENTS') return 'Documents/'+name;
  return '앱 내부 캐시 폴더/'+name;
}
async function xlWrite(name, data){
  const FS=xlNativePlugin('Filesystem');
  if(!FS) return {native:true, err:'파일 저장 모듈(Filesystem)을 불러오지 못했습니다. 앱을 다시 설치해 주세요.'};
  let res=null, dir='EXTERNAL';
  try{ res=await FS.writeFile({path:name, data:data, directory:'EXTERNAL', recursive:true}); }
  catch(e1){
    try{ dir='CACHE'; res=await FS.writeFile({path:name, data:data, directory:'CACHE', recursive:true}); }
    catch(e2){ return {native:true, err:'저장 실패: '+((e2&&e2.message)||'알 수 없는 오류')}; }
  }
  const uri=(res&&res.uri)||'';
  XL_LAST={name:name, uri:uri, dir:dir, path:xlShowPath(dir,name)};
  return {native:true, uri:uri, dir:dir, path:XL_LAST.path, name:name};
}
function xlShare(uri){
  const SH=xlNativePlugin('Share');
  if(XL_LAST) XL_LAST.shareErr='';
  if(!SH || !uri){ if(XL_LAST) XL_LAST.shareErr='공유 모듈을 불러오지 못했습니다'; return Promise.resolve(false); }
  return SH.share({title:(XL_LAST&&XL_LAST.name)||'rockcost', files:[uri], dialogTitle:'저장하거나 보낼 곳을 고르세요'})
    .then(()=>true)
    .catch(e=>{ if(XL_LAST) XL_LAST.shareErr=(e&&e.message)?e.message:String(e||'알 수 없는 오류'); return false; });
}
function xlDoneSheet(title, r, shared){
  const h='<div class="card">'+
    '<div class="muted">파일 이름</div><div style="word-break:break-all;margin:2px 0 12px"><b>'+esc(r.name)+'</b></div>'+
    '<div class="muted">앱 안 저장 위치</div><div style="word-break:break-all;margin:2px 0 12px">'+esc(r.path)+'</div>'+
    (shared?'<span class="pill good">공유 시트를 열었습니다</span>':'<span class="pill bad">공유 시트를 열지 못했습니다</span>'+(XL_LAST&&XL_LAST.shareErr?'<div class="muted" style="margin-top:6px">사유: '+esc(XL_LAST.shareErr)+'</div>':''))+
    '<div class="note" style="margin-top:12px">공유 시트에서 <b>파일</b>(내 파일·다운로드)이나 <b>드라이브</b>를 고르면 그곳에 실제 파일이 저장됩니다. 시트를 그냥 닫으면 위 앱 폴더에만 남습니다. PC로 옮길 때는 카카오톡 <b>나에게 보내기</b>나 메일이 가장 빠릅니다.</div>'+
    '<button class="btn wide" style="margin-top:12px" data-act="xlReshare">공유 시트 다시 열기</button>'+
    '</div>';
  openSheet(title, h, '');
}
async function xlSaveAndReport(wb, filename, okMsg){
  if(!xlIsNative()){ window.XLSX.writeFile(wb, filename); toast(okMsg); return; }
  let data='';
  try{ data=window.XLSX.write(wb,{bookType:'xlsx',type:'base64'}); }
  catch(e){ toast('엑셀 생성 실패: '+((e&&e.message)||'')); return; }
  const r=await xlWrite(filename, data);
  if(r.err){ toast(r.err); return; }
  const shared=await xlShare(r.uri);
  xlDoneSheet('엑셀 내보내기 완료', r, shared);
}
async function xlSaveText(name, text, mime){
  if(!xlIsNative()) return false;
  const r=await xlWrite(name, xlB64(text));
  if(r.err){ toast(r.err); return false; }
  const shared=await xlShare(r.uri);
  xlDoneSheet('내보내기 완료', r, shared);
  return true;
}
document.addEventListener('click',function(ev){
  const t=ev.target, el=(t&&t.closest)?t.closest('[data-act="xlReshare"]'):null;
  if(!el) return;
  ev.preventDefault(); ev.stopPropagation();
  if(XL_LAST && XL_LAST.uri) xlShare(XL_LAST.uri).then(ok=>{ if(!ok) toast('공유 시트를 열지 못했습니다'); });
  else toast('공유할 파일이 없습니다');
}, true);
