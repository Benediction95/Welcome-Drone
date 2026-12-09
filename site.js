/* Welcome Drone — shared site behaviour: logo loader, scroll reveal, nav, mobile menu, media fallback */
(function(){
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
window.$=window.$||$; window.$$=window.$$||$$;

/* original links first; if one can't load (e.g. a sandboxed preview) use the bundled copy */
$$('video[data-fb],img[data-fb]').forEach(m=>{
  const fb=()=>{ if(m.dataset.used) return; m.dataset.used=1; m.src=m.dataset.fb; if(m.tagName==='VIDEO'){ m.load(); if(m.autoplay) m.play().catch(()=>{}); } };
  m.addEventListener('error',fb); if(m.error || (m.tagName==='IMG' && m.complete && !m.naturalWidth && m.getAttribute('src'))) fb();
});

/* logo loader */
const REC=/[?&]rec/.test(location.search), ld=$('#loader');
if(ld) ld.querySelector('.w').innerHTML='<img class="glow" src="img/logo_full.webp" alt=""><img src="img/logo_full.webp" alt="웰컴드론">';
function ready(){
  $$('.hero .rv').forEach((e,k)=>setTimeout(()=>e.classList.add('in'),250+k*110));
  $$('.hero .fade').forEach((e,k)=>setTimeout(()=>e.classList.add('in'),700+k*120));
  document.dispatchEvent(new Event('site:ready'));
}
if(REC||!ld){ if(ld) ld.remove(); ready(); document.dispatchEvent(new Event('site:ready')); }
else setTimeout(()=>{ ld.classList.add('out'); setTimeout(()=>ld.remove(),1000); ready(); },1150);

/* reveal on scroll */
const io=new IntersectionObserver(es=>es.forEach(e=>{ if(e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target);} }),{threshold:.16,rootMargin:'0px 0px -6% 0px'});
$$('.rv,.fade').forEach(e=>{ if(!e.closest('.hero')) io.observe(e); });
$$('h1 .rv,h2 .rv').forEach(e=>{ const i=[...e.parentElement.children].indexOf(e); if(e.firstElementChild) e.firstElementChild.style.transitionDelay=(i*.1)+'s'; });

/* play videos only while on screen */
const vio=new IntersectionObserver(es=>es.forEach(e=>{ const v=e.target; if(e.isIntersecting) v.play().catch(()=>{}); else v.pause(); }),{threshold:.12});

/* start downloading a clip about one screen before it scrolls into view */
const pio=new IntersectionObserver(es=>es.forEach(e=>{ if(e.isIntersecting){ const v=e.target; if(v.preload==='none') v.preload='auto'; pio.unobserve(v);} }),{rootMargin:'0px 0px 100% 0px'});
document.querySelectorAll('video').forEach(v=>pio.observe(v));
$$('video:not(.keep)').forEach(v=>{ if(!v.closest('.hero')) vio.observe(v); });

/* nav */
let lastY=0; const hv=$('.hero video,.hero img.bg');
addEventListener('scroll',()=>{
  const y=scrollY, nav=$('#nav'), mo=$('#mnav');
  nav.classList.toggle('solid',y>40);
  nav.classList.toggle('hide',y>innerHeight*.6 && y>lastY+4 && !(mo&&mo.classList.contains('on')));
  if(y<lastY-4) nav.classList.remove('hide');
  lastY=y;
  if(hv && y<innerHeight) hv.style.transform=`scale(${1.08+y/innerHeight*.08}) translateY(${y*.18}px)`;
},{passive:true});
$('#nav').classList.toggle('solid',scrollY>40);

/* mobile menu */
const mb=$('#menuBtn'), mn=$('#mnav');
if(mb&&mn){ mb.onclick=()=>mn.classList.add('on'); $('#mClose').onclick=()=>mn.classList.remove('on'); $$('#mnav a').forEach(a=>a.addEventListener('click',()=>mn.classList.remove('on'))); }
})();
