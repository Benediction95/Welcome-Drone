/* 웰컴드론 — 신버전 / 구버전 전환 버튼 (양쪽 사이트 공통) */
(function(){
  var path = location.pathname, classic = /\/classic\//.test(path);
  var here = decodeURIComponent(path.split('/').pop() || 'index.html');
  var both = ['index.html','about.html','agri.html','industrial.html','solution.html','photo.html','contact.html'];
  var toNew = {'t25.html':'agri.html','t70p.html':'agri.html','flycart100.html':'agri.html'};
  var isSol = /^solution-(coastguard|forest|highway|kepco|kwater)\.html$/.test(here);
  var newPage = (both.indexOf(here) > -1 || isSol) ? here : (toNew[here] || (/^solution-/.test(here) ? 'solution.html' : 'index.html'));
  var oldPage = (both.indexOf(here) > -1 || isSol) ? here : 'index.html';
  var newHref = (classic ? '../' : '') + newPage;
  var oldHref = classic ? (here) : 'classic/' + oldPage;
  if (!classic && !isSol && toNew[here] === undefined && both.indexOf(here) === -1) oldHref = 'classic/index.html';

  var css = '.wdVer{display:inline-flex;align-items:center;position:relative;padding:3px;border:1px solid rgba(212,175,55,.45);border-radius:999px;background:rgba(10,10,12,.55);font-family:inherit;font-size:12px;line-height:1;white-space:nowrap;flex:none}'
    + '.wdVer a{position:relative;z-index:1;padding:7px 12px;border-radius:999px;color:rgba(236,236,236,.7);text-decoration:none;transition:color .3s}'
    + '.wdVer a:hover{color:#fff}.wdVer a.on{color:#141414;font-weight:600}'
    + '.wdVer i{position:absolute;top:3px;bottom:3px;border-radius:999px;background:linear-gradient(180deg,#f3cd6b,#d4af37);transition:left .45s cubic-bezier(.16,1,.3,1),width .45s cubic-bezier(.16,1,.3,1)}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  function pill(){
    var d = document.createElement('div'); d.className = 'wdVer'; d.setAttribute('aria-label','홈페이지 버전 선택');
    d.innerHTML = '<i></i><a href="' + newHref + '"' + (classic ? '' : ' class="on" aria-current="page"') + '>신버전</a>'
                + '<a href="' + oldHref + '"' + (classic ? ' class="on" aria-current="page"' : '') + '>구버전</a>';
    function place(){ var on = d.querySelector('a.on'), k = d.querySelector('i'); if (on) { k.style.left = on.offsetLeft + 'px'; k.style.width = on.offsetWidth + 'px'; } }
    requestAnimationFrame(place); window.addEventListener('load', place);
    d.querySelectorAll('a').forEach(function(a){ a.addEventListener('click', function(e){
      if (a.classList.contains('on')) { e.preventDefault(); return; }
      e.preventDefault(); d.querySelectorAll('a').forEach(function(x){ x.classList.toggle('on', x === a); }); place();
      setTimeout(function(){ location.href = a.getAttribute('href'); }, 280);
    }); });
    return d;
  }

  /* 관리자용 버튼 — 납품 서류 프로그램(Claude 아티팩트)으로 이동. 비밀번호는 지문 값(SHA-256)만 보관 */
  var ADMIN_URL='https://claude.ai/artifact/1JF1wiH4hE1RrMXFT7rrkY';
  var ADMIN_HASH='8b6e1fddef4c7409394283a39d502f872c2da0c7b7004374e4871585d76ed952';
  var acss='.wdAdm{display:inline-flex;align-items:center;gap:6px;padding:8px 13px;border:1px solid rgba(212,175,55,.45);border-radius:999px;background:rgba(10,10,12,.55);color:rgba(236,236,236,.8);font:inherit;font-size:12px;line-height:1;white-space:nowrap;cursor:pointer;flex:none;transition:color .3s,border-color .3s}'
    +'.wdAdm:hover{color:#fff;border-color:#d4af37}.wdAdm svg{width:12px;height:12px;fill:none;stroke:currentColor;stroke-width:1.6}'
    +'.wdAdmM{position:fixed;inset:0;z-index:10000;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.6);backdrop-filter:blur(4px);padding:16px}'
    +'.wdAdmM.on{display:flex}.wdAdmM form{width:100%;max-width:340px;background:#0e0e11;border:1px solid rgba(212,175,55,.35);border-radius:18px;padding:26px 24px 22px;color:#ececec;font-family:inherit;box-shadow:0 30px 80px rgba(0,0,0,.6)}'
    +'.wdAdmM h3{margin:0 0 4px;font-size:18px;font-weight:600;color:#f3cd6b}.wdAdmM p{margin:0 0 18px;font-size:12.5px;color:rgba(236,236,236,.55)}'
    +'.wdAdmM label{display:block;font-size:12px;color:rgba(236,236,236,.6);margin:0 0 12px}.wdAdmM input{display:block;width:100%;box-sizing:border-box;margin-top:5px;padding:11px 12px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:#16161b;color:#fff;font:inherit;font-size:16px;outline:none}'
    +'.wdAdmM input:focus{border-color:#d4af37}.wdAdmM .e{min-height:18px;font-size:12px;color:#ff8a8f;margin:-2px 0 8px}'
    +'.wdAdmM .r{display:flex;gap:8px;justify-content:flex-end}.wdAdmM button{padding:10px 16px;border-radius:10px;border:1px solid rgba(255,255,255,.16);background:transparent;color:#ececec;font:inherit;font-size:14px;cursor:pointer}'
    +'.wdAdmM button.go{background:linear-gradient(180deg,#f3cd6b,#d4af37);border-color:#d4af37;color:#141414;font-weight:600}';
  var ast=document.createElement('style'); ast.textContent=acss; document.head.appendChild(ast);
  function sha(t){ if(!(window.crypto&&crypto.subtle)) return Promise.resolve(''); return crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)).then(function(b){return Array.prototype.map.call(new Uint8Array(b),function(x){return ('0'+x.toString(16)).slice(-2)}).join('')}); }
  var modal=null;
  function openAdmin(){
    try{ if(sessionStorage.getItem('wdAdm')==='1'){ window.open(ADMIN_URL,'_blank','noopener'); return; } }catch(e){}
    if(!modal){
      modal=document.createElement('div'); modal.className='wdAdmM';
      modal.innerHTML='<form autocomplete="off"><h3>관리자용</h3><p>납품 서류 프로그램으로 이동해요</p>'
        +'<label>아이디<input name="u" autocomplete="username" required></label>'
        +'<label>비밀번호<input name="p" type="password" autocomplete="current-password" required></label>'
        +'<div class="e" aria-live="polite"></div><div class="r"><button type="button" class="x">닫기</button><button class="go">들어가기</button></div></form>';
      document.body.appendChild(modal);
      var f=modal.querySelector('form'), err=modal.querySelector('.e');
      modal.addEventListener('click',function(e){ if(e.target===modal||e.target.classList.contains('x')) modal.classList.remove('on'); });
      document.addEventListener('keydown',function(e){ if(e.key==='Escape') modal.classList.remove('on'); });
      f.addEventListener('submit',function(e){
        e.preventDefault(); var w=window.open('','_blank');
        sha('wd-admin|'+f.u.value.trim()+'|'+f.p.value).then(function(h){
          if(h===ADMIN_HASH){ try{sessionStorage.setItem('wdAdm','1')}catch(x){} f.reset(); err.textContent=''; modal.classList.remove('on');
            if(w){ w.opener=null; w.location.href=ADMIN_URL; } else location.href=ADMIN_URL; }
          else { if(w) w.close(); err.textContent='아이디 또는 비밀번호가 맞지 않아요'; f.p.value=''; f.p.focus(); }
        });
      });
    }
    modal.classList.add('on'); setTimeout(function(){ modal.querySelector('input').focus(); },30);
  }
  function admBtn(){
    var b=document.createElement('button'); b.type='button'; b.className='wdAdm'; b.setAttribute('aria-label','관리자용');
    b.innerHTML='<svg viewBox="0 0 12 12"><rect x="2.2" y="5.2" width="7.6" height="5.3" rx="1"/><path d="M3.9 5.2V3.8a2.1 2.1 0 0 1 4.2 0v1.4"/></svg>관리자용';
    b.addEventListener('click',openAdmin); return b;
  }

  function mount(){
    var nav;
    if (classic && (nav = document.getElementById('navbar'))) {          // 구버전 (Tailwind 메뉴)
      var desk = nav.querySelector('.lg\\:flex'), mob = nav.querySelector('.lg\\:hidden.flex');
      if (desk) { var p = pill(); p.style.marginLeft = '22px'; desk.appendChild(p); var ab = admBtn(); ab.style.marginLeft = '10px'; desk.appendChild(ab); }
      if (mob) { var q = pill(); q.style.marginRight = '14px'; mob.insertBefore(q, mob.firstChild); var am = admBtn(); am.style.marginRight = '8px'; mob.insertBefore(am, q.nextSibling); }
      return;
    }
    if ((nav = document.getElementById('nav'))) {                         // 신버전 메인·서브 페이지
      var anchor = document.getElementById('menuBtn');
      nav.insertBefore(pill(), anchor || null); var a2 = admBtn(), g = parseFloat(getComputedStyle(nav).columnGap) || 0; a2.style.marginLeft = (g > 12 ? (10 - g) : 8) + 'px'; nav.insertBefore(a2, anchor || null); return;
    }
    if ((nav = document.querySelector('nav .right'))) { var r = pill(); r.style.marginLeft = '6px'; nav.appendChild(r); var a3 = admBtn(); a3.style.marginLeft = '8px'; nav.appendChild(a3); return; }   // 신버전 농업용·산업용
    var f = pill(); f.style.cssText = 'position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:9999';
    document.body.appendChild(f);
    var a4 = admBtn(); a4.style.cssText = 'position:fixed;top:14px;right:14px;z-index:9999'; document.body.appendChild(a4);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
