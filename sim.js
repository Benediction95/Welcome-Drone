/* 웰컴드론 — 시뮬레이션 센터: 농업용·산업용 페이지의 3D 기체와 맵을 그대로 가져와 직접 조종
   · 기체 모델·분무·후처리 = m3d.js 의 Viewer, 맵 = photo.js. 여기에는 비행·카메라·화면만 있음
   · 기체는 원점에 있고 맵이 움직임(photo.js 와 같은 방식). F = 비행 상태(실제 m, 라디안) */
import * as T from 'three';
import { Input } from './sim-input.js?v=2026123005';
import { makeRace } from './sim-race.js?v=2026123005';
import { makeGuide } from './sim-usb.js?v=2026123005';
import { Solid, plain, fieldSolid } from './sim-solid.js?v=2026123005';
import { slice, route, Track } from './sim-path.js?v=2026123005';
import { rcArt } from './sim-rc.js?v=2026123005';
import { gauge } from './sim-gauge.js?v=2026123005';
import { drawAR, drawOSD, wipe } from './sim-osd.js?v=2026123005';
const VER = new URL(import.meta.url).search, { Viewer, SET, LITE, PH, QS, saveQ, ease } = await import('./m3d.js' + VER);
const $ = s => document.querySelector(s), cl = (x, a, b) => Math.max(a, Math.min(b, x)), wr = a => a - Math.round(a / 6.2831853) * 6.2831853, Y1 = new T.Vector3(0, 1, 0), Q1 = new T.Quaternion(), still = matchMedia('(prefers-reduced-motion:reduce)').matches, { YARD } = await import('./rice.js' + VER);
const Y0 = .54;      // 화면에서 기체가 놓이는 높이 (맵의 그림자 계산이 이 높이를 기준으로 함)

/* 속도 (2026-12-30 확인)
   공식: M400 enterprise.dji.com/matrice-400/specs 수평 25m/s, 상승 10, 하강 8, 기울기 35°, 턴 100°/s. 설명서 25쪽: 스포츠(S)는 보통(N)보다 훨씬 빠르고 장애물 회피가 꺼짐
         T25P 설명서 2.1: 수평 10m/s, 상승·하강 2m/s, 최대 고도 100m, 53kg 로 제자리 7분. S 단은 스포츠가 아니라 자세 모드라 빠른 모드가 없음
   짐작: M400 보통 단은 공식 값이 없어 M300 RTK 의 보통/스포츠 비율(17/23, 상승 5/6, 하강 4/5, 기울기 25/30°)로 정함. T25P 의 기울기 25°·턴 60°/s 도 정한 값
   n = 보통, s = 스포츠, t = 최대 기울기 */
// 짐벌(gt = 위·아래 한계 각, gp = 좌우, gz = 최대 줌): 4T 위 70°, 4E 35°, 5T 90°, 좌우는 조종기로 못 돌림(각 specs 쪽). H30T 400배. 농업용은 설명서에 앵글 조절만 있고 각도 값이 없어 위 15°~아래 90° 로 정함
const IM = [['plant','발전소'],['survey','지형 측량'],['solar','태양광']];
// 농업용 최대 높이: 설명서는 100m 이지만, 논 위로 지나가는 송전선(가장 낮은 곳 17.4m) 밑으로 묶음. 전봇대(12m)는 넘어갈 수 있음
const CR = {
  t25p: { name:'T25P', use:'농업용', full:'DJI Agras T25P', maps:[['field','논 방제']], n:{h:10,u:2,d:2,y:60,t:25}, s:{h:10,u:2,d:2,y:60,t:25}, bat:[14.5,7], tank:20, fl:16, sw:[4,7], rh:3.8, top:15, r:1.65, hh:1.0, cam:[6.4,.95], pad:1.9, spray:1, one:1, gt:[15,90], gp:0, gz:1, rc:'DJI RC Plus 2' },
  // T70P 설명서 2.1: 최고 20m/s 이지만 한국은 13.8m/s, 상승·하강 3m/s, 126kg 로 제자리 7분. ag.dji.com/t70p/specs: 70L, 분당 30L, 폭 4~11m, 조종기 TKPL 2. 빈 기체 비행 시간·기울기·턴은 정한 값
  t70p: { name:'T70P', use:'농업용', full:'DJI Agras T70P', maps:[['field','논 방제']], n:{h:13.8,u:3,d:3,y:60,t:25}, s:{h:13.8,u:3,d:3,y:60,t:25}, bat:[15,7], tank:70, fl:30, sw:[4,11], rh:5, top:15, r:2.0, hh:1.15, cam:[8.0,1.05], pad:2.25, spray:1, one:1, gt:[15,90], gp:0, gz:1, rc:'DJI RC Plus 2' },
  // T50/T25 설명서: 최고 10m/s, 52kg 로 7분·빈 기체 14.5분, 20L, 분당 16L, 폭 4~7m(3m 위), 조종기 RM700B(RC Plus). 상승·하강은 자료에 없어 후속 기체 T25P 와 같게 둠
  t25: { name:'T25', use:'농업용', full:'DJI Agras T25', maps:[['field','논 방제']], n:{h:10,u:2,d:2,y:60,t:25}, s:{h:10,u:2,d:2,y:60,t:25}, bat:[14.5,7], tank:20, fl:16, sw:[4,7], rh:3.8, top:15, r:1.65, hh:1.0, cam:[6.4,.95], pad:1.9, spray:1, one:1, gt:[15,90], gp:0, gz:1, rc:'DJI RC Plus 2' },
  m400: { name:'M400', use:'산업용', full:'DJI Matrice 400', maps:IM, n:{h:18,u:8,d:6,y:70,t:28}, s:{h:25,u:10,d:8,y:100,t:35}, bat:[53,59], top:120, r:.9, hh:.75, cam:[4.0,.62], pad:1.3, cn:'H30T', gt:[60,120], gp:180, gz:400 },
  // M5T enterprise.dji.com/matrice-5t/specs: 전진 23·후진 20·옆 19m/s(스포츠), 상승 10, 하강 8, 기울기 32°, 비행 59분(9m/s)·제자리 54분, 조종기 RC Plus 3. 보통 단 값과 턴 속도는 공식 자료에 없어, 같은 크기 M4D 의 공식 보통 단(enterprise.dji.com/dock-3/specs: 전진 15·후진 12·옆 10, 상승·하강 6, 기울기 25°)과 M400 의 턴을 따름. Dock 시리즈 기체는 넣지 않음(사장님 결정 2026-12-30)
  m5t: { name:'M5T', use:'산업용', full:'DJI Matrice 5T', maps:IM, n:{h:15,b:12,w:10,u:6,d:6,y:70,t:25}, s:{h:23,b:20,w:19,u:10,d:8,y:100,t:32}, bat:[54,59], top:120, r:.48, hh:.36, st:.12, cam:[2.5,.40], pad:.72, wb:.572, R:.1803, eye:[.02,.30], cn:'M5T', gt:[90,90], gp:0, gz:176, rc:'DJI RC Plus 2' },
  // M4T·M4E enterprise.dji.com/matrice-4-series/specs: 전진 21·후진 18·옆 19m/s, 상승 10, 하강 8, 기울기 35°, 비행 49분·제자리 42분, 조종기 RC Plus 2. 보통 단과 턴은 위와 같이 정한 값
  m4t: { name:'M4T', use:'산업용', full:'DJI Matrice 4T', maps:IM, n:{h:15,b:12,w:10,u:6,d:6,y:70,t:25}, s:{h:21,b:18,w:19,u:10,d:8,y:100,t:35}, bat:[42,49], top:120, r:.37, hh:.32, st:.12, cam:[2.1,.34], pad:.6, wb:.4388, R:.1372, eye:[.02,.26], cn:'M4T', gt:[70,90], gp:0, gz:112 },
  m4e: { name:'M4E', use:'산업용', full:'DJI Matrice 4E', maps:IM, n:{h:15,b:12,w:10,u:6,d:6,y:70,t:25}, s:{h:21,b:18,w:19,u:10,d:8,y:100,t:35}, bat:[42,49], top:120, r:.37, hh:.32, st:.12, cam:[2.1,.34], pad:.6, wb:.4388, R:.1372, eye:[.02,.26], cn:'M4E', gt:[35,90], gp:0, gz:112 }
};
const yard = z => z > YARD[2] && z < YARD[3];      // 논 뒤 빈 땅
// 방제의 신(기록 겨루기)과 랭킹은 일단 꺼 둠(사장님 2026-12-30). 다시 켜려면 true 로. 시험은 주소에 ?god
const GOD = false || /[?&]god\b/.test(location.search);
const SIDE = ['농업용','산업용'], last_ = {};
// 맵: 이륙 자리 [가로, 세로, 바라보는 방향], 비행 반경
// 논은 둘레에서 8m 까지만 나갈 수 있음(box = 가로 절반, 앞끝, 뒤끝). 이착륙장은 논 뒤 빈 땅, 오른쪽 아래 모서리에서 조금 왼쪽(rice.js 의 YARD)
const MP = { field:{ at:[YARD[0],YARD[1],0], R:170, box:[28,41.5,-49] }, plant:{ at:[48,30,-2.25], R:200 }, survey:{ at:[0,-62,0], R:170 }, solar:{ at:[0,-33,0], R:170 } };

let V = null, cid = 'm400', mid = 'plant', inp, sayT = 0;
const say = (t, warn, s = 2.6) => { const e = $('#say'); if (e.textContent !== t) e.textContent = t; e.classList.toggle('warn', !!warn); e.classList.add('on'); sayT = s; };

class Sim extends Viewer {
  // ---- Viewer 의 제품 페이지용 부분은 쓰지 않음
  ui() { this.ctl = document.createElement('div'); this.pick = document.createElement('div'); this.oc.enabled = false; this.R0 = CR[this.L.id]; this.cam.fov = 50; this.layout(); this.look = { a:0, p:0, z:1, hold:0, t:9 }; this.gim = { p:0, y:0, z:1 }; this.lookUI(); }
  dims() {} sync() {} mpos() {} async ahead() {} async scene() {} gear() {} spotAt() {}
  layout() { const w = this.box.clientWidth || innerWidth, h = this.box.clientHeight || innerHeight; if (w !== this.w || h !== this.h) { this.w = w; this.h = h; this.res(); } this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  lookUI() { const c = this.cv, L = this.look, P = new Map(); let d0 = 0; c.style.cursor = 'grab';
    c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); L.hold = P.size; if (P.size === 2) { const [a, b] = [...P.values()]; d0 = Math.hypot(a[0] - b[0], a[1] - b[1]) / (this.fpv ? 1 : L.z); this.gz0 = 1; } });
    c.addEventListener('pointermove', e => { const q = P.get(e.pointerId); if (!q) return; const dx = e.clientX - q[0], dy = e.clientY - q[1]; q[0] = e.clientX; q[1] = e.clientY; if (P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]) / d0; if (this.fpv) this.gimbal(0, 0, Math.log(d / this.gz0)), this.gz0 = d; else L.z = cl(d, .5, 1.9); return; } if (this.fpv) return this.gimbal(dy * .0022 / this.gim.z, -dx * .0022 / this.gim.z, 0); L.a -= dx * .005; L.p = cl(L.p + dy * .004, -.7, 1.15); L.t = 0; });
    const up = e => { P.delete(e.pointerId); L.hold = P.size; L.t = 0; }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', e => { e.preventDefault(); if (this.fpv) return this.gimbal(0, 0, -e.deltaY * .0016); L.z = cl(L.z * Math.exp(-e.deltaY * .0011), .5, 1.9); }, { passive:false }); }

  // ---- 짐벌: p = 아래로 숙인 각, y = 오른쪽으로 돌린 각, z = 줌. 한계는 기체마다 공식 값(CR 의 gt·gp·gz)
  gimbal(dp, dy, dz) { const G = this.gim, C = this.R0, [u, d] = C.gt; if (dy && !C.gp && Math.abs(dy) > .004) say('이 카메라는 좌우로 돌지 않아요. 기체를 돌려 주세요', 0, 1.6); if (dz > 0 && C.gz === 1) say('이 카메라에는 줌이 없어요', 0, 1.6); G.p = cl(G.p + dp, -u * .01745 - .10, d * .01745 - .10); G.y = cl(G.y + dy, -C.gp * .01745, C.gp * .01745); G.z = cl(G.z * Math.exp(dz), 1, C.gz); }
  // ---- 맵 열기
  async open(k) {
    this.mapK = k; this.busyS = true; const mk = this.mk || (this.mk = {}); this.worlds = this.worlds || {};
    const { farmRoute } = await import('./world.js' + VER), { makePhoto } = await import('./photo.js' + VER);
    const W = await (mk[k] || (mk[k] = makePhoto(this.R, k, LITE, this.C.spinR / .633 * 1.97, VER, K => { const r = farmRoute(K); return { RT:r.RT, P:r.P, route() {} }; }).then(w => { w.g.visible = false; this.S.add(w.g); return this.worlds[k] = w; }).catch(e => { delete mk[k]; throw e; })));
    for (const q in this.worlds) this.worlds[q].g.visible = this.worlds[q] === W; this.W = W; this.gr = W.g.children.find(m => m.geometry?.type === 'CircleGeometry'); this.stu.visible = false; this.scn = k; const G = this;
    this.W2 = Object.create(W, { gy:{ get() { return W.U.uG.value; } } });      // 분무 안개가 지금 땅 높이를 쓰게 함
    this.D.traverse(m => { if (m.isMesh && /^(고무|검정 유광|나사|권선|반사판|조명알|노즐 호스|호스|카메라렌즈|배터리|모터띠)/.test(m.material.name || '')) m.castShadow = false; });
    W.U.uFx.value.set(0, 0, 0, 0); this.S.background = null; this.S.environment = W.env; this.S.environmentIntensity = W.K.env; this.cur.fd = 0; this.pose(0); this.st.fold = 0; this.cam.near = .12; this.cam.far = 900; this.prGo();
    const u = this.smoke; u.rm.value = .60 * (this.C.flow?.rm || 1); u.fq.value = 1; u.wd.value = 1.3; u.fx.value = 1; u.sd.value = 0; u.ln.value = 1.10 * .72; u.lt.value.set(...W.K.lt); u.al.value = (this.lt ? .20 : .115) * 1.55; u.pl.value = .32; u.bk.value = .55; u.sl.value.copy(W.light.position).sub(W.light.target.position); u.sl.value.y *= .6; u.sl.value.normalize(); this.fogOf(W, k);
    if (k === 'plant') this.sol = await (W.sol_ || (W.sol_ = this.solid(W))); if (k === 'field') { this.obl = W.obl_ || (W.obl_ = (await import('./obst.js' + VER)).obstList(true)); this.sol = W.sol_ || (W.sol_ = fieldSolid(this.obl)); } else this.obl = null; this.ob = this.obstacles(W, k); if (k !== 'plant' && k !== 'field') this.sol = plain(this.ob); if (!this.pd) this.S.add(this.pd = makePad()); const s = MP[k].at, y = this.ob(s[0], s[1]);
    this.F = { x:s[0], z:s[1], y, yaw:s[2], vx:0, vz:0, vy:0, wy:0, tp:0, tr:0, on:0, auto:'', land:true, hx:s[0], hz:s[1], hy:y, hyaw:s[2], up:0, ac:0 }; this.sprayOn = false; this.rate = 1; this.camS = null; this.look.a = this.look.p = 0; Object.assign(this.gim, { p:0, y:0, z:1 }); this.trail = []; this.bat = 100; this.tank = this.R0.tank || 0; this.used = this.flow = 0; this.cov = k === 'field' ? cover(W, this.R0, this.obl.skip) : null;
    this.em.r.fill(-99); this.em.f.fill(-99); this.emOn = { r:false, f:false }; this.cur.spin = 0; this.cur.open = 0;
    const ps = this.pd.scale; ps.setScalar(this.R0.pad); if (this.C.rear) for (const n of ['r', 'f']) for (const p of this.sprays[n]) p.visible = true;      // 분무 셰이더도 미리 준비
    this.step(.016); await this.warm(W); this.busyS = false;
  }
  // 발전소: 그려지는 구조물(건물·배관·철골·난간·크레인·전선·나무)을 그대로 읽어 부딪히는 자리를 만듦. 비행 반경 끝까지
  async solid(W) { const S = new Solid(-165, -185, 430, 430), L = []; W.g.traverse(m => { const v = m.material?.vertexShader || '', g = m.geometry; if (!g || m.renderOrder < -9) return; if (/w=position\+vec3\(-uX,uG,30\.-uD\)/.test(v)) L.push(g); else if (g.attributes.a && g.attributes.o?.itemSize === 3 && g.attributes.r?.itemSize === 2) { const o = g.attributes.o.array, r = g.attributes.r.array; for (let i = 0; i < g.instanceCount; i++) { const H = 5 + 2.2 * r[i * 2 + 1]; S.cone(o[i * 3], o[i * 3 + 2], o[i * 3 + 1] - .1, H * .34, d => o[i * 3 + 1] + H * (1 - .93 * d)); } } }); for (const g of L) await S.mesh(g); return S; }
  // 땅과 장애물의 높이 (맵 좌표)
  obstacles(W, k) {
    if (k === 'plant') { const S = this.sol, wet = this.wet.bind(this); return (x, z) => { const h = S.top(x, z); return h < .02 && wet(x, z) ? -3 : h; }; }
    if (W.hAt) { const g = new Map(), key = (a, b) => a * 4096 + b, big = W.TR.tr || []; for (const q of big) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const c = key(Math.floor(q[0] / 4) + a, Math.floor(q[2] / 4) + b); if (!g.has(c)) g.set(c, []); g.get(c).push(q); }
      return (x, z, bare) => { let h = W.hAt(x, z); if (!bare) for (const q of g.get(key(Math.floor(x / 4), Math.floor(z / 4))) || []) { const H = 5 + 2.2 * q[4], d = Math.hypot(q[0] - x, q[2] - z) / (H * .34); if (d < 1) h = Math.max(h, q[1] + H * (1 - .93 * d)); } return h; }; }
    if (k === 'solar') { const t = 20 * Math.PI / 180, cs = Math.cos(t), sn = Math.sin(t), sp = 7.5, sl = 24.4; return (x, z) => { if (Math.abs(x) > 15 || Math.abs(z) > sl) return 0; const a = (((x + 15) % sp) - sp / 2) / cs, b = Math.abs(((z + sl) % sl) - sl / 2); return Math.abs(a) < 1.95 && b < 11.7 ? 1.55 - a * sn : 0; }; }
    { const S = this.sol; return (x, z) => S.top(x, z); }
  }
  topAt(x, z, r) { let h = this.ob(x, z); for (let i = 0; i < 8; i++) h = Math.max(h, this.ob(x + Math.cos(i * .785) * r, z + Math.sin(i * .785) * r)); return h; }

  // 기체 바로 아래의 바닥(크레인 밑이면 그 아래 땅)
  under(x, z, r, y = this.F.y) { const S = this.sol, st = this.R0.st || .3, w = this.mapK === 'plant'; let h = -99; for (let i = 0; i < 9; i++) { const a = x + (i ? Math.cos(i * .785) * r : 0), b = z + (i ? Math.sin(i * .785) * r : 0); let f = S.floor(a, b, y + st); if (w && f < .02 && this.wet(a, b)) f = -3; h = Math.max(h, f); } return h; }
  // 프로펠러 끝까지의 원판이 (x, y, z)에 있으면 무엇에 닿는지. 0.35m 간격으로 빠짐없이 봄
  body(x, y, z, e = 0) { return this.touch(x, y, z, e, 1) > 0; }
  touch(x, y, z, e = 0, one = 0) { const R = this.R0.r + .12 + e, S = this.sol, a = y + (this.R0.st || .3) - e, b = y + this.R0.hh + .06 + e; let n = 0; for (let u = -R; u <= R + .01; u += .35) for (let v = -R; v <= R + .01; v += .35) if (u * u + v * v <= R * R && S.hit(x + u, z + v, a, b)) { n++; if (one) return n; } for (let i = 0; i < 24; i++) if (S.hit(x + Math.cos(i * .2618) * R, z + Math.sin(i * .2618) * R, a, b)) { n++; if (one) return n; } return n + (this.moving(x, y, z, R) ? 1 : 0); }
  // 발전소 안을 오가는 차와 사람
  moving(x, y, z, R) { const Y = this.mapK === 'plant' && this.W.yard; if (!Y) return false; if (y < 4.6) for (const c of Y.cars || []) { const T = c.T; for (const [ox, oz, yaw, l0, l1, h] of c.tr ? [[c.x, c.z, c.yaw, -T[3], T[3], 3.9], [c.tr.x, c.tr.z, c.tr.yaw, -14, 1.5, 3.9]] : [[c.x, c.z, c.yaw, -T[4], T[3], 2.9]]) { if (y > h) continue; const dx = x - ox, dz = z - oz, f = dx * Math.sin(yaw) + dz * Math.cos(yaw), s = dx * Math.cos(yaw) - dz * Math.sin(yaw); if (f > l0 - R && f < l1 + R && Math.abs(s) < T[2] + R) return true; } } if (y < 3) for (const m of Y.men || []) if (y < (m.y || 0) + 2 && Math.hypot(m.x - x, m.z - z) < R + .35) return true; return false; }

  // ---- 동작
  do(a) { const F = this.F, c = this.cur; if (!F || this.busyS) return;
    if (a === 'land') { if (F.land && F.auto !== 'up') { F.auto = 'up'; F.on = 1; say('이륙합니다'); } else if (F.auto === 'down') { F.auto = ''; say('착륙을 멈췄어요'); } else { F.auto = 'down'; say('착륙합니다'); } }
    else if (a === 'home') { if (F.land) say('이륙한 뒤에 쓸 수 있어요'); else if (F.auto === 'home') { F.auto = ''; say('귀환을 멈췄어요'); } else { F.auto = 'home'; F.hs = 0; F.rth = 1; F.sf = Math.max(F.y, Math.min(this.R0.top - 5 + F.hy, Math.max(F.hy + 20, this.hi(F.x, F.z, F.hx, F.hz) + 6))); if (this.mapK === 'field') { F.sf = 13.6; this.low_ = this.under_(); } say('이륙한 자리로 돌아갑니다'); } }
    else if (a === 'view') { this.fpv = !this.fpv; this.camS = null; this.look.a = this.look.p = 0; if (!this.fpv) this.zoom(1); say(this.fpv ? camHint(this.R0) : '뒤에서 보기', 0, this.fpv ? 4 : 1.4); }
    else if (a === 'sport' && !this.R0.one) { this.sp = !this.sp; say(this.sp ? `스포츠: 최대 ${this.R0.s.h}m/s, 장애물 회피 꺼짐` : `보통: 최대 ${this.R0.n.h}m/s`, 0, 2.2); }
    else if (a === 'spray' && this.R0.spray) { if (F.land) say('이륙한 뒤에 뿌릴 수 있어요'); else { this.sprayOn = !this.sprayOn; say(this.sprayOn ? '분무 시작' : '분무 정지', 0, 1.2); } }
    hud(true); }

  // ---- 비행: 스틱 = 목표 속도. 필요한 가속을 기울기로 바꾸고, 그 기울기가 실제 가속을 만듦 (멈추면 뒤로 젖혀짐)
  fly(dt, v) {
    const F = this.F, C = this.R0, L = this.sp ? C.s : C.n, c = this.cur, g = 9.81, M = MP[this.mapK]; let { yaw, thr, roll, pitch } = v; const hand = Math.max(Math.abs(yaw), Math.abs(thr), Math.abs(roll), Math.abs(pitch)) > .25;
    if (F.auto === 'home' && hand || F.auto === 'down' && thr > .3 || F.auto === 'up' && thr < -.3 && !F.land) { if (F.auto !== 'up') say('직접 조종으로 바꿨어요', 0, 1.4); F.auto = ''; }
    const gnd = this.under(F.x, F.z, C.r * .7), bare = this.mapK === 'plant' ? this.under(F.x, F.z, 0) : this.ob(F.x, F.z, true), H = F.y - gnd; F.gh = H;
    // 땅에 있을 때: 스틱을 올리거나 이륙을 누르면 날개를 펴고 돌린 뒤 떠오름
    if (F.land) { const cs = this.csc(v, dt); if (thr > .5 && !F.on && !F.auto) startHint(); if (thr < -.5 && !F.auto && !cs) { F.off = (F.off || 0) + dt; if (F.off > .8) F.on = 0; } else F.off = 0; F.vx = F.vz = F.vy = 0; F.wy = ease(F.wy, 0, 6, dt); F.tp = ease(F.tp, 0, 6, dt); F.tr = ease(F.tr, 0, 6, dt);
      if (F.on && !cs && c.spin > .9 && (thr > .2 || F.auto === 'up')) { F.land = false; F.y0 = F.y; } else { if (gnd <= F.y || !this.body(F.x, gnd, F.z)) F.y = gnd; return; } }
    if (F.auto === 'up') { yaw = roll = pitch = 0; thr = cl((F.y0 + (this.C.rear ? 3 : 2.5) - F.y) * .9, 0, .6); if (thr < .08) F.auto = ''; }
    let ty = -yaw * L.y * Math.PI / 180, wf = pitch * (pitch < 0 && L.b || L.h), wr_ = roll * (L.w || L.h * .85), wv = thr > 0 ? thr * L.u : thr * L.d;
    if (F.auto === 'home') { const dx = F.hx - F.x, dz = F.hz - F.z, D = Math.hypot(dx, dz), safe = F.sf; wr_ = 0; wf = 0; wv = 0; ty = 0;
      if (this.low_) { const q = this.low_, u = q.k.drive(F.x, F.z, Math.abs(F.y - q.y) > .8 ? 0 : 3.5), a = q.k.done ? 0 : wr(Math.atan2(u.dir?.[0] || 0, u.dir?.[1] || 1) - F.yaw); wv = cl((q.y - F.y) * .9, -L.d, L.u); wf = u.x * Math.sin(F.yaw) + u.z * Math.cos(F.yaw); wr_ = -u.x * Math.cos(F.yaw) + u.z * Math.sin(F.yaw); ty = cl(a * 1.2, -.8, .8); if (q.k.done && D < .8) { this.low_ = null; F.hs = 2; } }      // 위에 전깃줄이 있으면 낮게, 장애물을 돌아서 감
      else if (F.hs === 0) { wv = cl((safe - F.y) * .8, 0, L.u);
        if (F.y > safe - .6 || D < 4) F.hs = 1; }
      else if (F.hs === 1) { const e = wr(Math.atan2(dx, dz) - F.yaw); if (D < .35) F.hs = 2; else { const s = Math.min(L.h, 12, Math.sqrt(2 * 1.6 * D)), a = Math.atan2(dx, dz) - F.yaw; if (D > 3) ty = cl(e * 1.4, -.9, .9); const f = D > 3 && Math.abs(e) > .5 ? 0 : 1; wf = Math.cos(a) * s * f; wr_ = -Math.sin(a) * s * f; } }
      else { const e = wr(F.hyaw - F.yaw); ty = cl(e * 1.4, -.8, .8); wf = cl((dx * Math.sin(F.yaw) + dz * Math.cos(F.yaw)) * .9, -1, 1); wr_ = cl(-(dx * Math.cos(F.yaw) - dz * Math.sin(F.yaw)) * .9, -1, 1); wv = -L.d; if (Math.abs(e) < .05 && D < .5) F.auto = 'down'; } }
    if (F.auto === 'down') { wv = -L.d; if (!hand) wf = wr_ = 0; }
    const sn = Math.sin(F.yaw), cs = Math.cos(F.yaw); let wx = sn * wf - cs * wr_, wz = cs * wf + sn * wr_;      // 앞 = (sin, cos), 오른쪽 = (-cos, sin)
    // 비행 구역 끝과 장애물 앞에서는 멈출 수 있는 만큼만 속도를 냄
    const rx = F.x - F.hx, rz = F.z - F.hz, r = Math.hypot(rx, rz) || 1, out = (wx * rx + wz * rz) / r, lim = Math.sqrt(2 * 3 * Math.max(0, M.R - r)); if (out > lim) { wx -= rx / r * (out - lim); wz -= rz / r * (out - lim); if (r > M.R - 6) say('여기까지 날 수 있어요', 1, 1.2); }
    if (M.box) { let e = 0; const q = (w, p, b) => { const d = b - Math.abs(p), s = Math.sign(p); if (w * s <= 0 && d >= 0) return w; const m = d > 0 ? Math.sqrt(2 * 2.2 * d) : d * .8; if (w * s > m) { if (d < 2.5 && Math.abs(w) > .5) e = 1; return s * m; } return w; }; wx = q(wx, F.x, M.box[0]); { const [, a, b] = M.box; wz = q(wz, F.z - (a + b) / 2, (a - b) / 2); }; if (e) say('논 밖으로는 더 나갈 수 없어요', 1, 1.2); }
    if (!this.sp || F.auto) { const s = Math.hypot(wx, wz), sv = Math.hypot(F.vx, F.vz), S = Math.max(s, sv); if (S > .3) { const ux = (s > .3 ? wx / s : F.vx / sv), uz = (s > .3 ? wz / s : F.vz / sv), far = S * S / 7 + C.r + 2.5, lo = Math.max(F.y + Math.min(0, F.vy * .8) - .5, bare + .6), up = F.y + C.hh + .5 + Math.max(0, F.vy * .8), n = Math.ceil(C.r / .4); let hit = 0; for (let d = .4; d < far && !hit; d += .4) { for (let i = -n; i <= n; i++) { const o = i / n * (C.r + .25); if (d > C.r * .6 && this.sol.hit(F.x + ux * d - uz * o, F.z + uz * d + ux * o, lo, up)) { hit = d; break; } } if (!hit && this.moving(F.x + ux * d, F.y, F.z + uz * d, C.r)) hit = d + C.r; }
        if (hit) { const m = Math.sqrt(2 * 3.5 * Math.max(0, hit - C.r - 1.2)); if (s > m) { wx = ux * m; wz = uz * m; if (m < 3) say('장애물 감지: 자동으로 멈춥니다', 1, 1.1); } } } }
    // 위에 구조물이 있으면 그 앞에서 멈춤
    if (wv > 0) { const c = this.over(), m = Math.sqrt(2 * 2.5 * Math.max(0, c - F.y - C.hh - .5)); if (c < 1e8 && (!this.sp || F.auto) && wv > m) { wv = m; if (m < .6) { say('위가 막혀 있어요', 1, 1.2); if (F.auto === 'up' || F.auto === 'home' && this.mapK !== 'field') F.auto = ''; } } }
    // 높이 제한과 착륙 보호: 땅에 가까우면 천천히
    const top = F.hy + C.top; if (wv > 0) { const m = Math.sqrt(2 * 2.5 * Math.max(0, top - F.y)); if (wv > m) { wv = m; if (F.y > top - 1) say(`최대 높이 ${C.top}m 입니다`, 1, 1.2); } } const flat = Math.abs(gnd - bare) < .35 && this.flat(F.x, F.z); if (wv < 0) { const stop = flat ? 0 : 1.6; wv = -Math.min(-wv, flat ? .45 + Math.max(0, H - .5) * .75 : Math.max(0, H - stop) * .8); if (!flat && H < stop + .4) { say(this.race ? '더 낮출 수 없어요' : this.mapK === 'field' ? '논에는 착륙할 수 없어요. 귀환을 누르면 돌아갑니다' : '여기에는 착륙할 수 없어요', 1, 1.2); if (F.auto === 'down') F.auto = ''; } } else if (!flat && H < 1.2) wv = Math.max(wv, .8);
    // 수평: 공기 저항 k 는 최대 기울기로 최대 속도가 나오게 맞춘 값
    const mt = L.t * Math.PI / 180, k = g * Math.tan(C.s.t * Math.PI / 180) / C.s.h * .76, ld = C.spray ? this.tank / C.tank : .4, ax = (wx - F.vx) * 1.5 + k * F.vx, az = (wz - F.vz) * 1.5 + k * F.vz; let af = ax * sn + az * cs, ar = -ax * cs + az * sn; { const a = Math.hypot(af, ar), m = g * Math.tan(mt); if (a > m) { af *= m / a; ar *= m / a; } }
    const lr = 5 - 1.8 * ld; F.tp = ease(F.tp, Math.atan(af / g), lr, dt); F.tr = ease(F.tr, Math.atan(ar / g), lr, dt);      // 약제를 가득 실으면 더 천천히 기욺
    const bf = g * Math.tan(F.tp), br = g * Math.tan(F.tr); F.vx += (bf * sn - br * cs - k * F.vx) * dt; F.vz += (bf * cs + br * sn - k * F.vz) * dt;
    if (Math.hypot(wx, wz) < .01 && Math.hypot(F.vx, F.vz) < .03) F.vx = F.vz = 0;
    F.vy = ease(F.vy, wv, 2.9 - .9 * ld, dt); F.wy = ease(F.wy, ty, 3.4, dt); F.yaw += F.wy * dt;
    // 움직이기 전에 프로펠러 끝까지 닿는 것이 있는지 0.2m 씩 나눠 봄. 비스듬히 스치면 벽을 따라 미끄러짐
    { const n = Math.max(1, Math.ceil(Math.hypot(F.vx, F.vz, F.vy) * dt / .2)), h = dt / n; let bump = 0; const was = this.body(F.x, F.y, F.z); for (let i = 0; i < n; i++) { const x = F.x + F.vx * h, z = F.z + F.vz * h, y = F.y + F.vy * h;
        if (was) { const now = this.touch(F.x, F.y, F.z); if (this.moving(F.x, F.y, F.z, C.r)) F.vy = Math.max(F.vy, 1); for (const [a, b, c] of [[x, y, z], [x, F.y, z], [F.x, y, F.z]]) if (this.touch(a, b, c) <= now) { F.x = a; F.y = b; F.z = c; break; } continue; }      // 이미 겹친 때(차가 다가온 때 등): 덜 겹치는 쪽으로만 움직일 수 있음
        if (!this.body(x, F.y, z)) { F.x = x; F.z = z; } else { bump = Math.max(bump, Math.hypot(F.vx, F.vz)); if (!this.body(x, F.y, F.z)) { F.x = x; F.vz *= -.12; } else if (!this.body(F.x, F.y, z)) { F.z = z; F.vx *= -.12; } else { F.vx *= -.12; F.vz *= -.12; } }
        if (!this.body(F.x, y, F.z)) F.y = y; else { if (F.vy < 0 && F.auto === 'down') { F.auto = ''; say('아래에 걸리는 것이 있어 착륙할 수 없어요', 1, 2.4); } if (F.vy > 0 && F.auto === 'up') F.auto = ''; F.vy = 0; } }
      if (bump > 1.5) this.bumps = (this.bumps || 0) + 1; if (bump > 1.5) say(this.sp ? '장애물에 부딪혔어요. 스포츠에서는 회피가 꺼집니다' : '장애물에 닿았어요', 1, 2.4); }
    const n2 = this.under(F.x, F.z, C.r * .7); if (F.y <= n2) { if (!this.body(F.x, n2, F.z)) F.y = n2; if (F.vy <= 0) { F.vy = 0; if (flat && Math.hypot(F.vx, F.vz) < 1.2) { F.land = true; const was = F.auto; F.auto = ''; this.sprayOn = false; F.off = 0; if (was === 'down') F.on = 0; say(Math.hypot(F.x - F.hx, F.z - F.hz) < 2 ? '이륙한 자리에 착륙했어요' : '착륙했어요'); } } }
  }
  // 머리 위에 전깃줄이 걸려 곧게 올라갈 수 없으면, 낮은 높이로 이륙 자리까지 가는 길
  under_() { const F = this.F, C = this.R0; if (!this.low(13.6 - F.y)) return null; for (const y of [3.2, 2.7, 3.8, 4.4]) { const p = route(slice(this.sol, MP.field.box, y, C.r, C.hh), [F.x, F.z], [F.hx, F.hz]); if (p) return { y, k:new Track(p) }; } return null; }
  // 머리 위 h m 안에 걸리는 것이 있는지
  low(h) { return this.over() < this.F.y + this.R0.hh + h; }
  over() { const F = this.F, C = this.R0, R = C.r + .15; let c = 1e9; for (let u = -R; u <= R + .01; u += .35) for (let v = -R; v <= R + .01; v += .35) if (u * u + v * v <= R * R) c = Math.min(c, this.sol.ceil(F.x + u, F.z + v, F.y + C.hh)); for (let i = 0; i < 24; i++) c = Math.min(c, this.sol.ceil(F.x + Math.cos(i * .2618) * R, F.z + Math.sin(i * .2618) * R, F.y + C.hh)); return c; }
  // 시동: 두 스틱을 안쪽 아래(또는 바깥쪽 아래)로. 키보드는 S+D+←+↓. 네 키를 한꺼번에 못 읽는 키보드가 있어 세 개만 잡혀도 조금 더 누르면 걸림
  csc(v, dt) { const F = this.F, d = inp.down, k = inp.mode === 'key' ? ['KeyS','KeyD','ArrowLeft','ArrowDown'].filter(q => d.has(q)).length : 0, m = .42, full = v.thr < -m && v.pitch < -m && (v.yaw > m && v.roll < -m || v.yaw < -m && v.roll > m);
    if (F.cs) { if (!k && Math.abs(v.thr) + Math.abs(v.yaw) + Math.abs(v.roll) + Math.abs(v.pitch) < .15) F.cs = false; return true; }
    if (!full && k < 3) { F.ct = 0; return false; } F.ct = (F.ct || 0) + dt; if (!F.on && F.ct > (full ? .35 : .8)) { F.on = 1; F.cs = true; F.off = 0; say(inp.mode === 'key' && !touch ? '시동이 걸렸어요. 키를 놓고 W를 누르면 이륙합니다' : '시동이 걸렸어요. 스틱을 놓고 왼쪽 스틱을 올리면 이륙합니다', 0, 4); } return !F.on || F.cs; }
  // 배터리 1% 로 나는 시간(초). T25P 는 빈 탱크 14.5분, 가득 7분. M400 은 제자리 53분, 10m/s 전진 59분
  bps(sp) { const [a, b] = this.R0.bat; return (this.R0.spray ? a + (b - a) * this.tank / this.R0.tank : a + (b - a) * cl(sp / 10, 0, 1)) * .6; }
  // 농업용 높이: 벼(약 0.8m) 끝에서 잰 높이. 이륙 자리 위에서는 땅에서 잰 높이
  overCrop() { const F = this.F; return this.mapK === 'field' && !F.land && !yard(F.z); }
  crop() { return Math.max(0, (this.F.gh || 0) - (this.overCrop() ? .8 : 0)); }
  wet(x, z) { return this.mapK === 'field' ? this.race || !yard(z) : this.mapK === 'plant' && (z > 62 || x < -84); }      // 부두 밖은 바다(port.js 의 안벽 자리)
  flat(x, z) { if (this.wet(x, z)) return false; const h = this.ob(x, z); for (let i = 0; i < 8; i++) if (Math.abs(this.ob(x + Math.cos(i * .785) * this.R0.r, z + Math.sin(i * .785) * this.R0.r) - h) > .4) return false; return true; }
  hi(x0, z0, x1, z1) { let h = -9; const D = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(D / 1.5) || 1; for (let i = 0; i <= n; i++) h = Math.max(h, this.topAt(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, this.R0.r)); return h; }

  step(dt, v = { yaw:0, thr:0, roll:0, pitch:0 }) {
    const F = this.F, W = this.W, c = this.cur, D = this.D, C = this.C; if (!F || !W) return; this.t += dt; const t = this.t; this.fr = (this.fr || 0) + 1;
    { const n = Math.ceil(dt / .025); for (let i = 0; i < n; i++) this.fly(dt / n, v); } const air = !F.land, on = F.on || air; c.open = ease(c.open, on || c.spin > .12 ? 1 : 0, 3, dt); c.spin = ease(c.spin, on && (c.open > .7 || c.spin > .3) ? 1 : 0, on ? 1.5 : 1.3, dt); if (c.spin < .004 && !on) c.spin = 0; c.lamp = ease(c.lamp, 1, 5, dt); c.fly = air ? 1 : 0;
    // 날개
    const pw = air ? 1 + F.vy * .012 : .72; for (const h of this.hubs) { h.g += h.s * c.spin * 34 * pw * dt; h.o.quaternion.copy(h.q0).multiply(Q1.setFromAxisAngle(Y1, h.g)); for (const b of h.b) { b.o.quaternion.setFromAxisAngle(Y1, b.a * c.open); if (b.c) b.o.quaternion.multiply(b.c); } }
    // 기체 자세 + 제자리에서도 바람에 살짝 흔들림
    const wb = air && !still ? 1 : 0; this.wb = ease(this.wb || 0, wb, 1.5, dt); D.rotation.order = 'YXZ'; D.rotation.set(F.tp + Math.sin(t * .9) * .008 * this.wb, F.yaw, F.tr + Math.sin(t * .7) * .010 * this.wb); D.position.set(0, Y0 + Math.sin(t * 1.1) * .012 * this.wb, 0);
    // 맵을 기체 위치에 맞춤
    const P = W.P, sp = Math.hypot(F.vx, F.vz); P.x = F.x; P.z = F.z; P.yaw = F.yaw; P.wy = F.wy; P.v = sp; P.vx = F.vx; P.vz = F.vz; P.s = 0; W.step(dt, t, false, c.spin * cl(1.15 - F.gh / 9, 0, 1)); const U = W.U; U.uX.value = F.x; U.uD.value = 30 + F.z; U.uG.value = Y0 - F.y; if (this.gr) this.gr.position.y = U.uG.value; U.uYaw.value = F.yaw;
    if (this.fr < 4 || !this.lt || this.fr % 3 === 0) W.light.shadow.needsUpdate = true;
    if (MP[this.mapK].box) { const f = this.fen || (this.S.add(this.fen = makeFence(MP[this.mapK].box)), this.fen); f.visible = true; f.position.set(-F.x, Y0 - F.y, -F.z); f.material.uniforms.p.value.set(F.x, F.y, F.z); } else if (this.fen) this.fen.visible = false;
    this.pd.position.set(F.hx - F.x, F.hy - F.y + Y0 + .012, F.hz - F.z);
    // 등·분무
    for (const m of this.lampM) m.emissiveIntensity = m.userData.k * c.lamp + .05; for (const l of this.spots) l.intensity = 0; for (const b of this.beams) b.uniforms.k.value = 0;
    if (this.glM) for (const m of this.glM) m.envMapIntensity = Math.min(1, W.K.env / 1.15) * .9 * m.userData.k;
    const u = this.smoke; u.t.value = t; if (C.rear) { const vf = F.vx * Math.sin(F.yaw) + F.vz * Math.cos(F.yaw), vr = -F.vx * Math.cos(F.yaw) + F.vz * Math.sin(F.yaw), q = 1.35 / 3; u.vz.value.set(ease(u.vz.value.x, cl(-vr * q, -1.5, 1.5), 5, dt), ease(u.vz.value.y, cl(vf * q, -1.5, 1.7), 5, dt)); u.wy.value = F.wy; u.fa.value = cl(F.gh + .22, .7, 4.2); u.gd.value.set(U.uG.value + (W.rice ? .85 : .40), 0);
      const want = this.sprayOn && air && F.gh > .5; for (const k of ['r', 'f']) { const e = this.em[k], w = k === 'r' && want; if (w !== this.emOn[k]) { this.emOn[k] = w; if (w) { e[0] = e[2]; e[1] = e[3]; e[2] = t; e[3] = 1e6; } else e[3] = t; } for (const p of this.sprays[k]) p.visible = t < e[3] + u.ln.value * 1.15; } for (const q of this.exts) q.visible = false; if (this.fog) { if (F.gh < 5) this.fogStep(this.W2, dt, t); else this.fog.material.uniforms.o.value.set(F.x, U.uG.value, F.z); } if (this.cov) { if (want) { this.cov.add(F.x, F.z, F.yaw, F.gh); if (swath(F.gh, this.R0) < 3) say(`너무 높아요. 벼 위 ${Math.round(this.R0.rh - .8)}m 안팎으로 낮춰야 약이 닿습니다`, 1, 1); } else this.cov.stop(); } W.rice?.wet(P, want && swath(F.gh, this.R0) > 1, dt, swath(F.gh, this.R0) / 2 + .4); }
    // 젠뮤즈: 수평을 지키며 앞을 봄
    if (this.gb0) { const q = this.gb0.userData; if (q.tilt) q.tilt.rotation.x = (this.fpv ? .10 + this.gim.p : .22) - F.tp; }
    if (this.fr % 6 === 0) { const l = this.trail[this.trail.length - 1]; if (!l || Math.hypot(l[0] - F.x, l[1] - F.z) > .8) { this.trail.push([F.x, F.z]); if (this.trail.length > 900) this.trail.splice(0, 200); } }
    if (!F.auto) F.rth = 0; if (air) this.bat = Math.max(15, this.bat - dt / this.bps(sp)); else if (!on) this.bat = 100; if (C.rear) { this.flow = this.sprayOn && air ? cl(sp * Math.max(4, swath(F.gh, this.R0)) * .18 * (this.rate || 1), 1.2, this.R0.fl) : 0; this.tank -= this.flow * dt / 60; if (this.race) this.tank = Math.max(.5, this.tank); if (this.tank <= 0) { this.tank = 0; this.sprayOn = false; say('약제를 다 썼어요. 착륙해서 시동을 끄면 다시 채워집니다', 1, 4); } if (!air && !on && this.tank < this.R0.tank) { this.used += this.R0.tank - this.tank; this.tank = this.R0.tank; } }
    this.camera(dt);
  }
  // ---- 카메라: 수평을 늘 지키고, 턴은 살짝 늦게 부드럽게 따라가 멀미가 나지 않게 함
  camera(dt) {
    const F = this.F, L = this.look, cam = this.cam; if (!L.hold) { L.t += dt; if (L.t > 1.4 && !this.fpv) { const k = Math.min(1, (L.t - 1.4) * 1.2) * 2.4; L.a = ease(wr(L.a), 0, k, dt); L.p = ease(L.p, 0, k, dt); } else if (L.t > 1.4) L.a = ease(wr(L.a), 0, 2.4, dt); }
    let s = this.camS; if (!s) s = this.camS = { y:F.yaw, w:0, p:.2, d:1 };
    if (this.fpv) { this.near(.3); this.zoom(ease(this.gz || 1, this.gim.z, 9, dt)); s.y = F.yaw; const G = this.gim, a = F.yaw - G.y, tl = s.tl = ease(s.tl || 0, F.rth && (F.hs === 2 || F.auto === 'down') && F.y - F.hy > 1.5 ? .92 : 0, 1.3, dt), nose = this.C.rear ? [0, -.02, 1.0] : [0, ...(this.R0.eye || [.10, .52])], cp = cl(.10 + G.p + tl, -1.2, 1.555), sn = Math.sin(F.yaw), cs = Math.cos(F.yaw); cam.position.set(nose[2] * sn, Y0 + nose[1], nose[2] * cs); const q = 10; cam.lookAt(cam.position.x + Math.sin(a) * Math.cos(cp) * q, cam.position.y - Math.sin(cp) * q, cam.position.z + Math.cos(a) * Math.cos(cp) * q); return; }
    { const w0 = 4.2; let e = wr(F.yaw - s.y); s.w += (w0 * w0 * e - 2 * w0 * (s.w - F.wy)) * dt; s.y += s.w * dt; }      // 임계 감쇠 용수철
    const h = F.y - F.hy, port = this.w / this.h < 1, [d0, m0] = this.R0.cam, sp = Math.hypot(F.vx, F.vz); s.p = ease(s.p, .19 + .22 * cl(h / 60, 0, 1), 1.2, dt); s.d = ease(s.d, 1 + .10 * cl(sp / 20, 0, 1), 1.0, dt);
    const d = d0 * s.d / L.z * (port ? 1.45 : 1), a = s.y + Math.PI + L.a; let p = cl(s.p + L.p, -.25, 1.45); const ty = Y0 + m0; let y = ty + Math.sin(p) * d; const X = Math.sin(a) * Math.cos(p) * d, Z = Math.cos(a) * Math.cos(p) * d, cov = this.sol.ceil(F.x, F.z, F.y + 1) < 1e8, g = (cov ? this.sol.floor(F.x + X, F.z + Z, F.y + 2.5) : this.ob(F.x + X, F.z + Z)) - F.y + Y0 + .35; s.g = s.g === undefined ? g : Math.max(g, ease(s.g, g, 3, dt)); y = Math.max(y, s.g);
    this.near(cl(d * .3, .4, 1.2)); cam.position.set(X, y, Z); cam.lookAt(0, ty + d * (port ? -.15 : .05), 0);
  }
  zoom(z) { if (Math.abs((this.gz || 1) - z) < 1e-4 * z && z !== 1) return; this.gz = z; const f = Math.atan(Math.tan(25 * .01745) / z) * 114.59; if (Math.abs(this.cam.fov - f) > 1e-5) { this.cam.fov = f; this.cam.updateProjectionMatrix(); } }
  // 가까운 쪽 한계를 되도록 멀리 두어야 먼 건물과 땅의 앞뒤가 뒤바뀌지 않음
  near(n) { if (Math.abs(this.cam.near - n) > .02) { this.cam.near = n; this.cam.updateProjectionMatrix(); } }
  // 산업용 작은 기체: 모델은 보기 좋게 키워 둔 것이라 프로펠러 축 사이 거리(공식)로 실제 크기에 맞춤
  async fit() { const C = this.R0; if (!C.wb) return; this.cur.fd = 0; this.pose(0); this.D.updateMatrixWorld(true); const P = this.hubs.map(h => h.o.getWorldPosition(new T.Vector3())); let d = 0; for (const a of P) for (const b of P) d = Math.max(d, Math.hypot(a.x - b.x, a.z - b.z)); this.D.scale.setScalar(C.wb / d);
    let tilt, ms = new Set(); this.D.traverse(o => { if (o.isMesh) { if (o.geometry.attributes.uv) ms.add(o.material); } else if (/^틸트축/.test(o.name)) tilt = o; }); if (tilt) this.gb0 = { userData:{ tilt } }; }
  async gear400() { try { const pay = SET.m400.pay; this.C = { ...this.C, pay }; await this.mount(0, 0, true); this.gb0 = this.payG[0]; } catch (e) { console.warn(e); } }
  kill() { this.dead = true; this.box.remove(); try { this.R.dispose(); this.R.forceContextLoss(); } catch {} }
}
// 비행 구역 울타리: 바닥에는 늘 옅은 금색 선, 가까이 가면 그 자리만 얇은 막이 밝아짐
function makeFence([X, Z, B]) { const P = [], U = [], c = [[-X,B],[X,B],[X,Z],[-X,Z]], H = 7; c.forEach((a, i) => { const b = c[(i + 1) % 4], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (const [t, h] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]) { P.push(a[0] + (b[0] - a[0]) * t, h * H, a[1] + (b[1] - a[1]) * t); U.push(t * L, h * H); } }); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent:true, depthWrite:false, side:T.DoubleSide, uniforms:{ p:{ value:new T.Vector3() } }, vertexShader:'varying vec3 q;varying vec2 u;void main(){q=position;u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec3 q;varying vec2 u;uniform vec3 p;void main(){float d=length(q.xz-p.xz),n=smoothstep(17.,4.,d),w=fwidth(u.x),g=1.-smoothstep(.035,.035+w*1.5,abs(fract(u.x*.5)-.5)*2.);float top=1.-smoothstep(6.1,7.,u.y),line=(1.-smoothstep(.10,.32,abs(u.y-.95)))*(.34+.5*n);float a=max(line,n*top*(.10+.26*g+.18*exp(-u.y*.7)));gl_FragColor=vec4(1.,.80,.30,a);}' })); m.frustumCulled = false; m.renderOrder = 4; return m; }
// 이륙 자리 표시: 주황 착륙 패드
function makePad() { const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#e2701c'; x.beginPath(); x.arc(256, 256, 254, 0, 7); x.fill(); x.strokeStyle = '#1b1b1c'; x.lineWidth = 12; x.beginPath(); x.arc(256, 256, 246, 0, 7); x.stroke(); x.strokeStyle = '#f4f1ea'; x.lineWidth = 13; x.beginPath(); x.arc(256, 256, 206, 0, 7); x.stroke(); x.lineWidth = 34; x.beginPath(); x.moveTo(192, 160); x.lineTo(192, 352); x.moveTo(320, 160); x.lineTo(320, 352); x.moveTo(192, 256); x.lineTo(320, 256); x.stroke(); for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${Math.random() < .5 ? '40,25,12' : '255,240,220'},${.05 * Math.random()})`; x.fillRect(Math.random() * 512, Math.random() * 512, 1 + 5 * Math.random(), 1 + 2 * Math.random()); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; const m = new T.Mesh(new T.CylinderGeometry(1, 1, .012, 64), [new T.MeshStandardMaterial({ color:0x1a1a1b, roughness:.9 }), new T.MeshStandardMaterial({ map:t, roughness:.86 }), new T.MeshStandardMaterial({ color:0x111111 })]); m.receiveShadow = true; m.renderOrder = -1; const g = new T.Group(); m.rotation.y = -Math.PI / 2; g.add(m); return g; }
// 논에 뿌린 자리: 0.5m 칸. 살포 폭은 T25P 공식 4~7m 를 높이에 맞춰 씀
function cover(W, R0, skip = []) { const x0 = -20, z0 = -33.5, c = .5, nx = 80, nz = 134, A = new Uint8Array(nx * nz), cv = document.createElement('canvas'); cv.width = nx; cv.height = nz; const g = cv.getContext('2d'); let n = 0, total = 0, l = null;
  const reset = () => { A.fill(0); n = 0; total = 0; l = null; g.clearRect(0, 0, nx, nz); g.fillStyle = '#5b4a30'; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + (i + .5) * c, z = z0 + (j + .5) * c; if (skip.some(q => Math.hypot(x - q.x, z - q.z) < q.r)) { A[j * nx + i] = 2; g.fillRect(i, j, 1, 1); } else total++; } g.fillStyle = '#4fd63c'; }; reset();
  const put = (x, z, yaw, w) => { for (let j = Math.max(0, Math.floor((z - w - 1 - z0) / c)); j <= Math.min(nz - 1, (z + w + 1 - z0) / c); j++) for (let i = Math.max(0, Math.floor((x - w - 1 - x0) / c)); i <= Math.min(nx - 1, (x + w + 1 - x0) / c); i++) { if (A[j * nx + i]) continue; const dx = x0 + (i + .5) * c - x, dz = z0 + (j + .5) * c - z, f = dx * Math.sin(yaw) + dz * Math.cos(yaw), s = dx * Math.cos(yaw) - dz * Math.sin(yaw); if (Math.abs(f) < .8 && Math.abs(s) < w) { A[j * nx + i] = 1; n++; g.fillRect(i, j, 1, 1); } } };
  return { x0, z0, w:40, h:67, cv, reset, get total() { return total; }, get done() { return n; }, get pct() { return n / total * 100; }, get ha() { return n * c * c / 1e4; }, stop() { l = null; },
    add(x, z, yaw, h) { const w = swath(h, R0) / 2; if (w < .3) { l = null; return; } const m = l ? Math.min(40, Math.max(1, Math.ceil(Math.hypot(x - l[0], z - l[1]) / .6))) : 1; for (let k = 1; k <= m; k++) put(l ? l[0] + (x - l[0]) * k / m : x, l ? l[1] + (z - l[1]) * k / m : z, yaw, w); l = [x, z]; },
    nearest(x, z) { let b = null, d = 1e9; for (let i = 0; i < A.length; i++) if (!A[i]) { const X = x0 + (i % nx + .5) * c, Z = z0 + (Math.floor(i / nx) + .5) * c, q = (X - x) ** 2 + (Z - z) ** 2; if (q < d) { d = q; b = [X, Z]; } } return b; },
    spots() { const o = []; for (let i = 0; i < A.length && o.length < 40; i++) if (!A[i]) { const X = x0 + (i % nx + .5) * c, Z = z0 + (Math.floor(i / nx) + .5) * c; if (!o.some(q => Math.hypot(q[0] - X, q[1] - Z) < 4)) o.push([X, Z]); } return o; } }; }
// 살포 폭: 공식 4~7m(작물 위 3m). 너무 높으면 약이 바람에 날려 닿지 않는 것으로 봄
const swath = (h, { sw, rh }) => cl(sw[0] - 1 + (sw[1] + 1 - sw[0]) * h / rh, ...sw) * cl((rh * 2.4 - h) / 3, 0, 1);

// ---------- 조종기 그림: 모든 기체가 RC Plus 2 한 그림(사장님 결정 2026-12-30, 안테나 없이). 스틱 머리가 입력대로 움직임. LCD = 화면 자리
const RC = { L:[52.25,254.64], R:[354,254.64], btn:{ L1:[70,288.3], L2:[70,302.1], L3:[70,315.9], R1:[336.3,288.3], R2:[336.3,302.1], R3:[336.3,315.9], home:[70.05,343.1], back:[44.4,302.4] }, lit:{} };
const B2 = { land:'L1', home:'home', view:'L3', sport:'R3', spray:'R2' };
const BX = [18, 157, 371, 221], LCD = [99.5, 185.3, 207.3, 131];
function drawRC(v) { const c = $('#rcC'), w = c.clientWidth, h = c.clientHeight; if (!w) return; const d = Math.min(3, devicePixelRatio || 1); if (c.width !== Math.round(w * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); } const g = c.getContext('2d'), k = w * d / BX[2], A = rcArt(k); if (!A) return; g.setTransform(k, 0, 0, k, -BX[0] * k, -BX[1] * k); g.clearRect(0, 0, 420, 420); g.imageSmoothingQuality = 'high'; g.drawImage(A.body, 0, 0, 407, 407);
  // 화면
  g.save(); g.beginPath(); g.rect(...LCD); g.clip(); if (!app?.on) { const z = document.body.classList.contains('big') ? 2.4 : 1; g.translate(LCD[0], LCD[1]); g.scale(1 / z, 1 / z); screen_(g, 0, 0, LCD[2] * z, LCD[3] * z); }; g.restore();
  [[RC.L, v.yaw, v.thr], [RC.R, v.roll, v.pitch]].forEach(([[x, y], a, b], i) => { const m = Math.hypot(a, b), q = m > 1 ? 1 / m : 1; a *= q; b *= q;
    const s = g.createRadialGradient(x, y, 3, x, y, 21); s.addColorStop(0, '#020202'); s.addColorStop(1, 'rgba(8,8,9,0)'); g.fillStyle = s; g.beginPath(); g.arc(x, y, 21, 0, 7); g.fill();
    if (m > .04) { g.strokeStyle = '#f0cc4e'; g.lineWidth = 3; g.lineCap = 'round'; const e = Math.atan2(-b, a); g.beginPath(); g.arc(x, y, 27, e - .55, e + .55); g.stroke(); }
    const X = x + a * 9.5, Y = y - b * 9.5; g.shadowColor = 'rgba(0,0,0,.9)'; g.shadowBlur = 5 * k; g.shadowOffsetX = a * 2 * k; g.shadowOffsetY = 2 * k; g.drawImage(A.stick, X - 16, Y - 16, 32, 32); g.shadowColor = 'transparent'; g.shadowBlur = g.shadowOffsetX = g.shadowOffsetY = 0; });
  for (const n in RC.lit) { const q = RC.btn[n], a = RC.lit[n]; if (!q || a <= 0) continue; g.globalAlpha = Math.min(1, a * 2.2); g.strokeStyle = '#f0cc4e'; g.fillStyle = 'rgba(240,204,78,.45)'; g.lineWidth = 1.6; g.beginPath(); if (n === 'home') g.arc(q[0], q[1], 11, 0, 7); else g.roundRect(q[0] - 8.5, q[1] - 5.6, 17, 11.2, 3); g.fill(); g.stroke(); g.globalAlpha = 1; RC.lit[n] = a - .02; } }
// 조종기 화면: 위에서 본 지도(북쪽 고정)와 높이·속도
function screen_(g, x, y, w, h, o = {}) { const F = V?.F; g.fillStyle = '#0d1210'; g.fillRect(x, y, w, h); if (!F) return; const cx = x + w * .5, cy = y + h * .53, sp = Math.hypot(F.vx, F.vz), span = Math.max(26, Math.hypot(F.x - F.hx, F.z - F.hz) * 1.25 + 8); V.mz = ease(V.mz || 30, span, 2, .016); const k = h * .5 / V.mz, sx = q => cx - (q - F.x) * k, sy = q => cy - (q - F.z) * k; g.save();
  const cv = V.cov, st = V.W?.K; if (cv) { g.fillStyle = V.race ? '#ff6a2b' : '#26401d'; g.fillRect(sx(cv.x0 + cv.w), sy(cv.z0 + cv.h), cv.w * k, cv.h * k); g.save(); g.translate(sx(cv.x0), sy(cv.z0)); g.scale(-k * .5, -k * .5); g.globalAlpha = .72; g.imageSmoothingEnabled = false; g.drawImage(cv.cv, 0, 0); g.restore(); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 1; g.strokeRect(sx(cv.x0 + cv.w), sy(cv.z0 + cv.h), cv.w * k, cv.h * k); }
  else if (st?.solar) { g.fillStyle = 'rgba(66,104,184,.75)'; for (const a of [-11.25, -3.75, 3.75, 11.25]) for (const b of [-12.2, 12.2]) g.fillRect(sx(a + 1.85), sy(b + 11.7), 3.7 * k, 23.4 * k); }
  else { if (!V.th) V.th = thumb(V); if (V.th) { g.globalAlpha = .8; const s = V.th.s; g.save(); g.translate(sx(V.th.x), sy(V.th.z)); g.scale(-k * s, -k * s); g.drawImage(V.th.c, 0, 0); g.restore(); g.globalAlpha = 1; } }
  if (V.obl) { g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = .7; g.beginPath(); for (const q of V.obl.wires) if (q.a[1] < 15) { g.moveTo(sx(q.a[0]), sy(q.a[2])); g.lineTo(sx(q.b[0]), sy(q.b[2])); } g.stroke(); g.fillStyle = '#ff4438'; for (const q of V.obl.posts) if (q.type === '전봇대' || q.type === '보안등') { g.beginPath(); g.arc(sx(q.a[0]), sy(q.a[2]), 1.8, 0, 7); g.fill(); } }
  if (MP[V.mapK]?.box) { const [a, b, e] = MP[V.mapK].box; g.strokeStyle = 'rgba(240,204,78,.6)'; g.lineWidth = 1; g.setLineDash([4, 3]); g.strokeRect(sx(a), sy(b), a * 2 * k, (b - e) * k); g.setLineDash([]); }
  g.strokeStyle = '#f0cc4e'; g.lineWidth = 1.3; g.lineJoin = 'round'; g.beginPath(); V.trail.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](sx(p[0]), sy(p[1]))); g.lineTo(cx, cy); g.stroke();
  if (F.rth) { g.strokeStyle = '#35f074'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(cx, cy); g.lineTo(sx(F.hx), sy(F.hz)); g.stroke(); }
  g.fillStyle = '#e2701c'; g.beginPath(); g.arc(sx(F.hx), sy(F.hz), 5.5, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '700 7.5px "Wanted Sans Variable","Wanted Sans",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('H', sx(F.hx), sy(F.hz) + .4);
  g.translate(cx, cy); g.rotate(-F.yaw); g.fillStyle = o.c || '#ff3427'; g.strokeStyle = '#fff'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, -8); g.lineTo(5.6, 6); g.lineTo(0, 2.8); g.lineTo(-5.6, 6); g.closePath(); g.fill(); g.stroke(); g.restore(); if (o.bare) return;
  g.fillStyle = 'rgba(0,0,0,.62)'; g.fillRect(x, y, w, 17); g.fillStyle = '#fff'; g.font = '600 10px "Wanted Sans Variable","Wanted Sans",sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(V.R0.full.replace('DJI ', ''), x + 7, y + 9); g.textAlign = 'right'; g.fillText(cv ? `방제 ${cv.done >= cv.total ? 100 : Math.min(99, Math.floor(cv.pct))}%` : `H ${(F.y - F.hy).toFixed(1)}m  ${sp.toFixed(1)}m/s`, x + w - 7, y + 9); }
function thumb(v) { const n = 180, s = 224 / n, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), d = g.createImageData(n, n), x0 = v.mapK === 'plant' ? -120 : -112, z0 = v.mapK === 'plant' ? -98 : -112; let lo = 1e9, hi = -1e9; const H = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const h = v.ob(x0 + (i + .5) * s, z0 + (j + .5) * s); H.push(h); lo = Math.min(lo, h); hi = Math.max(hi, Math.min(h, 24)); } for (let i = 0; i < n * n; i++) { const e = cl((H[i] - lo) / (hi - lo), 0, 1), sh = cl(((H[i] - (H[i + 1] ?? H[i])) + (H[i] - (H[i + n] ?? H[i]))) * .16, -.35, .35), b = .20 + .5 * Math.sqrt(e) + sh; d.data[i * 4] = 255 * b * .82; d.data[i * 4 + 1] = 255 * b * .95; d.data[i * 4 + 2] = 255 * b * .80; d.data[i * 4 + 3] = 255; } g.putImageData(d, 0, 0); return { c, s, x:x0, z:z0 }; }

// ---------- 화면
const touch = matchMedia('(pointer:coarse)').matches, WAY = { key:touch ? '화면 스틱' : '키보드', pad:'게임패드', dji:'DJI 조종기' };
if (touch) { const b = $('#ask [data-w=key]'); b.querySelector('b').textContent = '화면 스틱'; b.querySelector('span').innerHTML = '왼쪽은 상승·하강과 턴<br>오른쪽은 전진·후진·좌우 이동'; b.querySelector('svg').innerHTML = '<rect x="4" y="10" width="88" height="46" rx="9"/><circle cx="25" cy="33" r="12"/><circle cx="71" cy="33" r="12"/><circle cx="25" cy="28" r="4"/><circle cx="75" cy="33" r="4"/>'; }
document.body.classList.toggle('touch', touch);
let race = null, guide = null, app = null; const press = a => { if (race?.block(a)) return; V?.do(a); if (B2[a]) RC.lit[B2[a]] = 1; };
const startHint = (s = 3) => say(touch && inp.mode === 'key' ? '두 스틱을 안쪽 아래로 모으면 시동이 걸려요. 이륙 버튼을 눌러도 됩니다' : inp.mode === 'key' ? 'S, D, ←, ↓ 를 함께 누르면 시동이 걸립니다' : '두 스틱을 안쪽 아래로 모으면 시동이 걸립니다', 0, s);
inp = new Input({ act:press, change:() => { way(); panel(); } }); guide = makeGuide(() => rcArt(3)?.body); race = makeRace({ view:() => V, say, name:() => { try { return localStorage.getItem('sim:nick') || ''; } catch { return ''; } } });
inp.off = () => guide?.on || ['ldg','ask','rend'].some(q => document.body.classList.contains(q));
function hud(force) { const F = V?.F; if (!F) return; const s = F.auto === 'home' ? '귀환 중' : F.auto === 'down' ? '착륙 중' : F.auto === 'up' ? '이륙 중' : F.land ? (F.on ? '시동 켜짐' : '착륙 상태') : V.sprayOn ? '분무 중' : '비행 중', e = $('#st'); if (e.lastChild.textContent !== s) e.lastChild.textContent = s; e.className = F.auto ? 'auto' : F.land ? '' : 'air'; document.body.classList.toggle('fpv', !!V.fpv);
  $('#d0').textContent = Math.max(0, F.y - F.hy).toFixed(1); $('#d1').textContent = Math.hypot(F.vx, F.vz).toFixed(1); $('#d2').textContent = (Math.abs(F.vy) < .05 ? 0 : F.vy).toFixed(1); $('#d3').textContent = Math.round(Math.hypot(F.x - F.hx, F.z - F.hz));
  for (const b of $('#act').children) { const a = b.dataset.a, on = a === 'sport' ? V.sp : a === 'view' ? V.fpv : a === 'spray' ? V.sprayOn : a === 'home' ? F.auto === 'home' : F.auto === 'down' || F.auto === 'up'; b.setAttribute('aria-pressed', !!on); if (a === 'land') { const x = F.land || F.auto === 'up' ? '이륙' : '착륙'; if (b.firstChild.textContent !== x) b.firstChild.textContent = x; } }
  if (inp.mode === 'key') for (const i of document.querySelectorAll('.kc i')) i.classList.toggle('on', inp.down.has(i.dataset.k)); }
function bars() { const C = CR[cid]; last_[C.use] = cid; $('#side').innerHTML = SIDE.map(u => `<button data-u="${u}" aria-pressed="${u === C.use}">${u}</button>`).join(''); $('#craft').innerHTML = Object.entries(CR).filter(([, q]) => q.use === C.use).map(([k, q]) => `<button data-c="${k}" aria-pressed="${k === cid}">${q.name}</button>`).join(''); $('#maps').innerHTML = C.maps.map(([k, n]) => `<button data-m="${k}" aria-pressed="${k === mid}">${n}</button>`).join(''); $('#maps').style.display = C.maps.length > 1 ? '' : 'none';
  $('#god').style.display = C.spray && GOD ? '' : 'none'; document.body.classList.toggle('agri', !!C.spray); $('#tele dt').textContent = C.spray ? '이륙점 기준 높이' : '높이';
  $('#act').innerHTML = [['land','이륙','T'],['home','귀환','H'],...(C.spray ? [['spray','분무','Space']] : []),['view','시점','C'],...(C.one ? [] : [['sport','스포츠','X']])].map(([a, n, k]) => `<button data-a="${a}"><span>${n}</span><kbd>${k}</kbd></button>`).join(''); way(); }
function way() { const m = inp?.mode || 'key', B = { pad:{ land:'A', home:'B', spray:'X', view:'Y', sport:'RB' }, dji:{ land:'L1', home:'L2', spray:'R2', view:'L3', sport:'R3' }, key:{ land:'T', home:'H', spray:'Space', view:'C', sport:'X' } }[m]; $('#way').innerHTML = Object.entries(WAY).map(([k, n]) => `<button data-w="${k}" aria-pressed="${k === m}">${n}</button>`).join(''); for (const b of $('#act').children) b.lastChild.textContent = B[b.dataset.a];
  const ok = m === 'key' ? (touch ? '화면 스틱으로 조종 중' : '키보드로 조종 중') : m === 'pad' ? (inp.pad?.source === 'gamepad' ? '게임패드 연결됨' : '게임패드 연결 기다리는 중') : inp.rc || inp.pad && inp.pad.source !== 'gamepad' || inp.pad && /2ca3/i.test(inp.pad.key) ? 'DJI 조종기 연결됨' : 'DJI 조종기 연결 전'; $('#rcT').innerHTML = `<b>${CR[cid].rc || 'DJI RC Plus 2'}</b><span>${ok}</span>`;
  $('#leg').innerHTML = m === 'key' ? '<div class="g"><div class="kc"><i data-k="KeyW">W</i><i data-k="KeyA">A</i><i data-k="KeyS">S</i><i data-k="KeyD">D</i></div><span>상승·하강 / 좌우 턴</span></div><div class="g"><div class="kc"><i data-k="ArrowUp">↑</i><i data-k="ArrowLeft">←</i><i data-k="ArrowDown">↓</i><i data-k="ArrowRight">→</i></div><span>전후·좌우 이동</span></div><p>시동: <b>S</b> + <b>D</b> + <b>←</b> + <b>↓</b> 함께 누르기</p>' : '<div class="g"><span>왼쪽 스틱<br>상승·하강 / 좌우 턴</span></div><div class="g"><span>오른쪽 스틱<br>전후·좌우 이동</span></div><p>시동: 두 스틱을 안쪽 아래로 모으기</p>'; }
let open_ = '';
// 카메라 조작 안내: DJI 조종기는 설명서대로(RC Plus 18쪽: 왼쪽 다이얼 = 앵글 위아래, 오른쪽 다이얼 = 좌우. H30 5·7쪽: 스크롤 휠과 R1·R2 = 줌. T25P 19쪽: 오른쪽 다이얼 = FPV 앵글, 왼쪽 = 분사량)
function camHint(C) { const m = inp.mode, a = C.gp ? '위아래와 좌우' : '위아래', z = C.gz > 1; return m === 'dji' ? C.spray ? '오른쪽 다이얼 앵글 위아래, 왼쪽 다이얼 분사량' : `왼쪽 다이얼 앵글 위아래${C.gp ? ', 오른쪽 다이얼 좌우' : ''}${z ? ', R1·R2 줌' : ''}` : m === 'pad' ? `십자 버튼 앵글 ${a}${z ? ', LT·RT 줌' : ''}` : touch ? `화면을 밀면 앵글 ${a}${z ? ', 두 손가락으로 줌' : ''}` : `앵글 I·K${C.gp ? '·J·L' : ''}${z ? ', 줌 U·O 또는 마우스 휠' : ''}`; }
const STEP = { rest:'스틱에서 손을 떼고 기다려 주세요', 'throttle-up':'왼쪽 스틱을 끝까지 위로', 'throttle-down':'왼쪽 스틱을 끝까지 아래로', 'yaw-right':'왼쪽 스틱을 끝까지 오른쪽으로', 'pitch-forward':'오른쪽 스틱을 끝까지 위로', 'roll-right':'오른쪽 스틱을 끝까지 오른쪽으로' };
// 윈도우에서 조종기가 안 열릴 때: 이미 쓰는 프로그램 → 다시 꽂기 → 문의 (크롬은 WinUSB 드라이버라야 USB 를 열 수 있음. 드라이버를 바꾸는 일은 방문자에게 시키지 않음: developer.chrome.com/docs/capabilities/build-for-webusb)
const LOCK = `<ol class="fx"><li><b>쓰고 있는 프로그램 끄기</b>DJI Assistant 2, 휴대폰 연결 프로그램, 이 페이지를 띄운 다른 창을 닫아 주세요. 그다음 Ctrl+Shift+Esc 로 작업 관리자를 열고, "세부 정보"에 adb.exe 가 있으면 눌러서 "작업 끝내기"를 해 주세요.</li><li><b>케이블 다시 꽂기</b>조종기에서 케이블을 뺐다가 다시 꽂고 연결을 눌러 주세요.</li><li><b>그래도 같으면</b>윈도우 드라이버 때문일 수 있어요. 아래 확인용 글을 복사해서 웰컴드론으로 보내 주시면 방법을 찾아 드리겠습니다.</li></ol>`;
function panel() { const e = $('#pan'), i = inp; e.classList.toggle('on', !!open_); if (!open_) return; const esc = t => t.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), er = i.err ? `<p class="er" role="alert">${i.err}</p>${/^(locked|BusyError|DriverError)$/.test(i.tip) ? LOCK : ''}${i.diag ? `<p class="dg">확인용: ${esc(i.diag)}</p>` : ''}` : '', X = '<button class="x" data-x aria-label="닫기">×</button>', frame = window.self !== window.top;
  if (open_ === 'pad') { const g = i.pad?.source === 'gamepad' ? i.pad : null; e.innerHTML = X + '<h3>게임패드</h3>' + (i.wz ? `<p>${i.ws.release ? '스틱을 가운데로 돌려 주세요' : STEP[i.ws.step] || ''} (${i.ws.number}/${i.ws.count})</p>` : g ? `<p class="ok" id="pn"></p>${i.rd ? '<p>이제 스틱을 움직이면 바로 조종됩니다. 방향이 다르면 스틱을 다시 맞춰 주세요.</p>' : '<p>처음 보는 조종기예요. 스틱을 한 번 맞추면 다음부터 기억합니다.</p>'}<button class="go" data-learn>스틱 맞추기</button>` : '<ol><li>게임패드를 USB나 블루투스로 PC에 연결해 주세요.</li><li>이 화면을 보면서 아무 버튼이나 눌러 주세요.</li></ol>') + (i.nopad || !i.allowed('gamepad') ? '<p class="er">이 화면에서는 게임패드 연결이 막혀 있어요.</p>' : '') + er; if (g && !i.wz) $('#pn').textContent = '연결됨: ' + g.name; return; }
  const b = i.busy, dis = b ? 'disabled' : '', noU = !navigator.usb && !window.__usb || !i.allowed('usb');
  e.innerHTML = X + '<h3>DJI 조종기</h3>' + (i.rc || i.pad && i.pad.source !== 'gamepad' ? '<p class="ok" id="pn"></p><p>스틱을 움직이면 바로 조종됩니다. 끝나면 케이블을 빼면 됩니다.</p>' : '') + (b === 'auth' ? '<p class="ok">조종기 화면에 뜬 "USB 디버깅 허용"을 눌러 주세요.</p>' : b === 'read' ? '<p>스틱을 찾는 중입니다.</p>' : '') + (noU ? `<p class="er">${frame ? '이 미리보기 창에서는 USB 연결이 막혀 있어요.' : '이 브라우저는 USB 연결을 지원하지 않아요. PC의 크롬이나 엣지로 열어 주세요.'}</p>` : '') + er +
    '<p>기체 전원은 꺼 두고, 조종기만 켜서 USB 데이터 케이블로 PC에 연결해 주세요.</p><button class="ugb" data-ug="0">그림으로 보기: USB 디버깅 켜는 법</button>' + [['adb','RC Plus 2 · RC Plus · RC Pro','T25P·M400·M4 조종기. USB 디버깅이 켜져 있어야 해요'],['usb','DJI RC 2 · DJI RC','화면이 달린 조종기'],['serial','RC-N1 · N2 · N3','휴대폰을 끼우는 조종기. DJI Assistant 2 드라이버 필요'],['hid','FPV 조종기 3','조이스틱으로 연결']].map(([k, n, s]) => `<div class="row"><b>${n}</b><span>${s}</span><button data-p="${k}" ${dis}>${b === k ? '여는 중' : '연결'}</button></div>`).join('') + '<small>연결은 스틱 값을 읽기만 합니다. RC-N 시리즈는 연결하는 동안 시뮬레이터 모드가 되니, 다 쓴 뒤 전원을 껐다 켜 주세요.</small>'; if ($('#pn')) $('#pn').textContent = '연결됨: ' + i.name; }
function choose(w) { inp.set(w); document.body.classList.remove('ask'); open_ = w === 'key' ? '' : w === 'pad' && inp.pad?.source === 'gamepad' && inp.rd ? '' : w; way(); panel(); if (!open_ && V?.F?.land && !V.F.on) startHint(5); document.activeElement?.blur(); }
const big = on => { const c = document.body.classList; if (on === c.contains('big')) return; c.toggle('big', on); $('#rcBox').setAttribute('aria-expanded', on); };
for (const b of document.querySelectorAll('#camB button')) { const f = v => { (inp.hold ||= {})[b.dataset.c2] = v; b.classList.toggle('on', v); }; b.onpointerdown = e => { e.preventDefault(); b.setPointerCapture(e.pointerId); f(true); }; b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => f(false); b.onkeydown = e => { if (e.key === 'Enter') f(true); }; b.onkeyup = b.onblur = () => f(false); }
document.addEventListener('click', e => { if (e.target.closest('#rcBox')) return big(!document.body.classList.contains('big')); if (e.target.id === 'rcX') return big(false); const b = e.target.closest('button'); if (!b) return; const d = b.dataset; if (d.w) choose(d.w); else if (d.a) press(d.a); else if (b.id === 'gdB') race.start(); else if (b.id === 'gdL') race.list(); else if (b.id === 'bk') { if (V?.fpv) press('view'); } else if (d.x !== undefined) { open_ = ''; panel(); } else if (d.ug !== undefined) { guide.open(+d.ug); return; } else if (d.p) inp.pair(d.p); else if (d.learn !== undefined) inp.learn(); else if (d.m && d.m !== mid) go(cid, d.m); else if (d.c && d.c !== cid) go(d.c, mid); else if (d.u) { if (d.u !== CR[cid].use) go(last_[d.u] || Object.keys(CR).find(k => CR[k].use === d.u)); } else return; if (!d.x && !d.p) b.blur(); });
addEventListener('keydown', e => { if (e.key === 'Escape') big(false); if (e.key === 'Escape' && open_) { open_ = ''; panel(); } if (e.target.tagName !== 'INPUT' && e.code === 'KeyF' && !e.ctrlKey && !e.metaKey) { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); } });
// 화면 스틱 (휴대폰·태블릿)
{ const tv = inp.touch = { yaw:0, thr:0, roll:0, pitch:0 }; for (const [id, a, b] of [['tL','yaw','thr'],['tR','roll','pitch']]) { const e = $('#' + id), k = e.lastChild; let on = null; const mv = q => { const r = e.getBoundingClientRect(), R = r.width / 2; let x = (q.clientX - r.left - R) / (R * .72), y = -(q.clientY - r.top - R) / (R * .72); const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } tv[a] = x; tv[b] = y; k.style.transform = `translate(${x * R * .6}px,${-y * R * .6}px)`; };
    e.addEventListener('pointerdown', q => { on = q.pointerId; e.setPointerCapture(on); mv(q); q.preventDefault(); }); e.addEventListener('pointermove', q => { if (q.pointerId === on) mv(q); }); const up = q => { if (q.pointerId === on) { on = null; tv[a] = tv[b] = 0; k.style.transform = ''; } }; e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up); } }

// 화면 품질: 농업용·산업용 페이지와 같은 설정을 씀
if (PH) $('#q').remove(); else { const h = (on, k, n) => `<button type="button" data-q="${k}" aria-pressed="${on}">${n}</button>`; $('#q').innerHTML = h(LITE, 'lite', '가벼운 화면') + h(!LITE, 'hi', '고화질'); $('#q').addEventListener('click', e => { const q = e.target.dataset.q; if (!q || (q === 'lite') === LITE) return; QS.u = q; saveQ(); try { history.replaceState(null, '', '#' + cid); } catch {} location.reload(); }); }
let turn = 0;
// 농업용·산업용 페이지의 모델 설정을 가져옴. 작은 산업용 기체는 휴대폰용 모델(_m)이 따로 없거나 같은 내용이라 한 파일만 씀
function setOf(c) { const q = SET[c], C = CR[c], f = q.glb; return { ...q, ...(C.wb ? { glb:{ replace:() => f, toString:() => f }, spinR:C.R } : {}), pay:undefined }; }
async function go(c, m) { const my = ++turn; if (race.s) race.stop(); m = CR[c].maps.some(q => q[0] === m) ? m : CR[c].maps[0][0]; const swap = !V || c !== V.L.id; cid = c; mid = m; bars(); document.body.classList.add('ldg'); $('#vb').style.width = '4%'; $('#vt').textContent = swap ? `${CR[c].name} 기체를 준비하는 중` : `${CR[c].maps.find(q => q[0] === m)[1]} 맵을 불러오는 중`;
  try { await new Promise(r => setTimeout(r, 480)); if (my !== turn) return; if (swap) { V?.kill(); V = null; const S = setOf(c); const v = V = new Sim({ id:c, name:CR[c].full, el:$('#stage'), fig:null, items:[] }, S); while (!v.ready) { if (v.dead) return; const w = parseFloat(v.bar.firstChild?.style.width) || 0; $('#vb').style.width = 4 + w * .5 + '%'; await new Promise(r => setTimeout(r, 60)); } if (c === 'm400') await v.gear400(); else await v.fit(); }
    if (my !== turn) return; const v = V; $('#vt').textContent = `${CR[c].maps.find(q => q[0] === m)[1]} 맵을 불러오는 중`; $('#vb').style.width = '58%'; v.th = null; await v.open(m); if (my !== turn) return; $('#vb').style.width = '100%'; v.frame(); await new Promise(r => setTimeout(r, 160)); document.body.classList.remove('ldg'); if (!document.body.classList.contains('ask') && !open_) startHint(5); hud(true);
  } catch (e) { console.error(e); if (my === turn) { $('#vt').textContent = '화면을 열지 못했어요. 새로고침해 주세요.'; } } }
addEventListener('resize', () => V?.layout());
let last = 0, dtS = .0167;
function loop(ms) { requestAnimationFrame(loop); const raw = ms / 1000 - last; last = ms / 1000; dtS += (Math.min(.25, raw) - dtS) * (raw > .1 ? 1 : .18); if (document.hidden) return; const dt = dtS, v = inp.poll(dt, ms); if (sayT > 0 && (sayT -= dt) <= 0) $('#say').classList.remove('on'); if (!V || V.busyS || !V.F || document.body.classList.contains('ldg')) return; const q = document.body.classList.contains('ask') ? undefined : race.tick(v); { const c = inp.cam(dt, V.R0.spray); if (c.q) { V.rate = cl((V.rate || 1) + c.q * .5, .3, 1.5); say(`분사량 ${Math.round(V.rate * 100)}%`, 0, 1.2); } if (V.fpv && (c.p || c.y || c.z)) V.gimbal(c.p * .9 / Math.sqrt(V.gim.z), c.y * 1.1 / Math.sqrt(V.gim.z), c.z * 1.5); } V.step(dt, q); V.frame(); V.pace(raw); osd(ms / 1000); if (V.R0.spray && V.fr % 2 === 0) gauge($('#gau'), V); if (V.fr % 2) drawRC(q || { yaw:0, thr:0, roll:0, pitch:0 }); if (V.fr % 4 === 0) hud(); if (inp.wz && V.fr % 10 === 0) panel(); }
// 조종기 화면(기체 카메라 시점)과 귀환 선
let arOn = false, osN = 0; const cA = $('#ar'), cO = $('#osd');
function osd(t) { const need = V.fpv || V.F.rth || race.near, busy = document.body.classList.contains('ask'); if (need && !busy) { drawAR(cA, V, t, race.near); arOn = true; } else if (arOn) { wipe(cA); wipe(cO); arOn = false; } if (V.fpv && !busy && (V.fr % 3 === 0 || osN < 2)) { const e = $('#say'); drawOSD(cO, V, { n:osN++, touch, map:screen_, rc:touch ? 0 : 238 + cl(innerWidth * .026, 16, 38), warn:e.classList.contains('on') && e.classList.contains('warn') ? e.textContent : '' }); } else if (!V.fpv && osN) { wipe(cO); osN = 0; } }
let gl = false; try { gl = !!document.createElement('canvas').getContext('webgl2'); } catch {}
bars(); if (gl) { requestAnimationFrame(loop); const h = location.hash.slice(1); go(CR[h] ? h : cid); } else $('#vt').textContent = '이 기기에서는 3D 화면을 열 수 없어요.';
window.__sim = { get V() { return V; }, inp, go, choose, press, race, get guide() { return guide; } };
