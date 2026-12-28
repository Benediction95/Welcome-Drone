/* 실사 배경
   농지(field): 360도 사진(하늘·산·먼 밭) + 같은 사진에서 떼어 낸 풀밭(가까운 땅, 드론을 따라 흐름)
   산(mount): 같은 360도 사진의 산과 하늘(좌우 뒤집음) + 사진에서 오려 낸 진짜 전나무를 빼곡하게 심은 비탈
   사진: 폴리헤이븐 alps_field, immenstadter_horn (자유 이용, 출처 표시 의무 없음) */
import * as T from 'three';

// fov = 이 배경에서 쓰는 렌즈 각도(기체·땅·사진이 모두 같은 렌즈라 돌려도 서로 어긋나지 않음, 클수록 배경이 작고 덜 흔들림), rot = 자동 회전 빠르기, back = 제 속도로 날 때 물줄기가 바닥에서 뒤로 처지는 거리(m), top0 = 위에서 내려다볼 수 있는 한계 각도(나무가 납작한 사진이라 바로 위에서 보면 바닥이 드러남), smoke = 분무 [내려가는 거리, 깔리는 높이, 머무는 시간, 퍼지는 정도]. 산은 비산으로 보이지 않게 -1(퍼지지 않고 나무 속으로 스며듦)을 지킬 것
const KIND = {   // u0 = 사진에서 정면(-z)에 놓을 가로 위치(0~1), sun = 사진 속 해의 [가로 위치, 높이 각도]
  field: { img:'p_far', env0:'p_field_e', far:1, top:42, bot:-24, grass:'p_grass', tile:4.4, fov:50, rot:.4, u0:.55, sun:[.60,43], sunC:[4.9,4.6,4.1], hemi:[[.55,.72,1.0],[.30,.33,.16],1.1],
    alt:2.15, speed:3.0, back:1.35, slope:0, pitch:.085, az:.78, pol:1.475, zoom:1.30, env:1.25, lt:[.98,1.0,.98] },
  mount: { img:'p_field', top:42, bot:-24, tree:'p_tree', fov:50, rot:.4, flip:-1, u0:.30, sun:[.60,43], sunC:[4.6,4.4,4.0], hemi:[[.55,.72,1.0],[.12,.17,.09],1.0],
    alt:9.2, speed:1.8, back:1.9, top0:1.02, slope:.24, pitch:.05, az:.42, pol:1.45, zoom:1.36, env:1.15, lt:[.92,.95,.95], smoke:[5.0,3.6,1.55,-1] },
  // 산불 투입(산업용): 연기로 뒤덮인 어두운 하늘, 높은 곳에서 제자리 비행하며 번지는 불길을 내려다봄. 나무를 작게(sc) 심어 고도가 높아 보이게 함. fire = [불길의 가운데 방향(라디안), 기체에서 불길까지 거리]
  fire: { img:'p_field', top:42, bot:-24, tree:'p_tree', fov:50, rot:.4, flip:-1, u0:.30, sun:[.52,30], sunC:[2.5,1.45,.80], hemi:[[.50,.36,.28],[.62,.24,.07],1.0],
    alt:19, sc:.44, speed:0, top0:1.0, slope:.10, pitch:0, az:2.86, pol:1.30, zoom:1.36, env:.58, lt:[.92,.95,.95], fire:[-.12,46], look:[-5,-15,46] },
  // 태양광 점검(산업용): 농지와 같은 풀밭 위에 패널 열을 세우고, 자동 비행 경로가 열을 하나씩 따라감. 해가 +x 쪽(패널이 보는 쪽)에 오도록 u0 을 맞춤. solar = [열 간격, 표 한 장 길이, 표 사이 간격], XL·Zl = 경로의 줄 자리와 길이
  solar: { img:'p_far', env0:'p_field_e', far:1, top:42, bot:-24, grass:'p_grass', tile:4.4, fov:50, rot:.4, u0:.36, sun:[.60,43], sunC:[4.9,4.6,4.1], hemi:[[.55,.72,1.0],[.22,.25,.20],1.1],
    alt:8.2, speed:3.2, slope:0, pitch:.06, az:.62, pol:1.16, zoom:1.36, env:1.2, lt:[.98,1.0,.98], tilt:1.22, solar:[7.5,23.4,1.0], XL:[-11.25,-3.75,3.75,11.25], Zl:24.4, cap:[-15,7.5,4,-24.4,4.88,10] },
  // 지형 측량(산업용): 라이다와 지도 촬영을 보여 주는 맵. 땅 모양은 terrain.js. cap = 지도 촬영 칸 [가로 시작, 칸 폭, 칸 수, 세로 시작, 칸 길이, 칸 수]
  survey: { img:'p_far', env0:'p_field_e', far:1, top:42, bot:-24, grass:'p_grass', tile:4.4, fov:50, rot:.4, u0:.36, sun:[.60,40], sunC:[4.9,4.6,4.1], hemi:[[.55,.72,1.0],[.27,.24,.18],1.1],
    alt:14.5, speed:4.2, slope:0, pitch:.06, az:.62, pol:1.10, zoom:1.36, env:1.2, lt:[.98,1.0,.98], tilt:1.22, ter:1, XL:[-16.5,-5.5,5.5,16.5], Zl:28, cap:[-22,11,4,-28,7,8] },
  // 발전소 점검(산업용): 건물·굴뚝·냉각탑·송전탑은 plant.js. see = 짐벌이 차례로 바라볼 점검 대상 [가로, 높이, 세로]
  plant: { img:'p_far', env0:'p_field_e', far:1, top:42, bot:-24, grass:'p_grass', tile:4.4, fov:50, rot:.4, u0:.36, sun:[.60,40], sunC:[4.9,4.6,4.1], hemi:[[.55,.72,1.0],[.26,.26,.25],1.1],
    alt:25, speed:4.0, slope:0, pitch:.06, az:.62, pol:1.16, zoom:1.36, env:1.2, lt:[.98,1.0,.98], plant:1, XL:[-18,-6,6,18], Zl:28, cap:[-56,28,4,-42,10.5,8], capR:[-24,12,-28,7], hi:62, see:[[-1,5,-21],[32,46,10],[-47,34,-9],[-47,34,23],[-.5,20,25],[-12.5,20,25],[-6,10.5,-9.5],[40,24,-39]] }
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
// 젠뮤즈 역할(pay.js): uFx = (열화상, 밤, 라이다, 지도 촬영) 세기 · uSp·uSd = 조명 자리와 방향 · uLd.x = 라이다 점 간격 · tV = 찍은 칸 · uPf = 방금 찍은 칸과 지난 시간
const FXN='uniform vec4 uFx;uniform vec3 uSp,uSd;vec3 nite(vec3 c,vec3 w){vec3 L=w-uSp;float r=length(L),a=dot(L/r,uSd);float h=1.-a,k=a>0.?exp(-h*78.)*.95+exp(-h*13.)*.30:0.;return mix(c,c*vec3(.040,.052,.085)+c*vec3(1.,.96,.88)*k*min(3.3,72./max(r,1.)),uFx.y);}';
// S1 을 켰을 때의 밤하늘: 사진에서 하늘인 곳만 골라 별·은하수·달을 넣고, 산은 어두운 실루엣, 산기슭 마을에는 작은 불빛
const NIGHT=`float nh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float nn2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(nh(i),nh(i+vec2(1,0)),f.x),mix(nh(i+vec2(0,1)),nh(i+vec2(1,1)),f.x),f.y);}
vec3 star(vec2 p,float dn,float px){vec2 i=floor(p),f=fract(p)-.5;float h=nh(i);if(h>dn)return vec3(0.);vec2 o=vec2(nh(i+7.3),nh(i+19.1))-.5;float b=pow(nh(i+3.7),7.)*3.2+.16,r=max(.022+.016*b,px*.80);float d=length(f-o*.6);float tw=.72+.28*sin(uT*(1.3+3.*o.x)+h*900.);return mix(vec3(1.,.86,.70),vec3(.72,.84,1.),nh(i+31.))*b*tw*exp(-d*d/(r*r))*min(1.,.0016/(px*px)+.25);}
vec3 night(vec3 c,vec3 n){float l=dot(c,vec3(.3,.45,.25)),m=max(smoothstep(.25,.36,l)*smoothstep(-.01,.03,n.y),smoothstep(.455,.485,n.y));vec3 k=mix(vec3(.020,.028,.050),vec3(.0030,.0050,.0135),pow(clamp(n.y*1.5,0.,1.),.55))+c*vec3(.006,.008,.012);
 vec3 ax=normalize(vec3(.62,.38,-.68));float bd=dot(n,ax),mw=exp(-bd*bd*22.);vec2 p=n.xz/(1.+max(n.y,0.));float w1=nn2(p*7.+3.)*.6+nn2(p*17.)*.4;k+=vec3(.017,.018,.026)*mw*smoothstep(.25,.85,w1)*smoothstep(.05,.4,n.y);
 vec2 q=p*62.;float px=max(length(dFdx(q)),length(dFdy(q)));vec3 s=star(q,.30+.25*mw,px)+star(p*113.+41.,.26+.42*mw,px*1.82)*.42;k+=s*smoothstep(.02,.22,n.y)*1.15;
 float a=dot(n,normalize(uSun));vec3 mo=vec3(.95,.93,.86)*smoothstep(.99986,.99990,a)*(.72+.28*nn2(n.xy*210.));k=mix(k,mo,smoothstep(.99986,.99990,a))+vec3(.16,.19,.27)*(exp((a-1.)*900.)*.5+exp((a-1.)*60.)*.16);
 vec3 g=c*vec3(.036,.047,.078);float az=atan(n.x,n.z);vec2 v=vec2(az*150.,n.y*230.),vi=floor(v),vf=fract(v)-.5;float vp=max(length(dFdx(v)),length(dFdy(v))),on=step(nh(vi+5.),smoothstep(.55,.85,nn2(vec2(az*4.2+2.,1.)))*.34*exp(-max(n.y,0.)*95.)+.012)*smoothstep(-.012,-.006,n.y)*smoothstep(.055,.030,n.y);float vd=length(vf-(vec2(nh(vi),nh(vi+9.))-.5)*.95),vr=max(.075,vp*.7)*(.7+.6*nh(vi+11.));
 g+=mix(vec3(1.,.62,.28),vec3(1.,.86,.66),nh(vi+2.))*on*(exp(-vd*vd/(vr*vr))*.9+exp(-vd*vd*9.)*.10);return mix(g,k,m);}`;
// 발전소가 드리우는 그림자: 해 쪽에서 본 깊이를 한 번만 그려 두고(plant 좌표) 땅·건물·나무가 같이 씀
// 발전소의 밤 불빛: 가로등과 투광등이 비추는 자리 + 창문에서 새어 나온 빛 (q = 발전소 좌표)
const LMP=[[-22.4,-30],[-22.4,-8],[-22.4,14],[23.6,-30],[23.6,3],[23.6,32],[-2,-15.8],[-12.5,18.8],[-.5,18.8]];
const LMF=`vec3 lamps(vec3 q,vec3 n){float a=0.;vec2 P[${LMP.length}]=vec2[${LMP.length}](${LMP.map(p=>`vec2(${p.map(v=>v.toFixed(1)).join()})`).join()});for(int i=0;i<${LMP.length};i++){vec3 L=vec3(P[i].x,8.2,P[i].y)-q;float d=dot(L,L);if(d>900.)continue;a+=2.3*(.12+.88*max(dot(n,L)/sqrt(d),0.))*(30./(d+14.))*smoothstep(900.,250.,d);}
 vec2 b=min(min(length(max(abs(q.xz-vec2(-3.,-9.5))-vec2(18.,6.),0.)),length(max(abs(q.xz-vec2(-7.,9.))-vec2(11.5,8.),0.))),length(max(abs(q.xz-vec2(17.4,-10.))-vec2(3.8,5.5),0.)))*vec2(1.);return vec3(1.,.70,.38)*a+vec3(1.,.74,.44)*.75*exp(-b.x*.28)*step(.01,b.x)*smoothstep(9.,2.,q.y);}`;
const SHC=[-8,0,0], SHR=82, PSH=`uniform sampler2D tSh;uniform vec3 uS1,uS2;float psh(vec3 m){m-=vec3(${SHC.map(q=>q.toFixed(1)).join()});vec3 q=vec3(dot(m,uS1),dot(m,uS2),dot(m,uSun))/${SHR}.;vec2 u=q.xy*.5+.5;if(abs(q.x)>.99||abs(q.y)>.99)return 1.;vec2 T=1./vec2(textureSize(tSh,0)),f=fract(u/T-.5),b=(floor(u/T-.5)+.5)*T;float z=q.z+.0016;vec4 a=vec4(step(texture2D(tSh,b).r,z),step(texture2D(tSh,b+vec2(T.x,0.)).r,z),step(texture2D(tSh,b+vec2(0.,T.y)).r,z),step(texture2D(tSh,b+T).r,z));return mix(mix(a.x,a.y,f.x),mix(a.z,a.w,f.x),f.y);}`;
// 입체 나무(tree.js) 의 가지 색: 끝은 밝고 줄기 쪽은 그늘, 해를 받는 쪽이 밝음. a = 잎 모양(그림의 투명도)
const BOUGH=`float a=1.;vec3 c;if(u.x<-1.5){c=vec3(.050,.036,.024);}else if(u.x<-.5){c=vec3(.010,.015,.008);}else{vec4 t=texture2D(tB,u);vec2 fw=fwidth(u)*vec2(1024.,512.);float ld=max(0.,log2(max(fw.x,fw.y)));a=clamp((t.a*(1.+ld*.13)-.45)/max(fwidth(t.a),.06)+.5,0.,1.);if(a<.08)discard;c=lin(t.rgb);c*=vec3(1.18,1.26,1.02);}
 {vec3 n=normalize(nn);float d=clamp(dot(n,uSun)*.62+.38,0.,1.),oc=mix(.20,1.,smoothstep(.05,.95,ao.x))*mix(.55,1.,smoothstep(0.,.55,ao.y));c*=(vec3(.50,.56,.62)*(.55+.45*n.y)+vec3(1.75,1.62,1.30)*d*d)*oc*(.82+.34*tn);}`;
const FXS='uniform vec4 uFx;vec3 nsky(vec3 c){return c*mix(vec3(1.),vec3(.030,.042,.078),uFx.y);}';
const FXG=K=>`uniform vec2 uLd;uniform sampler2D tV,tS;uniform vec4 uSc;uniform vec3 uPf;float xh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 rain(float x){x=clamp(x,0.,1.);return x<.33?mix(vec3(.02,.12,.85),vec3(.0,.75,.70),x*3.):x<.66?mix(vec3(.0,.75,.70),vec3(.55,.95,.05),x*3.-1.):mix(vec3(.55,.95,.05),vec3(1.,.22,.02),x*3.-2.);}
vec3 lidar(vec3 c,vec2 q,vec3 w,float h){if(uFx.z<.01)return c;vec2 f=vec2(sin(uYaw),cos(uYaw));float al=dot(w.xz,f),ac=dot(w.xz,vec2(f.y,-f.x)),W=uLd.y;vec2 su=(w.xz+vec2(uX,uD)-uSc.xy)*uSc.zw;float m=texture2D(tS,su).r*step(abs(su.x-.5),.5)*step(abs(su.y-.5),.5)*uFx.z;
 vec2 g=q/uLd.x,i=floor(g),o=vec2(xh(i),xh(i+19.7));float fw=max(length(dFdx(g)),length(dFdy(g)));float d=length(fract(g)-.5-(o-.5)*.55);float dt=mix(smoothstep(.34+fw*.5,.34-fw*.5,d),.36,smoothstep(.5,1.4,fw));
 vec3 pc=rain(h)*(.75+.5*o.x)*1.25;c=mix(c,mix(c*.07,pc,dt),m);float ln=exp(-al*al*90.*min(1.,900./(W*W)))*step(abs(ac),W);return c+vec3(.10,1.3,.75)*ln*uFx.z;}
vec3 shots(vec3 c,vec2 q){if(uFx.w<.01)return c;vec2 g=vec2((q.x-(${K.cap[0].toFixed(2)}))/${K.cap[1].toFixed(2)},(q.y-(${(30+K.cap[3]).toFixed(2)}))/${K.cap[4].toFixed(2)}),i=floor(g),f=fract(g);float in4=step(0.,g.x)*step(g.x,${K.cap[2]}.)*step(0.,g.y)*step(g.y,${K.cap[5]}.);float v=texture2D(tV,(i+.5)/vec2(${K.cap[2]}.,${K.cap[5]}.)).r*in4;vec2 e=min(f,1.-f)*vec2(${K.cap[1].toFixed(2)},${K.cap[4].toFixed(2)});float b=min(e.x,e.y),aw=fwidth(b)+.01;
 float ln=smoothstep(.035+aw,.035,abs(b-.10))*in4;float now=(i==uPf.xy?1.:0.)*in4*exp(-uPf.z*3.2);vec3 k=mix(c*.42,c*1.18,v)+vec3(1.)*ln*mix(.10,.62,v)+vec3(.95,.97,1.)*now*.8;return mix(c,k,uFx.w);}`;
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

// 산불: 불길 띠의 자리 fr(방향)·세기 fi(방향), 흐르는 연기 무늬 fb
const FIRE = (a0,d)=>`float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n2(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s/.94;}
float fr(float a){return ${d.toFixed(1)}*(1.+.13*sin(a*3.+.6)+.05*sin(a*8.+1.));}float fi(float a){float d=abs(mod(a-(${a0.toFixed(3)})+3.14159,6.28318)-3.14159);return smoothstep(2.1,.5,d)*(.42+.58*smoothstep(-.5,.7,sin(a*9.+.7)+.5*sin(a*23.)));}
float gw(float a){float d=abs(mod(a-(${a0.toFixed(3)})+3.14159,6.28318)-3.14159);return smoothstep(2.5,.0,d);}
`;

// 태양광: 패널 한 열의 가로 폭 3.9 m, 20도 기울임(낮은 쪽이 해 쪽). 땅에 지는 그림자는 식으로 바로 구함
const PN={ w:3.9, t:20*Math.PI/180, h:1.55, X:15, M:1 };      // X, M = 패널이 놓이는 범위: 비행 경로가 덮는 네 열, 앞뒤 한 장씩 (경로 밖에 패널이 남으면 하다 만 것처럼 보임)
const SOL=([p,l,g])=>`const float SP=${p.toFixed(2)},SL=${(l+g).toFixed(2)};
float inT(float z,float s){float a=abs(z-30.),m=mod(a,SL);return smoothstep(${(g/2).toFixed(2)}-s,${(g/2).toFixed(2)}+s,min(m,SL-m))*(1.-smoothstep(SL*${PN.M}.-s,SL*${PN.M}.+s,a));}
float solSh(vec2 q,vec3 S){vec2 s=S.xz/S.y;float o=0.,f=.03+.6*max(fwidth(q.x),fwidth(q.y));for(int i=0;i<3;i++){float xc=(floor(q.x/SP)+.5+float(i)-0.)*SP;if(abs(xc)>${PN.X}.)continue;float h=(${PN.h}-${Math.tan(PN.t).toFixed(4)}*(q.x-xc))/(1.+${Math.tan(PN.t).toFixed(4)}*s.x);if(h<0.)continue;float x=q.x+s.x*h-xc;o=max(o,(1.-smoothstep(${(PN.w/2*Math.cos(PN.t)).toFixed(3)}-f,${(PN.w/2*Math.cos(PN.t)).toFixed(3)}+f,abs(x)))*inT(q.y+s.y*h,f));}return o;}
float solU(vec2 q){return step(abs(q.x),${PN.X}.)*inT(q.y,.5)*smoothstep(3.2,.6,abs(mod(q.x,SP)-SP*.5));}
`;

export async function makePhoto(R, kind, LITE, span, VER, mkRoute) {
  const K=KIND[kind], g=new T.Group(), hover=.54, tl=new T.TextureLoader(), n=K.img+(LITE?'_m':''); let gy=hover-K.alt, GR=null;
  const ld=(f,rep)=>new Promise((ok,no)=>tl.load('model/'+f+'.webp'+VER,t=>{ t.generateMipmaps=true; t.minFilter=T.LinearMipmapLinearFilter; t.wrapS=T.RepeatWrapping; t.wrapT=rep?T.RepeatWrapping:T.ClampToEdgeWrapping; t.anisotropy=LITE?4:12; ok(t); },undefined,no));
  const [tP,tG,tE]=await Promise.all([ld(n),ld(K.grass||K.tree+(LITE?'_m':''),K.grass?1:0),ld(K.env0||K.img+'_e')]);
  const F=K.flip||1, a=(K.sun[0]-K.u0)*2*Math.PI*F, e=K.sun[1]*Math.PI/180, sun=new T.Vector3(Math.sin(a)*Math.cos(e),Math.sin(e),-Math.cos(a)*Math.cos(e));
  const U={ tP:{value:tP}, tG:{value:tG}, uB:{value:new T.Vector2(K.top,K.bot)}, uU:{value:K.u0}, uFl:{value:F}, uSun:{value:sun}, uD:{value:0}, uX:{value:0}, uT:{value:0}, uWash:{value:0}, uR:{value:span*.5}, uTop:{value:hover+.62}, uYaw:{value:0}, uS:{value:1/(K.tile||1)}, uSl:{value:K.slope}, uG:{value:gy}, uFx:{value:new T.Vector4()}, uSp:{value:new T.Vector3()}, uSd:{value:new T.Vector3(0,-1,0)}, uLd:{value:new T.Vector2(.17,1)}, uPf:{value:new T.Vector3(-1,-1,9)}, tV:{value:null}, tS:{value:null}, uSc:{value:new T.Vector4(0,0,1,1)} };
// 라이다로 훑은 자리: 땅에 고정된 지도에 칠해 둬서, 기체가 돌아도 스캔 자국은 제자리에 남음
  const scan=K.cap?(()=>{ let W=K.alt*.78; const Wm=(K.hi||K.alt)*.78, c=K.hi?(LITE?.8:.45):LITE?.5:.3, x0=(K.capR||K.cap)[0]-Wm-2, z0=-K.Zl-Wm-9, nx=Math.ceil(-2*x0/c), nz=Math.ceil(-2*z0/c), D=new Uint8Array(nx*nz), tex=new T.DataTexture(D,nx,nz,T.RedFormat); tex.magFilter=tex.minFilter=T.LinearFilter; tex.unpackAlignment=1; tex.needsUpdate=true; U.tS.value=tex; U.uSc.value.set(x0,30+z0,1/(nx*c),1/(nz*c)); let q=null, fade=0;
    return { clear(){ D.fill(0); tex.needsUpdate=true; q=null; fade=0; }, wipe(){ fade=1.6; }, add(P,dt,w){ if(w) W=w; if(fade>0){ fade-=dt; const k=fade>0?Math.exp(-dt*3.5):0; for(let i=0;i<D.length;i++) D[i]*=k; } const a=q||[P.x,P.z,P.yaw]; let dy=P.yaw-a[2]; dy-=Math.round(dy/6.28318531)*6.28318531; const d=Math.hypot(P.x-a[0],P.z-a[1]); if(d>6){ q=[P.x,P.z,P.yaw]; return; }
      const n=Math.max(1,Math.ceil((d+Math.abs(dy)*W)/(c*.7))); for(let s=1;s<=n;s++){ const u=s/n, y=a[2]+dy*u, x=a[0]+(P.x-a[0])*u, z=a[1]+(P.z-a[1])*u, fx=Math.cos(y), fz=-Math.sin(y); for(let e=-W;e<=W;e+=c*.6){ const i=(x+fx*e-x0)/c|0, j=(z+fz*e-z0)/c|0; if(i>=0&&i<nx&&j>=0&&j<nz) D[j*nx+i]=255; } } q=[P.x,P.z,P.yaw]; tex.needsUpdate=true; } }; })():null;
  const treeGeo=async()=>{ const t=(await import('./tree.js'+VER)).makeTree(LITE), B=new T.InstancedBufferGeometry(); B.setAttribute('position',new T.BufferAttribute(t.po,3)); B.setAttribute('normal',new T.BufferAttribute(t.no,3)); B.setAttribute('uv',new T.BufferAttribute(t.uv,2)); B.setAttribute('a',new T.BufferAttribute(t.ao,2)); B.setIndex(new T.BufferAttribute(t.ix,1)); return B; };
  // 세로로 이어 붙인 정사각 질감 그림을 층으로 나눠 올림 (폴리헤이븐 사진)
  const layers=async f=>{ const im=await new Promise((ok,no)=>{ const i=new Image(); i.onload=()=>ok(i); i.onerror=no; i.src='model/'+f+(LITE?'_m':'')+'.webp'+VER; }), n=im.width, d=im.height/n|0, cv=document.createElement('canvas'); cv.width=n; cv.height=n; const x=cv.getContext('2d',{willReadFrequently:true}), A=new Uint8Array(n*n*4*d); for(let i=0;i<d;i++){ x.drawImage(im,0,-i*n); A.set(x.getImageData(0,0,n,n).data,i*n*n*4); }
      const t=new T.DataArrayTexture(A,n,n,d); t.format=T.RGBAFormat; t.minFilter=T.LinearMipmapLinearFilter; t.magFilter=T.LinearFilter; t.wrapS=t.wrapT=T.RepeatWrapping; t.generateMipmaps=true; t.anisotropy=LITE?2:8; t.needsUpdate=true; return t; };
  let TR=null, PL=null; const map=K.cap?(()=>{ const [x0,dx,nx,z0,dz,nz]=K.cap, data=new Uint8Array(nx*nz*4), tex=new T.DataTexture(data,nx,nz); tex.needsUpdate=true; U.tV.value=tex; return { data, tex, n:nx*nz, cell:(x,z)=>{ const [a0,da,b0,db]=K.capR||[x0,dx,z0,dz], i=Math.floor((x-a0)/da), j=Math.floor((z-b0)/db), fx=(x-a0)/da-i; return i<0||i>=nx||j<0||j>=nz||Math.abs(fx-.5)>.12?null:[i,j,j*nx+i]; } }; })():null;
  const sky=new T.Mesh(new T.SphereGeometry(500,48,32), new T.ShaderMaterial({ side:T.BackSide, depthWrite:false, uniforms:U, vertexShader:'varying vec3 d;void main(){d=position;gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;}',
    fragmentShader:'varying vec3 d;uniform float uT;'+INV+PANO+FXS+(K.cap&&!K.fire?'uniform vec3 uSun;'+NIGHT:'')+(K.fire?'uniform vec3 uSun;'+FIRE(...K.fire):'')+'void main(){vec3 n=normalize(d);'+(K.tree?`float e=max(asin(n.y)+.175,.080);vec3 q=vec3(normalize(n.xz)*cos(e),sin(e)).xzy;vec3 c=pano(q);c=mix(c,vec3(.22,.31,.38),.55*smoothstep(.02,-.10,n.y)+.12*smoothstep(.30,0.,n.y));c=mix(c,vec3(.19,.27,.33)*(1.-.25*smoothstep(-.08,-.45,n.y)),smoothstep(.0,-.085,n.y));`:`vec3 c=pano(n);{float k=smoothstep(-.030,-.075,n.y);if(k>0.)c=mix(c,panoL(n,${LITE?'3.':'4.'}*k),k);}`)+(K.fire?`{float a=atan(n.x,n.z),y=max(n.y,0.),G=gw(a);vec2 p=n.xz/(y+.20);float s1=fb(p*.85+vec2(uT*.010,-uT*.016)),s2=fb(p*2.1+s1*1.7+vec2(uT*.018,-uT*.022)),s=s1*.6+s2*.4;
 vec3 k=mix(vec3(.007,.006,.006),vec3(.078,.060,.052),smoothstep(.30,.80,s));k*=mix(.45,1.,smoothstep(.55,.05,y));                                   // 하늘을 덮은 연기
 float hz=exp(-y*11.);k+=vec3(.40,.085,.010)*hz*(.05+.95*G*G*G)*(.25+1.0*s2);k+=vec3(.105,.019,.002)*smoothstep(.42,.80,s)*exp(-y*3.0)*G*G;       // 불빛이 연기에 비침
 vec3 sd=normalize(uSun);float m=dot(n,sd);k+=(vec3(1.5,.30,.05)*smoothstep(.99905,.99945,m)+vec3(.26,.06,.01)*exp((m-1.)*160.))*smoothstep(.80,.35,s);         // 연기에 가려 붉어진 해
 float mt=dot(c,vec3(.33));k=mix(k,k*.55+vec3(.05,.022,.012)*mt,smoothstep(.10,.0,n.y)*.35);k=mix(k,mix(vec3(.030,.023,.020),vec3(.150,.036,.007),G*G*G),smoothstep(.035,-.035,n.y));if(uFx.x>.5){gl_FragColor=vec4(vec3(.05+.10*G*exp(-y*6.)+.05*s),1.);return;}c=k;}`:'if(uFx.x>.5){gl_FragColor=vec4(vec3(.05+.13*smoothstep(.25,0.,n.y)),1.);return;}')+(K.cap&&!K.fire?'if(uFx.y>.002)c=mix(c,night(c,n),uFx.y);':'c=nsky(c);')+'gl_FragColor=vec4(unt(c),1.);'+OUT+'}' })); sky.frustumCulled=false; sky.renderOrder=-10; g.add(sky);
  if(K.tree) {                              // 오려 낸 나무: 늘 보는 사람 쪽을 향하는 판 한 장씩, 비탈을 따라 뒤로 흘러감
    const R0=K.fire?(LITE?56:100):LITE?44:66, st=K.fire?(LITE?1.42:1.25):LITE?2.15:1.70, L=2*R0, nx=Math.round(L/st), o=[]; let sd=7; const Rn=()=>(sd=(sd*16807)%2147483647)/2147483647;
    for(let i=0;i<nx;i++) for(let j=0;j<nx;j++) o.push((i+.5+(Rn()-.5)*.9)*st-R0,(j+.5+(Rn()-.5)*.9)*st,Rn(),Rn());
    const HL=`uniform float uSl,uG;float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
uniform float uD;float hill(vec2 p){float z=p.y;return uG+(z>0.?uSl*z-.0009*z*z:uSl*z/(1.-z*.09))-.0003*p.x*p.x+(ns(vec2(p.x,z+uD)*.055)-.5)*2.6*smoothstep(3.,16.,length(p));}`;
    const G=new T.InstancedBufferGeometry(); G.setAttribute('position',new T.Float32BufferAttribute([-.5,0,0,.5,0,0,-.5,1,0,.5,1,0],3)); G.setIndex([0,1,2,1,3,2]); G.setAttribute('o',new T.InstancedBufferAttribute(new Float32Array(o),4)); G.instanceCount=o.length/4;
    const tm=new T.Mesh(G,new T.ShaderMaterial({ side:2, alphaToCoverage:true, uniforms:U, vertexShader:HL+`attribute vec4 o;uniform float uT,uWash;varying vec2 u;varying vec3 w;varying float tn,hh,ck;varying vec3 lf;
void main(){float L=${L.toFixed(1)};float z=mod(o.y-uD,L)-L*.5;vec2 c=vec2(o.x,z);float r=length(c);
 float k=floor(o.z*3.999),fz=fract(o.z*3.999);float H=(5.4+2.1*o.w)*(1.-.25*step(2.5,k))*${(K.sc||1).toFixed(2)};float asp=k<.5?.55:k<1.5?.66:k<2.5?.53:.35;
 float y0=hill(c);H*=smoothstep(L*.5,L*.5-7.,abs(z));
 // 카메라와 기체 사이를 가리는 나무는 시선 아래로 낮춤
 vec2 cq=cameraPosition.xz;float l2=dot(cq,cq),tt=clamp(dot(c,cq)/l2,0.,1.4);float ds=length(c-cq*tt),ln=mix(-1.7,cameraPosition.y-1.9,min(tt,1.))-y0;H=mix(min(H,max(ln,.0)),H,smoothstep(2.2,7.,ds));
 vec2 f=normalize(cq-c);vec2 sx=vec2(f.y,-f.x);float t=position.y;
 float dr=length(c),ws=uWash*exp(-dr*dr*.030);float sw=.010*sin(uT*.7+c.x*.25+(c.y+uD)*.2)*t*t;lf=vec3(position.x*2.,ws,o.w*40.);   // 나무 전체는 거의 서 있고, 잎 움직임은 아래 조각 셰이더에서 가지마다 따로
 float fl=fz<.5?-1.:1.;vec3 p=vec3(c.x,y0,c.y);p.xz+=sx*(position.x*H*asp*1.22+sw*H*.35);p.y+=t*H;
 u=vec2((k+.5+position.x*fl*.985)*.25,1.-t);u.y=position.y;w=p;tn=o.w;hh=t;ck=fz;gl_Position=H<.4?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader:'varying vec2 u;varying vec3 w;varying float tn,hh,ck;varying vec3 lf;uniform sampler2D tG;uniform float uT;'+INV+SHADE+FXN+(K.fire?FIRE(...K.fire):'')+`void main(){vec2 b0=vec2(lf.x*3.+lf.z,hh*11.+lf.z*.7);float ed=smoothstep(.06,.75,abs(lf.x))*smoothstep(.05,.35,hh);
 vec2 lv=vec2(sin(b0.y*1.7+b0.x+uT*1.1)+.5*sin(b0.x*3.1-b0.y*2.3+uT*1.9),sin(b0.x*2.1+b0.y*1.3-uT*1.3)+.5*sin(b0.y*3.7+b0.x*1.9+uT*2.3))*(1.+.9*lf.y);
 vec4 t=texture2D(tG,u+lv*ed*vec2(.0009,.0021)${K.fire?',-1.3':''});vec2 fw=fwidth(u)*vec2(${LITE?'1024.,512.':'2048.,1024.'});float ld=max(0.,log2(max(fw.x,fw.y))${K.fire?'-1.3':''});float a=clamp((t.a*(1.+ld*.22)-.52)/max(fwidth(t.a),.06)+.5,0.,1.);if(a<.08)discard;
 vec3 v=w-cameraPosition;float r=length(v);v/=r;float b=dot(normalize(v.xz),normalize(uSun.xz));       // 해를 등지고 보면 밝고, 해를 보고 보면 그늘진 쪽
 vec3 c=lin(t.rgb)*mix(1.62,.95,b*.5+.5)*(.86+.28*tn)*mix(vec3(1.05,1.02,.90),vec3(.92,1.0,.98),ck);c*=mix(.20,.92,smoothstep(.10,.80,hh));
 // 오려 붙인 티 없애기: 나무끼리 밝기·색을 맞추고, 가장자리와 꼭대기는 뒤쪽 숲의 그늘색으로 스며들게 함
 {float y0=dot(c,vec3(.25,.65,.10));vec3 q=vec3(.86,1.04,.62)*y0;c=mix(c,q,.42);float y1=dot(c,vec3(.25,.65,.10));c*=1./(1.+max(0.,y1-.035)*7.5);
  float in1=textureLod(tG,u,${LITE?'3.2':'4.2'}).a,in2=textureLod(tG,u,${LITE?'4.6':'5.6'}).a;float eg=smoothstep(.25,.95,in1)*.6+smoothstep(.20,.80,in2)*.4;c=mix(${K.fire?'vec3(.012,.012,.009)':'vec3(.014,.021,.012)'}+c*.34,c,eg);}
 c*=1.-shade(w)*.62;${K.fire?'':'c=mix(c,vec3(.19,.27,.33),(1.-exp(-r*r*.00020))*.72);'}${K.fire?`{float an=atan(w.x,w.z),rr=length(w.xz),I=fi(an),dz=rr-fr(an);float tx=dot(lin(t.rgb),vec3(.33)),td=smoothstep(.004,.085,tx);c*=vec3(.46,.38,.33)*(.35+1.1*td);                                                    // 연기에 가린 어두운 빛
 float bn=smoothstep(-1.,7.,dz)*smoothstep(.10,.45,I);c=mix(c,vec3(.012,.0095,.008)*(.5+t.g*2.),bn*.85);                            // 불이 지나간 자리는 검게 탐
 float fl=.80+.20*sin(uT*5.+w.x*1.3)*sin(uT*3.1+w.z),ig=exp(-dz*dz*.055)*I,nr=exp(-max(0.,-dz)*.125)*step(dz,0.)*I;
 c+=vec3(1.5,.31,.03)*ig*(.10+1.25*td*td)*(1.-.55*hh)*(.25+.75*tn)*fl;c+=c*vec3(13.,3.1,.5)*nr*fl;                      // 불타는 나무와 불빛을 받은 숲
 c+=vec3(1.5,.32,.03)*bn*smoothstep(.93,1.,h2(floor(w.xz*1.7)+floor(hh*9.)))*.55*fl;                                                       // 잔불
 if(uFx.x>.5){float th=.10+.16*tx+.05*hh+ig*(.62+.40*tn)*fl+nr*.20+bn*(.10+.30*smoothstep(.93,1.,h2(floor(w.xz*1.7)+floor(hh*9.))));gl_FragColor=vec4(vec3(th),a);return;}
 float G=gw(an);c=mix(c,mix(vec3(.030,.023,.020),vec3(.150,.036,.007),G*G*G),(1.-exp(-r*r*.00021))*.90);}`:''}gl_FragColor=vec4(unt(nite(c,w)),a);`+OUT+'}' })); tm.frustumCulled=false; tm.renderOrder=-7; g.add(tm);
    const gm=new T.Mesh(new T.PlaneGeometry(L,L,24,24).rotateX(-Math.PI/2),new T.ShaderMaterial({ uniforms:U, vertexShader:HL+'varying vec3 w;void main(){vec3 p=position;p.y=hill(p.xz)+'+(.5*(K.sc||1)).toFixed(2)+';w=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader:'varying vec3 w;'+INV+FXN+'void main(){float r=length(w-cameraPosition);if(uFx.x>.5){gl_FragColor=vec4(vec3(.11),1.);return;}vec3 c=mix('+(K.fire?'vec3(.007,.005,.004)':'vec3(.006,.010,.005)')+','+(K.fire?'vec3(.040,.026,.020)':'vec3(.19,.27,.33)')+',(1.-exp(-r*r*.00020))*.72);gl_FragColor=vec4(unt(nite(c,w)),1.);'+OUT+'}' })); gm.frustumCulled=false; gm.renderOrder=-8; g.add(gm);

  if(K.fire) {                              // 산불: 넓게 번지는 불길 띠 + 여러 개의 연기 기둥 + 바람에 날리는 불티
    const tS=await ld('d_smoke',1), HF=`uniform float uSl,uG,uD,uT;attribute vec4 o;`+FIRE(...K.fire)+`float hs(vec2 p){return h2(p);}float ns(vec2 p){return n2(p);}
float hill(vec2 p){float z=p.y;return uG+(z>0.?uSl*z-.0009*z*z:uSl*z/(1.-z*.09))-.0003*p.x*p.x+(ns(vec2(p.x,z+uD)*.055)-.5)*2.6*smoothstep(3.,16.,length(p));}`;
    const quad=(n,mat,ro)=>{ const G=new T.InstancedBufferGeometry(), r=new Float32Array(n*4); let s=31; for(let i=0;i<n*4;i++) r[i]=(s=(s*16807)%2147483647)/2147483647; for(let i=0;i<n;i++) r[i*4]=(i+.5)/n; G.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3)); G.setIndex([0,1,2,1,3,2]); G.setAttribute('o',new T.InstancedBufferAttribute(r,4)); G.instanceCount=n; const m=new T.Mesh(G,mat); m.frustumCulled=false; m.renderOrder=ro; g.add(m); };
    const UF={...U,tS:{value:tS}}, A0=K.fire[0].toFixed(3), AD=T.AdditiveBlending;
    // 불꽃: 불길 띠를 따라 나무 위로 일렁임
    quad(LITE?70:170,new T.ShaderMaterial({ transparent:true, depthWrite:false, blending:AD, uniforms:UF, vertexShader:HF+`varying vec2 u;varying float s,I;
void main(){float a=${A0}+(o.x-.5)*3.7;I=fi(a);float R=fr(a)+(o.y-.5)*4.5;vec2 c=vec2(sin(a),cos(a))*R;float h=(1.1+2.5*o.z*o.z)*(.35+.80*I)*(.86+.14*sin(uT*2.6+o.w*30.));vec3 p=vec3(c.x,hill(c)+1.7+h*.62,c.y);vec4 e=viewMatrix*vec4(p,1.);e.xy+=position.xy*vec2(h*.85,h);u=position.xy;s=o.w*50.;gl_Position=I<.12?vec4(2.,2.,2.,1.):projectionMatrix*e;}`,
      fragmentShader:`varying vec2 u;varying float s,I;uniform float uT;uniform sampler2D tS;void main(){float y=u.y*.5+.5;float n=texture2D(tS,vec2(u.x*.22+s,y*.30-uT*.36+s*.37)).r*.6+texture2D(tS,vec2(u.x*.45-s,y*.55-uT*.62)).r*.4;float w=(1.-y)*(.35+.65*smoothstep(0.,.25,y))*.95;float d=smoothstep(w,w*.25,abs(u.x+(n-.4)*.9*y))*smoothstep(1.,.35,y+(.5-n)*.9)*smoothstep(0.,.12,y);d*=smoothstep(.12,.55,n+(1.-y)*.35);vec3 c=mix(vec3(1.5,.20,.015),vec3(2.9,1.25,.24),smoothstep(.25,.95,d));gl_FragColor=vec4(c*d*${LITE?'.62':'.80'}*smoothstep(.1,.5,I),1.);`+OUT+'}' }),3);
    // 연기 기둥 여섯: 밑은 불빛에 붉게, 위로는 검고 넓게 퍼져 하늘의 연기와 이어짐
    quad(LITE?132:300,new T.ShaderMaterial({ transparent:true, depthWrite:false, uniforms:UF, vertexShader:HF+`varying vec2 u,v;varying float a,q,sh;
void main(){float ci=floor(o.w*5.999);q=fract(o.x*7.+uT*.020+ci*.31);float k=pow(q,.85),an0=${A0}+(ci-2.5)*.50+.12*sin(ci*5.);float R=fr(an0)+2.;vec2 c=vec2(sin(an0),cos(an0))*R;float big=.65+.6*fract(ci*.618+.35);
 vec2 tn=vec2(cos(an0),-sin(an0));float y0=hill(c);vec3 p=vec3(c.x,y0+1.6+k*36.*big,c.y);p.xz+=tn*((o.y-.5)*mix(6.5,15.,k)*big+k*k*13.+sin(uT*.16+q*6.+ci)*1.2*k)+normalize(c)*(o.z-.5)*(3.+8.*k);
 float r=mix(1.5,10.5,pow(q,.75))*(.75+.5*o.z)*big;float an=(o.y-.5)*5.+uT*(o.z-.5)*.14;vec2 d=vec2(position.x*cos(an)-position.y*sin(an),position.x*sin(an)+position.y*cos(an));vec4 e=viewMatrix*vec4(p,1.);e.xy+=d*r;v=d;
 u=(position.xy*.5+.5+vec2(step(.5,o.z),step(.5,o.y)))*.5;a=smoothstep(0.,.05,q)*(1.-smoothstep(.50,1.,q))*mix(.66,.44,smoothstep(0.,.5,q));sh=o.y*.5+o.z*.5;gl_Position=projectionMatrix*e;}`,
      fragmentShader:'varying vec2 u,v;varying float a,q,sh;uniform sampler2D tS;uniform float uT;uniform vec4 uFx;'+INV+`void main(){float t=texture2D(tS,u).r;if(uFx.x>.5){gl_FragColor=vec4(vec3(.22+.5*exp(-q*9.)),smoothstep(.04,.75,t)*a*.22*smoothstep(1.,.55,length(v)));return;}float A=smoothstep(.04,.75,t)*a*smoothstep(1.,.55,length(v));if(A<.004)discard;float l=clamp(.5-.36*v.y+.10*v.x,0.,1.);vec3 c=mix(vec3(.026,.021,.019),vec3(.088,.066,.055),smoothstep(0.,.8,q))*(.6+.7*t)*(.8+.4*sh);c+=vec3(.62,.155,.020)*exp(-q*9.)*(.25+l)*(.85+.15*sin(uT*4.+sh*20.))*(.4+.8*t);gl_FragColor=vec4(unt(c),A);`+OUT+'}' }),2);
    // 불티
    quad(LITE?60:170,new T.ShaderMaterial({ transparent:true, depthWrite:false, blending:AD, uniforms:UF, vertexShader:HF+`varying vec2 u;varying float b;
void main(){float q=fract(o.y+uT*(.025+.03*o.z)),a=${A0}+(o.x-.5)*3.;float R=mix(fr(a),6.+o.w*20.,q*.85);vec3 p=vec3(sin(a)*R,0.,cos(a)*R);p.y=mix(hill(p.xz)+2.,2.+o.z*9.,q);p.x+=sin(uT*.7+o.w*40.)*.9;p.y+=sin(uT*.9+o.z*50.)*.5;vec4 e=viewMatrix*vec4(p,1.);float r=max(.022+.03*o.w,-e.z*.0011);e.xy+=position.xy*r;u=position.xy;b=smoothstep(0.,.1,q)*smoothstep(1.,.6,q)*(.5+.5*sin(uT*3.+o.w*60.))*smoothstep(1.5,4.,-e.z);gl_Position=projectionMatrix*e;}`,
      fragmentShader:'varying vec2 u;varying float b;void main(){float d=smoothstep(1.,.1,length(u));gl_FragColor=vec4(vec3(2.6,.80,.12)*d*b,1.);'+OUT+'}' }),4);
  }
  } else {
  const VT='attribute vec4 mk0;attribute float rd0;uniform float uX,uD,uG;varying vec3 w,nn;varying vec4 mk;varying float rd;void main(){w=position+vec3(-uX,uG,30.-uD);nn=normal;mk=mk0;rd=rd0;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}';
  TR=K.ter?(await import('./terrain.js'+VER)).makeTerrain(LITE,sun):null; if(TR) U.tSo={value:await layers('p_dirt')};
  const gm=ter=>new T.ShaderMaterial({ uniforms:U, transparent:!ter, depthWrite:!!ter, vertexShader:ter?VT:'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);'+(K.far?'gl_Position.z=gl_Position.w*.99999;':'')+'}',
    fragmentShader:'varying vec3 w;'+(ter?'varying vec3 nn;varying vec4 mk;varying float rd;uniform highp sampler2DArray tSo;uniform float uG;':'')+'uniform sampler2D tG;uniform float uD,uX,uT,uWash,uS;'+INV+PANO+SHADE+FXN+(K.cap?FXG(K):'')+(K.plant?'uniform float uG;'+PSH+LMF:'')+`
float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
vec3 gs(vec2 p,vec2 dx,vec2 dy){return lin(textureGrad(tG,p,dx,dy).rgb);}
${K.solar?SOL(K.solar):''}void main(){vec3 v=w-cameraPosition;float r=length(v);vec3 d=v/r;vec2 q=vec2(w.x+uX,w.z+uD),p=q*uS,dx=dFdx(p),dy=dFdy(p);
 float dr=length(w.xz),ws=uWash*exp(-dr*dr*.10)*smoothstep(0.,.8,dr+.2);vec2 dir=w.xz/max(dr,.1);float wv=sin(uT*13.-dr*5.+ns(q*3.)*5.);p+=dir*ws*(.010+.006*wv);     // 프로펠러 바람에 풀이 바깥으로 쓸림
 // 같은 무늬가 되풀이돼 보이지 않게 두 방향으로 섞음
 float k=smoothstep(.35,.65,ns(q*.31)*.65+ns(q*1.1+7.)*.35);mat2 M=mat2(.7547,.6561,-.6561,.7547);vec3 t=mix(gs(p,dx,dy),gs(M*p*.93+.37,M*dx*.93,M*dy*.93),k);
 float big=.80+.40*(ns(q*.22+3.)*.6+ns(q*.75)*.4);
 // 땅은 지평선까지 풀밭 한 장: 가까운 땅과 먼 땅이 같은 속도로 움직여 경계선이 없음. 사진은 아주 먼 곳(지평선 바로 아래)에서만, 흐린 색으로 섞고, 지평선 위로 올라가며 서서히 또렷해짐 (또렷한 사진이 갑자기 시작되면 줄처럼 보임)
 vec3 far=pano(d),low=mix(panoL(normalize(vec3(d.x,-.10,d.z)),${LITE?'6.':'7.'}),panoL(vec3(0.,-.17,-1.)*.986,${LITE?'7.':'8.'}),.6);
 vec3 c=t/lin(textureLod(tG,vec2(.5),10.).rgb)*low*big*(1.+ws*(.10+.12*wv));
 ${ter?`{vec3 n=normalize(nn);vec2 m=q-vec2(0.,30.);
#define L(p,l) lin(texture(tSo,vec3(p,l)).rgb)
  vec3 aw=pow(abs(n),vec3(4.));aw/=aw.x+aw.y+aw.z;float rg=ns(q*.9)*.6+ns(q*3.1)*.4,sl=smoothstep(.93,.74,n.y);
  vec3 a0=mix(L(q/3.1,0.),L(M*q/7.7+.2,0.),.4),a1=mix(L(q/15.,1.),L(M*q/6.1,1.),.35),a4=L(M*q/4.3,4.)*vec3(1.75,1.42,1.12);                                       // 흙덩이 섞인 흙, 다져진 마당, 젖은 진흙
  float wx=dot(m,normalize(vec2(-n.z,n.x)+1e-4));vec3 a2=L(vec2(q.y,w.y*1.25)/4.6,2.)*aw.x+L(vec2(q.x,w.y*1.25)/4.6,2.)*aw.z+L(q/4.6,2.)*aw.y;       // 깎인 벽: 옆에서 본 흙
  float hL=dot(a0,vec3(.33))*5.;vec3 so=mix(a1*1.15,a0*.95,clamp(smoothstep(.35,.75,ns(q*.21+5.))*.8+sl*.6,0.,1.));
  float ly=w.y-uG+(ns(q*.25)-.5)*.9;a2*=mix(vec3(1.25,1.05,.86),vec3(.86,.88,.92),smoothstep(-.25,.25,sin(ly*3.4)+.6*sin(ly*8.3+1.)));a2*=.80+.45*smoothstep(.3,.8,ns(vec2(wx*1.7,w.y*.16)));                 // 흙 층과 빗물 골
  a2=mix(vec3(dot(a2,vec3(.33))),a2,.62)*vec3(1.12,1.,.92);a2=mix(a2*1.55,a0*1.05,.42+.25*ns(q*.8));so=mix(so,a2,sl*.85*(1.-clamp(mk.y,0.,1.)));so*=mix(vec3(1.),vec3(1.06,1.,.90),.5);so=mix(so,a4*1.5,smoothstep(.56,.78,ns(q*.13+40.))*.7*(1.-sl));
  vec3 gv=mix(L(q/2.3,5.)*.72,L(q/6.3,3.)*.80,.45);float gm=smoothstep(.36,.60,clamp(mk.y*1.15,0.,1.)+(rg-.5)*.5);so=mix(so,gv,gm*.92);
  float ru=exp(-pow(abs(abs(rd)-.92)/.24,2.))*(.6+.6*ns(q*1.7));so=mix(so,a4*1.05,ru*.62);so*=1.-.16*ru;
  float td=smoothstep(.30,.62,ns(vec2(rd*6.,0.)+q*vec2(.2,.2)));so*=1.-.10*td*step(abs(rd),2.4);
  float dm=smoothstep(.40,.56,mk.x+(rg-.5)*.50+(hL-.5)*.16);c*=mix(vec3(1.),vec3(1.12,1.0,.78),smoothstep(.35,.8,ns(q*.13+11.)));c=mix(c,c*vec3(1.05,.86,.62),smoothstep(.12,.42,mk.x)*(1.-dm)*.7);
  float hb=dot(so,vec3(.33))*3.2*dm;vec3 px=dFdx(w),py=dFdy(w),r1=cross(py,n),r2=cross(n,px);float dt=dot(px,r1);vec3 gr=(dFdx(hb)*r1+dFdy(hb)*r2)*sign(dt)/max(abs(dt),1e-5);vec3 nb=normalize(n-gr*.085*min(1.,7./max(length(gr),1e-3))*(1.-smoothstep(25.,110.,r)));     // 사진의 결로 울퉁불퉁하게
  float wp=smoothstep(.968,.990,n.y)*dm*smoothstep(.62,.67,ns(q*.23+70.)*.75+ns(q*.9)*.25+ru*.10),wd=smoothstep(.50,.66,ns(q*.23+70.)*.75+ns(q*.9)*.25+ru*.12)*dm*smoothstep(.95,.99,n.y);so*=1.-.45*wd;          // 물웅덩이와 젖은 둘레
  c=mix(c,so*1.45,dm);
  float li=max(dot(nb,uSun),0.)/uSun.y;c*=(.34*mk.w*(.7+.3*n.y)+.66*li*mk.z)*mix(.70,1.,mk.w);
  if(wp>0.){vec3 R1=reflect(d,normalize(vec3((ns(q*3.+uT*.5)-.5)*.03,1.,(ns(q*3.3-uT*.45)-.5)*.03)));float f1=.05+.95*pow(1.-max(-d.y,0.),5.);c=mix(c,c*.45+panoL(normalize(vec3(R1.x,max(R1.y,.03),R1.z)),1.5)*f1,wp);c+=vec3(1.,.95,.85)*pow(max(dot(R1,normalize(uSun)),0.),700.)*wp*mk.z*3.;}
  for(int i=0;i<4;i++){vec2 g=m-(i==0?vec2(-9.,-4.):i==1?vec2(9.5,-27.):i==2?vec2(-22.5,14.):vec2(21.,24.));if(max(abs(g.x),abs(g.y))<.75){float e=step(0.,g.x*g.y);c=mix(vec3(.66),vec3(.025),e)*(.35+.65*max(dot(n,uSun),0.)/uSun.y*mk.z);}}      // 지상 기준점(측량 표식)
 }`:''} ${K.far?`{float fr=smoothstep(45.,260.,length(w.xz));if(fr>0.){vec2 e=q+(vec2(ns(q*.004),ns(q*.004+9.))-.5)*60.;e=mat2(.94,.342,-.342,.94)*e;vec2 cs=vec2(210.,118.);e.x+=cs.x*.5*mod(floor(e.y/cs.y),2.);vec2 ci=floor(e/cs),cf=fract(e/cs);float h1=hs(ci+3.1),h2=hs(ci+17.7);
  vec3 lm=vec3(dot(c,vec3(.3,.6,.1)));vec3 tint=h1<.52?mix(c,c*vec3(.86,1.02,.80),h2):h1<.74?mix(c,lm*vec3(1.35,1.18,.62),.55+.3*h2):h1<.88?lm*vec3(1.30,1.02,.74)*(.85+.35*h2):c*vec3(.66,.84,.62);
  float rw=.5+.5*sin(e.x*(1.3+h2));tint*=.93+.14*rw*(1.-smoothstep(160.,420.,r));vec2 b=min(cf,1.-cf)*cs;float bw=fwidth(b.y)+.5,ed=min(b.x,b.y);tint*=mix(.62,1.,smoothstep(.8,.8+3.*bw,ed));c=mix(c,tint,fr*.85);
  c*=1.-.16*smoothstep(.55,.72,ns(q*.0023+vec2(uT*.004,0.)));}                                            // 멀리는 밭과 밭 사이 둑, 구름 그늘
  vec3 hz=panoL(normalize(vec3(d.x,.03,d.z)),${LITE?'5.':'6.'});c=mix(c,hz*vec3(.95,1.05,1.12),(1.-exp(-r*.00065))*.55);}c=mix(c,far,smoothstep(.0215,.0170,-d.y));`:'c=mix(c,far,smoothstep(.062,.010,-d.y));'}      // 먼 땅은 사진 속 들판으로 천천히 넘어감 (흐리게 하지 않음: 뿌연 띠로 보여 거슬린다고 함)
 float s=shade(w);${K.solar?'float ps=solSh(q,uSun);s=max(s,ps);c*=1.-.22*solU(q);':K.plant?'s=max(s,1.-psh(vec3(q.x,w.y-uG,q.y-30.)));{vec2 z=q-vec2(0.,30.)+vec2(uT*1.6,uT*1.1);s=max(s,.45*smoothstep(.40,.66,ns(z*.013)*.7+ns(z*.034)*.3)*(1.-smoothstep(150.,400.,r)));}':''}c*=1.-s*vec3(.74,.70,.62);
 ${ter?`if(uFx.x>.5){float g1=dot(t,vec3(.33)),l1=max(dot(normalize(nn),uSun),0.)*mk.z;gl_FragColor=vec4(vec3(mix(.27,.38,smoothstep(.3,.6,mk.x))+l1*.20+g1*.25-.10*s-.10*smoothstep(60.,260.,r)),1.);return;}c=lidar(c,q,w,(w.y-uG+2.8)/11.5);c=shots(c,q);`:K.ter||K.plant?`if(uFx.x>.5){gl_FragColor=vec4(vec3(.40+dot(t,vec3(.33))*.25-.10*smoothstep(60.,260.,r)),1.);return;}c=lidar(c,q,w,${K.plant?'.05+.05*ns(q*.4)':'.24'});c=shots(c,q);`:K.solar?`if(uFx.x>.5){float g0=dot(t,vec3(.33));gl_FragColor=vec4(vec3(mix(.36,.20,s)+g0*.35+.05*(big-1.)-.10*smoothstep(60.,260.,r)),1.);return;}c=lidar(c,q,w,.05+.16*ns(q*.35)+.05*ns(q*2.));c=shots(c,q);`:''}${K.plant?'{vec3 c0=c;c=nite(c,w);if(uFx.y>.01&&r<170.)c+=c0*lamps(vec3(q.x,0.,q.y-30.),vec3(0.,1.,0.))*uFx.y;}':'c=nite(c,w);'}gl_FragColor=vec4(unt(c),${K.far?'1.':'1.-smoothstep(250.,400.,dr)'});`+OUT+'}' });
  const gr=new T.Mesh(new T.CircleGeometry(K.far?2600:420,64).rotateX(-Math.PI/2),gm(0));
  gr.position.y=gy; gr.renderOrder=-9; GR=gr; gr.frustumCulled=false; g.add(gr);
  const trees=async tr=>{
    const B=await treeGeo(); B.setAttribute('o',new T.InstancedBufferAttribute(new Float32Array(tr.flatMap(t=>t.slice(0,3))),3)); B.setAttribute('r',new T.InstancedBufferAttribute(new Float32Array(tr.flatMap(t=>t.slice(3))),2)); B.instanceCount=tr.length;
    const b=new T.Mesh(B,new T.ShaderMaterial({ side:2, alphaToCoverage:true, uniforms:{...U,tB:{value:await ld('p_bough')}}, vertexShader:`attribute vec3 o;attribute vec2 r,a;uniform float uX,uD,uG;varying vec3 w,nn;varying vec2 u,ao;varying float tn;void main(){float H=5.+2.2*r.y,an=r.x*6.2832,cs=cos(an),sn=sin(an);mat2 M=mat2(cs,-sn,sn,cs);vec3 p=position*H;p.xz=M*p.xz*(.9+.25*fract(r.x*7.));w=o+vec3(-uX,uG-.10,30.-uD)+p;nn=normal;nn.xz=M*nn.xz;u=uv;ao=a;tn=r.y;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
      fragmentShader:'varying vec3 w,nn;varying vec2 u,ao;varying float tn;uniform sampler2D tB;uniform float uX,uD,uG;'+INV+PANO+SHADE+FXN+FXG(K)+(K.plant?PSH:'')+`void main(){`+BOUGH+`
 vec3 v=w-cameraPosition;float r=length(v);v/=r;c*=1.-shade(w)*.5;${K.plant?'c*=.42+.58*psh(vec3(w.x+uX,w.y-uG,w.z+uD-30.));':''}
 vec3 hz=panoL(normalize(vec3(v.x,.012,v.z)),5.);c=mix(c,hz,(1.-exp(-r*r*.000055))*.55);if(uFx.x>.5){gl_FragColor=vec4(vec3(.20+.06*ao.y+.10*c.g),a);return;}c=lidar(c,u.x<0.?vec2(ao.x*9.,w.y):u*vec2(3.6,1.7)+floor(w.y*3.),w,(w.y-uG+2.8)/11.5);gl_FragColor=vec4(unt(nite(c,w)),a);`+OUT+'}' })); b.frustumCulled=false; b.renderOrder=-7; g.add(b);
  };
  if(TR) {                                  // 지형 측량: 계산해 둔 땅 + 둘레의 나무
    const G=new T.BufferGeometry(), A=(n,a,k)=>G.setAttribute(n,new T.BufferAttribute(a,k)); A('position',TR.po,3); A('normal',TR.no,3); A('mk0',TR.mk,4); A('rd0',TR.rd,1); G.setIndex(new T.BufferAttribute(TR.ix,1)); const m=new T.Mesh(G,gm(1)); m.frustumCulled=false; m.renderOrder=-8; g.add(m);
    await trees(TR.tr);
  }
  if(K.plant) {
    // 사진 질감(폴리헤이븐): 콘크리트 거푸집, 얼룩진 콘크리트, 아스팔트, 자갈, 녹, 칠한 철판 을 세로로 이어 붙인 그림 한 장을 층으로 나눠 씀. 값은 평균 밝기로 나눈 비율(가운데 = 1)
    U.tM={value:await layers('p_mat')};
    PL=(await import('./plant.js'+VER)).makePlant(LITE); const G=new T.BufferGeometry(), A=(n,a,k)=>G.setAttribute(n,new T.BufferAttribute(a,k)); A('position',PL.po,3); A('normal',PL.no,3); A('uv',PL.uv,2); A('co',PL.co,3); A('kh',PL.kh,2); G.setIndex(new T.BufferAttribute(PL.ix,1));
    { const s1=new T.Vector3(0,1,0).cross(sun).normalize(), s2=sun.clone().cross(s1), n=LITE?1024:2048, rt=new T.WebGLRenderTarget(n,n,{type:T.HalfFloatType,format:T.RedFormat,minFilter:T.NearestFilter,magFilter:T.NearestFilter}); U.uS1={value:s1}; U.uS2={value:s2}; U.tSh={value:rt.texture};      // 해 쪽에서 본 깊이
      const S=new T.Scene(), m=new T.Mesh(G,new T.ShaderMaterial({ side:2, uniforms:U, vertexShader:`uniform vec3 uS1,uS2,uSun;varying float z;void main(){vec3 m=position-vec3(${SHC.join()});vec3 q=vec3(dot(m,uS1),dot(m,uS2),dot(m,uSun))/${SHR}.;z=q.z;gl_Position=vec4(q.xy,-q.z*.9,1.);}`, fragmentShader:'varying float z;void main(){gl_FragColor=vec4(z,0.,0.,1.);}' })); m.frustumCulled=false; S.add(m); { const p=[],ix=[]; for(const [x,y,z,,b] of PL.tr){ const H=5+2.2*b, i=p.length/3; p.push(x,y+H*.97,z); for(let j=0;j<7;j++){ const e=j/7*6.2832, q=H*(j%2?.20:.155); p.push(x+Math.cos(e)*q,y+H*.09,z+Math.sin(e)*q); ix.push(i,i+1+j,i+1+(j+1)%7); } } const C=new T.BufferGeometry(); C.setAttribute('position',new T.Float32BufferAttribute(p,3)); C.setIndex(ix); const c=new T.Mesh(C,m.material); c.frustumCulled=false; S.add(c); }      // 나무 그림자
      const o=R.getRenderTarget(), cc=R.getClearColor(new T.Color()), ca=R.getClearAlpha(); R.setRenderTarget(rt); R.setClearColor(new T.Color(-9,0,0),1); R.clear(); R.render(S,new T.Camera()); R.setRenderTarget(o); R.setClearColor(cc,ca); m.material.dispose(); }
    const m=new T.Mesh(G,new T.ShaderMaterial({ side:2, uniforms:U, vertexShader:'attribute vec3 co;attribute vec2 kh;uniform float uX,uD,uG;varying vec3 w,nn,cl,mp;varying vec2 u;flat varying float k;varying float ht;void main(){mp=position;w=position+vec3(-uX,uG,30.-uD);nn=normal;u=uv;cl=co;k=kh.x;ht=kh.y;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
      fragmentShader:'varying vec3 w,nn,cl,mp;varying vec2 u;flat varying float k;varying float ht;uniform float uX,uD,uG;'+INV+PANO+SHADE+FXN+FXG(K)+PSH+LMF+`float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}float fb(vec2 p){return ns(p)*.5+ns(p*2.03+7.)*.3+ns(p*4.1+3.)*.2;}
float ln(float x,float p,float t,float f){float d=abs(mod(x+p*.5,p)-p*.5);return clamp((t-d)/max(f,1e-4)+.5,0.,1.)*min(1.,2.*t/max(f,1e-4)+step(f,2.*t));}
uniform highp sampler2DArray tM;uniform float uT;vec3 mt(vec2 p,float l){return texture(tM,vec3(p,l)).rgb*2.;}vec3 m2(vec2 p,float l){vec3 a=mt(p,l),b=mt(p.yx*.37+.31,l);a=a*.62+b*.38;return a*a;}      // 두 크기로 겹쳐 같은 무늬가 되풀이돼 보이지 않게
float run(vec2 u,float a){return smoothstep(a,1.,ns(vec2(u.x*1.9,u.y*.045+3.)))*(.45+.55*ns(vec2(u.x*7.,u.y*.30)));}      // 빗물이 흘러내린 자국
void main(){vec3 v=w-cameraPosition;float r=length(v);v/=r;vec3 n=normalize(nn);if(dot(n,v)>0.&&k<6.5)n=-n;vec2 f=fwidth(u);float hb=0.,wet=0.;vec3 RU=vec3(.175,.072,.030);float s=max(shade(w),1.-psh(mp+n*.10)),det=1.-smoothstep(30.,120.,r);vec3 c=cl;float gl=0.,rb=0.,sp=0.;
 if(k<.5){float a=fb(u*vec2(.35,.22));vec3 t=m2(u/5.2,0.),t2=m2(u/7.3+.2,1.);c*=(.80+.26*a)*mix(t,t2,.35);hb=t.g;c*=1.-.16*ln(u.y,1.5,.035,f.y)-.08*ln(u.x,2.4,.03,f.x);
  float st=run(u,.42),tp=smoothstep(.35,.75,fb(vec2(u.x*.23,u.y*.03+5.)));c=mix(c,c*vec3(.50,.485,.45),st*.62*(.35+.65*tp));c=mix(c,vec3(.62,.60,.56)*t.g,run(u+vec2(31.,9.),.66)*.35);                         // 검은 물때와 하얀 석회 자국
  c=mix(c,c*vec3(.60,.66,.50),smoothstep(5.,0.,mp.y)*smoothstep(.35,.7,ns(u*vec2(.5,.9))));}
 else if(k<1.5){float p=.333,x=u.x/p*6.2832,fd=1.-smoothstep(.25,.9,f.x/p*2.);rb=cos(x)*fd;vec3 t=m2(u/2.6,5.);c*=mix(vec3(1.),vec3(t.g),.55)*(.90+.16*fb(vec2(u.x*.7,u.y*.10)));c*=1.-.16*smoothstep(-.2,-1.,sin(x))*fd;float sm=ln(u.y,3.1,.02,f.y);c*=1.-.22*sm;
  float ys=mod(u.y,3.1),ru=mt(u/2.2,4.).r*.5,dr=smoothstep(.52,.86,ns(vec2(u.x*2.3,floor(u.y/3.1)*7.)))*smoothstep(0.,2.9,ys);c=mix(c,RU*(.7+.6*t.g),clamp(dr*(.20+.75*ru)*.62+smoothstep(.55,1.,ru)*smoothstep(1.8,.2,mp.y)*.7,0.,1.));      // 이음매 아래로 흘러내린 녹물
  c*=1.-.30*smoothstep(1.7,0.,mp.y-.9)*(.4+.6*ns(u*1.7));c*=1.-.16*run(u+4.,.45);sp=.14;}
 else if(k<2.5){vec3 t=m2(u/4.4,1.);c*=(.76+.36*fb(u*.45))*mix(vec3(1.),t,.8);hb=t.g*.6;c*=1.-.14*ln(u.x,1.05,.025,f.x);float w1=smoothstep(.52,.70,fb(u*.21+4.));c=mix(c,c*.50,w1);wet=smoothstep(.66,.70,fb(u*.21+4.))*.8;c=mix(c,RU*.9,mt(u/3.1,4.).r*.5*smoothstep(.62,.85,ns(u*.35+20.))*.42);}
 else if(k<3.5){float ru=mt(u/1.3+mp.y*.13,4.).r*.5;c*=(.84+.26*ns(u*3.));c=mix(c,RU,ru*smoothstep(.45,.75,ns(u*.8+mp.y*.4))*.65);sp=.14;}
 else if(k<4.5){gl=1.;float e=max(ln(u.x,1.2,.045,f.x),0.);c=mix(vec3(.018,.024,.028),vec3(.42,.43,.43),e);gl*=1.-e;}
 else if(k<5.5){vec3 t=m2(u/1.7,5.);c*=(.90+.16*fb(u*1.3))*mix(vec3(1.),vec3(t.g),.6);c=mix(c,RU,mt(u/.9,4.).r*.5*smoothstep(.62,.80,ns(u*1.3+2.))*.6);sp=.10;}
 else if(k<7.5){vec3 t=mix(m2(u/5.7,1.),m2(u/3.3,0.).ggg,.35);c=vec3(.335,.325,.300)*(.74+.40*fb(u*.33))*t;hb=t.g;c*=1.-.30*max(ln(u.x,6.,.035,f.x),ln(u.y,6.,.035,f.y));float o1=fb(u*.12+3.);c=mix(c,c*vec3(.60,.57,.52),smoothstep(.52,.76,o1)*.8);
  c*=1.-.55*smoothstep(.80,.95,ns(u*.55+50.))*ns(u*2.1);wet=smoothstep(.60,.635,fb(u*.115+27.));c*=1.-.40*smoothstep(.54,.61,fb(u*.115+27.));}
 else if(k<8.5){vec3 t=m2(u/4.8,2.);c=vec3(.088,.089,.092)*(.76+.40*fb(u*.5))*mix(vec3(1.),t,1.15);hb=t.g;c*=1.-.28*smoothstep(.62,.64,fb(u*vec2(.16,.22)+11.));float wk=exp(-pow(abs(abs(mod(u.x+30.,3.4)-1.7)-.85)/.28,2.));c*=1.+.22*wk*ns(u*vec2(.7,.15));wet=smoothstep(.605,.635,fb(u*.16+60.));c*=1.-.45*smoothstep(.55,.61,fb(u*.16+60.));}
 else if(k<9.5){vec3 t=m2(u/2.1,3.);c=vec3(.31,.295,.265)*(.72+.44*fb(u*.6))*t;hb=t.g;}
 else if(k<10.5){float b=fb(vec2(u.x*1.2,u.y*.09)+2.);vec3 t=m2(u/4.1,1.);c*=(.74+.38*b)*mix(vec3(1.),vec3(t.g),.7);c=mix(c,vec3(.36,.34,.31)*t,smoothstep(.60,.72,fb(u*.9)*.7+t.r*.18)*.75);c*=1.-.45*run(u,.45);sp=.06;}
 else{vec3 t=m2(u/2.9,5.);c*=(.88+.16*fb(vec2(u.x*.8,u.y*.12)))*mix(vec3(1.),vec3(t.g),.5);c*=1.-.14*max(ln(u.y,2.4,.02,f.y),ln(u.x,3.6,.02,f.x));float ru=mt(u/2.4,4.).r*.5;c=mix(c,RU,clamp(run(u+8.,.55)*(.15+ru)*.55,0.,1.));c*=1.-.25*run(u,.5);sp=.12;}
 vec3 nb=n;if(rb!=0.){vec3 tg=normalize(vec3(n.z,0.,-n.x)+1e-4);nb=normalize(n+tg*rb*.42);}
 if(hb>0.){vec3 dx=dFdx(w),dy=dFdy(w);float hx=dFdx(hb),hy=dFdy(hb);vec3 r1=cross(dy,n),r2=cross(n,dx);float dt=dot(dx,r1);vec3 gr=(hx*r1+hy*r2)*sign(dt)/max(abs(dt),1e-5);nb=normalize(nb-gr*.030*det*(1.-wet)*min(1.,18./max(length(gr),1e-3)));}      // 사진의 밝고 어두운 결을 울퉁불퉁한 면으로 씀
 wet*=step(.9,n.y);
 float cs=smoothstep(.40,.66,ns((mp.xz+vec2(uT*1.6,uT*1.1))*.013)*.7+ns((mp.xz+vec2(uT*1.6,uT*1.1))*.034)*.3);      // 천천히 지나가는 구름 그늘
 float lit=max(dot(nb,uSun),0.)*(1.-s)*(1.-.50*cs),up=n.y*.5+.5,ao=k<6.5?mix(.62,1.,smoothstep(0.,2.2,mp.y)):1.;vec3 am=mix(vec3(.20,.20,.18),vec3(.34,.40,.48),up)*ao;c*=am+vec3(1.10,1.03,.90)*lit;
 vec3 Rr=reflect(v,nb);float fr=pow(1.-max(dot(-v,n),0.),5.);vec3 sk=panoL(normalize(vec3(Rr.x,max(Rr.y,.03),Rr.z)),${LITE?'3.':'4.'});c+=sk*(gl*(.10+.80*fr)+sp*(.10+.5*fr))*ao;if(wet>0.){vec3 R1=reflect(v,normalize(n+.012*vec3(ns(u*3.+uT*.7)-.5,0.,ns(u*3.-uT*.6+9.)-.5)));vec3 s1=panoL(normalize(vec3(R1.x,max(R1.y,.02),R1.z)),1.5);float f1=.04+.96*fr;c=mix(c,c*.55+s1*f1,wet);c+=vec3(1.,.95,.85)*pow(max(dot(R1,normalize(uSun)),0.),900.)*wet*(1.-s)*3.;}float g=max(dot(Rr,normalize(uSun)),0.);c+=vec3(1.,.95,.85)*(pow(g,300.)*gl*1.2+pow(g,28.)*sp*.5)*(1.-s);
 vec3 hz=panoL(normalize(vec3(v.x,.012,v.z)),${LITE?'4.':'5.'});c=mix(c,hz,(1.-exp(-r*r*.000040))*.60);if(uFx.x>.5){gl_FragColor=vec4(vec3(ht+.05*lit+.03*fb(u)-.05*smoothstep(60.,200.,r)),1.);return;}
 vec2 q=k>6.5&&k<9.5?mp.xz+vec2(0.,30.):abs(n.y)>.7?mp.xz+vec2(0.,30.):vec2(abs(n.x)>abs(n.z)?mp.z:mp.x,mp.y*1.1);c=lidar(c,q,w,mp.y/40.+.05);if(n.y>.5)c=shots(c,mp.xz+vec2(0.,30.));{vec3 c0=c;c=nite(c,w);if(uFx.y>.01){c+=c0*lamps(mp,n)*uFx.y;
  if(k>3.5&&k<4.5){vec2 wi=vec2(mp.z>0.?(abs(n.x)>.5?floor((mp.z-2.05)/3.5):floor((mp.x+17.5)/3.)):floor(u.x/2.4)+40.,step(3.7,mp.y)+step(8.,mp.y))+floor(n.xz*1.4+.5)*17.;float h1=hs(wi),on=step(.24,h1),cy=fract(mp.y/3.3);vec3 wc=mix(vec3(1.,.66,.32),vec3(.80,.92,1.),step(.80,hs(wi+4.)));c+=wc*gl*on*(.55+.75*hs(wi+8.))*(.75+.5*ns(u*vec2(1.7,2.3)+h1*40.))*uFx.y;}}}
 gl_FragColor=vec4(unt(c),1.);`+OUT+'}' })); m.frustumCulled=false; m.renderOrder=-8; g.add(m);
    // 전선: 화면에서 늘 한 점 이상 굵기로
    { const P=[],D=[],S=[],I=[],n=LITE?8:16; for(const [a,b,sg] of PL.wire){ let p=-1; for(let i=0;i<=n;i++){ const f=i/n, y=t=>a[1]+(b[1]-a[1])*t-4*sg*t*(1-t), d=[b[0]-a[0],y(Math.min(1,f+.02))-y(Math.max(0,f-.02)),b[2]-a[2]], l=f>0&&f<1?.04:.02; for(const e of [-1,1]){ P.push(a[0]+(b[0]-a[0])*f,y(f),a[2]+(b[2]-a[2])*f); D.push(d[0]*l,d[1],d[2]*l); S.push(e); } const q=P.length/3-2; if(p>=0) I.push(p,p+1,q,p+1,q+1,q); p=q; } }
      const W=new T.BufferGeometry(); W.setAttribute('position',new T.Float32BufferAttribute(P,3)); W.setAttribute('d',new T.Float32BufferAttribute(D,3)); W.setAttribute('e',new T.Float32BufferAttribute(S,1)); W.setIndex(I); U.uVp={value:new T.Vector2(1500,850)}; const w=new T.Mesh(W,new T.ShaderMaterial({ side:2, transparent:true, depthWrite:false, uniforms:U, vertexShader:'attribute vec3 d;attribute float e;uniform float uX,uD,uG;uniform vec2 uVp;varying vec3 w;varying float a,x;void main(){w=position+vec3(-uX,uG,30.-uD);mat4 M=projectionMatrix*viewMatrix;vec4 p=M*vec4(w,1.),q=M*vec4(w+normalize(d)*.3,1.);vec2 t=normalize((q.xy/q.w-p.xy/p.w)*uVp+1e-5);float px=.045*projectionMatrix[1][1]*uVp.y*.5/max(p.w,.1),W=max(px,1.7);a=min(1.,px/W+.12);x=e;p.xy+=vec2(-t.y,t.x)*e*W/uVp*p.w;gl_Position=p.w<.2?vec4(2.,2.,2.,1.):p;}',
        fragmentShader:'varying vec3 w;varying float a,x;'+INV+FXN+'void main(){float r=length(w-cameraPosition);if(uFx.x>.5){gl_FragColor=vec4(vec3(.42),a);return;}gl_FragColor=vec4(unt(nite(vec3(.055,.058,.062),w)),a*(1.-x*x*.6)*mix(1.,.45,smoothstep(40.,160.,r)));'+OUT+'}' })); w.frustumCulled=false; w.renderOrder=1; g.add(w); }
    // 냉각탑의 흰 김과 굴뚝의 옅은 김
    { const tS=await ld('d_smoke',1), n=LITE?16:30, o=[], r=[]; let q=17; const Rn=()=>(q=(q*16807)%2147483647)/2147483647; PL.steam.forEach(s=>{ const k=s[3]>4?n:n*.6|0; for(let i=0;i<k;i++){ o.push(...s); r.push((i+Rn()*.6)/k,Rn(),Rn(),Rn()); } }); const G=new T.InstancedBufferGeometry(); G.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3)); G.setIndex([0,1,2,1,3,2]); G.setAttribute('o',new T.InstancedBufferAttribute(new Float32Array(o),4)); G.setAttribute('r',new T.InstancedBufferAttribute(new Float32Array(r),4)); G.instanceCount=o.length/4;
      const m=new T.Mesh(G,new T.ShaderMaterial({ transparent:true, depthWrite:false, uniforms:{...U,tS:{value:tS}}, vertexShader:`attribute vec4 o,r;uniform float uX,uD,uG,uT;varying vec2 u,v;varying float a,q;varying vec3 w;void main(){float R=o.w,b=step(4.,R);q=fract(r.x+uT*mix(.060,.022,b));float k=pow(q,.8),an=r.y*6.2832;vec3 p=o.xyz+vec3(-uX,uG,30.-uD);p.y+=mix(-1.5,-3.,b)+k*mix(11.,27.,b);float sp=R*sqrt(r.z)*.62*(1.-.35*smoothstep(0.,.2,q))*(1.+1.1*k);p.xz+=vec2(cos(an),sin(an))*sp;p.xz+=vec2(.55,-.84)*k*k*mix(15.,25.,b)+vec2(sin(uT*.13+r.w*6.),cos(uT*.11+r.y*6.))*1.2*k*b;
 float s=mix(R*.62,R*1.55+3.*k,k)*(.75+.5*r.w),t=(r.y-.5)*5.+uT*(r.z-.5)*.10;vec2 d=vec2(position.x*cos(t)-position.y*sin(t),position.x*sin(t)+position.y*cos(t));vec4 e=viewMatrix*vec4(p,1.);e.xy+=d*s;v=d;w=p;u=(position.xy*.5+.5+vec2(step(.5,r.z),step(.5,r.y)))*.5;a=smoothstep(0.,.07,q)*pow(1.-q,1.3)*mix(.34,.62,b)*smoothstep(2.,9.,-e.z);gl_Position=projectionMatrix*e;}`,
        fragmentShader:'varying vec2 u,v;varying float a,q;varying vec3 w;uniform sampler2D tS;'+INV+FXN+`void main(){float t=texture2D(tS,u).r,A=smoothstep(.04,.80,t)*a*smoothstep(1.,.45,length(v));if(A<.004)discard;if(uFx.x>.5){gl_FragColor=vec4(vec3(.62-.25*q),A*.6);return;}float l=clamp(.52+.34*v.y+.22*v.x,0.,1.);vec3 c=mix(vec3(.40,.45,.52),vec3(.93,.92,.89),l*(.45+.75*t));gl_FragColor=vec4(unt(nite(c,w)),A);`+OUT+'}' })); m.frustumCulled=false; m.renderOrder=2; g.add(m); }
    // 항공 장애등: 천천히 깜빡이는 빨간 불
    { const G=new T.InstancedBufferGeometry(); G.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3)); G.setIndex([0,1,2,1,3,2]); G.setAttribute('o',new T.InstancedBufferAttribute(new Float32Array(PL.lamp.map(p=>[...p,0]).concat(LMP.map(p=>[p[0],8.2,p[1],1])).flat()),4)); G.instanceCount=PL.lamp.length+LMP.length; const m=new T.Mesh(G,new T.ShaderMaterial({ transparent:true, depthWrite:false, blending:T.AdditiveBlending, uniforms:U, vertexShader:'attribute vec4 o;uniform float uX,uD,uG;varying vec2 u;varying float y;void main(){u=position.xy;y=o.w;vec4 e=viewMatrix*vec4(o.xyz+vec3(-uX,uG,30.-uD),1.);e.xy+=u*max(o.w>.5?1.5:.55,-e.z*.007);e.z+=.6;gl_Position=projectionMatrix*e;}', fragmentShader:'varying vec2 u;varying float y;uniform float uT;uniform vec4 uFx;void main(){float d=length(u),b=.12+.88*smoothstep(.2,.9,sin(uT*2.2)*.5+.5);if(uFx.x>.5)discard;if(y>.5){if(uFx.y<.01)discard;gl_FragColor=vec4(vec3(1.5,1.02,.55)*(exp(-d*d*70.)*2.+exp(-d*d*6.)*.20)*smoothstep(1.,.7,d)*uFx.y,1.);}else gl_FragColor=vec4(vec3(2.4,.10,.05)*(exp(-d*d*26.)*1.6+exp(-d*d*5.)*.22*(1.+2.*uFx.y))*smoothstep(1.,.7,d)*b,1.);'+OUT+'}' })); m.frustumCulled=false; m.renderOrder=3; g.add(m); }
    await trees(PL.tr);
  }
  if(K.solar) {                             // 패널 표: 모듈(1.14 x 1.94 m) 두 줄 x 20장 + 알루미늄 테 + 받침 기둥. 한 덩어리를 자리마다 되풀이해 그림
    const [sp,sl,sg]=K.solar, PO=[], NO=[], UV=[], KD=[], IX=[], cs=Math.cos(PN.t), sn=Math.sin(PN.t), W2=PN.w/2, L2=sl/2;
    const tf=(a,b,z)=>[a*cs+b*sn, PN.h-a*sn+b*cs, z], tn=(a,b,z)=>[a*cs+b*sn, -a*sn+b*cs, z];       // a = 패널 면을 따라(해 쪽 +), b = 면에서 위로
    const quad=(v,n,u,k)=>{ const i=PO.length/3; v.forEach((q,j)=>{ PO.push(...q); NO.push(...n); UV.push(...(u?u[j]:[0,0])); KD.push(k); }); IX.push(i,i+1,i+2,i,i+2,i+3); };
    const box=(f,nf,x0,x1,y0,y1,z0,z1,k)=>{ const c=(x,y,z)=>f(x,y,z); quad([c(x0,y1,z0),c(x0,y1,z1),c(x1,y1,z1),c(x1,y1,z0)],nf(0,1,0),0,k); quad([c(x0,y0,z0),c(x1,y0,z0),c(x1,y0,z1),c(x0,y0,z1)],nf(0,-1,0),0,k); quad([c(x1,y0,z0),c(x1,y1,z0),c(x1,y1,z1),c(x1,y0,z1)],nf(1,0,0),0,k); quad([c(x0,y0,z0),c(x0,y0,z1),c(x0,y1,z1),c(x0,y1,z0)],nf(-1,0,0),0,k); quad([c(x0,y0,z1),c(x1,y0,z1),c(x1,y1,z1),c(x0,y1,z1)],nf(0,0,1),0,k); quad([c(x0,y0,z0),c(x0,y1,z0),c(x1,y1,z0),c(x1,y0,z0)],nf(0,0,-1),0,k); };
    const id=(x,y,z)=>[x,y,z];
    quad([tf(-W2,.02,-L2),tf(-W2,.02,L2),tf(W2,.02,L2),tf(W2,.02,-L2)],tn(0,1,0),[[0,0],[0,sl],[PN.w,sl],[PN.w,0]],1); box(tf,tn,-W2,W2,-.02,.018,-L2,L2,0);
    for(const a of [-1.45,-.5,.5,1.45]) box(tf,tn,a-.03,a+.03,-.10,-.02,-L2+.1,L2-.1,0);
    for(let i=0;i<6;i++){ const z=-L2+1.6+i*(sl-3.2)/5; box(tf,tn,-1.75,1.75,-.20,-.10,z-.035,z+.035,0); for(const x of [-1.15,1.15]) box(id,id,x-.05,x+.05,-.05,PN.h-x*Math.tan(PN.t)-.18,z-.05,z+.05,0); }
    const o=[]; for(let i=0;i<2*PN.X/sp;i++) for(let j=0;j<2*PN.M;j++) o.push((i+.5)*sp-PN.X, 30+(j+.5-PN.M)*(sl+sg));
    const G=new T.InstancedBufferGeometry(), A=(n,a,k)=>G.setAttribute(n,new T.Float32BufferAttribute(a,k)); A('position',PO,3); A('normal',NO,3); A('uv',UV,2); A('kd',KD,1); G.setIndex(IX); G.setAttribute('o',new T.InstancedBufferAttribute(new Float32Array(o),2)); G.instanceCount=o.length/2;
    const m=new T.Mesh(G,new T.ShaderMaterial({ side:2, uniforms:U, vertexShader:'attribute vec2 o;attribute float kd;uniform float uX,uD,uG;varying vec3 w,nn;varying vec2 u,id;varying float k;void main(){vec3 p=position+vec3(o.x-uX,uG,o.y-uD);w=p;nn=normal;u=uv;id=o;k=kd;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
      fragmentShader:'varying vec3 w,nn;varying vec2 u,id;varying float k;uniform float uX,uD,uG;'+INV+PANO+SHADE+FXN+FXG(K)+`float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ln(float x,float p,float t,float f){float d=abs(mod(x+p*.5,p)-p*.5);return clamp((t-d)/max(f,1e-4)+.5,0.,1.)*min(1.,2.*t/max(f,1e-4)+step(f,2.*t));}      // 폭 t 의 줄무늬, 멀면 평균 밝기로
void main(){vec3 v=w-cameraPosition;float r=length(v);v/=r;vec3 n=normalize(nn);if(!gl_FrontFacing)n=-n;float s=shade(w),lit=max(dot(n,uSun),0.)*(1.-s*.85);vec3 c;
 float th=.30+.10*lit;if(k>.5){vec2 f=fwidth(u),m=vec2(1.95,1.17),mi=floor(u.yx/m.yx).yx,q=vec2(mod(u.x,m.x),mod(u.y,m.y));float rn=hs(mi+id*.37);
  vec3 cell=mix(vec3(.0085,.0125,.026),vec3(.0120,.0175,.036),rn);cell*=.90+.2*hs(floor(q/vec2(.0965,.1917))+mi*7.);
  float gr=max(ln(q.x-.0125,.1925,.0028,f.x),ln(q.y-.012,.1917,.0028,f.y)),bb=ln(q.y-.012,.0192,.0007,f.y);c=mix(cell,vec3(.115,.13,.155),gr*.75)+vec3(.020,.022,.026)*bb;
  float e=max(ln(u.x,m.x,.022,f.x),ln(u.y,m.y,.020,f.y));c=c*(.42+.95*lit);c=mix(c,vec3(.36,.375,.39)*(.25+.75*lit),e);
  th=.47+.05*rn+.02*hs(floor(q/vec2(.0965,.1917))+mi*7.)-.10*s-.10*e;float bad=step(.972,hs(mi*1.7+id*.53+4.)),kind=hs(mi+id+9.);if(bad>.5){vec2 cc=floor(q/vec2(.1925,.1917)),bc=floor(vec2(kind*10.,fract(kind*37.)*6.));th=kind>.55?max(th,.86-.03*rn):max(th,mix(.60,1.05,exp(-dot(cc-bc,cc-bc)*.9)));th-=.12*e;}      // 고장 난 모듈: 한 장 전체 또는 셀 하나가 뜨거움
  vec3 R=reflect(v,n);float fr=.028+.97*pow(1.-max(dot(-v,n),0.),5.);vec3 sk=panoL(normalize(vec3(R.x,max(R.y,.03),R.z)),${LITE?'3.':'4.'});c+=sk*fr*.85*(1.-e*.5);float g=max(dot(R,normalize(uSun)),0.);c+=vec3(1.,.95,.85)*(pow(g,900.)*.9+pow(g,60.)*.05)*(1.-s);
 }else{c=vec3(.30,.31,.32)*(.20+.80*lit)*mix(.55,1.,step(0.,n.y));}
 vec3 hz=panoL(normalize(vec3(v.x,.012,v.z)),${LITE?'4.':'5.'});c=mix(c,hz,(1.-exp(-r*r*.000055))*.55);if(uFx.x>.5){gl_FragColor=vec4(vec3(th-.10*smoothstep(30.,120.,r)),1.);return;}vec2 qq=vec2(w.x+uX,w.z+uD);c=lidar(c,qq,w,.42+(w.y-uG)*.26);c=shots(c,qq);gl_FragColor=vec4(unt(nite(c,w)),1.);`+OUT+'}' })); m.frustumCulled=false; m.renderOrder=-7; g.add(m);
  }
  }
  // 기체를 비추는 해와 하늘
  const L=new T.DirectionalLight(new T.Color(...K.sunC),1); L.position.copy(sun).multiplyScalar(8).add(new T.Vector3(0,.9,0)); L.target.position.set(0,.9,0); L.castShadow=true; const sc=L.shadow.camera, z=span*.92; sc.left=sc.bottom=-z; sc.right=sc.top=z; sc.near=3; sc.far=13; L.shadow.mapSize.setScalar(LITE?1024:2048); L.shadow.autoUpdate=false; L.shadow.needsUpdate=true; L.shadow.bias=-.0005; L.shadow.normalBias=.006;
  g.add(L,L.target,new T.HemisphereLight(new T.Color(...K.hemi[0]),new T.Color(...K.hemi[1]),K.hemi[2]));
  const es=new T.Scene(), em=new T.ShaderMaterial({ side:T.BackSide, uniforms:{tE:{value:tE},uU:{value:K.u0},uFl:{value:K.flip||1}}, vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec3 d;uniform sampler2D tE;uniform float uU,uFl;void main(){vec3 n=normalize(d);vec3 c=pow(textureLod(tE,vec2(uFl*atan(n.x,-n.z)/6.2831853+uU,asin(n.y)/3.14159265+.5),0.).rgb,vec3(2.2));float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*(1.+3.*smoothstep(.75,1.,l)),1.);}' });
  es.add(new T.Mesh(new T.SphereGeometry(50,48,32),em)); const pg=new T.PMREMGenerator(R), tm=R.toneMapping; R.toneMapping=T.NoToneMapping; const env=pg.fromScene(es,0,.1,100); R.toneMapping=tm; pg.dispose();
  const f=!K.tree, {RT,P,route}=mkRoute(K), sp0=K.speed; let H=K.alt, Hv=0; if(f){ U.uX.value=P.x; U.uD.value=30+P.z; } let v=0;
  return { g, K, env:env.texture, light:L, map, scan, thumb:TR?.thumb||PL?.thumb, hAt:TR?.hAt, up:false, get gy(){ return hover-H; }, slope:K.slope, U, RT:f?RT:null, P, photo:true, get v(){ return v; },
    step(dt,t,go,spin){ if(K.hi&&dt>0){ const to=this.up&&go?K.hi:K.alt, d=Math.min(dt,.05); Hv+=((to-H)*.55-Hv*1.5)*d; H+=Hv*d; const k=(H-K.alt)/(K.hi-K.alt); K.speed=sp0*(1+.7*Math.max(0,Math.min(1,k))); U.uG.value=gy=hover-H; GR.position.y=gy; GR.scale.set(H/K.alt,1,H/K.alt); }      // 라이다·지도 촬영은 전체가 내려다보이는 높이로 천천히 올라감
      if(K.see){ R.getDrawingBufferSize(U.uVp.value); let b=1e9, B=null; for(const q of K.see){ const x=q[0]-P.x, z=q[2]-P.z; let a=Math.atan2(x,z)-P.yaw; a-=Math.round(a/6.2831853)*6.2831853; const c=Math.abs(a)*20+Math.hypot(x,z)*.45-(q===K.now?9:0); if(c<b){ b=c; B=q; } } K.now=B; K.look=[B[0]-P.x,B[1]-H,B[2]-P.z]; } if(f){ route(dt,go); U.uX.value=P.x; U.uD.value=30+P.z; v=P.v; U.uYaw.value=P.yaw; } else { v+=((go?K.speed:0)-v)*(1-Math.exp(-(go?.75:1.1)*dt)); U.uD.value+=v*dt; } U.uT.value=t; U.uWash.value=spin; return K.speed?v/K.speed:0; }, cull(){}, thin(){} };
}
