/* 산불 투입의 산 아래 마을. 집 네 가지(벽돌 단층, 이층 양옥, 흰 전원주택, 시골집)와 전봇대, 트럭을 블렌더로 만들고
   가려진 곳의 그늘과 외등·창문 불빛은 블렌더에서 미리 계산해 점마다 담음. 질감은 폴리 헤이븐(무료) 여섯 장. 1미터 = 0.44 */
import * as T from 'three';
const SC=.44, HOME=[[1,-5.8,-6.5,.05],[2,.2,-6.7,-.04],[3,5.9,-6.2,-.10],[3,-3.0,.1,-.05],[2,2.9,.3,.06],[0,5.7,6.7,-.08],[1,8.7,.2,-.06],[0,-8.7,-.1,.10],[3,-5.8,6.9,.09],[2,-.1,7.0,-.03]];
export const POLE=[[-5.7,-3.05,0],[2.9,-3.1,0],[-.4,3.5,3.14],[8.2,3.3,3.14]];      // 가로등 [가로, 세로, 방향] (마을 가운데 기준)
const CAR=[[1.6,3.5,1.5],[-1.2,-3.2,-1.65]];
export async function makeVillage({U,g,VIL,hill,LITE,VER,INV,FXN,OUT}) {
  const base=new URL('./model/',import.meta.url).href, q=LITE?'_m':'';
  const [buf,img]=await Promise.all([fetch(base+'village.bin'+VER).then(r=>{ if(!r.ok) throw r.status; return r.arrayBuffer(); }), new Promise((ok,no)=>{ const i=new Image(); i.crossOrigin='anonymous'; i.onload=()=>ok(i); i.onerror=no; i.src=base+'village'+q+'.webp'+VER; })]);
  const s=img.width, L=img.height/s, cv=document.createElement('canvas'); cv.width=s; cv.height=s*L; const cx=cv.getContext('2d',{willReadFrequently:true}); for(let i=0;i<L;i++){ cx.save(); cx.translate(0,i*s+s); cx.scale(1,-1); cx.drawImage(img,0,i*s,s,s,0,0,s,s); cx.restore(); }
  const tx=new T.DataArrayTexture(new Uint8Array(cx.getImageData(0,0,s,s*L).data.buffer),s,s,L); tx.wrapS=tx.wrapT=T.RepeatWrapping; tx.minFilter=T.LinearMipmapLinearFilter; tx.magFilter=T.LinearFilter; tx.generateMipmaps=true; tx.anisotropy=LITE?2:8; tx.needsUpdate=true;
  const n0=new DataView(buf).getUint32(0,true), H=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,n0))), at=4+n0, put=[[],[],[],[],[],[]];
  const flat=(x,z,r)=>{ let m=-1e9; for(let i=-1;i<2;i++) for(let j=-1;j<2;j++) m=Math.max(m,hill(VIL[0]+x+i*r,VIL[1]+z+j*r)); return m; };
  (LITE?HOME.filter((_,i)=>i!==6&&i!==7&&i!==9):HOME).forEach(([k,x,z,r],i)=>put[k].push([x,flat(x,z,2.6)+.03,z,r,i*.37%1])); POLE.forEach(([x,z,r])=>put[4].push([x,flat(x,z,0),z,r,0])); CAR.forEach(([x,z,r])=>put[5].push([x,flat(x,z,.2)+.01,z,r,.5]));
  const mt=new T.ShaderMaterial({ uniforms:{...U,tV:{value:tx}}, side:2, vertexShader:`attribute vec4 aB,aC,ip;attribute float is;varying vec3 w,n,c;varying vec2 u;varying vec4 b;varying float sd,hy;void main(){float C=cos(ip.w),S=sin(ip.w);mat3 R=mat3(C,0.,-S,0.,1.,0.,S,0.,C);vec3 p=position*16.3835;hy=p.y;w=R*p*${SC}+ip.xyz;n=R*normal;u=uv*16.;b=aB;c=aC.rgb;sd=is;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader:`precision highp sampler2DArray;varying vec3 w,n,c;varying vec2 u;varying vec4 b;varying float sd,hy;uniform sampler2DArray tV;uniform float uT;${INV}${FXN}float h1(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5);}
void main(){float m=floor(b.x*255.+.5);vec3 N=normalize(n),V=normalize(w-cameraPosition);if(!gl_FrontFacing)N=-N;vec3 t=texture(tV,vec3(u,min(m,5.))).rgb;t*=t;vec3 a=m>5.5?c*c:t*c*c*1.15;float ao=b.y*b.y;
 a*=mix(1.,.62+.38*smoothstep(.0,1.1,hy+.25*sin(w.x*9.+w.z*7.)),m<5.5&&abs(N.y)<.5?1.:0.);      // 벽 아래쪽 흙 얼룩
 if(m<.5)a*=mix(.80,1.12,sd);
 float win=m>6.5?1.:0.,lamp=win*step(.9,c.r),lit=win*b.w;
 if(uFx.x>.5){gl_FragColor=vec4(vec3(lamp>.5?.95:win>.5?.30+.22*lit:(m<.5||m==5.?.20:.27)+.25*b.z+.05*N.y),1.);return;}
 vec3 E=vec3(.085,.066,.055)*(.62+.38*N.y)*ao+vec3(.30,.105,.026)*max(dot(N,normalize(vec3(0.,.35,1.))),0.)*(.35+.65*ao)*(.92+.08*sin(uT*2.3))+vec3(1.,.60,.27)*b.z*2.1;vec3 o=a*E*1.5;
 if(lamp>.5)o=vec3(1.6,1.25,.80);
 else if(win>.5){float r=c.r*2.,cu=smoothstep(.02,.0,abs(u.x-.5)-(.16+.12*r))*step(.0,1.),fo=.80+.20*sin(u.x*70.+r*9.),up=smoothstep(-.1,1.,u.y);vec3 rm=mix(vec3(.34,.17,.065),vec3(1.05,.66,.32),up*.75+.25*exp(-8.*dot(u-vec2(.5,.86),u-vec2(.5,.86)))),ct=vec3(1.,.70,.40)*fo*(.42+.35*up);rm*=1.-.55*smoothstep(.34,.30,u.y)*step(.12,abs(u.x-.42-.2*r));
  float f=pow(1.-abs(dot(V,N)),4.);vec3 rf=mix(vec3(.018,.014,.013),vec3(.16,.055,.016),smoothstep(-.1,.4,reflect(V,N).z))*(.25+.9*f);o=rf+lit*mix(ct,rm,cu)*mix(.62,1.,h1(vec2(sd,floor(r*37.))));}
 float r=length(w-cameraPosition);o=mix(o,vec3(.040,.026,.020),(1.-exp(-r*r*.00020))*.6);gl_FragColor=vec4(unt(nite(o,w)),1.);${OUT}}` });
  H.forEach((h,k)=>{ if(!put[k].length) return; let o=at+h.o; const n=h.n, G=new T.InstancedBufferGeometry(), A=(nm,C,z,N)=>{ const a=new C(buf,o,n*z); o+=a.byteLength; G.setAttribute(nm,new T.BufferAttribute(a,z,N)); };
    { const P=new Int16Array(buf,o,n*4); o+=P.byteLength; const p=new Int16Array(P.length); p.set(P); G.setAttribute('position',new T.BufferAttribute(p,4,true)); } { const v=new Int16Array(buf,o,n*2); o+=v.byteLength; G.setAttribute('uv',new T.BufferAttribute(v,2,true)); } A('normal',Int8Array,4,true); A('aB',Uint8Array,4,true); A('aC',Uint8Array,4,true); G.setIndex(new T.BufferAttribute(new Uint16Array(buf,o,h.i),1));
    G.setAttribute('ip',new T.InstancedBufferAttribute(new Float32Array(put[k].flatMap(p=>[VIL[0]+p[0],p[1],VIL[1]+p[2],p[3]])),4)); G.setAttribute('is',new T.InstancedBufferAttribute(new Float32Array(put[k].map(p=>p[4])),1)); G.instanceCount=put[k].length; const M=new T.Mesh(G,mt); M.frustumCulled=false; M.renderOrder=-6.95; g.add(M); });
}
