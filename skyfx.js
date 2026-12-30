// 발전소 하늘: 뭉게구름(p_cloud: 햇빛이 지나가는 부피를 미리 계산해 그린 그림, 사진과 같은 가로 좌표, 위아래 2~47도)과 비행운을 뽑으며 지나가는 여객기
// 여객기 자리는 보는 사람을 원점으로 한 km 좌표. uAc = (지금 자리 x, z, 가는 쪽 x, z), uAk = (고도 km, 비행운 세기)
import * as T from 'three';
export const CLD=`uniform sampler2D tCl;uniform vec4 uAc;uniform vec2 uAk;
vec4 cloud(vec3 n){float e=degrees(asin(clamp(n.y,-1.,1.)));vec2 u=vec2(puv(n).x-uT*.000030,(e-2.)/45.);if(u.y<.02||u.y>.99)return vec4(0.);vec2 a=dFdx(u),b=dFdy(u);a.x-=floor(a.x+.5);b.x-=floor(b.x+.5);vec4 t=textureGrad(tCl,u,a,b);return vec4(lin(t.rgb)*.90,t.a*smoothstep(3.3,4.7,e));}`;
export const SKYF=`${CLD}
float trail(vec3 n){if(uAk.y<.001||n.y<.07)return 0.;vec2 p=n.xz/n.y*uAk.x,h=uAc.zw,g=p-uAc.xy;float s=-dot(g,h),t=dot(g,vec2(-h.y,h.x)),X=dot(p,h),f=length(vec2(dFdx(t),dFdy(t))),fx=length(vec2(dFdx(X),dFdy(X)));if(s<.10||s>64.)return 0.;
 t+=(nn2(vec2(X*.19,3.))-.5)*.30*smoothstep(1.,20.,s)+(nn2(vec2(X*.9,8.))-.5)*.09*smoothstep(3.,14.,s);float w=.021+.052*pow(s,.64),W=sqrt(w*w+f*f*.6),a=(t-.060)/W,b=(t+.060)/W;
 float d=(exp(-a*a)+exp(-b*b))*w/W,k=smoothstep(.16,.60,s)*(.30+1.1*exp(-s/19.))*smoothstep(64.,34.,s);
 float q=nn2(vec2(X*2.7,t*4.6+40.))*.55+nn2(vec2(X*8.,t*11.+9.))*.45;q=mix(q,.5,smoothstep(.10,.36,fx));k*=mix(1.,.30+1.4*q*q*2.,smoothstep(.8,9.,s));
 return (1.-exp(-d*k*2.4))*smoothstep(.07,.14,n.y)*uAk.y;}
vec3 skyfx(vec3 c,vec3 n){float r=trail(n),y=uFx.y;c=mix(c,mix(vec3(.90,.92,.94),vec3(.026,.031,.047),y),r*mix(.92,.75,y));
 if(y>.01&&uAk.y>.5){vec3 P=normalize(vec3(uAc.x,uAk.x,uAc.y));float d=length(n-P),x=max(length(fwidth(n))*.62,.00035),t=fract(uT*.82);float l=exp(-d*d/(x*x*3.));float s=(step(t,.045)+step(abs(t-.15),.022))*2.4;c+=(vec3(1.,.98,.95)*(s*(l+.10*exp(-d/(x*7.)))+.16*l)+vec3(1.,.10,.05)*l*.9*smoothstep(.35,.5,abs(fract(uT*.55)-.5)))*y*smoothstep(.075,.13,P.y);}
 vec4 q=cloud(n);float g=dot(q.rgb,vec3(.3,.5,.2));float m=max(dot(n,normalize(uSun)),0.);vec3 k=vec3(.030,.037,.058)*(g*g*1.5+.10)*(1.+2.2*pow(m,6.));return mix(c,mix(q.rgb,k,y),q.a);}`;
// 여객기: 몸통·날개·꼬리·엔진 두 개. 길이를 1 로 두고 만들어 자리에 맞게 돌려 놓음 (+z = 앞)
function plane() {
  const po=[], no=[], co=[], ix=[], v=(p,n,c)=>{ po.push(...p); no.push(...n); co.push(c); return po.length/3-1; };
  const body=(R,x,y,z0,seg,prof,c)=>{ const b=po.length/3; prof.forEach(([z,r,dy=0])=>{ for(let i=0;i<=seg;i++){ const a=i/seg*6.28318; v([x+Math.cos(a)*r*R,y+dy+Math.sin(a)*r*R,z0+z],[Math.cos(a),Math.sin(a),0],c); } }); for(let j=0;j<prof.length-1;j++) for(let i=0;i<seg;i++){ const a=b+j*(seg+1)+i, q=a+seg+1; ix.push(a,a+1,q,a+1,q+1,q); } };
  const slab=(q,h,c)=>{ const [a,b,d,e]=q, u=a.map((s,i)=>b[i]-s), w=a.map((s,i)=>e[i]-s); let n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]]; const l=Math.hypot(...n); n=n.map(s=>s/l); for(const s of [1,-1]){ const m=n.map(t=>t*s), k=q.map(p=>v(p.map((t,i)=>t+m[i]*h),m,c)); ix.push(...(s>0?[k[0],k[1],k[2],k[0],k[2],k[3]]:[k[0],k[2],k[1],k[0],k[3],k[2]])); } };
  for(const s of [1,-1]){ slab([[s*.03,-.022,.13],[s*.47,.028,-.135],[s*.47,.028,-.170],[s*.03,-.022,-.075]],.004,.86); slab([[s*.01,.022,-.385],[s*.17,.034,-.470],[s*.17,.034,-.495],[s*.01,.022,-.470]],.003,.86); }
  body(1,0,0,0,14,[[.50,.001,-.008],[.492,.016,-.006],[.47,.031,-.003],[.43,.045],[.37,.052],[-.24,.052],[-.38,.034,.012],[-.48,.012,.026],[-.50,.002,.028]],1);
  for(const s of [1,-1]) body(1,s*.155,-.040,.045,10,[[.055,.022],[.045,.027],[-.02,.026],[-.055,.015],[-.056,.001]],.72);
  slab([[0,.04,-.345],[0,.185,-.455],[0,.185,-.500],[0,.03,-.465]],.004,.55);
  const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(po,3)); g.setAttribute('normal',new T.Float32BufferAttribute(no,3)); g.setAttribute('k',new T.Float32BufferAttribute(co,1)); g.setIndex(ix); return g;
}
// 지나가는 길: [가장 가까이 지나는 쪽(도), 그때의 거리 km, 가는 방향, 고도 km]. 한 대가 지나가고 비행운이 다 옅어지면 잠시 뒤 다음 길
const WAY=[[112,27,1,10.4],[-62,24,-1,11],[18,30,1,10],[-150,26,1,10.7]], LEN=.33, V=.42;
export function makeSky(U,INV,PANO,OUT) {
  const M={value:new T.Matrix3()}, O={value:new T.Vector3()}; Object.assign(U,{ uAc:{value:new T.Vector4(0,-40,1,0)}, uAk:{value:new T.Vector2(10,0)} });
  const m=new T.Mesh(plane(),new T.ShaderMaterial({ side:2, depthTest:false, depthWrite:false, blending:T.CustomBlending, blendSrc:T.SrcAlphaFactor, blendDst:T.OneMinusSrcAlphaFactor, uniforms:{...U,uRo:M,uPo:O},
    vertexShader:`attribute float k;uniform mat3 uRo;uniform vec3 uPo;varying vec3 d,n;varying float c;void main(){c=k;n=uRo*normal;d=uPo+uRo*position*${LEN};gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*d,1.)).xyww;}`,
    fragmentShader:`varying vec3 d,n;varying float c;uniform vec3 uSun;uniform vec4 uFx;uniform float uT;${INV}${PANO}${CLD}void main(){vec3 v=normalize(d),N=normalize(n),S=normalize(uSun);if(dot(N,v)>0.)N=-N;float a=1.-cloud(v).a;a*=smoothstep(.075,.13,v.y);if(a<.004)discard;if(uFx.x>.5){gl_FragColor=vec4(vec3(.34),a);return;}
 float l=max(dot(N,S),0.);vec3 q=c*(vec3(1.20,1.14,1.02)*l+mix(vec3(.13,.16,.21),vec3(.26,.36,.52),N.y*.5+.5));q+=vec3(1.)*pow(max(dot(reflect(v,N),S),0.),24.)*.7;q=mix(q,panoL(v,3.),.08);q=mix(q,vec3(.010,.012,.018),uFx.y);gl_FragColor=vec4(unt(q),a);`+OUT+'}' }));
  m.frustumCulled=false; m.renderOrder=-9.9; const h=new T.Vector3(), up=new T.Vector3(0,1,0), x=new T.Vector3(); let i=0, s=-22;
  return { g:m, step(dt){ const w=WAY[i]; s+=V*Math.min(dt,.1); if(s>128){ i=(i+1)%WAY.length; s=-72; } const a=w[0]*Math.PI/180, cx=Math.sin(a), cz=-Math.cos(a); h.set(-cz*w[2],0,cx*w[2]); const X=cx*w[1]+h.x*s, Z=cz*w[1]+h.z*s; U.uAc.value.set(X,Z,h.x,h.z); U.uAk.value.set(w[3],Math.min(1,Math.max(0,(s+72)/8),Math.max(0,(128-s)/14))); O.value.set(X,w[3],Z); x.crossVectors(up,h); M.value.set(x.x,0,h.x,0,1,0,x.z,0,h.z); m.visible=Math.abs(s)<66; } };
}
