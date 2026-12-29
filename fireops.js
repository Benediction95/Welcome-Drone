/* 산불 투입에서 M400 이 하는 일 (산업용): 기본은 불길 가장자리를 따라가며 화선 지도를 그리는 정찰.
   H30T·H30 = 연기에 가린 잔불 찾기, V1 = 마을 쪽으로 가서 대피 방송, S1 = 방화선을 걷는 진화대 비추기.
   배경은 원점에 그대로 있고 기체가 움직임 (m3d.js 가 카메라와 그림자도 같이 옮김). 좌표는 미터, 나무 크기에 맞춰 약 0.44배로 줄인 땅 */
import * as T from 'three';
export const RB=30, VIL=[0,-43,12.4];      // 방화선 반지름, 마을 [가로, 세로, 빈터 반지름]
// 잔불이 생길 수 있는 작은 빈터 [방화선 위 방향, 거리]. 방화선에서 좁은 길로 이어짐. TEAM = 호스로 불을 끄는 두 사람씩의 자리
export const SPOT=[-.97,-.80,-.46,-.31,-.16,.19,.34,.48,.81,.97].map((b,i)=>[b,33.5+.5*(i%2)]), TEAM=[-.63,.02,.64], BR=b=>RB+1.1*Math.sin(b*7);
export const CUT=(A0,c='c')=>{ const a0=+A0, q=[...SPOT.map(([b,r])=>[b,r,1.95]),...TEAM.map(b=>[b,BR(b)+2.4,2.3])]; return `float ba=atan(${c}.x,${c}.y)-(${A0});ba-=floor(ba/6.28318+.5)*6.28318;float bk=abs(length(${c})-${RB.toFixed(1)}-1.1*sin(ba*7.));float cutB=smoothstep(1.55,1.25,bk+.35*sin(ba*61.))*step(abs(ba),1.45),cutV=smoothstep(${VIL[2].toFixed(1)},${(VIL[2]-1).toFixed(1)},length(${c}-vec2(${VIL[0].toFixed(1)},${VIL[1].toFixed(1)}))+.8*sin(atan(${c}.y-(${VIL[1].toFixed(1)}),${c}.x)*5.));
const vec3 CS[${q.length}]=vec3[${q.length}](${q.map(([b,r,w])=>`vec3(${(Math.sin(a0+b)*r).toFixed(2)},${(Math.cos(a0+b)*r).toFixed(2)},${w})`).join(',')});if(bk<9.)for(int i=0;i<${q.length};i++){vec2 e=${c}-CS[i].xy,f=normalize(CS[i].xy);float dd=length(e)+.22*sin(atan(e.y,e.x)*4.+float(i)),al=dot(${c},f),rr2=length(CS[i].xy),lo=min(rr2,30.),hi=max(rr2,30.);cutB=max(cutB,max(smoothstep(CS[i].z,CS[i].z-.35,dd),smoothstep(.95,.70,abs(${c}.x*f.y-${c}.y*f.x))*step(lo,al)*step(al,hi)));}`; };
// 마을 가로등이 땅을 비추는 자리 (village.js 의 POLE 과 같음)
export const LAMP=[[-5.7,-3.05,1],[2.9,-3.1,1],[-.4,3.5,-1],[8.2,3.3,-1]].map(([x,z,s])=>[VIL[0]+x,VIL[1]+z+s*.72]);
export async function makeOps({U,K,g,LITE,INV,FXN,OUT,tS,VER,pin}) {
  const [{ makeCrew, makeJets, MS },{ makeVillage }]=await Promise.all([import('./crew.js'+VER),import('./village.js'+VER)]);
  const A0=K.fire[0], D0=K.fire[1], fx=x=>x-Math.floor(x), sst=(a,b,x)=>{ x=Math.max(0,Math.min(1,(x-a)/(b-a))); return x*x*(3-2*x); }, mix=(a,b,k)=>a+(b-a)*k, wrap=a=>a-Math.round(a/6.2831853)*6.2831853;
  const hs=(x,y)=>{ let a=fx(x*.1031), b=fx(y*.1031), c=fx(x*.1031); const d=a*(b+33.33)+b*(c+33.33)+c*(a+33.33); a+=d; b+=d; c+=d; return fx((a+b)*c); };
  const ns=(x,y)=>{ const i=Math.floor(x), j=Math.floor(y); let f=x-i, e=y-j; f=f*f*(3-2*f); e=e*e*(3-2*e); return mix(mix(hs(i,j),hs(i+1,j),f),mix(hs(i,j+1),hs(i+1,j+1),f),e); };
  const hill=(x,z)=>U.uG.value+(z>0?K.slope*z-.0009*z*z:K.slope*z/(1-z*.09))-.0003*x*x+(ns(x*.055,(z+U.uD.value)*.055)-.5)*2.6*sst(3,16,Math.hypot(x,z))+.22;
  const fr=a=>D0*(1+.13*Math.sin(a*3+.6)+.05*Math.sin(a*8+1)), fi=a=>{ const d=Math.abs(wrap(a-A0)); return (1-sst(.5,2.1,d))*(.42+.58*sst(-.5,.7,Math.sin(a*9+.7)+.5*Math.sin(a*23))); }, rb=b=>RB+1.1*Math.sin(b*7);
  const RD=18, FAR=LITE?6:9, SW=LITE?.95:1.12, NB=54, WB=1.75, seen=new Uint8Array(NB);
  // 잔불: 빈터 열 곳 가운데 네 곳. 눈으로는 연기와 작은 불꽃, 열화상에서는 또렷함. 꺼지면 다른 빈터에 새로 생김
  const put=(h,i)=>{ const [b,r]=SPOT[i], a=A0+b; h.i=i; h.b=b; h.a=a; h.r=r; h.x=Math.sin(a)*r; h.z=Math.cos(a)*r; h.y=hill(h.x,h.z)+.5; h.c=260+Math.floor(Math.random()*170); h.on=false; h.sq=null; h.go=false; h.t=0; h.out=0; h.s=Math.random()*9; };
  const HOT=[]; { const id=SPOT.map((_,i)=>i).sort(()=>Math.random()-.5); const pick=[]; for(const i of id) if(pick.length<4&&pick.every(j=>Math.abs(SPOT[i][0]-SPOT[j][0])>.25)) pick.push(i); for(const i of id) if(pick.length<4&&!pick.includes(i)) pick.push(i); for(const i of pick){ const h={k:1}; put(h,i); HOT.push(h); } }
  // 찾은 잔불 자리에 뜨는 핑: 빨간 고리가 퍼지고, 꺼지면 초록으로 바뀌었다가 사라짐
  const PG=HOT.map(()=>{ const G=pin(U.uT); G.scale.set(.62,.55,.62); g.add(G); return G; }), pings=dt=>HOT.forEach((h,i)=>{ const G=PG[i], v=G.u.k, w=h.on&&h.out<1.6?1:0; v.value+=(w-v.value)*(1-Math.exp(-(w?5:3)*Math.min(.1,dt||0))); if(w) G.position.set(h.x,h.y+.12,h.z); G.u.col.value.set(...(h.out?[.10,1,.32]:[1,.16,.07])); G.visible=v.value>.01; });
  const M={ x:0, y:0, z:0, yaw:A0, vx:0, vz:0, ax:0, az:0 }, S={ b:0, dir:1, hold:0, h:null, mode:'scan', crew:-.34, done:0 };
  const add=(geo,vs,fs,o={})=>{ const m=new T.Mesh(geo,new T.ShaderMaterial({ uniforms:U, vertexShader:vs, fragmentShader:fs, ...o })); m.frustumCulled=false; g.add(m); return m; };
  // ---------- 진화대: 방화선을 따라 순찰하는 세 조 + 호스로 불길에 물을 쏘는 세 팀 (crew.js)
  const SN=LITE?2:3, NW=3*SN, NP=NW+6, C=await makeCrew({U,g,LITE,VER,INV,FXN,OUT,A0,N:NP}), JT=makeJets({U,g,LITE,INV,OUT,tS,N:3+SN}), PP=[], SQ=[-.62,0,.60].map((c,i)=>({c,b:c,dir:i%2?-1:1,hot:null}));
  U.uH={value:HOT.map(()=>new T.Vector4())};
  const mk=o=>Object.assign({A:0,B:0,m:1,pa:Math.random(),pb:0,v:0,vx:0,vz:0,tool:0,yaw:0,wait:0},o), clip=(p,c)=>{ if(p.A!==c){ p.B=p.A; p.pb=p.pa; p.A=c; p.m=0; if(c>1) p.pa=0; } };
  SQ.forEach((q,s)=>{ for(let j=0;j<SN;j++){ const b=q.b+(j-(SN-1)/2)*.95/RB, a=A0+b, r=rb(b)+.3*Math.sin(j*2.4+s); PP.push(mk({ sq:s, j, x:Math.sin(a)*r, z:Math.cos(a)*r, yaw:a+Math.PI/2*q.dir, tool:j===1?1:3, ln:.3*Math.sin(j*2.4+s) })); } });
  const HP=[]; TEAM.forEach((b,i)=>{ const a=A0+b, r=rb(b)+.55, d=[Math.sin(a),Math.cos(a)], n=mk({ x:d[0]*r, z:d[1]*r, yaw:a, A:2, B:2, tool:2, tm:i }), h=mk({ x:d[0]*(r-1.18*MS)-d[1]*-.03, z:d[1]*(r-1.18*MS)+d[0]*-.03, yaw:a, A:3, B:3, tm:-1 }); n.y=hill(n.x,n.z); h.y=hill(h.x,h.z); PP.push(n,h);
    // 땅에 끌리는 호스
    const pt=(f,s,y,o=n)=>new T.Vector3(o.x+(d[0]*f+d[1]*s)*MS,o.y+y*MS,o.z+(d[1]*f-d[0]*s)*MS), gp=(f,s)=>{ const v=pt(f,s,0); v.y=hill(v.x,v.z)+.022; return v; }, sd=i%2?1:-1;
    HP.push(new T.TubeGeometry(new T.CatmullRomCurve3([pt(.02,-.13,.94),pt(-.35,-.14,.92),pt(.37,-.105,1.0,h),pt(.07,-.12,.93,h),pt(-.35,-.14,.62,h),gp(-2.1,-.1),gp(-2.9,sd*.5),gp(-3.3,sd*2.2),gp(-2.7,sd*4.4),gp(-3.4,sd*7),gp(-2.8,sd*10),gp(-3.3,sd*13)]),LITE?50:110,.017,LITE?4:7)); });
  for(const G of HP) add(G,'varying vec3 w,n;void main(){w=position;n=normal;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}','varying vec3 w,n;'+INV+FXN+`void main(){if(uFx.x>.5){gl_FragColor=vec4(vec3(.15),1.);return;}vec3 N=normalize(n);vec3 c=vec3(.42,.075,.03)*(vec3(.16,.12,.10)*(.6+.4*N.y)+vec3(1.,.34,.08)*max(dot(N,normalize(vec3(${Math.sin(A0).toFixed(3)},.5,${Math.cos(A0).toFixed(3)}))),0.));gl_FragColor=vec4(unt(c),1.);`+OUT+'}').renderOrder=-6.5;
  // ---------- 잔불: 가는 연기와 작은 불꽃
  { const nq=LITE?4:6, Q=new T.InstancedBufferGeometry(), r=new Float32Array(HOT.length*nq*2); for(let i=0;i<HOT.length*nq;i++){ r[i*2]=Math.floor(i/nq); r[i*2+1]=i%nq; } Q.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3)); Q.setIndex([0,1,2,1,3,2]); Q.setAttribute('o',new T.InstancedBufferAttribute(r,2)); Q.instanceCount=HOT.length*nq;
    add(Q,'attribute vec2 o;uniform vec4 uFx,uH[4];uniform float uT;varying vec2 u;varying float s,f,k;void main(){vec4 q=uH[int(o.x+.5)];u=position.xy;f=o.y;k=q.w;s=o.x*3.7+o.y*1.3;vec3 p=q.xyz;p.y-=.5;vec2 e2=vec2(.95,.75);if(f>.5){float a=f*2.4+o.x;p.xz+=vec2(cos(a),sin(a))*.52*fract(f*.618+.3);float h=(.20+.26*fract(f*.77+o.x*.3))*(.35+.65*k)*(.88+.12*sin(uT*5.+s*9.));e2=vec2(h*.62,h);p.y+=h*.8;}else{e2=mix(vec2(.8,1.9),vec2(1.2,.95),uFx.x);p.y+=mix(1.75,.45,uFx.x);}vec4 e=viewMatrix*vec4(p,1.);e.xy+=u*e2;e.z+=f>.5?.1:.5;gl_Position=k<.01?vec4(2.,2.,2.,1.):projectionMatrix*e;}',`varying vec2 u;varying float s,f,k;uniform float uT;uniform vec4 uFx;uniform sampler2D tS;float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n1(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
void main(){float y=u.y*.5+.5;if(f>.5){float n=texture2D(tS,vec2(u.x*.22+s,y*.30-uT*.42+s*.37)).r*.6+texture2D(tS,vec2(u.x*.45-s,y*.55-uT*.7)).r*.4,w=(1.-y)*(.35+.65*smoothstep(0.,.25,y))*.95,d=smoothstep(w,w*.25,abs(u.x+(n-.4)*.9*y))*smoothstep(1.,.35,y+(.5-n)*.9)*smoothstep(0.,.12,y)*smoothstep(.12,.55,n+(1.-y)*.35)*smoothstep(0.,.35,k);gl_FragColor=uFx.x>.5?vec4(vec3(1.1),d):vec4(mix(vec3(1.,.13,.01),vec3(1.,.62,.16),smoothstep(.25,.95,d)),d*.9);return;}
 float d=length(u);if(uFx.x>.5){float a=exp(-d*d*(4.+1.5*n1(u*4.+uT)))*(.85+.15*sin(uT*3.+s*9.))*k;gl_FragColor=vec4(vec3(1.15),a*smoothstep(1.,.7,d));return;}float x=u.x-.35*sin(y*5.-uT*.8+s*6.)*y,n=n1(vec2(x*2.6+s*9.,y*4.-uT*.9))*.6+n1(vec2(x*6.,y*9.-uT*1.6))*.4,a=smoothstep(.55,.0,abs(x)/(.25+.8*y))*smoothstep(0.,.12,y)*smoothstep(1.,.45,y)*n*.46*smoothstep(0.,.5,k);vec3 c=mix(vec3(.55,.16,.04),vec3(.16,.135,.125),smoothstep(.0,.28,y));gl_FragColor=vec4(c,a);}`,{transparent:true,depthWrite:false}).renderOrder=2.5; }
  // ---------- 마을 (village.js)
  await makeVillage({U,g,VIL,hill,LITE,VER,INV,FXN,OUT});
  const V=[0,0,0], tP=[0,0,0], tD=[0,0,0], GV=4.3;
  const bOf=p=>wrap(Math.atan2(p.x,p.z)-A0), aim=(i,p,z,W,t,hy,sp)=>{ C.tip(p,z,tP,tD); JT.J[i].set(tP[0],tP[1],tP[2],W); const vy=tD[1]*sp, dy=tP[1]-hy, T0=(vy+Math.sqrt(Math.max(.01,vy*vy+2*GV*dy)))/GV; JT.V[i].set(tD[0]*sp,vy,tD[2]*sp,T0); JT.S[i].z=hy; };
  // 한 사람이 (tx,tz) 로 걷거나 뜀. 닿으면 true
  const walk=(p,tx,tz,vm,dt,near=.09)=>{ const ex=tx-p.x, ez=tz-p.z, d=Math.hypot(ex,ez); const v=d<near?0:Math.min(vm,d*2.4+.05), k=1-Math.exp(-4.5*dt); p.vx+=((d>1e-5?ex/d*v:0)-p.vx)*k; p.vz+=((d>1e-5?ez/d*v:0)-p.vz)*k; p.x+=p.vx*dt; p.z+=p.vz*dt; p.v=Math.hypot(p.vx,p.vz); if(p.v>.07) turn(p,Math.atan2(p.vx,p.vz),dt,6); return d<near; }, turn=(p,y,dt,k)=>{ p.yaw+=Math.max(-4*dt,Math.min(4*dt,wrap(y-p.yaw)*(1-Math.exp(-k*dt)))); };
  const team=(dt,t)=>{
    for(const q of SQ) if(!q.hot){ q.b+=q.dir*dt*.46/RB; if((q.b-q.c)*q.dir>.20) q.dir*=-1; }
    for(const h of HOT){ if(h.on&&!h.sq&&!h.out){ let B=null, e=9; for(const q of SQ) if(!q.hot&&Math.abs(q.b-h.b)<e){ e=Math.abs(q.b-h.b); B=q; } if(B){ B.hot=h; h.sq=B; h.n=SN; } }
      if(h.out){ h.out+=dt; if(h.sq&&h.out>2.2){ h.sq.b=Math.max(h.sq.c-.2,Math.min(h.sq.c+.2,h.b)); h.sq.hot=null; h.sq=null; } if(h.out>7){ let i; do i=Math.floor(Math.random()*SPOT.length); while(HOT.some(o=>o.i===i)); put(h,i); h.k=0; } } else if(!h.go&&h.k<1&&!h.on) h.k=Math.min(1,h.k+dt/4); }
    PP.forEach((p,i)=>{ if(p.tm!==undefined){ p.pa+=dt/3.4; p.m=1; C.set(i,p); return; } const q=SQ[p.sq], h=q.hot, b=bOf(p), r=Math.hypot(p.x,p.z), R=rb(b)+p.ln; let vm=.52, tx, tz, arr=false;
      const ring=c=>{ const a=A0+c, s=rb(c)+p.ln; tx=Math.sin(a)*s; tz=Math.cos(a)*s; };
      if(h){ vm=1.22+.06*p.j; const f=h.r>RB?-1:1, ph=h.a+(p.j-(SN-1)/2)*(SN>2?1.0:1.3)*f, ds=p.tool===1?.42:.72, sx=h.x+Math.sin(ph)*f*ds, sz=h.z+Math.cos(ph)*f*ds, dh=Math.hypot(p.x-h.x,p.z-h.z); if(p.at){ p.vx=p.vz=p.v=0; } else if(p.inn||(p.inn=dh<1.6||Math.abs(wrap(b-h.b))*r<.12)){ tx=sx; tz=sz; arr=walk(p,tx,tz,vm,dt); } else if(Math.abs(r-R)>.9) { ring(b); walk(p,tx,tz,vm,dt); } else { const e=wrap(h.b-b); ring(b+Math.sign(e)*Math.min(Math.abs(e),.05)); walk(p,tx,tz,vm,dt); }
        if(arr){ p.at=true; } if(p.at){ turn(p,Math.atan2(h.x-p.x,h.z-p.z),dt,5); } }
      else { p.at=p.inn=false; const c=q.b+(p.j-(SN-1)/2)*.95/RB; if(Math.abs(r-R)>.9){ ring(b); vm=.7; } else { const e=wrap(c-b); ring(b+Math.sign(e)*Math.min(Math.abs(e),.05)); vm=Math.abs(e)*RB>2?.9:.62; if(Math.abs(e)*RB<.05){ tx=p.x; tz=p.z; } } walk(p,tx,tz,vm,dt,.02); }
      const busy=p.at&&h&&!(h.out>1.2); if(busy&&p.v<.12) clip(p,p.tool===1?4:5); else if(p.v>.80) clip(p,1); else if(p.A>1||p.v<.70) clip(p,0);
      p.m=Math.min(1,p.m+dt/.32); const c=p.A; p.pa+=dt*(c===0?p.v/(MS*1.10):c===1?p.v/(MS*1.90):c===4?1/1.35:1/2.6); p.y=hill(p.x,p.z); C.set(i,p);
      if(p.tool===3){ const J=3+p.j, own=h&&p.at&&!h.out&&p.A===5&&p.m>.9; if(own){ aim(J,p,.68,.045,t,hill(h.x,h.z)+.04,2.1); JT.S[J].w=p.sq; JT.on(J,t); h.go=true; } else if(JT.S[J].w===p.sq) JT.off(J,t); } });
    for(const h of HOT) if(h.go&&!h.out){ h.k-=dt/7; if(h.k<=0){ h.k=0; h.out=.001; h.go=false; S.n=(S.n||0)+1; } }
    HOT.forEach((h,i)=>U.uH.value[i].set(h.x,h.y,h.z,h.k)); C.commit();
    for(let i=0;i<3;i++){ const p=PP[NW+i*2], a=A0+bOf(p), d=Math.min(13,fr(a)-Math.hypot(p.x,p.z)-.5); C.tip(p,.33,tP,tD); aim(i,p,.33,.085,t,hill(p.x+Math.sin(a)*d,p.z+Math.cos(a)*d)+1.2,Math.sqrt(d*GV/(2*tD[1]*Math.hypot(tD[0],tD[2])))*1.0); JT.on(i,-9); } };
  return { M, HOT, S, A0, fr, fi, RB:rb, VIL, seen, NB, WB, RD, get crew(){ const p=PP[SN+1]; return [p.x,p.y,p.z]; }, PP, SQ,
    // on = 켜진 젠뮤즈, last = 마지막에 켠 것
    step(dt,t,on,last) { pings(dt); const has=k=>on?.has(k), cam=has('h30t'), pickM=k=>k==='v1'?'say':k==='s1'?'crew':k==='h30t'?'hot':null; if(!has(S.pri)) S.pri=null; if(last&&last!=='s1'&&has(last)&&pickM(last)) S.pri=last; const m=cam?pickM(S.pri)||'hot':(last&&has(last)&&pickM(last))||(has('s1')?'crew':has('v1')?'say':'scan'); S.lamp=has('s1');      // 열화상을 켜 두면 조명을 켜고 꺼도 비행과 잔불 찾기는 그대로 이어짐
      if(m!==S.mode){ S.mode=m; S.h=null; S.hold=0; } if(!(dt>0)) dt=0;
      team(dt,U.uT.value); S.crew=bOf(PP[SN+1]);
      // 어디로, 어디를 보며 갈지
      let tb=S.b, ty; if(m==='scan'||m==='hot'){ if(m==='hot'&&!S.h){ S.sw=(S.sw||0)+dt*.62; S.cb=S.b+.44*Math.sin(S.sw); /* 몸통은 그대로 두고 카메라 머리만 좌우로 돌며 찾음 */ const h=HOT.find(q=>!q.on&&q.k>.6&&!q.out&&!(q.sk>t)&&Math.abs(q.b-S.cb)<.06&&Math.abs(wrap(Math.atan2(q.x-M.x,q.z-M.z)-M.yaw))<(S.lim||.85)-.06); if(h){ S.h=h; S.hold=0; } } if(S.h){ S.hold+=dt; if(S.hold>2.6&&!S.h.on&&!(S.err>.10)){ S.h.on=true; } if(S.h.on&&(S.h.out>2.2||S.hold>60||!S.h.out&&S.h.k<=0)){ S.h=null; } } else { const e=Math.min(1,(SW+.03-Math.abs(S.b)*(Math.sign(S.b)===S.dir?1:-1))/.22); S.b+=S.dir*dt*(m==='hot'?1.7:2.3)/RD*Math.max(.12,e); if(S.b*S.dir>SW) S.dir*=-1; } tb=S.b; }
      if(m==='crew') tb=S.crew; const sd=FAR*tb/SW; let tx=Math.cos(A0)*sd-Math.sin(A0)*2, tz=-Math.sin(A0)*sd-Math.cos(A0)*2; ty=A0+tb; if(m==='say'){ tx=VIL[0]; tz=VIL[1]+31+2*Math.sin(t*.12); ty=Math.PI; } else if(m==='crew') S.b=Math.max(-SW,Math.min(SW,tb));
      // 몸통: 조명을 켜면 진화대 쪽을 보고, 카메라는 머리만 돌려 찾음. 머리가 돌 수 있는 각도를 넘으면 무리하지 않고 놓은 뒤 다음 잔불을 찾음
      const L=S.lim||.85, cd=m==='hot'?A0+(S.h?S.h.b:S.cb??S.b):null; if(S.lit&&m!=='say') ty=Math.atan2(S.lit[0]-M.x,S.lit[2]-M.z); const brg=(a,r)=>Math.atan2(Math.sin(a)*r-M.x,Math.cos(a)*r-M.z);
      if(S.h){ S.ov=Math.abs(wrap(brg(A0+S.h.b,S.h.r)-M.yaw))>L?(S.ov||0)+dt:0; if(S.ov>1.2){ S.h.sk=t+9; S.h=null; S.ov=0; } }
      // 부드럽게 따라가기: 속도와 가속도에 한계를 둠
      let ex=tx-M.x, ez=tz-M.z; const d=Math.hypot(ex,ez)||1e-6, v=Math.min(4.6,Math.sqrt(2*.9*d),d*1.1); let ax=(ex/d*v-M.vx)*2.2, az=(ez/d*v-M.vz)*2.2; const al=Math.hypot(ax,az); if(al>1.7){ ax*=1.7/al; az*=1.7/al; } M.ax+=(ax-M.ax)*(1-Math.exp(-4*dt)); M.az+=(az-M.az)*(1-Math.exp(-4*dt)); M.vx+=M.ax*dt; M.vz+=M.az*dt; M.x+=M.vx*dt; M.z+=M.vz*dt; { const w=wrap(ty-M.yaw), r=Math.max(-.62,Math.min(.62,w*1.1)); M.wy=(M.wy||0)+(r-(M.wy||0))*(1-Math.exp(-2.5*dt)); M.yaw+=M.wy*dt; }
      { let h=0; for(let i=0;i<9;i++){ const r=i?4:0; h+=hill(M.x+M.vx+Math.cos(i*.785)*r,M.z+M.vz+Math.sin(i*.785)*r)/9; } const y=h-hill(0,0), w=y-M.y; M.vy=(M.vy||0)+(Math.max(-1.1,Math.min(1.1,w*.9))-(M.vy||0))*(1-Math.exp(-2.5*dt)); M.y+=M.vy*dt; }      // 비탈을 따라 고도를 올리고 내려 땅에서 늘 같은 높이로
      // 짐벌이 볼 곳
      let q; if(m==='crew') q=[PP[SN+1].x,PP[SN+1].y+.4,PP[SN+1].z]; else if(S.h) q=[S.h.x,S.h.y-.3,S.h.z]; else if(m==='say') q=[VIL[0],hill(VIL[0],VIL[1])+1,VIL[1]]; else { const a=cd??M.yaw, r=fr(a); q=[Math.sin(a)*r,hill(Math.sin(a)*r,Math.cos(a)*r)+1,Math.cos(a)*r]; } V[0]=q[0]-M.x; V[1]=q[1]-.54-M.y; V[2]=q[2]-M.z; K.look=V;
      // 조명은 카메라와 따로 진화대를 비춤: 기체 앞쪽에서 가장 가까운 조를 골라 부드럽게 옮겨 감
      if(!S.lamp||m==='say') S.lit=null; else { const of=i=>PP[i*SN+1], rf=cd===null?M.yaw:brg(cd,S.h?S.h.r:fr(cd)), off=i=>Math.abs(wrap(Math.atan2(of(i).x-M.x,of(i).z-M.z)-rf)); if(m==='crew') S.li=1; else if(S.li===undefined||!S.lit||!S.h&&off(S.li)>(cd===null?.45:L-.10)){ const o=S.li, n=[0,1,2].sort((a,b)=>off(a)-off(b))[0]; if(!S.lit||o===undefined||off(n)<off(o)-.14) S.li=n; }
        const p=of(S.li); if(!S.lit) S.lit=[p.x,p.y+.4,p.z,0]; else { const a=S.lit, ex=p.x-a[0], ez=p.z-a[2], d=Math.hypot(ex,ez); a[3]+=(Math.min(6.5,d*1.8)-a[3])*(1-Math.exp(-3*dt)); const f=d>1e-4?Math.min(1,a[3]*dt/d):0; a[0]+=ex*f; a[2]+=ez*f; a[1]=hill(a[0],a[2])+.4; } }
      if(m!=='say') for(let i=0;i<NB;i++){ const b=((i+.5)/NB*2-1)*WB; if(Math.abs(wrap(A0+b-(cd??M.yaw)))<.40) seen[i]=1; } },
    get pct(){ let a=0,n=0; for(let i=0;i<NB;i++){ const b=((i+.5)/NB*2-1)*WB; if(Math.abs(b)<SW+.30){ n++; a+=seen[i]; } } return Math.round(a/n*100); },
    get len(){ let s=0; for(let i=0;i<NB;i++) if(seen[i]) s+=fr(A0+((i+.5)/NB*2-1)*WB)*2*WB/NB; return Math.round(s/.44/10)*10; },
    // 오른쪽 작은 지도: 훑은 만큼 화선이 그려짐
    draw(c,on) { const w=c.clientWidth, h=c.clientHeight, d=Math.min(2,devicePixelRatio||1); if(!w) return; if(c.width!==Math.round(w*d)){ c.width=Math.round(w*d); c.height=Math.round(h*d); } const x=c.getContext('2d'); x.setTransform(d,0,0,d,0,0); x.clearRect(0,0,w,h); const k=Math.min(w/118,h/112), X=p=>w/2-p*k, Y=q=>h/2+(q+0)*-k+ -1*k*0;
      const G=x.createLinearGradient(0,0,0,h); G.addColorStop(0,'#2a1710'); G.addColorStop(.45,'#1c2415'); G.addColorStop(1,'#1d2a18'); x.fillStyle=G; x.beginPath(); x.roundRect?.(0,0,w,h,7); x.fill(); x.save(); x.clip();
      const arc=(f,a,b,n=60)=>{ x.beginPath(); for(let i=0;i<=n;i++){ const e=a+(b-a)*i/n, r=f(e); x[i?'lineTo':'moveTo'](X(Math.sin(A0+e)*r),Y(Math.cos(A0+e)*r)); } };
      x.lineCap='round'; x.lineJoin='round'; x.setLineDash([3,4]); x.strokeStyle='rgba(255,255,255,.30)'; x.lineWidth=1.3; arc(e=>fr(A0+e),-WB,WB); x.stroke(); x.setLineDash([]);
      for(const [lw,cl] of [[9,'rgba(255,70,10,.28)'],[4.2,'#ff5a1e'],[1.6,'#ffd257']]){ x.strokeStyle=cl; x.lineWidth=lw; let s=-1; for(let i=0;i<=NB;i++){ if(i<NB&&seen[i]){ if(s<0) s=i; } else if(s>=0){ arc(e=>fr(A0+e),(s/NB*2-1)*WB,(i/NB*2-1)*WB,(i-s)*2); x.stroke(); s=-1; } } }
      x.strokeStyle='rgba(214,178,120,.75)'; x.lineWidth=1.4; arc(rb,-1.45,1.45); x.stroke();      // 방화선
      x.fillStyle='#ffe1a6'; for(const [a,b] of [[-5,-3],[0,-5],[5,-3],[-3,3],[3,2],[0,6]]) x.fillRect(X(VIL[0]+a)-1.6,Y(VIL[1]+b)-1.6,3.2,3.2);
      if(on?.has('v1')&&S.mode==='say'){ const q=performance.now()/1600%1; x.strokeStyle=`rgba(255,255,255,${.8*(1-q)})`; x.lineWidth=1.6; x.beginPath(); x.arc(X(M.x),Y(M.z),3+q*26*k,0,7); x.stroke(); }
      for(const p of PP) if(p.tm!==-1){ x.fillStyle=p.tm>=0?'#eaf6ff':'#5cc8ff'; x.beginPath(); x.arc(X(p.x),Y(p.z),p.tm>=0?2.4:1.9,0,7); x.fill(); }
      for(const q of HOT) if(q.on){ x.fillStyle=q.out?'#3dff9a':'#ff2e2e'; x.strokeStyle='#fff'; x.lineWidth=1.3; x.beginPath(); x.arc(X(q.x),Y(q.z),3.8,0,7); x.fill(); x.stroke(); }
      x.translate(X(M.x),Y(M.z)); x.rotate(-M.yaw); x.fillStyle='#ffe11a'; x.strokeStyle='#141414'; x.lineWidth=1; x.beginPath(); x.moveTo(0,-7); x.lineTo(5,5.5); x.lineTo(0,2.6); x.lineTo(-5,5.5); x.closePath(); x.fill(); x.stroke(); x.restore(); },
    get text(){ return S.mode==='say'?'마을 대피 방송':S.mode==='crew'?'진화대 길 비추기':S.mode==='hot'?`진압한 잔불 ${S.n||0}곳${S.lamp?' · 진화대 조명':''}`:`화선 정찰 · ${this.len.toLocaleString('ko-KR')} m`; } };
}
