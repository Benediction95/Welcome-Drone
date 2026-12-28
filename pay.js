/* 젠뮤즈 역할 보여주기 (M400): 카메라 창(줌·열화상) · 라이다 스캔 · 지도 촬영 · 조명 · 안내 방송
   m3d.js 가 M400 에서만 불러옴. 배경 쪽 그림은 photo.js 의 uFx(열화상, 밤, 라이다, 지도) 로 켬 */
import * as T from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const ROLE = {      // [버튼 이름, 볼 수 있는 배경(첫째 = 스튜디오에서 눌렀을 때 옮겨 갈 곳), 견적 품목 id]
  h30t: ['H30T 줌·열화상', ['fire','plant','solar','survey'], 'h30t'], h30: ['H30 줌 카메라', ['plant','solar','fire','survey'], 'h30_400'],
  l3: ['L3 라이다 스캔', ['survey','solar','plant'], 'l3'], l2: ['L2 라이다 스캔', ['survey','solar','plant'], 'l2_400'], p1: ['P1 지도 촬영', ['survey','solar','plant'], 'p1_400'],
  s1: ['S1 조명 비추기', ['solar','fire','survey','plant'], 's1_400'], v1: ['V1 안내 방송', ['fire','solar','survey','plant'], 'v1_400'] };
const SAY = { plant:'발전소 점검 비행 중입니다. 작업자는 안전선 밖으로 이동해 주세요.', fire:'산불이 발생했습니다. 지금 바로 안전한 곳으로 대피해 주세요.', solar:'이곳은 태양광 발전 시설입니다. 관계자 외 출입을 금지합니다.', survey:'드론 측량 작업 중입니다. 작업 구역 밖으로 이동해 주세요.' };
const CAM=k=>k==='h30t'||k==='h30', ease=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt));

const css=document.createElement('style'); css.textContent=`
.m3r{position:absolute;z-index:7;display:flex;gap:7px;transform:translateX(-50%);opacity:0;pointer-events:none;transition:opacity .4s}.m3r.on{opacity:1;pointer-events:auto}
.m3r button,.m3q button{border:1px solid rgba(240,204,78,.55);background:rgba(16,16,18,.78);color:#f0cc4e;border-radius:999px;height:34px;padding:0 14px;font:600 12.5px/1 inherit;font-family:inherit;white-space:nowrap;cursor:pointer;transition:background .25s,color .25s}
.m3r button:disabled{opacity:.42;cursor:not-allowed;border-color:rgba(255,255,255,.25);color:#b9b9bd}.m3r button:not(:disabled):hover{border-color:#f0cc4e}.m3r button[aria-pressed=true],.m3q .bt button[aria-pressed=true]{background:#ece9e0;border-color:#ece9e0;color:#141414}.m3r button:focus-visible,.m3q button:focus-visible{outline:2px solid #fff;outline-offset:2px}
.m3q{position:absolute;z-index:6;width:300px;display:flex;flex-direction:column;gap:8px;opacity:0;visibility:hidden;transition:opacity .4s,visibility .4s}.m3q.on{opacity:1;visibility:visible}
.m3q .vw{position:relative;aspect-ratio:1.6;flex:none;border-radius:12px;border:1px solid rgba(255,255,255,.34);display:none;overflow:hidden}.m3q.cam .vw{display:block}
.m3q .vw::before{content:"";position:absolute;left:50%;top:50%;width:26px;height:26px;margin:-13px;background:linear-gradient(#fff,#fff) 50% 0/1px 8px no-repeat,linear-gradient(#fff,#fff) 50% 100%/1px 8px no-repeat,linear-gradient(#fff,#fff) 0 50%/8px 1px no-repeat,linear-gradient(#fff,#fff) 100% 50%/8px 1px no-repeat;opacity:.85}
.m3q .vw b{position:absolute;left:10px;top:9px;font-size:11.5px;font-weight:600;color:#fff;text-shadow:0 0 4px #000,0 0 6px #000}
.m3q .bt{display:none;gap:5px}.m3q.cam .bt{display:flex}.m3q .bt button{height:30px;padding:0 11px;font-size:12px;border-color:rgba(255,255,255,.22);color:#ececec;flex:1}
.m3q .bt button[aria-pressed=true]{background:#ece9e0;border-color:#ece9e0;color:#141414}
.m3q .cd p{margin:0}.m3q .cd p+p{margin-top:9px;padding-top:9px;border-top:1px solid rgba(255,255,255,.12)}.m3q .cd{padding:11px 13px 12px;border-radius:12px;border:1px solid rgba(255,255,255,.14);background:rgba(12,13,14,.72);font-size:12px;line-height:1.5;color:#c9c9cc}.m3q .cd strong{display:flex;justify-content:space-between;gap:8px;color:#fff;font-size:13px;font-weight:600;margin-bottom:4px}.m3q .cd strong i{font-style:normal;color:#f0cc4e;white-space:nowrap}.m3q .cd em{display:block;font-style:normal;color:#f0cc4e;margin-top:4px}.m3q .cd em:empty{display:none}
.m3y{position:absolute;z-index:6;transform:translateX(-50%);max-width:min(520px,86vw);padding:10px 16px;border-radius:12px;background:rgba(10,10,12,.78);color:#fff;font-size:14px;line-height:1.45;text-align:center;opacity:0;transition:opacity .4s;pointer-events:none;width:max-content}.m3y.on{opacity:1}
@media (max-width:640px){.m3r{gap:5px}.m3r button{height:38px;padding:0 13px}.m3q{width:172px;gap:5px}.m3q .vw{border-radius:9px}.m3q .cd{display:none}.m3q .bt{gap:3px}.m3q .bt button{padding:0 4px;height:32px;font-size:11.5px}.m3y{font-size:13px}}
@media print{.m3r,.m3q,.m3y{display:none!important}}`; document.head.appendChild(css);

export class Roles {
  constructor(v,LITE) { this.v=v; this.LITE=LITE; this.on=new Set(); this.cam=null; this.mode='wide'; this.nt=0; this.seen=0; this.last=null;
    const el=(c,t='div')=>{ const e=document.createElement(t); e.className=c; v.L.el.appendChild(e); return e; };
    this.bar=el('m3r'); this.bar.setAttribute('role','group'); this.bar.setAttribute('aria-label','젠뮤즈 기능');
    this.q=el('m3q'); this.q.innerHTML='<div class="vw"><b></b></div><div class="bt" role="group" aria-label="카메라 화면"><button data-m="wide">광각</button><button data-m="zoom">줌</button><button data-m="heat">열화상</button></div><div class="cd"></div>'; this.vw=this.q.firstChild; this.cd=this.q.lastChild;
    this.say=el('m3y'); this.say.setAttribute('role','status');
    for(const e of [this.bar,this.q]) e.addEventListener('pointerdown',x=>x.stopPropagation());
    this.bar.addEventListener('click',e=>{ const k=e.target.closest('button')?.dataset.r; if(k) this.toggle(k); });
    this.q.addEventListener('click',e=>{ const m=e.target.closest('button')?.dataset.m; if(m){ this.mode=m; this.ui(); } });
    this.pc=new T.PerspectiveCamera(45,1.6,.12,900); this.P=new T.Vector3(); this.F=new T.Vector3(); this.Qt=new T.Quaternion();
    // 카메라 창: 따로 그린 그림을 본 화면 위 네모 칸에 얹음
    this.rt=new T.WebGLRenderTarget(16,16,{type:T.HalfFloatType,samples:LITE?0:4});
    this.pm=new T.ShaderMaterial({ depthTest:false, depthWrite:false, uniforms:{t:{value:this.rt.texture},h:{value:0},px:{value:new T.Vector2(1,1)},tm:{value:0}}, vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:`varying vec2 u;uniform sampler2D t;uniform float h,tm;uniform vec2 px;
vec3 iron(float x){x=clamp(x,0.,1.);vec3 a=vec3(.010,.004,.045),b=vec3(.17,.012,.26),c=vec3(.62,.045,.16),d=vec3(.95,.27,.015),e=vec3(1.,.72,.06),f=vec3(1.,.98,.80);return x<.2?mix(a,b,x*5.):x<.4?mix(b,c,(x-.2)*5.):x<.6?mix(c,d,(x-.4)*5.):x<.8?mix(d,e,(x-.6)*5.):mix(e,f,(x-.8)*5.);}
void main(){vec3 c=texture2D(t,u).rgb;if(h>.5){float s=0.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)s+=min(texture2D(t,u+vec2(i,j)*px*1.3).r,1.2);s/=9.;c=iron(s);gl_FragColor=vec4(c,1.);}else{gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
}
#include <colorspace_fragment>
}` });
    this.ps=new T.Scene(); this.ps.add(new T.Mesh(new T.PlaneGeometry(2,2),this.pm)); this.oc=new T.Camera();
    const add=(m)=>{ m.visible=false; m.frustumCulled=false; v.S.add(m); return m; }, AD=T.AdditiveBlending;
    // 라이다 부채꼴 빛
    { const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,-1,-1,0,1,-1,0],3)); g.setAttribute('uv',new T.Float32BufferAttribute([.5,0,0,1,1,1],2));
      this.fan=add(new T.Mesh(g,new T.ShaderMaterial({ side:2, transparent:true, depthWrite:false, blending:AD, uniforms:{t:{value:0}}, vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader:'varying vec2 u;uniform float t;void main(){float a=(u.x-.5)/max(u.y,.02);float s=pow(.5+.5*sin(a*150.),6.);float w=smoothstep(.10,.0,abs(fract(t*1.1)-.5-a*.5));gl_FragColor=vec4(vec3(.10,.95,.62)*(.05+.10*s+.35*w)*smoothstep(0.,.06,u.y)*(1.-.55*u.y),1.);}' }))); }
    // 조명 빛줄기
    // 렌즈에서 좁게 나와 멀어질수록 넓어지고 옅어지는 빛. 가운데가 밝고 가장자리는 서서히 사라지도록 시선 방향으로 더해 그림
    this.beam=add(new T.Mesh(new T.CylinderGeometry(.3,1,1,24,1,false).translate(0,-.5,0),new T.ShaderMaterial({ side:T.BackSide, transparent:true, depthWrite:false, blending:AD, uniforms:{k:{value:0},o:{value:new T.Vector3()},d:{value:new T.Vector3(0,-1,0)},ax:{value:new T.Vector3()},ay:{value:new T.Vector3()},L:{value:1}}, vertexShader:'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader:`varying vec3 w;uniform vec3 o,d,ax,ay;uniform float k,L;uniform mat4 projectionMatrix;void main(){vec3 V=w-cameraPosition;float M=length(V);V/=M;float c=dot(o-cameraPosition,V),D=max(length(cameraPosition+V*c-o),.004),a=atan(-c/D),b=atan((M-c)/D),j=${LITE?'.5+.6*(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5)-.5)':'fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))'},s=0.,m=0.;
for(int i=0;i<${LITE?16:24};i++){float u=D*tan(mix(a,b,(float(i)+j)/${LITE?'16.':'24.'}));vec3 q=cameraPosition+V*(c+u)-o;float x=dot(q,d);if(x<=0.)continue;float R=.0165+.135*x,I=1./(R*R),e=0.;q-=d*x;vec3 e1=q-ax-ay,e2=q+ax-ay,e3=q-ax+ay,e4=q+ax+ay;e=exp(-1.7*dot(e1,e1)*I)+exp(-1.7*dot(e2,e2)*I)+exp(-1.7*dot(e3,e3)*I)+exp(-1.7*dot(e4,e4)*I);float f=e*smoothstep(0.,.015,x)*(1.-smoothstep(.55,1.,x/L))/((x+.75)*(x+.75))*(D*D+u*u)/D;s+=f;m+=f*(c+u);}
if(s<=0.)discard;float K=1.-exp(-s*(b-a)/${LITE?'16.':'24.'}*2.1);vec4 p=projectionMatrix*viewMatrix*vec4(cameraPosition+V*(m/s),1.);gl_FragDepth=clamp(p.z/p.w*.5+.5,0.,1.);gl_FragColor=vec4(vec3(1.,.965,.90)*max(K*.88+(j-.5)*.004,0.)*k,1.);}` })));
    // 소리 물결
this.wv=[]; for(let i=0;i<3;i++) this.wv.push(add(new T.Mesh(new T.SphereGeometry(1,40,28),new T.ShaderMaterial({ transparent:true, depthWrite:false, uniforms:{k:{value:0}}, vertexShader:'varying vec3 n,e;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;e=-p.xyz;gl_Position=projectionMatrix*p;}', fragmentShader:'varying vec3 n,e;uniform float k;void main(){float f=1.-abs(dot(normalize(n),normalize(e)));gl_FragColor=vec4(vec3(.85,.90,1.),k*.30*pow(max(f,0.),3.5)*smoothstep(1.,.86,f));}' }))));
    // PC: 공기가 눌린 곳에서 뒤 배경이 휘어 보임 (화면을 다 그린 뒤 한 번 더 거침)
    if(v.comp){ this.air=new ShaderPass(new T.ShaderMaterial({ uniforms:{tDiffuse:{value:null},iv:{value:new T.Matrix4()},pv:{value:new T.Matrix4()},c:{value:new T.Vector3()},f:{value:new T.Vector3()},b:{value:[0,1,2].map(()=>new T.Vector4())},g:{value:new T.Vector3()},as:{value:1}}, vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:`varying vec2 u;uniform sampler2D tDiffuse;uniform mat4 iv,pv;uniform vec3 c,f,g;uniform vec4 b[3];uniform float as;void main(){vec4 h=iv*vec4(u*2.-1.,1.,1.);vec3 d=normalize(h.xyz/h.w-c);vec2 o=vec2(0.);float l=0.;
for(int i=0;i<3;i++){float k=g[i];if(k<.002)continue;vec3 m=b[i].xyz-c;float t=dot(m,d);if(t<0.)continue;vec3 q=d*t-m;float r=length(q),R=b[i].w,w=.026+R*.10,x=(r-R)/w;if(abs(x)>3.)continue;float a=exp(-x*x)*k*(.12+.88*smoothstep(-.35,.55,dot(q/max(r,1e-3),f)));
 vec4 p0=pv*vec4(b[i].xyz,1.);vec2 s=(u*2.-1.-p0.xy/p0.w)*vec2(as,1.);s/=max(length(s),1e-3);o+=s/vec2(as,1.)*a*x*min(.05,1.05*w/t);l+=a*(.26-.30*x);}vec2 z=smoothstep(vec2(0.),vec2(.05),min(u,1.-u));o*=z.x*z.y;
vec3 k=vec3(texture2D(tDiffuse,u-o*.94).r,texture2D(tDiffuse,u-o).g,texture2D(tDiffuse,u-o*1.06).b);gl_FragColor=vec4(k*(1.+l)+vec3(.55,.62,.72)*max(l,0.)*.16,1.);}` })); this.air.enabled=false; v.comp.insertPass(this.air,v.comp.passes.length-1); }
    this.sync(); }
  have() { const L=this.v.C.pay.list; return [...new Set(this.v.ps.filter(i=>i>=0).map(i=>L[i][0]))]; }
  slot(k) { const n=this.v.ps.findIndex(i=>i>=0&&this.v.C.pay.list[i][0]===k); return n<0?null:this.v.payG[n]; }
  toggle(k) { if(this.on.has(k)) this.on.delete(k); else { if(CAM(k)) for(const q of ['h30','h30t']) this.on.delete(q); if(k==='l3'||k==='l2'||k==='p1') for(const q of ['l3','l2','p1']) this.on.delete(q);      // 땅에 그리는 것은 한 번에 하나
      this.on.add(k); this.last=k; if(CAM(k)) this.mode=k==='h30t'?'heat':'zoom'; if(!ROLE[k][1].includes(this.v.want())) this.v.goScene(ROLE[k][1][0]); if(k==='v1') this.speak(true); }
    if(!this.on.has('v1')) this.speak(false); this.sync(); }
  speak(on) { const s=window.speechSynthesis; if(!s) return; s.cancel(); if(on){ const u=new SpeechSynthesisUtterance(SAY[this.v.want()]||SAY.fire); u.lang='ko-KR'; u.rate=.95; u.volume=.7; s.speak(u); } }
  sync() { const H=this.have(), sc=this.v.want(); for(const k of [...this.on]) if(!H.includes(k)||!ROLE[k][1].includes(sc)){ this.on.delete(k); if(k==='v1') this.speak(false); }
    if(this.hk!==H.join()){ this.hk=H.join(); this.bar.innerHTML=H.map(k=>`<button data-r="${k}">${ROLE[k][0]}</button>`).join(''); } for(const b of this.bar.children){ const no=sc==='fire'&&!ROLE[b.dataset.r][1].includes('fire'); b.disabled=no; b.title=no?'지형 측량·태양광·발전소 배경에서 쓸 수 있어요':''; } this.bar.classList.toggle('on',H.length>0); this.ui(); }
  ui() { const on=this.on; for(const b of this.bar.children) b.setAttribute('aria-pressed',on.has(b.dataset.r)); this.cam=on.has('h30t')?'h30t':on.has('h30')?'h30':null; if(this.cam==='h30'&&this.mode==='heat') this.mode='zoom';
    const B=this.q.querySelectorAll('.bt button'); B[2].style.display=this.cam==='h30t'?'':'none'; for(const b of B) b.setAttribute('aria-pressed',b.dataset.m===this.mode);
    this.vw.firstChild.textContent=(this.cam||'').toUpperCase()+' · '+{wide:'광각',zoom:'줌',heat:'열화상'}[this.mode]; if(!on.has(this.last)) this.last=[...on].pop()||null;
    this.cd.innerHTML=[...on].map(k=>{ const it=this.v.L.items.find(i=>i.id===ROLE[k][2]); return it?`<p><strong>${it.name}<i>${it.price?'₩'+it.price.toLocaleString('ko-KR'):''}</i></strong>${it.desc}${k==='p1'?'<em>&nbsp;</em>':''}</p>`:''; }).join('');
    this.q.classList.toggle('cam',!!this.cam); this.q.classList.toggle('on',on.size>0); const v1=on.has('v1'); if(v1) this.say.textContent='“'+(SAY[this.v.want()]||SAY.fire)+'”'; this.say.classList.toggle('on',v1); this.place(); }
  place() { const v=this.v, ph=innerWidth<640, B=this.bar.style, q=this.q.style, box=v.L.el.getBoundingClientRect(); 
    { const g=v.gb; B.left=g.style.left; B.top=(parseFloat(g.style.top)-(ph?44:43))+'px'; }
    if(ph){ q.right='12px'; q.top='180px'; q.bottom=q.width=''; } else {      // PC: 오른쪽 아래(견적함 왼쪽)에, 가운데 버튼에 닿지 않는 만큼 크게
      const b=document.querySelector('#bag')?.getBoundingClientRect(), r=b&&b.width&&b.left<innerWidth-40?b.left:innerWidth, m=v.mp, mt=m&&m.classList.contains('on')&&m.style.right?m.getBoundingClientRect().bottom+12:150, lo=document.querySelector('#hint').getBoundingClientRect().top-12;
      const L=Math.max(...[this.bar,v.gb,v.L.figIn.querySelector('svg.dim .k')].map(e=>e?e.getBoundingClientRect().right:0)); let w=Math.max(250,Math.min(520,r-24-L-28)); q.right=Math.round(box.right-r+24)+'px'; q.top='auto'; q.bottom=Math.round(box.bottom-lo)+'px'; q.width=Math.round(w)+'px';
      for(let i=0;i<4&&this.cam;i++){ const over=this.q.offsetHeight-(lo-mt); if(over<=0||w<=220) break; w=Math.max(220,w-over*1.5-4); q.width=Math.round(w)+'px'; } }
    this.say.style.left=v.gb.style.left; this.say.style.top=ph?(v.cty-200)+'px':((v.stk||400)-74)+'px'; this.rc=null; }
  // 짐벌이 볼 방향: [좌우, 아래로] 또는 null(평소대로)
  aim(k,t,W) { if(!W||!this.on.has(k)) return null; const fire=!!W.K.fire; if(k==='l3'||k==='l2'||k==='p1') return [0,1.5]; if(k==='s1') return [.28*Math.sin(t*.35),fire?.85+.10*Math.sin(t*.27):.95+.12*Math.sin(t*.27)]; if(k==='v1') return [0,.35];
    if(CAM(k)){ const z=this.mode==='zoom'?.35:1; return fire?null:[.10*z*Math.sin(t*.3),this.mode==='wide'?.80:1.12]; } return null; }
  tip(k,G) { G.updateWorldMatrix(true,true); const q=G.userData.tilt; q.getWorldPosition(this.P); q.getWorldQuaternion(this.Qt); this.F.set(0,0,1).applyQuaternion(this.Qt); }
  step(dt,t) { const v=this.v, W=v.W, on=this.on, U=W?.U, ok=!!(W&&U.uFx); this.fan.visible=this.beam.visible=false; for(const m of this.wv) m.visible=false; if(!ok){ this.nt=0; this.dim(null); if(this.air) this.air.enabled=false; return; }
    const li=on.has('l3')?1:on.has('l2')?2:0, fx=U.uFx.value; fx.x=0; const s1=on.has('s1')&&this.slot('s1'); this.nt=ease(this.nt,s1?1:0,2.2,dt); if(this.nt<.004) this.nt=0; fx.y=this.nt*(W.K.fire?.5:1); this.dim(W);
    fx.z=ease(fx.z,li?1:0,2.5,dt); if(W.scan&&W.P){ if(li){ if(this.sc!==W) W.scan.clear(); else if(W.P.lap!==this.sl) W.scan.wipe(); this.sl=W.P.lap; W.scan.add(W.P,dt); } this.sc=!!li&&W; } if(li) U.uLd.value.set((li===1?.12:.21)*(W.K.ter||W.K.plant?1.5:1),1); 
    if(li&&this.slot(li===1?'l3':'l2')){ this.tip(0,this.slot(li===1?'l3':'l2')); const h=this.P.y-W.gy, w=h*.78; this.fan.visible=true; this.fan.position.copy(this.P); this.fan.rotation.y=v.D.rotation.y; this.fan.scale.set(w,h,1); this.fan.material.uniforms.t.value=t; }
    { const G=this.slot('s1'); if(G&&!this.lm) G.traverse(o=>{ if(o.isMesh&&/프레넬/.test(o.material.name||'')){ this.lm=o.material; this.lm.emissive.set(1,.96,.88); } }); if(this.lm) this.lm.emissiveIntensity=this.nt*(this.LITE?1.6:7); }      // 렌즈 네 개에 불이 들어옴
    if(s1){ this.tip(0,s1); U.uSp.value.copy(this.P); U.uSd.value.copy(this.F); const L=Math.min(38,(this.P.y-W.gy)/Math.max(.2,-this.F.y)); this.beam.visible=true; { const u=this.beam.material.uniforms; u.o.value.copy(this.P).addScaledVector(this.F,.056); u.d.value.copy(this.F); u.ax.value.set(.0236,0,0).applyQuaternion(this.Qt); u.ay.value.set(0,.0218,0).applyQuaternion(this.Qt); u.L.value=L; } this.beam.position.copy(this.P); this.beam.quaternion.setFromUnitVectors(new T.Vector3(0,-1,0),this.F); this.beam.scale.set(L*.23,L,L*.23); this.beam.material.uniforms.k.value=this.nt; }
    const g=on.has('v1')&&this.slot('v1'); if(g){ this.tip(0,g); if(this.v0===undefined) this.v0=t; this.wv.forEach((m,i)=>{ const T1=1.8, a=(t-this.v0)/T1-i, q=a<0?1:(a%3)*T1/1.1, e=1-(1-Math.min(q,1))**1.25, R=.08+e*1.5, k=q>=1?0:Math.min(1,q*9)*(1-q)**.9; m.position.copy(this.P).addScaledVector(this.F,.05+e*1.35); m.scale.setScalar(R); m.visible=!this.air&&k>0; m.material.uniforms.k.value=k; if(this.air){ const u=this.air.material.uniforms; u.b.value[i].set(m.position.x,m.position.y,m.position.z,R); u.g.value.setComponent(i,k); } }); }
    if(!g) this.v0=undefined; if(this.air){ this.air.enabled=!!g; if(g){ const u=this.air.material.uniforms, c=v.cam; c.updateMatrixWorld(); u.c.value.copy(c.position); u.f.value.copy(this.F); u.pv.value.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse); u.iv.value.copy(u.pv.value).invert(); u.as.value=v.w/v.h; } }
    // 지도 촬영: 줄마다 정해진 칸을 지나면 한 장씩 찍음
    const p1=on.has('p1'); fx.w=ease(fx.w,p1?1:0,2.5,dt); if(W.map){ const M=W.map, P=W.P; U.uPf.value.z+=dt; if(P.lap!==this.lap||(p1&&!this.p1)){ this.lap=P.lap; M.data.fill(0); M.tex.needsUpdate=true; this.seen=0; } this.p1=p1;
      if(p1){ const c=M.cell(P.x,P.z); if(c&&!M.data[c[2]*4]){ M.data[c[2]*4]=255; M.tex.needsUpdate=true; this.seen++; U.uPf.value.set(c[0],c[1],0); } } }
    const em=this.cd.querySelector('em'); if(em){ const x=`촬영 ${this.seen} / ${W.map?.n||0}장`; if(em.textContent!==x) em.textContent=x; } }
  dim(W) { if(this.dw&&this.dw!==W){ for(const [l,i] of this.dl) l.intensity=i; this.dw=null; } if(!W) return; if(!this.dw){ this.dw=W; this.dl=[]; W.g.traverse(o=>{ if(o.isLight) this.dl.push([o,o.intensity]); }); } const k=1-.90*this.nt*(W.K.fire?.45:1); for(const [l,i] of this.dl) l.intensity=i*k; this.v.S.environmentIntensity=W.K.env*k; }
  // 본 화면을 그린 다음 카메라 창을 얹음
  draw() { const v=this.v, W=v.W, k=this.cam, G=k&&this.slot(k); if(!G||!W?.U.uFx) return; const R=v.R, cv=R.domElement.getBoundingClientRect(); if(!this.rc){ const a=this.vw.getBoundingClientRect(); if(!a.width) return; this.rc=[a.left-cv.left,cv.bottom-a.bottom,a.width,a.height]; const pr=Math.min(R.getPixelRatio(),this.LITE?1.25:2); this.rt.setSize(Math.round(a.width*pr),Math.round(a.height*pr)); this.pm.uniforms.px.value.set(1/this.rt.width,1/this.rt.height); this.pc.aspect=a.width/a.height; this.n=0; }
    const heat=this.mode==='heat', fire=!!W.K.fire; this.fv=ease(this.fv||42,this.mode==='zoom'?(fire?9:12):heat?(fire?34:40):fire?44:52,3.5,.03);
    if((this.n=(this.n||0)+1)%(this.LITE?3:2)===1||this.n<3){ this.tip(k,G); const c=this.pc; c.fov=this.fv; c.position.copy(this.P).addScaledVector(this.F,.1); c.up.set(0,1,0); c.lookAt(this.P.x+this.F.x*9,this.P.y+this.F.y*9,this.P.z+this.F.z*9); c.updateProjectionMatrix();
      const hid=[v.D,this.fan,this.beam,...this.wv,...(v.sprayRoots||[])], was=hid.map(o=>o.visible); hid.forEach(o=>o.visible=false); W.U.uFx.value.x=heat?1:0; const rt0=R.getRenderTarget(), sh=R.shadowMap.autoUpdate, bg=v.S.background; R.shadowMap.autoUpdate=false; R.setRenderTarget(this.rt); R.clear(); R.render(v.S,c); R.setRenderTarget(rt0); R.shadowMap.autoUpdate=sh; W.U.uFx.value.x=0; hid.forEach((o,i)=>o.visible=was[i]); }
    this.pm.uniforms.h.value=heat?1:0; const [x,y,w,h]=this.rc, ac=R.autoClear, V=R.getViewport(new T.Vector4()); R.autoClear=false; R.setViewport(x,y,w,h); R.setScissor(x,y,w,h); R.setScissorTest(true); R.render(this.ps,this.oc); R.setScissorTest(false); R.setViewport(V); R.autoClear=ac; }
}
