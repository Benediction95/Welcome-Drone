/* 지형 측량 배경(산업용)의 땅: 언덕을 계단처럼 깎은 자리, 흙·자갈 더미, 터파기한 구덩이, 공사용 길, 둘레의 나무.
   높이·그늘을 한 번만 계산해 점마다 담아 두므로 화면을 그릴 때는 가벼움. 좌표는 경로(world.js farmRoute)와 같은 미터 */
export const HX=48, HZ=58;
const hs=(x,y)=>{ let a=(x*374761393+y*668265263)|0; a=Math.imul(a^(a>>>13),1274126177); return ((a^(a>>>16))>>>0)/4294967296; }, F=Math.floor, C=(x,a,b)=>x<a?a:x>b?b:x, S=(a,b,x)=>{ x=C((x-a)/(b-a),0,1); return x*x*(3-2*x); }, M=(a,b,t)=>a+(b-a)*t;
const n2=(x,y)=>{ const i=F(x), j=F(y); let f=x-i, g=y-j; f=f*f*(3-2*f); g=g*g*(3-2*g); return M(M(hs(i,j),hs(i+1,j),f),M(hs(i,j+1),hs(i+1,j+1),f),g); }, fb=(x,y,o=4)=>{ let a=.5,s=0,t=0; for(let k=0;k<o;k++){ s+=a*n2(x,y); t+=a; a*=.5; const q=1.6*x+1.2*y; y=-1.2*x+1.6*y+7.3; x=q; } return s/t; };
const PILE=[[-16,-13,4.9,1,0],[-18.5,-3.5,3.7,1.15,1],[3.5,-10,4.4,.9,0],[7,-21,3.6,1.1,1],[-13.5,7,3.3,1,0],[-21,-20,3.4,.9,0]];      // 가로, 세로, 반지름, 길쭉한 정도, 자갈이면 1
// 구조자 수색(kind 2): 숲이 우거진 산자락과 굽이치는 계곡물. 같은 길 계산(rd)을 물길로 씀
const BROOK=[[-34,-64],[-26,-46],[-17,-34],[-14,-24],[-3,-17],[4,-8],[1,2],[-8,9],[-10,18],[-2,27],[7,34],[10,46],[18,64]]; let RS=0, BR=null, KEEP=[];
const dBr=(x,z)=>{ let m=1e9; for(const p of BR){ const a=x-p[0], b=z-p[1], d=a*a+b*b; if(d<m) m=d; } return Math.sqrt(m); };
const ROAD=[[-5,-64],[-4,-44],[-3,-30],[-8,-14],[-7,0],[-3,10],[4,15.5],[7,24],[14,31],[24,33],[34,30],[46,34],[60,40]];
const cat=(P,n)=>{ const o=[]; for(let i=0;i<P.length-1;i++){ const a=P[Math.max(0,i-1)],b=P[i],c=P[i+1],d=P[Math.min(P.length-1,i+2)]; for(let k=0;k<n;k++){ const t=k/n, f=q=>.5*(2*b[q]+(c[q]-a[q])*t+(2*a[q]-5*b[q]+4*c[q]-d[q])*t*t+(3*b[q]-a[q]-3*c[q]+d[q])*t*t*t); o.push([f(0),f(1)]); } } return o; };
const edge=(x,z)=>S(HX-1,HX-15,Math.abs(x))*S(HZ-1,HZ-15,Math.abs(z));
const hillC=(x,z)=>{ const a=S(-.05,.75,((13-x)*.86+(10-z)*.10+9)/17+(fb(x*.12+3,z*.12)-.5)*.5); return a*S(23,15,Math.hypot(x-17,(z-15)*.9)); };      // 언덕에서 깎아 낸 쪽
const pit=(x,z)=>{ const u=Math.abs(x+15)-3.6, v=Math.abs(z-21)-4.6, d=Math.hypot(Math.max(u,0),Math.max(v,0))+Math.min(Math.max(u,v),0)+(fb(x*.35,z*.35)-.5)*1.1; return S(2.0,-.2,d); };
function wild(x,z) { const d=dBr(x,z), b=S(2.5,24,d); let h=(fb(x*.048+2,z*.048+5)-.26)*19*b+(fb(x*.17,z*.17,3)-.5)*1.5*S(1,9,d); h=M(h,Math.max(h,.25),S(9,2,d)); for(const [a,c] of KEEP){ const q=Math.hypot(x-a,z-c); if(q<4) h=M(h,(fb(a*.048+2,c*.048+5)-.26)*19*S(2.5,24,dBr(a,c)),S(4,1.2,q)); } h-=1.15*S(4.6,1.1,d); return h*edge(x,z); }
function base(x,z) { if(RS) return wild(x,z); const w=(fb(x*.06+9,z*.06)-.5)*8, d=Math.hypot(x-17+w*.5,(z-15)*.86+w*.4); let h=(fb(x*.035+2,z*.035+5)-.42)*5.2+(fb(x*.16,z*.16,3)-.5)*.7; const yard=S(1.25,.72,Math.hypot((x+7)/18,(z+5)/21)+(fb(x*.1,z*.1)-.5)*.35); h=M(h,.25+(fb(x*.2,z*.2)-.5)*.35,yard); let H=8.4*Math.exp(-d*d/170);
  const c=hillC(x,z); if(c>0){ const q=1.75, t=H/q, i=F(t), k=q*(i+S(.62,.98,t-i)); H=M(H,k+(fb(x*.5,z*.5,2)-.5)*.22,c); } h+=H; h-=2.7*pit(x,z);
  for(const [a,b,r,e,g] of PILE){ const u=x-a, v=(z-b)/e, d2=Math.hypot(u,v)+(fb(x*.5+a,z*.5)-.5)*r*.28; h+=Math.max(0,.66*(Math.sqrt((r+.35)**2)-Math.sqrt(d2*d2+.35*r*.35)))*S(r+.3,r-.4,d2); }
  return h*edge(x,z); }
export function makeTerrain(LITE,sun,kind=1,keep=[]) { RS=kind===2; KEEP=keep; BR=RS?cat(BROOK,LITE?8:14):null;
  const st=LITE?.8:.4, nx=Math.round(2*HX/st)+1, nz=Math.round(2*HZ/st)+1, N=nx*nz, H=new Float32Array(N), id=(i,j)=>j*nx+i, X=i=>-HX+i*st, Z=j=>-HZ+j*st;
  for(let j=0;j<nz;j++) for(let i=0;i<nx;i++) H[id(i,j)]=base(X(i),Z(j));
  // 길: 지나는 자리의 높이를 고르게 펴고 옆 땅과 이어 붙임
  const R=cat(RS?BROOK:ROAD,14), rh=R.map(p=>base(p[0],p[1])), rs=rh.map((_,i)=>{ let a=0,b=0; for(let k=-9;k<=9;k++){ const q=rh[C(i+k,0,rh.length-1)], w=10-Math.abs(k); a+=q*w; b+=w; } return a/b; }), rd=new Float32Array(N).fill(9), rt=new Float32Array(N);
  for(let k=0;k<R.length-1;k++){ const [ax,az]=R[k],[bx,bz]=R[k+1],dx=bx-ax,dz=bz-az,l2=dx*dx+dz*dz,l=Math.sqrt(l2); for(let j=Math.max(0,F((Math.min(az,bz)-6+HZ)/st));j<=Math.min(nz-1,F((Math.max(az,bz)+6+HZ)/st));j++) for(let i=Math.max(0,F((Math.min(ax,bx)-6+HX)/st));i<=Math.min(nx-1,F((Math.max(ax,bx)+6+HX)/st));i++){
    const t=C(((X(i)-ax)*dx+(Z(j)-az)*dz)/l2,0,1), px=X(i)-ax-dx*t, pz=Z(j)-az-dz*t, d=Math.hypot(px,pz), n=id(i,j); if(d<Math.abs(rd[n])){ rd[n]=d*(px*dz-pz*dx<0?-1:1); rt[n]=M(rs[k],rs[k+1],t); } } }
  for(let n=0;n<N;n++){ const d=Math.abs(rd[n]); if(d<6) H[n]=M(rt[n]*1,H[n],S(1.9,4.8,d)); }
  const hAt=(x,z)=>{ const a=C((x+HX)/st,0,nx-1.001), b=C((z+HZ)/st,0,nz-1.001), i=F(a), j=F(b), f=a-i, g=b-j; return Math.abs(x)>=HX||Math.abs(z)>=HZ?0:M(M(H[id(i,j)],H[id(i+1,j)],f),M(H[id(i,j+1)],H[id(i+1,j+1)],f),g); };
  // 나무: 풀이 남은 자리에만, 둘레로 갈수록 빽빽하게
  const tr=[]; for(let k=0;k<(RS?(LITE?2600:5200):LITE?1500:2600);k++){ if(RS){ const x=(hs(k,1)-.5)*2*82, z=(hs(k,2)-.5)*2*92, o=Math.max(Math.abs(x)/27,Math.abs(z)/38); if(fb(x*.075+20,z*.075)+S(.9,1.8,o)*.25<.405||dBr(x,z)<4.6||KEEP.some(p=>Math.hypot(p[0]-x,p[1]-z)<3.1)||tr.some(t=>Math.hypot(t[0]-x,t[2]-z)<2.15)) continue; tr.push([x,hAt(x,z),z,hs(k,3),hs(k,4)]); if(tr.length>(LITE?330:760)) break; continue; } const x=(hs(k,1)-.5)*2*78, z=(hs(k,2)-.5)*2*88, o=Math.max(Math.abs(x)/27,Math.abs(z)/38); if(o<.55||hillC(x,z)>.05||fb(x*.07+20,z*.07)+S(.8,1.7,o)*.26<.60) continue; const y=hAt(x,z); if(Math.abs(hAt(x+1,z)-hAt(x-1,z))>1.5) continue; if(R.some(p=>Math.hypot(p[0]-x,p[1]-z)<4)||PILE.some(p=>Math.hypot(p[0]-x,p[1]-z)<p[2]+2.2)||Math.hypot(x+15,z-21)<9.5||Math.hypot((x+7)/18,(z+5)/21)<1.05) continue;
    if(tr.some(t=>Math.hypot(t[0]-x,t[2]-z)<2.1)) continue; tr.push([x,y,z,hs(k,3),hs(k,4)]); if(tr.length>(LITE?240:460)) break; }
  const no=new Float32Array(N*3), mk=new Float32Array(N*4), po=new Float32Array(N*3), sx=sun.x/sun.y, sz=sun.z/sun.y, tH=t=>5+2.2*t[4];
  const sh=new Float32Array(N).fill(1); for(const t of tr) { const h=tH(t); for(let j=Math.max(0,F((t[2]-10+HZ)/st));j<Math.min(nz,(t[2]+10+HZ)/st);j++) for(let i=Math.max(0,F((t[0]-10+HX)/st));i<Math.min(nx,(t[0]+10+HX)/st);i++){ const u=X(i)-t[0], v=Z(j)-t[2], l=Math.hypot(sx,sz), a=-(u*sx+v*sz)/l, b=Math.abs(u*sz-v*sx)/l, k=a/(h*l); if(k>-.12&&k<1){ const w=1.55*(1-Math.max(k,0))+.15; sh[id(i,j)]=Math.min(sh[id(i,j)],M(.12,1,S(w-.45,w+.35,b))); } } }
  for(let j=0;j<nz;j++) for(let i=0;i<nx;i++){ const n=id(i,j), x=X(i), z=Z(j), h=H[n], a=H[id(Math.max(0,i-1),j)], b=H[id(Math.min(nx-1,i+1),j)], c=H[id(i,Math.max(0,j-1))], d=H[id(i,Math.min(nz-1,j+1))], gx=(b-a)/2/st, gz=(d-c)/2/st, l=Math.hypot(gx,1,gz); no.set([-gx/l,1/l,-gz/l],n*3); po.set([x,h,z],n*3);
    let v=1; for(let k=1;k<(LITE?16:30);k++){ const s=k*st*.9, y=hAt(x+sx*s*.75,z+sz*s*.75); v=Math.min(v,S(-.10,.10+s*.05,h+.03+s*.75-y)); if(v<=0) break; }      // 해 쪽으로 가며 가리는 땅이 있는지
    let o=0; for(let k=0;k<8;k++){ const A=k*.785, r=k%2?1.2:2.6; o+=Math.max(0,(hAt(x+Math.cos(A)*r,z+Math.sin(A)*r)-h)/r); } const ao=1/(1+o*.30);
    const E=edge(x,z), nn=(fb(x*.22+4,z*.22,4)-.5), yard=S(1.12,.86,Math.hypot((x+7)/18,(z+5)/21)+nn*.55), cut=S(.12,.5,hillC(x,z)+nn*.5), pt=S(.02,.25,pit(x,z)+nn*.12), road=S(2.9,1.7,Math.abs(rd[n])+nn*2.2), stp=S(.75,1.1,Math.hypot(gx,gz)+nn*.4);
    let dirt=Math.max(yard,cut,pt,road,stp*.85), gv=road*.55; for(const [q,w,r,e,g] of PILE){ const u=S(r+.7,r-.2,Math.hypot(x-q,(z-w)/e)+nn*1.6); dirt=Math.max(dirt,u); if(g) gv=Math.max(gv,u); else gv*=1-u; } if(RS){ const D=Math.abs(rd[n]); dirt=Math.max(S(5.2,2.6,D+nn*3),S(.42,.85,Math.hypot(gx,gz)+nn*.5)*.9,S(.52,.72,fb(x*.11+60,z*.11))*.62); gv=S(3.9,2.1,D+nn*2.6); } mk.set([dirt*S(0,.25,E),gv,M(1,v*sh[n],Math.max(S(0,.1,E),sh[n]<1?1:0)),M(1,ao,E)],n*4); }
  if(RS) for(let j=0;j<nz;j++) for(let i=0;i<nx;i++){ const n=id(i,j); rd[n]=Math.abs(rd[n])+2.4*Math.max(S(HZ-15,HZ-3,Math.abs(Z(j))),S(HX-15,HX-3,Math.abs(X(i)))); }      // 물길은 숲 가장자리에서 좁아지며 사라짐
  const ix=new Uint32Array((nx-1)*(nz-1)*6); let q=0; for(let j=0;j<nz-1;j++) for(let i=0;i<nx-1;i++){ const a=id(i,j); ix.set([a,a+nx,a+1,a+1,a+nx,a+nx+1],q); q+=6; }
  // 지도에 깔 작은 그림 (위에서 본 땅)
  const cv=document.createElement('canvas'), W=160, V=Math.round(W*HZ/HX), g=(cv.width=W,cv.height=V,cv.getContext('2d')), im=g.createImageData(W,V); for(let y=0;y<V;y++) for(let x=0;x<W;x++){ const i=nx-1-Math.round(x/(W-1)*(nx-1)), j=nz-1-Math.round(y/(V-1)*(nz-1)), n=id(i,j), k=mk[n*4], s=(.45+.55*mk[n*4+2])*C(.62+.55*(no[n*3]*.7+no[n*3+2]*.2)/.5+.25,.35,1.5); im.data.set([M(74,168,k)*s,M(92,140,k)*s,M(52,106,k)*s,255],(y*W+x)*4); } g.putImageData(im,0,0); if(RS){ g.strokeStyle='#3f6f86'; g.lineWidth=5; g.lineJoin='round'; g.beginPath(); R.forEach((p,i)=>g[i?'lineTo':'moveTo']((1-(p[0]+HX)/2/HX)*W,(1-(p[1]+HZ)/2/HZ)*V)); g.stroke(); }
  for(const t of tr) if(Math.abs(t[0])<HX&&Math.abs(t[2])<HZ){ g.fillStyle='#26351f'; g.beginPath(); g.arc((1-(t[0]+HX)/2/HX)*W,(1-(t[2]+HZ)/2/HZ)*V,2.4,0,7); g.fill(); }
  return { po, no, mk, rd, ix, tr, thumb:cv, hAt, R };
}
