/* 웰컴드론 — Dock 기체 3D (Matrice 5TD + Dock 4, Matrice 4D). m3d.js 의 DockView 가 불러 씀. 미리보기 페이지(2026-12-29 승인)의 움직임을 그대로 옮김
   첫 화면은 늘 Dock 안에 앉은 모습. mode 0 = Dock 위에 떠 있음, 1 = 기체만, 2 = Dock 안, 3 = 배터리 교체 */
import * as T from 'three';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
const SURF=[
  [/^(도크 흰색|교체 흰색)/, .00010,.050,.00030,.16,.035,.05,.46],
  [/^도크 옅은회색/, .00012,.050,.00022,.18,.05,.06,.50],
  [/^(도크 회색|도크 꼬리)/, .00034,.060,.00016,.20,.10,.10,.62],
  [/^(도크 짙은회색|교체 (짙은|회색|집게))/, .00026,.060,.00016,.20,.12,.12,.58],
  [/^(도크 검정|교체 검정)/, .00020,.050,.00004,.07,.14,.06,.66],
  [/^도크 고무/, .00020,.050,.00030,.14,.20,0,.86],
  [/^도크 (노랑|빨강)/, .00005,.040,.00014,.16,.07,.06,null],
  [/^(도크 나사|교체 쇠|은색)/, .00003,.030,.00006,.24,.10,.22,null],
  [/^(몸체 회백|안테나|배터리 회색)/, .000032,.022,.00001,.08,.02,.02,.52],
  [/^(짐벌|걸쇠|단추|몸체 이음)/, .00004,.022,.00002,.10,.08,.04,null],
  [/^날개($|\.)/, .000025,.022,.00001,.06,.08,.05,.60],
  [/^날개끝/, .00006,.030,.00006,.18,.10,.06,.50],
  [/^(모터|검정|무광)/, .000022,.022,.00001,.10,.10,.05,null]
];
const GR={};      // 질감은 기체끼리 같이 씀
const img=(f,rep,V)=>GR[f]||(GR[f]=new Promise((ok,no)=>new T.TextureLoader().load('model/'+f+'.webp'+V,t=>{ if(rep) t.wrapS=t.wrapT=T.RepeatWrapping; else t.flipY=false; t.anisotropy=8; ok(t); },0,no)));
export async function build(v,o){ const {S,cam,oc,R,key,cv}=v, {LITE,CALM,VER,loader}=o, TT={}, Y=new T.Vector3(0,1,0), Q=new T.Quaternion(), W=d=>Math.atan2(Math.sin(d),Math.cos(d)), ease=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt)), sm=x=>{ x=Math.max(0,Math.min(1,x)); return x*x*(3-2*x); };
let got=0; const load=(f,w)=>new Promise((ok,no)=>loader.load('model/'+f+'.glb'+VER,g=>{ got+=w; v.bar.firstChild.style.width=got*100+'%'; ok(g.scene); },0,no)), say=s=>{ if(v.sayE.textContent!==s) v.sayE.textContent=s; }, [B2,B1,B3]=v.ctl.children;
const C=v.C, env=async()=>{ const b=await (await fetch('model/studio.hdr'+VER)).arrayBuffer(), h=new HDRLoader().parse(b), q=new T.DataTexture(h.data,h.width,h.height,T.RGBAFormat,h.type); q.mapping=T.EquirectangularReflectionMapping; q.minFilter=q.magFilter=T.LinearFilter; q.flipY=true; q.needsUpdate=true; const g=new T.PMREMGenerator(R); S.environment=v.envS=g.fromEquirectangular(q).texture; g.dispose(); q.dispose(); S.environmentIntensity=.55; };
const tex=ao=>Promise.all([['g','d_grain',1],['s','d_spot',1],['f','d_fiber',1],...ao].map(async([k,f,r])=>{ TT[k]=await img(f,r,VER); }).concat(env()));
function skin(root,ao){ const seen=new Set(); root.traverse(o=>{ if(!o.isMesh) return; const g=o.geometry; if(!g.attributes.uv1&&g.attributes.uv){ g.setAttribute('uv1',g.attributes.uv); } const m=o.material; if(seen.has(m)) return; seen.add(m); const K=SURF.find(k=>k[0].test(m.name)); if(/앞유리|로고|표시등|배터리.칸/.test(m.name)) return;
    m.aoMap=TT[ao]; m.aoMap.channel=1; m.aoMapIntensity=1; if(K&&K[7]!=null) m.roughness=K[7]; const old=m.onBeforeCompile, had=Object.hasOwn(m,'onBeforeCompile'); m.customProgramCacheKey=()=>(K?'k':'n')+(m.userData.lid?'l':'')+(m.userData.x?'x':'');
    m.onBeforeCompile=s=>{ if(had) old(s);
      s.fragmentShader=s.fragmentShader.replace('#include <aomap_fragment>',`#include <aomap_fragment>
{float ao=texture2D(aoMap,vAoMapUv).r;float k=mix(.42,1.,smoothstep(.12,.85,ao));reflectedLight.directDiffuse*=k;reflectedLight.directSpecular*=k;}`);
      if(!K) return;
      Object.assign(s.uniforms,{tG:{value:TT.g},tS:{value:TT.s},tF:{value:TT.f},uA:{value:new T.Vector4(K[1],1/K[2],K[3],K[4])},uB:{value:new T.Vector2(K[5],K[6])}});
      s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vP,vQ;').replace('#include <begin_vertex>','#include <begin_vertex>\nvP=position;vQ=normal;');
      s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vP,vQ;uniform sampler2D tG,tS,tF;uniform vec4 uA;uniform vec2 uB;vec3 tw;float dS,dF,dH;
float tri(sampler2D t,vec3 p){${LITE?'vec2 u=tw.x>.5?p.zy:tw.y>.5?p.xz:p.xy;return texture2D(t,u).r;':'return texture2D(t,p.zy).r*tw.x+texture2D(t,p.xz).r*tw.y+texture2D(t,p.xy).r*tw.z;'}}`)
       .replace('#include <color_fragment>',`#include <color_fragment>
tw=pow(abs(normalize(vQ)),vec3(6.));tw/=tw.x+tw.y+tw.z;dS=tri(tS,vP*2.3)*.6+tri(tS,vP.yzx*9.7+.37)*.4;dF=uB.y>0.?tri(tF,vP*5.):0.;
float dG=tri(tG,vP*uA.y);dH=(dG-.5)*uA.x+(dS-.5)*uA.z;
diffuseColor.rgb*=max(.2,1.+(dS-.5)*uB.x*2.+(dG-.5)*uB.x*.9+dF*uB.y*1.2);`)
       .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
roughnessFactor=clamp(roughnessFactor+(dS-.5)*uA.w*2.+(dG-.5)*uA.w*.6+dF*uB.y*.5,.08,1.);`)
       .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
{vec3 q=-vViewPosition,sx=dFdx(q),sy=dFdy(q),r1=cross(sy,normal),r2=cross(normal,sx);float d=dot(sx,r1);vec2 g=vec2(dFdx(dH),dFdy(dH));float fd=exp(-length(vViewPosition)*.10);vec3 nn=abs(d)*normal-sign(d)*fd*(g.x*r1+g.y*r2);float ll=length(nn);if(ll>1e-12)normal=nn/ll;}`); }; }); }

let sk0; function sky(){ if(sk0) return sk0; const c=document.createElement('canvas'); c.width=1024; c.height=512; const x=c.getContext('2d'), g=x.createLinearGradient(0,0,0,512); [[0,'#8295a6'],[.34,'#b9c6cf'],[.46,'#e4e9e8'],[.492,'#d3dad2'],[.515,'#53624f'],[.55,'#66745a'],[.62,'#93a080'],[.78,'#7c8a6a'],[1,'#4a5545']].forEach(([a,b])=>g.addColorStop(a,b)); x.fillStyle=g; x.fillRect(0,0,1024,512); const t=new T.CanvasTexture(c); t.mapping=T.EquirectangularReflectionMapping; t.colorSpace=T.SRGBColorSpace; return sk0=t; }
return C.dock?withDock():alone();
// ───────── Dock 에 앉는 기체
async function withDock(){ const K=.0025*387.5/507, SEAT=459*K, HOVER=960*K; let lidL,lidR,cup,tilt; const dm=[],pre=[],hubs=[],dcast=[];
let mode=2, k=1, lid=0, fade=1, lidWant=0, idle=0, spin=0, moving=true, t=0, hold=false, stow=1, ph=0, x=0, swap=null, end=0, turn=false, sh='', fr=0;
const tb=()=>innerWidth>=640&&!v.ctl.style.bottom;      // 단추가 화면 위쪽에 놓이는 낮은 화면에서는 조금 내려서 보여 줌
const views={0:()=>[tb()?1.56:1.38,v.dist*1.32],1:()=>[HOVER+.14,Math.min(cam.position.distanceTo(oc.target),v.dist*.55)],2:()=>[tb()?.86:.76,v.dist*1.04],3:()=>x>.02||swap?[.82,v.dist*.52]:[.72,v.dist*.86]};
function setMode(m){ if(m===mode) return; mode=m; moving=true; if(m===1) idle=0; lidWant=m>=2?1:0; if(m===3){ turn=true; end=0; } names(); }
function names(){ B3.textContent=mode===3?'교체 그만 보기':'배터리 교체 보기'; B3.setAttribute('aria-pressed',mode===3); B1.textContent=mode===2?'이륙':'착륙'; }
v.act=q=>{ if(q==='swap'){ if(mode===3){ setMode(2); if(k>=1) lidWant=0; } else setMode(3); idle=99; } else if(q==='fly'){ setMode(mode===2?0:2); idle=99; } else if(q==='lid'){ if(mode===1){ setMode(0); idle=99; } else lidWant=lidWant?0:1; } };
oc.addEventListener('start',()=>{ hold=true; idle=0; turn=false; }); oc.addEventListener('end',()=>{ hold=false; idle=0; });
let px=0,py=0; cv.addEventListener('pointerdown',e=>{ px=e.clientX; py=e.clientY; }); cv.addEventListener('pointermove',e=>{ if(hold&&mode===0&&Math.hypot(e.clientX-px,e.clientY-py)>8) setMode(1); });
cv.addEventListener('wheel',()=>{ idle=0; if(mode===0) setMode(1); moving=false; },{passive:true}); cv.addEventListener('touchmove',e=>{ if(e.touches.length>1) moving=false; },{passive:true});
function dockOpacity(o){ const mid=o>.002&&o<.998; dock.visible=o>.002; const g=sm(x), a=mid||g>0; for(const m of dm){ m.transparent=a; m.opacity=(mid?o:1)*(/꼬리/.test(m.name)?1-g:1); m.userData.x.value=g*(m.userData.lid?1.25:1); if(m.userData.w!==a) m.needsUpdate=true; m.userData.w=a; } for(const p of pre) p.visible=a&&!(g>0&&(p.userData.lid||/꼬리/.test(p.parent.material.name))); }
function step(dt){ if(!v.dist) return; t+=dt; idle+=dt; if(mode===1&&!hold&&idle>14) setMode(0);
  // 착륙: 뚜껑이 거의 열린 뒤 내려오고, 떠오른 뒤에 닫힘
  const wantK=mode>=2?1:0, sp=CALM?4:1; doSwap(dt); if(wantK){ if(lid>.86||k>0) k=Math.min(1,k+dt/3.4*sp); } else if(k<1||(spin>.85&&lid>.95&&x<=0)) k=Math.max(0,k-dt/2.4*sp);
  let lw=lidWant; if(k>.02&&(k<.985||mode<2)&&x<=0) lw=1; if(mode>=2&&k<1) lw=1; if(mode===3&&k>=1) lw=stow<.95?1:0; if(x>0) lw=0; lid+=Math.max(-dt/2.2*sp,Math.min(dt/2.2*sp,lw-lid));
  fade=Math.max(0,Math.min(1,fade+(mode===1?-1:1)*dt/1.3)); dockOpacity(sm(fade)); key.shadow.intensity=Math.abs(1-2*sm(x)); for(const m of dcast) m.castShadow=fade>.45&&x<.5;
  const e=sm(lid)*88*Math.PI/180; lidL.rotation.z=e; lidR.rotation.z=-e; cup.rotation.y+=dt*1.6;
  const d=sm(k), f=1-d; air.position.set(0,SEAT+(HOVER-SEAT)*f+(CALM?0:f*(.012*Math.sin(t*1.3)+.006*Math.sin(t*2.1))),0); air.rotation.set(CALM?0:f*.010*Math.sin(t*.9),-Math.PI/2,CALM?0:f*.012*Math.sin(t*1.1+1));
  const run=(k<1||mode<2&&lid>.75)&&x<=0?1:0; spin=run>spin?(stow>0?0:Math.min(1,spin+dt/1.2)):Math.max(0,spin-dt/2.2); const st=spin<=0&&!run?1:0; stow=Math.max(0,Math.min(1,stow+(st?1:-1)*dt/.9*sp)); if(!CALM) ph+=spin*spin*34*dt;   // 앞뒤 프로펠러는 톱니처럼 90도 어긋나게 맞물려 돌아 서로 겹치지 않음
  { const b=mode===3||k>0&&k<1; if(b!==v.busy){ v.busy=b; v.L.el.classList.toggle('fly',b); } const h=[k,lid,fade,x,th,u,stow,spin>0?ph:0,k<1?air.position.y:0].join(); if(h!==sh&&(!LITE||(fr++)%3===0||spin===0)){ sh=h; key.shadow.needsUpdate=true; } }
  const w=sm(stow); for(const h of hubs){ const g=h.b0+h.s*ph; h.o.quaternion.copy(h.q0).multiply(Q.setFromAxisAngle(Y,w>0?g+W(h.f-g)*w:g)); for(const b of h.b) b.o.quaternion.setFromAxisAngle(Y,W(b.f)*w); }
  if(tilt) tilt.rotation.x=ease(tilt.rotation.x,mode>=2?0:.22*Math.sin(t*.5),2,dt);
  // 화면
  const [ty,dd]=views[mode](), a=1-Math.exp(-2.2*dt), y0=oc.target.y; if(mode===3) moving=!hold&&turn; oc.target.y+=(ty-y0)*a; cam.position.y+=(ty-y0)*a;
  if(moving){ const o=cam.position.clone().sub(oc.target), l=o.length(), n=l+(dd-l)*a; o.setLength(n); cam.position.copy(oc.target).add(o); if(Math.abs(dd-l)<.01) moving=false; }
  if(turn&&mode===3&&!hold){ const o=cam.position.clone().sub(oc.target), s=new T.Spherical().setFromVector3(o); s.theta+=W(1.02-s.theta)*a*.8; s.phi+=(1.30-s.phi)*a*.8; cam.position.copy(oc.target).add(o.setFromSpherical(s)); }
  oc.minDistance=v.dist*(mode===1||mode===3?.13:.36); oc.maxDistance=v.dist*1.5; oc.autoRotate=!hold&&idle>1.5&&mode!==3&&o.auto(); oc.autoRotateSpeed=mode===2?.35:.7; oc.update(dt);
  B1.disabled=mode===3; B2.disabled=!(mode===1||mode===2&&k>=1&&stow>.9); const bt=mode===1?'Dock 같이 보기':(B2.disabled?lid>.5:lidWant)?'뚜껑 닫기':'뚜껑 열기'; if(B2.textContent!==bt) B2.textContent=bt;
  say(mode===3?(end?'교체 끝! 실제 Dock 4는 45초면 다시 날아오를 준비를 마쳐요':swap?swap.say:k<1?'다 쓴 배터리로 돌아왔어요. Dock에 내려앉을게요':x>0?'Dock 속을 들여다볼게요':'뚜껑을 닫고 교체를 시작해요'):mode===1?'기체만 보는 중이에요. 휠이나 두 손가락으로 더 확대할 수 있어요':mode===2?(k<=0?'뚜껑이 열리고 있어요':k<1?'기체가 내려앉고 있어요':lidWant?'Dock에 앉은 모습이에요':'Dock 안에서 다음 비행을 기다리고 있어요'):k>=1?'이륙을 준비하고 있어요':k>0?'기체가 날아오르고 있어요':'끌어서 돌리거나 확대하면 Dock이 사라지고 기체만 보여요'); }
// ── 배터리 교체 ── 순서는 공식 영상대로: 꼬리에서 뽑기 → 돌아서 빈 칸에 넣기 → 완충 배터리 뽑기 → 돌아와 끼우기
const HZ=401*K, TR=156*K, BAY=[52,100,148,200].map(a=>a*Math.PI/180), M0=new T.Matrix4(), Ma=new T.Matrix4(), Mb=new T.Matrix4(); let mech,arm,cart,bats=[],th=0,u=1;
function leds(b,n){ b.n=n; b.led.forEach((m,i)=>{ const on=i<n; m.color.set(on?0x35e04a:0x1b1d20); m.emissive.set(on?0x2fe046:0); m.emissiveIntensity=on?1.5:0; }); }
function place(b,a,s){ b.o.matrix.makeTranslation(s*TR,HZ,0).multiply(Ma.makeRotationX(a)).multiply(Mb.makeTranslation(0,-HZ,0)).multiply(M0); b.o.matrixWorldNeedsUpdate=true; }
function home(b,w){ b.w=w; if(w<0){ b.o.removeFromParent(); b.o.matrix.copy(b.l0); air.add(b.o); } else { mech.add(b.o); place(b,BAY[w],0); } }
const sayS=['팔이 다 쓴 배터리를 잡으러 가요','다 쓴 배터리를 뒤로 뽑아요','팔이 돌아서 빈 칸을 찾아요','빈 칸에 넣고 바로 충전을 시작해요','완충된 배터리 쪽으로 돌아가요','완충된 배터리를 꺼내요','기체 쪽으로 다시 돌아와요','새 배터리를 꽂아요'];
function begin(){ const old=bats.find(b=>b.w<0), e=[0,1,2,3].filter(i=>!bats.some(b=>b.w===i)).pop(), nw=bats.filter(b=>b.w>=0).sort((p,q)=>q.n-p.n||Math.abs(p.w-1)-Math.abs(q.w-1))[0], A=BAY[e], B=BAY[nw.w];
  // [걸리는 시간, 팔 각도, 손수레(0 앞, 1 뒤), 문구, 든 배터리, 끝나고 할 일]
  const q=[[.5,0,1,0],[1.1,0,0,0],[.35,0,0,0,null,()=>{ mech.add(old.o); old.w=9; leds(old,0); }],[1.5,0,1,1,old],[1.7,A,1,2,old],[1.2,A,0,3,old,()=>{ home(old,e); leds(old,1); }],[.35,A,0,3],[.9,A,1,3],[1.4,B,1,4],[.9,B,0,5],[.3,B,0,5,null,()=>{ nw.w=9; }],[1.3,B,1,5,nw],[1.6,0,1,6,nw],[1.4,0,0,7,nw,()=>{ home(nw,-1); leds(nw,4); }],[.6,0,0,7],[.9,0,1,7]];
  swap={q,i:0,t:0,a0:th,u0:u,old,nw,e,say:sayS[0]}; }
function finish(){ const s=swap; if(!s) return; home(s.old,s.e); leds(s.old,1); home(s.nw,-1); leds(s.nw,4); th=0; u=1; swap=null; }
function doSwap(dt){ if(!mech) return; const go=mode===3&&k>=1&&!end&&(swap||(lid<=0&&stow>=1)); x=Math.max(0,Math.min(1,x+(go?1:-1)*dt/1.3)); mech.visible=x>0; if(x<=0&&mode!==3) finish();
  if(go&&x>=1){ if(!swap) begin(); const s=swap, c=s.q[s.i]; s.t+=dt; s.say=sayS[c[3]]; const f=sm(s.t/c[0]); th=s.a0+W(c[1]-s.a0)*f; u=s.u0+(c[2]-s.u0)*f; if(c[4]) place(c[4],th,u); if(s.t>=c[0]){ c[5]&&c[5](); s.a0=th; s.u0=u; s.t=0; s.i++; if(s.i>=s.q.length){ swap=null; end=.001; } } }
  if(end&&mode===3){ end+=dt; if(end>3.6&&x<=0){ setMode(2); lidWant=0; idle=99; } }
  for(const b of bats) if(b.w>=0&&b.w<9&&b.n<4&&!swap&&x<=0){ b.c=(b.c||0)+dt; if(b.c>6){ b.c=0; leds(b,b.n+1); } }
  arm.rotation.x=th; cart.position.x=cart.userData.x0+u*TR; } 
let dock,air; [dock,air,mech]=await Promise.all([load(C.dock,.35),load(C.glb,.45),load(C.swap,.2),tex([['d',C.ao[0]],['m',C.ao[1]],['w',C.ao[2]]])]); S.add(dock,air,mech); skin(air,'m'); skin(mech,'w');
  const add=[], lm={}; dock.traverse(o=>{ const n=o.name; if(/^뚜껑.왼쪽$/.test(n)&&!o.isMesh) lidL=o; if(/^뚜껑.오른쪽$/.test(n)&&!o.isMesh) lidR=o; if(/^풍속계.날개$/.test(n)&&!o.isMesh) cup=o; if(o.isMesh){ o.castShadow=o.receiveShadow=true; dcast.push(o); o.renderOrder=2; const lid=/뚜껑|풍속계/.test(o.name+(o.parent?.name||'')); if(lid){ o.material=lm[o.material.name]??=Object.assign(o.material.clone(),{}); o.material.userData={lid:1}; } o.userData.lid=lid; if(!dm.includes(o.material)) dm.push(o.material); add.push(o); } });
  for(const m of dm){ const v=m.userData.x={value:0}; m.onBeforeCompile=s=>{ s.uniforms.uX=v; s.fragmentShader='uniform float uX;\n'+s.fragmentShader.replace('#include <opaque_fragment>','float fr=1.-abs(dot(normalize(vViewPosition),normal)); float xa=mix(1.,'+(m.userData.lid?'.012+.20*pow(fr,3.)':'.05+.34*pow(fr,2.4)')+',min(uX,1.)); outgoingLight=mix(outgoingLight,vec3(.62,.68,.76),.55*min(uX,1.)); diffuseColor.a*=xa;\n#include <opaque_fragment>'); }; }
  const pm=new T.MeshBasicMaterial({colorWrite:false,transparent:true}); for(const o of add){ const p=new T.Mesh(o.geometry,pm); p.renderOrder=1; p.visible=false; p.userData.lid=o.userData.lid; o.add(p); pre.push(p); }
  const seen=new Set(); air.traverse(o=>{ if(o.isMesh){ o.castShadow=o.receiveShadow=true; const m=o.material; if(!seen.has(m)){ seen.add(m); if(/렌즈|유리|짙은.창/.test(m.name)&&!/라이다/.test(m.name)){ const h={}; m.color.getHSL(h); m.color.setHSL(h.h,h.s*.36,h.l*(/^렌즈.앞유리(?!.창)/.test(m.name)?.34:.9)); } if(/^거울.창|^렌즈.앞유리.창/.test(m.name)){ m.envMap=sky(); m.envMapIntensity=.9; } if(/^렌즈.앞유리/.test(m.name)){ m.transparent=true; m.blending=T.AdditiveBlending; m.depthWrite=false; } if(/^날개끝/.test(m.name)) m.emissive.copy(m.color).multiplyScalar(.22); for(const q of ['map','normalMap']) if(m[q]) m[q].anisotropy=8; if(!m.transparent){ m.side=T.DoubleSide; m.shadowSide=T.BackSide; } } }
    else if(/프로펠러.회전축$/.test(o.name)){ const s=(o.name.includes('앞')===o.name.includes('왼쪽'))?-1:1; hubs.push({o,s,q0:o.quaternion.clone(),g:0,f:o.userData['접힘회전']||0,b:o.children.filter(c=>!c.isMesh&&/^날개.펼침축/.test(c.name)).map(c=>({o:c,f:c.userData['접힘각']||0}))}); }
    else if(/^틸트축/.test(o.name)) tilt=o; });
  mech.traverse(o=>{ if(o.isMesh) o.castShadow=o.receiveShadow=true; if(!o.isMesh&&/^회전.팔$/.test(o.name)) arm=o; if(!o.isMesh&&/^집게.받침$/.test(o.name)) cart=o; }); cart.userData.x0=cart.position.x; mech.visible=false;
  { let b0; air.traverse(o=>{ if(!o.isMesh&&o.name==='배터리') b0=o; }); air.rotation.set(0,-Math.PI/2,0); air.position.set(0,SEAT,0); air.updateMatrixWorld(true); b0.updateMatrix(); M0.copy(b0.matrixWorld); const l0=new T.Matrix4().copy(air.matrixWorld).invert().multiply(M0);
    for(const w of [-1,0,1,2]){ const o=w<0?b0:b0.clone(true), b={o,l0,w,led:[]}; o.matrixAutoUpdate=false; o.traverse(q=>{ if(q.isMesh&&/칸\d/.test(q.material.name)){ q.material=q.material.clone(); b.led[+q.material.name.match(/칸(\d)/)[1]]=q.material; } }); bats.push(b); } bats.forEach((b,i)=>{ home(b,i-1); leds(b,i?4:1); }); }
  for(const h of hubs){ const ax=-h.o.userData['펼침방향']; h.b0=/앞/.test(h.o.name)?ax:ax+Math.PI/2; }
  skin(dock,'d');

  const bat=bats.find(b=>b.w<0), P=new T.Vector3(), home0=()=>{ const [ty,dd]=views[2](); oc.target.set(0,ty,0); v.aim(-.68,1.37,dd); oc.update(); }; names(); home0();
  // 부품 점: 기체에 붙은 점은 기체를 따라다니고, 뚜껑이 닫혀 안 보이면 점만 숨김
  v.spotP=(id,p)=>{ const shut=mode===2&&lid<.6; if(id==='dock4'){ p.set(...C.spots.dock4); return mode!==1&&fade>.6; } if(shut) return false; if(/_bat$/.test(id)){ if(mode===3) return false; air.localToWorld(p.set(...C.spots[id])); return true; } if(/_ice$/.test(id)){ let b=1e9; for(const h of hubs){ h.o.getWorldPosition(P).project(cam); if(P.x<b){ b=P.x; h.o.getWorldPosition(p); } } return true; } air.localToWorld(p.set(...C.spots[id])); return true; };
  v.reset=()=>{ finish(); mode=2; k=fade=stow=1; x=spin=end=lid=lidWant=0; turn=false; idle=0; moving=true; names(); home0(); };
  v.info=()=>({mode,k,lid,fade,spin,stow,x,end,i:swap&&swap.i}); v.go=setMode;
  return step; }
// ───────── 기체만 (Dock 모델이 아직 없는 기체)
async function alone(){ B2.hidden=true; const KX=.0025, UP=C.up; let tilt, run=0, near=0, spin=0, ph=0, t=0, idle=9, hold=false, moving=true, turn=0, fr=0; const hubs=[], G0=new T.Vector3();
const view=()=>near?[UP+52*KX,v.dist*.22,125*KX]:[UP+105*KX,v.dist,0];
v.act=q=>{ if(q==='swap'){ run^=1; B3.textContent=run?'프로펠러 멈추기':'프로펠러 돌리기'; B3.setAttribute('aria-pressed',!!run); } else if(q==='fly'){ near^=1; moving=true; turn=near?1:0; idle=near?-6:9; B1.textContent=near?'전체 보기':'카메라 가까이 보기'; } };
oc.addEventListener('start',()=>{ hold=true; idle=0; turn=0; }); oc.addEventListener('end',()=>{ hold=false; idle=0; }); cv.addEventListener('wheel',()=>{ moving=false; idle=0; },{passive:true}); cv.addEventListener('touchmove',e=>{ if(e.touches.length>1) moving=false; },{passive:true});
const [air]=await Promise.all([load(C.glb,.9),tex([['m',C.ao[1]]])]); S.add(air); skin(air,'m');
  const seen=new Set(); air.traverse(o=>{ if(o.isMesh){ o.castShadow=o.receiveShadow=true; const m=o.material; if(!seen.has(m)){ seen.add(m); if(/^거울.창|^렌즈.앞유리.창/.test(m.name)){ m.envMap=sky(); m.envMapIntensity=.9; } if(/^렌즈.앞유리/.test(m.name)){ m.transparent=true; m.blending=T.AdditiveBlending; m.depthWrite=false; } if(!m.transparent){ m.side=T.DoubleSide; m.shadowSide=T.BackSide; } } }
    else if(/프로펠러.회전축$/.test(o.name)) hubs.push({o,s:(o.name.includes('앞')===o.name.includes('왼쪽'))?-1:1,q0:o.quaternion.clone()}); else if(/^틸트축/.test(o.name)) tilt=o; });
  air.position.y=UP; B3.textContent='프로펠러 돌리기'; B1.textContent='카메라 가까이 보기'; const home0=()=>{ const [ty,dd]=view(); oc.target.set(0,ty,0); v.aim(-.62,1.27,dd); oc.update(); }; home0(); const P=new T.Vector3();
  v.spotP=(id,p)=>{ if(near) return false; air.localToWorld(p.set(...C.spots[id])); return true; };
  v.reset=()=>{ if(near) v.act('fly'); if(run) v.act('swap'); home0(); }; v.info=()=>({run,near,spin});
  return function step(dt){ if(!v.dist) return; t+=dt; idle+=dt; spin=Math.max(0,Math.min(1,spin+(run?dt/1.4:-dt/2.4))); if(!CALM) ph+=spin*spin*34*dt; for(const h of hubs) h.o.quaternion.copy(h.q0).multiply(Q.setFromAxisAngle(Y,h.s*ph)); if(fr<4||spin>0&&(!LITE||fr%3===0)) key.shadow.needsUpdate=true; fr++;
  const [ty,dd,oz]=view(), a=1-Math.exp(-2.6*dt); if(moving){ G0.set(0,ty,oz); const m=G0.sub(oc.target).multiplyScalar(a); oc.target.add(m); cam.position.add(m); const c=cam.position.clone().sub(oc.target), l=c.length(), n=l+(dd-l)*a, s=new T.Spherical().setFromVector3(c); s.radius=n; if(turn){ s.theta+=W(-.42-s.theta)*a; s.phi+=(1.42-s.phi)*a; } cam.position.copy(oc.target).add(c.setFromSpherical(s)); if(Math.abs(dd-l)<.004&&m.length()<.0004) moving=false; }
  if(tilt) tilt.rotation.x=CALM?0:.16*Math.sin(t*.5); { const b=!!near||moving&&t>1.5; if(b!==v.busy){ v.busy=b; v.L.el.classList.toggle('fly',b); } } oc.minDistance=v.dist*.12; oc.maxDistance=v.dist*1.5; oc.autoRotate=!hold&&!near&&idle>1.5&&o.auto(); oc.autoRotateSpeed=.7; oc.update(dt);
  say(near?'광각·망원 카메라와 레이저 거리계 창이에요':''); }; }

}
