/* 웰컴드론 — 관리자용 버튼 (구버전 홈페이지는 2026-12-17 정리, 신버전/구버전 전환 버튼도 함께 뺌) */
(function(){
  /* 관리자용 버튼 — 관리자 페이지(admin.html)로 이동. 로그인·고객 정보는 그 페이지에서 비밀번호로 잠가서 다룸 */
  var acss='.wdAdm{display:inline-flex;align-items:center;gap:6px;padding:8px 14px;border:1px solid rgba(212,175,55,.45);border-radius:999px;background:rgba(10,10,12,.55);color:inherit;font:inherit;line-height:1;white-space:nowrap;cursor:pointer;flex:none;transition:color .3s,border-color .3s}'
    +'.wdAdm:hover{color:#fff;border-color:#d4af37}.wdAdm svg{width:12px;height:12px;fill:none;stroke:currentColor;stroke-width:1.6}';
  /* 글씨는 옆 메뉴와 같은 폰트·크기·굵기 */
  acss+='#nav>.wdAdm{font-size:14px;color:rgba(236,236,236,.86)}@media (max-width:1100px){#nav>.wdAdm{font-size:13px}}@media (max-width:640px){#nav{gap:14px!important}#nav .logo{white-space:nowrap}#menuBtn{flex:none}}@media (max-width:380px){#nav{gap:8px!important}#nav>.wdAdm{padding:8px 10px}}';
  var ast=document.createElement('style'); ast.textContent=acss; document.head.appendChild(ast);
  function openAdmin(){ location.href='admin.html'; }
  function admBtn(){
    var b=document.createElement('button'); b.type='button'; b.className='wdAdm'; b.setAttribute('aria-label','관리자용');
    b.innerHTML='<svg viewBox="0 0 12 12"><rect x="2.2" y="5.2" width="7.6" height="5.3" rx="1"/><path d="M3.9 5.2V3.8a2.1 2.1 0 0 1 4.2 0v1.4"/></svg>관리자용';
    b.addEventListener('click',openAdmin); return b;
  }

  function mount(){
    var nav;
    if ((nav = document.querySelector('nav .right'))) { nav.appendChild(admBtn()); return; }   // 농업용·산업용: 다른 메뉴와 같은 간격
    if ((nav = document.getElementById('nav'))) {                         // 메인·서브 페이지
      var anchor = document.getElementById('menuBtn');
      nav.insertBefore(admBtn(), anchor || null); return;
    }
    var a4 = admBtn(); a4.style.cssText = 'position:fixed;top:14px;right:14px;z-index:9999'; document.body.appendChild(a4);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
