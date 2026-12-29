/* 발전소 옆 부두(산업용 발전소 점검 배경): 석탄 운반선, 컨테이너선, 부두 크레인, 컨테이너 야적장, 예인선과 어선, 방파제 등대.
   plant.js 의 만드는 도구(quad, box, lathe, beam ...)를 그대로 받아 같은 덩어리에 이어 붙임. 1 = 1미터, 바다 높이 = -3 */
export const SEA=3, QX=-84, QZ=62;      // 안벽 자리: 왼쪽 x = QX, 앞쪽 z = QZ
// 땅과 바다의 경계(+ 가 땅), 자연 해안인 정도. 셰이더용. m = 발전소 좌표
export const COAST=`float seg(vec2 p,vec2 a,vec2 b){vec2 e=b-a,o=p-a;return length(o-e*clamp(dot(o,e)/dot(e,e),0.,1.));}
float bwd(vec2 m){return min(seg(m,vec2(236.,70.),vec2(196.,176.)),seg(m,vec2(196.,176.),vec2(-34.,214.)));}
float natr(vec2 m){return max(smoothstep(166.,190.,m.x),smoothstep(-92.,-116.,m.y));}
float coast(vec2 m){float n=ns(m*.011)*.6+ns(m*.037+5.)*.3+ns(m*.13)*.1-.5,ez=${QZ}.+max(0.,m.x-170.)*.30+n*70.*smoothstep(166.,300.,m.x)*smoothstep(-60.,0.,m.y),ex=${QX}.-max(0.,-m.y-96.)*.42+n*90.*smoothstep(-92.,-220.,m.y)*smoothstep(80.,-40.,m.x);return min(ez-m.y,m.x-ex);}`;
export function addPort({quad,box,lathe,beam,flat,V,ix,po,no,LITE,hs,STL,CON,DARK,RED,WHT,YEL}) {
  const at=(x,y,z,a,f)=>{ const i0=po.length; f(); const C=Math.cos(a), S=Math.sin(a); for(let i=i0;i<po.length;i+=3){ const p=po[i], q=po[i+2], n=no[i], m=no[i+2]; po[i]=p*C+q*S+x; po[i+1]+=y; po[i+2]=-p*S+q*C+z; no[i]=n*C+m*S; no[i+2]=-n*S+m*C; } };
  const CC=[[.42,.07,.05],[.06,.16,.34],[.44,.20,.04],[.10,.26,.16],[.40,.40,.39],[.05,.26,.33],[.30,.07,.09],[.46,.36,.10]], cont=(x,y,z,l,k)=>{ const c=CC[Math.floor(hs(k,71)*CC.length)].map(v=>v*(.8+.35*hs(k,72))); box(x,y,z,l,2.55,2.4,12,c,.33); };
  const sst=(a,b,x)=>{ x=Math.max(0,Math.min(1,(x-a)/(b-a))); return x*x*(3-2*x); };
  // 배 몸통: L 길이, W 폭, H 물 위 높이. 뱃머리 = +x
  const hull=(L,W,H,c,boot,deck,fine)=>{ const N=fine?26:12, vs=[0,.16,.17,.6,1], S=[]; for(let i=0;i<=N;i++){ const t=i/N; S.push(t<.5?t*1.2:.6+(t-.5)*.8); }
    const P=(s,v,e)=>{ const dk=Math.pow(Math.min(1,(1-s)/.17),.55)*(.86+.14*sst(0,.08,s)), wl=Math.pow(Math.min(1,(1-s)/.27),.82)*(.42+.58*sst(0,.17,s)), h=H*(1+.22*sst(.90,.93,s)); return [-L/2+s*L*.965+v*L*.035*sst(.8,1,s)-v*L*.012*(1-sst(0,.1,s)), h*v-(v?0:.6), e*W/2*(wl+(dk-wl)*Math.pow(v,.8))]; };
    const nr=(s,v,e)=>{ const a=P(Math.min(1,s+.01),v,e), b=P(Math.max(0,s-.01),v,e), d=P(s,Math.min(1,v+.05),e), f=P(s,Math.max(.01,v-.05),e), t=[a[0]-b[0],a[1]-b[1],a[2]-b[2]], u=[d[0]-f[0],d[1]-f[1],d[2]-f[2]], n=[t[1]*u[2]-t[2]*u[1],t[2]*u[0]-t[0]*u[2],t[0]*u[1]-t[1]*u[0]], l=Math.hypot(...n)||1; return n.map(q=>q/l*-e); };
    for(const e of [-1,1]) for(let j=0;j<4;j++){ const col=j<1?boot:c, id=[]; for(const s of S) for(const v of [vs[j],vs[j+1]]) id.push(V(P(s,v,e),nr(s,v,e),[s*L,v*H],col,5,.33)); for(let i=0;i<N;i++) ix.push(id[i*2],id[i*2+1],id[i*2+2],id[i*2+1],id[i*2+3],id[i*2+2]); }
    { const q=[P(0,0,-1),P(0,0,1),P(0,1,1),P(0,1,-1)]; quad(q,[-1,0,0],[[0,0],[W,0],[W,H],[0,H]],c,5,.33); }
    const y=s=>H*(1+.22*sst(.90,.93,s))-1.05; for(let i=0;i<N;i++){ const a=P(S[i],.93,1), b=P(S[i+1],.93,1); quad([[a[0],y(S[i]),a[2]],[b[0],y(S[i+1]),b[2]],[b[0],y(S[i+1]),-b[2]],[a[0],y(S[i]),-a[2]]],[0,1,0],[[a[0],a[2]],[b[0],b[2]],[b[0],-b[2]],[a[0],-a[2]]],deck,5,.36); }
    return H-1.05; };
  // 선교(거주 구역): 층층이 쌓은 흰 상자 + 창 + 굴뚝
  const house=(x,y,w,d,n,c2,fine)=>{ for(let i=0;i<n;i++){ const a=w-i*.55, b=d-(i?1.6:0); box(x,y+i*2.7,0,a,2.7,b,5,[.80,.80,.77],.36); box(x+.1,y+i*2.7+2.5,0,a+1.2,.16,b+1.3,5,[.72,.72,.70],.36); if(fine) for(const s of [-1,1]){ box(x,y+i*2.7+1.1,s*(b/2+.02),a*.82,.75,.06,4,WHT,.38); } if(fine) box(x+a/2+.02,y+i*2.7+1.1,0,.06,.75,b*.86,4,WHT,.38); }
    const t=y+n*2.7; box(x+w*.12,t,0,w*.55,2.5,d*.62,5,[.80,.80,.77],.37); box(x+w*.14,t+1.0,0,w*.57,1.05,d*.63,4,WHT,.36); box(x+w*.12,t+2.5,0,w*.62,.18,d*.7,5,[.70,.70,.68]); box(x+w*.12,t-.1,0,2.2,1.1,d*1.18,5,[.80,.80,.77]); beam([x,t+2.6,0],[x,t+9,0],.28,WHT,5); beam([x,t+6.5,-2],[x,t+6.5,2],.14,WHT,5); beam([x-.2,t+7.6,-1.2],[x-.2,t+7.6,1.2],.3,DARK,5);
    box(x-w*.72,y,0,w*.42,n*2.7+1.2,d*.36,5,c2,.52); box(x-w*.72,y+n*2.7-1.6,0,w*.43,1.1,d*.37,5,[.62,.42,.05],.5); box(x-w*.72,y+n*2.7+1.2,0,w*.36,.5,d*.3,5,[.03,.03,.03],.85,5); };
  const bulk=(L,W,H,c,fine)=>{ const y=hull(L,W,H,c,[.34,.055,.040],[.25,.085,.055],fine), n=5, x0=-L*.27, st=L*.135; for(let i=0;i<n;i++){ const x=x0+(i+.45)*st; box(x,y,0,st*.68,1.5,W*.62,5,[.28,.10,.07],.37); for(const s of [-1,1]) box(x,y+1.5,s*W*.158,st*.72,.55,W*.315,5,[.40,.39,.36],.38); if(fine) for(let q=-2;q<3;q++) box(x+q*st*.14,y+2.05,0,.22,.18,W*.62,5,[.33,.32,.30],.38); }
    for(let i=0;i<4;i++){ const x=x0+(i+.98)*st; lathe(x,0,[[1.1,y,YEL,.36],[1.0,y+8.5,YEL,.36]],fine?12:6,5,5); box(x,y+8.5,0,2.6,2.8,2.6,5,[.64,.45,.08],.4); if(fine) box(x+1.32,y+9.4,.5,.06,1.1,1.1,4,WHT,.4); for(const s of [-.7,.7]) beam([x+1,y+9.2,s],[x+st*.96,y+6.2,s*.4],.34,YEL,5); beam([x,y+11.3,0],[x,y+13.4,0],.3,YEL,5); beam([x,y+13.3,0],[x+st*.94,y+6.4,0],.07,DARK,3); }
    house(-L*.375,y,L*.075,W*.80,5,[.05,.12,.26],fine); { const x=L*.42; beam([x,y+2,0],[x,y+11,0],.35,YEL,5); if(fine) for(const s of [-1,1]){ box(x+2,y+1.6,s*2,2,1.1,1.1,5,DARK,.4); } } if(fine) for(const s of [-1,1]) for(let i=0;i<26;i++){ const x=-L*.44+i*L*.032; beam([x,y,s*W*.47],[x,y+1.7,s*W*.47],.06,WHT,5); } if(fine) for(const s of [-1,1]) beam([-L*.44,y+1.7,s*W*.47],[L*.36,y+1.7,s*W*.47],.06,WHT,5); };
  const feeder=(L,W,H,c)=>{ const y=hull(L,W,H,c,[.34,.055,.040],[.10,.17,.13],1), nb=6, nw=Math.floor((W-.8)/2.5); for(let b=0;b<nb;b++){ const x=-L*.235+b*12.9; for(let r=0;r<nw;r++){ if(x>L*.30&&(r===0||r===nw-1)) continue; const h=1+Math.floor(hs(b*7+3,r*5+1)*3.6); for(let t=0;t<h;t++) cont(x,y+1.0+t*2.6,(r-(nw-1)/2)*2.5,12.1,b*97+r*11+t*3); } box(x,y,0,12.4,1.0,W*.86,5,[.17,.18,.18],.35); }
    house(-L*.36,y,L*.085,W*.84,5,[.42,.07,.05],1); beam([L*.43,y+2,0],[L*.43,y+10,0],.3,WHT,5); };
  const tug=(c)=>{ const y=hull(21,7.6,2.9,c,[.05,.05,.05],[.24,.085,.055],0); box(.8,y,0,7.6,2.4,4.8,5,WHT,.38); box(1.6,y+2.4,0,4.4,2.3,3.8,5,WHT,.38); box(1.6,y+3.2,0,4.5,1.0,3.9,4,WHT,.38); box(1.6,y+4.7,0,4.9,.15,4.3,5,[.62,.42,.05]); beam([1.2,y+4.8,0],[1.2,y+9,0],.16,WHT,5); for(const s of [-1,1]) lathe(-3.4,s*1.4,[[.45,y+2,[.62,.42,.05],.5],[.45,y+4.6,[.62,.42,.05],.6],[.4,y+4.7,DARK,.8]],8,5,5); };
  const boat=(k)=>{ const y=hull(9.5,2.9,1.5,[.70,.72,.72],[.07,.17,.34],[.34,.44,.46],0)+.4; box(-1.2,y,0,2.6,1.9,1.9,5,[.78,.79,.78],.38); box(-1.1,y+.95,0,2.65,.6,1.95,4,WHT,.36); beam([.3,y,0],[.3,y+3.6,0],.08,STL,5); beam([.3,y+3.4,0],[3.4,y+1.2,0],.05,STL,5); if(k%2) box(2.2,y-.2,0,1.6,.7,1.5,5,[.06,.26,.33],.35); };
  // 부두 크레인: 바다 쪽 = +z, 레일 z = -6.5 / 6.5
  const crane=(c,up)=>{ const w=8, H=25, rl=6.5; for(const x of [-w,w]) for(const z of [-rl,rl]){ box(x,1.5,z,1.3,H-1.5,1.3,5,c,.35); box(x,.35,z,4.4,1.2,1.0,5,DARK,.36); for(const q of [-1.5,-.5,.5,1.5]) box(x+q,.05,z,.7,.5,.5,3,DARK,.36); }
    for(const z of [-rl,rl]) for(const y of [8.2,H-.8]) box(0,y,z,2*w,1.4,1.2,5,c,.35); for(const x of [-w,w]){ box(x,8.2,0,1.1,1.3,2*rl,5,c,.35); box(x,H-.8,0,1.1,1.4,2*rl,5,c,.35); beam([x,9.5,-rl],[x,H-1,rl],.55,c,5); }
    const Y=H+1.2, z0=-17, z1=31; for(const x of [-3,3]){ if(up){ box(x,Y,(z0+7.5)/2,.9,1.8,7.5-z0,5,c,.35); beam([x,Y+.9,7.5],[x,Y+23,14],1.3,c,5); } else box(x,Y,(z0+z1)/2,.9,1.8,z1-z0,5,c,.35); } for(let z=z0;z<=(up?7:z1);z+=4) box(0,Y+.4,z,6,.5,.5,5,c,.35); if(!up) box(0,Y+.1,z1,7.2,1.6,.8,5,RED,.35);
    for(const x of [-3,3]){ beam([x,Y+1,rl],[0,Y+14,rl-1],.7,c,5); beam([x,Y+1,-rl],[0,Y+14,rl-1],.5,c,5); beam([0,Y+14,rl-1],[x,Y+1.6,z0+2],.16,DARK,3); if(!up){ beam([0,Y+14,rl-1],[x,Y+1.6,z1-3],.18,DARK,3); beam([0,Y+14,rl-1],[x,Y+1.6,17],.18,DARK,3); } else beam([0,Y+14,rl-1],[x,Y+22,13.6],.18,DARK,3); }
    box(0,Y+1.9,-11,6.6,3.6,7.5,1,[.60,.61,.60],.45,2,[.5,.5,.49]); if(!up){ const z=16; box(0,Y-.8,z,6.4,.8,3.6,5,DARK,.4); box(2.2,Y-3.6,z-2.6,2,2.6,2,4,WHT,.4); for(const [a,b] of [[-2,-1],[2,-1],[-2,1],[2,1]]) beam([a,Y-.8,z+b],[a,13,z+b],.06,DARK,3); box(0,12.4,z,6.2,.6,2.4,5,YEL,.36); } else for(const s of [0]) box(0,Y-.8,0,6.4,.8,3.6,5,DARK,.4);
    if(!LITE) for(let i=0;i<9;i++) beam([-w-1.1,1.6+i*2.6,i%2?-rl+1:-rl+5],[-w-1.1,1.6+(i+1)*2.6,i%2?-rl+5:-rl+1],.3,STL,3); };
  // ---------- 바닥: 앞쪽·왼쪽 부두, 야적장
  flat(QX,42.4,164,QZ,.05,7); flat(QX,-92,-66.4,42.4,.05,7); flat(61,6,164,42.4,.05,7); flat(QX,43.4,164,46.4,.09,8);
  const edge=(x0,z0,x1,z1)=>{ const L=Math.hypot(x1-x0,z1-z0), ux=(x1-x0)/L, uz=(z1-z0)/L, n=Math.floor(L/(LITE?24:12)); box((x0+x1)/2,0,(z0+z1)/2,ux?L:.7,.32,ux?.7:L,0,[.55,.54,.50],.33); for(let i=0;i<=n;i++){ const x=x0+ux*(i+.5)*L/(n+1), z=z0+uz*(i+.5)*L/(n+1), ox=uz?1.1:0, oz=ux?-1.1:0; lathe(x+ox,z+oz,[[.34,.05,YEL,.35],[.26,.55,YEL,.35],[.46,.68,YEL,.35],[.40,.9,YEL,.35]],LITE?6:10,5,5); box(x+(uz?-.55:4),-2.6,z+(ux?.55:4),ux?1.1:.9,2.3,ux?.9:1.1,5,[.025,.025,.028],.38); } };
  edge(QX,QZ-.35,164,QZ-.35); edge(QX+.35,-92,QX+.35,QZ-.7); for(const z of [47.5,60.0]) for(const o of [-.12,.12]) box(38,.05,z+o,240,.12,.07,3,STL,.34); for(const x of [-82.0,-69]) for(const o of [-.12,.12]) box(x+o,.05,-20,.07,.12,140,3,STL,.34);
  { const BL=[.09,.24,.42], OR=[.50,.16,.03]; for(const [x,c,u] of [[-26,BL,0],[26,BL,0],[104,OR,1],[136,OR,0]]) at(x,0,53.6,0,()=>crane(c,u)); for(const [z,u] of [[-46,0],[8,1]]) at(-75.5,0,z,-Math.PI/2,()=>crane(OR,u)); }
  // ---------- 석탄 운반선(앞쪽), 컨테이너선(왼쪽), 예인선, 어선, 멀리 떠 있는 배
  at(2,-SEA,QZ+12.6,0,()=>bulk(132,21,9.5,[.035,.045,.065],1)); at(QX-10.8,-SEA,-26,Math.PI/2,()=>feeder(112,18,8,[.05,.16,.32]));
  at(92,-SEA,QZ+5.4,0,()=>tug([.42,.07,.05])); at(119,-SEA,QZ+5.4,Math.PI,()=>tug([.05,.14,.30])); at(-112,-SEA,72,.7,()=>tug([.42,.07,.05]));
  for(let i=0;i<(LITE?4:7);i++) at(176+i*7.2,-SEA,96+i*1.5,Math.PI/2+.12*(hs(i,5)-.5),()=>boat(i)); at(199,-SEA,89,-.2,()=>{ box(0,0,0,56,.55,2.4,7,[.5,.48,.44],.33); for(let i=0;i<9;i++) lathe(-26+i*6.5,1,[[.2,0,DARK,.33],[.2,2.2,DARK,.33]],6,5,5); });
  for(const [x,z,a,l,c] of [[-330,250,.5,150,[.30,.06,.05]],[70,400,2.9,170,[.04,.10,.20]],[-470,-30,1.2,140,[.05,.05,.06]]]) at(x,-SEA,z,a,()=>bulk(l,l*.16,l*.07,c,0));
  // ---------- 컨테이너 야적장
  for(let r=0;r<4;r++) for(let b=0;b<7;b++) for(let w=0;w<2;w++){ const h=Math.floor(hs(r*31+b,w*17+4)*4.7); for(let t=0;t<h;t++) cont(71+b*12.7+(b>3?3:0),.06+t*2.6,10.2+r*8.4+w*2.55,12.1,r*301+b*41+w*7+t); }
  // ---------- 방파제 끝 등대
  { const x=-32,z=213.6; lathe(x,z,[[4.2,-3.2,CON,.33],[4.0,1.2,CON,.33]],LITE?10:18,0,0); const B=[WHT,RED,WHT,RED]; B.forEach((c,i)=>lathe(x,z,[[2.1-.22*i,1.2+i*3,c,.35],[1.9-.22*i,4.2+i*3,c,.35]],LITE?12:20,10)); lathe(x,z,[[1.9,13.2,DARK,.36],[1.9,13.5,DARK,.36]],LITE?12:20,5,5); lathe(x,z,[[.9,13.5,WHT,.5],[.9,15.1,WHT,.5]],10,4); lathe(x,z,[[1.2,15.1,RED,.4],[.1,16.3,RED,.4]],10,5); }
  // 방파제에 쌓은 소파블록
  { const S=[[236,70,196,176],[196,176,-34,214]], n=LITE?150:520; for(let i=0;i<n;i++){ const [a,b,c,d]=S[hs(i,11)<.32?0:1], u=hs(i,12), l=Math.hypot(c-a,d-b), e=(hs(i,13)<.5?-1:1)*(3.4+3.4*hs(i,14)), x=a+(c-a)*u-(d-b)/l*e, z=b+(d-b)*u+(c-a)/l*e, y=-2.9+(6.9-Math.abs(e))*.75, w=hs(i,15)*6.28, h=(hs(i,16)-.35)*2.6, r=1.5+.6*hs(i,17), g=.30+.16*hs(i,18); beam([x-Math.cos(w)*r,y-h*.5,z-Math.sin(w)*r],[x+Math.cos(w)*r,y+h*.5,z+Math.sin(w)*r],1.35,[g,g*.98,g*.92],0,.33); } }
  // 부두 가로등
  const lamp=[]; for(const [x,z] of [[-60,44.6],[0,44.6],[62,44.6],[120,44.6],[-67.6,-20],[-67.6,-70]]){ beam([x,0,z],[x,13,z],.24,STL,5); box(x,13,z,2.6,.25,.7,5,DARK,.4); lamp.push([x,12.6,z]); }
  return { lamp, no:(x,z)=>z>42||x<-66||(x>56&&x<172&&z>2) };
}
