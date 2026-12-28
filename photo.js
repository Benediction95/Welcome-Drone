/* 실사 배경
   농지(field): 360도 사진(하늘·산·먼 밭) + 같은 사진에서 떼어 낸 풀밭(가까운 땅, 드론을 따라 흐름)
   산(mount): 같은 360도 사진의 산과 하늘(좌우 뒤집음) + 사진에서 오려 낸 진짜 전나무를 빼곡하게 심은 비탈
   사진: 폴리헤이븐 alps_field, immenstadter_horn (자유 이용, 출처 표시 의무 없음) */
import * as T from 'three';

// fov = 이 배경에서 쓰는 렌즈 각도(기체·땅·사진이 모두 같은 렌즈라 돌려도 서로 어긋나지 않음, 클수록 배경이 작고 덜 흔들림), rot = 자동 회전 빠르기, back = 제 속도로 날 때 물줄기가 바닥에서 뒤로 처지는 거리(m), top0 = 위에서 내려다볼 수 있는 한계 각도(나무가 납작한 사진이라 바로 위에서 보면 바닥이 드러남), smoke = 분무 [내려가는 거리, 깔리는 높이, 머무는 시간, 퍼지는 정도]. 산은 비산으로 보이지 않게 -1(퍼지지 않고 나무 속으로 스며듦)을 지킬 것
const KIND = {   // u0 = 사진에서 정면(-z)에 놓을 가로 위치(0~1), sun = 사진 속 해의 [가로 위치, 높이 각도]
  field: { img:'p_field', top:42, bot:-24, grass:'p_grass', tile:4.4, fov:50, rot:.4, u0:.55, sun:[.60,43], sunC:[4.9,4.6,4.1], hemi:[[.55,.72,1.0],[.30,.33,.16],1.1],
    alt:2.15, speed:3.0, back:1.35, slope:0, pitch:.085, az:.78, pol:1.475, zoom:1.30, env:1.25, lt:[.98,1.0,.98] },
  mount: { img:'p_field', top:42, bot:-24, tree:'p_tree', fov:50, rot:.4, flip:-1, u0:.30, sun:[.60,43], sunC:[4.6,4.4,4.0], hemi:[[.55,.72,1.0],[.12,.17,.09],1.0],
    alt:9.2, speed:1.8, back:1.9, top0:1.02, slope:.24, pitch:.05, az:.42, pol:1.45, zoom:1.36, env:1.15, lt:[.92,.95,.95], smoke:[5.0,3.6,1.55,-1] },
  // 산불 감시(산업용): 산과 같은 숲에서 제자리 비행하며 연기 기둥을 지켜봄. fire = 불이 난 자리 [좌우, 앞, 폭의 절반]
  fire: { img:'p_field', top:42, bot:-24, tree:'p_tree', fov:50, rot:.4, flip:-1, u0:.30, sun:[.60,43], sunC:[4.6,4.4,4.0], hemi:[[.55,.72,1.0],[.12,.17,.09],1.0],
    alt:12.5, speed:0, top0:1.06, slope:.24, pitch:0, az:innerWidth<700?2.68:2.74, pol:1.45, zoom:1.36, env:1.15, lt:[.92,.95,.95], fire:[-7,43,5.5] }
};
// 화면에 마지막으로 걸리는 색 보정을 거꾸로 풀어, 사진이 원래 색 그대로 보이게 함
const INV = `
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
vec3 unt(vec3 c){c=min(c,vec3(.93));mat3 O=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602),I=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777);
 vec3 y=clamp(inverse(O)*c,0.,.985);vec3 A=y*.983729-1.,B=y*.4329510-.0245786,C=y*.238081+.000090537;vec3 v=(-B-sqrt(max(B*B-4.*A*C,0.)))/(2.*A);return min(inverse(I)*v*.6,vec3(2.2));}
`;
const PANO = `uniform sampler2D tP;uniform vec2 uB;uniform float uU,uFl;
vec2 puv(vec3 d){float e=degrees(asin(clamp(d.y,-1.,1.)));return vec2(uFl*atan(d.x,-d.z)/6.2831853+uU,clamp((e-uB.y)/(uB.x-uB.y),.002,.998));}
vec3 pano(vec3 d){vec2 u=puv(d);vec2 dx=dFdx(u),dy=dFdy(u);dx.x-=floor(dx.x+.5);dy.x-=floor(dy.x+.5);return lin(textureGrad(tP,u,dx,dy).rgb);}
vec3 panoL(vec3 d,float l){return lin(textureLod(tP,puv(d),l).rgb);}
`;
const SHADE = `uniform float uR,uTop,uYaw;uniform vec3 uSun;float blob(vec2 p,float r,float s){return 1.-smoothstep(r-s,r+s,length(p));}
float shade(vec3 w){float up=uTop-w.y;vec2 p=w.xz+uSun.xz/uSun.y*up;p=vec2(p.x*cos(uYaw)-p.y*sin(uYaw),p.x*sin(uYaw)+p.y*cos(uYaw));float s=.05+up*.022,a=blob(p,.34,.12+s);
 for(int i=0;i<4;i++){vec2 c=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.)*uR*.70;a=max(a,blob(p-c,uR*.62,.10+s)*.42);} vec2 q=abs(vec2(p.x+p.y,p.x-p.y))*.707;float arm=min(q.x,q.y);a=max(a,(1.-smoothstep(.03,.05+s,arm))*(1.-smoothstep(uR*.9,uR,length(p)))*.8);return a;}
`;
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

export async function makePhoto(R, kind, LITE, span, VER, mkRoute) {
  if(LITE&&KIND[kind].fire) KIND[kind].fire=[-5,32,4.5];                      // 휴대폰은 숲이 44m까지라 불난 자리를 숲 안쪽으로 당김
  const K=KIND[kind], g=new T.Group(), hover=.54, gy=hover-K.alt, tl=new T.TextureLoader(), n=K.img+(LITE?'_m':'');
  const ld=(f,rep)=>new Promise((ok,no)=>tl.load('model/'+f+'.webp'+VER,t=>{ t.generateMipmaps=true; t.minFilter=T.LinearMipmapLinearFilter; t.wrapS=T.RepeatWrapping; t.wrapT=rep?T.RepeatWrapping:T.ClampToEdgeWrapping; t.anisotropy=LITE?4:12; ok(t); },undefined,no));
  const [tP,tG,tE]=await Promise.all([ld(n),ld(K.grass||K.tree+(LITE?'_m':''),K.grass?1:0),ld(K.img+'_e')]);
  const F=K.flip||1, a=(K.sun[0]-K.u0)*2*Math.PI*F, e=K.sun[1]*Math.PI/180, sun=new T.Vector3(Math.sin(a)*Math.cos(e),Math.sin(e),-Math.cos(a)*Math.cos(e));
  const U={ tP:{value:tP}, tG:{value:tG}, uB:{value:new T.Vector2(K.top,K.bot)}, uU:{value:K.u0}, uFl:{value:F}, uSun:{value:sun}, uD:{value:0}, uX:{value:0}, uT:{value:0}, uWash:{value:0}, uR:{value:span*.5}, uTop:{value:hover+.62}, uYaw:{value:0}, uS:{value:1/(K.tile||1)}, uSl:{value:K.slope}, uG:{value:gy} };
  const sky=new T.Mesh(new T.SphereGeometry(500,48,32), new T.ShaderMaterial({ side:T.BackSide, depthWrite:false, uniforms:U, vertexShader:'varying vec3 d;void main(){d=position;gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;}',
    fragmentShader:'varying vec3 d;'+INV+PANO+'void main(){vec3 n=normalize(d);'+(K.tree?`float e=max(asin(n.y)+.175,.080);vec3 q=vec3(normalize(n.xz)*cos(e),sin(e)).xzy;vec3 c=pano(q);c=mix(c,vec3(.22,.31,.38),.55*smoothstep(.02,-.10,n.y)+.12*smoothstep(.30,0.,n.y));c=mix(c,vec3(.19,.27,.33)*(1.-.25*smoothstep(-.08,-.45,n.y)),smoothstep(.0,-.085,n.y));`:`vec3 c=pano(n);{float k=1.-smoothstep(.0,.085,n.y);if(k>0.)c=mix(c,panoL(n,${LITE?'4.':'5.'}*min(1.,k*1.3)),smoothstep(0.,.25,k));}`)+'gl_FragColor=vec4(unt(c),1.);'+OUT+'}' })); sky.frustumCulled=false; sky.renderOrder=-10; g.add(sky);
  if(K.tree) {                              // 오려 낸 나무: 늘 보는 사람 쪽을 향하는 판 한 장씩, 비탈을 따라 뒤로 흘러감
    const R0=LITE?44:66, st=LITE?2.15:1.70, L=2*R0, nx=Math.round(L/st), o=[]; let sd=7; const Rn=()=>(sd=(sd*16807)%2147483647)/2147483647;
    for(let i=0;i<nx;i++) for(let j=0;j<nx;j++) o.push((i+.5+(Rn()-.5)*.9)*st-R0,(j+.5+(Rn()-.5)*.9)*st,Rn(),Rn());
    const HL=`uniform float uSl,uG;float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
uniform float uD;float hill(vec2 p){float z=p.y;return uG+(z>0.?uSl*z-.0009*z*z:uSl*z/(1.-z*.09))-.0003*p.x*p.x+(ns(vec2(p.x,z+uD)*.055)-.5)*2.6*smoothstep(3.,16.,length(p));}`;
    const G=new T.InstancedBufferGeometry(); G.setAttribute('position',new T.Float32BufferAttribute([-.5,0,0,.5,0,0,-.5,1,0,.5,1,0],3)); G.setIndex([0,1,2,1,3,2]); G.setAttribute('o',new T.InstancedBufferAttribute(new Float32Array(o),4)); G.instanceCount=o.length/4;
    const tm=new T.Mesh(G,new T.ShaderMaterial({ side:2, alphaToCoverage:true, uniforms:U, vertexShader:HL+`attribute vec4 o;uniform float uT,uWash;varying vec2 u;varying vec3 w;varying float tn,hh,ck;varying vec3 lf;
void main(){float L=${L.toFixed(1)};float z=mod(o.y-uD,L)-L*.5;vec2 c=vec2(o.x,z);float r=length(c);
 float k=floor(o.z*3.999),fz=fract(o.z*3.999);float H=(5.4+2.1*o.w)*(1.-.25*step(2.5,k));float asp=k<.5?.55:k<1.5?.66:k<2.5?.53:.35;
 float y0=hill(c);H*=smoothstep(L*.5,L*.5-7.,abs(z));
 // 카메라와 기체 사이를 가리는 나무는 시선 아래로 낮춤
 vec2 cq=cameraPosition.xz;float l2=dot(cq,cq),tt=clamp(dot(c,cq)/l2,0.,1.4);float ds=length(c-cq*tt),ln=mix(-1.7,cameraPosition.y-1.9,min(tt,1.))-y0;H=mix(min(H,max(ln,.0)),H,smoothstep(2.2,7.,ds));
 vec2 f=normalize(cq-c);vec2 sx=vec2(f.y,-f.x);float t=position.y;
 float dr=length(c),ws=uWash*exp(-dr*dr*.030);float sw=.010*sin(uT*.7+c.x*.25+(c.y+uD)*.2)*t*t;lf=vec3(position.x*2.,ws,o.w*40.);   // 나무 전체는 거의 서 있고, 잎 움직임은 아래 조각 셰이더에서 가지마다 따로
 float fl=fz<.5?-1.:1.;vec3 p=vec3(c.x,y0,c.y);p.xz+=sx*(position.x*H*asp*1.22+sw*H*.35);p.y+=t*H;
 u=vec2((k+.5+position.x*fl*.985)*.25,1.-t);u.y=position.y;w=p;tn=o.w;hh=t;ck=fz;gl_Position=H<.4?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader:'varying vec2 u;varying vec3 w;varying float tn,hh,ck;varying vec3 lf;uniform sampler2D tG;uniform float uT;'+INV+SHADE+`void main(){vec2 b0=vec2(lf.x*3.+lf.z,hh*11.+lf.z*.7);float ed=smoothstep(.06,.75,abs(lf.x))*smoothstep(.05,.35,hh);
 vec2 lv=vec2(sin(b0.y*1.7+b0.x+uT*1.1)+.5*sin(b0.x*3.1-b0.y*2.3+uT*1.9),sin(b0.x*2.1+b0.y*1.3-uT*1.3)+.5*sin(b0.y*3.7+b0.x*1.9+uT*2.3))*(1.+.9*lf.y);
 vec4 t=texture2D(tG,u+lv*ed*vec2(.0009,.0021));vec2 fw=fwidth(u)*vec2(${LITE?'1024.,512.':'2048.,1024.'});float ld=max(0.,log2(max(fw.x,fw.y)));float a=clamp((t.a*(1.+ld*.22)-.45)/max(fwidth(t.a),.06)+.5,0.,1.);if(a<.08)discard;
 vec3 v=w-cameraPosition;float r=length(v);v/=r;float b=dot(normalize(v.xz),normalize(uSun.xz));       // 해를 등지고 보면 밝고, 해를 보고 보면 그늘진 쪽
 vec3 c=lin(t.rgb)*mix(1.75,.95,b*.5+.5)*(.72+.62*tn)*mix(vec3(1.08,1.02,.86),vec3(.86,1.0,1.02),ck);c*=mix(.16,1.,smoothstep(.12,.80,hh));
 c*=1.-shade(w)*.62;c=mix(c,vec3(.19,.27,.33),(1.-exp(-r*r*.00020))*.72);${K.fire?`{vec2 f=(w.xz-vec2(${K.fire[0].toFixed(1)},${K.fire[1].toFixed(1)}))/vec2(${(K.fire[2]+3).toFixed(1)},6.);c=mix(c,c*vec3(.55,.45,.40),exp(-dot(f,f)*1.3));c+=vec3(.75,.20,.03)*exp(-dot(f,f)*2.2)*(.95-.55*hh)*(.35+.65*tn)*(.85+.15*sin(uT*6.+w.x));}`:''}gl_FragColor=vec4(unt(c),a);`+OUT+'}' })); tm.frustumCulled=false; tm.renderOrder=-7; g.add(tm);
    const gm=new T.Mesh(new T.PlaneGeometry(L,L,24,24).rotateX(-Math.PI/2),new T.ShaderMaterial({ uniforms:U, vertexShader:HL+'varying vec3 w;void main(){vec3 p=position;p.y=hill(p.xz)+.5;w=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader:'varying vec3 w;'+INV+'void main(){float r=length(w-cameraPosition);vec3 c=mix(vec3(.006,.010,.005),vec3(.19,.27,.33),(1.-exp(-r*r*.00020))*.72);gl_FragColor=vec4(unt(c),1.);'+OUT+'}' })); gm.frustumCulled=false; gm.renderOrder=-8; g.add(gm);

  if(K.fire) {                              // 산불: 숲 사이에서 피어오르는 연기 기둥 + 나무 사이로 비치는 불빛. 기체는 제자리에서 지켜봄
    const tS=await ld('d_smoke',1), [fx,fz,fw]=K.fire, HF=`uniform float uSl,uG,uD;float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
float hill(vec2 p){float z=p.y;return uG+(z>0.?uSl*z-.0009*z*z:uSl*z/(1.-z*.09))-.0003*p.x*p.x+(ns(vec2(p.x,z+uD)*.055)-.5)*2.6*smoothstep(3.,16.,length(p));}`;
    const quad=(n,mat,ro)=>{ const G=new T.InstancedBufferGeometry(), r=new Float32Array(n*4); let s=31; for(let i=0;i<n*4;i++) r[i]=(s=(s*16807)%2147483647)/2147483647; for(let i=0;i<n;i++) r[i*4]=(i+.5)/n; G.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3)); G.setIndex([0,1,2,1,3,2]); G.setAttribute('o',new T.InstancedBufferAttribute(r,4)); G.instanceCount=n; const m=new T.Mesh(G,mat); m.frustumCulled=false; m.renderOrder=ro; g.add(m); };
    const UF={...U,tS:{value:tS},uF:{value:new T.Vector3(fx,fz,fw)}};
    // 불꽃: 나무 사이에서 일렁임
    quad(LITE?9:16,new T.ShaderMaterial({ transparent:true, depthWrite:false, blending:LITE?T.NormalBlending:T.AdditiveBlending, uniforms:UF, vertexShader:HF+`attribute vec4 o;uniform vec3 uF;uniform float uT;varying vec2 u;varying float s;
void main(){vec2 c=uF.xy+vec2((o.x-.5)*2.*uF.z,(o.y-.5)*5.);float h=(1.5+1.7*o.z)*(.85+.15*sin(uT*3.+o.w*30.));vec3 p=vec3(c.x,hill(c)+3.6+h*.70,c.y);vec4 e=viewMatrix*vec4(p,1.);e.xy+=position.xy*vec2(h*.78,h);u=position.xy;s=o.w*50.;gl_Position=projectionMatrix*e;}`,
      fragmentShader:`varying vec2 u;varying float s;uniform float uT;uniform sampler2D tS;void main(){float y=u.y*.5+.5;float n=texture2D(tS,vec2(u.x*.22+s,y*.30-uT*.42+s*.37)).r*.6+texture2D(tS,vec2(u.x*.45-s,y*.55-uT*.75)).r*.4;float w=(1.-y)*(.35+.65*smoothstep(0.,.25,y))*.95;float d=smoothstep(w,w*.25,abs(u.x+(n-.4)*.9*y))*smoothstep(1.,.35,y+(.5-n)*.9)*smoothstep(0.,.12,y);d*=smoothstep(.12,.55,n+(1.-y)*.35);vec3 c=mix(vec3(1.6,.22,.02),vec3(3.2,1.5,.32),smoothstep(.25,.95,d));${LITE?'gl_FragColor=vec4(c*.62,d*.9);':'gl_FragColor=vec4(c*d*.8,1.);'}`+OUT+'}' }),3);
    // 연기: 아래는 짙고 붉게 물들고, 위로 갈수록 옅고 넓게 퍼지며 바람에 기욺
    quad(LITE?120:210,new T.ShaderMaterial({ transparent:true, depthWrite:false, uniforms:UF, vertexShader:HF+`attribute vec4 o;uniform vec3 uF;uniform float uT;varying vec2 u,v;varying float a,q,sh;
void main(){q=fract(o.x+uT*.030);float k=pow(q,.80),x=(o.y-.5)*2.;vec2 c=uF.xy+vec2(x*uF.z*(1.-.25*q),(o.z-.5)*5.);float y0=hill(uF.xy);
 float r=mix(1.5,9.5,pow(q,.85))*(.75+.5*o.w);vec3 p=vec3(c.x,y0+4.2+k*34.,c.y);p.x+=k*k*17.+sin(uT*.22+q*7.+o.w*2.)*1.3*k+(o.z-.5)*9.*k;p.z+=k*3.+(o.w-.5)*8.*k;
 float an=(o.w-.5)*5.+uT*(o.z-.5)*.22;vec2 d=vec2(position.x*cos(an)-position.y*sin(an),position.x*sin(an)+position.y*cos(an));vec4 e=viewMatrix*vec4(p,1.);e.xy+=d*r;v=d;
 u=(position.xy*.5+.5+vec2(step(.5,o.z),step(.5,o.w)))*.5;a=smoothstep(0.,.05,q)*(1.-smoothstep(.45,1.,q))*mix(.70,.40,smoothstep(0.,.5,q));sh=o.y*.5+o.z*.5;gl_Position=projectionMatrix*e;}`,
      fragmentShader:'varying vec2 u,v;varying float a,q,sh;uniform sampler2D tS;uniform float uT;'+INV+`void main(){float t=texture2D(tS,u).r;float A=smoothstep(.04,.75,t)*a*smoothstep(1.,.55,length(v));if(A<.004)discard;float l=clamp(.5+.38*v.y+.16*v.x,0.,1.);vec3 c=mix(vec3(.13,.125,.12),vec3(.66,.67,.69),smoothstep(0.,.50,q))*(.55+.75*l)*(.85+.3*sh)*(.75+.45*t);c+=vec3(.70,.21,.04)*exp(-q*24.)*(.75+.25*sin(uT*7.+sh*20.))*(1.-l*.6);gl_FragColor=vec4(unt(c),A);`+OUT+'}' }),2);
  }
  } else {
  const gr=new T.Mesh(new T.CircleGeometry(420,64).rotateX(-Math.PI/2), new T.ShaderMaterial({ uniforms:U, transparent:true, depthWrite:false, vertexShader:'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
    fragmentShader:'varying vec3 w;uniform sampler2D tG;uniform float uD,uX,uT,uWash,uS;'+INV+PANO+SHADE+`
float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
vec3 gs(vec2 p,vec2 dx,vec2 dy){return lin(textureGrad(tG,p,dx,dy).rgb);}
void main(){vec3 v=w-cameraPosition;float r=length(v);vec3 d=v/r;vec2 q=vec2(w.x+uX,w.z+uD),p=q*uS,dx=dFdx(p),dy=dFdy(p);
 float dr=length(w.xz),ws=uWash*exp(-dr*dr*.10)*smoothstep(0.,.8,dr+.2);vec2 dir=w.xz/max(dr,.1);float wv=sin(uT*13.-dr*5.+ns(q*3.)*5.);p+=dir*ws*(.010+.006*wv);     // 프로펠러 바람에 풀이 바깥으로 쓸림
 // 같은 무늬가 되풀이돼 보이지 않게 두 방향으로 섞음
 float k=smoothstep(.35,.65,ns(q*.31)*.65+ns(q*1.1+7.)*.35);mat2 M=mat2(.7547,.6561,-.6561,.7547);vec3 t=mix(gs(p,dx,dy),gs(M*p*.93+.37,M*dx*.93,M*dy*.93),k);
 float big=.80+.40*(ns(q*.22+3.)*.6+ns(q*.75)*.4);
 // 땅은 지평선까지 풀밭 한 장: 가까운 땅과 먼 땅이 같은 속도로 움직여 경계선이 없음. 사진은 아주 먼 곳(지평선 바로 아래)에서만, 흐린 색으로 섞고, 지평선 위로 올라가며 서서히 또렷해짐 (또렷한 사진이 갑자기 시작되면 줄처럼 보임)
 vec3 far=panoL(d,${LITE?'4.':'5.'}),low=mix(panoL(normalize(vec3(d.x,-.10,d.z)),${LITE?'6.':'7.'}),panoL(vec3(0.,-.17,-1.)*.986,${LITE?'7.':'8.'}),.6);
 vec3 c=t/lin(textureLod(tG,vec2(.5),10.).rgb)*low*big*(1.+ws*(.10+.12*wv));
 c=mix(c,far,smoothstep(28.,130.,r));
 float s=shade(w);c*=1.-s*vec3(.74,.70,.62);
 gl_FragColor=vec4(unt(pow(c,vec3(1.))),1.-smoothstep(250.,400.,dr));`+OUT+'}' }));
  gr.position.y=gy; gr.renderOrder=-9; gr.frustumCulled=false; g.add(gr);
  }
  // 기체를 비추는 해와 하늘
  const L=new T.DirectionalLight(new T.Color(...K.sunC),1); L.position.copy(sun).multiplyScalar(8).add(new T.Vector3(0,.9,0)); L.target.position.set(0,.9,0); L.castShadow=true; const sc=L.shadow.camera, z=span*.92; sc.left=sc.bottom=-z; sc.right=sc.top=z; sc.near=3; sc.far=13; L.shadow.mapSize.setScalar(LITE?1024:2048); L.shadow.autoUpdate=false; L.shadow.needsUpdate=true; L.shadow.bias=-.0005; L.shadow.normalBias=.006;
  g.add(L,L.target,new T.HemisphereLight(new T.Color(...K.hemi[0]),new T.Color(...K.hemi[1]),K.hemi[2]));
  const es=new T.Scene(), em=new T.ShaderMaterial({ side:T.BackSide, uniforms:{tE:{value:tE},uU:{value:K.u0},uFl:{value:K.flip||1}}, vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec3 d;uniform sampler2D tE;uniform float uU,uFl;void main(){vec3 n=normalize(d);vec3 c=pow(textureLod(tE,vec2(uFl*atan(n.x,-n.z)/6.2831853+uU,asin(n.y)/3.14159265+.5),0.).rgb,vec3(2.2));float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*(1.+3.*smoothstep(.75,1.,l)),1.);}' });
  es.add(new T.Mesh(new T.SphereGeometry(50,48,32),em)); const pg=new T.PMREMGenerator(R), tm=R.toneMapping; R.toneMapping=T.NoToneMapping; const env=pg.fromScene(es,0,.1,100); R.toneMapping=tm; pg.dispose();
  const f=!K.tree, {RT,P,route}=mkRoute(K); if(f){ U.uX.value=P.x; U.uD.value=30+P.z; } let v=0;
  return { g, K, env:env.texture, light:L, gy, slope:K.slope, U, RT:f?RT:null, P, photo:true, get v(){ return v; },
    step(dt,t,go,spin){ if(f){ route(dt,go); U.uX.value=P.x; U.uD.value=30+P.z; v=P.v; U.uYaw.value=P.yaw; } else { v+=((go?K.speed:0)-v)*(1-Math.exp(-(go?.75:1.1)*dt)); U.uD.value+=v*dt; } U.uT.value=t; U.uWash.value=spin; return K.speed?v/K.speed:0; }, cull(){}, thin(){} };
}
