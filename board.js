/* 웰컴 게시판 — 왼쪽 탭을 누르면 펼쳐지는 게시판 (읽기·내려받기: 누구나 / 글 등록은 관리자가 직접) */
(()=>{
const SB_URL='https://tgzgkusomrpdloudotzt.supabase.co', SB_KEY='sb_publishable_8WloOMXdiGxSuxlQbwMwdw_3Gt_TT_F', BUCKET='board';
const css=`
#wbTab{position:fixed;left:0;top:50%;transform:translateY(-50%);z-index:45;writing-mode:vertical-rl;background:#D4AF37;color:#141006;border:0;border-radius:0 12px 12px 0;padding:18px 9px;font:600 13.5px/1 'Wanted Sans Variable','Pretendard',sans-serif;letter-spacing:.14em;cursor:pointer;box-shadow:4px 0 24px rgba(0,0,0,.35);transition:padding .35s cubic-bezier(.25,1,.5,1)}
#wbTab:hover{padding-left:14px}
#wbTab i{display:inline-block;width:7px;height:7px;border-radius:50%;background:#141006;margin-bottom:10px}
#wbDim{position:fixed;inset:0;z-index:950;background:rgba(0,0,0,.5);opacity:0;visibility:hidden;transition:opacity .4s,visibility .4s}
#wbDim.on{opacity:1;visibility:visible}
#wb{position:fixed;left:0;top:0;bottom:0;width:min(480px,94vw);z-index:960;background:#0d0c0a;color:#efe9dc;border-right:1px solid rgba(212,175,55,.25);transform:translateX(-102%);transition:transform .55s cubic-bezier(.25,1,.5,1);display:flex;flex-direction:column;font-family:'Wanted Sans Variable','Pretendard',sans-serif;word-break:keep-all}
#wb.on{transform:none}
#wb header{display:flex;align-items:center;justify-content:space-between;padding:22px 22px 16px;border-bottom:1px solid rgba(239,233,220,.1)}
#wb h2{font-size:19px;font-weight:600;letter-spacing:-.01em}#wb h2 small{display:block;font-size:11.5px;font-weight:400;opacity:.5;margin-top:4px;letter-spacing:0}
#wb .hb{display:flex;gap:8px;align-items:center}
#wb button{font-family:inherit}
.wbBtn{height:34px;padding:0 14px;border-radius:17px;border:1px solid rgba(239,233,220,.3);background:none;color:inherit;font-size:13px;cursor:pointer;transition:background .25s,color .25s,border-color .25s}
.wbBtn:hover{border-color:#D4AF37;color:#D4AF37}
.wbBtn.g{background:#D4AF37;border-color:#D4AF37;color:#141006;font-weight:600}.wbBtn.g:hover{background:#e6c35a;color:#141006}
.wbX{width:34px;height:34px;border-radius:50%;border:0;background:rgba(239,233,220,.08);color:inherit;font-size:15px;cursor:pointer}
#wbBody{flex:1;overflow:auto;padding:8px 22px 30px;scrollbar-width:thin}
.wbItem{display:block;width:100%;text-align:left;background:none;border:0;border-bottom:1px solid rgba(239,233,220,.08);color:inherit;padding:16px 2px;cursor:pointer}
.wbItem:hover .t{color:#D4AF37}
.wbItem .t{font-size:15.5px;font-weight:500;transition:color .25s}
.wbItem .m{font-size:12px;opacity:.5;margin-top:6px;display:flex;gap:10px}
.wbPin{font-size:11px;color:#D4AF37;border:1px solid rgba(212,175,55,.5);border-radius:9px;padding:1px 7px;margin-right:6px;vertical-align:2px}
.wbEmpty{padding:60px 0;text-align:center;opacity:.5;font-size:14px;line-height:1.8}
.wbView .back{margin:10px 0 18px}
.wbView h3{font-size:21px;font-weight:600;line-height:1.35}
.wbView .m{font-size:12.5px;opacity:.5;margin:8px 0 20px}
.wbView .c{font-size:15px;line-height:1.8;white-space:pre-wrap;opacity:.88}
.wbFiles{margin-top:22px;display:grid;gap:8px}
.wbFile{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:10px;background:rgba(239,233,220,.05);border:1px solid rgba(239,233,220,.08);color:inherit;text-decoration:none;font-size:14px}
.wbFile:hover{border-color:rgba(212,175,55,.5)}
.wbFile b{flex:1;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.wbFile span{font-size:12px;opacity:.5}
.wbFile i{width:28px;height:28px;border-radius:50%;background:#D4AF37;flex:none;position:relative}
.wbFile i:after{content:"";position:absolute;left:50%;top:42%;width:7px;height:7px;border-right:1.6px solid #141006;border-bottom:1.6px solid #141006;transform:translate(-50%,-50%) rotate(45deg)}
.wbForm{display:grid;gap:12px;margin-top:14px}
.wbForm label{font-size:12.5px;opacity:.6}
.wbForm input[type=text],.wbForm input[type=email],.wbForm input[type=password],.wbForm textarea{width:100%;-webkit-appearance:none;appearance:none;box-shadow:none;background:#171511!important;border:1px solid rgba(239,233,220,.14);border-radius:10px;color:inherit;font:inherit;font-size:14.5px;padding:12px 14px;outline:none;caret-color:#D4AF37}
.wbForm input:focus,.wbForm textarea:focus{border-color:rgba(212,175,55,.6)}
.wbForm input:-webkit-autofill{-webkit-box-shadow:0 0 0 40px #171511 inset!important;-webkit-text-fill-color:#efe9dc!important}
.wbForm textarea{min-height:180px;resize:vertical;line-height:1.7}
.wbDrop{border:1.5px dashed rgba(239,233,220,.22);border-radius:10px;padding:18px;text-align:center;font-size:13.5px;opacity:.8;cursor:pointer}
.wbDrop.on{border-color:#D4AF37;color:#D4AF37}
.wbSel{display:grid;gap:6px;font-size:13px}
.wbSel div{display:flex;justify-content:space-between;gap:10px;padding:8px 12px;border-radius:8px;background:rgba(239,233,220,.05)}
.wbSel div.bad{color:#ff8a7a}
.wbMsg{font-size:13px;line-height:1.6;min-height:1em}.wbMsg.err{color:#ff8a7a}.wbMsg.ok{color:#D4AF37}
.wbRow{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}
.wbBar{height:4px;border-radius:2px;background:rgba(239,233,220,.1);overflow:hidden}.wbBar i{display:block;height:100%;width:0;background:#D4AF37;transition:width .3s}
.wbNote{font-size:12px;opacity:.5;line-height:1.6}
@media (max-width:600px){#wbTab{top:96px;bottom:auto;transform:none;padding:12px 6px;font-size:11.5px;letter-spacing:.1em;border-radius:0 10px 10px 0;opacity:.92}#wbTab i{width:6px;height:6px;margin-bottom:8px}}
`;
const st=document.createElement('style'); st.textContent=css; document.head.appendChild(st);
const el=(h)=>{const t=document.createElement('template'); t.innerHTML=h.trim(); return t.content.firstChild;};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmtSize=n=>n>=1048576?(n/1048576).toFixed(1)+'MB':n>=1024?Math.round(n/1024)+'KB':n+'B';
const fmtDate=d=>{const x=new Date(d);return `${x.getFullYear()}.${String(x.getMonth()+1).padStart(2,'0')}.${String(x.getDate()).padStart(2,'0')}`;};

const tab=el('<button id="wbTab" aria-controls="wb" aria-expanded="false"><i></i>웰컴 게시판</button>');
const dim=el('<div id="wbDim"></div>');
const pane=el(`<aside id="wb" aria-label="웰컴 게시판" aria-hidden="true">
  <header><h2>웰컴 게시판<small>웰컴드론 소식 · 자료실</small></h2><div class="hb"><button class="wbX" id="wbClose" aria-label="닫기">✕</button></div></header>
  <div id="wbBody"></div></aside>`);
document.body.append(tab,dim,pane);
const body=pane.querySelector('#wbBody');
const open=()=>{pane.classList.add('on');dim.classList.add('on');pane.setAttribute('aria-hidden','false');tab.setAttribute('aria-expanded','true');document.documentElement.style.overflow='hidden';try{window.lenis&&window.lenis.stop()}catch(e){} if(!loaded) list();};
const close=()=>{pane.classList.remove('on');dim.classList.remove('on');pane.setAttribute('aria-hidden','true');tab.setAttribute('aria-expanded','false');document.documentElement.style.overflow='';try{window.lenis&&window.lenis.start()}catch(e){}};
tab.onclick=open; dim.onclick=close; pane.querySelector('#wbClose').onclick=close;
addEventListener('keydown',e=>{if(e.key==='Escape'&&pane.classList.contains('on'))close();});
['wheel','touchmove'].forEach(ev=>pane.addEventListener(ev,e=>e.stopPropagation(),{passive:true}));
pane.setAttribute('data-lenis-prevent','');

let sb=null, loaded=false, posts=[];
function loadSB(){ return new Promise((res,rej)=>{ if(window.supabase) return res(); const s=document.createElement('script'); s.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js'; s.onload=res; s.onerror=rej; document.head.appendChild(s); }); }
async function init(){ if(sb) return; await loadSB(); sb=window.supabase.createClient(SB_URL,SB_KEY,{auth:{persistSession:false,autoRefreshToken:false}}); }
async function list(){
  loaded=true; body.innerHTML='<div class="wbEmpty">불러오는 중…</div>';
  try{ await init(); }catch(e){ body.innerHTML='<div class="wbEmpty">게시판을 불러오지 못했어요.<br>잠시 후 다시 열어주세요.</div>'; return; }
  const {data,error}=await sb.from('posts').select('id,created_at,title,author_name,files,pinned').order('pinned',{ascending:false}).order('created_at',{ascending:false}).limit(100);
  if(error){ body.innerHTML='<div class="wbEmpty">게시판을 불러오지 못했어요.</div>'; return; }
  posts=data||[];
  if(!posts.length){ body.innerHTML='<div class="wbEmpty">아직 올라온 글이 없어요.</div>'; return; }
  body.innerHTML='';
  posts.forEach(p=>{ const n=(p.files||[]).length; const b=el(`<button class="wbItem"><div class="t">${p.pinned?'<span class="wbPin">공지</span>':''}${esc(p.title)}</div><div class="m"><span>${esc(p.author_name||'웰컴드론')}</span><span>${fmtDate(p.created_at)}</span>${n?`<span>첨부 ${n}개</span>`:''}</div></button>`); b.onclick=()=>view(p.id); body.appendChild(b); });
}
async function view(id){
  body.innerHTML='<div class="wbEmpty">불러오는 중…</div>';
  const {data:p,error}=await sb.from('posts').select('*').eq('id',id).single();
  if(error||!p){ body.innerHTML='<div class="wbEmpty">글을 찾을 수 없어요.</div>'; return; }
  const v=el(`<div class="wbView"><button class="wbBtn back">← 목록</button><h3>${esc(p.title)}</h3><div class="m">${esc(p.author_name||'웰컴드론')} · ${fmtDate(p.created_at)}</div><div class="c">${esc(p.body)}</div><div class="wbFiles"></div></div>`);
  v.querySelector('.back').onclick=list;
  const fl=v.querySelector('.wbFiles');
  (p.files||[]).forEach(f=>{ const url=f.url||sb.storage.from(BUCKET).getPublicUrl(f.path,{download:f.name}).data.publicUrl;
    fl.appendChild(el(`<a class="wbFile" href="${esc(url)}" target="_blank" rel="noopener" download="${esc(f.name)}"><i></i><b>${esc(f.name)}</b><span>${f.size?fmtSize(f.size):''}</span></a>`)); });
  body.innerHTML=''; body.appendChild(v);
}
})();
