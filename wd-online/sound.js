// WD Online 소리: 효과음(거리에 따라 작아짐, 높낮이 살짝 흔들기)과 장소별 배경음·주변음.
// 브라우저는 사용자가 한 번 클릭·키를 누른 뒤에야 소리를 낼 수 있어서, 첫 입력 때 깨운다.
const SFX = (() => {
  const NAMES = ['swing_light', 'swing_mid', 'swing_heavy', 'hit_flesh', 'hit_flesh2', 'hit_metal', 'bow', 'crossbow', 'hurt', 'mon_die',
    'potion', 'pickup', 'enchant_ok', 'enchant_fail', 'levelup', 'buff', 'teleport', 'death', 'ui_open', 'ui_click'];
  const LOOPS = ['amb_wind', 'amb_forge'];   // 배경음(bgm_*)은 그 곳에 처음 갈 때 받음
  let ctx = null, master, sfxBus, musicBus, ambBus;
  const buf = {}, last = {}, loading = {};
  const vol = (() => { try { return Object.assign({ sfx: 0.8, music: 0.45, amb: 0.5, mute: false }, JSON.parse(localStorage.getItem('bk_vol') || '{}')); } catch (e) { return { sfx: 0.8, music: 0.45, amb: 0.5, mute: false }; } })();
  function load(n) {
    return fetch('assets/snd/' + n + '.mp3').then(r => r.arrayBuffer()).then(a => ctx.decodeAudioData(a)).then(b => { buf[n] = b; }).catch(() => {});
  }
  function wake() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(master);
    sfxBus = ctx.createGain(); sfxBus.connect(comp);
    musicBus = ctx.createGain(); musicBus.connect(master);
    ambBus = ctx.createGain(); ambBus.connect(master);
    applyVol();
    NAMES.forEach(load);
    LOOPS.forEach(n => load(n).then(() => { if (want[n.startsWith('amb') ? 'amb' : 'music'] === n) setLoop(n.startsWith('amb') ? 'amb' : 'music', n, true); }));
    if (want.music && !LOOPS.includes(want.music)) setLoop('music', want.music, true);   // 첫 클릭 전에 정해 둔 곡
  }
  ['pointerdown', 'keydown'].forEach(ev => addEventListener(ev, wake, { capture: true }));
  function applyVol() {
    if (!ctx) return;
    master.gain.value = vol.mute ? 0 : 1;
    sfxBus.gain.value = vol.sfx; musicBus.gain.value = vol.music; ambBus.gain.value = vol.amb;
    try { localStorage.setItem('bk_vol', JSON.stringify(vol)); } catch (e) {}
  }
  // 효과음 하나. opts: { vol, pan(-1~1), rate, gap(같은 소리 최소 간격 ms) }
  function play(n, opts = {}) {
    if (!ctx || !buf[n] || vol.mute) return;
    const now = performance.now(); if (now - (last[n] || 0) < (opts.gap ?? 40)) return; last[n] = now;
    const s = ctx.createBufferSource(); s.buffer = buf[n];
    s.playbackRate.value = (opts.rate || 1) * (1 + (Math.random() - 0.5) * (opts.jitter ?? 0.08));
    const gn = ctx.createGain(); gn.gain.value = opts.vol ?? 1;
    let node = gn;
    if (ctx.createStereoPanner && opts.pan) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, opts.pan)); gn.connect(p); node = p; }
    s.connect(gn); node.connect(sfxBus); s.start();
  }
  // 세상 속 소리: 내 위치에서 멀수록 작게, 좌우로 나눔
  function at(n, x, y, me, opts = {}) {
    if (!me) return play(n, opts);
    const dx = x - me.x, dy = y - me.y, d = Math.hypot(dx, dy);
    if (d > 22) return;
    const v = Math.max(0, 1 - d / 22) ** 1.4;
    play(n, { ...opts, vol: (opts.vol ?? 1) * v, pan: (dx - dy) / 16 });
  }
  // 배경음·주변음: 두 갈래(music, amb). 바뀔 때 천천히 엇갈려 바뀜
  const cur = { music: null, amb: null }, want = { music: null, amb: null };
  function setLoop(kind, n, force) {
    want[kind] = n;
    if (!ctx) return;
    if (cur[kind] && cur[kind].n === n && !force) return;
    if (cur[kind] && cur[kind].n === n) return;
    if (n && !buf[n]) {   // 아직 안 받은 곡: 받는 동안 지금 곡을 계속 틀다가 다 받으면 바꿈
      if (!loading[n]) loading[n] = load(n).then(() => { if (want[kind] === n) setLoop(kind, n, true); });
      return;
    }
    const bus = kind === 'music' ? musicBus : ambBus, t = ctx.currentTime;
    if (cur[kind]) { const o = cur[kind]; o.g.gain.cancelScheduledValues(t); o.g.gain.setValueAtTime(o.g.gain.value, t); o.g.gain.linearRampToValueAtTime(0, t + 2.5); o.s.stop(t + 2.6); cur[kind] = null; }
    if (!n || !buf[n]) return;
    const s = ctx.createBufferSource(); s.buffer = buf[n]; s.loop = true;
    const g = ctx.createGain(); g.gain.value = 0; g.gain.linearRampToValueAtTime(1, t + 3);
    s.connect(g); g.connect(bus); s.start(t, Math.random() * Math.max(0, buf[n].duration - 1));
    cur[kind] = { n, s, g };
  }
  return { play, at, setLoop, wake, vol, applyVol };
})();
