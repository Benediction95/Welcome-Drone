// 입체 전나무 한 그루(높이 1): 줄기에서 층층이 뻗은 가지 장마다 p_bough 그림을 입힘. 늘 화면을 보는 판이 아니라서 돌려 보면 옆모습이 바뀜
export function makeTree(LITE) {
  const po=[], no=[], uv=[], ao=[], ix=[]; let sd=11; const R=()=>(sd=(sd*16807)%2147483647)/2147483647, G=2.39996;
  const W=LITE?11:23, NS=LITE?1:2; let az=0;
  const v=(p,n,u,a)=>{ po.push(...p); no.push(...n); uv.push(...u); ao.push(...a); return po.length/3-1; };
  for(let k=0;k<W;k++){ const q=k/(W-1), y=.075+.875*Math.pow(q,.92), Lb=(.285*Math.pow(1-y,.86)+.020)*(LITE?1.12:1), n=Math.round((LITE?5:7)*(1-q*.40)); az+=1.1;
    for(let i=0;i<n;i++){ const a=az+i/n*6.28318+(R()-.5)*.5, L=Lb*(.70+.50*R()), up=.62*q*q-.20*(1-q)+(R()-.5)*.26, y0=y+(R()-.5)*.05, cx=Math.cos(a), cz=Math.sin(a), wd=L*(LITE?.42:.33+.08*R()), t=Math.floor(R()*3.999), u0=(t%2)*.5, v0=(t>>1)*.5, id=[];
      for(let s=0;s<=NS;s++){ const f=s/NS, r=.004+f*L, yy=y0+up*r-.55*f*f*L*(1-q*.8); for(const e of [-1,0,1]){ const x=cx*r-cz*e*wd, z=cz*r+cx*e*wd, dy=-Math.abs(e)*wd*.62; const ln=Math.hypot(cx*.75-cz*e*.55,.72,cz*.75+cx*e*.55); id.push(v([x,yy+dy,z],[(cx*.75-cz*e*.55)/ln,.72/ln,(cz*.75+cx*e*.55)/ln],[u0+(.006+f*.988)*.5,v0+(.5+e*.488)*.5],[f,y])); } }
      for(let s=0;s<NS;s++) for(let e=0;e<2;e++){ const b=s*3+e; ix.push(id[b],id[b+1],id[b+3],id[b+1],id[b+4],id[b+3]); } } }
  // 안쪽을 채우는 어두운 심과 밑동 (uv.x < 0 이면 그림 없이 칠함)
  const ring=LITE?6:9, cone=(r0,y0,r1,y1,c)=>{ const id=[]; for(let i=0;i<=ring;i++){ const a=i/ring*6.28318, x=Math.cos(a), z=Math.sin(a); id.push(v([x*r0,y0,z*r0],[x,.3,z],[c,0],[0,y0]),v([x*r1,y1,z*r1],[x,.3,z],[c,0],[.1,y1])); } for(let i=0;i<ring;i++) ix.push(id[i*2],id[i*2+1],id[i*2+2],id[i*2+1],id[i*2+3],id[i*2+2]); };
  cone(.016,-.03,.013,.14,-2); cone(.115,.10,.004,.95,-1);
  return { po:new Float32Array(po), no:new Float32Array(no), uv:new Float32Array(uv), ao:new Float32Array(ao), ix:new Uint16Array(ix) };
}
