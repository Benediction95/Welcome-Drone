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

  function mount(){
    var nav;
    if (classic && (nav = document.getElementById('navbar'))) {          // 구버전 (Tailwind 메뉴)
      var desk = nav.querySelector('.lg\\:flex'), mob = nav.querySelector('.lg\\:hidden.flex');
      if (desk) { var p = pill(); p.style.marginLeft = '22px'; desk.appendChild(p); }
      if (mob) { var q = pill(); q.style.marginRight = '14px'; mob.insertBefore(q, mob.firstChild); }
      return;
    }
    if ((nav = document.getElementById('nav'))) {                         // 신버전 메인·서브 페이지
      var anchor = document.getElementById('menuBtn');
      nav.insertBefore(pill(), anchor || null); return;
    }
    if ((nav = document.querySelector('nav .right'))) { var r = pill(); r.style.marginLeft = '6px'; nav.appendChild(r); return; }   // 신버전 농업용·산업용
    var f = pill(); f.style.cssText = 'position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:9999';
    document.body.appendChild(f);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
