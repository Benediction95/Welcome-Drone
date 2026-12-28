/* 구조자 수색 배경(산업용)의 조난자 세 명: 손 흔드는 사람, 앉아 있는 사람, 쓰러진 사람 + 주황색 천막과 배낭.
   점마다 색(co)·온도(ht)·흔드는 팔(wv: 0 이면 가만히)을 담아 photo.js 의 셰이더 하나로 그림. 좌표는 미터 */
export const MEN=[[34,46,2.4,'sit'],[45,2,.7,'lie'],[6,-84,-2.2,'wave']], TENT=[30.6,44.2];      // 가로, 세로, 보는 방향, 자세
// men·tent 를 주면 그 자리에 놓음 (한 바퀴마다 자리를 새로 뽑음)
export function makePeople(hAt,LITE,at=MEN,tent=TENT) {
  const po=[],no=[],co=[],ht=[],wv=[],ix=[], n=LITE?7:12, m=LITE?3:5;
  const nz=a=>{ const l=Math.hypot(...a)||1; return a.map(q=>q/l); }, X=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  let T0=null; const put=(p,q,c,t,w)=>{ const [P,N]=T0(p,q); po.push(...P); no.push(...N); co.push(...c); ht.push(t); wv.push(...w); return po.length/3-1; };
  // 두 점을 잇는 둥근 토막 (양 끝은 반구). sq = 앞뒤로 납작한 정도
  const cap=(a,b,r0,r1,c,t,sq=1,w=[0,0,0,0])=>{ const d=nz(b.map((q,i)=>q-a[i])), s=nz(X(d,Math.abs(d[2])>.9?[1,0,0]:[0,0,1])), u=X(s,d), rows=[]; for(let k=0;k<=m;k++){ const e=-Math.PI/2*(1-k/m); rows.push([a,r0,Math.sin(e),Math.cos(e)]); } for(let k=0;k<=m;k++){ const e=Math.PI/2*k/m; rows.push([b,r1,Math.sin(e),Math.cos(e)]); }
    let p=null; for(const [o,r,h,g] of rows){ const id=[]; for(let k=0;k<=n;k++){ const A=k/n*6.2831853, N=s.map((q,i)=>(q*Math.cos(A)+u[i]*Math.sin(A)*sq)*g+d[i]*h); id.push(put(o.map((q,i)=>q+N[i]*r),nz(N),c,t,w)); } if(p) for(let k=0;k<n;k++) ix.push(p[k],id[k],p[k+1],p[k+1],id[k],id[k+1]); p=id; } };
  const SK=[.52,.30,.20], HA=[.035,.028,.024], SH=[.05,.045,.04];
  const body=(J,P,q)=>{      // q = 마디 자리
    cap(q.hip,q.chest,.150,.175,J,.80,.68); cap(q.chest.map((v,i)=>v+(i===1&&q.up?.06:0)),q.neck,.12,.06,J,.84,.8); cap(q.neck,q.head,.055,.06,SK,1); cap(q.head,q.head.map((v,i)=>v+q.hd[i]*.05),.098,.10,SK,1.05); cap(q.head.map((v,i)=>v+q.hd[i]*.045-q.f[i]*.022),q.head.map((v,i)=>v+q.hd[i]*.075-q.f[i]*.015),.104,.098,HA,.82);
    for(const s of [0,1]){ const [h,k,f]=q.leg[s]; cap(h,k,.088,.062,P,.74); cap(k,f,.062,.045,P,.70); cap(f,f.map((v,i)=>v+q.toe[i]*.15),.048,.040,SH,.62); const [a,e,c]=q.arm[s], w=q.wave?[q.arm[s][0][0],q.arm[s][0][1],q.arm[s][0][2],s?1:-1]:[0,0,0,0]; cap(a,e,.062,.050,J,.80,1,w); cap(e,c,.050,.036,J,.82,1,w); cap(c,c.map((v,i)=>v+(v-e[i])*.30),.040,.034,SK,1.08,1,w); } };
  const men=at.map(([x,z,a,k],i)=>{ const y=hAt(x,z), cs=Math.cos(a), sn=Math.sin(a), gx=(hAt(x+.6,z)-hAt(x-.6,z))/1.2, gz=(hAt(x,z+.6)-hAt(x,z-.6))/1.2; T0=(p,q)=>{ const X0=cs*p[0]+sn*p[2], Z0=-sn*p[0]+cs*p[2]; return [[x+X0,y+p[1]+(k==='lie'?gx*X0+gz*Z0:0),z+Z0],[cs*q[0]+sn*q[2],q[1],-sn*q[0]+cs*q[2]]]; };
    if(k==='wave'){ body([.80,.16,.03],[.06,.075,.10],{hip:[0,.98,0],chest:[0,1.32,0],neck:[0,1.50,0],head:[0,1.60,.01],hd:[0,1,0],f:[0,0,1],toe:[0,-.1,1],wave:1,leg:[[[-.09,.92,0],[-.13,.50,.03],[-.15,.09,-.02]],[[.09,.92,0],[.13,.50,.03],[.15,.09,-.02]]],arm:[[[-.19,1.40,0],[-.42,1.60,.03],[-.36,1.88,.05]],[[.19,1.40,0],[.42,1.60,.03],[.36,1.88,.05]]]}); cap([0,1.12,-.19],[0,1.34,-.19],.13,.12,[.10,.22,.30],.55,.8); }
    if(k==='sit'){ body([.78,.50,.04],[.09,.085,.08],{hip:[0,.16,0],chest:[0,.52,.07],neck:[0,.68,.12],head:[0,.77,.16],hd:[0,.96,.28],f:[0,-.2,1],toe:[0,-.1,1],leg:[[[-.09,.13,.05],[-.14,.46,.38],[-.13,.08,.60]],[[.09,.13,.05],[.14,.42,.40],[.15,.08,.66]]],arm:[[[-.19,.58,.08],[-.24,.38,.28],[-.06,.42,.44]],[[.19,.58,.08],[.24,.38,.28],[.06,.40,.44]]]}); cap([.62,.14,-.12],[.62,.40,-.12],.17,.14,[.42,.05,.04],.42,.8); }
    if(k==='lie'){ body([.05,.22,.62],[.13,.12,.10],{hip:[0,.15,0],chest:[0,.17,.36],neck:[.01,.15,.54],head:[.03,.13,.65],hd:[.1,0,1],f:[.5,.8,0],toe:[.4,.9,0],leg:[[[-.09,.12,-.05],[-.20,.18,-.46],[-.16,.07,-.86]],[[.09,.12,-.05],[.30,.12,-.36],[.16,.07,-.70]]],arm:[[[-.19,.15,.42],[-.46,.09,.36],[-.62,.07,.58]],[[.19,.15,.42],[.40,.09,.22],[.24,.10,.02]]]}); }
    return [x,y+(k==='wave'?1.1:k==='sit'?.45:.2),z,k==='wave'?1.0:k==='sit'?.62:.62]; });
  // 앉은 사람 옆의 작은 비상 천막 (주황색)
  { const [x,z]=tent, y=hAt(x,z)-.05, a=.9, cs=Math.cos(a), sn=Math.sin(a), C=[.86,.24,.03], V=(p,q)=>{ po.push(x+cs*p[0]+sn*p[2],y+p[1],z-sn*p[0]+cs*p[2]); no.push(cs*q[0]+sn*q[2],q[1],-sn*q[0]+cs*q[2]); co.push(...C); ht.push(.36); wv.push(0,0,0,0); return po.length/3-1; }, N=8, id=[]; for(let j=0;j<=N;j++) for(let i=0;i<=N;i++){ const u=i/N*2-1, v=j/N*2-1, h=1.05*Math.pow(1-Math.abs(u),.85)-.10*(1-v*v)*(1-Math.abs(u)), q=nz([Math.sign(u||1)*1.1,.9,v*.2]); id.push(V([u*.95,h,v*1.15],q)); } for(let j=0;j<N;j++) for(let i=0;i<N;i++){ const k=j*(N+1)+i; ix.push(id[k],id[k+N+1],id[k+1],id[k+1],id[k+N+1],id[k+N+2]); } }
  return { po:new Float32Array(po), no:new Float32Array(no), co:new Float32Array(co), ht:new Float32Array(ht), wv:new Float32Array(wv), ix:new Uint32Array(ix), men };
}
