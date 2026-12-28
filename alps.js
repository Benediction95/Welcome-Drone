/* 구조자 수색 배경(산업용)의 산악 지형: 굽이치는 계곡을 가운데 두고 양쪽으로 산비탈이 솟고, 그 뒤로 눈 덮인 봉우리가 사방을 둘러쌈.
   가운데(HX × HZ)는 촘촘하고 멀수록 성긴 격자 한 장이라 이어 붙인 자리가 없음. 좌표는 경로(world.js farmRoute)와 같은 미터 */
export const HX=78, HZ=120, FAR=640;
const hs=(x,y)=>{ let a=(x*374761393+y*668265263)|0; a=Math.imul(a^(a>>>13),1274126177); return ((a^(a>>>16))>>>0)/4294967296; }, F=Math.floor, C=(x,a,b)=>x<a?a:x>b?b:x, S=(a,b,x)=>{ x=C((x-a)/(b-a),0,1); return x*x*(3-2*x); }, M=(a,b,t)=>a+(b-a)*t;
const n2=(x,y)=>{ const i=F(x), j=F(y); let f=x-i, g=y-j; f=f*f*(3-2*f); g=g*g*(3-2*g); return M(M(hs(i,j),hs(i+1,j),f),M(hs(i,j+1),hs(i+1,j+1),f),g); }, fb=(x,y,o=4)=>{ let a=.5,s=0,t=0; for(let k=0;k<o;k++){ s+=a*n2(x,y); t+=a; a*=.5; const q=1.6*x+1.2*y; y=-1.2*x+1.6*y+7.3; x=q; } return s/t; };
// 능선처럼 날이 선 무늬 (0~1)
const rg=(x,y,o)=>{ let a=.5,s=0,t=0,w=1; for(let k=0;k<o;k++){ let v=1-Math.abs(2*n2(x,y)-1); v*=v; s+=a*v*w; t+=a; w=C(v*1.6,.25,1); a*=.5; const q=1.6*x+1.2*y; y=-1.2*x+1.6*y+3.1; x=q; } return s/t; };
export const bx=z=>9*Math.sin(z*.036+.4)+5*Math.sin(z*.083+1.2);                     // 계곡물이 지나는 자리
export const db=(x,z)=>{ const d=(bx(z+.5)-bx(z-.5)); return (x-bx(z))/Math.sqrt(1+d*d); };
let KEEP=[];
function raw(x,z) { const b=db(x,z), d=Math.abs(b), r=Math.hypot(x,z), R=rg(x*.0125+3.3,z*.0125+1.7,r<200?5:4), L=rg(x*.0042+7.1,z*.0042+2.6,4);
  let h=S(2,62,d)*(12+42*R)+(fb(x*.055+2,z*.055+5,4)-.5)*9*S(5,26,d)+(fb(x*.2,z*.2,3)-.5)*1.5*S(1.5,9,d);
  h+=S(46,330,d)*(40+235*L*L+40*R)+S(125,430,Math.abs(z))*(20+150*L+26*R);            // 뒤로 갈수록 높은 봉우리
  h-=1.2*S(4.8,1.1,d)*S(HZ+60,HZ,Math.abs(z)); return h+C(z,-160,160)*.035; }
const base=(x,z)=>{ let h=raw(x,z); for(const [a,c] of KEEP){ const q=Math.hypot(x-a,z-c); if(q<5.5) h=M(h,M(raw(a,c),h,.18),S(5.5,1.6,q)); } return h; };
export async function makeAlps(LITE,sun,keep,yl) { KEEP=keep;
  const st=LITE?1.7:.9, gr=LITE?1.066:1.030, half=H=>{ const n=Math.ceil(H/st), a=[]; for(let i=0;i<=n;i++) a.push(i*st); let s=st; while(a[a.length-1]<FAR){ s*=gr; a.push(a[a.length-1]+s); } return a; }, ax=H=>{ const a=half(H); return Float32Array.from([...a.slice(1).reverse().map(v=>-v),...a]); };
  const X=ax(HX), Z=ax(HZ), nx=X.length, nz=Z.length, N=nx*nz, H=new Float32Array(N), id=(i,j)=>j*nx+i;
  // 자리 → 칸 (고르지 않은 격자라 이분 탐색)
  const fi=(A,v)=>{ let a=0,b=A.length-1; while(b-a>1){ const m=(a+b)>>1; if(A[m]<=v) a=m; else b=m; } return a; };
  for(let j=0;j<nz;j++){ for(let i=0;i<nx;i++) H[id(i,j)]=base(X[i],Z[j]); if(j%36===35) await yl(); }
  const hAt=(x,z)=>{ x=C(x,X[0],X[nx-1]); z=C(z,Z[0],Z[nz-1]); const i=fi(X,x), j=fi(Z,z), f=(x-X[i])/(X[i+1]-X[i]), g=(z-Z[j])/(Z[j+1]-Z[j]); return M(M(H[id(i,j)],H[id(i+1,j)],f),M(H[id(i,j+1)],H[id(i+1,j+1)],f),g); };
  const slope=(x,z,e=1)=>Math.hypot(hAt(x+e,z)-hAt(x-e,z),hAt(x,z+e)-hAt(x,z-e))/2/e;
  // 가까운 숲: 가지가 있는 나무
  const tr=[], G=new Map(), key=(x,z)=>F(x/2.3)+','+F(z/2.3), free=(x,z)=>{ const a=F(x/2.3), b=F(z/2.3); for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++){ const q=G.get((a+i)+','+(b+j)); if(q&&Math.hypot(q[0]-x,q[1]-z)<2.2) return false; } return true; }, max=LITE?520:1700;
  for(let k=0;k<(LITE?5000:16000)&&tr.length<max;k++){ const x=(hs(k,1)-.5)*2*(HX+4), z=(hs(k,2)-.5)*2*(HZ+4), d=Math.abs(db(x,z)); if(d<5||fb(x*.06+20,z*.06)<.44||slope(x,z)>.85||KEEP.some(p=>Math.hypot(p[0]-x,p[1]-z)<4.2)||!free(x,z)) continue; tr.push([x,hAt(x,z),z,hs(k,3),hs(k,4)]); G.set(key(x,z),[x,z]); } await yl();
  // 그 바깥 숲: 같은 나무를 가볍게
  const mt=[]; if(!LITE) for(let k=0;k<9000&&mt.length<1700;k++){ const x=(hs(k,21)-.5)*2*(HX+62), z=(hs(k,22)-.5)*2*(HZ+58); if(Math.abs(x)<HX+3&&Math.abs(z)<HZ+3||Math.abs(db(x,z))<5.5||fb(x*.03+31,z*.03)<.42||slope(x,z)>.95) continue; mt.push([x,hAt(x,z),z,hs(k,23),hs(k,24)*1.6]); } await yl(); const mx=LITE?3:63, mz=LITE?3:59;
  // 먼 숲: 단순한 입체 나무 (자리, 크기, 색)
  const ft=[]; for(let k=0;k<(LITE?3500:16000)&&ft.length<(LITE?900:4600)*4;k++){ const a=hs(k,11)*6.2832, r=60+330*Math.pow(hs(k,12),1.25), x=Math.sin(a)*r, z=Math.cos(a)*r*1.1; if(Math.abs(x)<HX+mx&&Math.abs(z)<HZ+mz) continue; const y=hAt(x,z); if(y>96||fb(x*.02+31,z*.02)<.40+.0016*y||slope(x,z,3)>1.15||Math.abs(db(x,z))<6) continue; ft.push(x,y-.3,z,hs(k,13)); if(k%2500===0) await yl(); }
  const no=new Float32Array(N*3), mk=new Float32Array(N*4), po=new Float32Array(N*3), rd=new Float32Array(N), sx=sun.x/sun.y, sz=sun.z/sun.y;
  const sh=new Float32Array(N).fill(1); for(const t of tr){ const h=5+2.2*t[4], i0=fi(X,t[0]-10), i1=fi(X,t[0]+10), j0=fi(Z,t[2]-10), j1=fi(Z,t[2]+10), l=Math.hypot(sx,sz); for(let j=j0;j<=j1;j++) for(let i=i0;i<=i1;i++){ const u=X[i]-t[0], v=Z[j]-t[2], a=-(u*sx+v*sz)/l, b=Math.abs(u*sz-v*sx)/l, k=a/(h*l); if(k>-.12&&k<1){ const w=1.55*(1-Math.max(k,0))+.15; sh[id(i,j)]=Math.min(sh[id(i,j)],M(.12,1,S(w-.45,w+.35,b))); } } } await yl();
  for(let j=0;j<nz;j++){ for(let i=0;i<nx;i++){ const n=id(i,j), x=X[i], z=Z[j], h=H[n], i0=Math.max(0,i-1), i1=Math.min(nx-1,i+1), j0=Math.max(0,j-1), j1=Math.min(nz-1,j+1), gx=(H[id(i1,j)]-H[id(i0,j)])/(X[i1]-X[i0]), gz=(H[id(i,j1)]-H[id(i,j0)])/(Z[j1]-Z[j0]), l=Math.hypot(gx,1,gz); no.set([-gx/l,1/l,-gz/l],n*3); po.set([x,h,z],n*3);
      const near=Math.abs(x)<HX+20&&Math.abs(z)<HZ+20, c0=near?st:Math.max(X[i1]-X[i0],Z[j1]-Z[j0])*.6; let v=1; for(let k=0,s=c0*1.2;k<(LITE?8:13);k++,s*=near?1.5:1.6){ const y=hAt(x+sx*s,z+sz*s); v=Math.min(v,S(-.12*s*.5,.10+s*.10,h+.05+s-y)); if(v<=0) break; }
      let ao=1; if(near){ let o=0; for(let k=0;k<6;k++){ const A=k*1.047, r=k%2?1.5:4; o+=Math.max(0,(hAt(x+Math.cos(A)*r,z+Math.sin(A)*r)-h)/r); } ao=1/(1+o*.30); }
      const b=db(x,z)*(1), d=Math.abs(b), nn=fb(x*.22+4,z*.22,3)-.5, sl=Math.hypot(gx,gz); rd[n]=d+4*S(HZ+14,HZ+60,Math.abs(z)); mk.set([Math.max(S(6,3,d+nn*3)*S(HZ+60,HZ+10,Math.abs(z)),S(.62,.95,sl+nn*.4)*.9),S(4.2,2.2,d+nn*2.6),v*sh[n],ao],n*4); } if(j%30===29) await yl(); }
  const ix=new Uint32Array((nx-1)*(nz-1)*6); let q=0; for(let j=0;j<nz-1;j++) for(let i=0;i<nx-1;i++){ const a=id(i,j); ix.set([a,a+nx,a+1,a+1,a+nx,a+nx+1],q); q+=6; }
  const R=[]; for(let z=-HZ;z<=HZ;z+=1) R.push([bx(z),z]);
  // 지도에 깔 작은 그림: 등고선이 있는 산악 지도
  const cv=document.createElement('canvas'), W=200, V=Math.round(W*HZ/HX), g=(cv.width=W,cv.height=V,cv.getContext('2d')), im=g.createImageData(W,V); for(let y=0;y<V;y++) for(let x=0;x<W;x++){ const wx=HX-(x+.5)/W*2*HX, wz=HZ-(y+.5)/V*2*HZ, h=hAt(wx,wz), gx=hAt(wx+1,wz)-hAt(wx-1,wz), gz=hAt(wx,wz+1)-hAt(wx,wz-1), s=C(.92-gx*.30-gz*.14,.35,1.5), t=S(8,46,h), e=Math.hypot(gx,gz)/2*2*HX/W+.02, ct=Math.abs(((h/6)%1+1)%1-.5)*6, ln=1-.30*S(.8*e+.12,.2*e,3-ct); im.data.set([M(62,150,t)*s*ln,M(84,142,t)*s*ln,M(50,118,t)*s*ln,255],(y*W+x)*4); } g.putImageData(im,0,0);
  g.strokeStyle='#4a83a0'; g.lineWidth=5; g.lineJoin='round'; g.beginPath(); R.forEach((p,i)=>g[i?'lineTo':'moveTo']((1-(p[0]+HX)/2/HX)*W,(1-(p[1]+HZ)/2/HZ)*V)); g.stroke();
  return { po, no, mk, rd, ix, tr, mt:mt.length&&mt, ft:new Float32Array(ft), thumb:cv, ts:[HX,HZ], hAt, R };
}
