/* 웰컴드론 시뮬레이션 센터 — 산업용 기체의 짐벌 카메라(광각·줌·열화상)와 여러 화면 겹쳐 보기, 온도 재기
   근거: 화각·센서·배율·온도 범위 = 각 기체 공식 제원(M5T, M4 시리즈, 젠뮤즈 H30 시리즈)
         광각의 줌 프레임, L1 가시광·열화상, L2 광각·줌, 연동 줌, 팔레트 10가지, 등온선, 게인 모드, FFC(1초쯤 멈춤), 나란히 보기, 스팟·중앙·영역 측정, 온도 경보 = 젠뮤즈 H30 시리즈 설명서 v1.0 6~15쪽
         M5T 의 퓨전(PIP·오버레이, 오버레이는 2배부터) = M5T 공식 제원
   짐작: 맵 속 물체의 온도, 팔레트의 정확한 색, 등온선을 칠하는 색, 퓨전 화면에서 열화상이 놓이는 자리, 화면 비율에 맞춰 자르는 방식 */
import * as T from 'three';
const cl = (x, a, b) => Math.max(a, Math.min(b, x)), RAD = Math.PI / 180;
// d = 광각 대각선 화각, Z = 줌 단추가 차례로 가는 배율(렌즈가 바뀌는 자리 포함), ir = 열화상 {d 화각, max 최대 배율, px 세로 화소, lo 낮은 게인 범위}
export const CAMS = {
  M5T: { d:85.7, Z:[1, 3, 10.7, 25, 50, 100, 176], ir:{ d:45, max:32, px:2048, lo:[0, 550] }, fus:1 },
  M4T: { d:82, Z:[1, 3, 7, 14, 28, 56, 112], ir:{ d:45, max:28, px:1024, lo:[0, 550] } },
  M4E: { d:84, Z:[1, 3, 7, 14, 28, 56, 112] },
  H30T:{ d:82.1, Z:[1, 2, 5, 10, 20, 50, 100, 200, 400], ir:{ d:45.2, max:32, px:1024, lo:[0, 600] } },
};
export const PAL = [
  ['화이트 핫', '#000', '#fff'], ['블랙 핫', '#fff', '#000'], ['틴트', '#000', '#555', '#aaa', '#e0d8c8', '#ff9a1e', '#ff3b10'], ['아이언 레드', '#02010b', '#2b0342', '#9e0b29', '#f2450a', '#ffb80f', '#fffacc'], ['핫 아이언', '#000', '#5a0a00', '#c62a00', '#ff8a00', '#ffe14a', '#fff'],
  ['아틱', '#04123c', '#1140a0', '#3e9be0', '#c8b070', '#ffa21a', '#ffe9a0'], ['메디컬', '#1a0033', '#4a1fc0', '#0fa0d0', '#28c850', '#ffe000', '#ff2a10', '#fff'], ['풀구라이트', '#140404', '#4a1410', '#94402a', '#d88a50', '#f8d8a0', '#fffdf0'], ['레인보우 1', '#0a0a78', '#0a6cff', '#10d8c8', '#4ae030', '#ffe400', '#ff6a00', '#e00010'], ['레인보우 2', '#000', '#3a10a8', '#0a90f0', '#18d060', '#f8f000', '#ff5000', '#ff60c0', '#fff'],
];
// 셰이더가 내놓는 열 값(0~1.2) ↔ 온도. 땅 20도 안팎, 사람 32도 안팎, 달궈진 엔진과 패널 50도 넘게
export const degC = s => 4 + 46 * s, heat = t => (t - 4) / 46;

export const camState = () => ({ vc:'zoom', dm:'one', iz:1, link:false, pal:0, gain:'hi', iso:null, con:0, bri:0, ev:0, me:'spot', spot:[.5, .5], area:null, al:null, ffc:0, lo:.1, hi:.7, st:null });
const vf = (d, A) => 2 * Math.atan(Math.tan(d * RAD / 2) / Math.hypot(1, Math.max(A, 1.33))) / RAD, zf = (f, z) => 2 * Math.atan(Math.tan(f * RAD / 2) / z) / RAD;
// 세로 화각. z = 줌 배율, iz = 열화상 배율
export const fovOf = (C, k, z, iz, A) => k === 'ir' ? zf(vf(C.ir.d, A), iz) : k === 'wide' ? vf(C.d, A) : zf(vf(C.d, A), z);
// 광각을 1배로 볼 때 지금 화면이 몇 배로 당겨져 있는지(손놀림 속도에 씀)
export const power = (C, K, G) => K.vc === 'wide' ? 1 : K.vc === 'ir' ? Math.tan(C.d * RAD / 2) / Math.tan(C.ir.d * RAD / 2) * K.iz : G.z;

const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class CamView {
  constructor(lite) { this.lite = lite; const rt = () => new T.WebGLRenderTarget(4, 4, { type:T.HalfFloatType, samples:lite ? 2 : 4 }); this.v = rt(); this.i = rt(); this.l = rt(); this.v.n = this.i.n = this.l.n = 0; this.s = new T.WebGLRenderTarget(96, 60, { depthBuffer:false, minFilter:T.NearestFilter, magFilter:T.NearestFilter }); this.px = new Uint8Array(96 * 60 * 4); this.H = new Float32Array(96 * 60); this.sc = new T.Scene(); this.oc = new T.Camera(); this.c2 = new T.PerspectiveCamera(50, 1.5, .3, 900);
    const q = this.q = new T.Mesh(new T.PlaneGeometry(2, 2)); q.frustumCulled = false; this.sc.add(q); const M = (uniforms, fragmentShader, o = {}) => new T.ShaderMaterial({ uniforms, vertexShader:VS, fragmentShader, depthTest:false, depthWrite:false, ...o });
    this.mf = M({ t:{ value:this.l.texture } }, 'varying vec2 u;uniform sampler2D t;void main(){gl_FragColor=vec4(texture2D(t,u).rgb,1.);}');      // 라이다 점군: 색 그대로
    this.mv = M({ t:{ value:this.v.texture }, e:{ value:1 }, b:{ value:new T.Vector2() } }, 'varying vec2 u;uniform sampler2D t;uniform float e;uniform vec2 b;void main(){vec3 c=texture2D(t,u).rgb;if(b.x>0.){float w=1.;for(int i=1;i<32;i++){float r=sqrt(float(i)/32.),a=float(i)*2.4;c+=min(texture2D(t,u+vec2(cos(a),sin(a))*r*b).rgb,4.);w+=1.;}c/=w;}gl_FragColor=vec4(c*e,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}');
    const c = document.createElement('canvas'); c.width = 256; c.height = PAL.length; const g = c.getContext('2d'); PAL.forEach(([, ...a], i) => { const w = g.createLinearGradient(0, 0, 256, 0); a.forEach((k, j) => w.addColorStop(j / (a.length - 1), k)); g.fillStyle = w; g.fillRect(0, i, 256, 1); }); const L = this.lut = new T.CanvasTexture(c); L.flipY = false; L.generateMipmaps = false; L.minFilter = L.magFilter = T.NearestFilter;
    // r = 색으로 펼칠 범위, w = 등온선 범위, k = (팔레트 줄, 대비, 밝기, 불투명도), n = 잡음. 열화상은 화면 색 보정 없이 그대로 내보냄
    this.mi = M({ t:{ value:this.i.texture }, l:{ value:L }, r:{ value:new T.Vector2(0, 1) }, w:{ value:new T.Vector3() }, k:{ value:new T.Vector4(0, 1, 0, 1) }, px:{ value:new T.Vector2() }, n:{ value:0 }, tm:{ value:0 } }, `varying vec2 u;uniform sampler2D t,l;uniform vec2 r,px;uniform vec3 w;uniform vec4 k;uniform float n,tm;float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){float s=0.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)s+=min(texture2D(t,u+vec2(i,j)*px*.8).r,1.3);s/=9.;float x=(s-r.x)/(r.y-r.x);x=(x-.5)*k.y+.5+k.z+(h(floor(u/px)+floor(tm*9.)*7.1)-.5)*n;x=clamp(x,0.,1.);float y=(k.x+.5)/${PAL.length}.;vec3 c=texture2D(l,vec2(x*.996+.002,y)).rgb;if(w.z>.5){c=vec3(x*.82);if(s>=w.x&&s<=w.y){float a=(s-w.x)/max(.001,w.y-w.x);c=mix(vec3(1.,.86,.10),vec3(1.,.10,.04),a);}}gl_FragColor=vec4(c,k.w);}`, { transparent:true });
    this.ms = M({ t:{ value:this.i.texture } }, 'varying vec2 u;uniform sampler2D t;void main(){float s=clamp(texture2D(t,u).r/1.4,0.,.9999)*255.;gl_FragColor=vec4(floor(s)/255.,fract(s),0.,1.);}'); }
  // 화면 칸: r = [왼쪽, 위, 가로, 세로] 비율
  panes(K, C, W, H) { const o = K.dm; if (!C.ir && !C.lid) return [['v', [0, 0, 1, 1]]]; if (o === 'sbs') { const h = Math.min(.9, W * .5 * .75 / H), y = (1 - h) / 2 + .015; return [['v', [0, y, .4985, h]], [C.lid ? 'l' : 'i', [.5015, y, .4985, h]]]; } if (o === 'pip') return [['v', [0, 0, 1, 1]], ['i', [.3, .3, .4, .4], .4]]; if (o === 'ovl') return [['v', [0, 0, 1, 1]], ['i', [0, 0, 1, 1], 1, .55]]; return [[K.vc === 'ir' ? 'i' : K.vc === 'lid' ? 'l' : 'v', [0, 0, 1, 1]]]; }
  // c = 기체 카메라(자리와 방향). box = 화면 자리 [왼쪽, 위, 가로, 세로] css px
  draw(S, c, box) { const R = S.R, K = S.K, C = S.CM, W = S.W, [X, Y, w, h] = box, P = this.panes(K, C, w, h), pr = Math.min(R.getPixelRatio(), 1.75), now = performance.now(), sh = R.shadowMap.autoUpdate, ac = R.autoClear, cc = R.getClearColor(new T.Color()), ca = R.getClearAlpha(), V = R.getViewport(new T.Vector4()), c2 = this.c2; R.shadowMap.autoUpdate = false; K.vr = P[0][1]; K.ir = P.find(p => p[0] === 'i')?.[1] || null; const top = S.h - Y;
    // 이 화면에 맞춘 주 카메라(표시를 겹쳐 그릴 때도 이 카메라를 씀)
    const fit = (k, r, m) => { const A = r[2] * w / (r[3] * h); c2.position.copy(c.position); c2.quaternion.copy(c.quaternion); c2.aspect = A; c2.fov = m ? 2 * Math.atan(Math.tan(c.fov * RAD / 2) * m) / RAD : fovOf(C, k === 'i' ? 'ir' : K.vc === 'ir' ? 'zoom' : K.vc, S.gz || 1, S.giz || 1, A); c2.near = c.near; c2.far = c.far; c2.updateProjectionMatrix(); c2.updateMatrixWorld(); };
    { const r = P[0][1], A = r[2] * w / (r[3] * h); fit(P[0][0], r); if (Math.abs(c.aspect - A) > .001 || Math.abs(c.fov - c2.fov) > 1e-5) { c.aspect = A; c.fov = c2.fov; c.updateProjectionMatrix(); } }
    for (const [k, r, m] of P) { const t = this[k], pw = Math.max(8, Math.round(r[2] * w * pr)); let ph = Math.max(8, Math.round(r[3] * h * pr)), q = pw; if (k === 'i') { const H = Math.max(54, C.ir.px / (m ? 1 : S.giz || 1)); if (ph > H) { q = Math.round(pw * H / ph); ph = Math.round(H); } } if (Math.abs(t.width - q) > 1 || Math.abs(t.height - ph) > 1) { t.setSize(q, ph); t.n = 0; } const every = (this.lite ? 2 : 1) * (P.length > 1 ? 2 : 1); if ((t.n++ + (k === 'i' ? 1 : 0)) % every && t.n > 1) continue; if (k === 'i' && now < K.ffc && t.n > 1) continue;
      fit(k, r, m); if (k === 'l') { const q = S.kit; q.orbit(c2); q.cl.m.uniforms.s.value = t.height * (q.L.v3 ? .34 : .22); R.setRenderTarget(t); R.render(q.cl.S, c2); continue; } W.cull(c2); const H = [], hide = o => { if (o?.visible) { o.visible = false; H.push(o); } }, F = W.U.uFx.value, x0 = F.x, bg = S.S.background; if (S.R0.gp && S.gb0) hide(S.gb0); S.kit?.hide().forEach(hide); if (k === 'i') { [S.D, S.pd, S.fen, ...(W.pins || [])].forEach(hide); F.x = 1; S.S.background = null; } R.setRenderTarget(t); R.setClearColor(0, k === 'i' ? 0 : 1); R.clear(); R.render(S.S, c2); F.x = x0; S.S.background = bg; H.forEach(o => { o.visible = true; });
      if (k === 'i' && (this.sn = (this.sn || 0) + 1) % 5 === 1 && !this.busy) { this.q.material = this.ms; R.setRenderTarget(this.s); R.render(this.sc, this.oc); this.busy = true; R.readRenderTargetPixelsAsync(this.s, 0, 0, 96, 60, this.px).then(() => { this.busy = false; this.read(K); }, () => { this.busy = false; }); } }
    R.setRenderTarget(null); R.autoClear = false; R.setScissorTest(true); if (P[0][1][2] < 1) { R.setScissor(X, top - h, w, h); R.setViewport(X, top - h, w, h); R.setClearColor(0, 1); R.clear(true, true, false); }
    for (const [k, r, , a] of P) { const x = X + r[0] * w, y = top - (r[1] + r[3]) * h; R.setViewport(x, y, r[2] * w, r[3] * h); R.setScissor(x, y, r[2] * w, r[3] * h); if (k === 'i') { const u = this.mi.uniforms; u.r.value.set(K.lo, K.hi); u.w.value.set(K.iso ? heat(K.iso[0]) : 0, K.iso ? heat(K.iso[1]) : 0, K.iso ? 1 : 0); u.k.value.set(K.pal, 1 + K.con * .16, K.bri * .07, a || 1); u.px.value.set(1 / this.i.width, 1 / this.i.height); u.n.value = K.gain === 'lo' ? .10 : K.gain === 'hr' ? .012 : .028; u.tm.value = now / 1000 % 60; this.q.material = this.mi; } else if (k === 'l') this.q.material = this.mf; else { const f = S.kit?.blur || 0, A = r[2] * w / (r[3] * h); this.mv.uniforms.e.value = 2 ** (K.ev + (S.kit?.ev || 0)); this.mv.uniforms.b.value.set(f * .022, f * .022 * A); this.q.material = this.mv; } R.render(this.sc, this.oc); }
    R.setScissorTest(false); R.setClearColor(cc, ca); R.setViewport(V); R.autoClear = ac; R.shadowMap.autoUpdate = sh; }
  // 읽어 온 열 값으로 색 범위와 최고·최저 온도를 정함. 하늘(0에 가까운 값)은 색 범위에서 뺌
  read(K) { const H = this.H, n = H.length, L = []; for (let i = 0; i < n; i++) { const y = 59 - Math.floor(i / 96), j = (y * 96 + i % 96) * 4; H[i] = (this.px[j] + this.px[j + 1] / 255) / 255 * 1.4; if (H[i] > .06) L.push(H[i]); } if (L.length < 40) return; L.sort((a, b) => a - b); const a = L[Math.floor(L.length * .01)], b = L[Math.floor(L.length * .997)], m = (a + b) / 2, d = Math.max(.07, (b - a) / 2 * 1.06), k = K.st ? .35 : 1; K.lo += (m - d - K.lo) * k; K.hi += (m + d - K.hi) * k;
    K.st = { ...this.box(0, 0, 1, 1), at:0 }; K.sp = K.spot && this.at(...K.spot); K.ar = K.area && this.box(...K.area); }
  at(x, y) { const i = cl(Math.floor(x * 96), 0, 95), j = cl(Math.floor(y * 60), 0, 59); return degC(this.H[j * 96 + i]); }
  box(x, y, w, h) { const x0 = cl(Math.floor(x * 96), 0, 95), x1 = cl(Math.ceil((x + w) * 96), x0 + 1, 96), y0 = cl(Math.floor(y * 60), 0, 59), y1 = cl(Math.ceil((y + h) * 60), y0 + 1, 60); let a = 1e9, b = -1e9, p, q, s = 0; for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) { const v = this.H[j * 96 + i]; s += v; if (v > b) { b = v; q = [(i + .5) / 96, (j + .5) / 60]; } if (v < a && v > .02) { a = v; p = [(i + .5) / 96, (j + .5) / 60]; } } return { lo:degC(a > 9 ? 0 : a), hi:degC(b), pl:p || [0, 0], ph:q, av:degC(s / ((x1 - x0) * (y1 - y0))) }; }
}
