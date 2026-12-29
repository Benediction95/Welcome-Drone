/* 농업용 3D 배경: 농지(field) · 산(mount)
   기체는 제자리에 있고 땅이 뒤로 흘러감. 농작물·나무는 정해진 수만 두고 되돌려 쓰므로 끝없이 이어짐 */
import * as T from 'three';

const KIND = {
  field: { sun:[-.30,.36,.88], sunC:[3.5,2.45,1.45], zen:[.085,.19,.42], hor:[.74,.57,.40], cloud:[1.25,1.0,.80], ridge:[.10,.13,.17], amb:[.17,.225,.30], fog:.0066, alt:2.55, speed:4.6, slope:0,  pitch:.085, az:.78, pol:1.475, zoom:1.30, env:.75 },
  mount: { sun:[-.10,.46,.88], sunC:[3.1,2.55,1.80], zen:[.06,.17,.44], hor:[.46,.62,.80], cloud:[1.15,1.18,1.22], ridge:[.045,.085,.10], amb:[.21,.28,.36], fog:.0062, alt:6.1, speed:2.4, slope:.42, pitch:.05, az:1.18, pol:1.475, zoom:1.45, env:.80 }
};
const v3 = a => new T.Vector3(...a);

const COMMON = `
uniform vec3 uSun,uSunC,uZen,uHor,uAmb; uniform float uD,uX,uT,uFog,uSlope,uAlt,uWash,uMove;
float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*ns(p);p=p*2.03+17.3;a*=.5;}return s;}
float cs(vec3 w){vec2 q=vec2(w.x+uX,w.z+uD)+uT*vec2(1.1,.5);float n=ns(q*.050)*.62+ns(q*.13+7.)*.38;return mix(.16,1.,smoothstep(.36,.55,n));}   // 지나가는 구름 그림자
vec3 haze(vec3 d){float s=max(dot(d,uSun),0.);return uHor*(.82+.18*s)+uSunC*pow(s,5.)*.10;}
vec3 fogged(vec3 c,vec3 p){vec3 v=p-cameraPosition;float l=length(v);float f=1.-exp(-pow(l*uFog,1.5));vec3 d=v/l;d.y=0.;return mix(c,haze(normalize(d+vec3(0.,.001,0.))),f);}
`;
// 비탈의 높이: 앞(+z)은 오르막이고 멀리서 능선이 되어 넘어감
const HILL = `uniform vec2 uFar;
float bump(vec2 q){return (ns(q*.10)-.5)*2.2+(ns(q*.31+9.)-.5)*.75;}
float hill(vec2 p){float z=p.y,b=z>0.?uSlope*z-.0034*z*z:uSlope*z/(1.-z*.006);float r=length(p);return (b-.0016*p.x*p.x)*step(.001,uSlope)+(uSlope>0.?bump(vec2(p.x,z+uD))*smoothstep(0.,7.,r)*(1.-smoothstep(uFar.x,uFar.y,r))+bump(vec2(0.,uD))*0.:0.);}
`;
// 기체 그림자 (날개 네 개 + 몸통)를 해 방향으로 떨어뜨림
const SHADE = `
uniform float uR; float blob(vec2 p,float r,float s){return 1.-smoothstep(r-s,r+s,length(p));}
float shade(vec3 w){float up=uTop-w.y;vec2 p=w.xz+uSun.xz/uSun.y*up;p=vec2(p.x*cos(uYaw)-p.y*sin(uYaw),p.x*sin(uYaw)+p.y*cos(uYaw));float s=.10+up*.045,a=blob(p,.42,.22+s);
 for(int i=0;i<4;i++){vec2 c=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.)*uR*.70;a=max(a,blob(p-c,uR*.66,.12+s)*.62);} vec2 q=abs(vec2(p.x+p.y,p.x-p.y))*.707;float arm=min(q.x,q.y);a=max(a,(1.-smoothstep(.03,.07+s*.6,arm))*(1.-smoothstep(uR*.9,uR,length(p)))*.7);return (1.-a*.80)*cs(w);}
`.replace('uniform float uR;','uniform float uR,uTop,uYaw;');
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

let ASSET=null;                            // 블렌더로 만든 나무·벼·바위·비닐하우스·농가
async function assets(ld,VER) {
  const [g,tx]=await Promise.all([new Promise((ok,no)=>ld.load('model/w_bg.glb'+VER,ok,undefined,no)), new Promise((ok,no)=>new T.TextureLoader().load('model/w_leaf.webp'+VER,ok,undefined,no))]);
  tx.colorSpace=T.SRGBColorSpace; tx.flipY=false; tx.anisotropy=4; const out={tx}; g.scene.updateMatrixWorld(true);
  g.scene.traverse(o=>{ if(!o.isMesh) return; const s=o.geometry,n=s.attributes.position.count,q=new T.BufferGeometry(),v=new T.Vector3(),nm=new T.Matrix3().getNormalMatrix(o.matrixWorld),P=new Float32Array(n*3),N=new Float32Array(n*3),C=new Float32Array(n*3),U=new Float32Array(n*2);
    for(let i=0;i<n;i++){ v.fromBufferAttribute(s.attributes.position,i).applyMatrix4(o.matrixWorld).toArray(P,i*3); v.fromBufferAttribute(s.attributes.normal,i).applyMatrix3(nm).normalize().toArray(N,i*3); const c=s.attributes.color; C[i*3]=c.getX(i);C[i*3+1]=c.getY(i);C[i*3+2]=c.getZ(i); U[i*2]=s.attributes.uv.getX(i);U[i*2+1]=s.attributes.uv.getY(i); }
    q.setAttribute('position',new T.BufferAttribute(P,3)); q.setAttribute('normal',new T.BufferAttribute(N,3)); q.setAttribute('color',new T.BufferAttribute(C,3)); q.setAttribute('uv',new T.BufferAttribute(U,2)); q.setIndex(s.index); out[o.name.normalize('NFC')]=q; });
  return out;
}

export function farmRoute(K) {
  // 농지 = 자동 비행: 곧게 → 부드럽게 턴 → 다음 줄 … 마지막 줄 뒤에는 논 가장자리를 따라 처음 자리로. 끊긴 데 없는 한 바퀴라 멈추지 않음
  let NE=0; const XL=K.XL||[-6.9,-2.3,2.3,6.9], Zl=K.Zl||14.5, ds=.05, TX=[], TZ=[], TH=[], TV=[]; { let x=XL[0], z=-Zl, h=0; const sm=t=>t*t*t*(t*(t*6-15)+10);
    const put=t=>{ TX.push(x); TZ.push(z); TH.push(h); TV.push(t); }, fwd=l=>{ const n=Math.round(l/ds); for(let i=0;i<n;i++){ put(0); x+=Math.sin(h)*l/n; z+=Math.cos(h)*l/n; } };
    const turn=(da,D)=>{ let c=0; for(let i=0;i<400;i++) c+=Math.sin(Math.abs(da)*sm((i+.5)/400))/400; const l=D/c, n=Math.round(l/ds), h0=h; for(let i=0;i<n;i++){ put(1); const a=h0+da*sm((i+.5)/n); x+=Math.sin(a)*l/n; z+=Math.cos(a)*l/n; h=h0+da*sm((i+1)/n); } h=h0+da; };
    const NL=XL.length; for(let i=0;i<NL;i++){ fwd(2*Zl); if(i<NL-1){ turn(i%2?-Math.PI:Math.PI,XL[i+1]-XL[i]); x=XL[i+1]; z=i%2?-Zl:Zl; } }
    const e0=TX.length; NE=e0; turn(Math.PI/2,2.9); fwd(x-XL[0]-2.9); const zb=z; turn(Math.PI/2,-Zl-zb>0?-Zl-zb:2.9); const n=TX.length, ex=XL[0]-x, ez=-Zl-z; let m=n; while(TV[m-1]===1) m--; for(let i=m;i<n;i++){ const k=(i-m)/(n-m); TX[i]+=ex*k; TZ[i]+=ez*k; } }
  const N=TX.length, S=N*ds, wide=70, SP=TV.map((_,i)=>{ let a=0,b=0; for(let q=-wide;q<=wide;q+=5){ const w=.5+.5*Math.cos(Math.PI*q/wide); a+=w*TV[(i+q+N)%N]; b+=w; } return a/b; });
  const at=(A,s)=>{ const u=((s/ds)%N+N)%N, i=u|0, f=u-i, a=A[i], b=A[(i+1)%N]+(A===TH&&i===N-1?2*Math.PI:0); return a+(b-a)*f; }, path=s=>[at(TX,s),at(TZ,s)];
  // 산업용(K.cap): 실제 기체처럼 줄 끝에서 미리 속도를 줄이고, 1초에 40° 안쪽으로 부드럽게 돌고, 다시 속도를 올림 (M400 공식 최대 회전 속도는 100°/s). VL = 자리마다 낼 수 있는 속도
  let VL=null; if(K.cap){ const w=20, dh=TH.map((h,i)=>{ let d=TH[(i+w)%N]-TH[(i-w+N)%N]; d-=Math.round(d/6.2831853)*6.2831853; return Math.abs(d)/(2*w*ds); }); VL=dh.map(k=>Math.max(.5,Math.min(K.speed,.70/Math.max(k,1e-4),Math.sqrt(2.4/Math.max(k,1e-4))))); const a=2.2*ds; for(let r=0;r<2;r++){ for(let i=0;i<N;i++) VL[(i+1)%N]=Math.min(VL[(i+1)%N],Math.sqrt(VL[i]**2+2*a)); for(let i=N;i>0;i--) VL[i-1]=Math.min(VL[i-1],Math.sqrt(VL[i%N]**2+2*a)); } }
  const RT={ X:XL, Zl, z0:Math.min(...TZ), z1:Math.max(...TZ), S, path, end:NE*ds }, P={ s:0, v:0, go:0, k:1, sl:1, yaw:0, wy:0, ac:0, vx:0, vz:0, x:XL[0], z:-Zl, lap:0, run:false };
  const route=(dt,go)=>{ if(!(dt>0)) return; const v0=P.v, y0=P.yaw; P.go+=((go?1:0)-P.go)*(1-Math.exp(-1.5*dt)); P.k+=(P.sl-P.k)*(1-Math.exp(-1.3*dt)); P.v=P.go*P.k*(VL?at(VL,P.s):K.speed-(K.speed*(K.tv||.2))*at(SP,P.s)); P.s+=P.v*dt; if(P.s>=S){ P.s-=S; P.lap++; }   // 턴에서만 살짝(약 20%) 줄였다가 원래 속도로
    P.x=at(TX,P.s); P.z=at(TZ,P.s); let d=(at(TH,P.s)-y0)%(2*Math.PI); if(d>Math.PI) d-=2*Math.PI; if(d<-Math.PI) d+=2*Math.PI; P.yaw=y0+d; P.wy=d/dt; P.ac=(P.v-v0)/dt; P.vx=Math.sin(P.yaw)*P.v; P.vz=Math.cos(P.yaw)*P.v; P.run=P.v>.7; };
  return {RT,P,route};
}

export async function makeWorld(R, kind, LITE, span, VER, ld) {
  const A=ASSET||(ASSET=await assets(ld,VER));
  const K=KIND[kind], g=new T.Group(), sun=v3(K.sun).normalize(), hover=.54, gy=hover-K.alt;     // gy = 기체 바로 아래 땅 높이
  const U={ uSun:{value:sun}, uSunC:{value:v3(K.sunC)}, uZen:{value:v3(K.zen)}, uHor:{value:v3(K.hor)}, uAmb:{value:v3(K.amb)}, uD:{value:0}, uX:{value:0}, uMv:{value:new T.Vector2()}, uT:{value:0}, uFog:{value:K.fog}, uSlope:{value:K.slope}, uAlt:{value:gy}, uWash:{value:0}, uMove:{value:0}, uR:{value:span*.5}, uTop:{value:hover+.62}, uYaw:{value:0}, uFar:{value:LITE?new T.Vector2(17,29):new T.Vector2(38,58)} };   // uFar 밖은 굴곡을 없앰 (성긴 땅에 굴곡이 흐르면 물결처럼 출렁임)
  // ---------- 하늘 + 먼 산
  const sky=new T.Mesh(new T.SphereGeometry(500,48,32), new T.ShaderMaterial({ side:T.BackSide, depthWrite:false, uniforms:{...U,uCl:{value:v3(K.cloud)},uRi:{value:v3(K.ridge)},uM:{value:kind==='mount'?1:0}},
    vertexShader:'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}',
    fragmentShader:COMMON+`varying vec3 d;uniform vec3 uCl,uRi;uniform float uM;
void main(){vec3 n=normalize(d);float e=n.y,s=max(dot(n,uSun),0.);vec3 h=haze(normalize(vec3(n.x,.001,n.z)));
 vec3 c=mix(h,uZen,pow(clamp(e*1.15,0.,1.),.52));c+=uSunC*(pow(s,900.)*9.+pow(s,60.)*.22+pow(s,8.)*.09);
 if(e>.015){vec2 q=n.xz/(e+.16)*1.25+vec2(uT*.006,0.);float f=fb(q),f2=fb(q*1.9+4.+f);float k=smoothstep(.47,.80,f*.72+f2*.36);vec3 cc=uCl*(.62+.55*smoothstep(.25,.75,f2))+uSunC*pow(s,6.)*.12;c=mix(c,cc,k*smoothstep(.015,.17,e)*.80);}
 vec2 a=normalize(n.xz);
 for(int i=0;i<4;i++){float fi=float(i);float hh=(.150-.030*fi)*(uM>.5?.60:.46)*(.42+1.05*fb(a*(1.7+fi*1.25)+fi*7.7))+(ns(a*(26.+fi*16.))-.5)*.006;
  float m=smoothstep(hh+.0016,hh-.0016,e);vec3 rc=mix(uRi*(.8+.5*ns(a*60.+e*90.)),h,.80-.17*fi);rc=mix(rc,h*1.02,smoothstep(hh*.95,-.01,e)*(.52-.08*fi));c=mix(c,rc,m);}
 gl_FragColor=vec4(c,1.);${OUT}}` })); sky.frustumCulled=false; sky.renderOrder=-5; g.add(sky);

  // ---------- 땅
  let GF; { const rings=kind==='mount'?(LITE?46:72):26, seg=kind==='mount'?(LITE?72:128):72, P=[0,0,0], I=[];
    for(let r=1;r<=rings;r++){ const q=360*Math.pow(r/rings,2.6)+r*.12; for(let s=0;s<seg;s++){ const a=s/seg*Math.PI*2; P.push(Math.sin(a)*q,0,Math.cos(a)*q); } }
    for(let s=0;s<seg;s++) I.push(0,1+s,1+(s+1)%seg); for(let r=0;r<rings-1;r++) for(let s=0;s<seg;s++){ const a=1+r*seg+s,b=1+r*seg+(s+1)%seg; I.push(a,a+seg,b, b,a+seg,b+seg); }
    const G=new T.BufferGeometry(); G.setAttribute('position',new T.Float32BufferAttribute(P,3)); G.setIndex(I);
    const col=kind==='field'?`
 vec2 q=vec2(w.x+uX,w.z+uD);vec2 cell=vec2(floor((w.x+uX+12.)/24.),floor(q.y/60.));vec2 f=vec2(mod(w.x+uX+12.,24.),mod(q.y,60.));float lv=min(min(f.x,24.-f.x),min(f.y,60.-f.y));
 float r=length(w.xz),near=1.-smoothstep(${LITE?'6.,11.':'9.,15.5'},r);float id=hs(cell+3.);
 vec3 rice=mix(vec3(.105,.185,.030),vec3(.215,.225,.045),id*id)*(.78+.45*ns(q*.35)+.22*(ns(q*2.6)-.5));float aa=clamp(1.5-fwidth(q.x)*3.2,0.,1.);
 rice*=1.-aa*.42*smoothstep(.18,.5,abs(fract(q.x/.42)-.5));vec3 mud=mix(vec3(.030,.026,.018),vec3(.055,.046,.030),ns(q*3.));mud=mix(mud,rice*.35,.35);
 vec3 bank=mix(vec3(.115,.120,.040),vec3(.20,.155,.085),smoothstep(.45,.62,ns(q*1.1)))*(.75+.5*ns(q*7.));
 vec3 alb=mix(rice,mud,near);float bk=1.-smoothstep(.42,.75,lv+(ns(q*2.2)-.5)*.3);alb=mix(alb,bank,bk);n=normalize(vec3((ns(q*2.)-.5)*.5,1.,(ns(q*2.+5.)-.5)*.5));`
    :`
 vec2 q=vec2(w.x,w.z+uD);float e=.35;float h0=hill(w.xz);n=normalize(vec3(h0-hill(w.xz+vec2(e,0.)),e,h0-hill(w.xz+vec2(0.,e))));n=normalize(n+vec3(ns(q*2.7)-.5,0.,ns(q*2.7+8.)-.5)*.55);
 float m=fb(q*.22),m2=fb(q*1.3);vec3 alb=mix(vec3(.020,.034,.010),vec3(.050,.072,.020),m2)*(.6+.8*ns(q*6.));float far=smoothstep(uFar.x*.8,uFar.y*.95,length(w.xz));
 if(far>0.){vec2 g=q*.40,ic=floor(g);float d1=9.,id=0.;vec2 dv=vec2(0.);for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++){vec2 c=ic+vec2(a,b);vec2 o=c+.5+.72*(vec2(hs(c),hs(c+31.7))-.5)-g;float d=dot(o,o);if(d<d1){d1=d;dv=o;id=hs(c+7.3);}}   // 나무 머리 하나하나
  float fw=max(length(dFdx(g)),length(dFdy(g))),k=1.-smoothstep(.12,.55,fw),rg=ns(q*.045)*.6+ns(q*.013+5.)*.4;vec3 tc=mix(vec3(.012,.028,.012),vec3(.040,.066,.022),mix(.40,id,k)*.6+smoothstep(.35,.65,rg)*.5-.1);
  float dm=clamp(1.-d1*1.7,0.,1.);tc*=mix(.62,.22+.95*dm,k);alb=mix(alb,tc,far);n=normalize(mix(n,normalize(vec3(-dv.x*1.7*k,1.,-dv.y*1.7*k)),far));}`;
    GF=x=>COMMON+HILL+SHADE+`varying vec3 w;void main(){vec3 n;${col}
 float sh=${x}shade(w);vec3 c=alb*(uSunC*max(dot(n,uSun),0.)*sh+uAmb*(.65+.35*n.y));c=fogged(c,w);gl_FragColor=vec4(c,${kind==='mount'?'1.-smoothstep(uFar.y*.80,uFar.y*1.75,length(w-cameraPosition))':'1.'});${OUT}}`;
    const m=new T.Mesh(G,new T.ShaderMaterial({ uniforms:U, vertexShader:COMMON+HILL+`varying vec3 w;void main(){vec3 p=position;${kind==='field'?`float r=length(p.xz);p.y=.52*smoothstep(${LITE?'6.5,11.':'9.5,15.5'},r);`:'p.y=hill(p.xz);{float r=length(p.xz);p.y+=smoothstep(uFar.x*.9,uFar.y,r)*3.1;}'}p.y+=uAlt;w=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      transparent:kind==='mount', fragmentShader:GF('') })); m.renderOrder=-8; m.frustumCulled=false; g.add(m); }

  // ---------- 심기: 정해진 수를 되돌려 쓰는 심기 (o = x, z, 무작위 둘)
  let sd=11; const Rn=()=>(sd=(sd*16807)%2147483647)/2147483647;
  const list=[]; const plant=(geo,o,mat,opt)=>{ const n=o.length/4; for(let i=n-1;i>0;i--){ const j=Rn()*(i+1)|0; for(let q=0;q<4;q++){ const t=o[i*4+q]; o[i*4+q]=o[j*4+q]; o[j*4+q]=t; } }   // 섞어 두면 느릴 때 수를 줄여도 고르게 줄어듦
    const G=new T.InstancedBufferGeometry(); for(const k in geo.attributes) G.setAttribute(k,geo.attributes[k]); G.setIndex(geo.index); const a=new T.InstancedBufferAttribute(new Float32Array(n*4),4); a.setUsage(T.DynamicDrawUsage); G.setAttribute('o',a); G.instanceCount=n;
    const m=new T.Mesh(G,mat); m.frustumCulled=false; m.renderOrder=-20+(g.userData.k=(g.userData.k||0)+.01); g.add(m); const q=mat.uniforms; a.array.set(o); list.push({G,m,a,o:new Float32Array(o),n,L:0,Lx:0,r:4,...opt}); return G; };
  const HIDE='vec4(2.,2.,2.,1.)', PV='projectionMatrix*viewMatrix*vec4(p,1.)';

  if(kind==='field') {                     // 벼: 바람에 물결치고 프로펠러 바람에 눕는다
    const Rm=LITE?11:15.5, sx=LITE?.46:.42, sz=LITE?.38:.31, o=[], Lx=Math.round(2*Rm/sx)*sx; for(let x=sx*.5;x<Lx;x+=sx) for(let z=0;z<2*Rm;z+=sz) o.push(x+(Rn()-.5)*.07,z+(Rn()-.5)*.10,Rn(),Rn());
    const rm=new T.ShaderMaterial({ side:2, uniforms:{...U,uRm:{value:Rm},uLx:{value:Lx}}, vertexShader:COMMON+`attribute vec4 o;attribute vec3 color;uniform float uRm,uLx;uniform vec2 uMv;varying vec3 w,nn,cl;varying float tv;
void main(){float L=2.*uRm;float z=mod(o.y-uD,L)-uRm;vec2 c=vec2(mod(o.x-uX,uLx)-uLx*.5,z);float s=z+uD,wx=c.x+uX;float r=length(c);float k=(.84+.34*o.z)*(1.-smoothstep(uRm*.80,uRm,r));float fy=mod(s,60.),fx=mod(wx+12.,24.);k*=smoothstep(.55,.95,min(min(fy,60.-fy),min(fx,24.-fx)));
 float a=o.w*6.283;mat2 M=mat2(cos(a),-sin(a),sin(a),cos(a));vec3 p=position*k;p.xz=M*p.xz;float t=clamp(position.y/.80,0.,1.);
 float gu=ns(vec2(wx*.16-uT*.55,s*.16))-.35;vec2 wd=vec2(.8,-.35)*(gu*.24+.03*sin(uT*3.1+o.z*6.+wx))*t*t;
 vec2 dc=c+uMv*.9;float dr=length(dc);float ws=uWash*exp(-dr*dr*.070)*smoothstep(.0,.9,dr+.35);vec2 dir=dc/max(dr,.05);
 float fl=.86+.26*sin(uT*17.-dr*5.+o.z*5.)+.13*sin(uT*31.+o.w*9.);vec2 bd=dir*ws*fl*.74*t*(.35+.65*t)+wd;
 p.xz+=bd;p.y-=dot(bd,bd)*.92;p.y=max(p.y,.02);p.xz+=c;p.y+=uAlt;w=p;tv=t;cl=color*(.86+.28*o.z);nn=normalize(vec3((M*normal.xz)*.7+bd*.9,1.).xzy);gl_Position=k<.03?${HIDE}:${PV};}`,
      fragmentShader:COMMON+SHADE+`varying vec3 w,nn,cl;varying float tv;void main(){vec3 v=normalize(w-cameraPosition),n=normalize(nn);float sh=shade(w),bk=pow(max(dot(v,uSun),0.),3.);
 vec3 c=cl*(uSunC*(max(dot(n,uSun),0.)*.85+.10+bk*1.1*tv)*sh+uAmb*(.30+.80*tv))*(.35+.65*smoothstep(0.,.75,tv));c+=uSunC*.030*pow(max(dot(reflect(v,n),uSun),0.),12.)*tv*sh;c=fogged(c,w);gl_FragColor=vec4(c,1.);${OUT}}` }); const zL=2*Rm;
    if(LITE) plant(A['벼_가벼움'],o,rm,{L:zL,Lx,r:.7,far:Rm,cut:1}); else { const o2=o.slice(); plant(A['벼'],o,rm,{L:zL,Lx,r:.7,far:6.2,cut:1}); plant(A['벼_가벼움'],o2,rm,{L:zL,Lx,r:.7,near:6.2,far:Rm,cut:1}); } }

  // 나무·덤불 셰이더: lod 0 = 가까운 나무, 1 = 먼 나무
  const woods=(names,o,L,R0,R1,H,wide,gr)=>{   // R0·R1 언저리에서는 점묘로 스르르 바뀜 (가까운 나무와 먼 나무는 같은 자리·같은 크기), gr = 맨 가장자리에서 자라나는 길이
    for(const [i,nm] of names.entries()) plant(A[nm],o[i],new T.ShaderMaterial({ side:2, uniforms:{...U,tx:{value:A.tx},uL:{value:L},uGr:{value:gr},uH:{value:new T.Vector3(H[i][0],H[i][1],wide[i])},uRg:{value:new T.Vector2(R0,R1)}}, vertexShader:COMMON+HILL+SHADE+`attribute vec4 o;attribute vec3 color;uniform float uL,uGr;uniform vec3 uH;uniform vec2 uRg;varying vec3 w,nn,cl;varying vec2 u;varying float hh,sd,vs,fd;
void main(){float z=mod(o.y-uD,uL)-uL*.5;vec2 c=vec2(o.x-uX,z);float rr=max(abs(c.x),abs(z)),r=length(c);float on=step(uRg.x-.5,rr)*step(rr,uRg.y+.5);fd=smoothstep(uRg.y-.5,uRg.y+.5,rr);if(uRg.x>0.)fd=max(fd,2.-smoothstep(uRg.x-.5,uRg.x+.5,rr)*2.);float H=(uH.x+uH.y*o.z)*on*smoothstep(0.,uGr,uL*.5-abs(z)+.01);
 ${kind==='mount'?'{vec2 cq=cameraPosition.xz;float l2=dot(cq,cq),tt=clamp(dot(c,cq)/l2,0.,1.35);float ds=length(c-cq*tt),ln=mix(-.9,cameraPosition.y-1.1,tt)-hill(c)-uAlt;H=mix(clamp(ln/1.06,.75,H+.76),H,smoothstep(2.6,9.,ds));H=min(H,uH.x+uH.y*o.z)*on;}':''}
 vec3 cv=cameraPosition-vec3(c.x,0.,c.y);H*=smoothstep(1.2,6.5,length(cv.xz)+max(0.,cv.y-1.5)*.0);
 float a=o.w*6.283;mat2 M=mat2(cos(a),-sin(a),sin(a),cos(a));vec3 p=position*vec3(uH.z,1.,uH.z)*H;p.xz=M*p.xz;sd=dot(p/max(H,.01)-vec3(0.,.50,0.),uSun);float t=clamp(position.y,0.,1.);
 vec2 dc=c+p.xz+vec2(0.,uMove*.8);float dr=length(dc);float ws=uWash*exp(-dr*dr*.055)*t;float leaf=step(0.,uv.x);
 p.xz+=(dc/max(dr,.1))*ws*(.30+.22*leaf*uv.y)*(.8+.4*sin(uT*15.-dr*4.+o.z*7.))+vec2(.6,-.3)*.028*H*t*t*(sin(uT*1.4+o.w*9.+c.x*.2)+.4*sin(uT*3.3+o.z*20.));
 p.y+=leaf*(ws*.07*sin(uT*23.+dot(position,vec3(31.,17.,23.)))+.006*sin(uT*4.+dot(position,vec3(41.,9.,33.))));
 p.xz+=c;p.y+=${kind==='field'?'0.':'hill(c)'}+uAlt;w=p;vs=shade(w);u=uv;hh=t;float g=ns(vec2(c.x,z+uD)*.12);cl=color*mix(vec3(.55,.66,.74),vec3(1.22,1.02,.78),clamp(o.z*.65+g*.5-.05,0.,1.))*(.62+.55*o.w);nn=normalize(vec3(M*normal.xz,normal.y).xzy);gl_Position=H<.05?${HIDE}:${PV};}`,
      fragmentShader:COMMON+`uniform vec2 uFar;uniform sampler2D tx;varying vec3 w,nn,cl;varying vec2 u;varying float hh,sd,vs,fd;void main(){{float dt=fract(52.9829*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.00584))));if(fd<=1.?dt<fd:dt>=2.-fd)discard;}vec3 alb=cl;float lf=0.;if(u.x>-.5){vec4 t=texture2D(tx,u);vec2 fw=fwidth(u)*vec2(1024.,512.);float ld=log2(max(max(fw.x,fw.y),1.));if(t.a*(1.+ld*.20)<.42)discard;vec3 q=t.rgb*1.05;alb*=mix(vec3(dot(q,vec3(.3,.55,.15))),q,.80);lf=1.;}
 vec3 v=normalize(w-cameraPosition),n=normalize(nn);float dk=smoothstep(-.16,.26,sd),sh=vs*mix(.10,1.12,dk),bk=pow(max(dot(v,uSun),0.),4.)*lf;float ao=.05+.95*smoothstep(.25,.95,hh);
 vec3 c=alb*(uSunC*(max(dot(n,uSun),0.)*.95+.07+bk*.5)*sh*ao+uAmb*(.55+.55*max(n.y,0.))*ao*(.62+.38*dk));${kind==='mount'?'float fr=length(w-cameraPosition);c=mix(c,haze(normalize(vec3(w.x-cameraPosition.x,.001,w.z-cameraPosition.z)))*.80,.94*smoothstep(uFar.y*.80,uFar.y*1.9,fr));':''}c=fogged(c,w);gl_FragColor=vec4(c,1.);${OUT}}` }),{L,r:6,near:R0>0?R0-1.7:0,far:(R1+1.7)*1.4143,sq:1,cut:kind==='mount'?1:0}); };
  if(kind==='mount') {                     // 빽빽한 숲: 촘촘한 바둑판 자리를 흔들어 심어 빈틈이 없게
    const fill=(rx,L,st)=>{ const o=[[],[],[]], nz=Math.round(L/st); for(let x=-rx;x<=rx;x+=st) for(let j=0;j<nz;j++){ const q=Rn(), k=q<.20?0:q<.42?1:2; o[k].push(x+(Rn()-.5)*st*.75,(j+.5+(Rn()-.5)*.75)*L/nz,Rn(),Rn()); } return o; };
    const N=['나무1','나무2','나무3'], F=['먼나무1','먼나무2','먼나무3'], Hh=[[3.9,1.3],[3.5,1.0],[3.2,1.0]], Wd=[1.45,1.55,1.45];
    const rn=LITE?7:16, FX=LITE?31:61, FL=LITE?64:124, st=LITE?2.45:1.62, all=fill(FX,FL,st);      // 한 번만 심어 가까이·멀리 같은 나무를 씀
    woods(N,all.map(a=>a.slice()),FL,-1,rn,Hh,LITE?[2.0,2.1,2.0]:[1.55,1.65,1.55],.01); woods(F,all,FL,rn,FX,Hh,LITE?[2.3,2.45,2.3]:[1.70,1.85,1.70],LITE?9:14);
    const b=[]; for(let i=0;i<(LITE?50:620);i++) b.push((Rn()*2-1)*rn,Rn()*(rn*2+8),Rn(),Rn()); woods(['덤불'],[b],rn*2+8,-1,rn,[[1.5,.9]],[1.35],.01);
  } else { const o=[[],[],[]]; for(let i=0;i<(LITE?36:110);i++) o[i%3].push((Rn()<.5?-1:1)*(62+Rn()*34),Rn()*200,Rn(),Rn()); woods(['먼나무1','먼나무2','먼나무3'],o,200,-1,99,[[6,3],[6,3],[5.5,3]],[1.3,1.4,1.5],5); }

  // ---------- 비닐하우스·농가·전봇대·볏짚 / 바위
  const props=(nm,list,L,y)=>{ const o=[]; for(const [x,z,r,s] of list) o.push(x,z,r,s||1); plant(A[nm],o,new T.ShaderMaterial({ side:2, uniforms:{...U,uL:{value:L}}, vertexShader:COMMON+HILL+`attribute vec4 o;attribute vec3 color;uniform float uL;varying vec3 w,nn,cl;void main(){float z=mod(o.y-uD,uL)-uL*.5;vec2 c=vec2(o.x-uX,z);float a=o.z;mat2 M=mat2(cos(a),-sin(a),sin(a),cos(a));vec3 p=position*o.w;p.xz=M*p.xz;p.xz+=c;p.y+=${kind==='field'?'0.':'hill(c)'}+uAlt+${y.toFixed(2)};w=p;cl=color;nn=normalize(vec3(M*normal.xz,normal.y).xzy);gl_Position=${PV};}`,
      fragmentShader:COMMON+SHADE+`varying vec3 w,nn,cl;void main(){float cd=length(w.xz-cameraPosition.xz),dn=length(cameraPosition.xz)+1.6;if(cd<dn&&smoothstep(dn-1.8,dn,cd)<=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))))discard;vec3 v=normalize(w-cameraPosition),n=normalize(nn);if(dot(n,v)>0.)n=-n;float sh=shade(w);vec3 c=cl*(uSunC*max(dot(n,uSun),0.)*sh+uAmb*(.75+.35*n.y));c+=uSunC*.10*pow(max(dot(reflect(v,n),uSun),0.),26.)*sh;c=fogged(c,w);gl_FragColor=vec4(c,1.);${OUT}}` }),{L,r:13});
    if(kind==='field') plant(A[nm],o,new T.ShaderMaterial({ side:2, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-4, uniforms:{...U,uL:{value:L}}, vertexShader:COMMON+`attribute vec4 o;uniform float uL;varying vec3 w;void main(){float z=mod(o.y-uD,uL)-uL*.5,a=o.z;vec2 c=vec2(o.x-uX,z);mat2 M=mat2(cos(a),-sin(a),sin(a),cos(a));vec3 p=position*o.w;p.xz=M*p.xz+c;float y=max(p.y+${y.toFixed(2)}-.52,0.);p.xz-=uSun.xz/uSun.y*y;p.y=.52*smoothstep(${LITE?'6.5,11.':'9.5,15.5'},length(p.xz))+uAlt+.03;w=p;gl_Position=${PV};}`, fragmentShader:GF('.06*') }),{L,r:30}); };
  if(kind==='field') {
    props('비닐하우스',[[-41,30,0],[-48.5,30,0],[-56,30,0],[-41,58,0],[-48.5,58,0],[44,150,0],[51.5,150,0],[-44,170,0],[-51.5,170,0]],240,.35);
    props('농가',[[46,40,1.5],[57,56,1.2,.9],[-50,112,-1.6],[52,206,1.75]],240,.35); props('전봇대',[0,1,2,3,4,5].map(i=>[13.1,20+i*40,0]),240,.1); props('볏짚뭉치',[[38.5,60,.4],[38.2,61.8,.5],[38.8,63.5,.2],[-37,96,.3],[-37.4,98,.5],[-36.8,99.8,.4],[-37.1,97,.2]],240,.45);
    const P=[]; for(const x of [-.9,0,.9]) for(let i=-3;i<3;i++) for(let j=0;j<10;j++) for(const t of [j/10,(j+1)/10]) P.push(13.1+x,8.3-4.2*t*(1-t)*.9,(i+t)*40);   // 전깃줄
    const G=new T.BufferGeometry(); G.setAttribute('position',new T.Float32BufferAttribute(P,3)); const m=new T.LineSegments(G,new T.ShaderMaterial({ uniforms:U, vertexShader:COMMON+'varying vec3 w;void main(){vec3 p=position;p.x-=uX;p.z-=mod(uD-20.,40.)-0.;p.y+=uAlt;w=p;gl_Position='+PV+';}', fragmentShader:COMMON+'varying vec3 w;void main(){gl_FragColor=vec4(fogged(vec3(.02),w),1.);'+OUT+'}' })); m.frustumCulled=false; g.add(m);
  } else { const o=[]; for(let i=0;i<14;i++) o.push([(Rn()*2-1)*30,Rn()*110,Rn()*6,.7+Rn()*1.1]); props('바위1',o.slice(0,7),110,.2); props('바위2',o.slice(7),110,.2); }

  // ---------- 기체를 비추는 해 (기체끼리 지는 그림자만 계산)
  const L=new T.DirectionalLight(new T.Color(...K.sunC),1.15); L.position.copy(sun).multiplyScalar(8).add(new T.Vector3(0,.9,0)); L.target.position.set(0,.9,0); L.castShadow=true; const sc=L.shadow.camera, e=span*.92; sc.left=sc.bottom=-e; sc.right=sc.top=e; sc.near=3; sc.far=13; L.shadow.mapSize.setScalar(LITE?1024:2048); L.shadow.autoUpdate=false; L.shadow.needsUpdate=true; L.shadow.bias=-.0005; L.shadow.normalBias=.006;
  g.add(L,L.target,new T.HemisphereLight(new T.Color(...K.zen).multiplyScalar(2.2),new T.Color(...(kind==='field'?[.16,.20,.06]:[.10,.12,.08])),1.6));
  // 기체에 비치는 하늘
  const es=new T.Scene(), s2=sky.clone(); es.add(s2); const pg=new T.PMREMGenerator(R), tm=R.toneMapping; R.toneMapping=T.NoToneMapping; const env=pg.fromScene(es,0,.1,600); R.toneMapping=tm; pg.dispose();

  const {RT,P,route}=farmRoute(K);
  if(kind==='field'){ U.uX.value=P.x; U.uD.value=30+P.z; }
  let v=0, keep=1;
  return { g, K, env:env.texture, light:L, gy, slope:K.slope, U, RT:kind==='field'?RT:null, P,
    get v(){ return v; },
    step(dt,t,go,spin){ if(kind==='field'){ route(dt,go); U.uX.value=P.x; U.uD.value=30+P.z; v=P.v; U.uYaw.value=P.yaw; U.uMv.value.set(P.vx/K.speed,P.vz/K.speed); } else { v+=((go?K.speed:0)-v)*(1-Math.exp(-(go?.75:1.1)*dt)); U.uD.value+=v*dt; }
      U.uT.value=t; U.uWash.value=spin; U.uMove.value=v/K.speed; return v/K.speed; },
    // 화면 밖·먼 것은 빼고 그림. 벼는 가까운 것만 자세하게
    cull(cam){ const C=cam.position, a=new T.Vector3(), fw=new T.Vector3(0,0,-1).transformDirection(cam.matrixWorld); let fx=fw.x, fz=fw.z, fl=Math.hypot(fx,fz); fx/=fl||1; fz/=fl||1; let lo=9, hi=-9, ok=fl>.75;
      for(const x of [-1,1]) for(const y of [-1,1]){ a.set(x,y,.5).unproject(cam).sub(C).normalize(); const f=a.x*fx+a.z*fz, r=a.x*fz*-1+a.z*fx; if(f<.12) ok=false; else { lo=Math.min(lo,r/f); hi=Math.max(hi,r/f); } }
      const D=U.uD.value, X=U.uX.value, md=(v,m)=>v-m*Math.floor(v/m), ql=Math.hypot(1,lo), qh=Math.hypot(1,hi);
      for(const e of list){ const o=e.o, A=e.a.array, n=e.cut?Math.round(e.n*keep):e.n, L=e.L, Lx=e.Lx, r=e.r, n2=e.near||0, f2=e.far||1e9; let c=0;
        for(let i=0;i<n*4;i+=4){ const x=Lx?md(o[i]-X,Lx)-Lx*.5:o[i]-X, z=md(o[i+1]-D,L)-L*.5; const dd=x*x+z*z; if(e.sq){ const m=Math.max(Math.abs(x),Math.abs(z)); if(m<n2||m>f2/1.4143) continue; } else if(dd<n2*n2||dd>=f2*f2) continue;
          if(ok){ const px=x-C.x, pz=z-C.z, f=px*fx+pz*fz, s=-px*fz+pz*fx; if(f<-r||s<f*lo-r*ql||s>f*hi+r*qh) continue; }
          A[c++]=o[i]; A[c++]=o[i+1]; A[c++]=o[i+2]; A[c++]=o[i+3]; }
        e.G.instanceCount=c/4; e.m.visible=c>0; e.a.clearUpdateRanges(); if(c){ e.a.addUpdateRange(0,c); e.a.needsUpdate=true; } } },
    thin(){ keep=Math.max(.45,keep*.8); } };
}
