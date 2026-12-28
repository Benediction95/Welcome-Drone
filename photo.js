/* 실사 배경: 360도 사진(하늘·산·먼 밭) + 같은 사진에서 떼어 낸 풀밭(가까운 땅, 드론을 따라 흐름)
   사진: 폴리헤이븐 alps_field (자유 이용, 출처 표시 의무 없음) */
import * as T from 'three';

const KIND = {   // u0 = 사진에서 정면(-z)에 놓을 가로 위치(0~1), sun = 사진 속 해의 [가로 위치, 높이 각도]
  field: { img:'p_field', top:42, bot:-24, grass:'p_grass', tile:4.4, u0:.55, sun:[.60,43], sunC:[4.9,4.6,4.1], hemi:[[.55,.72,1.0],[.30,.33,.16],1.1],
    alt:2.15, speed:4.6, slope:0, pitch:.085, az:.78, pol:1.475, zoom:1.30, env:1.25, lt:[.98,1.0,.98] }
};
// 화면에 마지막으로 걸리는 색 보정을 거꾸로 풀어, 사진이 원래 색 그대로 보이게 함
const INV = `
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
vec3 unt(vec3 c){c=min(c,vec3(.93));mat3 O=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602),I=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777);
 vec3 y=clamp(inverse(O)*c,0.,.985);vec3 A=y*.983729-1.,B=y*.4329510-.0245786,C=y*.238081+.000090537;vec3 v=(-B-sqrt(max(B*B-4.*A*C,0.)))/(2.*A);return min(inverse(I)*v*.6,vec3(2.2));}
`;
const PANO = `uniform sampler2D tP;uniform vec2 uB;uniform float uU;
vec2 puv(vec3 d){float e=degrees(asin(clamp(d.y,-1.,1.)));return vec2(atan(d.x,-d.z)/6.2831853+uU,clamp((e-uB.y)/(uB.x-uB.y),.002,.998));}
vec3 pano(vec3 d){vec2 u=puv(d);vec2 dx=dFdx(u),dy=dFdy(u);dx.x-=floor(dx.x+.5);dy.x-=floor(dy.x+.5);return lin(textureGrad(tP,u,dx,dy).rgb);}
vec3 panoL(vec3 d,float l){return lin(textureLod(tP,puv(d),l).rgb);}
`;
const SHADE = `uniform float uR,uTop,uYaw;uniform vec3 uSun;float blob(vec2 p,float r,float s){return 1.-smoothstep(r-s,r+s,length(p));}
float shade(vec3 w){float up=uTop-w.y;vec2 p=w.xz+uSun.xz/uSun.y*up;p=vec2(p.x*cos(uYaw)-p.y*sin(uYaw),p.x*sin(uYaw)+p.y*cos(uYaw));float s=.05+up*.022,a=blob(p,.34,.12+s);
 for(int i=0;i<4;i++){vec2 c=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.)*uR*.70;a=max(a,blob(p-c,uR*.62,.10+s)*.42);} vec2 q=abs(vec2(p.x+p.y,p.x-p.y))*.707;float arm=min(q.x,q.y);a=max(a,(1.-smoothstep(.03,.05+s,arm))*(1.-smoothstep(uR*.9,uR,length(p)))*.8);return a;}
`;
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

export async function makePhoto(R, kind, LITE, span, VER, mkRoute) {
  const K=KIND[kind], g=new T.Group(), hover=.54, gy=hover-K.alt, tl=new T.TextureLoader(), n=K.img+(LITE?'_m':'');
  const ld=(f,rep)=>new Promise((ok,no)=>tl.load('model/'+f+'.webp'+VER,t=>{ t.generateMipmaps=true; t.minFilter=T.LinearMipmapLinearFilter; t.wrapS=T.RepeatWrapping; t.wrapT=rep?T.RepeatWrapping:T.ClampToEdgeWrapping; t.anisotropy=LITE?4:12; ok(t); },undefined,no));
  const [tP,tG,tE]=await Promise.all([ld(n),ld(K.grass,1),ld(K.img+'_e')]);
  const a=(K.sun[0]-K.u0)*2*Math.PI, e=K.sun[1]*Math.PI/180, sun=new T.Vector3(Math.sin(a)*Math.cos(e),Math.sin(e),-Math.cos(a)*Math.cos(e));
  const U={ tP:{value:tP}, tG:{value:tG}, uB:{value:new T.Vector2(K.top,K.bot)}, uU:{value:K.u0}, uSun:{value:sun}, uD:{value:0}, uX:{value:0}, uT:{value:0}, uWash:{value:0}, uR:{value:span*.5}, uTop:{value:hover+.62}, uYaw:{value:0}, uS:{value:1/K.tile} };
  const sky=new T.Mesh(new T.SphereGeometry(500,48,32), new T.ShaderMaterial({ side:T.BackSide, depthWrite:false, uniforms:U, vertexShader:'varying vec3 d;void main(){d=position;gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;}',
    fragmentShader:'varying vec3 d;'+INV+PANO+'void main(){gl_FragColor=vec4(unt(pano(normalize(d))),1.);'+OUT+'}' })); sky.frustumCulled=false; sky.renderOrder=-10; g.add(sky);
  const F=LITE?[7,17]:[9,24];
  const gr=new T.Mesh(new T.CircleGeometry(60,48).rotateX(-Math.PI/2), new T.ShaderMaterial({ uniforms:U, transparent:true, depthWrite:false, vertexShader:'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
    fragmentShader:'varying vec3 w;uniform sampler2D tG;uniform float uD,uX,uT,uWash,uS;'+INV+PANO+SHADE+`
float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
vec3 gs(vec2 p,vec2 dx,vec2 dy){return lin(textureGrad(tG,p,dx,dy).rgb);}
void main(){vec3 v=w-cameraPosition;float r=length(v);vec3 d=v/r;vec2 q=vec2(w.x+uX,w.z+uD),p=q*uS,dx=dFdx(p),dy=dFdy(p);
 float dr=length(w.xz),ws=uWash*exp(-dr*dr*.10)*smoothstep(0.,.8,dr+.2);vec2 dir=w.xz/max(dr,.1);float wv=sin(uT*13.-dr*5.+ns(q*3.)*5.);p+=dir*ws*(.010+.006*wv);     // 프로펠러 바람에 풀이 바깥으로 쓸림
 // 같은 무늬가 되풀이돼 보이지 않게 두 방향으로 섞음
 float k=smoothstep(.35,.65,ns(q*.31)*.65+ns(q*1.1+7.)*.35);mat2 M=mat2(.7547,.6561,-.6561,.7547);vec3 t=mix(gs(p,dx,dy),gs(M*p*.93+.37,M*dx*.93,M*dy*.93),k);
 float big=.80+.40*(ns(q*.22+3.)*.6+ns(q*.75)*.4);
 vec3 far=pano(d),low=mix(panoL(d,${LITE?'5.':'6.'}),panoL(normalize(vec3(d.x,-.17,d.z)),${LITE?'6.':'7.'}),.5);
 vec3 c=t/lin(textureLod(tG,vec2(.5),10.).rgb)*low*big*(1.+ws*(.10+.12*wv));
 c=mix(c,far,smoothstep(${F[0].toFixed(1)},${F[1].toFixed(1)},r));
 float s=shade(w);c*=1.-s*vec3(.74,.70,.62);
 gl_FragColor=vec4(unt(pow(c,vec3(1.))),1.-smoothstep(34.,56.,dr));`+OUT+'}' }));
  gr.position.y=gy; gr.renderOrder=-9; gr.frustumCulled=false; g.add(gr);
  // 기체를 비추는 해와 하늘
  const L=new T.DirectionalLight(new T.Color(...K.sunC),1); L.position.copy(sun).multiplyScalar(8).add(new T.Vector3(0,.9,0)); L.target.position.set(0,.9,0); L.castShadow=true; const sc=L.shadow.camera, z=span*.92; sc.left=sc.bottom=-z; sc.right=sc.top=z; sc.near=3; sc.far=13; L.shadow.mapSize.setScalar(LITE?1024:2048); L.shadow.autoUpdate=false; L.shadow.needsUpdate=true; L.shadow.bias=-.0005; L.shadow.normalBias=.006;
  g.add(L,L.target,new T.HemisphereLight(new T.Color(...K.hemi[0]),new T.Color(...K.hemi[1]),K.hemi[2]));
  const es=new T.Scene(), em=new T.ShaderMaterial({ side:T.BackSide, uniforms:{tE:{value:tE},uU:{value:K.u0}}, vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec3 d;uniform sampler2D tE;uniform float uU;void main(){vec3 n=normalize(d);vec3 c=pow(textureLod(tE,vec2(atan(n.x,-n.z)/6.2831853+uU,asin(n.y)/3.14159265+.5),0.).rgb,vec3(2.2));float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*(1.+3.*smoothstep(.75,1.,l)),1.);}' });
  es.add(new T.Mesh(new T.SphereGeometry(50,48,32),em)); const pg=new T.PMREMGenerator(R), tm=R.toneMapping; R.toneMapping=T.NoToneMapping; const env=pg.fromScene(es,0,.1,100); R.toneMapping=tm; pg.dispose();
  const {RT,P,route}=mkRoute(K); U.uX.value=P.x; U.uD.value=30+P.z; let v=0;
  return { g, K, env:env.texture, light:L, gy, slope:0, U, RT, P, photo:true, get v(){ return v; },
    step(dt,t,go,spin){ route(dt,go); U.uX.value=P.x; U.uD.value=30+P.z; v=P.v; U.uYaw.value=P.yaw; U.uT.value=t; U.uWash.value=spin; return v/K.speed; }, cull(){}, thin(){} };
}
