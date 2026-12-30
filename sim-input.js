/* 웰컴드론 시뮬레이션 센터 — 조종 입력
   키보드 · 게임패드 · DJI 조종기 · 화면 스틱을 모두 같은 값으로 바꿈: yaw(+오른쪽) thr(+위) roll(+오른쪽) pitch(+앞), -1~1 (모드 2)
   게임패드와 RC 2·RC-N·FPV 는 lib/anystick.js(MIT), RC Plus 계열은 lib/adbrc.js(USB 디버깅, 읽기만 함) */
const VER = new URL(import.meta.url).search;
const curve = v => { const a = Math.abs(v), d = .05; return a < d ? 0 : Math.sign(v) * Math.pow((Math.min(1, a) - d) / (1 - d), 1.5); };      // 가운데는 섬세하게
const KEYS = { KeyW:['thr',1], KeyS:['thr',-1], KeyA:['yaw',-1], KeyD:['yaw',1], ArrowUp:['pitch',1], ArrowDown:['pitch',-1], ArrowLeft:['roll',-1], ArrowRight:['roll',1] };
const ACT = { KeyT:'land', KeyH:'home', KeyC:'view', KeyX:'sport', Space:'spray' };
// 카메라: I·K 앵글 위아래, J·L 좌우, U·O 줌 (+·- 도 됨). p = 아래로, y = 오른쪽, z = 당기기
const CAM = { KeyI:['p',-1], KeyK:['p',1], KeyJ:['y',-1], KeyL:['y',1], KeyO:['z',1], KeyU:['z',-1], Equal:['z',1], Minus:['z',-1], NumpadAdd:['z',1], NumpadSubtract:['z',-1] };
const PAD = { 0:'land', 1:'home', 3:'view', 5:'sport', 2:'spray' };
const AX = ['yaw','thr','roll','pitch'];

// 조종기마다 다른 신호를 배워 둔 것 { 기능: { id, v } | 휠 { up, dn } | { id, s } }. 휠은 돌린 만큼, 나머지는 눌린 순간 한 번
const RBK = 'simr:';
export class Input {
  constructor({ act, change }) {
    this.act = act; this.change = change; this.mode = 'key'; this.down = new Set(); this.k = {yaw:0,thr:0,roll:0,pitch:0}; this.touch = null; this.v = {yaw:0,thr:0,roll:0,pitch:0};
    this.pad = null; this.rd = null; this.rc = null; this.ang = null; this.bm = {}; this.bs = {}; this.lk = 0; this.rb = {}; this.zw = 0; this.sg = []; this.pb = []; this.kb = {}; this.wz = null; this.err = ''; this.busy = ''; this.tip = this.diag = '';
    addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return; if (this.off?.()) return;
      if (KEYS[e.code]) { e.preventDefault(); this.down.add(e.code); if (this.mode !== 'key') this.set('key'); }
      else if (CAM[e.code]) { e.preventDefault(); this.down.add(e.code); }
      else if (ACT[e.code] && !(e.code === 'Space' && e.target.closest?.('button,a'))) { e.preventDefault(); if (!e.repeat) this.act(ACT[e.code]); } });
    addEventListener('keyup', e => this.down.delete(e.code));
    const rel = () => this.down.clear(); addEventListener('blur', rel); document.addEventListener('visibilitychange', rel);
    this.ready = import('./lib/anystick.js' + VER).then(m => { this.m = m; this.C = new m.Controllers(() => this.found(), e => this.fail(e), { minimumAxes: 4 }); this.C.start(); }).catch(e => { console.warn(e); this.C = null; });
  }
  set(mode) { if (this.mode === mode) return; this.mode = mode; this.wz = null; this.down.clear(); this.change(); }
  allowed(f) { const p = document.permissionsPolicy || document.featurePolicy; try { return p?.allowsFeature ? p.allowsFeature(f) : true; } catch { return true; } }
  // 새 기기가 잡힘: 정해진 배치가 있으면 바로, 없으면 전에 맞춰 둔 값, 그것도 없으면 스틱 맞추기
  found() { const a = this.C?.active; this.pad = a || null; this.rd = null; this.pb = []; this.bl = ''; this.bm = {}; this.bs = {}; this.ang = null; if (a) try { this.bm = JSON.parse(localStorage.getItem('simb:' + a.key)) || {}; } catch {} if (a) { let p = null; try { p = JSON.parse(localStorage.getItem('sim:' + a.key)); } catch {} p = p || a.preset; this.st = p?.sticks; if (p) this.rd = new this.m.Reader(p); this.err = ''; const to = this.kind(); if (this.mode !== to) { this.set(to); return; } } this.change(); }
  fail(e) { this.busy = ''; const n = typeof e?.code === 'string' ? e.code : e?.name; const c = e?.cause || e, f = e?.info; this.tip = n; this.diag = [f && `${f.dev || '이름 없는 장치'} (${f.id})`, f && (f.stage === 'open' ? '장치 열기에서 막힘' : '장치 잡기에서 막힘'), c && [c.name, c.message].filter((q, i, a) => q && a.indexOf(q) === i).join(': ')].filter(Boolean).join(' / ').slice(0, 260); this.err = n === 'CancelledError' || n === 'cancel' ? '' : ({ BusyError:'다른 프로그램이 조종기를 쓰고 있어요. DJI Assistant 2 나 다른 시뮬레이터를 끄고 다시 눌러 주세요.', locked:'조종기는 찾았는데, 윈도우가 열어 주지 않았어요. 아래를 위에서부터 하나씩 해 보고 다시 눌러 주세요.', DriverError:'PC에 드라이버가 없어요. DJI Assistant 2 를 설치한 뒤 다시 연결해 주세요.', PermissionError:'브라우저가 기기 접근을 막았어요. 주소창의 권한을 확인해 주세요.', blocked:'이 화면에서는 USB 연결이 막혀 있어요.', NoAnswerError:'조종기가 답하지 않아요. 전원이 켜져 있는지, 케이블이 데이터용인지 확인해 주세요.', DisconnectedError:'조종기 연결이 끊겼어요.', UseJoystickError:'이 기기는 "FPV 조종기" 로 연결해 주세요.', auth:'조종기 화면에서 USB 디버깅을 허용해 주세요.', nousb:'이 브라우저는 USB 연결을 지원하지 않아요. PC의 크롬이나 엣지로 열어 주세요.', nostick:'연결됐지만 이 조종기에서 스틱을 찾지 못했어요. 기종을 알려 주시면 맞춰 보겠습니다.' }[n] || '연결하지 못했어요. 케이블을 다시 꽂고 눌러 주세요.'); if (this.err) console.warn(e, e?.cause); this.change(); }
  async pair(kind) { this.err = this.tip = this.diag = ''; this.busy = kind; this.change(); await this.ready;
    try {
      if (kind === 'adb') { await this.rc?.close(); this.rc = null; const m = await import('./lib/adbrc.js' + VER); const rc = await m.connect({ usb: window.__usb || navigator.usb, store: window.__store, onStep: s => { this.busy = s; this.change(); }, onLost: () => { if (this.rc) { this.rc = null; this.fail({ name:'DisconnectedError' }); } } }); this.rc = rc; this.kb = {}; this.busy = ''; this.set('dji'); this.change(); return; }
      const C = this.C, f = { usb:'pairScreen', serial:'pairSerial', hid:'pairHid' }[kind]; if (!C || !C[kind]) { this.fail({ name:'nousb' }); return; }
      const p = C[f](); this.busy = ''; await p; this.change();
    } catch (e) { this.fail(e); } }
  // 연결된 기기의 종류: dji · pad(정해진 배치의 게임패드) · rc(인터링크·스펙트럼처럼 배치가 제각각인 조종기)
  kind() { const a = this.pad; if (!a) return 'key'; if (a.source === 'usb' || a.source === 'serial' || a.vendor === 0x2ca3 || /2ca3/i.test(a.key)) return 'dji'; return a.source === 'gamepad' && a.mapping === 'standard' ? 'pad' : 'rc'; }
  // 스로틀이 제자리로 돌아오지 않는 조종기: 시동·자동 이륙·귀환을 시작하면 스틱이 가운데를 지날 때까지 스로틀을 0 으로 봄(맨 아래에 둔 채 이륙해도 바로 내려오지 않게)
  hold_() { if (this.mode === 'rc' && Math.abs(this.v.thr) > .12) this.lk = Math.sign(this.v.thr); }
  lock_(v) { this.raw = v.thr; if (this.mode !== 'rc') this.lk = 0; if (!this.lk) return; if (v.thr * this.lk < .12) this.lk = 0; else v.thr = 0; }
  // 버튼·스위치 정하기: 단추는 누를 때, 스위치는 어느 쪽으로든 젖힐 때 작동. 슬라이더·손잡이는 앵글로 쓸 수 있음
  bind(n) { this.bl = this.bl === n ? '' : n; this.b0 = null; this.bc = null; this.change(); }
  sw(a, t) { if (!a || !this.rd) return; const used = Object.values(this.st || {}).map(r => r.axis), save = () => { try { localStorage.setItem('simb:' + this.pad.key, JSON.stringify(this.bm)); } catch {} };
    if (this.bl) { if (!this.b0) { this.b0 = { a:[...a.axes], b:[...a.buttons] }; return; } const dial = this.bl === 'ang';
      if (!this.bc) { const b = dial ? -1 : a.buttons.findIndex((x, i) => x > .5 !== this.b0.b[i] > .5), x = b < 0 ? a.axes.findIndex((q, i) => !used.includes(i) && Math.abs(q) <= 1.05 && Math.abs(q - this.b0.a[i]) > .4) : -1; if (b >= 0) this.bc = { b, t }; else if (x >= 0) this.bc = { x, t }; return; }
      if (t - this.bc.t < 700) return; const c = this.bc, m = 'b' in c ? { b:c.b, sw:a.buttons[c.b] > .5 !== this.b0.b[c.b] > .5 } : { x:c.x, sw:Math.abs(a.axes[c.x] - this.b0.a[c.x]) > .3 }; for (const k in this.bm) if (this.bm[k].b === m.b && this.bm[k].x === m.x) delete this.bm[k]; this.bm[this.bl] = m; this.bs = {}; this.bl = ''; save(); this.change(); return; }
    for (const k in this.bm) { const m = this.bm[k], q = m.b !== undefined ? a.buttons[m.b] : a.axes[m.x]; if (q === undefined) continue; if (k === 'ang') { const o = this.bs.ang; if (o === undefined) this.bs.ang = q; else if (Math.abs(q - o) > .02) { this.bs.ang = q; this.ang = q; } continue; }
      const p = this.bs[k], on = m.b !== undefined ? q > .5 : p === undefined ? q > 0 : q > (p ? -.15 : .15); this.bs[k] = on; if (p !== undefined && on !== p && (on || m.sw)) this.act(k); } }
  // 잘 안 될 때 보내 줄 글
  info() { const a = this.pad, r = v => (v || []).map(x => +x.toFixed(2)).join(' '); return a ? `${a.name} (${(a.vendor || 0).toString(16)}:${(a.product || 0).toString(16)}, ${a.source})\n축 ${r(a.input?.axes)}\n버튼 ${r(a.input?.buttons)}\n맞춤 ${JSON.stringify(this.st || null)}\n스위치 ${JSON.stringify(this.bm || {})}` : ''; }
  // 카메라 조작. 다이얼은 돌린 만큼 빠르게 움직이고 놓으면 멈춤
  cam(dt, agri) { const c = { p:0, y:0, z:0, q:0 }; for (const k of this.down) if (CAM[k]) c[CAM[k][0]] += CAM[k][1]; for (const k in this.hold || {}) if (this.hold[k]) c[k[0]] += k[1] === '-' ? -1 : 1; const b = this.pad?.input?.buttons; if (b && this.pad.mapping === 'standard') { c.p += (b[13] || 0) - (b[12] || 0); c.y += (b[15] || 0) - (b[14] || 0); c.z += (b[7] || 0) - (b[6] || 0); }
    if (this.rc) { const s = this.rc.state, f = v => Math.abs(v) < .06 ? 0 : v; if (agri) { c.p -= f(s.dialR); c.q = f(s.dialL); } else c.p -= f(s.dialL), c.y += f(s.dialR), c.z += (s.keys.R1 ? 1 : 0) - (s.keys.R2 ? 1 : 0); } for (const k in c) c[k] = Math.max(-1, Math.min(1, c[k])) * dt; c.z += this.zw * .09 + (this.zr || 0) * dt; this.zw = 0; return c; }
  // DJI 조종기 버튼 배우기: 휠은 위로, 아래로 두 번
  teach(k) { this.tc = this.tc?.k === k ? null : { k, n:0, t:0, a:[[], []] }; if (this.rc) this.rc.state.ev.length = 0; this.change(); }
  forget() { this.rb = {}; try { localStorage.removeItem(RBK + this.name); } catch {} this.change(); }
  events_(t) { const E = this.rc.state.ev; if (this.rbn !== this.name) { this.rbn = this.name; try { this.rb = JSON.parse(localStorage.getItem(RBK + this.name)) || {}; } catch { this.rb = {}; } } if (E.length) { for (const e of E) if (e.type !== 5 || e.v) { this.sg.unshift(`${e.id.replace(/\|/g, ' ')} ${e.v}`); this.sg.length = Math.min(8, this.sg.length); } }
    const L = this.tc; if (L) { const A = L.a[L.n]; if (E.length) { A.push(...E); L.t = t; E.length = 0; } if (A.length && t - L.t > (L.k === 'wheel' ? 700 : 120)) { if (L.k === 'wheel' && !L.n) { L.n = 1; this.change(); return; } this.rb[L.k] = L.k === 'wheel' ? Input.wheel(L.a[0], L.a[1]) : (q => ({ id:q.id, v:q.v }))(/^mode/.test(L.k) ? A[A.length - 1] : A.find(q => q.v) || A[0]); if (!this.rb[L.k]) delete this.rb[L.k]; try { localStorage.setItem(RBK + this.name, JSON.stringify(this.rb)); } catch {} this.tc = null; this.change(); } return; }
    const w = this.rb.wheel; for (const e of E) { if (w ? w.id === e.id || w.up === e.id || w.dn === e.id : e.type === 2 || e.type === 1 && (e.code === 418 || e.code === 419)) { if (!w) this.zw += e.type === 2 ? Math.sign(e.v) : e.v ? e.code === 418 ? 1 : -1 : 0; else if (w.up) this.zw += e.v ? e.id === w.up ? 1 : -1 : 0; else if (w.rel) this.zw += w.s * Math.sign(e.v); else if (w.c !== undefined) this.zr = Math.max(-1, Math.min(1, (e.v - w.c) / w.m)); else { const p = this.zp ?? e.v; this.zp = e.v; const d = e.v - p; if (Math.abs(d) < w.r) this.zw += w.s * Math.sign(d); } continue; }
      for (const k in this.rb) if (k !== 'wheel' && this.rb[k].id === e.id) { const on = this.rb[k].v === e.v; if (k === 'home') this.hm = on ? t : 0; else if (on && !(k === 'view' ? this.key?.('C3') : /^(C1|C2|D5|swap)$/.test(k) && (this.key?.(k), 1))) this.act(k); } } E.length = 0; if (this.hm && t - this.hm > 600) { this.hm = 0; this.act('home'); } }
  // 위·아래로 돌린 신호 두 묶음 → 휠 읽는 법
  static wheel(A, B) { const a = A.find(q => q.v) || A[0], b = B.find(q => q.v) || B[0]; if (!a || !b) return null; if (a.id !== b.id) return { up:a.id, dn:b.id }; if (a.type === 2) return { id:a.id, rel:1, s:Math.sign(a.v) || 1 }; const V = A.filter(q => q.id === a.id).map(q => q.v), U = B.filter(q => q.id === a.id).map(q => q.v), end = V[V.length - 1], ex = V.reduce((m, v) => Math.abs(v - end) > Math.abs(m - end) ? v : m, end), e2 = U.reduce((m, v) => Math.abs(v - end) > Math.abs(m - end) ? v : m, end); if (Math.abs(U[U.length - 1] - end) < Math.abs(ex - end) * .2 && Math.sign(ex - end) !== Math.sign(e2 - end) && ex !== end) return { id:a.id, c:end, m:ex - end }; return { id:a.id, s:Math.sign(end - V[0] || U[0] - U[U.length - 1]) || 1, r:Math.max(4, Math.abs(ex - V[0]) * 4 || 64) }; }
  learn() { if (this.m && this.pad) { this.wz = new this.m.Wizard([]); this.ws = this.wz.state; this.change(); } }
  poll(dt, t) {
    for (const a of AX) { let w = 0; for (const c of this.down) if (KEYS[c]?.[0] === a) w += KEYS[c][1]; w = Math.max(-1, Math.min(1, w)); const s = (w ? 3.4 : 5.5) * dt, q = this.k[a]; this.k[a] = q + Math.max(-s, Math.min(s, w - q)); }
    if (this.C) { try { this.C.poll(); } catch { this.nopad = true; } }
    const v = this.v, a = this.pad?.input; for (const x of AX) v[x] = this.k[x];
    if (this.wz && a) { const n = this.ws?.step + this.ws?.release; this.ws = this.wz.feed(a, t); if (this.ws.profile) { try { localStorage.setItem('sim:' + this.pad.key, JSON.stringify(this.ws.profile)); } catch {} this.st = this.ws.profile.sticks; this.rd = new this.m.Reader(this.ws.profile); this.wz = null; this.lk = Math.sign(this.rd.read(a).throttle - .5) || 0; this.change(); } else if (n !== this.ws.step + this.ws.release) this.change(); for (const x of AX) v[x] = 0; return v; }
    if (a) { if (this.pad.mapping === 'standard' || this.pad.source === 'serial') { const map = this.pad.source === 'serial' ? { 2:'home', 3:'land' } : PAD; a.buttons.forEach((b, i) => { if (b > .5 && !(this.pb[i] > .5) && map[i]) { if (this.mode === 'key') this.set('pad'); this.act(map[i]); } this.pb[i] = b; }); }
      if (this.rd && this.mode !== 'key') { const r = this.rd.read(a); v.yaw += curve(r.yaw); v.roll += curve(r.roll); v.pitch += curve(r.pitch); v.thr += curve(r.throttle * 2 - 1); }
      else if (this.rd) { const r = this.rd.read(a); if (Math.abs(r.yaw) > .4 || Math.abs(r.roll) > .4 || Math.abs(r.pitch) > .4) this.set(this.kind()); } }
    this.lock_(v); if (this.pad && this.mode === 'rc') this.sw(a, t);
    if (this.rc) this.events_(t); if (this.rc && this.mode === 'dji') { const s = this.rc.state; for (const x of AX) v[x] += curve(s[x]); for (const b in s.keys) { if (s.keys[b] && !this.kb[b] && !this.key?.(b)) { /* L1~R3 은 앱 화면이 시키는 일을 함. 산업용 R1·R2 는 줌(cam) */ } this.kb[b] = s.keys[b]; } }
    if (this.touch) for (const x of AX) v[x] += curve(this.touch[x] || 0);
    for (const x of AX) v[x] = Math.max(-1, Math.min(1, v[x])); return v;
  }
  get name() { return this.rc ? 'DJI ' + (/plus ?2|tkpl/i.test(this.rc.model) ? 'RC Plus 2' : /rm700b|agras/i.test(this.rc.model) ? 'AGRAS 조종기' : /plus|rm700/i.test(this.rc.model) ? 'RC Plus' : this.rc.model || '조종기') : this.pad ? this.pad.name : ''; }
}
