// WD Online 연결 층 (서버 없이 수퍼베이스로)
// - 계정·캐릭터 저장: 수퍼베이스 함수(wd_register, wd_login, wd_save, wd_ranking, wd_admin)
// - 방 목록: 수퍼베이스 실시간 '로비' 채널의 접속자 표시(presence)
// - 게임: 방을 만든 사람(방장)의 브라우저가 세상을 돌림(hostw.js 일꾼).
//   방장과 손님은 WebRTC로 직접 연결, 안 되면 수퍼베이스 채널로 대신 전달.
// - 방장이 나가면 남은 사람 중 먼저 들어온 사람이 이어서 방장이 됨.
// main.js 와는 예전 웹소켓 서버와 똑같은 말(register/login/rooms/createRoom/joinRoom/leaveRoom/cmd)로 주고받는다.
const Net = (() => {
  const URL = 'https://riofikbgbshumjdkbbmu.supabase.co';
  const KEY = 'sb_publishable_EH1mqLV6-T1gvEDYdYxOTQ_MpBv03C6';
  const ROOM_MAX = 30;
  const MARKET = '노점방';
  const MARKET_MAX = 200;   // 노점방만 최대 200명
  const maxOf = name => name === MARKET ? MARKET_MAX : ROOM_MAX;   // 늘 맨 위에 있는 방: 모두 시작의 성에서 노점을 염   // 한 방 최대 30명 (사람 + AI)
  const ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }];
  const sb = window.supabase.createClient(URL, KEY, { auth: { persistSession: false }, realtime: { params: { eventsPerSecond: 30 } } });
  let emit = () => {};
  const me = { id: null, account: null, token: null, admin: false, char: null, chars: [], savedAt: 0, dirty: false };
  let lobby = null, lobbyReady = null, room = null, roomsTimer = null;

  const rpc = async (fn, args) => { const { data, error } = await sb.rpc(fn, args); if (error) throw new Error(error.message); return data; };
  const summary = c => ({ level: (c && c.level) || 1, cls: (c && c.cls) || 'knight', gender: (c && c.gender) || 'm', weapon: c && c.equip && c.equip.weapon ? c.equip.weapon.type : (c && c.startWeapon) || 'longsword' });

  // ---------- 저장 ----------
  async function save(force, final) {
    if (!me.token || !me.char || !me.char.level || !me.id) return;
    if (!force && (!me.dirty || Date.now() - me.savedAt < 20000)) return;
    me.dirty = false; me.savedAt = Date.now();
    try {
      const r = await rpc('wd_save2', { p_token: me.token, p_name: me.id, p_char: me.char });
      if (final) return;   // 다른 곳에 넘겨주기 전 마지막 저장
      if (r && r.ok === false && r.error === 'kicked') { emit({ t: 'kicked', text: '다른 곳에서 같은 아이디로 접속해서 연결을 끊었어요' }); location.reload(); }
    } catch (e) { me.dirty = true; }
  }
  setInterval(() => save(false), 5000);
  addEventListener('pagehide', () => {
    if (!me.token || !me.char || !me.char.level || !me.id) return;
    try { fetch(URL + '/rest/v1/rpc/wd_save2', { method: 'POST', keepalive: true, headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_token: me.token, p_name: me.id, p_char: me.char }) }); } catch (e) {}
  });
  function gotChar(c) { if (c) { me.char = c; me.dirty = true; } }

  // ---------- 다른 컴퓨터에서 같은 아이디로 접속할 때: 진행을 잃지 않게 넘겨주기 ----------
  // 새 컴퓨터가 로그인하면 계정 채널로 '넘겨줘'를 보냄 → 먼저 있던 곳은 방을 정리(방장이면 넘김)하고 마지막 저장을 한 뒤 '다 넘겼어'를 보내고 첫 화면으로.
  // 새 컴퓨터는 '다 넘겼어'를 받은(또는 아무도 없던) 뒤 캐릭터를 새로 불러옴.
  let acctCh = null;
  const mySid = Math.random().toString(36).slice(2);
  function acctChannel(acc) {
    return new Promise(res => {
      if (acctCh) { try { sb.removeChannel(acctCh); } catch (e) {} }
      const ch = sb.channel('wd_acct_' + acc, { config: { broadcast: { self: false } } });
      acctCh = ch;
      ch.on('broadcast', { event: 'takeover' }, async ({ payload }) => {
        if (!payload || payload.sid === mySid || ch.gone) return;
        ch.gone = true;
        ch.send({ type: 'broadcast', event: 'here', payload: { to: payload.sid } });
        emit({ t: 'kicked', text: '다른 컴퓨터에서 같은 아이디로 접속했어요.\n지금까지의 진행을 저장하고 그쪽으로 넘겨줬어요.', soft: true });
        try { if (room) await leaveRoom(true); } catch (e) {}
        try { await save(true, true); } catch (e) {}
        ch.send({ type: 'broadcast', event: 'released', payload: { to: payload.sid } });
        setTimeout(() => location.reload(), 2500);
      });
      ch.subscribe(st => { if (st === 'SUBSCRIBED') res(ch); });
      setTimeout(() => res(ch), 4000);
    });
  }
  async function takeOver(acc) {
    const ch = await acctChannel(acc);
    let here = false, done;
    const released = new Promise(r => { done = r; });
    ch.on('broadcast', { event: 'here' }, ({ payload }) => { if (payload && payload.to === mySid) here = true; });
    ch.on('broadcast', { event: 'released' }, ({ payload }) => { if (payload && payload.to === mySid) done(); });
    ch.send({ type: 'broadcast', event: 'takeover', payload: { sid: mySid } });
    await new Promise(r => setTimeout(r, 1200));   // 먼저 접속한 곳이 있나
    if (!here) return false;
    emit({ t: 'note', text: '다른 곳에 접속해 있던 캐릭터를 저장하고 넘겨받는 중…', type: 'info' });
    await Promise.race([released, new Promise(r => setTimeout(r, 8000))]);
    return true;
  }

  // ---------- 로비: 누가 어느 방에 있는지 ----------
  function joinLobby() {
    lobby = sb.channel('wd-lobby', { config: { presence: { key: me.id } } });
    lobby.on('presence', { event: 'sync' }, () => { if (!room) sendRooms(); if (room && !room.isHost) watchHost(); });
    lobby.on('broadcast', { event: 'mk' }, () => emit({ t: 'mkPing' }));   // 누가 거래시장에 올리거나 사면 모두에게 바로 알림
    lobbyReady = new Promise(res => lobby.subscribe(st => { if (st === 'SUBSCRIBED') { track(); res(); } }));
    roomsTimer = setInterval(() => { if (!room) sendRooms(); }, 2000);
    refreshAI(); clearInterval(aiTimer); aiTimer = setInterval(refreshAI, 60000);
  }
  function track() {
    if (!lobby) return;
    const p = { id: me.id, room: room ? room.name : null, host: !!(room && room.isHost), ts: Date.now() };
    if (room && room.isHost) { p.locked = !!room.pw; p.people = room.members.slice(); p.ai = room.botCount || 0; }
    lobby.track(p);
  }
  function presenceList() { const out = []; const st = lobby ? lobby.presenceState() : {}; for (const k in st) for (const p of st[k]) out.push(p); return out; }
  function hostsOf() { const m = new Map(); for (const p of presenceList()) if (p.host && p.room) { const o = m.get(p.room); if (!o || p.ts > o.ts) m.set(p.room, p); } return m; }
  // ---------- AI 유저: 지금 접속 중인 AI 목록과 AI가 연 방 ----------
  let AI = { online: 0, bots: [] }, aiTimer = null;
  const AI_ROOM_NAMES = { low: ['초보 사냥 같이해요', '말하는섬 향수', '물약 나눔방', '아무나 오세요', '초원 오크 사냥', '숲 파티 구함', '느긋하게 사냥'], mid: ['사막 중간보스 잡으러', '혈맹원 모집', '설원 원정대', '강화 구경 오세요', '고룡 토벌대 모집', '밤샘 사냥', '아무나 오세요'], high: ['+5 이상만', '해안 파티', '묘지 정예 사냥', '화산 고렙방', '고룡 토벌대 모집', '밤샘 사냥', '혈맹원 모집'] };
  async function refreshAI() { try { AI = await rpc('wd_bots_lobby', {}) || AI; rpc('wd_bots_tick', {}).catch(() => {}); } catch (e) {} if (!room) sendRooms(); }
  function aiRooms() {   // 접속 중 AI를 차례대로 묶어 방을 만듦 (10분마다 바뀌고 모두에게 같게 보임)
    const out = [], B = AI.bots || []; let i = 0, k = 0;
    const bucket = Math.floor(Date.now() / 600000);
    while (i < B.length && out.length < 7) {
      const tick = Math.floor(Date.now() / 60000);   // 1분마다 몇 명씩 들어오고 나감
      const n = 15 + ((tick * 3 + k * 7) % 11), members = B.slice(i, i + n); i += 25;
      if (!members.length) break;
      const avg = members.reduce((a, b) => a + b.level, 0) / members.length;
      const L = AI_ROOM_NAMES[avg < 15 ? 'low' : avg < 32 ? 'mid' : 'high'], nm = L[(bucket * 3 + k * 5) % L.length]; k++;
      if (out.some(o => o.name === nm)) continue;
      out.push({ name: nm, count: members.length, max: ROOM_MAX, locked: false, people: members.map(b => b.name), ai: true, avg: Math.round(avg) });
    }
    return out;
  }
  function sendRooms() {
    const real = [...hostsOf().values()].map(h => ({ name: h.room, count: Math.min(maxOf(h.room), (h.people || [h.id]).length + (h.ai || 0)), max: maxOf(h.room), locked: !!h.locked, people: h.people || [h.id] }));
    const ai = aiRooms().filter(a => !real.some(r => r.name === a.name) && a.name !== MARKET);
    let mk = real.find(r => r.name === MARKET);
    if (mk) real.splice(real.indexOf(mk), 1);
    else mk = { name: MARKET, count: 110 + (new Date().getMinutes() * 7) % 21, max: MARKET_MAX, locked: false, people: [] };
    mk.market = true;
    emit({ t: 'rooms', rooms: [mk, ...real, ...ai], online: (AI.online || 0) + presenceList().length });
  }

  // ---------- 방 채널: 신호 주고받기 ----------
  function openRoomChannel(name) {
    const ch = sb.channel('wd-room:' + name, { config: { broadcast: { self: false } } });
    ch.on('broadcast', { event: 'm' }, ({ payload }) => { if (payload && (!payload.to || payload.to === me.id)) onSignal(payload); });
    const ready = new Promise(res => ch.subscribe(st => { if (st === 'SUBSCRIBED') res(); }));
    return { ch, ready };
  }
  const sig = (o) => room && room.ch.send({ type: 'broadcast', event: 'm', payload: { ...o, from: me.id } });

  // ---------- 방장 ----------
  function startHost(r, myChar) {
    r.isHost = true; r.hostId = me.id; r.peers = new Map();
    r.worker = new Worker('hostw.js?v=' + (window.WDV || Date.now()));   // 새로 올린 세상 코드가 바로 쓰이게
    r.worker.onmessage = e => hostFromWorker(r, e.data);
    if (r.name === MARKET) r.worker.postMessage({ t: 'mode', market: true });   // 노점방: 시작의 성 노점 거리
    r.worker.postMessage({ t: 'join', id: me.id, char: myChar, local: true });
    // 이 방에 올 AI: AI 방이면 그 사람들 먼저, 나머지는 내 레벨과 비슷한 AI 위주로
    { const lv = (myChar && myChar.level) || 1, B = (AI.bots || []).filter(b => !(r.aiPeople || []).includes(b.name));
      const near = B.filter(b => Math.abs(b.level - lv) <= 8), far = B.filter(b => Math.abs(b.level - lv) > 8);
      const pickN = (a, n) => a.slice().sort(() => Math.random() - 0.5).slice(0, n);
      const first = (AI.bots || []).filter(b => (r.aiPeople || []).includes(b.name));
      r.worker.postMessage({ t: 'bots', first, list: [...pickN(near, 30), ...pickN(far, 20)] }); }
    if (!r.members.includes(me.id)) r.members.unshift(me.id); else { r.members = [me.id, ...r.members.filter(x => x !== me.id)]; }
    r.rankTimer = setInterval(() => rpc('wd_ranking', {}).then(list => r.worker && r.worker.postMessage({ t: 'ranking', list })).catch(() => {}), 30000);
    rpc('wd_ranking', {}).then(list => r.worker && r.worker.postMessage({ t: 'ranking', list })).catch(() => {});
    track();
  }
  function hostFromWorker(r, m) {
    if (room !== r) return;
    if (m.t === 'states') {
      for (const id in m.snaps) {
        const s = m.snaps[id]; s.room = r.name;
        if (id === me.id) emit({ t: 'state', s });
        else toPeer(r, id, { t: 'state', s }, true);
      }
    } else if (m.t === 'chars') {
      if (m.bots != null && m.bots !== r.botCount) { r.botCount = m.bots; track(); }
      for (const id in m.chars) { if (id === me.id) gotChar(m.chars[id]); else toPeer(r, id, { t: 'char', c: m.chars[id] }); }
    } else if (m.t === 'left' && m.id === me.id) { gotChar(m.char); if (r.onFinal) r.onFinal(); }
    else if (m.t === 'left') { // 손님이 '나가기'를 눌렀을 때: 마지막 캐릭터 상태를 건네주고 연결을 닫음
      const p = r.peers.get(m.id); if (!p || !p.leaving) return;
      toPeer(r, m.id, { t: 'char', c: m.char, final: true });
      r.peers.delete(m.id); setTimeout(() => closePeer(p), 400);
      r.members = r.members.filter(x => x !== m.id); members(r);
    }
  }
  function toPeer(r, id, o, isState) {
    const p = r.peers.get(id); if (!p || !p.ready) return;
    if (p.dc && p.dc.readyState === 'open') {
      if (isState && p.dc.bufferedAmount > 512 * 1024) return; // 밀리면 이번 그림은 건너뜀
      p.dc.send(JSON.stringify(o));
    } else if (p.relay) {
      if (isState && (p.skip = (p.skip || 0) + 1) % 2) return; // 대신 전달은 초당 5번
      r.ch.send({ type: 'broadcast', event: 'm', payload: { k: 'data', to: id, from: me.id, d: o } });
    }
  }
  function members(r) { for (const id of r.peers.keys()) toPeer(r, id, { t: 'members', list: r.members, pw: r.pw }); track(); }
  function hostHello(r, m) {
    const id = m.from;
    if (r.pw && r.pw !== m.pw) return sig({ k: 'deny', to: id, text: '방 비밀번호가 틀렸어요' });
    if (!r.members.includes(id) && r.members.length + (r.name === MARKET ? 0 : Math.max(0, (r.botCount || 0) - 5)) >= maxOf(r.name)) return sig({ k: 'deny', to: id, text: `방이 꽉 찼어요 (최대 ${maxOf(r.name)}명)` });
    const old = r.peers.get(id); if (old) closePeer(old);
    const p = { id, char: m.char, admin: !!m.admin, ready: false, relay: false };
    r.peers.set(id, p);
    if (!r.members.includes(id)) r.members.push(id);
    const pc = p.pc = new RTCPeerConnection({ iceServers: ICE });
    const dc = p.dc = pc.createDataChannel('g', { ordered: true });
    pc.onicecandidate = e => e.candidate && sig({ k: 'ice', to: id, c: e.candidate });
    dc.onopen = () => admit(r, p);
    dc.onmessage = e => { try { hostFromPeer(r, p, JSON.parse(e.data)); } catch (er) {} };
    dc.onclose = () => { if (r.peers.get(id) === p && !p.relay) dropPeer(r, id); };
    pc.createOffer().then(o => pc.setLocalDescription(o)).then(() => sig({ k: 'offer', to: id, sdp: pc.localDescription }));
    // 직접 연결이 8초 안에 안 되면 수퍼베이스 채널로 대신 전달
    p.relayTimer = setTimeout(() => { if (!p.ready && r.peers.get(id) === p) { p.relay = true; sig({ k: 'relay', to: id }); admit(r, p); } }, 8000);
  }
  function admit(r, p) {
    if (p.ready) return; p.ready = true; clearTimeout(p.relayTimer);
    r.worker.postMessage({ t: 'join', id: p.id, char: p.char });
    toPeer(r, p.id, { t: 'welcome', room: r.name });
    members(r);
  }
  function hostFromPeer(r, p, o) {
    if (o.t === 'cmd') r.worker.postMessage({ t: 'cmd', id: p.id, cmd: o.cmd });
    else if (o.t === 'move' && p.admin) r.worker.postMessage({ t: 'move', id: p.id, q: o.q, x: o.x, y: o.y });
    else if (o.t === 'leave') { p.leaving = true; r.worker.postMessage({ t: 'leave', id: p.id }); }
  }
  function dropPeer(r, id) {
    const p = r.peers.get(id); if (!p) return;
    r.peers.delete(id); closePeer(p);
    r.worker.postMessage({ t: 'leave', id });
    r.members = r.members.filter(x => x !== id); members(r);
  }
  function closePeer(p) { clearTimeout(p.relayTimer); try { p.dc && p.dc.close(); } catch (e) {} try { p.pc && p.pc.close(); } catch (e) {} }

  // ---------- 손님 ----------
  function guestConnect(r) {
    if (r.worker) return true; // 이미 내가 방장
    r.isHost = false; r.ready = false;
    const h = hostsOf().get(r.name);
    if (!h) return false;
    r.hostId = h.id; r.helloAt = Date.now();
    sig({ k: 'hello', to: r.hostId, pw: r.pw, char: me.char, admin: me.admin });
    return true;
  }
  function guestFromHost(r, o) {
    if (o.t === 'state') emit({ t: 'state', s: o.s });
    else if (o.t === 'char') { gotChar(o.c); if (o.final && r.onFinal) r.onFinal(); }
    else if (o.t === 'members') { r.members = o.list; if (o.pw != null) r.pw = o.pw; }
    else if (o.t === 'welcome') { r.ready = true; if (!r.announced) { r.announced = true; emit({ t: 'joined', room: r.name }); } else emit({ t: 'note', text: `${r.hostId}님이 새 방장이 되었어요`, type: 'info' }); track(); }
  }
  function toHost(o) {
    const r = room; if (!r) return;
    if (r.isHost) { if (o.t === 'cmd') r.worker.postMessage({ t: 'cmd', id: me.id, cmd: o.cmd }); else if (o.t === 'move') r.worker.postMessage({ t: 'move', id: me.id, q: o.q, x: o.x, y: o.y }); return; }
    if (r.dc && r.dc.readyState === 'open') r.dc.send(JSON.stringify(o));
    else if (r.relay) r.ch.send({ type: 'broadcast', event: 'm', payload: { k: 'data', to: r.hostId, from: me.id, d: o } });
  }
  // 방장이 사라졌는지 살피기
  function watchHost() {
    const r = room; if (!r || r.isHost || r.migrating || !r.hostId) return;
    const h = hostsOf().get(r.name);
    if (h && h.id === r.hostId) return;
    if (h && h.id !== r.hostId) { reconnectTo(r); return; }
    if (Date.now() - (r.helloAt || 0) < 6000) return;
    migrate(r);
  }
  function migrate(r) {
    if (r.migrating) return; r.migrating = true;
    const old = r.hostId; const next = (r.members || []).filter(id => id !== old)[0];
    closeGuestLink(r);
    if (next === me.id) {
      emit({ t: 'note', text: '방장이 나가서 이제 내가 방장이 되었어요', type: 'info' });
      r.members = r.members.filter(id => id !== old);
      startHost(r, me.char); r.migrating = false;
      return;
    }
    emit({ t: 'note', text: '방장이 나갔어요. 새 방장에게 다시 연결하는 중…', type: 'info' });
    let tries = 0;
    const iv = setInterval(() => {
      if (room !== r || r.isHost) return clearInterval(iv);
      if (guestConnect(r)) { clearInterval(iv); r.migrating = false; return; }
      if (++tries > 20) { clearInterval(iv); r.migrating = false; emit({ t: 'note', text: '방이 닫혔어요', type: 'bad' }); leaveRoom(); }
    }, 1000);
  }
  // 손님 지킴이: 직접 연결이 끊기면 다시 붙어 보고, 12초 넘게 안 되면 방장 넘기기
  setInterval(() => {
    const r = room; if (!r || r.isHost || !r.ready || r.migrating || r.relay) return;
    if (r.dc && r.dc.readyState === 'open') { r.lostAt = 0; r.reHello = 0; return; }
    const now = Date.now(); if (!r.lostAt) r.lostAt = now;
    if (now - r.lostAt > 3000 && now - (r.reHello || 0) > 4000) { r.reHello = now; guestConnect(r); }
    if (now - r.lostAt > 12000) { r.lostAt = 0; migrate(r); }
  }, 1000);
  function reconnectTo(r) { closeGuestLink(r); guestConnect(r); }
  function closeGuestLink(r) { try { r.dc && r.dc.close(); } catch (e) {} try { r.pc && r.pc.close(); } catch (e) {} r.dc = r.pc = null; r.relay = false; }

  // ---------- 신호 처리 ----------
  async function onSignal(m) {
    const r = room; if (!r) return;
    if (r.isHost) {
      if (m.k === 'hello') return hostHello(r, m);
      const p = r.peers.get(m.from); if (!p) return;
      if (m.k === 'answer') await p.pc.setRemoteDescription(m.sdp);
      else if (m.k === 'ice') { try { await p.pc.addIceCandidate(m.c); } catch (e) {} }
      else if (m.k === 'data') { if (p.relay) hostFromPeer(r, p, m.d); }
      else if (m.k === 'bye') dropPeer(r, m.from);
      return;
    }
    if (m.from !== r.hostId) return;
    if (m.k === 'deny') { emit({ t: 'error', text: m.text }); room = null; try { sb.removeChannel(r.ch); } catch (e) {} track(); return; }
    if (m.k === 'offer') {
      if (localStorage.getItem('wd_force_relay')) return; // 시험용: 직접 연결을 일부러 막기
      closeGuestLink(r);
      const pc = r.pc = new RTCPeerConnection({ iceServers: ICE });
      pc.onicecandidate = e => e.candidate && sig({ k: 'ice', to: r.hostId, c: e.candidate });
      pc.ondatachannel = e => { r.dc = e.channel; r.dc.onmessage = ev => { try { guestFromHost(r, JSON.parse(ev.data)); } catch (er) {} }; r.dc.onclose = () => { if (room === r && !r.relay) setTimeout(() => watchHost(), 1500); }; };
      pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' && room === r) setTimeout(() => watchHost(), 1000); };
      await pc.setRemoteDescription(m.sdp);
      const a = await pc.createAnswer(); await pc.setLocalDescription(a);
      sig({ k: 'answer', to: r.hostId, sdp: pc.localDescription });
    } else if (m.k === 'ice') { try { r.pc && await r.pc.addIceCandidate(m.c); } catch (e) {} }
    else if (m.k === 'relay') r.relay = true;
    else if (m.k === 'data') guestFromHost(r, m.d);
    else if (m.k === 'hostbye') { r.hostId = m.from; migrate(r); }
  }

  // ---------- 방 만들기 / 들어가기 / 나가기 ----------
  async function createRoom(name, pw, aiPeople) {
    name = String(name || '').trim().slice(0, 16); pw = String(pw || '').slice(0, 16);
    if (!name) return emit({ t: 'error', text: '방 이름을 적어 주세요' });
    await lobbyReady;
    if (hostsOf().has(name)) return emit({ t: 'error', text: '같은 이름의 방이 이미 있어요' });
    const { ch, ready } = openRoomChannel(name);
    room = { name, pw, ch, members: [me.id], announced: true, isHost: true, hostId: me.id, aiPeople: aiPeople || [] }; // 기다리는 동안에도 '내가 방장'으로 표시 (방장 사라짐으로 오해하지 않게)
    const r0 = room; await ready; if (room !== r0) return;
    startHost(room, me.char);
    emit({ t: 'joined', room: name });
  }
  async function joinRoom(name, pw) {
    await lobbyReady;
    if (!hostsOf().has(name)) { if (name === MARKET) return createRoom(name, '', []); const a = aiRooms().find(x => x.name === name); if (a) return createRoom(name, '', a.people); return emit({ t: 'error', text: '없어진 방이에요' }); }
    const { ch, ready } = openRoomChannel(name);
    const r = room = { name, pw: String(pw || ''), ch, members: [], announced: false };
    await ready;
    guestConnect(r);
    setTimeout(() => { if (room === r && !r.ready) { emit({ t: 'error', text: '방장 컴퓨터와 연결하지 못했어요. 잠시 뒤 다시 해 주세요' }); leaveRoom(true); } }, 20000);
  }
  async function leaveRoom(silent) {
    const r = room; if (!r) return;
    if (!r.isHost && r.ready) { // 방장에게서 마지막 캐릭터 상태(금화·물건)를 받고 나감
      await new Promise(res => { r.onFinal = res; toHost({ t: 'leave' }); setTimeout(res, 1500); });
    }
    if (r.isHost) {
      const next = r.members.filter(id => id !== me.id)[0];
      if (next) sig({ k: 'hostbye', next });
      for (const p of r.peers.values()) closePeer(p);
      // 일꾼에게서 마지막 캐릭터 상태(금화·가방)를 받은 다음 닫음
      await new Promise(res => { r.onFinal = res; r.worker.postMessage({ t: 'leave', id: me.id }); setTimeout(res, 1500); });
      r.worker.terminate();
      clearInterval(r.rankTimer);
    } else { sig({ k: 'bye', to: r.hostId }); closeGuestLink(r); }
    room = null;
    setTimeout(() => { try { sb.removeChannel(r.ch); } catch (e) {} save(true); }, 600);
    track();
    if (!silent) { emit({ t: 'left', char: summary(me.char) }); sendRooms(); }
  }

  // ---------- 바깥으로 보이는 부분 ----------
  async function send(o) {
    try {
      if (o.t === 'register') {
        const r = await rpc('wd_register', { p_id: o.id, p_pw: o.pw });
        return emit(r.ok ? { t: 'registered' } : { t: 'error', text: r.error });
      }
      if (o.t === 'login') {
        const r = await rpc('wd_login', { p_id: o.id, p_pw: o.pw });
        if (!r.ok) return emit({ t: 'error', text: r.error });
        me.account = r.id; me.token = r.token; me.admin = !!r.admin; me.chars = r.chars || [];
        if (await takeOver(r.id)) {   // 넘겨받았으면 방금 저장된 캐릭터로 다시 불러옴
          try { const r2 = await rpc('wd_login', { p_id: o.id, p_pw: o.pw }); if (r2 && r2.ok) { me.token = r2.token; me.chars = r2.chars || me.chars; } } catch (e) {}
        }
        return emit({ t: 'chars', list: me.chars });
      }
      if (o.t === 'charCreate' || o.t === 'charDelete') {
        const r = o.t === 'charCreate'
          ? await rpc('wd_char_create', { p_token: me.token, p_slot: o.slot, p_name: o.name, p_class: o.cls, p_gender: o.gender, p_weapon: o.weapon })
          : await rpc('wd_char_delete', { p_token: me.token, p_slot: o.slot, p_name: o.name });
        if (!r.ok && r.error === 'kicked') { emit({ t: 'kicked', text: '다른 곳에서 같은 아이디로 접속했어요' }); return location.reload(); }
        if (!r.ok) return emit({ t: o.t === 'charCreate' ? 'mkerror' : 'cerror', text: r.error });
        me.chars = r.chars; return emit({ t: 'chars', list: me.chars, made: o.t === 'charCreate' ? o.slot : null });
      }
      if (o.t === 'charPick') {
        const c = me.chars.find(x => x.slot === o.slot); if (!c) return;
        if (lobby) { try { await sb.removeChannel(lobby); } catch (e) {} lobby = null; clearInterval(roomsTimer); }
        me.id = c.name; me.char = c.char || null; me.dirty = false;
        joinLobby();
        emit({ t: 'uiPrefs', id: me.id, ui: me.char && me.char.ui || null });   // 저장된 단축칸·설정 불러오기
        emit({ t: 'welcome', id: me.id, admin: me.admin, char: summary(me.char) });
        await lobbyReady; return sendRooms();
      }
      if (o.t === 'charSelect') {
        if (room) await leaveRoom(true);
        await save(true);
        const c = me.chars.find(x => x.name === me.id); if (c && me.char && me.char.level) c.char = me.char;
        if (lobby) { try { await sb.removeChannel(lobby); } catch (e) {} lobby = null; clearInterval(roomsTimer); }
        me.id = null; return emit({ t: 'chars', list: me.chars });
      }
      if (!me.id) return;
      if (o.t === 'rooms') return sendRooms();
      if (o.t === 'market' && o.op === 'item') {   // 물건 하나의 매물 모두 (싼 순)
        const list = await rpc('wd_market_item', { p_kind: o.kind, p_type: o.type });
        return emit({ t: 'mkItem', kind: o.kind, type: o.type, list: Array.isArray(list) ? list : [] });
      }
      if (o.t === 'market' && o.op === 'fair') {   // 올릴 물건의 추천 값
        const it = ((me.char && me.char.bag) || []).find(i => i.id === o.itemId); if (!it) return;
        const r = await rpc('wd_market_fair', { p_item: it });
        return emit({ t: 'mkFair', itemId: o.itemId, r });
      }
      if (o.t === 'market' && (o.op === 'stats' || o.op === 'hot')) {   // 시세
        const r = o.op === 'hot' ? await rpc('wd_market_hot', {}) : await rpc('wd_market_stats', { p_kind: o.kind, p_type: o.type, p_plus: o.plus || 0, p_tier: o.tier || 0 });
        return emit({ t: 'mkStats', op: o.op, key: o.key, r });
      }
      if (o.t === 'market') { // 로비 거래시장: list / post / cancel / buy / claim
        if (room) return;
        let msg = '', bad = false;
        if (o.op !== 'list') {
          await save(true);
          const fn = { post: 'wd_market_post', cancel: 'wd_market_cancel', buy: 'wd_market_buy', claim: 'wd_market_claim' }[o.op];
          const args = { p_token: me.token, p_name: me.id };
          if (o.op === 'post') { args.p_item = o.itemId; args.p_price = Math.floor(+o.price || 0); }
          if (o.op === 'cancel' || o.op === 'buy') args.p_id = o.id;
          const r = await rpc(fn, args);
          if (!r.ok && r.error === 'kicked') { emit({ t: 'kicked', text: '다른 곳에서 같은 아이디로 접속했어요' }); return location.reload(); }
          if (!r.ok) { msg = r.error; bad = true; }
          else {
            me.char = r.char; me.dirty = false; const c = me.chars.find(x => x.name === me.id); if (c) c.char = r.char;
            if (lobby) lobby.send({ type: 'broadcast', event: 'mk', payload: { op: o.op } });
            msg = { post: '거래시장에 올렸어요', cancel: '물건을 가방으로 되돌렸어요', buy: '샀어요! 가방에 넣었어요', claim: r.got ? `판매 대금 금화 ${r.got}개를 받았어요` : '받을 대금이 없어요' }[o.op];
          }
        }
        const [groups, mine] = await Promise.all([rpc('wd_market_groups', {}), rpc('wd_market_mine', { p_token: me.token, p_name: me.id })]);
        return emit({ t: 'market', groups: Array.isArray(groups) ? groups : [], mine: (mine && mine.list) || [], proceeds: (mine && mine.proceeds) || 0, bag: (me.char && me.char.bag) || [], gold: (me.char && me.char.gold) || 0, me: me.id, msg, bad, op: o.op });
      }
      if (o.t === 'clanRpc') {   // 혈맹: 수퍼베이스에 저장하고 결과를 돌려줌
        const T = { create: ['wd_clan_create', { p_clan: o.name }], invite: ['wd_clan_invite', { p_target: o.name }], join: ['wd_clan_join', { p_clan: o.name }],
          leave: ['wd_clan_leave', {}], kick: ['wd_clan_kick', { p_target: o.name }], rank: ['wd_clan_rank', { p_target: o.name, p_rank: o.rank }] }[o.op];
        let r;
        if (o.op === 'info') r = await rpc('wd_clan_info', { p_name: me.id });
        else if (T) r = await rpc(T[0], { p_token: me.token, p_name: me.id, ...T[1] });
        if (r && r.ok && me.char) { if (r.rank && (o.op === 'create' || o.op === 'join')) me.char.clan = { name: r.clan, rank: r.rank }; if (o.op === 'leave') delete me.char.clan; }
        return emit({ t: 'clanRes', op: o.op, name: o.name, rank: o.rank, r });
      }
      if (o.t === 'createRoom') return createRoom(o.name, o.pw);
      if (o.t === 'joinRoom') return joinRoom(o.name, o.pw);
      if (o.t === 'leaveRoom') return leaveRoom();
      if (o.t === 'cmd' && o.cmd) {
        const c = o.cmd;
        if (c.t === 'chat' && typeof c.text === 'string' && (me.admin || location.hostname === 'localhost')) {   // 내 컴퓨터에서 시험할 때는 관리자 명령 허용
          const [k, a, b] = c.text.trim().split(/\s+/);
          if (k === '/비번' || k === '/삭제' || k === '/목록') { const r = await rpc('wd_admin', { p_token: me.token, p_cmd: k.slice(1), p_a: a || null, p_b: b || null }); return emit({ t: 'note', text: r.text, type: r.ok ? 'info' : 'bad' }); }
          if (k === '/이동') return toHost({ t: 'move', q: ((a || '') + (b || '')).replace(/\s/g, ''), x: isNaN(+a) ? null : +a, y: isNaN(+b) ? null : +b });
        }
        return toHost({ t: 'cmd', cmd: c });
      }
    } catch (e) { emit({ t: 'error', text: '연결이 잠시 불안정해요. 다시 해 주세요 (' + e.message + ')' }); }
  }
  return { connect(fn) { emit = fn; }, send, get room() { return room; } };
})();
