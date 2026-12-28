/* 구조자 수색 배경(산업용)의 조난자 세 명과 비상 천막. 사람은 블렌더에서 만든 옷 입은 모델(model/hikers.bin)을 뼈대로 움직임:
   0 두 팔을 흔드는 등산객 · 1 비상 담요(은박)를 두르고 웅크려 앉은 사람 · 2 다쳐서 누운 사람. 좌표는 미터 */
import * as T from 'three';
export const MEN=[[34,46,2.4,'sit'],[45,2,.7,'lie'],[6,-84,-2.2,'wave']], TENT=[30.6,44.2];      // 가로, 세로, 보는 방향, 자세
const WHO={wave:0,sit:1,lie:2}, SEC=[1.7,9,7];      // 모델 안의 순서, 한 동작의 길이(초)
export async function makePeople({U,g,hAt,LITE,VER,INV,FXN,SHADE,OUT,HS}) {
  const buf=await (await fetch('model/hikers'+(LITE?'_m':'')+'.bin'+VER)).arrayBuffer(), hl=new DataView(buf).getUint32(0,true), H=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,hl))); let o=4+hl; const at=H.s.map(n=>{ const p=o; o+=n; return p; });
  const G=new T.BufferGeometry(), S=(n,a,z)=>G.setAttribute(n,new T.BufferAttribute(a,4,z)); S('position',new Int16Array(buf,at[0],H.n*4),true); S('nt',new Int8Array(buf,at[1],H.n*4),true); S('co',new Uint8Array(buf,at[2],H.n*4),true); S('bi',new Uint8Array(buf,at[3],H.n*4),false); S('bw',new Uint8Array(buf,at[4],H.n*4),true); G.setIndex(new T.BufferAttribute(new Uint16Array(buf,at[5],H.i),1));
  const tx=new T.DataTexture(new Uint16Array(buf,at[6],H.b*3*4*H.f*H.c),H.b*3,H.f*H.c,T.RGBAFormat,T.HalfFloatType); tx.minFilter=tx.magFilter=T.LinearFilter; tx.needsUpdate=true;
  U.tHk={value:tx}; U.uQ={value:Array.from({length:4},()=>new T.Vector4())}; U.uSp3={value:Array.from({length:4},()=>new T.Vector2())};      // 자리+방향, 땅의 기울기 (마지막은 천막)
  const PUT=`uniform vec4 uQ[4];uniform vec2 uSp3[4];uniform float uX,uD,uG,uT;varying vec3 w,n,c,mp;varying float ao,h;
void put(int k,vec3 v,vec3 m){vec4 q=uQ[k];float A=cos(q.w),B=sin(q.w);vec3 p=vec3(A*v.x+B*v.z,v.y,-B*v.x+A*v.z);p.y+=dot(p.xz,uSp3[k]);n=normalize(vec3(A*m.x+B*m.z,m.y,-B*m.x+A*m.z));w=p+q.xyz+vec3(-uX,uG,30.-uD);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`;
  // 천막 무늬: 폴대를 감싼 솔기, 아래 단, 밝은 지붕, 앞쪽의 열린 문과 지퍼
  const TENTC=`{vec2 e=abs(mp.xz)/vec2(1.02,1.22);float sm=abs(e.x-e.y)*min(1.,length(e)*1.5),fw=fwidth(sm)+.004;col=mix(vec3(.74,.17,.022),vec3(.60,.56,.50),smoothstep(.80,.83,mp.y));col=mix(vec3(.10,.035,.015),col,smoothstep(.022,.022+fw,sm));col=mix(vec3(.05,.045,.04),col,smoothstep(.05,.075,mp.y));
 if(mp.z>.3){float d=length(vec2(mp.x/.42,max(mp.y-.30,0.)/.46)),f=fwidth(d)+.01;float z=smoothstep(1.,1.+f,d);col=mix(mix(vec3(.012,.011,.011),vec3(.06,.03,.015),smoothstep(.5,0.,mp.y)*.6),col,z);col=mix(col,vec3(.03),smoothstep(.10+f,.10,abs(d-1.06))*.8);}}`;
  const FS=tent=>'varying vec3 w,n,c,mp;varying float ao,h;'+INV+SHADE+FXN+HS+`void main(){vec3 col=c;${tent?TENTC:''}vec3 N=normalize(n),v=normalize(w-cameraPosition);if(dot(N,v)>0.)N=-N;float foil=step(.7,h);
 if(foil>.5){vec3 q=mp*13.;N=normalize(N+.55*(vec3(ns(q.xy+q.z),ns(q.yz+7.),ns(q.zx+3.))-.5)+.35*(vec3(ns(q.yx*2.7),ns(q.zy*2.7+q.x),ns(q.xz*2.7+5.))-.5));}      // 은박 담요의 잔구김
 float f=max(dot(N,-v),0.);if(uFx.x>.5){float t=h<.2?.70:h<.45?1.:h<.7?.42:.30;gl_FragColor=vec4(vec3(t*(.80+.20*f)*mix(.86,1.,ao)),1.);return;}
 vec3 k=col*(.90+.20*ns(mp.xy*46.+mp.z*31.));vec3 L=normalize(uSp-w);float l=max(dot(N,uSun),0.),s=max(dot(N,L),0.);vec3 a=k*((vec3(.42,.46,.52)*(.6+.4*N.y))*ao+vec3(1.05,.98,.86)*l*mix(ao,1.,.5)),b=k*(.35*ao+.85*s*mix(ao,1.,.4));
 if(foil>.5){float g1=pow(max(dot(reflect(v,N),uSun),0.),14.),g2=pow(max(dot(reflect(v,N),L),0.),10.);a=a*.8+vec3(1.,.97,.90)*g1*.9;b=b*.7+vec3(1.3)*g2;}else{a+=vec3(.05)*pow(1.-f,3.)*ao;}
 gl_FragColor=vec4(unt(nite(mix(a,b,uFx.y),w)),1.);`+OUT+'}';
  const add=(geo,vs,tent)=>{ const m=new T.Mesh(geo,new T.ShaderMaterial({ side:2, uniforms:U, vertexShader:vs, fragmentShader:FS(tent) })); m.frustumCulled=false; m.renderOrder=-7; g.add(m); return m; };
  add(G,`uniform highp sampler2D tHk;attribute vec4 nt,co,bi,bw;const float BW=${(H.b*3).toFixed(1)},BH=${(H.f*H.c).toFixed(1)},FN=${H.f.toFixed(1)};`+PUT+`
void main(){float t=nt.w*127./4.+.01,wh=floor(t);h=fract(t);int k=int(wh)-1;float sec=k==0?${SEC[0].toFixed(1)}:k==1?${SEC[1].toFixed(1)}:${SEC[2].toFixed(1)},y=(float(k)*FN+fract(uT/sec)*(FN-1.)+.5)/BH;vec4 p=vec4(position*3.,1.),a0=vec4(0.),a1=a0,a2=a0;for(int i=0;i<${LITE?3:4};i++){float e=bw[i];if(e<.01)continue;float x=bi[i]*3.+.5;a0+=textureLod(tHk,vec2(x/BW,y),0.)*e;a1+=textureLod(tHk,vec2((x+1.)/BW,y),0.)*e;a2+=textureLod(tHk,vec2((x+2.)/BW,y),0.)*e;}float s=bw.x+bw.y+bw.z${LITE?'':'+bw.w'};
 vec3 v=vec3(dot(a0,p),dot(a1,p),dot(a2,p))/s,m=vec3(dot(a0.xyz,nt.xyz),dot(a1.xyz,nt.xyz),dot(a2.xyz,nt.xyz));mp=position*3.;c=pow(co.rgb,vec3(2.2));ao=co.a;put(k,v,m);}`);
  // 비상 천막: 엇갈린 폴대 두 개로 선 돔. 솔기와 폴대는 짙게, 앞쪽에 열린 문
  { const N=LITE?24:48, po=[], no=[], co=[], ix=[], f=(a,e)=>{ const c=Math.cos(a), n=Math.sin(a), sq=1/Math.pow(Math.abs(c)**5+Math.abs(n)**5,.2), r=Math.max(0,Math.cos(e))**.72, sg=1-.045*(1-Math.abs(Math.sin(2*a)))*Math.sin(2*e); return [c*sq*r*1.02*sg,Math.max(0,Math.sin(e))**.95*1.14,n*sq*r*1.22*sg]; }, M=N/2;
    for(let j=0;j<=M;j++) for(let i=0;i<=N;i++){ const a=i/N*6.28318, e=j/M*1.55, p=f(a,e), q=f(a+.01,e), s=f(a,e+.01), u=q.map((x,k)=>x-p[k]), w=s.map((x,k)=>x-p[k]), n=[w[1]*u[2]-w[2]*u[1],w[2]*u[0]-w[0]*u[2],w[0]*u[1]-w[1]*u[0]], l=Math.hypot(...n)||1; po.push(p[0],p[1]-.03,p[2]); no.push(...(j===M?[0,1,0]:n.map(x=>x/l))); co.push(.7,.2,.03,.62+.38*Math.min(1,p[1]*2)); }
    for(let j=0;j<M;j++) for(let i=0;i<N;i++){ const k=j*(N+1)+i; ix.push(k,k+N+1,k+1,k+1,k+N+1,k+N+2); }
    const B=new T.BufferGeometry(); B.setAttribute('position',new T.Float32BufferAttribute(po,3)); B.setAttribute('nt',new T.Float32BufferAttribute(no,3)); B.setAttribute('co',new T.Float32BufferAttribute(co,4)); B.setIndex(ix);
    add(B,'attribute vec3 nt;attribute vec4 co;'+PUT+'void main(){c=co.rgb;ao=co.a;h=.5;mp=position;put(3,position,nt);}',1); }
  // 자리 정하기 (한 바퀴마다 새로 뽑힌 자리로 옮김): men = 카메라가 바라볼 곳과 크기
  const spot=(k,x,z,a)=>{ const r=k===2?.95:k===3?.95:k===1?.5:.18, h0=hAt(x,z); let gx=0, gz=0, up=0; for(let i=0;i<8;i++){ const u=Math.cos(i*.7854)*r, v=Math.sin(i*.7854)*r, d=hAt(x+u,z+v)-h0; gx+=d*u; gz+=d*v; } gx/=4*r*r; gz/=4*r*r; for(let i=0;i<16;i++){ const q=r*(i<8?1:.5), u=Math.cos(i*.7854)*q, v=Math.sin(i*.7854)*q; up=Math.max(up,hAt(x+u,z+v)-h0-gx*u-gz*v); } U.uQ.value[k].set(x,h0+(k===3?up*.3-.02:up*.8+(k?.035:0)),z,a); U.uSp3.value[k].set(gx,gz); };
  return { put(at=MEN,tent=TENT){ if(tent) spot(3,tent[0],tent[1],.9); return at.map(([x,z,a,k])=>{ spot(WHO[k],x,z,a); return [x,hAt(x,z)+(k==='wave'?1.1:k==='sit'?.45:.2),z,k==='wave'?1.0:.62]; }); } };
}
