/* 웰컴드론 — 농업용 페이지 3D 기체 보기 (사진 대신 3D 모델을 무대에 바로 표시)
   · 기체별 설정은 아래 SET 에 추가하면 됩니다 (키 = LOOKS 의 id)
   · 스캔 빛은 SCAN_EVERY 초마다 자동으로 지나갑니다 */
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';

const SCAN_EVERY = 8;                       // 초
const SET = {
  t25p: {
    glb: 'model/t25p.glb', word: 'T25P', span: 1.97, mid: .43, fly: .54, spinR: .685,
    spots: { t25p_bat: [0,.735,-.02], t25p_spread: [0,.36,.27], t25p_nozzle: [.700,.44,.72] },
    place: { t25p_nozzle: {x:.95,y:.66,force:'right'}, t25p_spread: {x:.30,y:.52,force:'left'}, t25p_bat: {x:.77,y:.26,force:'right'}, t25p_c8000: {x:.02,y:.86,force:'left'} },
    rear: [[.710,.304,-.488],[-.710,.304,-.488]], front: [[.695,.195,.717],[-.695,.195,.717]],
    lamps: [[.216,.310,.440],[-.216,.310,.440]],
    dim: {x:.79, z0:.87, z1:-.65, h:.82}
  },
  t70p: {
    glb: 'model/t70p.glb', word: 'T70P', span: 2.65, mid: .41, fly: .64, spinR: .79,
    spots: { t70_bat: [0,.675,.17], t70_spread: [.09,.27,.02], t70_nozzle: [.945,.40,.80] },
    place: { t70_nozzle: {x:.86,y:.66,force:'right'}, t70_spread: {x:.36,y:.52,force:'left'}, t70_bat: {x:.66,y:.26,force:'right'}, t70_c12000: {x:.10,y:.86,force:'left'} },
    rear: [[.906,.184,-.791],[-.906,.184,-.791]], front: [[.923,.289,.791],[-.923,.289,.791]],
    lamps: [[.022,.170,.405],[-.022,.170,.405]],
    dim: {x:1.05, z0:.96, z1:-.93, h:.82}
  },
  t25: {
    glb: 'model/t25.glb', word: 'T25', span: 1.93, mid: .42, fly: .52, spinR: .67,
    // 옵션 표시가 붙는 자리 (x, y, z)
    spots: { t25_bat: [0,.718,-.02], t25_spread: [0,.293,.166], t25_nozzle: [.684,.445,.70] },
    // 옵션 표시를 놓을 쪽 (사진용 좌표 대신)
    place: { t25_nozzle: {x:.86,y:.66,force:'right'}, t25_spread: {x:.36,y:.52,force:'left'}, t25_bat: {x:.66,y:.26,force:'right'}, t25_c8000: {x:.10,y:.86,force:'left'} },
    // 분무 노즐 [x, y, z]
    rear: [[.679,.306,-.465],[-.679,.306,-.465]], front: [[.665,.200,.687],[-.665,.200,.687]],
    lamps: [[.1275,.537,.606],[-.1275,.537,.606]],
    dim: {x:.77, z0:.85, z1:-.625, h:.78}
  }
};

// 휴대폰: 가벼운 모델(_m) · 간단한 질감 · 빛 번짐 없음 · 그림자는 움직일 때만 · 느리면 해상도를 스스로 낮춤
const LITE = innerWidth<700 || (matchMedia('(pointer:coarse)').matches && Math.min(screen.width,screen.height)<700);
const VER = new URL(import.meta.url).search;      // agri.html 의 m3d.js?v=… 번호를 모델 파일에도 붙임 → 고치면 번호만 올리면 됨
const $ = s => document.querySelector(s), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const TEST = location.hash === '#m3dtest';
const css = document.createElement('style');
css.textContent = `
.m3d{position:absolute;inset:0;opacity:0;transition:opacity .9s}.m3d.on{opacity:1}
.m3d canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;cursor:grab}
.layer.is3d .fig{pointer-events:none}.layer.is3d .fig .spot .tag,.layer.is3d .fig .spot .dot{pointer-events:auto}
.layer.is3d .fig img.main,.layer.is3d .fig img.acc,.layer.is3d .fig .hit{display:none}
.layer.is3d svg.dim .ln,.layer.is3d svg.dim .ex,.layer.is3d svg.dim text:not(.k):not(.n){display:none}
.layer.is3d .spot,.layer.is3d svg.dim{transition:opacity .5s}
.layer.is3d.fly .spot,.layer.is3d.fly .dl{opacity:0;pointer-events:none}.layer.is3d.fly .spot *{pointer-events:none!important}
.layer.is3d .spot.free .dot,.layer.is3d .spot.free .legs{display:none}
.dl{position:absolute;left:0;top:0;z-index:2;font-size:12.5px;font-weight:600;color:#efe9d6;white-space:nowrap;pointer-events:none;text-shadow:0 0 4px #0c0c0d,0 0 4px #0c0c0d,0 0 8px #0c0c0d;transition:opacity .5s}.dl i{font-style:normal;font-weight:400;color:#a4a4a9}
.m3ld{position:absolute;width:180px;margin-left:-90px;height:2px;background:rgba(255,255,255,.12);z-index:3}.m3ld b{display:block;height:100%;width:0;background:#D4AF37}
.m3c{position:absolute;z-index:7;display:flex;flex-wrap:wrap;width:max-content;max-width:calc(100vw - 16px);gap:7px;transform:translateX(-50%);justify-content:center;opacity:0;transition:opacity .6s}.m3c.on{opacity:1}
.m3c button{height:34px;padding:0 14px;border-radius:999px;border:1px solid rgba(255,255,255,.18);background:rgba(16,16,18,.72);color:#ececec;font:500 12.5px/1 inherit;font-family:inherit;white-space:nowrap;cursor:pointer;transition:background .25s,color .25s,border-color .25s}
.m3c button:hover{border-color:rgba(212,175,55,.7)}.m3c button[aria-pressed=true]{background:#D4AF37;border-color:#D4AF37;color:#141414}
.m3c button:focus-visible{outline:2px solid #fff;outline-offset:2px}
#screen .scr{transition:opacity .5s}body.m3cur #screen .scr{opacity:0;pointer-events:none;height:0!important;padding:0!important;aspect-ratio:auto!important;min-height:0!important;margin:0!important}
@media (max-width:640px){.dl{font-size:11px}.m3c{gap:5px;flex-wrap:nowrap}.m3c button{height:40px;padding:0 clamp(7px,2.5vw,14px);font-size:clamp(11.5px,3.1vw,13.5px)}body.m3cur #screen{top:58px}}
@media print{.m3d,.m3c{display:none!important}}`;
document.head.appendChild(css);

// 재질별 질감 [이름, 알갱이 높이, 알갱이 무늬 크기, 넓은 울퉁불퉁, 광택 얼룩, 색 얼룩, 섬유·흠집, 거칠기, 기존 무늬 세기]
const SURF = [
  [/^(회색 플라스틱|티피 회색|티피 레이더|칠공 회색|뚜껑 민트)/, .00012,.045,.00016,.22,.08,0,.54,.6],
  [/^모터하우징/, .00022,.060,.00015,.24,.24,0,.68,1.2],
  [/^(검정 플라스틱|탄소판|짙은회색|티피 부품|칠공 짙은|배터리 회색)/, .00016,.050,.00010,.28,.20,.12,.56,.8],
  [/^다리 검정/, .00007,.040,.00006,.28,.16,.16,.42,.6],
  [/^고무/, .00016,.045,.00030,.16,.22,0,.82,.8],
  [/^약제통/, .00009,.060,.00050,.22,.05,0,.44,.6],
  [/^날개($|\.)/, .00010,.040,.00004,.22,.13,.45,.55,.6],
  [/^날개끝/, .00008,.040,.00020,.22,.12,.08,.50,.6],
  [/^탄소섬유/, 0,.05,.00002,.20,.12,0,.36,.35],
  [/^(모터 은색|모터 띠|모터띠|변속기 은색|알루미늄|레이더 띠|칠공 레이더|나사|권선)/, .00003,.040,.00008,.26,.12,.16,null,1],
  [/^(투명 호스|호스|노즐 호스|노즐 주황|손잡이 주황|노란|육각)/, .00003,.040,.00018,.18,.09,0,null,1]
], TEX = {};
const V = (a) => new T.Vector3(...a), ease = (a,b,k,dt) => a+(b-a)*(1-Math.exp(-k*dt));

class Viewer {
  constructor(L, C) {
    this.L = L; this.C = C; this.ready = false; this.on = false; this.t = 0; this.idle = 9; this.scanT = -1; this.next = .4;
    this.st = {lamp:1, fly:0, s2:0, s4:0}; this.cur = {lamp:0, open:0, spin:0, fly:0, a:0, b:0, ext:0};
    const box = this.box = document.createElement('div'); box.className = 'm3d';
    const cv = this.cv = document.createElement('canvas'); cv.setAttribute('aria-label', L.name+' 3D 모델. 끌어서 돌려볼 수 있습니다'); cv.dataset.cur = '끌어서 돌리기';
    box.appendChild(cv); L.el.insertBefore(box, L.fig);
    const R = this.R = new T.WebGLRenderer({canvas:cv, antialias:LITE, powerPreference:'high-performance', preserveDrawingBuffer:TEST});
    this.pr = Math.min(devicePixelRatio||1, LITE?1.5:1.75); R.setPixelRatio(this.pr);
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.ACESFilmicToneMapping;
    const S = this.S = new T.Scene(), cam = this.cam = new T.PerspectiveCamera(28,1,.05,60);
    const oc = this.oc = new OrbitControls(cam, cv); oc.enableDamping = true; oc.enablePan = false; oc.minDistance = 1.6; oc.maxDistance = 11; oc.minPolarAngle = .25; oc.maxPolarAngle = 1.56; oc.rotateSpeed = .8;
    oc.addEventListener('start',()=>{this.hold=true;cv.style.cursor='grabbing'}); oc.addEventListener('end',()=>{this.hold=false;this.idle=0;cv.style.cursor=''});
    cv.addEventListener('wheel',()=>{this.idle=0},{passive:true});
    this.lights(); this.fx(); this.dims(); this.post(); this.ui();
    this.bar = document.createElement('div'); this.bar.className = 'm3ld'; this.bar.innerHTML = '<b></b>'; L.el.appendChild(this.bar);
    this.load();
  }
  lights() {
    const S = this.S, e = new T.Scene(), P = (w,h,x,y,z,c,i)=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(i),side:2}));m.position.set(x,y,z);m.lookAt(0,.5,0);e.add(m)};
    e.background = new T.Color(0x101216); P(4,4,0,6,0,0xfff4e6,5); P(1,5,-6,2,-2,0x9fbfff,8); P(1,5,6,2,-2.4,0xffcf95,7); P(5,2,2,2.5,7,0xfff6ec,4.5); P(6,.6,0,1.4,-7,0xdfe8ff,6);
    const g = new T.PMREMGenerator(this.R); S.environment = g.fromScene(e,.03).texture; S.environmentIntensity = 1.0; g.dispose();
    const key = this.key = new T.SpotLight(0xfff3e4,34,9,.46,.8,2); key.position.set(.25,4.6,.3); key.target.position.set(0,.3,0); key.castShadow = true; key.shadow.mapSize.setScalar(LITE?1024:2048); key.shadow.autoUpdate=false; key.shadow.needsUpdate=true; key.shadow.bias=-.0004; key.shadow.normalBias=.004; key.shadow.radius=6;
    const d = (c,i,x,y,z)=>{const l=new T.DirectionalLight(c,i);l.position.set(x,y,z);S.add(l)}; d(0x9dbaff,.7,-3,1.6,-2); d(0xffc68a,1.1,3,1.8,-2.2); d(0xfff2e6,1.15,1.5,1.6,4);
    S.add(key,key.target);
    // floor: a soft pool of light that fades out into the page
    const c = document.createElement('canvas'); c.width=c.height=256; const x=c.getContext('2d'), q=x.createRadialGradient(128,128,10,128,128,128); q.addColorStop(0,'#fff'); q.addColorStop(.45,'#9a9a9a'); q.addColorStop(1,'#000'); x.fillStyle=q; x.fillRect(0,0,256,256);
    const f = new T.Mesh(new T.CircleGeometry(3.1,72), new T.MeshLambertMaterial({color:0x34373d,transparent:true,alphaMap:new T.CanvasTexture(c),depthWrite:false})); f.rotation.x=-Math.PI/2; f.position.y=.002; f.receiveShadow=true; f.renderOrder=-1; S.add(f);
  }
  shaftMat(k) { return new T.ShaderMaterial({transparent:true,depthWrite:false,side:2,blending:T.AdditiveBlending,uniforms:{k:{value:k}},
    vertexShader:'varying vec3 n,v;varying float h;void main(){h=uv.y;vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}',
    fragmentShader:'varying vec3 n,v;varying float h;uniform float k;void main(){float f=pow(abs(dot(normalize(n),normalize(v))),2.4);gl_FragColor=vec4(vec3(1.,.92,.82)*f*pow(clamp(h,0.,1.),1.6)*k,1.);'+(LITE?'gl_FragColor.rgb=pow(gl_FragColor.rgb*.62+.004,vec3(.4545))-pow(.004,.4545);':'')+'}'}); }
  fx() {
    const C = this.C, S = this.S, D = this.D = new T.Group(); S.add(D);
    const sh = new T.Mesh(new T.CylinderGeometry(.14,1.75,4.5,72,1,true), this.shaftMat(.10)); sh.position.set(.05,2.25,.1); S.add(sh);
    this.U = {scan:{value:-9},on:{value:0}}; this.lampM=[]; this.ledM=[]; this.hubs=[]; this.beams=[]; this.spots=[]; this.sprays={r:[],f:[]};
    const small = LITE, N = small?2800:8000, r = new Float32Array(N*4); for(let i=0;i<N*4;i++) r[i]=Math.random();
    const mk = (size,alpha,cnt)=>{ const g=new T.BufferGeometry(); g.setAttribute('position',new T.BufferAttribute(new Float32Array(cnt*3),3)); g.setAttribute('r',new T.BufferAttribute(r.subarray(0,cnt*4),4));
      const m=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{t:{value:0},a:{value:0},s:{value:size},al:{value:alpha},px:{value:1}},
       vertexShader:'attribute vec4 r;uniform float t,a,s,px;varying float o;void main(){float q=fract(r.x+t*(.75+r.y*.35));float R=.03+(.15+.95*sqrt(r.z))*.55*pow(q,.62);float g=r.w*6.2832+q*.55;float y=-1.2*pow(q,1.35);vec3 p=vec3(cos(g)*R,y,sin(g)*R);o=(q<.03?q/.03:1.)*(1.-q*.62)*step(r.y,a);float w=(modelMatrix*vec4(p,1.)).y;o*=smoothstep(0.,s>20.?.32:.03,w);vec4 e=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*e;gl_PointSize=max(1.,s*px*(.6+r.z)*(s>20.?.5+q*1.6:1.)/-e.z);}',
       fragmentShader:'uniform float al;varying float o;void main(){float d=length(gl_PointCoord-.5)*2.;float f=pow(max(0.,1.-d),1.6);gl_FragColor=vec4(.86,.93,1.,'+(LITE?'pow(f*al*o,.80)':'f*al*o')+');if(gl_FragColor.a<.002)discard;}'});
      const p=new T.Points(g,m); p.frustumCulled=false; p.visible=false; return p; };
    for (const [k,arr] of [['r',C.rear],['f',C.front]]) for (const a of arr) for (const p of [mk(3.4,.46,N),mk(230,.0075,small?500:900)]) { p.position.set(...a); D.add(p); this.sprays[k].push(p); }
    for (const a of C.lamps) { const s=Math.sign(a[0])||0;
      const l=new T.SpotLight(0xffe6bd,0,6,.5,.8,1.6); l.position.set(...a); l.target.position.set(a[0]*1.2,0,a[2]+2.6); D.add(l,l.target); this.spots.push(l);
      const m=this.shaftMat(0), b=new T.Mesh(new T.CylinderGeometry(.018,.42,2,48,1,true),m), dir=new T.Vector3(.03*s,-.30,2).normalize();
      b.position.set(...a).addScaledVector(dir,1.0); b.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.clone().negate()); D.add(b); this.beams.push(m); }
  }
  dims() {                                   // 치수선을 3D 바닥에 직접 그림
    const d=this.C.dim, L=this.L.dim; if(!d||!L) return; const m=new T.LineBasicMaterial({color:0x4ade80,transparent:true,opacity:.85}), p=[], y=.006, t=.03;
    const seg=(a,b)=>p.push(...a,...b), x=d.x, zf=d.z0+.05, xs=d.x+.07;
    seg([-x,y,zf],[x,y,zf]); seg([-x,y,zf-t],[-x,y,zf+t]); seg([x,y,zf-t],[x,y,zf+t]);
    seg([xs,y,d.z0],[xs,y,d.z1]); seg([xs-t,y,d.z0],[xs+t,y,d.z0]); seg([xs-t,y,d.z1],[xs+t,y,d.z1]);
    seg([xs,y,d.z1],[xs,d.h,d.z1]); seg([xs-t,d.h,d.z1],[xs+t,d.h,d.z1]);
    const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(p,3)); this.dimL=new T.LineSegments(g,m); this.S.add(this.dimL);
    const f=v=>Number(v).toLocaleString('ko-KR');
    this.dl=[['가로',L.w,[-.06,y,zf+.07]],['세로',L.l,[xs+.08,y,(d.z0+d.z1)/2]],['높이',L.h,[xs,d.h+.05,d.z1]]].map(([k,v,a])=>{const e=document.createElement('div');e.className='dl';e.innerHTML=`${k} ${f(v)}<i> mm</i>`;this.L.el.appendChild(e);return {e,p:V(a)}});
  }
  post() { if(LITE) return; const c=this.comp=new EffectComposer(this.R,new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,samples:4})); c.addPass(new RenderPass(this.S,this.cam)); c.addPass(this.bloom=new UnrealBloomPass(new T.Vector2(4,4),.36,.5,1.5)); c.addPass(new OutputPass()); }
  ui() {
    const b=this.ctl=document.createElement('div'); b.className='m3c'; b.setAttribute('role','group'); b.setAttribute('aria-label','3D 효과');
    b.innerHTML='<button data-k="lamp">전조등</button><button data-k="fly">비행</button><button data-k="s2">기본 2방향 분무</button><button data-k="s4">확장노즐 4방향 분무</button><button data-k="auto">자동 회전</button>';
    b.addEventListener('pointerdown',e=>e.stopPropagation()); b.addEventListener('click',e=>{const k=e.target.closest('button')?.dataset.k; if(k==='auto'){ AUTO=!AUTO; this.idle=9; for(const id in vs) if(!vs[id].dead) vs[id].sync(); } else if(k) this.set(k,!this.st[k])});
    this.L.el.appendChild(b); this.sync();
  }
  set(k,v) { const s=this.st; s[k]=v?1:0;
    if(k==='s4'&&v) s.s2=0; if(k==='s2'&&v) s.s4=0; if((k==='s2'||k==='s4')&&v) s.fly=1; if(k==='fly'&&!v) s.s2=s.s4=0; this.sync(); }
  sync() { for(const b of this.ctl.children) b.setAttribute('aria-pressed',b.dataset.k==='auto'?AUTO:!!this.st[b.dataset.k]); }
  // 질감: 잔 알갱이(높이 m, 크기 m) · 넓은 울퉁불퉁 · 광택 얼룩 · 색 얼룩 · 섬유/잔흠집
  detail(m) { const K=SURF.find(k=>k[0].test(m.name)); if(!K) return; m.userData.K=K; if(m.normalMap&&K[8]) m.normalScale.setScalar(K[8]); if(K[7]!=null) m.roughness=K[7]; }
  scanMat(m) { const U=this.U, K=m.userData.K; if(LITE&&m.clearcoat) m.clearcoat=0; m.customProgramCacheKey=()=>K?'dt':'pl'; m.onBeforeCompile=s=>{ s.uniforms.uScan=U.scan; s.uniforms.uOn=U.on;
    if(K){ Object.assign(s.uniforms,{tG:{value:TEX.g},tS:{value:TEX.s},tF:{value:TEX.f},uA:{value:new T.Vector4(K[1],1/K[2],K[3],K[4])},uB:{value:new T.Vector2(K[5],K[6])}});
      s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 aP,aN;varying vec3 vP,vQ;').replace('#include <begin_vertex>','#include <begin_vertex>\nvP=aP;vQ=aN;');
      s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vP,vQ;uniform sampler2D tG,tS,tF;uniform vec4 uA;uniform vec2 uB;vec3 tw;float dS,dF,dH;
${LITE?'float tri(sampler2D t,vec3 p){vec2 u=tw.x>.5?p.zy:tw.y>.5?p.xz:p.xy;return texture2D(t,u).r;}':'float tri(sampler2D t,vec3 p){return texture2D(t,p.zy).r*tw.x+texture2D(t,p.xz).r*tw.y+texture2D(t,p.xy).r*tw.z;}'}`)
       .replace('#include <color_fragment>',`#include <color_fragment>
tw=pow(abs(normalize(vQ)),vec3(5.));tw/=tw.x+tw.y+tw.z;dS=${LITE?'tri(tS,vP*6.)':'tri(tS,vP*3.1)*.62+tri(tS,vP.yzx*11.3+.37)*.38'};dF=uB.y>0.?tri(tF,vP*8.):0.;
float dG=uA.x>0.?tri(tG,vP*uA.y):.5;dH=(dG-.5)*uA.x+(dS-.5)*uA.z;
diffuseColor.rgb*=max(.15,1.+(dS-.5)*uB.x*2.+(dG-.5)*uB.x*.8+dF*uB.y*1.6);`)
       .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
roughnessFactor=clamp(roughnessFactor+(dS-.5)*uA.w*2.+(dG-.5)*uA.w*.5+dF*uB.y*.25,.08,1.);`)
       .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
{vec3 q=-vViewPosition,sx=dFdx(q),sy=dFdy(q),r1=cross(sy,normal),r2=cross(normal,sx);float d=dot(sx,r1);vec2 g=vec2(dFdx(dH),dFdy(dH));vec3 nn=abs(d)*normal-sign(d)*(g.x*r1+g.y*r2);float ll=length(nn);if(ll>1e-12)normal=nn/ll;}`); }
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>','#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vW;uniform float uScan,uOn;float gl(float x){float f=abs(fract(x*38.)-.5),w=fwidth(x*38.);return smoothstep(.5-min(w*1.1,.10),.5,f)*clamp(1.4-w*2.2,0.,1.);}')
     .replace('#include <opaque_fragment>','#include <opaque_fragment>\nif(!(gl_FragColor.r+gl_FragColor.g+gl_FragColor.b<1e5))gl_FragColor=vec4(.02,.02,.02,1.);')
     .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\nif(uOn>.001){float d=vW.z-uScan;float l=exp(-(d*d/.000036))*7.;float tr=d>0.?exp(-d*5.):0.;float g=max(gl(vW.x),max(gl(vW.y),gl(vW.z)));float f=pow(clamp(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),0.,1.),2.);totalEmissiveRadiance+=vec3(1.,.60,.18)*(l+tr*(g*.55+f*.7))*uOn;}'); }; }
  async load() {
    try {
      if(!TEX.g){ const tl=new T.TextureLoader(), lt=n=>new Promise(ok=>{ const t=tl.load('model/'+n+'.webp'+VER,()=>ok(t),0,()=>ok(t)); t.wrapS=t.wrapT=T.RepeatWrapping; t.anisotropy=4; }); [TEX.g,TEX.s,TEX.f]=await (TEX.p||(TEX.p=Promise.all(['d_grain','d_spot','d_fiber'].map(lt)))); }
      const ld=new GLTFLoader(); ld.setMeshoptDecoder(MeshoptDecoder);
      const g=await new Promise((ok,no)=>ld.load((LITE?this.C.glb.replace('.glb','_m.glb'):this.C.glb)+VER,ok,e=>{ if(e.total) this.bar.firstChild.style.width=Math.min(100,e.loaded/e.total*100)+'%'; },no));
      const seen=new Set(), nm=new T.Matrix3(), a=new T.Vector3(), geos=new Set(); g.scene.updateMatrixWorld(true);
      g.scene.traverse(o=>{ if(!o.isMesh||geos.has(o.geometry)) return; geos.add(o.geometry);      // 쉬는 자세의 실제 크기 좌표: 프로펠러가 돌아도 무늬가 붙어 있음
        const G=o.geometry, n=G.attributes.position.count, P=new Float32Array(n*3), Q=new Int8Array(n*4); nm.getNormalMatrix(o.matrixWorld);
        for(let i=0;i<n;i++){ a.fromBufferAttribute(G.attributes.position,i).applyMatrix4(o.matrixWorld).toArray(P,i*3); a.fromBufferAttribute(G.attributes.normal,i).applyMatrix3(nm).normalize(); Q[i*4]=a.x*127; Q[i*4+1]=a.y*127; Q[i*4+2]=a.z*127; }
        G.setAttribute('aP',new T.BufferAttribute(P,3)); G.setAttribute('aN',new T.BufferAttribute(Q,4,true)); });
      this.D.add(g.scene);
      g.scene.traverse(o=>{
        if(o.isMesh){ o.castShadow=o.receiveShadow=true; const m=o.material, n=m.name; if(!seen.has(m)){ seen.add(m); for(const k of ['map','normalMap']) if(m[k]) m[k].anisotropy=8;
          if(n==='조명렌즈'||n==='반사판'){ m.emissive=new T.Color(1,.88,.68); m.userData.k=n==='반사판'?1.6:14; this.lampM.push(m); }
          if(n==='상태등 초록') m.emissiveIntensity=2.2;
          if(n==='전조등 유리'){ m.transparent=true; m.opacity=.12; m.transmission=0; }
          if(n==='약제통 백색'){ m.emissive=new T.Color(0x2a2522); m.emissiveIntensity=.3; }
          this.detail(m); this.scanMat(m); } }
        if(/^[앞뒤].*프로펠러.회전축$/.test(o.name)){ const s=(o.name.includes('앞')===o.name.includes('왼쪽'))?1:-1, d=new T.Mesh(new T.RingGeometry(.10,this.C.spinR,72),new T.MeshBasicMaterial({color:0x6d7078,transparent:true,opacity:0,depthWrite:false,side:2})); d.rotation.x=-Math.PI/2; d.position.y=.012;
          this.hubs.push({o,s,d,b:o.children.filter(c=>/^날개.펼침축/.test(c.name)).map(c=>({o:c,a:c.userData['펼침각']||0,b:c.rotation.y}))}); }
        if(/^확장.노즐.앞$/.test(o.name)) this.ext=o;
      });
      for(const h of this.hubs) h.o.add(h.d);
      this.bar.remove(); this.ready=true; this.frame(); this.box.classList.add('on'); this.ctl.classList.add('on'); this.next=.6; this.t=0;
      if(TEST) (window.__m=window.__m||{})[this.L.id]=this; document.dispatchEvent(new Event('m3d:ready'));
    } catch(e) { console.error(e); fallback(this.L); }
  }
  // 화면 배치: 기체가 견적함을 뺀 무대 가운데에 오도록
  layout() {
    const w=this.box.clientWidth||innerWidth, h=this.box.clientHeight||innerHeight, ph=innerWidth<640, cx=CX, L=this.L;
    if(w!==this.w||h!==this.h){ this.w=w; this.h=h; this.res(); this.bg(w,h,cx); }
    else if(cx!==this.cx) this.bg(w,h,cx);
    this.cx=cx; let cy=.468*h, room=0;
    if(ph){                                   // 휴대폰: 위 = 이름·담기, 가운데 = 기체, 아래 = 효과 버튼 → 제원 → 설명
      const sc=$('#screen'), top=sc.offsetTop+sc.offsetHeight, bot=$('#i1').closest('.info').offsetTop, sv=L.figIn.querySelector('svg.dim'), n=sv?.querySelector('.n'), k=sv?.querySelector('.k');
      let y=bot-16; if(n&&k&&L.geo){ const ny=+n.getAttribute('y'), ky=+k.getAttribute('y'); sv.style.transform=`translateY(${Math.round(y-L.geo.top-ny)}px)`; y-=ny-ky+14; }
      this.cty=Math.round(y-14-40); room=this.cty-top-18; cy=top+room/2+6;
      ['#prev','#next'].forEach(q=>{ $(q).style.top=Math.round(cy-22)+'px'; $(q).style.marginTop='0px'; }); } this.cam.aspect=w/h; this.cam.fov=28; this.cam.setViewOffset(w,h,w/2-cx,h/2-cy,w,h);
    const want=ph?Math.min(cx*2*.68,room/.78):Math.min(cx*2*.455,h*.59), k=2*Math.tan(14*Math.PI/180), dist=this.C.span/want*h/k; const old=this.dist; this.dist=Math.max(2.4,dist);
    this.oc.maxDistance=this.dist*1.5; this.oc.minDistance=this.dist*.38;
    if(!this.placed){ this.placed=true; this.oc.target.set(0,this.C.mid,.05); this.aim(.58,1.33,this.dist); this.oc.update(); }
    else if(old&&Math.abs(old-this.dist)>.01){ const t=this.oc.target; this.cam.position.sub(t).multiplyScalar(this.dist/old).add(t); this.oc.update(); }   // 화면 크기가 바뀌면 거리도 같이 맞춤
    this.bar.style.left=cx+'px'; this.bar.style.top=cy+'px';
    const c=this.ctl.style; c.left=cx+'px';
    const nar=cx*2<900; this.ctl.children[2].textContent=nar?'2방향 분무':'기본 2방향 분무'; this.ctl.children[3].textContent=nar?'확장 4방향':'확장노즐 4방향 분무';
    const inf=Math.max(...['#i1','#i2','#i3','#i4'].map(q=>{const e=$(q);return e?e.parentElement.getBoundingClientRect().left+e.offsetWidth:0})), up=ph||cx-this.ctl.offsetWidth/2<inf+18;
    if(ph){ c.top=this.cty+'px'; c.bottom=''; }
    else if(up){ const s=$('#screen'); c.top=(s.offsetTop+s.offsetHeight+10)+'px'; c.bottom=''; const ml=$('#mlist'); if(!ph&&ml){ const r=Math.max(0,...[...ml.children].map(q=>q.getBoundingClientRect().right))+16; c.left=Math.max(cx,r+this.ctl.offsetWidth/2)+'px'; } }
    else { const hn=$('#hint'); c.top=''; c.bottom=(h-hn.offsetTop+12)+'px'; }
    // the tags stay put; the dots follow the model
    this.sp=[...L.figIn.querySelectorAll('.spot')].map(s=>{ const it=L.items[s.dataset.i], p=this.C.spots[it.id], tag=s.querySelector('.tag');
      s.classList.toggle('free',!p); return {s,tag,p:p&&V(p),m:p&&/nozzle/.test(it.id)&&V([-p[0],p[1],p[2]]),path:s.querySelector('.legs path'),sx:parseFloat(s.style.left)/100*L.geo.W,sy:parseFloat(s.style.top)/100*L.geo.H,tx:0,ty:0}; });
    this.sp.forEach(q=>{ const it=L.items[q.s.dataset.i]; q.s.style.left=it.x*100+'%'; q.s.style.top=it.y*100+'%'; q.sx=it.x*L.geo.W; q.sy=it.y*L.geo.H; q.tx=q.sx+parseFloat(q.tag.style.left); q.ty=q.sy+parseFloat(q.tag.style.top); q.w=q.tag.offsetWidth; q.L=q.s.classList.contains('L'); });
    if(this.ready) this.frame();
  }
  aim(az,pol,d){ const t=this.oc.target; this.cam.position.set(t.x+d*Math.sin(pol)*Math.sin(az),t.y+d*Math.cos(pol),t.z+d*Math.sin(pol)*Math.cos(az)); }
  res() { const w=this.w,h=this.h; this.R.setPixelRatio(this.pr); this.R.setSize(w,h,false); if(this.comp){ this.comp.setPixelRatio(this.pr); this.comp.setSize(w,h); }
    for(const a of [...this.sprays.r,...this.sprays.f]) a.material.uniforms.px.value=h/900*this.pr*3*(innerWidth<640?.8:1); }
  pace(raw) {                                // 1초에 40장보다 느리면 해상도를 한 단계씩 낮춤
    if(raw>.25){ this.n=0; return; } this.n=(this.n||0)+1; if(this.n<20){ this.sum=0; return; } this.sum+=raw;
    if(this.n>=60){ const lo=LITE?.8:1; if(this.sum/41>.025&&this.pr>lo){ this.pr=Math.max(lo,this.pr*.84); this.res(); } this.n=0; } }
  bg(w,h,cx) {                               // 페이지 배경과 이어지는 어두운 무대 + 큰 글자
    const k=.5, c=document.createElement('canvas'); c.width=Math.max(2,w*k|0); c.height=Math.max(2,h*k|0); const x=c.getContext('2d'); x.scale(k,k); x.fillStyle='#050506'; x.fillRect(0,0,w,h);
    x.save(); x.translate(cx,h*.52); x.scale(1,.8*h/(w*.7)); const g=x.createRadialGradient(0,0,0,0,0,w*.7); g.addColorStop(0,'#1b1c20'); g.addColorStop(.5,'#0d0e10'); g.addColorStop(1,'#050506'); x.fillStyle=g; x.fillRect(-w,-w*2,w*2,w*4); x.restore();
    let fs=Math.min(cx*2*.40,h*.46); x.font=`500 ${fs}px "Wanted Sans Variable","Wanted Sans",sans-serif`; x.textAlign='center'; x.textBaseline='middle'; x.fillStyle='rgba(255,255,255,.05)'; x.fillText(this.C.word,cx,h*.47);
    const t=new T.CanvasTexture(c); t.colorSpace=T.SRGBColorSpace; this.S.background?.dispose?.(); this.S.background=t; this.S.backgroundIntensity=LITE?.5:1; }
  step(dt) {
    const s=this.st, c=this.cur; this.t+=dt; const t=this.t, C=this.C, spray=s.s2||s.s4;
    c.lamp=ease(c.lamp,s.lamp,5,dt); 
    // 이륙: 날개 펴기 → 회전이 충분히 붙음 → 천천히 떠오름 / 착륙: 돌면서 천천히 내려옴 → 회전 멈춤 → 날개 접기
    const air=s.fly||c.up>.001, spun=c.spin>.82; c.vu=ease(c.vu||0,s.fly?(spun||c.up>0?1:0):-1,1.8,dt); c.up=Math.max(0,Math.min(1,(c.up||0)+c.vu*dt/(s.fly?3.8:3.2))); if(c.up===0&&c.vu<0) c.vu=0;
    c.fly=c.up*c.up*c.up*(c.up*(c.up*6-15)+10); c.spin=ease(c.spin,air&&(c.open>.7||c.spin>.3)?1:0,air?1.25:1.5,dt); const op=air||c.spin>.12?1:0; c.open=ease(c.open,op,3,dt);
    const busy=!!(air||c.spin>.12); if(busy!==this.busy){ this.busy=busy; this.L.el.classList.toggle('fly',busy); }
    c.a=ease(c.a,spray&&c.fly>.85?1:0,1.8,dt); c.b=ease(c.b,s.s4&&c.fly>.85?1:0,1.8,dt); if(this.ext) this.ext.visible=!!s.s4||c.b>.05;
    this.D.position.y=c.fly*(C.fly+(still?0:Math.sin(t*1.3)*.012)); this.D.rotation.x=still?0:c.fly*Math.sin(t*.9)*.008;
    { const mv=c.spin>.002||c.fly>.002||Math.abs(c.open-op)>.001||this.xv!==!!this.ext?.visible; this.xv=!!this.ext?.visible; this.fr=(this.fr||0)+1;   // 그림자는 기체가 움직일 때만 다시 그림
      if(this.fr<4||(mv&&(!LITE||this.fr%3===0))||(this.mv&&!mv)) this.key.shadow.needsUpdate=true; this.mv=mv; }
    for(const h of this.hubs){ h.o.rotation.y+=h.s*c.spin*34*dt; for(const b of h.b) b.o.rotation.y=b.a*c.open; h.d.material.opacity=Math.max(0,c.spin-.45)*.30; }
    for(const m of this.lampM) m.emissiveIntensity=m.userData.k*c.lamp+.05; for(const l of this.spots) l.intensity=c.lamp*8; for(const b of this.beams) b.uniforms.k.value=c.lamp*(.05+.09*c.fly);
    for(const [k,v] of [['r',c.a],['f',c.b]]) for(const p of this.sprays[k]){ p.visible=v>.01; p.material.uniforms.t.value=t; p.material.uniforms.a.value=v*1.01; }
    if(this.dimL) { // 보는 방향에 따라 치수선을 늘 바깥쪽 모서리로 옮김 (옮기는 순간에는 흐려짐)
      const p=this.cam.position, r=Math.hypot(p.x,p.z)||1, q=this.dq=[p.x<0?-1:1,p.z<0?-1:1], k=Math.min(1,Math.min(Math.abs(p.x),Math.abs(p.z))/r/.16), dm=C.dim;
      this.dk=k; this.dimL.scale.set(q[0],1,q[1]); this.dimL.position.z=q[1]<0?dm.z0+dm.z1:0; this.dimL.material.opacity=.85*(1-Math.min(1,c.open*1.6))*k; }
    if((this.next-=dt)<=0){ this.next=SCAN_EVERY; this.scanT=0; }
    if(this.scanT>=0){ this.scanT+=dt; const q=C.span*.58; this.U.scan.value=q+.1-this.scanT*(q*2+.4)/2.7; this.U.on.value=Math.min(1,this.scanT*4)*Math.max(0,Math.min(1,(2.7-this.scanT)*1.6)); if(this.scanT>2.7) this.scanT=-1; } else this.U.on.value=0;
    // slow turntable
    this.oc.target.y=ease(this.oc.target.y,C.mid+c.fly*C.fly*.62,2,dt);
    { const o=this.oc, z=1+.16*c.fly, d=o.getDistance()*z/(this.z||1); this.z=z; let az=o.getAzimuthalAngle();
      if(this.hold) this.rot=0; else { this.idle+=dt; this.rot=ease(this.rot||0,AUTO&&this.idle>1.5?1:0,AUTO?1.6:6,dt); az+=.27*this.rot*dt; }   // 한 바퀴 약 23초, 손으로 돌리면 잠깐 멈췄다가 이어서 돎
      this.aim(az,o.getPolarAngle(),d); }
    this.oc.update();
  }
  frame() {
    if(this.comp) this.comp.render(); else this.R.render(this.S,this.cam); const w=this.w,h=this.h,v=this.v||(this.v=new T.Vector3()), g=this.L.geo, y=this.D.position.y;
    const pr=(p,dy)=>{ v.copy(p); v.y+=dy; v.project(this.cam); return [(v.x*.5+.5)*w,(-v.y*.5+.5)*h]; };
    if(this.sp&&g&&!this.busy) for(const q of this.sp){ if(!q.p) continue; let [X,Y]=pr(q.p,y); if(q.m){ const o=pr(q.m,y); if(o[0]>X) [X,Y]=o; } const dx=Math.round(X)-g.left, dy=Math.round(Y)-g.top; q.s.style.transform=`translate(${dx-q.sx}px,${dy-q.sy}px)`;
      const lx=q.tx-dx, ly=q.ty-dy; q.tag.style.left=lx.toFixed(1)+'px'; q.tag.style.top=ly.toFixed(1)+'px';
      const ex=q.L?lx+q.w:lx, ey=ly+31, sx=ex<0?-1:1, run=Math.abs(ex), a=Math.min(18,run*.2), diag=Math.max(0,Math.min(Math.abs(ey),run-a-24)); q.path.setAttribute('d',`M${sx*7},0 H${(sx*(7+a)).toFixed(1)} L${(sx*(7+a+diag)).toFixed(1)},${ey.toFixed(1)} H${(sx*run).toFixed(1)}`); }
    if(this.dl) for(const q of this.dl){ const s=this.dq||[1,1], dm=this.C.dim, a=this._a||(this._a=new T.Vector3()); a.set(q.p.x*s[0],q.p.y,s[1]<0?dm.z0+dm.z1-q.p.z:q.p.z); q.e.style.opacity=!this.busy&&this.dk<1?0:''; let [X,Y]=pr(a,0); const hw=q.hw||(q.hw=q.e.offsetWidth/2); X=Math.max(hw+6,Math.min(this.cx*2-hw-6,X)); q.e.style.transform=`translate(${Math.round(X-hw)}px,${Math.round(Y-8)}px)`; }
  }
}
function fallback(L){ const v=vs[L.id]; if(v){ v.dead=true; v.box.remove(); v.ctl.remove(); v.bar.remove(); v.dl?.forEach(d=>d.e.remove()); } L.m3=null; L.el.classList.remove('is3d'); document.body.classList.toggle('m3cur',!!LOOKS[cur].m3); layout(); }   // 3D 를 못 여는 기기에서는 원래 사진

const vs = {}; let last = 0, AUTO = true;       // 자동 회전: 페이지를 열 때마다 켜진 상태로 시작, 버튼으로 끔 (세 기체 공통)
function pick(n) {                            // 지금 보는 기체만 준비하고 그림
  const L=LOOKS[n]; document.body.classList.toggle('m3cur',!!L.m3); const hz=$('#hint .hz'); if(hz) hz.innerHTML=L.m3?'<b>DRAG</b> TO ROTATE':'<b>HOLD</b> TO ZOOM'; if(!L.m3){ return; }
  if(!vs[L.id]){ try{ vs[L.id]=new Viewer(L,SET[L.id]); }catch(e){ console.error(e); fallback(L); return; } }
  vs[L.id].layout();
}
function loop(ms){ requestAnimationFrame(loop); const t=ms/1000, raw=t-last, dt=Math.min(.05,raw); last=t; if(document.hidden) return;
  for(const id in vs){ const v=vs[id]; if(v.dead||!v.ready||!v.L.el.classList.contains('on')) continue; if(document.querySelector('#index.on,#search.on')) continue; v.step(dt); v.frame(); v.pace(raw); } }
let gl=false; try{ gl=!!document.createElement('canvas').getContext('webgl2'); }catch(e){}
if(gl){
  LOOKS.forEach(L=>{ if(SET[L.id]){ L.m3=true; L.el.classList.add('is3d'); L.items.forEach(it=>Object.assign(it,SET[L.id].place?.[it.id]||{})); } });
  window.M3D={ go:n=>{ pick(n); layout(); }, layout:()=>{ const v=vs[LOOKS[cur].id]; if(v&&!v.dead) v.layout(); }, opt:id=>{ const v=vs[LOOKS[cur].id]; if(v&&/nozzle/.test(id)) v.set('s4',1); } };
  pick(cur); layout(); (document.fonts?.ready||Promise.resolve()).then(()=>{ for(const id in vs){ vs[id].w=0; if(!vs[id].dead) vs[id].layout(); } });
  if(!TEST) requestAnimationFrame(loop);
}
