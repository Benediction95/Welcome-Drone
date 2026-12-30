/* 논 방제 맵(field): 방제철의 초록 벼. 포기마다 휘어진 잎을 진짜 모양으로 세우고, 멀어질수록 가벼운 모양으로 바꿔 그림.
   논 한 배미 = 자동 비행 지도의 흰 테두리와 같은 가로 39.9 m · 세로 67.2 m, 사이에 폭 1.3 m 논두렁. 줄 간격 32 cm, 포기 간격 16 cm */
import * as T from 'three';
export const RP={ dx:1.9, dz:1.92, nx:21, nz:35, W:1.3 }; RP.X=RP.dx*RP.nx+RP.W; RP.Z=RP.dz*RP.nz+RP.W; RP.hx=RP.dx*RP.nx/2; RP.hz=RP.dz*RP.nz/2;
// 시뮬레이션 센터(sim.html)에서만: 논 뒤쪽 논두렁 바깥을 벼 없는 빈 땅으로 비우고 이착륙장을 둠 [가로, 세로, 빈 땅 뒤끝, 빈 땅 앞끝]. 다른 페이지는 그대로
export const YARD=globalThis.SIM?[-15,-42,-RP.Z+RP.hz-RP.dz*7,-RP.Z+RP.hz]:null;
// 땅 셰이더에 끼우는 논: 벼 사이의 물과 흙, 멀리서 본 벼의 색, 논두렁
export const RICEG=(LITE,OB)=>`uniform sampler2D tMd,tW;uniform float uRf;float wetA(vec2 m){vec2 u=m/vec2(39.9,67.2)+.5;return max(abs(u.x-.5),abs(u.y-.5))>.5?0.:smoothstep(.25,.75,texture2D(tW,u).r+(ns(m*1.9)-.5)*.35);}
vec2 lev(vec2 m,out vec2 ci){vec2 C=vec2(${RP.X.toFixed(3)},${RP.Z.toFixed(3)}),e=m/C+.5;ci=floor(e);vec2 l=vec2(${RP.hx.toFixed(3)},${RP.hz.toFixed(3)})-abs((fract(e)-.5)*C);${YARD?`l.y=min(l.y,max(${YARD[2].toFixed(3)}-m.y,m.y-(${YARD[3].toFixed(3)})));`:''}return l;}
${OB?OB.OBSTG()+OB.FIELDG()+OB.ROADG+OB.BAREG:''}vec3 rice(vec2 m,vec3 c,vec3 d,float r,float ws,float wv,vec2 dir){vec2 ci,l=lev(m,ci);${OB?'if(ci.x==1.&&m.x<25.05)l.x=-min(m.x-19.95,25.05-m.x);':''}float in1=${OB?'min(min(l.x,l.y),dgl(m)-.5)':'min(l.x,l.y)'},fw=max(fwidth(m.x),fwidth(m.y)),pd=smoothstep(-.04-fw,.04+fw,in1+(ns(m*3.)-.5)*.10);
 float h=hs(ci+4.7);vec3 lvc=mix(c*vec3(.95,.86,.62),texture2D(tMd,m*.45).rgb*texture2D(tMd,m*.45).rgb*.50,.55*smoothstep(.30,.75,ns(m*1.7)*.6+ns(m*5.)*.4)+.35*smoothstep(-.35,-.05,in1));
${OB?`{float ps=1.-.62*pols(vec3(m.x,w.y-uG,m.y));if(m.x>20.98&&m.x<24.85)return road(m,c,lvc)*ps;if(ci.x==1.&&ci.y==0.)return mix(lvc,dryf(m,c,lvc),pd)*ps;lvc*=ps;}`:''}
 if(pd<=0.)return lvc;
 vec3 mu=texture2D(tMd,m*.60).rgb;mu*=mu*.42;${OB?'if(bare(ci))return mix(lvc,baref(m,d,mu,mu,panoL(normalize(vec3(d.x,max(-d.y,.05),d.z)),3.))*(1.-.6*pols(vec3(m.x,0.,m.y))),pd);':''}                                               // 물에 잠긴 흙
 vec2 p=m*2.6;float a=ns(p+uT*.35)-.5,b=ns(p*1.9-uT*.45)-.5;vec3 n=normalize(vec3((a+.5*b)*.10+dir.x*ws*wv*.16,1.,(b-.5*a)*.10+dir.y*ws*wv*.16)),R=reflect(d,n);float f=.03+.97*pow(1.-max(dot(-d,n),0.),5.);
 vec3 sk=panoL(normalize(vec3(R.x,max(R.y,.06),R.z)),4.);float sg=pow(max(dot(R,normalize(uSun)),0.),260.);vec3 wa=mu*.55*vec3(.86,.95,.80)+sk*(f*.75+.05)+vec3(1.,.95,.84)*sg*.9;
 wa*=mix(.42,1.,smoothstep(.10,.5,abs(fract(l.x/.316667)-.5)*2.));wa*=mix(.55,1.,smoothstep(.0,.6,in1));                       // 벼 포기 밑의 그늘
 float g=ns(m*.16+h*9.)*.55+ns(m*.62)*.30+ns(m*2.3)*.15,ro=abs(fract(l.x/.316667)-.5)*2.,rk=1.-smoothstep(.03,.10,fw);
 vec3 ca=mix(vec3(.050,.105,.017),vec3(.108,.185,.034),smoothstep(.25,.78,g))*mix(1.,.80+.36*ro,rk)*(.93+.14*h);ca=mix(ca,ca*vec3(1.16,1.04,.80),step(.62,h)*.7);
${OB?'ca*=tint(m);':''} ca*=.72+.56*ns(m*7.);ca*=mix(.38,.86,smoothstep(${LITE?'16.,26.':'44.,62.'},r*uRf));float we=wetA(m);ca*=mix(vec3(1.10,1.06,1.0),vec3(.70,.88,.76),we);ca+=sk*we*(.008+.10*pow(1.-max(-d.y,0.),6.));float cv=smoothstep(${LITE?'3.,9.':'5.,15.'},r);return mix(lvc,mix(wa,ca,cv),pd);}
`;
const N0=`float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}`;
// 벼 한 칸(여섯 줄, 줄마다 열두 포기). nb = 포기마다 잎 수, sg = 잎 마디 수, w = 잎 너비, t0 = 이 높이 위만 그림
function patch(nb,sg,w,t0,seed){ let q=seed; const R=()=>(q=(q*16807)%2147483647)/2147483647, po=[], no=[], a=[], ix=[];
  for(let i=0;i<6;i++) for(let j=0;j<12;j++){ const hx=(i+.5)*.316667-.95+(R()-.5)*.045, hz=(j+.5)*.16-.96+(R()-.5)*.05, hh=.88+R()*.24, tn=R(), a0=R()*6.283;
    for(let b=0;b<nb;b++){ const an=a0+b*2.39996+(R()-.5)*.7, out=(b+.5)/nb, L=(.62+.20*R())*hh*(1-.18*out), le=.07+.42*out*(.6+.7*R()), dr=.35+1.05*R()*(.4+out), rr=.012+.030*out, ca=Math.cos(an), sa=Math.sin(an), tw=(R()-.5)*.9; let x=0, y=0; const P=[];
      for(let k=0;k<=sg;k++){ P.push([x,y,le+dr*(k/sg)**2.2]); const th=le+dr*((k+.5)/sg)**2.2; x+=Math.sin(th)*L/sg; y+=Math.cos(th)*L/sg; }      // 줄기에서 곧게 올라가다 끝으로 갈수록 휘어짐
      const k0=Math.round(t0*sg), v0=po.length/3, br=R(); for(let k=k0;k<=sg;k++){ const t=k/sg, [X,Y,th]=P[k], W=w*.5*Math.min(1,.55+t*1.6)*Math.pow(1-t,.55), c2=Math.cos(tw*t), s2=Math.sin(tw*t), px=hx+ca*(rr+X), pz=hz+sa*(rr+X), nx=-Math.cos(th)*ca, ny=Math.sin(th), nz=-Math.cos(th)*sa;
        for(const s of k===sg?[0]:[-1,1]){ po.push(px-sa*W*s*c2,Y+W*s*s2,pz+ca*W*s*c2); const e=s*.45; no.push(nx-sa*e,ny,nz+ca*e); a.push(t,s,br,tn); } }
      const n=sg-k0; for(let k=0;k<n;k++){ const i0=v0+k*2; if(k===n-1) ix.push(i0,i0+1,i0+2); else ix.push(i0,i0+1,i0+2,i0+1,i0+3,i0+2); } } }
  return {po,no,a,ix}; }
export function makeRice(U,LITE,{INV,PANO,SHADE,OUT,OB}){
  const g=new T.Group(), lods=LITE?[[7,3,.026,0,7.5],[3,1,.060,.0,26]]:[[19,4,.0140,0,6.5],[8,3,.021,0,15],[3,2,.046,.0,62]], ms=[], MAX=[120,420,2600];
  const vs=(lo,hi)=>`attribute vec4 a,o;uniform float uX,uD,uG,uT,uWash,uRf;varying vec3 w,nn;varying vec4 q;varying float fd,gl;${N0}${OB?'varying vec4 tt;uniform vec3 uSun;'+OB.FIELDG()+OB.OBSTG():''}
void main(){vec2 fl=vec2(fract(o.z)<.5?1.:-1.,o.z<1.?1.:-1.);vec3 p=position,n=normal;p.xz*=fl;n.xz*=fl;vec2 m=o.xy+p.xz;float hv=.90+.20*ns(m*.33+7.)+.10*(ns(m*1.7)-.5);p.y*=hv;float hb=0.;if(o.w>.5){p.x*=.66;hb=.27*(1.-p.x*p.x*1.9);p.y=p.y*(.16+.22*ns(m*2.1)${OB?'+.62*smoothstep(.50,.85,ns(m*.45+9.)*.6+ns(m*1.6)*.4)':''})+hb;if(o.w>1.5){p=p.zyx;n=n.zyx;}m=o.xy+p.xz;}
 vec3 b=vec3(m.x-uX,uG,m.y+30.-uD);float bd=length(vec3(o.x-uX,uG,o.y+30.-uD)-cameraPosition)*uRf,rz=fract(a.z*7.3+a.w*3.1),kf=1.-smoothstep(rz*.8,rz*.8+.2,(bd-${(hi*.72).toFixed(2)})/${(hi*.28).toFixed(2)});${lo?`kf*=smoothstep(rz*.8,rz*.8+.2,(bd-${(lo*.72).toFixed(2)})/${(lo*.28).toFixed(2)});`:''}if(kf<=.002){gl_Position=vec4(2.,2.,2.,1.);return;}p.y=mix(o.w>.5?0.:-.02,p.y,kf);${OB?'if(o.w<.5)p.y=mix(-.18,p.y,smoothstep(.45,.95,dgl(m)));':''}
 float dr=length(b.xz),t2=a.x*a.x;vec2 di=b.xz/max(dr,.25);
 float gu=ns(m*.17-vec2(uT*.55,uT*.28)),k=(o.w>.5?.35:1.)*uWash*exp(-dr*dr*.085),wv=sin(dr*3.1-uT*11.+ns(m*1.3)*4.);                         // 산들바람과 프로펠러 바람: 잎 끝만 바깥으로 눕고 물결이 퍼져 나감
 vec2 s=vec2(.045,.022)*(gu*2.-.55)+vec2(sin(uT*2.1+a.z*40.+m.x*3.),cos(uT*1.7+a.w*40.+m.y*3.))*(.008+.012*k)+di*k*(.105+.075*wv+.05*(a.z-.5));s*=t2*a.x*.4+t2*.6;p.xz+=s;p.y-=dot(s,s)*1.4;
 w=vec3(p.x+o.x-uX,p.y+uG,p.z+o.y+30.-uD);nn=normalize(n+vec3(s.x,0.,s.y)*2.);q=vec4(a.x,a.y,a.z,a.w+(o.w>.5?2.:0.));gl=o.w>.5?.34+(p.y-hb)*1.1:p.y;fd=length(w-cameraPosition);${OB?`tt=vec4(tint(o.xy),${LITE?'0.':'pols(vec3(w.x+uX,w.y-uG,w.z+uD-30.))'});`:''}gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`;
  const fs=(lo,hi,l)=>`varying vec3 w,nn;varying vec4 q;varying float fd,gl;uniform float uT,uX,uD;uniform sampler2D tW;${INV}${PANO}${SHADE}${N0}${OB?'varying vec4 tt;':''}float wetA(vec2 m){vec2 u=m/vec2(39.9,67.2)+.5;return max(abs(u.x-.5),abs(u.y-.5))>.5?0.:smoothstep(.25,.75,texture2D(tW,u).r+(ns(m*1.9)-.5)*.35);}
void main(){
 vec3 v=normalize(w-cameraPosition),n=normalize(nn),S=normalize(uSun);if(dot(n,v)>0.)n=-n;vec2 m=vec2(w.x+uX,w.z+uD-30.);
 float y=clamp(gl/.60,0.,1.),big=ns(m*.16+3.)*.6+ns(m*.62)*.4;
 vec3 al=mix(vec3(.046,.098,.013),vec3(.120,.205,.030),smoothstep(.05,.95,q.x*.75+q.z*.35));al=mix(al,al*vec3(1.30,1.10,.75),smoothstep(.72,1.,q.z)*.8);bool wd=q.w>1.5;float tn=wd?q.w-2.:q.w,we=wd?0.:wetA(m);if(wd)al=mix(al*vec3(1.25,.98,.95),vec3(.20,.17,.06),.35*step(.6,q.z));al*=(.80+.40*tn)*(.80+.40*big);al=mix(al,vec3(.30,.27,.10),smoothstep(.93,1.,q.x)*.35*step(.55,q.z));      // 잎마다 다른 초록, 끝이 살짝 마른 잎
 al*=1.+.22*(1.-smoothstep(.0,.28,abs(q.y)))*${l?'0.':'1.'};                                                              // 가운데 잎맥
 al*=mix(vec3(1.10,1.06,1.0),vec3(.70,.88,.76),we);
${OB?'if(!wd)al*=tt.rgb;':''} float ao=mix(.13,1.,smoothstep(.05,.95,y)),d0=dot(n,S),sh=1.-${OB&&!LITE?'max(shade(w),tt.w)':'shade(w)'}*.62;
 float df=max(d0,0.)*.9+.12,tr=pow(max(dot(v,S),0.),3.)*.9+max(-d0,0.)*.55;vec3 c=al*(vec3(1.55,1.48,1.30)*df*ao*sh+vec3(.55,.68,.80)*ao*(.55+.45*n.y))+al*vec3(1.25,1.45,.45)*tr*ao*sh;
 vec3 R=reflect(v,n);float sp=pow(max(dot(R,S),0.),${l>1?'9.':'22.'})*${l>1?'.05':'.13'},f=pow(1.-abs(dot(n,v)),4.);float gt=we*step(.90,hs(floor(vec2(q.x*13.+tn*57.,q.z*91.))))*smoothstep(${l?'9.,3.':'8.,3.'},fd)*y;c+=(vec3(1.,.97,.88)*(sp*(1.+2.6*we)+gt*(.25+1.3*pow(max(dot(R,S),0.),3.)))*sh+vec3(.42,.54,.60)*we*(.018+.14*f)+vec3(.40,.52,.66)*f*.07)*ao;
 {float hl=hdl(w);if(hl>.003)c+=al*vec3(1.42,1.52,1.66)*hl*(.40+.60*abs(dot(n,uHd)))*mix(.45,1.,ao);} vec3 hz=panoL(normalize(vec3(v.x,.03,v.z)),5.);c=mix(c,hz*vec3(.95,1.05,1.12),(1.-exp(-fd*.0010))*.55);gl_FragColor=vec4(unt(c),1.);`+OUT+'}';
  lods.forEach(([nb,sg,wd,t0,hi],l)=>{ const P=patch(nb,sg,wd,t0,77+l*13), G=new T.InstancedBufferGeometry(); G.setAttribute('position',new T.Float32BufferAttribute(P.po,3)); G.setAttribute('normal',new T.Float32BufferAttribute(P.no,3)); G.setAttribute('a',new T.Float32BufferAttribute(P.a,4)); G.setIndex(P.ix);
    const o=new T.InstancedBufferAttribute(new Float32Array(MAX[LITE?l+1:l]*4),4); o.setUsage(T.DynamicDrawUsage); G.setAttribute('o',o); G.instanceCount=0;
    const m=new T.Mesh(G,new T.ShaderMaterial({ side:2, uniforms:U, vertexShader:vs(l?lods[l-1][4]:0,hi), fragmentShader:fs(l?lods[l-1][4]:0,hi,LITE?l+1:l) })); m.frustumCulled=false; m.renderOrder=-7.5-l*.01; g.add(m); ms.push({G,o,lo:l?lods[l-1][4]*.72:0,hi}); });
  // 약이 닿은 자리: 자동 비행 범위를 35 cm 칸으로 나눠 칠해 둠. 새 바퀴가 시작되면 서서히 마름
  const WX=114, WZ=192, D=new Uint8Array(WX*WZ), tW=new T.DataTexture(D,WX,WZ,T.RedFormat); tW.magFilter=tW.minFilter=T.LinearFilter; tW.unpackAlignment=1; tW.needsUpdate=true; U.tW={value:tW}; U.uRf={value:1}; let lap=null, dry=0, lx=null, lz=0;
  const F=new T.Frustum(), M=new T.Matrix4(), S=new T.Sphere(new T.Vector3(),1.45), FAR=lods[lods.length-1][4];
  return { g, thin(){ U.uRf.value=Math.min(LITE?1.35:2,U.uRf.value*1.3); }, wet(P,on,dt,r=3.6){ if(lap!==null&&P.lap!==lap){ dry=6; lx=null; } lap=P.lap; if(dry>0){ dry-=dt; const k=dry>0?Math.exp(-dt*1.1):0; for(let i=0;i<D.length;i++) D[i]*=k; tW.needsUpdate=true; } if(!on){ lx=null; return; }
      const x=P.x-Math.sin(P.yaw)*1.1, z=P.z-Math.cos(P.yaw)*1.1, n=lx===null?1:Math.max(1,Math.ceil(Math.hypot(x-lx,z-lz)/.3)); for(let s=1;s<=n;s++){ const X=lx===null?x:lx+(x-lx)*s/n, Z=lx===null?z:lz+(z-lz)*s/n, i0=(X+19.95)/.35, j0=(Z+33.6)/.35, R=r/.35; for(let j=Math.max(0,j0-R|0);j<=Math.min(WZ-1,j0+R);j++) for(let i=Math.max(0,i0-R|0);i<=Math.min(WX-1,i0+R);i++){ const e=Math.hypot(i+.5-i0,j+.5-j0)/R; if(e<1){ const v=255*Math.min(1,(1-e)*3.2), o=j*WX+i; if(v>D[o]) D[o]=v; } } } lx=x; lz=z; tW.needsUpdate=true; }, cull(cam){ const rf=U.uRf.value, far=FAR/rf; F.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)); const X=U.uX.value, D=U.uD.value, G=U.uG.value, c=cam.position, vis=(x,z)=>{ S.center.set(x-X,G+.35,z+30-D); return F.intersectsSphere(S); }, mx=c.x+X, mz=c.z+D-30, n=ms.map(()=>0), hy=c.y-G-.3, near=[];
      for(let i=Math.floor((mx-far)/RP.X+.5);i<=Math.floor((mx+far)/RP.X+.5);i++) for(let j=Math.floor((mz-far)/RP.Z+.5);j<=Math.floor((mz+far)/RP.Z+.5);j++){ const x0=i*RP.X-RP.hx+RP.dx/2, z0=j*RP.Z-RP.hz+RP.dz/2;
        if(OB&&(i===1&&j===0||OB.BARE.some(b=>b[0]===i&&b[1]===j))) continue; for(let a=Math.max(0,Math.floor((mx-far-x0)/RP.dx));a<RP.nx;a++){ const x=x0+a*RP.dx, dx=x-mx; if(dx>far) break; if(OB&&i===1&&a<2) continue; for(let b=Math.max(0,Math.floor((mz-far-z0)/RP.dz));b<RP.nz;b++){ const z=z0+b*RP.dz, dz=z-mz; if(dz>far) break; const d=Math.sqrt(dx*dx+dz*dz+hy*hy)*rf; if(d>FAR+1.4||YARD&&z>YARD[2]&&z<YARD[3]) continue; S.center.set(x-X,G+.35,z+30-D); if(!F.intersectsSphere(S)) continue; near.push([d,x,z,((a*7+b*13+i*5+j*3)&3)*.5+.1]); } } }
      // 논두렁 풀
      const wr=(LITE?9:20)/rf, wd=(x,z,k,f)=>{ if(YARD&&z>YARD[2]&&z<YARD[3]) return; if(OB&&!f&&x>20.7&&x<26.2) return; const d=Math.hypot(x-mx,z-mz,hy)*rf; if(d<wr*rf&&vis(x,z)) near.push([d,x,z,((x*3+z*5|0)&3)*.5+.1,k]); };
      for(let i=-1;i<=2;i++){ const x=(i-.5)*RP.X; if(Math.abs(x-mx)<wr) for(let b=Math.floor((mz-wr)/1.8);b<(mz+wr)/1.8;b++) wd(x,b*1.8,1); const z=(i-.5)*RP.Z; if(Math.abs(z-mz)<wr) for(let b=Math.floor((mx-wr)/1.8);b<(mx+wr)/1.8;b++) wd(b*1.8,z,2); }
      if(OB){ for(let b=Math.floor((mz-wr)/1.8);b<(mz+wr)/1.8;b++) if(Math.abs(25.85-mx)<wr) wd(25.85,b*1.8,1,1); for(const [x0,z0,x1,z1] of OB.DIAG){ const L=Math.hypot(x1-x0,z1-z0), n=L/1.5|0; for(let i=0;i<=n;i++) wd(x0+(x1-x0)*i/n,z0+(z1-z0)*i/n,Math.abs(x1-x0)>Math.abs(z1-z0)?2:1); } }
      near.sort((p,q)=>p[0]-q[0]);      // 가까운 것부터 그려 가려진 곳을 다시 칠하지 않음
      for(const [d,x,z,s,wk] of near) for(let l=0;l<ms.length;l++){ const m=ms[l]; if(d+1.4<m.lo||d-1.4>m.hi) continue; const k=n[l]*4, A=m.o.array; if(k>=A.length) continue; A[k]=x; A[k+1]=z; A[k+2]=s; A[k+3]=wk||0; n[l]++; }
      ms.forEach((m,l)=>{ m.G.instanceCount=n[l]; m.o.clearUpdateRanges(); m.o.addUpdateRange(0,n[l]*4); m.o.needsUpdate=true; }); this.n=n; } };
}
// 논두렁: 흙을 돋운 낮은 둑 (땅과 같은 셰이더로 칠함)
export function leveeGeo(){ const po=[], ix=[], pr=[[-.80,-.03],[-.62,.10],[-.42,.23],[-.15,.28],[.18,.27],[.44,.22],[.62,.09],[.80,-.03]]; let s=5; const R=()=>(s=s*16807%2147483647)/2147483647;
  const strip=(vert,at,L)=>{ const n=Math.round(L/1.2), v0=po.length/3, m=pr.length; for(let i=0;i<=n;i++){ const u=-L/2+i*L/n, sh=(R()-.5)*.10, hh=.86+R()*.28; for(const [x,y] of pr){ const X=at+x+sh, Y=vert&&YARD&&u>YARD[2]-.6&&u<YARD[3]?-.05:y>0?y*hh:y; vert?po.push(X,Y,u):po.push(u,Y,X); } } for(let i=0;i<n;i++) for(let k=0;k<m-1;k++){ const a=v0+i*m+k; ix.push(a,a+m,a+1,a+1,a+m,a+m+1); } };
  for(const k of [-1.5,-.5,.5,1.5]) strip(1,k*RP.X,4*RP.Z); for(const k of [-1.5,-.5,.5,1.5]) strip(0,k*RP.Z,4*RP.X);
  const G=new T.BufferGeometry(); G.setAttribute('position',new T.Float32BufferAttribute(po,3)); G.setIndex(ix); G.computeVertexNormals(); return G; }
