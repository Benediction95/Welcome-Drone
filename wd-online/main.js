// WD Online 화면: 서버가 보낸 상태를 비스듬한 마름모 맵으로 그린다.
(() => {
'use strict';
const $ = id => document.getElementById(id);
const TW = 64, TH = 32;
const TILE = ['grass', 'dirt', 'forest', 'water', 'boulder', 'tree', 'floor', 'wall'];
const PROP = { 4: 'rock', 5: 'tree', 14: 'deadtree', 15: 'tomb', 16: 'snowtree' };
const TILECOL = ['#3d4a2a', '#4a3f2e', '#2a3320', '#0d1a26', '#333', '#223', '#555', '#444', '#8a7448', '#c8ccd0', '#33331f', '#2a2624', '#4a4636', '#a03a10', '#2b2016', '#777', '#cfd6d8', '#a89870', '#3a3a2a', '#6a5232', '#4a4038', '#7a5a34'];   // 18 구조물, 19 흙길, 20 산·절벽, 21 다리
const BUFF = { wind: ['풍랑', '#7fd3ff'], hawk: ['매', '#f2e27a'], lion: ['사자', '#ff9a3c'], turtle: ['거북', '#6fd17a'], bear: ['곰', '#c08a5a'], spring: ['샘물', '#5aa8ff'], fox: ['여우', '#ff7a2a'], boar: ['멧돼지', '#9a6a4a'], owl: ['올빼미', '#c9b3ff'], raven: ['까마귀', '#4a4a6a'] };
const potName = t => (DATA && DATA.potions && DATA.potions[t] ? DATA.potions[t].name : '빨간 물약');
const SLOT = { weapon: '무기', helmet: '투구', armor: '갑옷', shield: '방패', cloak: '망토', boots: '장화', insignia: '휘장' };

// ---------- 그림 불러오기 ----------
const img = {};
function load(key, src) { const i = new Image(); i.src = src; img[key] = i; }
// 건물·바위·나무·땅: 캐릭터(작은 그림을 키워 그림)와 도트 굵기를 맞추려고 한 번 줄였다가 다시 키워 둠
const SOFT = 0.72;
function softCanvas(im) {
  const w = im.naturalWidth, h = im.naturalHeight, sw = Math.max(1, Math.round(w * SOFT)), sh = Math.max(1, Math.round(h * SOFT));
  const a = document.createElement('canvas'); a.width = sw; a.height = sh; const ax = a.getContext('2d'); ax.imageSmoothingQuality = 'high'; ax.drawImage(im, 0, 0, sw, sh);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const cx = c.getContext('2d'); cx.imageSmoothingQuality = 'low'; cx.drawImage(a, 0, 0, w, h);
  c.complete = true; c.naturalWidth = w; c.naturalHeight = h; return c;
}
function loadSoft(key, src) { const i = new Image(); i.onload = () => { img[key] = softCanvas(i); }; i.src = src; img[key] = i; }
for (const t of ['grass', 'dirt', 'forest', 'water', 'floor']) for (let v = 0; v < 4; v++) load(`${t}_${v}`, `assets/tiles/${t}_${v}.png`);
for (const t of ['wall', 'boulder']) for (let v = 0; v < 4; v++) load(`${t}_${v}`, `assets/tiles/${t}_${v}.png`);
// 큰 휘두르기 6장 (160칸 그림): 몸 낮추기 → 머리 위로 들기 → 내딛으며 내리치기 → 맞는 순간 → 몸 반대편까지 → 자세 회복
const ATK_T = [70, 150, 205, 300, 400, 500];   // 각 장이 끝나는 시각(ms)
// 무기별 그림 묶음: 서기 1장, 걷기 4장, 공격 6장 × 8방향 (160칸, 몸 중심이 그림 가운데)
const KFRAMES = ['idle', 'w0', 'w1', 'w2', 'w3', 'f0', 'f1', 'f2', 'f3', 'f4', 'f5'];
const KLOADED = {};
// 직업·성별마다 그림 묶음(assets/chars/<직업>_<성별>/<무기>/). 아직 없는 묶음은 기사 그림을 씀
let CHARSETS = []; fetch('assets/chars/index.json').then(r => r.ok ? r.json() : []).then(a => { CHARSETS = a; setTimeout(() => typeof preloadPv === 'function' && preloadPv(), 0); }).catch(() => {});
const CLS_TINT = { rogue: 'brightness(0.55) saturate(0.4)', lancer: 'sepia(0.3) hue-rotate(180deg) saturate(0.6)', berserker: 'sepia(0.6) saturate(1.5) hue-rotate(-25deg) brightness(0.85)', warrior: 'sepia(0.45) saturate(1.25) hue-rotate(-12deg) brightness(0.92)', archer: 'sepia(0.4) hue-rotate(45deg) saturate(0.75) brightness(0.88)', paladin: 'brightness(1.15) saturate(0.6) contrast(1.05)' };
// 손그림 도트로 새로 그린 묶음: 작은 그림을 정확히 2배(점 하나 = 화면 점 2×2)로 또렷하게 그림
let PXCHAR = {}; fetch('assets/chars/px.json').then(r => r.ok ? r.json() : {}).then(a => { PXCHAR = a || {}; setTimeout(() => typeof preloadPv === 'function' && CHARSETS.length && preloadPv(), 0); }).catch(() => {});
const setOf = (cls, gen) => { const k = `${cls || 'knight'}_${gen || 'm'}`; return CHARSETS.includes(k) ? k : null; };
function kset(w, set) {
  const key = (set || 'k') + ':' + w; if (KLOADED[key]) return; KLOADED[key] = 1;
  for (const f of KFRAMES) for (let d = 0; d < 8; d++) load(`${set || 'k'}_${w}_${f}_${d}`, set ? `assets/chars/${set}/${w}/${f}_${d}.png` : `assets/knight/${w}/${f}_${d}.png`);
}
kset('longsword');
function kimg(w, f, d, cls, gen) {
  const set = setOf(cls, gen);
  if (set) { kset(w, set); const a = img[`${set}_${w}_${f}_${d}`]; if (ok(a)) return a; }
  kset(w); const a = img[`k_${w}_${f}_${d}`]; return ok(a) ? a : img[`k_longsword_${f}_${d}`];
}
const tintOf = (cls, gen) => setOf(cls, gen) ? null : CLS_TINT[cls] || null;
const ok = i => i && i.complete && i.naturalWidth > 0;
for (let v = 0; v < 6; v++) for (const k of ['tree', 'rock', 'snowtree', 'deadtree', 'tomb']) load(`${k}_${v}`, `assets/props/${k}_${v}.png`);
let NPCPX = {}; fetch('assets/npc/px.json').then(r => r.ok ? r.json() : {}).then(a => { NPCPX = a || {}; }).catch(() => {});
// 마을 사람: 손그림 도트 그림은 정확히 k배로 또렷하게
function drawNpcImg(im, a, k, fx, fy) {
  const w = im.width * (k || 1), h = im.height * (k || 1);
  let x = fx - a[0], y = fy - a[1];
  if (k) { x = Math.round(x / 2) * 2; y = Math.round(y / 2) * 2; g.imageSmoothingEnabled = false; }
  castShadow(im, 0, 0, im.width, im.height, x, y, w, h, fx, fy); g.drawImage(im, x, y, w, h); g.imageSmoothingEnabled = true;
}
let NPCANCH = {}; fetch('assets/npc/anchors.json').then(r => r.ok ? r.json() : {}).then(a => { NPCANCH = a; for (const k of Object.keys(a)) for (let d = 0; d < 8; d++) load(`npc:${k}_${d}`, `assets/npc/${k}_idle_${d}.png`); }).catch(() => {});
let STANCH = {}; fetch('assets/props/struct_anchors.json').then(r => r.ok ? r.json() : {}).then(a => { STANCH = a; for (const k of Object.keys(a)) load('st:' + k, `assets/props/${k}.${a[k][2] || 'png'}`); }).catch(() => {});
let BG = null, WALLS = [], ANCH = { tree: [112, 344], rock: [64, 80] }, WM = null;
fetch('assets/props/anchors.json').then(r => r.ok ? r.json() : null).then(a => { if (a) ANCH = a; }).catch(() => {});
fetch('assets/bg/worldmap_illust.json').then(r => r.ok ? r.json() : null).then(a => { if (a) { WM = a; load('worldmap', 'assets/bg/worldmap_illust.jpg'); } }).catch(() => {});
const bgCache = new Map();
fetch('assets/bg/meta.json').then(r => r.ok ? r.json() : null).then(m => { BG = m; }).catch(() => {});
fetch('assets/props/walls.json').then(r => r.ok ? r.json() : []).then(w => { WALLS = w; }).catch(() => {});   // 성벽 조각 그림은 화면 가까이 올 때 불러옴 (조각이 수천 개)
// 성벽 조각은 칸마다 잘린 그림이라, 흐리게 하면 조각 가장자리가 비쳐 선이 생김 → 원본 그대로
const wallImg = x => img['w:' + x.img] || (load('w:' + x.img, 'assets/props/' + x.img), img['w:' + x.img]);
function bgChunk(i, j) {
  const k = i + ',' + j; let im = bgCache.get(k);
  // 손그림 도트 땅: 반 크기 그림을 2배 점으로 (흐리게 하지 않음)
  if (!im) { im = new Image(); im.src = `assets/bgpx/c_${i}_${j}.webp`; im.onerror = () => { im.bad = true; }; bgCache.set(k, im); }
  return im;
}

// ---------- 접속 ----------
let snapIv = 50, myId = null, map = null, state = null, prev = {}, lastStateAt = 0;
const view = { x: 0, y: 0 };
const fx = []; // 화면 효과
let enchantScroll = null;

function connect() { Net.connect(onMsg); }
const send = o => Net.send(o);
const cmd = c => {
  if (c.t === 'use' && state && state.self) { const it = state.self.bag.find(i => i.id === c.itemId); if (it && it.kind === 'potion') SFX.play('potion', { gap: 600 }); }
  send({ t: 'cmd', cmd: c });
};

$('btnLogin').onclick = () => send({ t: 'login', id: $('lid').value, pw: $('lpw').value });
$('btnReg').onclick = () => send({ t: 'register', id: $('lid').value, pw: $('lpw').value });
// ---------- 게임 알림창 (브라우저 기본 창 대신) ----------
// dlg({ title, text, ok, cancel, input, danger }) → Promise: 확인이면 true(입력칸이 있으면 적은 글), 취소면 false/null
function dlg(o) {
  return new Promise(res => {
    const box = $('dlg'), w = $('dlgWin');
    $('dlgTitle').textContent = o.title || '알림';
    $('dlgText').textContent = o.text || '';
    const inp = $('dlgInput'); inp.hidden = !o.input; inp.value = ''; inp.placeholder = (o.input && o.input.placeholder) || '';
    const ok = $('dlgOk'), no = $('dlgNo');
    ok.textContent = o.ok || '확인'; ok.classList.toggle('danger', !!o.danger);
    no.hidden = o.cancel === null; no.textContent = o.cancel || '취소';
    box.hidden = false; w.classList.remove('pop'); void w.offsetWidth; w.classList.add('pop');
    setTimeout(() => (o.input ? inp : ok).focus(), 30);
    const done = v => { box.hidden = true; document.removeEventListener('keydown', key, true); res(v); };
    const key = e => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); done(o.input ? null : false); } else if (e.key === 'Enter') { e.stopPropagation(); e.preventDefault(); ok.click(); } else e.stopPropagation(); };
    document.addEventListener('keydown', key, true);
    ok.onclick = () => done(o.input ? inp.value : true);
    no.onclick = () => done(o.input ? null : false);
    box.onmousedown = e => { if (e.target === box && o.cancel !== null) done(o.input ? null : false); };
  });
}
const ask = (text, opt = {}) => dlg({ title: opt.title || '확인', text, ok: opt.ok || '예', cancel: opt.cancel || '아니요', danger: opt.danger });
$('lpw').addEventListener('keydown', e => { if (e.key === 'Enter') $('btnLogin').click(); });

let isAdmin = false;
const WNAME = { shortsword: '숏소드', longsword: '롱소드', greatsword: '대검', axe: '도끼', spear: '창', bow: '활', crossbow: '석궁' };
let LCHAR = null;   // 로비에서의 내 캐릭터 (거래시장 설명에 씀)
function showLobby(c) {
  if (c) LCHAR = c;
  $('lobby').hidden = false; $('rmsg').textContent = '';
  if (c) $('mychar').textContent = `${myId} · Lv.${c.level} · ${(CLS[c.cls] || CLS.knight)[0]} · ${c.weapon ? WNAME[c.weapon] : '맨손'}`;
}
function renderRooms(list) {
  const html = list.length ? list.map(r => `<div class="room ${r.count >= r.max ? 'full' : ''} ${r.market ? 'mkroom' : ''}" data-n="${esc(r.name)}" data-l="${r.locked ? 1 : 0}"><span>${r.locked ? '🔒 ' : ''}${r.market ? '🏮 ' : ''}${esc(r.name)}${r.market ? ' <span class="hint">시작의 성 노점 거리</span>' : ''}${r.avg ? ` <span class="hint">평균 Lv${r.avg}</span>` : ''}</span><span class="ppl">${r.people.slice(0, 4).map(esc).join(', ')}${r.people.length > 4 ? ' 외' : ''}</span></div>`).join('')
    : '<div class="hint" style="padding:12px">열린 방이 없어요. 오른쪽에서 방을 만들어 보세요.</div>';
  const el = $('roomlist'); if (el.dataset.h === html) return; el.dataset.h = html; el.innerHTML = html;
  el.querySelectorAll('.room').forEach(d => d.onclick = () => {
    if (d.classList.contains('full')) return;
    if (d.dataset.l === '1' && !$('jpw').value) { $('rmsg').textContent = '잠긴 방이에요. 비밀번호를 적고 다시 눌러 주세요.'; $('jpw').focus(); return; }
    send({ t: 'joinRoom', name: d.dataset.n, pw: $('jpw').value });
  });
}
$('btnMake').onclick = () => send({ t: 'createRoom', name: $('rname').value, pw: $('rpw').value });
$('btnLeave').onclick = () => { document.querySelectorAll('#game .win').forEach(w => { w.hidden = true; }); send({ t: 'leaveRoom' }); };   // 나갈 때 설정 창 등 열린 창을 모두 닫음 (다음 방에 들어가도 안 떠 있게)
$('btnCharSel').onclick = () => { $('lobby').hidden = true; send({ t: 'charSelect' }); };

// ---------- 로비 거래시장 (모든 방이 함께 쓰는 시장) ----------
let MKT = null, mPick = null;
const mBusy = () => { $('mMsg').textContent = '처리하는 중…'; $('mMsg').className = ''; };
document.querySelectorAll('.ltabs span').forEach(el => el.onclick = () => {
  document.querySelectorAll('.ltabs span').forEach(x => x.classList.toggle('on', x === el));
  $('lt_rooms').hidden = el.dataset.lt !== 'rooms'; $('lt_market').hidden = el.dataset.lt !== 'market';
  $('lobby').classList.toggle('wide', el.dataset.lt === 'market');
  if (el.dataset.lt === 'market') { send({ t: 'market', op: 'list' }); send({ t: 'market', op: 'hot' }); }
});
function itemNameC(it) {
  if (!it) return '';
  const pl = it.plus ? `+${it.plus} ` : '';
  if (it.named) return pl + it.named;
  if (it.kind === 'weapon') return pl + ((DATA && DATA.weapons[it.type] && DATA.weapons[it.type].name) || WNAME[it.type] || it.type);
  if (it.kind === 'armor') return pl + ((DATA && DATA.armors[it.type] && DATA.armors[it.type].name) || it.type);
  if (it.kind === 'scroll') return (it.type === 'return' ? '귀환 주문서' : it.type === 'weapon' ? '무기 강화 주문서' : '갑옷 강화 주문서') + (it.count > 1 ? ` ${it.count}장` : '');
  if (it.kind === 'buff') return `${BUFF[it.type] ? BUFF[it.type][0] : it.type}의 스크롤 ${it.tier || 1}단계` + (it.count > 1 ? ` ${it.count}장` : '');
  if (it.kind === 'potion') return `${potName(it.type)} ${it.count || 1}개`;
  if (it.kind === 'arrows') return `화살 ${it.count || 1}개`;
  if (it.kind === 'book') { const k = bookSkill(it.type); return `능력의 고서(${k ? k.name : it.type})`; }
  return it.type;
}
// 거래시장: 왼쪽 종류 → 가운데 물건별 묶음(매물 수·최저가·7일 평균) → 누르면 그 물건의 매물 모두(싼 순)
const MTIP = new Map(); const mtip = it => { const k = 't' + MTIP.size; MTIP.set(k, it); return `data-mtip="${k}"`; };
const MSEEN = new Set(); let MFIRST = true, MSTAT = null, MCAT = 'all', MITEM = null, MFAIR = null;
const mKey = it => `${it.kind}:${it.type}:${it.plus || 0}:${it.tier || it.rarity || 0}`;
const MCATS = [['all', '전체'], ['weapon', '무기'], ['armor', '갑옷'], ['helmet', '투구'], ['shield', '방패'], ['boots', '신발'], ['cloak', '망토'], ['tf', '휘장'], ['book', '능력의 고서'], ['buff', '가호 스크롤'], ['etc', '기타']];
function mCat(kind, type) {
  if (kind === 'weapon') return 'weapon';
  if (kind === 'armor') { const a = DATA && DATA.armors[type]; if (!a) return 'armor'; if (a.tf) return 'tf'; return ['armor', 'helmet', 'shield', 'boots', 'cloak'].includes(a.slot) ? a.slot : 'armor'; }
  if (kind === 'book' || kind === 'buff') return kind;
  return 'etc';
}
const baseName = (kind, type) => kind === 'buff' ? `${BUFF[type] ? BUFF[type][0] : type}의 스크롤` : itemNameC({ kind, type, plus: 0, tier: 0, count: 1 }).replace(/ 1개$/, '');
const ago = t => { const s = (Date.now() - new Date(t)) / 1000; return s < 60 ? '방금' : s < 3600 ? `${Math.floor(s / 60)}분 전` : `${Math.floor(s / 3600)}시간 전`; };
const rarCol = it => it.set ? '#5ae0a0' : it.rarity && DATA && DATA.rarity ? DATA.rarity[it.rarity].color : 'inherit';
const optLine = it => it.opts && it.opts.length && DATA && DATA.opts ? `<div class="mopt">${it.opts.map(o => `${DATA.opts[o.k] ? DATA.opts[o.k].name : o.k} +${o.v}${DATA.opts[o.k] && DATA.opts[o.k].pct ? '%' : ''}`).join(' · ')}</div>` : '';
function renderMarket(m) {
  MKT = m; MTIP.clear();
  $('mGold').textContent = `내 금화 ${(m.gold || 0).toLocaleString()}`;
  $('mProc').textContent = m.proceeds ? `받을 판매 대금 ${m.proceeds.toLocaleString()}` : '';
  $('mClaim').hidden = !m.proceeds;
  const G = m.groups || [], total = G.reduce((a, g) => a + g.n, 0);
  $('mTotal').textContent = `매물 ${total.toLocaleString()}개 · 물건 ${G.length}가지`;
  // 왼쪽: 종류별 수
  const cnt = {}; for (const g of G) { const c = mCat(g.kind, g.type); cnt[c] = (cnt[c] || 0) + g.n; } cnt.all = total;
  $('mCats').innerHTML = MCATS.filter(([k]) => k === 'all' || cnt[k]).map(([k, n]) => `<div data-cat="${k}" class="${MCAT === k ? 'on' : ''}">${n}<span>${(cnt[k] || 0).toLocaleString()}</span></div>`).join('');
  $('mCats').querySelectorAll('[data-cat]').forEach(d => d.onclick = () => { MCAT = d.dataset.cat; MITEM = null; showGroups(); renderMarket(MKT); });
  // 가운데: 물건별 묶음
  const q = $('mFind').value.trim(), sort = $('mSort').value;
  let rows = G.filter(g => (MCAT === 'all' || mCat(g.kind, g.type) === MCAT) && (!q || baseName(g.kind, g.type).includes(q)));
  const S = { new: (a, b) => new Date(b.at) - new Date(a.at), n: (a, b) => b.n - a.n, low: (a, b) => a.low - b.low, high: (a, b) => b.low - a.low, name: (a, b) => baseName(a.kind, a.type).localeCompare(baseName(b.kind, b.type), 'ko') }[sort];
  rows.sort(S);
  $('mGroups').innerHTML = `<tr class="th"><td></td><td>물건</td><td>매물</td><td>최저가</td><td>7일 평균</td><td>최근</td></tr>` + (rows.length ? rows.map(g => {
    const key = `${g.kind}:${g.type}`, fresh = !MFIRST && !MSEEN.has(key + g.at); MSEEN.add(key + g.at);
    return `<tr data-g="${key}" class="${fresh ? 'new' : ''}" ${mtip({ ...g.sample, plus: 0, opts: null, rarity: 0, set: null, named: null })}><td><img src="${icon(g.sample)}" width="28" height="28"></td><td>${esc(baseName(g.kind, g.type))}<div class="mopt hint">${MCATS.find(c => c[0] === mCat(g.kind, g.type))[1]}</div></td><td>${g.n}</td><td class="p">${(+g.low).toLocaleString()}</td><td class="p dim">${g.avg7 ? (+g.avg7).toLocaleString() : '–'}</td><td class="s">${ago(g.at)}</td></tr>`;
  }).join('') : '<tr><td colspan="6" class="s" style="padding:14px">올라온 물건이 없어요</td></tr>');
  MFIRST = false;
  $('mGroups').querySelectorAll('tr[data-g]').forEach(tr => tr.onclick = () => { const [kind, type] = tr.dataset.g.split(':'); openItem(kind, type); });
  // 내가 올린 물건
  const mine = m.mine || [];
  $('mMineN').textContent = `${mine.length}/10`;
  $('mMine').innerHTML = mine.length ? mine.map(l => `<div class="mm" ${mtip(l.item)}><img src="${icon(l.item)}"><span style="color:${rarCol(l.item)}">${esc(itemNameC(l.item))}</span><b>${l.price.toLocaleString()}</b><button class="small" data-mc="${l.id}">내리기</button></div>`).join('') : '<div class="hint">올린 물건이 없어요</div>';
  $('mMine').querySelectorAll('[data-mc]').forEach(b => b.onclick = () => { mBusy(); send({ t: 'market', op: 'cancel', id: +b.dataset.mc }); });
  // 올릴 물건: 상점 물건(물약·화살·강화·귀환 주문서·1단계 스크롤)은 빼고
  const bag = (m.bag || []).filter(i => i.kind !== 'gold' && !['potion', 'arrows', 'scroll'].includes(i.kind) && !(i.kind === 'buff' && (i.tier || 1) <= 1));
  $('mBag').innerHTML = bag.length ? bag.map(i => slotHtml({ ...i, name: itemNameC(i) }, i.id === mPick ? 'sel' : '', `data-mp="${i.id}"`)).join('') : '<div class="hint">올릴 수 있는 물건이 없어요</div>';
  $('mBag').querySelectorAll('[data-mp]').forEach(el => el.onclick = () => { mPick = el.dataset.mp; const it = bag.find(i => i.id === mPick); $('mSel').innerHTML = `<span style="color:${rarCol(it)}">${esc(itemNameC(it))}</span>`; $('mFair').textContent = '추천 값을 찾는 중…'; $('mPrice').value = ''; MFAIR = null; send({ t: 'market', op: 'fair', itemId: mPick }); askStats(mKey(it)); renderMarket(MKT); });
  if (!bag.find(i => i.id === mPick)) { mPick = null; $('mSel').textContent = '물건을 고르세요'; $('mFair').textContent = ''; }
  if (m.msg) { $('mMsg').textContent = m.msg; $('mMsg').className = m.bad ? 'bad' : ''; if (!m.bad) { send({ t: 'market', op: 'hot' }); if (MSTAT) askStats(MSTAT); } }
  if (MITEM && m.op && m.op !== 'list') send({ t: 'market', op: 'item', kind: MITEM.kind, type: MITEM.type });
}
function showGroups() { $('mGroupsView').hidden = false; $('mItemView').hidden = true; }
function openItem(kind, type) {
  MITEM = { kind, type, list: null };
  $('mGroupsView').hidden = true; $('mItemView').hidden = false;
  $('mItemName').textContent = baseName(kind, type); $('mItemN').textContent = '불러오는 중…'; $('mTable').innerHTML = '';
  send({ t: 'market', op: 'item', kind, type });
  const g = (MKT.groups || []).find(x => x.kind === kind && x.type === type); if (g) askStats(mKey(g.sample));
}
function onMkItem(m) {
  if (!MITEM || m.kind !== MITEM.kind || m.type !== MITEM.type) return;
  const L = m.list; MITEM.list = L;
  $('mItemN').textContent = L.length ? `매물 ${L.length}개 · 싼 순서` : '';
  $('mTable').innerHTML = L.length ? L.map(l => `<tr data-mk="${mKey(l.item)}" ${mtip(l.item)} class="${l.seller === MKT.me ? 'mine' : ''}${MSTAT === mKey(l.item) ? ' pick' : ''}"><td><img src="${icon(l.item)}" width="28" height="28"></td><td><span style="color:${rarCol(l.item)}">${l.item.rarity && DATA && DATA.rarity ? `[${DATA.rarity[l.item.rarity].name}] ` : ''}${esc(itemNameC(l.item))}</span>${optLine(l.item)}</td><td class="p">${l.price.toLocaleString()} 금화</td><td class="s">${esc(l.seller)}<div class="hint">${ago(l.at)}</div></td><td>${l.seller === MKT.me ? `<button data-mc="${l.id}">내리기</button>` : `<button data-mb="${l.id}">사기</button>`}</td></tr>`).join('')
    : '<tr><td class="s" style="padding:14px">이 물건은 다 팔렸어요</td></tr>';
  $('mTable').querySelectorAll('[data-mb]').forEach(b => b.onclick = ev => { ev.stopPropagation(); const l = L.find(x => x.id == b.dataset.mb); if (l) ask(`${itemNameC(l.item)}을(를) 금화 ${l.price.toLocaleString()}개에 살까요?`, { title: '거래시장 구매', ok: '사기', cancel: '그만두기' }).then(y => { if (y) { mBusy(); send({ t: 'market', op: 'buy', id: +b.dataset.mb }); } }); });
  $('mTable').querySelectorAll('[data-mc]').forEach(b => b.onclick = ev => { ev.stopPropagation(); mBusy(); send({ t: 'market', op: 'cancel', id: +b.dataset.mc }); });
  $('mTable').querySelectorAll('tr[data-mk]').forEach(tr => tr.onclick = () => askStats(tr.dataset.mk));
}
function onMkFair(m) {
  if (m.itemId !== mPick || !m.r) return;
  MFAIR = m.r.fair;
  $('mFair').innerHTML = `추천 값 <b style="color:#f0c040">${(+m.r.fair).toLocaleString()}</b>${m.r.low ? ` · 같은 물건 최저가 ${(+m.r.low).toLocaleString()}` : ''}${m.r.n ? ` · 비슷한 매물 ${m.r.n}개` : ''}`;
  if (!$('mPrice').value) $('mPrice').value = m.r.fair;
}
$('mBack').onclick = () => { MITEM = null; showGroups(); };
$('mSort').onchange = () => MKT && renderMarket(MKT);
document.querySelectorAll('[data-pm]').forEach(b => b.onclick = () => { if (MFAIR) $('mPrice').value = Math.max(1, Math.round(MFAIR * +b.dataset.pm / 10) * 10); });
function askStats(key) {
  MSTAT = key; const [kind, type, plus, tier] = key.split(':');
  send({ t: 'market', op: 'stats', key, kind, type, plus: +plus, tier: +tier });
  document.querySelectorAll('#mTable tr').forEach(tr => tr.classList.toggle('pick', tr.dataset.mk === key));
}
function onMkStats(m) {
  if (m.op === 'hot') {
    const list = m.r || [];
    $('mHot').innerHTML = list.length ? list.map(h => { const it = { kind: h.kind, type: h.type, plus: h.plus, tier: h.tier, count: 1 }; return `<div data-hk="${mKey(it)}"><img src="${icon(it)}">${esc(itemNameC(it).replace(/ 1개$/, ''))}<span class="p">${(+h.avg).toLocaleString()}</span><span class="hint">${h.n}건</span></div>`; }).join('') : '<div class="hint">아직 거래 기록이 없어요</div>';
    $('mHot').querySelectorAll('[data-hk]').forEach(d => d.onclick = () => askStats(d.dataset.hk));
    return;
  }
  if (m.key !== MSTAT) return;
  const r = m.r || {}, [kind, type, plus, tier] = m.key.split(':'), it = { kind, type, plus: +plus, tier: +tier, count: 1 };
  $('mStatName').textContent = itemNameC(it).replace(/ 1개$/, '') + ((kind === 'potion' || kind === 'arrows') ? ' (하나당 값)' : '');
  const S = r.sales || [], c = $('mChart'), x = c.getContext('2d'), W = c.width, H = c.height;
  x.clearRect(0, 0, W, H); x.font = '11px serif'; x.fillStyle = '#7a6a50';
  if (S.length < 1) { x.textAlign = 'center'; x.fillText('아직 거래 기록이 없어요', W / 2, H / 2); }
  else {
    const ps = S.map(p => p.p), lo = Math.min(...ps), hi = Math.max(...ps), pad = (hi - lo) * 0.15 || hi * 0.2 || 1, y0 = lo - pad, y1 = hi + pad;
    const X = i => 34 + (W - 44) * (S.length === 1 ? 0.5 : i / (S.length - 1)), Y = v => H - 18 - (H - 30) * (v - y0) / (y1 - y0);
    x.strokeStyle = '#2a2218'; x.lineWidth = 1; x.textAlign = 'right';
    for (let k = 0; k <= 3; k++) { const v = y0 + (y1 - y0) * k / 3, yy = Y(v); x.beginPath(); x.moveTo(34, yy); x.lineTo(W - 6, yy); x.stroke(); x.fillText(Math.round(v).toLocaleString(), 31, yy + 4); }
    const gr = x.createLinearGradient(0, 8, 0, H - 18); gr.addColorStop(0, 'rgba(240,192,64,0.35)'); gr.addColorStop(1, 'rgba(240,192,64,0)');
    x.beginPath(); S.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](X(i), Y(p.p))); x.lineTo(X(S.length - 1), H - 18); x.lineTo(X(0), H - 18); x.closePath(); x.fillStyle = gr; x.fill();
    x.beginPath(); S.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](X(i), Y(p.p))); x.strokeStyle = '#f0c040'; x.lineWidth = 2; x.stroke();
    x.fillStyle = '#ffe08a'; S.forEach((p, i) => { x.beginPath(); x.arc(X(i), Y(p.p), 2.2, 0, 7); x.fill(); });
    x.fillStyle = '#7a6a50'; x.textAlign = 'left'; const d = t => { const D = new Date(t * 1000); return `${D.getMonth() + 1}/${D.getDate()}`; };
    x.fillText(d(S[0].t), 34, H - 4); x.textAlign = 'right'; x.fillText(d(S[S.length - 1].t), W - 6, H - 4);
  }
  const f = v => v == null ? '–' : (+v).toLocaleString(), last = r.last, avg = r.avg7;
  const diff = last != null && avg ? Math.round((last - avg) / avg * 100) : null;
  $('mStatNums').innerHTML = `<span>최근 거래가</span><b>${f(last)}${diff != null && diff !== 0 ? ` <span class="${diff > 0 ? 'up' : 'down'}">${diff > 0 ? '▲' : '▼'}${Math.abs(diff)}%</span>` : ''}</b>
    <span>7일 평균</span><b>${f(avg)}</b><span>7일 최저 · 최고</span><b>${f(r.min7)} · ${f(r.max7)}</b><span>7일 거래 수</span><b>${f(r.n7 || 0)}건</b>
    <span>지금 가장 싼 매물</span><b>${f(r.lowNow)}</b><span>올라온 매물</span><b>${f(r.listed || 0)}개</b>`;
}
$('mFind').oninput = () => { if (MKT) { if (MITEM) { MITEM = null; showGroups(); } renderMarket(MKT); } };
$('mClaim').onclick = () => { mBusy(); send({ t: 'market', op: 'claim' }); };
$('mPost').onclick = () => { const p = Math.floor(+$('mPrice').value); if (!mPick) { $('mMsg').textContent = '올릴 물건을 먼저 고르세요'; return; } if (!(p >= 1)) { $('mMsg').textContent = '값을 적어 주세요'; return; } mBusy(); send({ t: 'market', op: 'post', itemId: mPick, price: p }); $('mPrice').value = ''; };
setInterval(() => { if (!$('lobby').hidden && !$('lt_market').hidden) { send({ t: 'market', op: 'list' }); if (MITEM) send({ t: 'market', op: 'item', kind: MITEM.kind, type: MITEM.type }); } }, 8000);   // 알림을 놓쳐도 6초마다 맞춤

// ---------- 캐릭터 선택 (칸 3개) ----------
const CLS = { knight: ['기사', '단단한 판금 갑옷. 방어가 좋고 고르게 강해요.'], warrior: ['전사', '두꺼운 몸과 큰 힘. 체력과 공격이 높지만 방어가 약해요.'], archer: ['궁수', '가볍고 빨라요. 활·석궁 피해가 크고 이동이 빨라요.'], paladin: ['성기사', '신의 축복. 가호가 오래가고 체력이 빨리 차올라요.'], rogue: ['도적', '검은 옷과 두건. 빠르고, 가끔 두 배 피해(치명타)를 줘요.'], lancer: ['창기병', '긴 창과 방패. 창을 들면 더 멀리·세게 찌르고 방어가 좋아요.'], berserker: ['광전사', '갑옷 없이 문신. 체력이 낮을수록 공격이 세져요.'] };
let SLOTS = [], pickSlot = -1, pvTimer = null, pvDir = 0;
function charSum(c) { c = c || {}; return { level: c.level || 1, cls: c.cls || 'knight', gender: c.gender || 'm', weapon: wBase((c.equip && c.equip.weapon && c.equip.weapon.type) || c.startWeapon) }; }
// 등급 붙은 무기(longsword_t2 등)도 그림은 바탕 무기 것을 씀
function wBase(t) { if (!t) return 'longsword'; const d = DATA && DATA.weapons && DATA.weapons[t]; return (d && d.base) || t.replace(/_t\d+$/, ''); }
// 캐릭터 고르는 화면용 미리보기: 직업·성별마다 한 장(서 있는 모습 8방향 × 무기 7종)을 미리 받아 둠 → 직업을 바꿔도 바로 뜸
const PV_W = ['shortsword', 'longsword', 'greatsword', 'axe', 'spear', 'bow', 'crossbow'], PV = {};
const PVX = {};   // 손그림 도트 미리보기 묶음 (칸 108, 가로 8방향 × 세로 무기 7종)
function preloadPv() { for (const s of CHARSETS) if (!PVX[s] && !s.startsWith('tf_') && Object.keys(PXCHAR).some(k => k.startsWith(s + '/'))) { PVX[s] = new Image(); PVX[s].onload = () => { if (!$('charmake').hidden) mkRender(); }; PVX[s].src = `assets/chars/pv/${s}_px.png?v=${window.WDV || ''}`; }
  for (const s of CHARSETS) if (!PV[s] && !s.startsWith('tf_')) { PV[s] = new Image(); PV[s].onload = () => { if (!$('charmake').hidden) mkRender(); }; PV[s].src = `assets/chars/pv/${s}.webp`; } }
function drawFig(cv, sum, dir, scale = 1) {
  const x = cv.getContext('2d');
  const set = setOf(sum.cls, sum.gender), sh = set && PV[set], row = PV_W.indexOf(sum.weapon);
  const im = ok(sh) && row >= 0 ? null : kimg(sum.weapon, 'idle', dir, sum.cls, sum.gender);
  if (!(ok(sh) && row >= 0) && !ok(im)) { if (set) preloadPv(); return; }   // 아직 안 받았으면 앞 그림을 그대로 둠
  x.clearRect(0, 0, cv.width, cv.height);
  const S = 215 * scale, tint = tintOf(sum.cls, sum.gender);
  const px = set && PXCHAR[`${set}/${sum.weapon}`], pvx = set && PVX[set];
  if (px && ok(pvx) && row >= 0) {   // 손그림 도트: 점이 또렷하게 정수 배로
    const k = Math.max(1, Math.round(2 * scale)), Sx = px.s * k;
    x.fillStyle = 'rgba(0,0,0,0.45)'; x.beginPath(); x.ellipse(cv.width / 2, cv.height - 28 * scale, 34 * scale, 11 * scale, 0, 0, 7); x.fill();
    x.imageSmoothingEnabled = false;
    x.drawImage(pvx, dir * px.s, row * px.s, px.s, px.s, Math.round(cv.width / 2 - px.cx * k), Math.round(cv.height - 28 * scale - px.foot * k), Sx, Sx);
    x.imageSmoothingEnabled = true; return;
  }
  x.fillStyle = 'rgba(0,0,0,0.45)'; x.beginPath(); x.ellipse(cv.width / 2, cv.height - 28 * scale, 34 * scale, 11 * scale, 0, 0, 7); x.fill();
  if (tint) x.filter = tint;
  if (im) x.drawImage(im, cv.width / 2 - S / 2, cv.height - 28 * scale - 157 * scale, S, S);
  else x.drawImage(sh, dir * 160, row * 160, 160, 160, cv.width / 2 - S / 2, cv.height - 28 * scale - 157 * scale, S, S);
  x.filter = 'none';
}
function showCharSel(list, made) {
  SLOTS = list || []; $('charsel').hidden = false; $('cmsg').textContent = '';
  if (made != null) pickSlot = made; else if (!SLOTS.find(c => c.slot === pickSlot)) pickSlot = SLOTS.length ? SLOTS[0].slot : -1;
  const box = $('slots'); box.innerHTML = '';
  for (let i = 0; i < 3; i++) {
    const c = SLOTS.find(x => x.slot === i), d = document.createElement('div');
    if (!c) { d.className = 'slot empty'; d.innerHTML = '<div><b>＋</b>새 캐릭터 만들기</div>'; d.onclick = () => openMake(i); }
    else {
      const sm = charSum(c.char); d.className = 'slot' + (i === pickSlot ? ' on' : '');
      d.innerHTML = `<canvas width="230" height="270"></canvas><div class="nm">${esc(c.name)}</div><div class="inf">Lv.${sm.level} · ${CLS[sm.cls][0]} · ${sm.gender === 'f' ? '여' : '남'} · ${WNAME[sm.weapon] || ''}</div>`;
      d.onclick = () => { pickSlot = i; showCharSel(SLOTS); };
      d.ondblclick = () => send({ t: 'charPick', slot: i });
      d.sum = sm;
    }
    box.appendChild(d);
  }
  $('btnStart').disabled = $('btnDelChar').disabled = pickSlot < 0;
  clearInterval(pvTimer); pvDir = 0;
  const tick = () => { [...box.children].forEach((d, i) => { const cv = d.querySelector('canvas'); if (cv) drawFig(cv, d.sum, i === pickSlot ? pvDir : 0, 1.4); }); };
  tick(); pvTimer = setInterval(() => { if ($('charsel').hidden) return clearInterval(pvTimer); pvDir = (pvDir + 1) % 8; tick(); }, 650);
  setTimeout(tick, 400); setTimeout(tick, 1200);
}
$('btnStart').onclick = () => { if (pickSlot >= 0) send({ t: 'charPick', slot: pickSlot }); };
$('btnDelChar').onclick = async () => {
  const c = SLOTS.find(x => x.slot === pickSlot); if (!c) return;
  const n = await dlg({ title: '캐릭터 지우기', text: `정말 지울까요? 지우면 되돌릴 수 없어요.\n지우려면 캐릭터 이름 "${c.name}"을(를) 똑같이 적어 주세요.`, input: { placeholder: c.name }, ok: '지우기', danger: true });
  if (n === c.name) send({ t: 'charDelete', slot: pickSlot, name: c.name }); else if (n != null) $('cmsg').textContent = '이름이 맞지 않아서 지우지 않았어요';
};
$('btnLogout').onclick = () => location.reload();
// 새 캐릭터 만들기
const MK = { slot: 0, cls: 'knight', gender: 'm', weapon: 'longsword', dir: 0 };
function openMake(slot) {
  MK.slot = slot; $('charsel').hidden = true; $('charmake').hidden = false; $('mkMsg').textContent = ''; $('mkName').value = '';
  $('mkCls').innerHTML = Object.entries(CLS).map(([k, v]) => `<span data-c="${k}">${v[0]}</span>`).join('');
  $('mkWpn').innerHTML = Object.entries(WNAME).map(([k, v]) => `<span data-w="${k}">${v}</span>`).join('');
  $('mkCls').querySelectorAll('span').forEach(el => el.onclick = () => { MK.cls = el.dataset.c; mkRender(); });
  $('mkWpn').querySelectorAll('span').forEach(el => el.onclick = () => { MK.weapon = el.dataset.w; mkRender(); });
  $('mkGen').querySelectorAll('span').forEach(el => el.onclick = () => { MK.gender = el.dataset.g; mkRender(); });
  mkRender(); setTimeout(mkRender, 500); $('mkName').focus();
  clearInterval(MK.t); MK.t = setInterval(() => { if ($('charmake').hidden) return clearInterval(MK.t); MK.dir = (MK.dir + 1) % 8; mkRender(); }, 700);
}
function mkRender() {
  $('mkCls').querySelectorAll('span').forEach(el => el.classList.toggle('on', el.dataset.c === MK.cls));
  $('mkWpn').querySelectorAll('span').forEach(el => el.classList.toggle('on', el.dataset.w === MK.weapon));
  $('mkGen').querySelectorAll('span').forEach(el => el.classList.toggle('on', el.dataset.g === MK.gender));
  $('mkDesc').textContent = CLS[MK.cls][1];
  mkStats();
  drawFig($('mkCv'), { cls: MK.cls, gender: MK.gender, weapon: MK.weapon }, MK.dir, 1.7);
}
// 직업 능력치: 보통(가운데 눈금) 기준으로 얼마나 오르고 내리는지 막대와 숫자로
function mkStats() {
  const el = $('mkStats'); if (!DATA || !DATA.classes) { el.innerHTML = ''; setTimeout(() => !$('charmake').hidden && mkStats(), 300); return; }
  const k = DATA.classes[MK.cls], w = DATA.weapons[MK.weapon];
  const pct = v => `${v > 0 ? '+' : ''}${Math.round(v)}%`, num = v => `${v > 0 ? '+' : ''}${v}`;
  const rows = [
    ['체력', (k.hp - 1) * 100, 30, pct((k.hp - 1) * 100), `처음 ${Math.floor(62 * k.hp)}`],
    ['방어', k.ac, 3, num(k.ac), ''],
    ['공격', k.atk, 3, num(k.atk), '때릴 때 피해'],
    ['활·석궁', k.ranged, 3, num(k.ranged), '활·석궁 피해'],
    ['이동 속도', (k.speed - 1) * 100, 15, pct((k.speed - 1) * 100), ''],
    ['체력 회복', k.regen * 10, 6, k.regen ? `+${k.regen}/초` : '0', '1초에 차는 체력'],
    ['가호 시간', (k.buff - 1) * 100, 50, pct((k.buff - 1) * 100), ''],
  ];
  const bar = (v, max) => { const r = Math.max(-1, Math.min(1, v / max)) * 50; return `<span class="sb"><i class="${v > 0 ? 'up' : v < 0 ? 'dn' : ''}" style="${r >= 0 ? `left:50%;width:${r}%` : `left:${50 + r}%;width:${-r}%`}"></i></span>`; };
  const sp = k.crit ? `치명타: ${Math.round(k.crit * 100)}% 확률로 두 배 피해` : k.spear ? `창을 들면 피해 +${k.spear}, 거리 +1칸` : k.rage ? `체력이 줄수록 공격이 세짐 (최대 +${Math.round(k.rage * 100)}%)` : '';
  el.innerHTML = `<table>${rows.map(([n, v, m, t, h]) => `<tr><td class="n">${n}</td><td>${bar(v, m)}</td><td class="v ${v > 0 ? 'up' : v < 0 ? 'dn' : ''}">${v > 0 ? '▲ ' : v < 0 ? '▼ ' : ''}${t}</td><td class="h">${h}</td></tr>`).join('')}</table>`
    + (sp ? `<div class="sp">★ ${sp}</div>` : '')
    + (w ? `<div class="wp">${w.name}: 피해 ${w.dmg[0]}~${w.dmg[1]} · 거리 ${w.range}칸 · ${(w.cooldownMs / 1000).toFixed(1)}초마다${w.twoHanded ? ' · 두 손' : ''}${w.ammo ? ' · 화살 필요' : ''}</div>` : '')
    + '<div class="hint">가운데 눈금이 보통이에요. 초록은 오르고 빨강은 내려가요.</div>';
}
$('mkL').onclick = () => { MK.dir = (MK.dir + 7) % 8; mkRender(); };
$('mkR').onclick = () => { MK.dir = (MK.dir + 1) % 8; mkRender(); };
$('mkCancel').onclick = () => { $('charmake').hidden = true; showCharSel(SLOTS); };
$('mkOk').onclick = () => { const n = $('mkName').value.trim(); if (n.length < 2) { $('mkMsg').textContent = '이름을 2자 이상 적어 주세요'; return; } send({ t: 'charCreate', slot: MK.slot, name: n, cls: MK.cls, gender: MK.gender, weapon: MK.weapon }); };
$('mkName').onkeydown = e => { if (e.key === 'Enter') $('mkOk').click(); };
function onMsg(m) {
  if (m.t === 'error') { if (!myId) $('lmsg').textContent = m.text; else if (!$('lobby').hidden) $('rmsg').textContent = m.text; else log(m.text, 'bad'); }
  else if (m.t === 'registered') { $('lmsg').textContent = '가입 완료! 이제 접속을 눌러 주세요.'; }
  else if (m.t === 'kicked') { dlg({ title: m.soft ? '다른 곳에서 접속했어요' : '접속이 끊겼어요', text: m.text, cancel: null }); }
  else if (m.t === 'chars') { $('game').hidden = true; state = null; $('login').hidden = true; $('lobby').hidden = true; $('charmake').hidden = true; showCharSel(m.list, m.made); }
  else if (m.t === 'mkerror') $('mkMsg').textContent = m.text;
  else if (m.t === 'market') renderMarket(m);
  else if (m.t === 'clanRes') onClanRes(m);
  else if (m.t === 'mkStats') onMkStats(m);
  else if (m.t === 'mkItem') onMkItem(m);
  else if (m.t === 'mkFair') onMkFair(m);
  else if (m.t === 'mkPing') { if (!$('lobby').hidden && !$('lt_market').hidden) { send({ t: 'market', op: 'list' }); if (MITEM) send({ t: 'market', op: 'item', kind: MITEM.kind, type: MITEM.type }); send({ t: 'market', op: 'hot' }); if (MSTAT) askStats(MSTAT); } }
  else if (m.t === 'cerror') $('cmsg').textContent = m.text;
  else if (m.t === 'uiPrefs') { pullPrefs(m.id, m.ui); }
  else if (m.t === 'welcome') {
    $('charsel').hidden = true;
    myId = m.id; isAdmin = m.admin; $('login').hidden = true; showLobby(m.char);
  } else if (m.t === 'rooms') { renderRooms(m.rooms); if (m.online) $('online').textContent = `지금 접속 중 ${m.online.toLocaleString()}명`; }
  else if (m.t === 'joined') {
    $('lobby').hidden = true; $('game').hidden = false; state = null; prev = {}; $('log').innerHTML = '';
    document.querySelectorAll('#game .win').forEach(w => { w.hidden = true; });   // 새 방에 들어오면 열려 있던 창(설정 등)은 닫힌 채로 시작
    log(`[${esc(m.room)}] 방에 들어왔습니다.`, 'good');
    if (isAdmin) log('관리자 명령: /비번 아이디 새비번 · /삭제 아이디 · /목록', 'info');
    resize();
  } else if (m.t === 'left') { $('game').hidden = true; state = null; showLobby(m.char); }
  else if (m.t === 'state') onState(m.s);
  else if (m.t === 'note') { if (!$('game').hidden) log(esc(m.text), m.type || 'info'); else if (!$('lobby').hidden) $('rmsg').textContent = m.text; else if (!myId) $('lmsg').textContent = m.text; }
}

async function loadMap() {
  const meta = await (await fetch('map.json')).json();
  const buf = new Uint8Array(await (await fetch('map.bin')).arrayBuffer());
  const reg = new Uint8Array(await (await fetch('regions.bin')).arrayBuffer());
  map = { ...meta, tiles: buf, regions: reg };
}

// ---------- 상태 받기 ----------
function onState(s) {
  const nowT = performance.now(); if (lastStateAt) snapIv = snapIv * 0.8 + Math.max(40, Math.min(250, nowT - lastStateAt)) * 0.2;
  state = s; lastStateAt = nowT;
  // 움직임 기록: 받은 시각과 자리를 몇 개 쌓아 두고, 조금 지난 시각을 그 사이로 이어 그림 (받는 간격이 들쭉날쭉해도 뚝뚝 끊기지 않게)
  const seen = new Set();
  for (const e of [...s.players, ...s.monsters]) {
    seen.add(e.id); const h = TRAIL[e.id] || (TRAIL[e.id] = []);
    h.push({ t: nowT, x: e.x, y: e.y }); if (h.length > 8) h.shift();
  }
  for (const k in TRAIL) if (!seen.has(k)) delete TRAIL[k];
  for (const e of s.events || []) {
    if (e.type === 'chat') log(`<b>${esc(e.from)}</b>: ${esc(e.text)}`, 'chat', true);
    else if (e.type === 'whisper') log(e.to ? `[귓속말 → ${esc(e.to)}] ${esc(e.text)}` : `[귓속말 ${esc(e.from)}] ${esc(e.text)}`, 'whisper', true);
    else if (e.type === 'fx') addFx(e);
    else if (e.type === 'clanchat') log(`<b style="color:#9be37a">[혈맹] ${esc(e.from)}</b>: ${esc(e.text)}`, 'clan', true);
    else if (e.type === 'clanReq') send({ t: 'clanRpc', op: e.op, name: e.name });
    else if (e.type === 'ranking') { rankList = e.list; if (npcOpen) renderNpc(true); }
    else {
      log(esc(e.text), e.type);
      soundText(e.text, e.type);
      if (/강화되었습니다/.test(e.text)) toast(e.text.replace(/이\(가\).*/, '') + ' 강화 성공!', '');
      else if (/사라졌습니다/.test(e.text) && e.type === 'bad') toast('강화 실패… 장비가 사라졌습니다', 'bad');
    }
  }
  ui();
}
function soundText(t, type) {
  if (/강화되었습니다/.test(t)) SFX.play('enchant_ok', { jitter: 0 });
  else if (/잠시 빛나다 꺼졌습니다/.test(t)) SFX.play('enchant_fail', { vol: 0.45, rate: 1.3 });
  else if (/사라졌습니다\.\.\./.test(t)) { SFX.play('enchant_fail', { jitter: 0 }); SFX.play('hit_metal', { rate: 0.6, vol: 0.6 }); }
  else if (/몸을 감쌉니다|축복으로/.test(t)) SFX.play('buff', { jitter: 0 });
  else if (/순간이동했습니다/.test(t)) SFX.play('teleport', { jitter: 0 });
  else if (/주웠습니다/.test(t)) SFX.play('pickup', { vol: 0.6, gap: 120 });
  else if (/레벨이 올랐습니다/.test(t)) SFX.play('levelup', { jitter: 0, gap: 300 });
  else if (/신전에서 다시 깨어났습니다/.test(t)) SFX.play('buff', { vol: 0.5, jitter: 0 });
}
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function log(html, cls = 'self', raw = false) {
  const d = document.createElement('div'); d.className = cls; d.innerHTML = raw ? html : html;
  d.dataset.c = { chat: 'chat', clan: 'chat', whisper: 'whisper', kill: 'fight', bad: 'fight' }[cls] || 'sys';
  if (typeof chatFilter !== 'undefined' && chatFilter !== 'all' && d.dataset.c !== chatFilter) d.style.display = 'none';
  const L = $('log'); L.appendChild(d); while (L.children.length > 200) L.firstChild.remove(); L.scrollTop = L.scrollHeight;
}
// ---------- 타격 손맛 ----------
let NIGHT = 0;   // 0=낮 1=한밤 (명암 깊게 하기를 밤엔 끄려고)
const HIT = {};            // 맞은 대상 id → { t, dx, dy, heavy }
const parts2 = [];         // 튀는 파편
let hitStopUntil = 0;
const MAT = {};            // 괴물 종류 → 파편 재질
for (const k of ['skeleton', 'skel_archer', 'ice_skeleton', 'lich']) MAT[k] = 'bone';
for (const k of ['sand_golem', 'moss_golem', 'sand_giant', 'treant']) MAT[k] = 'stone';
for (const k of ['lava_golem', 'fire_giant', 'magma_worm', 'fire_bat', 'fire_imp', 'salamander', 'hellhound']) MAT[k] = 'ember';
for (const k of ['ghost', 'bog_wraith', 'ice_wisp']) MAT[k] = 'mist';
for (const k of ['mb_golem_lord', 'wb_volcano', 'mb_demon_general']) MAT[k] = 'ember'; for (const k of ['wb_desert', 'wb_forest']) MAT[k] = 'stone'; for (const k of ['wb_coast', 'wb_grave', 'wb_snow']) MAT[k] = 'mist'; MAT.wb_grave = 'bone'; MAT.mb_mummy_king = 'bone';
for (const k of ['crab', 'scorpion', 'giant_scorpion', 'spider', 'spider_queen']) MAT[k] = 'ichor';
const HEAVY = { greatsword: 1, axe: 1 };
function impact(e, t) {
  const tgt = findEnt(e.to), src = findEnt(e.from);
  const isMe = state && e.from === state.me;
  let dx = 0, dy = 1;
  if (tgt && src) { const a = toScreen(src.x, src.y), b = toScreen(tgt.x, tgt.y); const L = Math.hypot(b.x - a.x, b.y - a.y) || 1; dx = (b.x - a.x) / L; dy = (b.y - a.y) / L; }
  const heavy = (src && HEAVY[src.weapon]) || e.dmg >= 18;
  if (tgt) HIT[tgt.id] = { t, dx, dy, heavy };
  // 변신한 사람의 공격: 변신마다 다른 맞는 순간 효과
  if (src && src.tf && TFS[src.tf]) {
    fx.push({ k: 'tfhit', tf: src.tf, x: e.x, y: e.y, t, dx, dy });
    if (PCOL['tf_' + src.tf]) for (let i = 0, nP = src.tf === 'stars' ? 4 : 16; i < nP; i++) { const a = Math.atan2(dy, dx) + (Math.random() - 0.5) * 2.6, v = 2 + Math.random() * 5; parts2.push({ x: e.x, y: e.y, t, ox: 0, oy: -40 - Math.random() * 20, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 3 - Math.random() * 2, mat: 'tf_' + src.tf, s: 2 + Math.random() * 2.5, glow: 1 }); }
    if (src.tf === 'rock' || src.tf === 'ember') { const me = myEnt(); if (me && Math.hypot(me.x - e.x, me.y - e.y) < 14) { SHK.amp = src.tf === 'rock' ? 9 : 6; SHK.until = t + 280; } }
  }
  // 파편
  const mat = tgt && tgt.id.startsWith('p:') ? 'spark' : (tgt && MAT[tgt.type]) || 'blood';
  const n = heavy ? 22 : 13;
  for (let i = 0; i < n; i++) {
    const a = Math.atan2(dy, dx) + (Math.random() - 0.5) * 1.6, v = 1.5 + Math.random() * (heavy ? 5 : 3.5);
    parts2.push({ x: e.x, y: e.y, t, ox: 0, oy: -38 - Math.random() * 18, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2.5 - Math.random() * 2, mat, s: 1.5 + Math.random() * (mat === 'stone' ? 3 : 2.2) });
  }
  if (isMe) {
    if (heavy) { hitStopUntil = t + 70; SHK.amp = 6; SHK.until = t + 220; }   // 센 공격일 때만 멈칫 (보통 공격은 멈추지 않음)
  } else if (state && e.to === state.me) { SHK.amp = 4; SHK.until = t + 160; }
}
const PCOL = { blood: ['#7a0a06', '#b01810', '#4a0402'], bone: ['#d8d0b8', '#a8a090', '#efe8d0'], stone: ['#7a7060', '#a09480', '#4a4438'],
  ember: ['#ff9a30', '#ffd060', '#c03010'], mist: ['#a8c8e8', '#d8ecff', '#7090b8'], ichor: ['#4a6a10', '#7a9a20', '#2a3a08'], spark: ['#fff0b0', '#ffc860', '#ffffff'] };
Object.assign(PCOL, { tf_wolf: ['#fff0d8', '#c9a46a', '#ff3a2a'], tf_edge: ['#7fffd0', '#d8fff0', '#30c090'], tf_crescent: ['#ff2030', '#ff8090', '#7a0010'], tf_rock: ['#7a6a52', '#b8a888', '#e8d8b0'],
  tf_isle: ['#9ff0e8', '#40d0c0', '#ffffff'], tf_ice: ['#d8f4ff', '#7fd0ff', '#ffffff'], tf_stars: ['#ffe08a', '#fff6d0', '#ffb030'], tf_ember: ['#ffd060', '#ff7a10', '#c03010'], tf_drum: ['#dfe6f0', '#ffffff', '#9fb0c8'] });
function drawParts2(now) {
  for (let i = parts2.length - 1; i >= 0; i--) {
    const q = parts2[i], age = now - q.t; if (age < 0) continue;
    if (age > 650) { parts2.splice(i, 1); continue; }
    const k = age / 16; const s = toScreen(q.x, q.y);
    const x = s.x + q.vx * k, y = s.y + q.oy + q.vy * k + 0.12 * k * k;
    const groundY = s.y + 2; const yy = Math.min(y, groundY);
    const c = PCOL[q.mat][i % 3];
    g.globalAlpha = Math.max(0, 1 - age / 650) * (q.mat === 'mist' ? 0.5 : 1);
    if (q.mat === 'ember' || q.mat === 'spark' || (q.glow && q.mat !== 'tf_rock')) g.globalCompositeOperation = 'lighter';
    g.fillStyle = c; g.fillRect(x - q.s / 2, yy - q.s / 2, q.s, q.mat === 'blood' && yy >= groundY ? q.s * 0.5 : q.s);
    g.globalCompositeOperation = 'source-over';
  }
  g.globalAlpha = 1;
}
// 맞은 대상: 번쩍임(0~1). 밀려나는 움직임은 뺌
function hitState(id, now) {
  const h = HIT[id]; if (!h) return null; const age = now - h.t;
  if (age < 0) return null; if (age > 260) { delete HIT[id]; return null; }
  return { ox: 0, oy: 0, flash: Math.max(0, 1 - age / 120) };   // 맞아도 자리에서 밀려나지 않음 (하얗게 번쩍이기만)
}
// 칼 궤적: 공격 2~5장 사이에 앞쪽으로 휘는 빛 (방향 d: 0 아래 · 1 왼아래 … 그림 속 바라보는 쪽 = 화면 각도 90 - 45×d)
const MELEE_ARC = { longsword: [-150, 25, 78], shortsword: [-80, 40, 58], greatsword: [-170, 40, 95], axe: [-140, 10, 80] };
function drawSlash(e, sx, cy) {
  const w = e.weapon || 'longsword'; if (e.anim < 150 || e.anim > 420) return;
  const th = (90 - 45 * e.dir) * Math.PI / 180;
  if (w === 'spear') {   // 곧게 찌르는 빛줄기
    const u = Math.min(1, (e.anim - 150) / 120), fade = 1 - Math.max(0, (e.anim - 270) / 150);
    const L = 30 + 80 * u, x0 = sx + Math.cos(th) * 20, y0 = cy + Math.sin(th) * 10 + 20;
    const gr = g.createLinearGradient(x0, y0, x0 + Math.cos(th) * L, y0 + Math.sin(th) * L * 0.5);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, `rgba(255,246,220,${0.8 * fade})`);
    g.globalCompositeOperation = 'lighter'; g.strokeStyle = gr; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + Math.cos(th) * L, y0 + Math.sin(th) * L * 0.5); g.stroke(); g.globalCompositeOperation = 'source-over';
    return;
  }
  const arc = MELEE_ARC[w]; if (!arc) return;
  const [a0d, a1d, R] = arc, u = Math.min(1, (e.anim - 150) / 180), fade = 1 - Math.max(0, (e.anim - 300) / 120);
  const side = Math.cos(th) >= 0 ? 1 : -1;                     // 화면 왼쪽을 볼 땐 반대로 휘게
  const a0 = th + side * a0d * Math.PI / 180, a1 = th + side * a1d * Math.PI / 180, cur = a0 + (a1 - a0) * u;
  g.save(); g.translate(sx, cy + 18); g.scale(1, 0.62); g.globalCompositeOperation = 'lighter';
  const N = 14;
  for (let i = 0; i < N; i++) {
    const f0 = a0 + (cur - a0) * (i / N), f1 = a0 + (cur - a0) * ((i + 1) / N), k = (i + 1) / N;
    g.strokeStyle = `rgba(255,${230 + 20 * k | 0},${190 + 60 * k | 0},${0.55 * k * k * fade})`; g.lineWidth = 2 + 9 * k * k;
    g.beginPath(); g.arc(0, 0, R, Math.min(f0, f1), Math.max(f0, f1)); g.stroke();
  }
  g.restore(); g.globalCompositeOperation = 'source-over';
}
function addFx(e) {
  const t = performance.now();
  if (e.kind === 'hit' || e.kind === 'arrow') {
    const delay = e.kind === 'hit' && String(e.from || '').startsWith('p:') ? 200 : e.kind === 'arrow' ? 230 : 0;
    const mine = !!state && e.from === state.me, onMe = !!state && e.to === state.me;
    fx.push({ k: 'dmg', x: e.x, y: e.y, v: e.dmg, t: t + delay, mine, onMe, big: e.dmg >= 18 });
    if (delay) setTimeout(() => impact(e, performance.now()), delay); else impact(e, t);
    soundAttack(e, delay);
    if (e.kind === 'arrow') { const a = findEnt(e.from); if (a) fx.push({ k: 'arrow', tf: a.tf || null, x0: a.x, y0: a.y, x1: e.x, y1: e.y, t: t + (String(e.from).startsWith('p:') ? 200 : 0) }); }
  } else if (e.kind === 'skill') {
    const VV = SKVFX[e.sk];
    if (VV) { const at = VV[0][1], cx = at === 'self' ? e.x : at === 'target' ? (e.tx ?? e.x) : (e.cx ?? e.tx ?? e.x), cy = at === 'self' ? e.y : at === 'target' ? (e.ty ?? e.y) : (e.cy ?? e.ty ?? e.y); playVfxSet(VV, cx, cy); }
    else fx.push({ ...e, type: e.st, k: 'skill', t });
    const me = myEnt(), near = me && Math.hypot(me.x - e.x, me.y - e.y) < 14;
    if (e.st === 'aoe' || e.st === 'rain' || e.st === 'dash' || (e.st === 'strike' && !String(e.sk).startsWith('a_'))) { if (near) { SHK.amp = e.st === 'aoe' ? 7 : 5; SHK.until = t + 260; } }
    SFX.at(['buff', 'heal', 'shield', 'taunt'].includes(e.st) ? 'buff' : e.st === 'rain' || e.st === 'multi' || (e.st === 'chain' && /arrow|ricochet/.test(e.fxn || '')) ? 'bow' : e.st === 'blink' ? 'swing_light' : 'swing_heavy', e.x, e.y, me, { vol: 0.8, rate: e.st === 'aoe' ? 0.8 : 1, gap: 80 });
  } else {
    fx.push({ k: e.kind, x: e.x, y: e.y, ok: e.ok, t, type: e.sub, tier: e.tier, who: e.who, r: e.r, ms: e.ms });
    if (e.kind === 'buff' || (e.kind === 'potion' && state && e.who !== state.me)) SFX.at(e.kind, e.x, e.y, myEnt(), { vol: 0.7, gap: 200 });
    const me = myEnt(); if (e.kind === 'levelup') SFX.at('levelup', e.x, e.y, me, { jitter: 0, gap: 300 });
  }
}
const myEnt = () => state && state.players.find(p => p.id === state.me);
// 공격 소리: 휘두르는 소리는 바로, 맞는 소리는 타격 순간에
const SWING = { shortsword: ['swing_light', 1.1, 0.8], longsword: ['swing_mid', 1, 0.9], greatsword: ['swing_heavy', 0.85, 1], axe: ['swing_heavy', 0.95, 1], spear: ['swing_light', 0.8, 0.9], bow: ['bow', 1, 0.9], crossbow: ['crossbow', 1, 1] };
function soundAttack(e, delay) {
  const me = myEnt(), src = findEnt(e.from), tgt = findEnt(e.to);
  const sx = src ? src.x : e.x, sy = src ? src.y : e.y;
  if (String(e.from).startsWith('p:')) {
    const w = SWING[src && src.weapon] || SWING.longsword;
    SFX.at(w[0], sx, sy, me, { rate: w[1], vol: w[2], gap: 60 });
  } else SFX.at(e.kind === 'arrow' ? 'bow' : 'swing_heavy', sx, sy, me, { rate: 0.75, vol: 0.55, gap: 90 });
  const onMe = state && e.to === state.me, toP = String(e.to).startsWith('p:');
  const mat = toP ? 'metal' : (tgt && MAT[tgt.type]) || 'flesh';
  setTimeout(() => {
    const big = e.dmg >= 18;
    // 쇠 부딪히는 '깽' 소리는 빼고, 맞는 소리는 둔탁한 타격음 하나로 (재질에 따라 높낮이만)
    const rate = (big ? 0.85 : 1) * (mat === 'stone' ? 0.8 : mat === 'bone' ? 1.15 : mat === 'metal' ? 0.9 : 1);
    SFX.at(Math.random() < 0.5 ? 'hit_flesh' : 'hit_flesh2', e.x, e.y, me, { vol: big ? 1 : 0.8, rate, gap: 50 });
    if (onMe) SFX.play('hurt', { vol: 0.7, gap: 900 });
  }, delay || (e.kind === 'arrow' ? 230 : 120));
}
const findEnt = id => state && ([...state.players, ...state.monsters].find(e => e.id === id));

// ---------- 화면 좌표 ----------
const cv = $('cv'), g = cv.getContext('2d');
function resize() { cv.width = innerWidth; cv.height = innerHeight; g.imageSmoothingEnabled = true; }
addEventListener('resize', resize);
const iso = (x, y) => ({ x: (x - y) * TW / 2, y: (x + y) * TH / 2 });
function toScreen(x, y) { const p = iso(x, y); return { x: p.x - view.x + cv.width / 2 + SHK.x, y: p.y - view.y + cv.height / 2 - 20 + SHK.y }; }
const SHK = { x: 0, y: 0, amp: 0, until: 0 };
const DEADAT = {};
function toWorld(sx, sy) {
  const px = sx - cv.width / 2 + view.x, py = sy - cv.height / 2 + 20 + view.y;
  return { x: (py / (TH / 2) + px / (TW / 2)) / 2, y: (py / (TH / 2) - px / (TW / 2)) / 2 };
}
const TRAIL = {};
function lerpEnt(e) {
  const h = TRAIL[e.id]; if (!h || h.length < 2) return { x: e.x, y: e.y };
  const rt = performance.now() - Math.min(220, snapIv * 1.4);   // 한 박자 남짓 뒤의 모습을 그림
  let i = h.length - 1; while (i > 0 && h[i - 1].t > rt) i--;
  if (i === 0) return { x: h[0].x, y: h[0].y };
  const a = h[i - 1], b = h[i];
  if (rt >= b.t) return { x: b.x, y: b.y };
  if (Math.abs(b.x - a.x) + Math.abs(b.y - a.y) > 4) return { x: b.x, y: b.y };   // 순간이동은 이어 그리지 않음
  const k = (rt - a.t) / Math.max(1, b.t - a.t);
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
}
const tileAt = (x, y) => (x < 0 || y < 0 || x >= map.w || y >= map.h) ? 255 : map.tiles[y * map.w + x];
const hash = (x, y) => ((x * 73856093) ^ (y * 19349663)) >>> 0;

// ---------- 그리기 ----------
function draw() {
  requestAnimationFrame(draw);
  if (!state || !map) return;
  const nowD = performance.now();
  if (nowD < hitStopUntil) return;                        // 맞는 순간 한 박자 멈춤
  SHK.x = SHK.y = 0;   // 화면 흔들림은 쓰지 않음
  deferUI = PIX > 1; uiQ.length = 0; tagQ.length = 0;
  const me = state.players.find(p => p.id === state.me);
  if (me) { const m = lerpEnt(me); const t = iso(m.x, m.y); view.x += (t.x - view.x) * 0.25; view.y += (t.y - view.y) * 0.25; }
  g.fillStyle = '#050403'; g.fillRect(0, 0, cv.width, cv.height);
  const c = toWorld(cv.width / 2, cv.height / 2), R = Math.ceil(Math.max(cv.width / TW, cv.height / TH)) + 3;
  const cx = Math.floor(c.x), cy = Math.floor(c.y);
  // 바닥: 통짜 배경 조각이 있으면 그것을, 없으면 칸 그림
  const s0 = toScreen(0, 0);
  const atSea = !!me && inVoyC(me.x, me.y);
  let needTiles = !BG && !atSea;
  if (atSea) drawSea(nowD, me);
  else if (BG) {
    // 화면 (0,0) 의 전체 배경 좌표. 정수로 맞춰야 조각 사이에 실금(격자)이 안 생김
    const gx0 = Math.round(-s0.x + BG.ox), gy0 = Math.round(-s0.y + BG.oy);
    const i0 = Math.floor(gx0 / BG.cw), i1 = Math.floor((gx0 + cv.width) / BG.cw), j0 = Math.floor(gy0 / BG.ch), j1 = Math.floor((gy0 + cv.height) / BG.ch);
    for (let j = j0 - 1; j <= j1 + 1; j++) for (let i = i0 - 1; i <= i1 + 1; i++) {
      const im = bgChunk(i, j); // 화면 밖 한 줄까지 미리 불러 둠
      if (i < i0 || i > i1 || j < j0 || j > j1) continue;
      const x = i * BG.cw - gx0, y = j * BG.ch - gy0;
      if (ok(im)) { g.imageSmoothingEnabled = false; g.drawImage(im, x, y, BG.cw, BG.ch); g.imageSmoothingEnabled = true; }
      else {
        // 아직 안 받은 조각: 칸 그림을 덮어 그리면 격자처럼 보이고 깜빡이므로, 그 자리만 땅 색으로 채움
        const w = toWorld(x + BG.cw / 2, y + BG.ch / 2), t = tileAt(Math.floor(w.x), Math.floor(w.y));
        g.fillStyle = TILECOL[t] || '#1d1c16'; g.fillRect(x, y, BG.cw, BG.ch); g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(x, y, BG.cw, BG.ch);
      }
    }
  }
  if (needTiles) for (let y = cy - R; y <= cy + R; y++) for (let x = cx - R; x <= cx + R; x++) {
    const s = toScreen(x, y); if (s.x < -TW || s.x > cv.width + TW || s.y < -TH * 3 || s.y > cv.height + TH) continue;
    let t = tileAt(x, y); if (t === 255) continue; if (t === 7) t = 6; if (PROP[t]) t = 1;
    const im = t < 7 ? img[`${TILE[t]}_${hash(x, y) % 4}`] : null;
    if (ok(im)) g.drawImage(im, s.x - TW / 2, s.y - 1, TW + 1, TH + 2);
    else { g.fillStyle = TILECOL[t] || '#000'; diamond(s.x, s.y); }
  }
  if (atSea) drawShipHull(nowD);
  // 옛날 도트 느낌: 바닥만 살짝 뭉개서 자잘한 무늬를 덩어리로 (서 있는 것들은 또렷하게)
  // 성 이름
  // 서 있는 것들: 벽, 바위, 나무, 캐릭터, 괴물, 아이템 → 깊이 순서로
  const items = [];
  for (let y = cy - R; y <= cy + R; y++) for (let x = cx - R; x <= cx + R; x++) {
    const t = tileAt(x, y); if (PROP[t] || (t === 7 && !WALLS.length)) items.push({ d: x + y + 1, k: 'tile', t, x, y });
  }
  for (const n of map.npcs || []) {
    if (Math.abs(n.x - cx) > R + 2 || Math.abs(n.y - cy) > R + 2) continue;
    items.push({ d: n.x + n.y, k: 'npc', n });
  }
  for (const c of map.castles) { // 순간이동 마법진 (바닥)
    const TX = c.tpx ?? c.cx, TY = c.tpy ?? c.cy;
    if (Math.abs(TX - cx) > R || Math.abs(TY - cy) > R) continue;
    const p = toScreen(TX + 0.5, TY + 0.5), t = performance.now() / 1000;
    g.save(); g.translate(p.x, p.y); g.scale(1, 0.5);
    for (let r = 0; r < 3; r++) { g.strokeStyle = `rgba(120,170,255,${0.35 + 0.25 * Math.sin(t * 2 + r)})`; g.lineWidth = 3 - r; g.beginPath(); g.arc(0, 0, 58 - r * 16, 0, Math.PI * 2); g.stroke(); }
    g.rotate(t * 0.4); g.strokeStyle = 'rgba(150,200,255,0.55)'; g.lineWidth = 2; g.beginPath();
    for (let k = 0; k <= 6; k++) { const a = k * Math.PI * 4 / 6; g[k ? 'lineTo' : 'moveTo'](Math.cos(a) * 52, Math.sin(a) * 52); } g.stroke();
    g.restore();
  }
  for (const st of map.structures || []) {
    const big = st.kind === 'ship' ? 60 : 9;   // 큰 볼거리(성당·등대)는 그림이 커서 넉넉히
    if (Math.abs(st.x - cx) > R + big || Math.abs(st.y - cy) > R + big) continue;
    if (st.voyage && state.voy && state.voy.st === 'sea') continue;   // 모험 배가 바다에 나가 있으면 부두가 빔
    const nm = st.kind === 'ruinwall' ? `${st.kind}_${st.w}x${st.h}_${st.v}` : `${st.kind}_${st.v}`;
    items.push({ d: st.kind === 'ship' ? st.x + st.y : st.x + st.w + st.y + st.h - 1, k: 'struct', nm, st });   // 배는 물 위라 늘 사람 뒤
  }
  if (atSea && VG()) {   // 배 위: 돛대는 사람과 앞뒤를 맞춰 그림
    const V = VG();
    for (const q of V.parts || []) items.push({ d: V.x + q.u + V.y + q.v + 0.5, k: 'mast', key: q.key, stern: q.stern, x: V.x + (q.stern ? 8 : q.u), y: V.y + q.v + 0.5 });
  }
  for (const w of WALLS) {
    const sx = Math.round(w.gx - (BG ? BG.ox : 7680) + s0.x), sy = Math.round(w.gy - (BG ? BG.oy : 64) + s0.y);   // 정수 자리에 그려야 조각 사이에 실금이 안 생김
    if (sx > cv.width || sy > cv.height || sx < -400 || sy < -600) continue;
    items.push({ d: w.d, k: 'wall', w, sx, sy });
  }
  for (const d of state.drops) items.push({ d: d.x + d.y - 0.5, k: 'drop', e: d });
  for (const m of state.monsters) { const p = lerpEnt(m); items.push({ d: p.x + p.y, k: 'mon', e: m, p }); }
  for (const pl of state.players) { const p = lerpEnt(pl); items.push({ d: p.x + p.y, k: 'pl', e: pl, p }); }
  items.sort((a, b) => a.d - b.d);
  // 내 캐릭터를 가리는 나무·벽은 반투명하게
  let meBox = null, meD = 0;
  if (me) { const mp = lerpEnt(me), ms = toScreen(mp.x, mp.y); meBox = { x0: ms.x - 30, x1: ms.x + 30, y0: ms.y + TH / 2 - 95, y1: ms.y + TH / 2 }; meD = mp.x + mp.y; }
  const covers = (x, y, w, h) => meBox && x < meBox.x1 && x + w > meBox.x0 && y < meBox.y1 && y + h > meBox.y0;
  for (const it of items) {
    g.globalAlpha = 1;
    if (meBox && it.d > meD && (it.k === 'tile' || it.k === 'wall' || it.k === 'struct')) {
      let x, y, w, h;
      if (it.k === 'wall') { const im = wallImg(it.w); x = it.sx; y = it.sy; w = im ? im.width : 0; h = im ? im.height : 0; }
      else if (it.k === 'npc') {
      const n = it.n, sr = NPC_SPRITE[n.role] || n.role, im = img[`npc:${sr}_${n.dir}`], a = NPCANCH[sr], s2 = toScreen(n.x, n.y);
      shadow(s2.x, s2.y + TH / 2, 10);
      if (ok(im) && a) drawNpcImg(im, a, NPCPX[sr], s2.x, s2.y + TH / 2);
      else { g.fillStyle = '#665'; g.fillRect(s2.x - 7, s2.y - 30, 14, 46); }
      tag(n.name, s2.x, s2.y + TH / 2 - 84, '#9fe0a0', 12, true);
    }
    else if (it.k === 'struct') { if (it.st.kind === 'ship') { x = -9999; y = -9999; w = 0; h = 0; } else { const c = toScreen(it.st.x, it.st.y); x = c.x - 160; y = c.y - 140; w = 320; h = 320; } }
      else { const c = toScreen(it.x + 0.5, it.y + 0.5); x = c.x - 100; y = c.y - 340; w = 200; h = 340; }
      if (covers(x, y, w, h)) g.globalAlpha = 0.4;
      else if (it.k === 'wall' && state.self.safe) g.globalAlpha = 0.55;  // 성 안에 있으면 앞쪽 성벽을 비춰 보이게
    }
    if (it.k === 'tile') drawTile(it);
    else if (it.k === 'wall') { const im = wallImg(it.w); if (ok(im)) g.drawImage(im, it.sx, it.sy); }
    else if (it.k === 'npc') {
      const n = it.n, sr = NPC_SPRITE[n.role] || n.role, im = img[`npc:${sr}_${n.dir}`], a = NPCANCH[sr], s2 = toScreen(n.x, n.y);
      shadow(s2.x, s2.y + TH / 2, 10);
      if (ok(im) && a) drawNpcImg(im, a, NPCPX[sr], s2.x, s2.y + TH / 2);
      else { g.fillStyle = '#665'; g.fillRect(s2.x - 7, s2.y - 30, 14, 46); }
      tag(n.name, s2.x, s2.y + TH / 2 - 84, '#9fe0a0', 12, true);
    }
    else if (it.k === 'struct') {
      const im = img['st:' + it.nm], a = STANCH[it.nm]; if (ok(im) && a) { const c = toScreen(it.st.x, it.st.y); g.drawImage(im, c.x - a[0], c.y - a[1]); }
      if (it.st.kind === 'sign' && it.st.text && me && Math.hypot(it.st.x + 0.5 - me.x, it.st.y + 0.5 - me.y) < 7) {   // 가까이 가면 표지판 글씨
        const c = toScreen(it.st.x + 0.5, it.st.y + 0.5), sign = it.st.text;
        const draw = () => { g.font = '600 13px "Noto Serif KR", serif'; const tw = g.measureText(sign).width + 16; g.fillStyle = 'rgba(30,18,8,0.85)'; g.fillRect(c.x - tw / 2, c.y - 128, tw, 22); g.strokeStyle = '#c99a4e'; g.lineWidth = 1; g.strokeRect(c.x - tw / 2 + 0.5, c.y - 127.5, tw - 1, 21); text(sign, c.x, c.y - 112, '#f3e2b4', 13, true); };
        if (deferUI) uiQ.push(draw); else draw();
      }
    }
    else if (it.k === 'mast') drawMast(it, meBox);
    else if (it.k === 'drop') drawDrop(it.e);
    else if (it.k === 'mon') drawMonster(it.e, it.p);
    else drawPlayer(it.e, it.p);
  }
  g.globalAlpha = 1;
  drawFx(); drawVfx();
  drawAtmosphere(me, cx, cy, R);
  // 가장자리 어둡게
  const grd = g.createRadialGradient(cv.width / 2, cv.height / 2, Math.min(cv.width, cv.height) * 0.35, cv.width / 2, cv.height / 2, Math.max(cv.width, cv.height) * 0.75);
  grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(1, 'rgba(0,0,0,0.75)'); g.fillStyle = grd; g.fillRect(0, 0, cv.width, cv.height);
  // 명암 깊게: 화면을 자기 자신과 곱해 살짝 섞음 — 밝은 곳(1)은 그대로, 어두운 곳은 더 어둡게
  if (NIGHT < 0.6) { g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.35 * (1 - NIGHT / 0.6); g.drawImage(cv, 0, 0); g.restore(); }   // 밤에는 끔 (안 그래도 어두움)
  if (PIX > 1) pixelate();
  deferUI = false; for (const f of uiQ) f(); uiQ.length = 0; flushTags();   // 이름·체력바는 또렷하게
  if (showMap) drawWorldMap();
  if (document.body.classList.contains('mapon') !== showMap) document.body.classList.toggle('mapon', showMap);   // 큰 지도를 펴면 대화창 등 떠 있는 창을 잠깐 숨김
  if (state.self.dead) { g.fillStyle = 'rgba(60,0,0,0.35)'; g.fillRect(0, 0, cv.width, cv.height); }
}
let showMap = false, tileMap = null;
// ---------- 도트 느낌: 화면을 작게 줄였다가 각지게 키우기 ----------
const QS = new URLSearchParams(location.search);
const SET = Object.assign({ px: 2, retro: 0, line: 0, names: 1, dmg: 0, weather: 1, bars: 1, pot: 45, autopot: 1, loot: 1, lootMin: 0, lootEtc: 1, potpick: 0, arange: 22, aboss: 0, ui: 115, ascr: [], askill: 1 }, loadSet());
if (SET.dmgv !== 2) { SET.dmg = 0; SET.dmgv = 2; try { saveSet(); } catch (e) {} }   // 피해 숫자는 기본으로 끔 (설정에서 다시 켤 수 있음)
SET.px = 2; SET.retro = 0; SET.line = 0;   // 도트 크기는 2배로 고정, 옛날 색감·외곽선은 뺌
// 창 크기에 맞춰 화면 글·창 크기를 줄임 (반응형): 1600×860보다 작으면 비율대로, 최소 55%
function uiFit() { return Math.max(0.55, Math.min(1, innerWidth / 1600, innerHeight / 860)); }
function applyUiScale() { const f = uiFit(), R = document.documentElement.style; R.setProperty('--fit', f); R.setProperty('--ui', (SET.ui || 115) / 100 * f); }
applyUiScale();
addEventListener('resize', () => { clearTimeout(applyUiScale.t); applyUiScale.t = setTimeout(() => { applyUiScale(); try { document.querySelectorAll('.win:not([hidden])').forEach(w => placeWin(w)); } catch (e) {} }, 60); });
const zOf = el => parseFloat(getComputedStyle(el).zoom) || 1;
let PIX = Math.max(1, Math.min(4, SET.px));
let deferUI = false; const uiQ = [];
const pxC = document.createElement('canvas'), pxG = pxC.getContext('2d', { willReadFrequently: true });
// 옛날 도트 그림 느낌: 정해진 색 56개만 쓰기 (게임 화면에서 뽑은 색 + 불빛·마법 색)
let RETRO = !!SET.retro;
let PAL_LUT = null;
let OUTLINE = !!SET.line;
const BAYER = [0, 0, 0, 0];   // 체크무늬 섞기 없음: 색 덩어리를 평평하게
function loadPalette() { fetch('assets/palette.json').then(r => r.json()).then(pal => {
  const lut = new Uint32Array(32768);
  for (let i = 0; i < 32768; i++) {
    const r = ((i >> 10) & 31) * 8 + 4, gg = ((i >> 5) & 31) * 8 + 4, b = (i & 31) * 8 + 4;
    let best = 0, bd = 1e9;
    for (let k = 0; k < pal.length; k++) {
      const c = pal[k], dr = r - c[0], dg = gg - c[1], db = b - c[2], rm = (r + c[0]) / 2;
      const d = (2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db;
      if (d < bd) { bd = d; best = k; }
    }
    const c = pal[best]; lut[i] = 0xff000000 | (c[2] << 16) | (c[1] << 8) | c[0];
  }
  PAL_LUT = lut;
}).catch(() => {}); }
if (RETRO) loadPalette();
function pixelate() {
  const w = Math.ceil(cv.width / PIX), h = Math.ceil(cv.height / PIX);
  if (pxC.width !== w || pxC.height !== h) { pxC.width = w; pxC.height = h; }
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  if (RETRO && PAL_LUT) {
    // 줄일 때 살짝 뭉개서 자잘한 바닥 무늬를 없애고, 정해진 색으로 칠하기
    pxG.imageSmoothingEnabled = true; pxG.filter = 'none';
    pxG.drawImage(cv, 0, 0, cv.width, cv.height, 0, 0, w, h); pxG.filter = 'none';
    const id = pxG.getImageData(0, 0, w, h), d = id.data, o = new Uint32Array(d.buffer), L = PAL_LUT;
    for (let y = 0; y < h; y++) {
      const by = (y & 1) << 1;
      for (let x = 0, i = y * w; x < w; x++, i++) {
        const j = i << 2, t = BAYER[by | (x & 1)];
        let r = d[j] + t, gg = d[j + 1] + t, b = d[j + 2] + t;
        r = r < 0 ? 0 : r > 255 ? 255 : r; gg = gg < 0 ? 0 : gg > 255 ? 255 : gg; b = b < 0 ? 0 : b > 255 ? 255 : b;
        o[i] = L[((r >> 3) << 10) | ((gg >> 3) << 5) | (b >> 3)];
      }
    }
    // 테두리: 밝기 차이가 큰 곳의 어두운 쪽을 더 어둡게 → 옛 도트 그림의 검은 외곽선
    if (OUTLINE) {
      const lum = new Uint8Array(w * h);
      for (let i = 0; i < w * h; i++) { const c = o[i]; lum[i] = ((c & 255) * 3 + ((c >> 8) & 255) * 6 + ((c >> 16) & 255)) / 10; }
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
        const i = y * w + x, l = lum[i];
        const m = Math.max(lum[i - 1], lum[i + 1], lum[i - w], lum[i + w]);
        if (m - l > 48) { const c = o[i]; o[i] = 0xff000000 | ((((c >> 16) & 255) * 0.35) << 16) | ((((c >> 8) & 255) * 0.35) << 8) | ((c & 255) * 0.35); }
      }
    }
    pxG.putImageData(id, 0, 0);
    g.imageSmoothingEnabled = false; g.drawImage(pxC, 0, 0, w, h, 0, 0, w * PIX, h * PIX); g.imageSmoothingEnabled = true;
    return;
  }
  pxG.imageSmoothingEnabled = false;  // 줄일 때 섞지 않아야 점 경계가 또렷함
  pxG.drawImage(cv, 0, 0, cv.width, cv.height, 0, 0, w, h);
  g.imageSmoothingEnabled = false; g.filter = 'contrast(1.08) saturate(1.06)'; g.drawImage(pxC, 0, 0, w, h, 0, 0, w * PIX, h * PIX); g.filter = 'none'; g.imageSmoothingEnabled = true;
}
// ---------- 빛·밤낮·날씨 ----------
const DAY_MS = 20 * 60 * 1000;               // 20분에 하루
const lightC = document.createElement('canvas'), lightG = lightC.getContext('2d');
const parts = []; let regionK = '', regionMix = {};
const REG_OF = { '초원': 'plain', '숲': 'forest', '사막': 'desert', '설원': 'snow', '늪': 'swamp', '해안': 'coast', '묘지': 'grave', '화산': 'volcano' };
const GRADE = { plain: [255, 235, 190, 0.06], forest: [60, 110, 60, 0.12], desert: [255, 190, 110, 0.12], snow: [170, 200, 255, 0.12],
  swamp: [90, 120, 70, 0.16], coast: [150, 190, 210, 0.08], grave: [110, 120, 150, 0.2], volcano: [255, 90, 30, 0.14] };
let fogTex = null;
function makeFog() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  for (let i = 0; i < 140; i++) {
    const gx = Math.random() * 256, gy = Math.random() * 256, r = 50 + Math.random() * 90;
    const gr = x.createRadialGradient(gx, gy, 0, gx, gy, r); gr.addColorStop(0, 'rgba(190,200,210,0.06)'); gr.addColorStop(1, 'rgba(190,200,210,0)');
    x.fillStyle = gr; for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { x.save(); x.translate(ox, oy); x.fillRect(gx - r, gy - r, r * 2, r * 2); x.restore(); }
  }
  return c;
}
function lightSources(cx, cy, R) {
  const L = [], t = performance.now() / 1000;
  for (const st of map.structures || []) {
    if (Math.abs(st.x - cx) > R || Math.abs(st.y - cy) > R) continue;
    // 빛은 그림 속 불빛(창문·화덕) 바로 앞 땅에 둔다. 벽 위에 얹히면 건물이 통째로 빛나 보임
    if (st.kind === 'forge') L.push([st.x + 3.98, st.y + 0.39, 150 + Math.sin(t * 9) * 12 + Math.sin(t * 23) * 6, [255, 140, 50]]);
    if (st.kind === 'temple') L.push([st.x + 2, st.y + 2, 120, [170, 200, 255]]);
    const win = (st.kind === 'house' && st.v % 2) || st.kind === 'forge' || st.kind === 'storage';
    if (win) L.push([st.x + 1.92, st.y + 4.14, 80 + Math.sin(t * 5 + st.x) * 5, [255, 170, 80]]);
  }
  for (const c of map.castles) {
    if (Math.abs(c.cx - cx) > R + c.R || Math.abs(c.cy - cy) > R + c.R) continue;
    L.push([(c.tpx ?? c.cx) + 0.5, (c.tpy ?? c.cy) + 0.5, 150 + Math.sin(t * 2) * 15, [120, 170, 255]]);
    // 횃불: 성 설계도에 적힌 자리 (성문 안쪽 양옆 등)
    for (const tc of c.torches || []) L.push([tc.x, tc.y, 110 + Math.sin(t * 11 + tc.x) * 10 + Math.sin(t * 17 + tc.y) * 6, [255, 150, 60]]);
  }
  // 관문·다리·고개: 길목 양쪽 끝에 횃불
  for (const p of map.passes || []) {
    if (Math.abs(p.x - cx) > R + 8 || Math.abs(p.y - cy) > R + 8) continue;
    const lx = p.dir[1] ? 1 : 0, ly = p.dir[0] ? 1 : 0;
    for (const e of [-9, 9]) for (const s2 of [-3, 3]) L.push([p.x + 0.5 + p.dir[0] * e + lx * s2, p.y + 0.5 + p.dir[1] * e + ly * s2, 95 + Math.sin(t * 9 + e + s2) * 8, [255, 150, 60]]);
  }
  for (let y = cy - R; y <= cy + R; y += 2) for (let x = cx - R; x <= cx + R; x += 2) if (tileAt(x, y) === 13) L.push([x + 1, y + 1, 85 + Math.sin(t * 1.5 + x * 0.7 + y) * 15, [255, 90, 20]]);
  return L;
}
function drawAtmosphere(me, cx, cy, R) {
  const W = cv.width, H = cv.height, now = performance.now(), t = now / 1000;
  const rk = REG_OF[state.self.terrain] || 'plain';
  for (const k of Object.keys(GRADE)) regionMix[k] = (regionMix[k] || 0) + ((k === rk ? 1 : 0) - (regionMix[k] || 0)) * 0.02;
  // 지역 색감
  for (const [k, w] of Object.entries(regionMix)) {
    if (w < 0.01) continue; const [r, gg, b, a] = GRADE[k];
    g.globalCompositeOperation = 'soft-light'; g.fillStyle = `rgba(${r},${gg},${b},${a * w * 3})`; g.fillRect(0, 0, W, H);
  }
  g.globalCompositeOperation = 'source-over';
  // 안개 (늪·묘지·해안)
  const fogW = (regionMix.swamp || 0) * 0.9 + (regionMix.grave || 0) * 0.8 + (regionMix.coast || 0) * 0.35 + (regionMix.forest || 0) * 0.25;
  if (fogW > 0.02) {
    fogTex = fogTex || makeFog();
    g.globalAlpha = Math.min(0.6, fogW * 0.5) * (1 - 0.45 * ((new URLSearchParams(location.search).get('t') === 'night') ? 1 : 0)); const pat = g.createPattern(fogTex, 'repeat');
    for (const [sp, sc] of [[18, 3], [-11, 2.2]]) {
      const pm = 256 * sc, md = v => ((v % pm) + pm) % pm;
      g.save(); g.translate(-md(view.x * 0.6 + t * sp), -md(view.y * 0.6 + t * sp * 0.3)); g.scale(sc, sc);
      g.fillStyle = pat; g.fillRect(0, 0, W / sc + 512, H / sc + 512); g.restore();
    }
    g.globalAlpha = 1;
  }
  // 밤낮: 어둠을 깔고 불빛 자리만 뚫는다
  const ph = ((Date.now() % DAY_MS) / DAY_MS) * Math.PI * 2;
  const FT = new URLSearchParams(location.search).get('t');
  const night = FT === 'night' ? 1 : FT === 'day' ? 0 : Math.max(0, Math.min(1, (-Math.cos(ph) + 0.25) / 1.1));   // 0=낮 1=한밤
  NIGHT = night;
  const dark = 0.1 + night * 0.4 + (regionMix.grave || 0) * 0.08;   // 밤 어둠 (너무 안 보여서 조금 밝힘)
  if (lightC.width !== W || lightC.height !== H) { lightC.width = W; lightC.height = H; }
  lightG.globalCompositeOperation = 'source-over'; lightG.clearRect(0, 0, W, H);
  lightG.fillStyle = `rgba(6,8,18,${dark})`; lightG.fillRect(0, 0, W, H);
  const L = lightSources(cx, cy, R);
  if (me) { const m = lerpEnt(me); L.push([m.x, m.y, 170, [255, 210, 150]]); }
  lightG.globalCompositeOperation = 'destination-out';
  // 건물·횃불 빛은 땅에 깔리는 납작한 타원(마름모 바닥에 맞춤) — 둥글게 그리면 앞쪽 벽·지붕까지 환해짐
  const FLAT = 0.55, nG = L.length - (me ? 1 : 0);
  L.forEach(([x, y, r], i) => {
    const s2 = toScreen(x, y), fy = i < nG ? FLAT : 1;
    lightG.save(); lightG.translate(s2.x, s2.y + 8); lightG.scale(1, fy);
    const gr = lightG.createRadialGradient(0, 0, 0, 0, 0, r);
    gr.addColorStop(0, 'rgba(0,0,0,0.9)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); lightG.fillStyle = gr; lightG.fillRect(-r, -r, r * 2, r * 2); lightG.restore();
  });
  g.drawImage(lightC, 0, 0);
  // 불빛 색 (더하기)
  g.globalCompositeOperation = 'lighter';
  L.forEach(([x, y, r, c], i) => {
    if (!c) return; const s2 = toScreen(x, y), k = 0.10 + night * 0.18, fy = i < nG ? FLAT : 1;
    g.save(); g.translate(s2.x, s2.y + 4); g.scale(1, fy);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, r * 0.8);
    gr.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},${k})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(-r, -r, r * 2, r * 2); g.restore();
  });
  g.globalCompositeOperation = 'source-over';
  // 날씨 알갱이
  const want = { snow: ['snow', 220], volcano: ['ember', 120], desert: ['dust', 60], forest: ['leaf', 25], plain: ['mote', 20], swamp: ['mote', 30], grave: ['ash', 40], coast: ['mote', 15] }[rk];
  if (want && SET.weather) {
    const [kind, n] = want;
    while (parts.filter(p => p.k === kind).length < n) parts.push({ k: kind, x: Math.random() * W, y: Math.random() * H, v: Math.random(), life: Math.random() * 400 });
  }
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.life++;
    if (!want || !SET.weather || p.k !== want[0]) { if (Math.random() < 0.05) parts.splice(i, 1); continue; }
    if (p.k === 'snow') { p.y += 0.8 + p.v * 1.4; p.x += Math.sin(t + p.v * 6) * 0.6 - 0.3; g.fillStyle = `rgba(240,245,255,${0.5 + p.v * 0.4})`; g.fillRect(p.x, p.y, 1.5 + p.v * 2, 1.5 + p.v * 2); }
    else if (p.k === 'ember') { p.y -= 0.6 + p.v; p.x += Math.sin(t * 2 + p.v * 9) * 0.5; g.fillStyle = `rgba(255,${120 + p.v * 100 | 0},40,${0.4 + 0.5 * Math.abs(Math.sin(t * 3 + p.v * 9))})`; g.fillRect(p.x, p.y, 2, 2); }
    else if (p.k === 'dust') { p.x += 1.2 + p.v; p.y += Math.sin(t + p.v * 5) * 0.3; g.fillStyle = 'rgba(220,190,140,0.25)'; g.fillRect(p.x, p.y, 2, 1); }
    else if (p.k === 'leaf') { p.y += 0.5 + p.v * 0.5; p.x += Math.sin(t * 1.5 + p.v * 7) * 1.1; g.fillStyle = `rgba(${90 + p.v * 60 | 0},${70 + p.v * 30 | 0},30,0.7)`; g.save(); g.translate(p.x, p.y); g.rotate(t * 2 + p.v * 9); g.fillRect(-3, -1.5, 6, 3); g.restore(); }
    else if (p.k === 'ash') { p.y += 0.3; p.x += Math.sin(t + p.v * 5) * 0.3; g.fillStyle = 'rgba(180,185,200,0.35)'; g.fillRect(p.x, p.y, 1.5, 1.5); }
    else { p.y -= 0.15; p.x += Math.sin(t * 0.7 + p.v * 5) * 0.3; const a = (0.3 + 0.3 * Math.sin(t * 2 + p.v * 9)) * (0.3 + night); g.fillStyle = `rgba(255,240,160,${a})`; g.fillRect(p.x, p.y, 2, 2); }
    if (p.y > H + 10 || p.y < -10 || p.x > W + 10 || p.x < -10) { p.x = Math.random() * W; p.y = p.k === 'ember' ? H + 5 : p.k === 'snow' || p.k === 'leaf' || p.k === 'ash' ? -5 : Math.random() * H; }
  }
  // 물결 반짝임
  for (let k = 0; k < 40; k++) {
    const x = cx - R + ((k * 7919 + Math.floor(t * 2) * 31) % (2 * R)), y = cy - R + ((k * 104729 + Math.floor(t * 2) * 17) % (2 * R));
    if (tileAt(x, y) !== 3) continue; const s2 = toScreen(x + 0.5, y + 0.5); const a = Math.sin((t * 2 % 1) * Math.PI) * 0.35;
    g.strokeStyle = `rgba(200,230,255,${a})`; g.lineWidth = 1.2; g.beginPath(); g.moveTo(s2.x - 6, s2.y + 16); g.lineTo(s2.x + 6, s2.y + 15); g.stroke();
  }
}
// 대륙 지도: 블렌더 배경을 줄인 그림 위에 성·지역 이름·나와 같은 방 사람들
// ---------- 배 모험: 먼 바다 위 큰 배 ----------
const VG = () => DATA && DATA.voyage;
function inVoyC(x, y) { const V = VG(); if (!V) return false; const r = V.rect; return x >= r.x0 && y >= r.y0 && x < r.x0 + r.w && y < r.y0 + r.h; }
let seaTile = null, seaFlow = 0, seaSpeed = 0, seaLast = 0; const foam = [];
function makeSeaTile() {   // 바다 물결 무늬 한 장 (반복해서 깔림)
  const W = 512, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const gr = x.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#0d2a3a'); gr.addColorStop(0.5, '#103244'); gr.addColorStop(1, '#0c2636'); x.fillStyle = gr; x.fillRect(0, 0, W, H);
  let sd = 9; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  const wrap = (f) => { for (const dx of [-W, 0, W]) for (const dy of [-H, 0, H]) f(dx, dy); };
  for (let i = 0; i < 260; i++) {   // 물결 마루(밝은 선)와 골(어두운 선): 화면 가로로 길게
    const px = rnd() * W, py = rnd() * H, L = 18 + rnd() * 46, dark = rnd() < 0.45, a = dark ? 0.25 : 0.12 + rnd() * 0.2, th = 1 + rnd() * 2.2;
    wrap((dx, dy) => { x.strokeStyle = dark ? `rgba(2,10,18,${a})` : `rgba(150,210,230,${a})`; x.lineWidth = th; x.beginPath(); x.moveTo(px + dx - L / 2, py + dy); x.quadraticCurveTo(px + dx, py + dy - 3 - rnd() * 3, px + dx + L / 2, py + dy); x.stroke(); });
  }
  for (let i = 0; i < 90; i++) { const px = rnd() * W, py = rnd() * H; wrap((dx, dy) => { x.fillStyle = 'rgba(220,245,255,0.18)'; x.fillRect(px + dx, py + dy, 2 + rnd() * 3, 1); }); }   // 반짝임
  return c;
}
function drawSea(now, me) {
  const run = state.voy && state.voy.run, dt = Math.min(0.1, (now - (seaLast || now)) / 1000); seaLast = now;
  const want = run && run.moving ? 3.2 : 0.25;   // 칸/초: 나아가는 중이면 빠르게, 멈추면 출렁이기만
  seaSpeed += (want - seaSpeed) * Math.min(1, dt * 0.8); seaFlow += seaSpeed * dt;
  if (!seaTile) seaTile = makeSeaTile();
  const s0 = toScreen(0, 0);
  // 물은 배 뒤쪽(+y 칸 방향 = 화면 왼쪽 아래)으로 흐름 → 배가 앞으로 가는 느낌
  for (const [k, sp, al] of [[1, 1, 1], [1.7, 0.55, 0.45]]) {
    const ox = s0.x - seaFlow * 32 * sp, oy = s0.y + seaFlow * 16 * sp + Math.sin(now / 1400) * 3 * k;
    g.save(); g.globalAlpha = al; g.translate(((ox % 512) + 512) % 512 - 512, ((oy % 256) + 256) % 256 - 256);
    if (k !== 1) g.scale(k, k);
    g.fillStyle = g.createPattern(seaTile, 'repeat'); g.fillRect(0, 0, cv.width / (k === 1 ? 1 : k) + 1024, cv.height / (k === 1 ? 1 : k) + 512); g.restore();
  }
  // 뱃머리 물보라·뱃전 거품·고물 뒤 항적: 칸 좌표로 띄워 물과 함께 흘려보냄
  const V = VG(); if (!V) return;
  const spawn = run && run.moving ? 1 : 0.15;
  for (let k = 0; k < 6 * spawn + (Math.random() < spawn ? 1 : 0); k++) {
    const side = Math.random() < 0.5 ? -1 : 1, v = Math.random() < 0.35 ? Math.random() * 6 : Math.random() * V.L;
    const hw = V.hw[Math.max(0, Math.min(V.L, Math.round(v)))] || 2;
    foam.push({ x: V.x + V.B / 2 + side * (hw + 0.15), y: V.y + v, vx: side * (0.25 + Math.random() * 0.5) * (v < 6 ? 2.2 : 1), t: now, life: 1600 + Math.random() * 1800, r: v < 6 ? 5 + Math.random() * 6 : 2 + Math.random() * 4 });
  }
  if (run && run.moving && Math.random() < 0.9) foam.push({ x: V.x + V.B / 2 + (Math.random() - 0.5) * 9, y: V.y + V.L + 0.5, vx: (Math.random() - 0.5) * 0.6, t: now, life: 2600, r: 4 + Math.random() * 6, wake: 1 });
  const WL = V.wl || 53;   // 물 높이: 갑판보다 아래 (갤리온은 높아서 98픽셀)
  g.save(); g.globalCompositeOperation = 'lighter';
  for (let i = foam.length - 1; i >= 0; i--) {
    const f = foam[i], age = now - f.t; if (age > f.life) { foam.splice(i, 1); continue; }
    f.y += seaSpeed * dt; f.x += f.vx * dt; const k = age / f.life, p = toScreen(f.x, f.y);
    g.globalAlpha = (1 - k) * (f.wake ? 0.28 : 0.42); g.fillStyle = '#cfeaf2';
    g.beginPath(); g.ellipse(p.x, p.y + TH / 2 + WL, f.r * (1 + k * 1.5), f.r * 0.4 * (1 + k), -0.46, 0, 7); g.fill();
  }
  g.restore();
}
function drawShipHull(now) {
  const V = VG(), im = img['st:vship_hull'], a = STANCH.vship_hull; if (!V || !ok(im) || !a) return;
  const p = toScreen(V.x, V.y), bob = Math.sin(now / 1500) * 1.2;
  g.drawImage(im, Math.round(p.x - a[0]), Math.round(p.y - a[1] + bob));
}
function drawMast(it, meBox) {
  const V = VG(), im = img['st:' + it.key], a = STANCH[it.key]; if (!V || !ok(im) || !a) return;
  const p = toScreen(V.x, V.y), x = Math.round(p.x - a[0]), y = Math.round(p.y - a[1] + Math.sin(performance.now() / 1500) * 1.2);
  // 돛은 반쯤 비쳐서 갑판의 싸움이 보이게, 내 캐릭터를 가리면 더 옅게
  const m = toScreen(it.x, it.y);
  // 고물 성채는 단단한 나무라 평소엔 그대로, 내 캐릭터를 가리면 비침 / 돛은 늘 반쯤 비침
  const covers = meBox && (it.stern ? meBox.y1 > m.y - 260 && meBox.y0 < m.y + 40 && meBox.x1 > m.x - 330 && meBox.x0 < m.x + 260 : meBox.x1 > m.x - 260 && meBox.x0 < m.x + 260 && meBox.y1 > m.y - 820 && meBox.y0 < m.y);
  g.globalAlpha = it.stern ? (covers ? 0.35 : 1) : covers ? 0.28 : 0.62; g.drawImage(im, x, y); g.globalAlpha = 1;
}

function drawWorldMap() {
  const W = cv.width, H = cv.height;
  g.fillStyle = 'rgba(0,0,0,0.8)'; g.fillRect(0, 0, W, H);
  const src = img.worldmap;
  if (!ok(src) || !WM) { text('지도를 불러오는 중…', W / 2, H / 2, '#c9a45c', 18); return; }
  const sc = Math.min((W - 40) / src.width, (H - 70) / src.height);
  const mw = src.width * sc, mh = src.height * sc, mx = (W - mw) / 2, my = (H - mh) / 2 - 10;
  g.drawImage(src, mx, my, mw, mh);
  // 위에서 내려다본 지도: 칸 (x,y) → 그림 좌표
  const P = (x, y) => ({ x: mx + (WM.pad + x * WM.s) * sc, y: my + (WM.pad + y * WM.s) * sc });
  for (const pl of state.roster || []) {
    if (pl.dead || pl.x == null) continue;   // 파티원·혈맹만 보임
    const p = P(pl.x, pl.y), mine = pl.me;
    if (mine) {
      const t = performance.now() / 300; g.strokeStyle = 'rgba(180,20,10,0.9)'; g.lineWidth = 2;
      g.beginPath(); g.arc(p.x, p.y, 9 + Math.sin(t) * 3, 0, Math.PI * 2); g.stroke();
    }
    g.fillStyle = mine ? '#b0140a' : pl.war ? '#e01818' : pl.party ? '#2a7a2a' : pl.rec ? '#b07a10' : '#1e4a8c'; g.beginPath(); g.arc(p.x, p.y, mine ? 5 : 4, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#f4e4c0'; g.lineWidth = 1.5; g.stroke();
    if (!mine) text(pl.name, p.x, p.y - 9, pl.party ? '#1e5a1e' : '#1e3a6c', 12, true);
  }
  if (state.raid && state.raid.alive) {   // 고룡 (월드보스를 모두 쓰러뜨려야 아무 지역에서 깨어남)
    const p = P(state.raid.x, state.raid.y), t = performance.now() / 250, on = state.raid.alive;
    g.fillStyle = on ? '#7a10c0' : '#4a3a5a'; g.beginPath(); g.moveTo(p.x, p.y - 9); g.lineTo(p.x + 8, p.y); g.lineTo(p.x, p.y + 9); g.lineTo(p.x - 8, p.y); g.closePath(); g.fill();
    g.strokeStyle = '#f4e4c0'; g.lineWidth = 1.5; g.stroke();
    if (on) { g.strokeStyle = `rgba(170,60,255,${0.5 + 0.4 * Math.sin(t)})`; g.beginPath(); g.arc(p.x, p.y, 13 + Math.sin(t) * 2, 0, 7); g.stroke(); }
    text(`${state.raid.lair} — 고룡이 깨어 있음!`, p.x, p.y - 14, '#5a0a90', 12, true);
  }
  for (const b of state.wbs || []) {   // 월드보스
    const p = P(b.x, b.y), t = performance.now() / 200;
    g.fillStyle = '#b01010'; g.beginPath(); g.arc(p.x, p.y, 7, 0, 7); g.fill(); g.strokeStyle = '#f4e4c0'; g.lineWidth = 1.5; g.stroke();
    g.strokeStyle = `rgba(255,60,40,${0.5 + 0.4 * Math.sin(t)})`; g.beginPath(); g.arc(p.x, p.y, 12 + Math.sin(t) * 2, 0, 7); g.stroke();
    text(`월드보스 ${b.name}`, p.x, p.y - 15, '#7a0a0a', 12, true);
  }
  text('M 또는 Esc: 닫기   ·   붉은 점: 나   ·   초록: 파티   ·   주황: 영입한 사람   ·   붉은 원: 월드보스   ·   보라 마름모: 깨어난 고룡', W / 2, my + mh + 22, '#c9b48a', 13);
}
function diamond(x, y) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + TW / 2, y + TH / 2); g.lineTo(x, y + TH); g.lineTo(x - TW / 2, y + TH / 2); g.closePath(); g.fill(); }
// 이름표: 한 화면에 모아 두었다가 서로 겹치면 위로 조금씩 비켜 그림 (몬스터가 몰려도 읽히게)
const tagQ = [];
function tag(s, x, y, color, size = 12, bold = false) { tagQ.push({ s, x, y, color, size, bold }); }
function flushTags() {
  const placed = [];
  tagQ.sort((a, b) => b.y - a.y);   // 앞(아래)에 있는 것부터 자리 잡기
  for (const t of tagQ) {
    g.font = `${t.bold ? 'bold ' : ''}${t.size}px "Malgun Gothic", sans-serif`;
    const w = g.measureText(t.s).width + 4, h = t.size + 2;
    let y = t.y;
    for (let k = 0; k < 6; k++) {
      const hit = placed.find(r => Math.abs(r.x - t.x) * 2 < (r.w + w) && Math.abs(r.y - y) < (r.h + h) / 2);
      if (!hit) break; y = hit.y - (hit.h + h) / 2;
    }
    placed.push({ x: t.x, y, w, h });
    text(t.s, t.x, y, t.color, t.size, t.bold);
  }
  tagQ.length = 0;
}
function text(s, x, y, color = '#eee', size = 12, bold = false) {
  if (deferUI) { uiQ.push(() => text(s, x, y, color, size, bold)); return; }
  g.font = `${bold ? 'bold ' : ''}${size}px "Malgun Gothic", sans-serif`; g.textAlign = 'center';
  g.lineWidth = 3; g.strokeStyle = '#000'; g.strokeText(s, x, y); g.fillStyle = color; g.fillText(s, x, y);
}
function drawTile({ t, x, y }) {
  const s = toScreen(x, y);
  if (PROP[t] && ok(img[`${PROP[t]}_0`])) {
    const k = PROP[t], im = img[`${k}_${hash(x, y) % 6}`], a = ANCH[k], c = toScreen(x + 0.5, y + 0.5);
    if (ok(im)) g.drawImage(im, c.x - a[0], c.y - a[1]);
    return;
  }
  if (t === 7 || t === 4) {
    const im = img[`${t === 7 ? 'wall' : 'boulder'}_${hash(x, y) % 4}`];
    if (ok(im)) g.drawImage(im, s.x - TW / 2, s.y + TH - im.height, TW, im.height);
  } else if (t === 5) drawTree(s.x, s.y + TH / 2, hash(x, y));
}
function drawTree(x, y, h) {
  const H = 70 + (h % 30), W = 26 + (h % 12);
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(x + 10, y + 2, W * 0.8, W * 0.3, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#2b1d12'; g.fillRect(x - 3, y - 14, 6, 16);
  for (let i = 0; i < 4; i++) {
    const yy = y - 12 - i * H / 5, ww = W * (1 - i * 0.2);
    g.fillStyle = ['#13200f', '#172812', '#1b2e15', '#20341a'][i];
    g.beginPath(); g.moveTo(x - ww, yy); g.lineTo(x, yy - H / 3); g.lineTo(x + ww, yy);
    for (let k = 0; k < 5; k++) g.lineTo(x + ww - k * ww / 2.5, yy + ((k % 2) ? 4 : -2));
    g.closePath(); g.fill();
    g.fillStyle = 'rgba(160,170,120,0.08)'; g.beginPath(); g.moveTo(x - ww * 0.2, yy - 2); g.lineTo(x, yy - H / 3); g.lineTo(x - ww, yy); g.fill();
  }
}
// ---------- 해 방향으로 드리우는 그림자 ----------
const SUN = { x: 1.05, y: -0.32 };          // 높이 1픽셀당 그림자가 뻗는 방향 (구운 그림자와 같은 해)
const tmpC = document.createElement('canvas'), tmpG = tmpC.getContext('2d');
function castShadow(im, sx, sy, sw, sh, dx, dy, dw, dh, footX, footY, alpha = 0.42) {
  if (tmpC.width < dw) tmpC.width = Math.ceil(dw); if (tmpC.height < dh) tmpC.height = Math.ceil(dh);
  tmpG.clearRect(0, 0, tmpC.width, tmpC.height); tmpG.globalCompositeOperation = 'source-over';
  tmpG.drawImage(im, sx, sy, sw, sh, 0, 0, dw, dh);
  tmpG.globalCompositeOperation = 'source-in'; tmpG.fillStyle = '#000'; tmpG.fillRect(0, 0, dw, dh);
  // 그림 안 좌표 (u,v) → 화면: 발 기준 가로는 그대로, 높이(발에서 위로)는 해 방향으로 눕힘
  const fu = footX - dx, fv = footY - dy;  // 그림 안에서 발 위치
  g.save(); g.globalAlpha *= alpha;
  g.setTransform(1, 0, -SUN.x, -SUN.y, footX - fu + fv * SUN.x, footY + fv * SUN.y);
  g.drawImage(tmpC, 0, 0, dw, dh, 0, 0, dw, dh);
  g.restore();
}
function shadow(x, y, w = 20) { g.fillStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.ellipse(x, y, w, w * 0.35, 0, 0, Math.PI * 2); g.fill(); }
function hpBar(x, y, hp, max, color = '#c0281f') {
  if (deferUI) { uiQ.push(() => hpBar(x, y, hp, max, color)); return; }
  g.fillStyle = '#000'; g.fillRect(x - 18, y, 36, 4); g.fillStyle = color; g.fillRect(x - 18, y, 36 * Math.max(0, hp) / max, 4);
}
// 고른 대상 발밑 원: 보통은 금색, 두 번 눌러 '계속 공격' 중이면 빨갛게 맥박 치며 칼 표시
let keepId = null, keepAt = 0;   // 방금 두 번 누른 대상 (서버 답이 오기 전 잠깐)
function selRing(x, y, k = 1) {
  if (targetId && state && (state.self.atk === targetId || (keepId === targetId && performance.now() - keepAt < 400))) {
    const t = performance.now() / 1000, pulse = 0.5 + 0.5 * Math.sin(t * 7);
    g.save(); g.shadowColor = '#ff2010'; g.shadowBlur = 10 + pulse * 8;
    g.strokeStyle = `rgba(255,${40 + pulse * 50 | 0},30,${0.75 + pulse * 0.25})`; g.lineWidth = 3;
    g.beginPath(); g.ellipse(x, y, 28 * k, 11 * k, 0, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 1.5; g.globalAlpha = 0.5 * (1 - pulse); g.beginPath(); g.ellipse(x, y, (28 + 8 * pulse) * k, (11 + 3 * pulse) * k, 0, 0, Math.PI * 2); g.stroke();
    // 앞뒤 작은 세모 (조준 표시)
    g.globalAlpha = 1; g.fillStyle = '#ff3a20';
    for (const sx of [-1, 1]) { const ex = x + sx * 28 * k; g.beginPath(); g.moveTo(ex + sx * 7, y); g.lineTo(ex + sx * 1, y - 4); g.lineTo(ex + sx * 1, y + 4); g.fill(); }
    g.restore();
  } else { g.strokeStyle = '#ffd36a'; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, 26 * k, 10 * k, 0, 0, Math.PI * 2); g.stroke(); }
}
// 휘장(옛 변신 망토): 변신 모습 그림 묶음(assets/chars/tf_<이름>/<자세 무기>/), 빛 기운 색, 그림이 아직 없을 때 덧칠
const TFS = {
  wolf: { w: 'shortsword', col: '#c9a46a', fx: 'fang', tint: 'sepia(0.5) saturate(0.6) brightness(0.8)' },
  edge: { w: 'bow', col: '#7fffd0', fx: 'spark', tint: 'hue-rotate(120deg) saturate(0.8)' },
  crescent: { w: 'spear', col: '#ff2a3a', fx: 'moon', tint: 'sepia(0.6) hue-rotate(-40deg) saturate(2) brightness(0.7)' },
  rock: { w: 'greatsword', col: '#b8a888', fx: 'dust', tint: 'grayscale(0.8) brightness(0.75)' },
  isle: { w: 'longsword', col: '#40d0c0', fx: 'bubble', tint: 'hue-rotate(150deg) saturate(1.2)' },
  ice: { w: 'spear', col: '#a8e8ff', fx: 'frost', tint: 'hue-rotate(180deg) saturate(0.5) brightness(1.3)' },
  gale: { w: 'shortsword', col: '#d8fff0', fx: 'wind', tint: 'opacity(0.7) brightness(1.6) saturate(0.2)' },
  kingfisher: { w: 'shortsword', col: '#30a8ff', fx: 'feather', tint: 'hue-rotate(190deg) saturate(1.6)' },
  shade: { w: 'shortsword', col: '#4a2a6a', fx: 'smoke', tint: 'brightness(0.25) saturate(0)' },
  stars: { w: 'longsword', col: '#ffd860', fx: 'stars', tint: 'brightness(0.45) sepia(0.4)' },
  ember: { w: 'greatsword', col: '#ff6a10', fx: 'ember', tint: 'sepia(1) saturate(3) hue-rotate(-20deg) brightness(0.8)' },
  drum: { w: 'bow', col: '#dfe6f0', fx: 'ring', tint: 'grayscale(0.6) brightness(1.3)' },
  lion: { w: 'longsword', col: '#ffc850', fx: 'rich', tint: 'brightness(1.2) sepia(0.3)' },
  giant: { w: 'greatsword', col: '#ff8a30', fx: 'rich', tint: 'brightness(0.7)' },
  warcry: { w: 'axe', col: '#ff3020', fx: 'rich', tint: 'sepia(0.5) saturate(2) hue-rotate(-30deg)' },
  hawk: { w: 'bow', col: '#ffd070', fx: 'rich', tint: 'sepia(0.6)' },
  radiance: { w: 'longsword', col: '#fff0a0', fx: 'rich', tint: 'brightness(1.4)' },
  angel: { w: 'longsword', col: '#a8d8ff', fx: 'rich', tint: 'brightness(1.3) saturate(0.5)' },
  shadowblade: { w: 'shortsword', col: '#b050ff', fx: 'rich', tint: 'brightness(0.35)' },
  viper: { w: 'shortsword', col: '#80ff40', fx: 'rich', tint: 'hue-rotate(60deg) saturate(1.5)' },
  storm: { w: 'spear', col: '#60b8ff', fx: 'rich', tint: 'hue-rotate(190deg)' },
  dragoon: { w: 'spear', col: '#ff5020', fx: 'rich', tint: 'sepia(1) saturate(3) hue-rotate(-30deg)' },
  frenzy: { w: 'axe', col: '#ff1a10', fx: 'rich', tint: 'sepia(0.4) saturate(2.5) hue-rotate(-40deg) brightness(0.8)' },
  bear: { w: 'axe', col: '#ffa040', fx: 'rich', tint: 'sepia(0.8) brightness(0.7)' },
};
// 휘장마다 화려한 꾸밈: 빛 색 셋(c 진한·l 밝은·d 깊은), 흩날리는 조각 모양(p), 조각이 떠오르는지(1)·떨어지는지(-1),
// 발밑 문양 꼭지 수(n), 등 뒤 장식(back), 휘두르기 모양(sw: arc 휘두름 · thrust 찌르기 · charge 활 시위 · claw 할퀴기 · slam 내려찍기)
const TFK = {
  wolf:     { c: '#c9a46a', l: '#fff0d8', d: '#ff3a2a', p: 'fang', rise: 1, n: 3, back: 'none', sw: 'claw' },
  edge:     { c: '#30e0b0', l: '#c8fff0', d: '#0a7060', p: 'shard', rise: 1, n: 6, back: 'blades', sw: 'charge' },
  crescent: { c: '#ff2030', l: '#ffb0b8', d: '#6a0010', p: 'moon', rise: -1, n: 5, back: 'moon', sw: 'arc' },
  rock:     { c: '#c8b080', l: '#fff0c8', d: '#6a5a3a', p: 'rock', rise: -1, n: 6, back: 'none', sw: 'slam' },
  isle:     { c: '#40d0c0', l: '#d8fff8', d: '#0a6a68', p: 'bubble', rise: 1, n: 8, back: 'ring', sw: 'arc' },
  ice:      { c: '#9fe0ff', l: '#ffffff', d: '#2a7ab0', p: 'shard', rise: -1, n: 6, back: 'shards', sw: 'thrust' },
  ember:    { c: '#ff6a10', l: '#ffe08a', d: '#a01800', p: 'flame', rise: 1, n: 7, back: 'flames', sw: 'arc' },
  drum:     { c: '#dfe6f0', l: '#ffffff', d: '#6a7a98', p: 'note', rise: 1, n: 8, back: 'ring', sw: 'charge' },
  lion:     { c: '#ffc040', l: '#fff4c0', d: '#a06010', p: 'star', rise: 1, n: 8, back: 'mane', sw: 'arc' },
  giant:    { c: '#ff8a30', l: '#ffd8a0', d: '#5a2a10', p: 'rock', rise: -1, n: 4, back: 'chains', sw: 'slam' },
  warcry:   { c: '#ff3020', l: '#ffb090', d: '#600a04', p: 'drop', rise: -1, n: 5, back: 'skulls', sw: 'slam' },
  hawk:     { c: '#ffc860', l: '#fff0c8', d: '#7a4a10', p: 'feather', rise: -1, n: 6, back: 'wings', sw: 'charge' },
  radiance: { c: '#ffe880', l: '#ffffff', d: '#c09020', p: 'cross', rise: 1, n: 12, back: 'halo', sw: 'arc' },
  angel:    { c: '#a8d8ff', l: '#ffffff', d: '#4a80c0', p: 'feather', rise: -1, n: 8, back: 'wings', sw: 'arc' },
  shadowblade: { c: '#b050ff', l: '#f0c8ff', d: '#30084a', p: 'blade', rise: 1, n: 6, back: 'blades', sw: 'arc' },
  viper:    { c: '#70f040', l: '#e0ffc0', d: '#1a5a08', p: 'drop', rise: -1, n: 5, back: 'snake', sw: 'arc' },
  storm:    { c: '#60b8ff', l: '#ffffff', d: '#1a40a0', p: 'bolt', rise: 1, n: 6, back: 'bolts', sw: 'thrust' },
  dragoon:  { c: '#ff5020', l: '#ffd080', d: '#7a0a04', p: 'flame', rise: 1, n: 6, back: 'wings', sw: 'thrust' },
  frenzy:   { c: '#ff1a10', l: '#ff9080', d: '#500000', p: 'drop', rise: 1, n: 3, back: 'flames', sw: 'slam' },
  bear:     { c: '#ffa040', l: '#ffe0b0', d: '#5a3010', p: 'fang', rise: -1, n: 4, back: 'none', sw: 'claw' },
  // 이동용 (공격 없음 → 입은 모습 꾸밈만)
  gale:     { c: '#a8ffe0', l: '#ffffff', d: '#208a70', p: 'feather', rise: 1, n: 6, back: 'ring', sw: 'arc' },
  kingfisher: { c: '#30a8ff', l: '#ffd080', d: '#0a3a8a', p: 'feather', rise: -1, n: 6, back: 'wings', sw: 'arc' },
  shade:    { c: '#9a50ff', l: '#e0c0ff', d: '#1a0430', p: 'blade', rise: 1, n: 5, back: 'blades', sw: 'arc' },
};
// 작은 조각 하나 그리기 (x, y 중심, r 크기, a 회전)
function shapeAt(kind, x, y, r, a = 0) {
  g.save(); g.translate(x, y); g.rotate(a); g.beginPath();
  if (kind === 'star') { for (let q = 0; q < 10; q++) { const rr = q % 2 ? r * 0.4 : r, b = q * Math.PI / 5 - Math.PI / 2; g.lineTo(Math.cos(b) * rr, Math.sin(b) * rr); } g.fill(); }
  else if (kind === 'shard') { g.moveTo(0, -r * 1.4); g.lineTo(r * 0.45, 0); g.lineTo(0, r * 1.4); g.lineTo(-r * 0.45, 0); g.fill(); }
  else if (kind === 'flame') { g.moveTo(0, -r * 1.6); g.quadraticCurveTo(r, -r * 0.2, 0, r); g.quadraticCurveTo(-r, -r * 0.2, 0, -r * 1.6); g.fill(); }
  else if (kind === 'drop') { g.moveTo(0, -r * 1.3); g.quadraticCurveTo(r, r * 0.2, 0, r); g.quadraticCurveTo(-r, r * 0.2, 0, -r * 1.3); g.fill(); }
  else if (kind === 'feather') { g.ellipse(0, 0, r * 0.4, r * 1.5, 0, 0, 7); g.fill(); g.strokeStyle = '#ffffff88'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(0, -r * 1.4); g.lineTo(0, r * 1.5); g.stroke(); }
  else if (kind === 'bolt') { g.lineWidth = Math.max(1, r * 0.4); g.strokeStyle = g.fillStyle; g.moveTo(-r * 0.3, -r * 1.4); g.lineTo(r * 0.4, -r * 0.2); g.lineTo(-r * 0.3, r * 0.1); g.lineTo(r * 0.3, r * 1.4); g.stroke(); }
  else if (kind === 'bubble') { g.lineWidth = 1; g.strokeStyle = g.fillStyle; g.arc(0, 0, r, 0, 7); g.stroke(); g.beginPath(); g.arc(-r * 0.35, -r * 0.35, r * 0.25, 0, 7); g.fill(); }
  else if (kind === 'fang') { g.moveTo(-r * 0.5, -r); g.lineTo(r * 0.5, -r); g.lineTo(0, r * 1.3); g.fill(); }
  else if (kind === 'moon') { g.arc(0, 0, r, 0.6, 5.7); g.arc(r * 0.45, 0, r * 0.8, 5.5, 0.8, true); g.fill(); }
  else if (kind === 'rock') { for (let q = 0; q < 6; q++) { const b = q * 1.047, rr = r * (0.75 + 0.25 * ((q * 7) % 3) / 2); g.lineTo(Math.cos(b) * rr, Math.sin(b) * rr); } g.fill(); }
  else if (kind === 'cross') { g.fillRect(-r * 0.22, -r * 1.2, r * 0.44, r * 2.4); g.fillRect(-r * 0.8, -r * 0.55, r * 1.6, r * 0.4); }
  else if (kind === 'blade') { g.moveTo(0, -r * 1.6); g.lineTo(r * 0.3, r * 0.6); g.lineTo(0, r); g.lineTo(-r * 0.3, r * 0.6); g.fill(); }
  else if (kind === 'note') { g.arc(0, r * 0.6, r * 0.5, 0, 7); g.fill(); g.fillRect(r * 0.35, -r * 1.2, r * 0.18, r * 1.8); }
  else { g.arc(0, 0, r * 0.6, 0, 7); g.fill(); }
  g.restore();
}
// 휘장을 입은 모습: 몸 뒤 빛, 발밑 돌아가는 문양, 등 뒤 장식, 몸 둘레를 도는 조각, 떠오르거나 떨어지는 조각, 반짝이 가루
function richAura(tf, x, base, front) {
  const K = TFK[tf]; if (!K) return; const t = performance.now() / 1000;
  g.save(); g.globalCompositeOperation = 'lighter';
  if (!front) {
    let gr = g.createRadialGradient(x, base - 55, 4, x, base - 55, 95); gr.addColorStop(0, K.c + '70'); gr.addColorStop(0.5, K.d + '30'); gr.addColorStop(1, K.d + '00');
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, base - 55, 62, 95, 0, 0, 7); g.fill();
    // 발밑 문양: 두 겹 고리 + n개 꼭지 별 + 고리 위 작은 조각
    g.strokeStyle = K.c; g.lineWidth = 1.5; g.globalAlpha = 0.75 + 0.2 * Math.sin(t * 2);
    g.beginPath(); g.ellipse(x, base, 42, 15, 0, 0, 7); g.stroke(); g.globalAlpha *= 0.6; g.beginPath(); g.ellipse(x, base, 33, 12, 0, 0, 7); g.stroke();
    g.beginPath(); const n = K.n; for (let i = 0; i <= n * 2; i++) { const a = i * Math.PI / n + t * 0.5, r = i % 2 ? 13 : 32; g.lineTo(x + Math.cos(a) * r, base + Math.sin(a) * r * 0.38); } g.stroke();
    g.fillStyle = K.l; for (let i = 0; i < n; i++) { const a = i * 2 * Math.PI / n - t * 0.4; g.globalAlpha = 0.8; shapeAt(K.p, x + Math.cos(a) * 42, base + Math.sin(a) * 15, 2.5, a); }
    // 등 뒤 장식
    g.globalAlpha = 0.8; g.strokeStyle = K.c; g.fillStyle = K.c;
    const bx = x, by = base - 80;
    if (K.back === 'halo') { g.lineWidth = 2.5; g.beginPath(); g.arc(bx, by, 36, 0, 7); g.stroke(); for (let i = 0; i < 12; i++) { const a = i * 0.5236 + t * 0.3; g.fillStyle = K.l; shapeAt('shard', bx + Math.cos(a) * 42, by + Math.sin(a) * 42, 3, a + Math.PI / 2); } }
    else if (K.back === 'ring') { g.lineWidth = 2; for (let k = 0; k < 2; k++) { g.globalAlpha = 0.6 - k * 0.25; g.beginPath(); g.arc(bx, by, 30 + k * 9 + 3 * Math.sin(t * 3 + k), 0, 7); g.stroke(); } }
    else if (K.back === 'wings') { for (const sd of [-1, 1]) for (let k = 0; k < 6; k++) { g.globalAlpha = 0.55 - k * 0.06; g.fillStyle = k % 2 ? K.l : K.c; shapeAt('feather', bx + sd * (14 + k * 8), by + 4 + k * 4 + Math.sin(t * 2 + k) * 2, 4 + k * 0.4, sd * (0.9 + k * 0.12)); } }
    else if (K.back === 'mane') { for (let k = 0; k < 13; k++) { const a = Math.PI * (1.05 + k / 13 * 0.9); g.globalAlpha = 0.5; g.fillStyle = k % 2 ? K.l : K.c; shapeAt('flame', bx + Math.cos(a) * 30, by + 18 + Math.sin(a) * 30, 4.5, a + Math.PI / 2); } }
    else if (K.back === 'flames') { for (let k = 0; k < 7; k++) { const ph = (t * 1.5 + k / 7) % 1; g.globalAlpha = 0.6 * (1 - ph); g.fillStyle = k % 2 ? K.l : K.c; shapeAt('flame', bx + (k - 3) * 9, by + 25 - ph * 30, 6 - ph * 3); } }
    else if (K.back === 'blades' || K.back === 'shards') { for (let k = 0; k < 7; k++) { const a = Math.PI * (1.1 + k / 7 * 0.8); g.globalAlpha = 0.7; g.fillStyle = k % 2 ? K.l : K.c; shapeAt(K.back === 'blades' ? 'blade' : 'shard', bx + Math.cos(a) * 34, by + 20 + Math.sin(a) * 30, 4, a + Math.PI / 2); } }
    else if (K.back === 'bolts') { for (let k = 0; k < 4; k++) { if (Math.sin(t * 9 + k * 2) < 0.3) continue; g.globalAlpha = 0.9; g.fillStyle = k % 2 ? K.l : K.c; shapeAt('bolt', bx + (k - 1.5) * 20, by + 10 + (k % 2) * 8, 9, (k - 1.5) * 0.3); } }
    else if (K.back === 'moon') { g.globalAlpha = 0.75; g.fillStyle = K.c; shapeAt('moon', bx, by, 26, -0.5 + Math.sin(t) * 0.1); }
    else if (K.back === 'chains') { g.lineWidth = 2; for (let k = 0; k < 10; k++) { g.globalAlpha = 0.6; g.beginPath(); g.ellipse(bx - 30 + k * 6.5, by + 10 + Math.sin(k * 0.7 + t * 2) * 6, 3.5, 2.2, k % 2 ? 0 : 1.5, 0, 7); g.stroke(); } }
    else if (K.back === 'skulls') { for (let k = 0; k < 3; k++) { g.globalAlpha = 0.6; g.fillStyle = K.l; g.beginPath(); g.arc(bx + (k - 1) * 20, by + 8 + Math.abs(k - 1) * 6, 5, 0, 7); g.fill(); g.fillStyle = K.d; g.fillRect(bx + (k - 1) * 20 - 3, by + 7 + Math.abs(k - 1) * 6, 2, 2); g.fillRect(bx + (k - 1) * 20 + 1, by + 7 + Math.abs(k - 1) * 6, 2, 2); } }
    else if (K.back === 'snake') { g.lineWidth = 3; g.globalAlpha = 0.7; g.beginPath(); for (let k = 0; k <= 30; k++) { const u = k / 30; g.lineTo(bx - 30 + u * 60, by + 15 + Math.sin(u * 9 + t * 3) * 9 * (1 - Math.abs(u - 0.5))); } g.stroke(); }
    // 뒤쪽을 도는 조각 (몸 뒤로 지나가는 반쪽)
    g.fillStyle = K.c; for (let i = 0; i < 7; i++) { const a = i * Math.PI * 2 / 7 + t * 0.9; if (Math.sin(a) >= 0) continue; g.globalAlpha = 0.55; shapeAt(K.p, x + Math.cos(a) * 46, base - 62 + Math.sin(a) * 15, 3, a); }
  } else {
    // 앞쪽을 도는 조각 (크게 반짝임)
    for (let i = 0; i < 7; i++) { const a = i * Math.PI * 2 / 7 + t * 0.9; if (Math.sin(a) < 0) continue;
      const px = x + Math.cos(a) * 46, py = base - 62 + Math.sin(a) * 15, tw = 0.7 + 0.3 * Math.sin(t * 6 + i * 2);
      const gr = g.createRadialGradient(px, py, 0, px, py, 12); gr.addColorStop(0, K.l); gr.addColorStop(1, K.c + '00'); g.globalAlpha = tw; g.fillStyle = gr; g.beginPath(); g.arc(px, py, 12, 0, 7); g.fill();
      g.fillStyle = K.l; shapeAt(K.p, px, py, 4.2 * tw, a + t); }
    // 떠오르거나 떨어지는 조각
    for (let i = 0; i < 9; i++) { const ph = (t * 0.55 + i / 9) % 1, py = K.rise > 0 ? base - 5 - ph * 115 : base - 125 + ph * 115;
      g.globalAlpha = Math.sin(ph * Math.PI) * 0.9; g.fillStyle = i % 3 ? K.c : K.l; shapeAt(K.p, x + Math.sin(i * 5.7 + t * 0.7) * 32, py, 2.6, i + t * (K.p === 'feather' ? 1.5 : 0.5)); }
    // 반짝이 가루
    g.fillStyle = K.l; for (let i = 0; i < 10; i++) { const ph = (t * 0.45 + i / 10) % 1; g.globalAlpha = Math.sin(ph * Math.PI); g.fillRect(x + Math.sin(i * 4.3 + t) * 28, base - 10 - ph * 105, 2, 2); }
  }
  g.restore();
}
// 휘장 평타: 휘두르는 쪽이 화려하게 — 모양(sw)마다 궤적, 날 끝의 큰 빛, 궤적을 따라 흩날리는 조각, 다 휘두른 순간 터지는 고리와 조각
function richSwing(e, sx, base) {
  const K = TFK[e.tf]; if (!K) return; if (!(e.anim >= 120 && e.anim < 470)) return;
  const u = Math.min(1, (e.anim - 120) / 200), fade = 1 - Math.max(0, (e.anim - 330) / 140), th = (90 - 45 * e.dir) * Math.PI / 180, side = Math.cos(th) >= 0 ? 1 : -1;
  const cy = base - 52, now = performance.now();
  g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
  const glow = (px, py, R, a) => { const gr = g.createRadialGradient(px, py, 1, px, py, R); gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(0.3, K.c + Math.round(a * 200).toString(16).padStart(2, '0')); gr.addColorStop(1, K.c + '00'); g.globalAlpha = 1; g.fillStyle = gr; g.beginPath(); g.arc(px, py, R, 0, 7); g.fill(); };
  let tip;
  if (K.sw === 'arc' || K.sw === 'slam') {
    const a0d = K.sw === 'slam' ? -160 : -170, a1d = K.sw === 'slam' ? 30 : 55, a0 = th + side * a0d * Math.PI / 180, a1 = th + side * a1d * Math.PI / 180,   // 뒤(머리 위)에서 시작해 앞쪽으로 휘어 끝남
    cur = a0 + (a1 - a0) * u, R = K.sw === 'slam' ? 100 : 106, sq = 0.6;
    const halo = g.createRadialGradient(sx, cy, 4, sx, cy, 110); halo.addColorStop(0, K.c + Math.round(90 * fade).toString(16).padStart(2, '0')); halo.addColorStop(1, K.c + '00'); g.fillStyle = halo; g.beginPath(); g.ellipse(sx, cy + 10, 110, 70, 0, 0, 7); g.fill();
    for (const [rr, w, col] of [[R + 8, 22, K.d], [R, 11, K.c], [R - 8, 4, K.l]]) {
      g.save(); g.translate(sx, cy + 14); g.scale(1, sq);
      for (let i = 0; i < 12; i++) { const f0 = a0 + (cur - a0) * (i / 12), f1 = a0 + (cur - a0) * ((i + 1) / 12), k = (i + 1) / 12; g.globalAlpha = 0.85 * k * k * fade; g.strokeStyle = col; g.lineWidth = 2 + w * k * k; g.beginPath(); g.arc(0, 0, rr, Math.min(f0, f1), Math.max(f0, f1)); g.stroke(); }
      g.restore();
    }
    tip = { x: sx + Math.cos(cur) * R, y: cy + 14 + Math.sin(cur) * R * sq };
    g.fillStyle = K.l; for (let i = 1; i <= 6; i++) { const a = a0 + (cur - a0) * (i / 6.5), rr = R + Math.sin(i * 2.3) * 12; g.globalAlpha = fade * (0.4 + 0.6 * i / 6); shapeAt(K.p, sx + Math.cos(a) * rr, cy + 14 + Math.sin(a) * rr * sq, 3 + i * 0.5, a); }
  } else if (K.sw === 'thrust') {
    const L = 30 + 120 * u, x0 = sx + Math.cos(th) * 18, y0 = cy + 18 + Math.sin(th) * 8, x1 = x0 + Math.cos(th) * L, y1 = y0 + Math.sin(th) * L * 0.5;
    for (const [w, col] of [[14, K.d], [7, K.c], [2.5, K.l]]) { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, col + '00'); gr.addColorStop(1, col); g.globalAlpha = fade; g.strokeStyle = gr; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
    for (let k = 0; k < 3; k++) { const kk = (u * 2 + k / 3) % 1; g.globalAlpha = fade * (1 - kk) * 0.7; g.strokeStyle = K.c; g.lineWidth = 2; g.beginPath(); g.ellipse(x0 + Math.cos(th) * L * kk, y0 + Math.sin(th) * L * kk * 0.5, 6 + 10 * kk, 10 + 16 * kk, th, 0, 7); g.stroke(); }
    g.fillStyle = K.l; for (let i = 0; i < 6; i++) { const d = L * (0.2 + i * 0.14); g.globalAlpha = fade; shapeAt(K.p, x0 + Math.cos(th) * d + Math.sin(i * 3) * 9, y0 + Math.sin(th) * d * 0.5 + Math.cos(i * 3) * 7, 3.2, th + i); }
    tip = { x: x1, y: y1 };
  } else if (K.sw === 'claw') {
    for (let i = 0; i < 4; i++) { const o = (i - 1.5) * 10, L = 20 + 80 * u, x0 = sx + Math.cos(th) * 14 - Math.sin(th) * o, y0 = cy + Math.sin(th) * 8 + Math.cos(th) * o * 0.5, x1 = x0 + Math.cos(th + side * 0.3) * L, y1 = y0 + Math.sin(th + side * 0.3) * L * 0.55;
      for (const [w, col] of [[7, K.d], [3.5, K.c], [1.5, '#ffffff']]) { g.globalAlpha = fade; g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
      if (i === 1) tip = { x: x1, y: y1 }; }
  } else {   // charge: 활 시위를 당길 때 손끝에 빛이 모이고 조각이 빨려 들어감
    const hx = sx + Math.cos(th) * 22, hy = cy - 30 + Math.sin(th) * 10, k = Math.min(1, u * 1.4);
    glow(hx, hy, 14 + 26 * k, fade);
    g.fillStyle = K.l; for (let i = 0; i < 8; i++) { const a = i * 0.785 + now / 150, d = 34 * (1 - k) + 6; g.globalAlpha = fade; shapeAt(K.p, hx + Math.cos(a) * d, hy + Math.sin(a) * d, 2.6, a); }
    g.strokeStyle = K.c; for (let r = 0; r < 2; r++) { const kk = (u + r / 2) % 1; g.globalAlpha = fade * (1 - kk) * 0.8; g.lineWidth = 2; g.beginPath(); g.ellipse(sx, base, 20 + kk * 60, (20 + kk * 60) * 0.4, 0, 0, 7); g.stroke(); }
    g.restore(); return;
  }
  // 날 끝: 큰 빛 + 십자 빛줄기 + 조각
  const tw = 1 + 0.25 * Math.sin(now / 40); glow(tip.x, tip.y, 40 * tw, fade);
  g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.globalAlpha = fade; g.beginPath(); g.moveTo(tip.x - 34 * tw, tip.y); g.lineTo(tip.x + 34 * tw, tip.y); g.moveTo(tip.x, tip.y - 24 * tw); g.lineTo(tip.x, tip.y + 24 * tw); g.stroke();
  g.fillStyle = '#ffffff'; shapeAt(K.p, tip.x, tip.y, 7, now / 200);
  // 다 휘두른 순간: 앞쪽으로 고리와 조각이 퍼짐 (내려찍기는 땅이 갈라지듯 크게)
  if (u > 0.85) { const k = Math.min(1, (e.anim - 290) / 180), fx0 = K.sw === 'slam' ? sx + Math.cos(th) * 60 : sx + Math.cos(th) * 70, fy0 = K.sw === 'slam' ? base + Math.sin(th) * 22 : cy + 14 + Math.sin(th) * 40;
    g.globalAlpha = (1 - k) * 0.9; g.strokeStyle = K.c; g.lineWidth = 4 * (1 - k) + 1; g.beginPath(); g.ellipse(fx0, fy0, 20 + (K.sw === 'slam' ? 90 : 70) * k, (20 + (K.sw === 'slam' ? 90 : 70) * k) * 0.5, 0, 0, 7); g.stroke();
    if (K.sw === 'slam') { g.strokeStyle = K.l; g.lineWidth = 2; for (let i = 0; i < 7; i++) { const a = i * 0.9; g.globalAlpha = 1 - k; g.beginPath(); g.moveTo(fx0, fy0); g.lineTo(fx0 + Math.cos(a) * 70 * k, fy0 + Math.sin(a) * 30 * k); g.stroke(); } }
    g.fillStyle = K.l; for (let i = 0; i < 10; i++) { const a = th + (i - 4.5) * 0.28, d = 20 + 110 * k; g.globalAlpha = 1 - k; shapeAt(K.p, fx0 + Math.cos(a) * d, fy0 + Math.sin(a) * d * 0.55, 4 * (1 - k) + 1.5, a); } }
  g.restore();
}
// 변신 평타: 휘두를 때 변신마다 다른 빛 궤적 + 흩날림 (공격 그림 2~5장 사이)
function tfSwing(e, sx, base) {
  if (e.tf !== 'stars' && TFK[e.tf]) return richSwing(e, sx, base);
  const T = TFS[e.tf]; if (!T || T.fx === 'wind' || T.fx === 'feather' || T.fx === 'smoke') return;
  if (!(e.anim >= 120 && e.anim < 460)) return;
  const u = Math.min(1, (e.anim - 120) / 200), fade = 1 - Math.max(0, (e.anim - 320) / 140), th = (90 - 45 * e.dir) * Math.PI / 180, side = Math.cos(th) >= 0 ? 1 : -1;
  const cy = base - 52, c = T.col, now = performance.now();
  g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
  const arc = (R, a0d, a1d, w, col, sq = 0.6) => {   // 앞쪽으로 휘는 빛 궤적
    const a0 = th + side * a0d * Math.PI / 180, a1 = th + side * a1d * Math.PI / 180, cur = a0 + (a1 - a0) * u;   // 뒤에서 시작해 앞으로
    g.save(); g.translate(sx, cy + 14); g.scale(1, sq);
    for (let i = 0; i < 12; i++) { const f0 = a0 + (cur - a0) * (i / 12), f1 = a0 + (cur - a0) * ((i + 1) / 12), k = (i + 1) / 12;
      g.globalAlpha = 0.85 * k * k * fade; g.strokeStyle = col; g.lineWidth = 2 + w * k * k; g.beginPath(); g.arc(0, 0, R, Math.min(f0, f1), Math.max(f0, f1)); g.stroke(); }
    g.globalAlpha = fade; g.strokeStyle = '#ffffff'; g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, R, Math.min(cur - 0.25 * side, cur), Math.max(cur - 0.25 * side, cur)); g.stroke();
    g.restore(); return { x: sx + Math.cos(cur) * R, y: cy + 14 + Math.sin(cur) * R * sq };
  };
  const star = (x, y, r) => { g.beginPath(); for (let q = 0; q < 10; q++) { const rr = q % 2 ? r * 0.4 : r, a = q * Math.PI / 5 - Math.PI / 2; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.fill(); };
  if (T.fx === 'fang') {   // 이리: 세 갈래 발톱 자국이 앞으로 긁힘
    for (let i = 0; i < 3; i++) { const o = (i - 1) * 10, L = 20 + 60 * u, x0 = sx + Math.cos(th) * 14 - Math.sin(th) * o, y0 = cy + Math.sin(th) * 8 + Math.cos(th) * o * 0.5;
      g.globalAlpha = fade; g.strokeStyle = i === 1 ? '#ffffff' : '#fff0d8'; g.lineWidth = 4 - Math.abs(i - 1); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + Math.cos(th + side * 0.3) * L, y0 + Math.sin(th + side * 0.3) * L * 0.55); g.stroke();
      g.strokeStyle = '#ff3a2a'; g.globalAlpha = fade * 0.5; g.lineWidth = 1; g.stroke(); }
  } else if (T.fx === 'moon') {   // 초승달: 붉은 초승달이 크게 그어짐
    const p = arc(92, -170, 60, 14, '#ff2030', 0.55); g.fillStyle = '#ffd0d0'; g.globalAlpha = fade; g.beginPath(); g.arc(p.x, p.y, 4, 0, 7); g.fill();
  } else if (T.fx === 'dust') {   // 바위: 무거운 내려찍기 + 흙먼지
    g.globalCompositeOperation = 'source-over'; arc(84, -160, 30, 10, '#e8d8b0', 0.6);
    if (u > 0.8) { const k = (u - 0.8) / 0.2, gx = sx + Math.cos(th) * 60, gy = base + Math.sin(th) * 22; g.globalAlpha = fade * 0.6; g.fillStyle = '#7a6a52'; for (let i = 0; i < 8; i++) { const a = i * 0.8; g.beginPath(); g.arc(gx + Math.cos(a) * 26 * k, gy + Math.sin(a) * 9 * k - 6 * k, 6 + 4 * k, 0, 7); g.fill(); } }
  } else if (T.fx === 'bubble') {   // 섬: 물살 궤적 + 물방울
    const p = arc(80, -140, 30, 10, '#40d0c0'); g.strokeStyle = '#d8fff8'; g.lineWidth = 1.5;
    for (let i = 0; i < 6; i++) { const ph = ((now / 300) + i / 6) % 1; g.globalAlpha = fade * (1 - ph); g.beginPath(); g.arc(p.x + Math.sin(i * 2.1) * 14 * ph, p.y - 20 * ph, 2 + i % 3, 0, 7); g.stroke(); }
  } else if (T.fx === 'frost') {   // 얼음: 서리 찌르기 + 얼음 조각
    const L = 30 + 90 * u, x0 = sx + Math.cos(th) * 18, y0 = cy + 20 + Math.sin(th) * 8;
    const gr = g.createLinearGradient(x0, y0, x0 + Math.cos(th) * L, y0 + Math.sin(th) * L * 0.5); gr.addColorStop(0, 'rgba(168,232,255,0)'); gr.addColorStop(1, `rgba(216,244,255,${fade})`);
    g.strokeStyle = gr; g.lineWidth = 7; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + Math.cos(th) * L, y0 + Math.sin(th) * L * 0.5); g.stroke();
    g.fillStyle = '#e8faff'; for (let i = 0; i < 5; i++) { const d = L * (0.3 + i * 0.15), x = x0 + Math.cos(th) * d + Math.sin(i * 3) * 8, y = y0 + Math.sin(th) * d * 0.5 + Math.cos(i * 3) * 6; g.globalAlpha = fade; g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x + 3, y); g.lineTo(x, y + 6); g.lineTo(x - 3, y); g.fill(); }
  } else if (T.fx === 'stars') {   // 별무리: 휘두르는 쪽이 화려하게 — 두 겹 금빛 궤적, 칼끝의 큰 별, 휘두를 때 터지는 빛, 궤적을 따라 이어지는 별자리
    const halo = g.createRadialGradient(sx, cy, 4, sx, cy, 110); halo.addColorStop(0, `rgba(255,224,138,${0.35 * fade})`); halo.addColorStop(1, 'rgba(255,200,80,0)');
    g.fillStyle = halo; g.beginPath(); g.ellipse(sx, cy + 10, 110, 70, 0, 0, 7); g.fill();
    arc(112, -170, 55, 22, '#ffb030', 0.6); arc(104, -170, 55, 10, '#ffe08a', 0.6); const p = arc(96, -170, 55, 4, '#fff6d0', 0.6);
    const a0 = th + side * -170 * Math.PI / 180, a1 = th + side * 55 * Math.PI / 180, cur = a0 + (a1 - a0) * u;
    // 궤적을 따라 남는 별자리: 별 여섯이 가는 선으로 이어짐
    const pts = []; for (let i = 1; i <= 6; i++) { const a = a0 + (cur - a0) * (i / 6.5), R = 104 + Math.sin(i * 2.3) * 12; pts.push([sx + Math.cos(a) * R, cy + 14 + Math.sin(a) * R * 0.6]); }
    g.strokeStyle = '#fff0c0'; g.lineWidth = 1; g.globalAlpha = 0.7 * fade; g.beginPath(); pts.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.lineTo(p.x, p.y); g.stroke();
    g.fillStyle = '#fff6d0'; pts.forEach((q, i) => { g.globalAlpha = fade * (0.5 + 0.5 * i / 6); star(q[0], q[1], 3 + i * 0.5); });
    // 칼끝: 크고 밝은 별 + 십자 빛줄기
    const tw = 1 + 0.25 * Math.sin(now / 40); let gr = g.createRadialGradient(p.x, p.y, 1, p.x, p.y, 46 * tw); gr.addColorStop(0, `rgba(255,255,240,${fade})`); gr.addColorStop(0.3, `rgba(255,216,96,${0.8 * fade})`); gr.addColorStop(1, 'rgba(255,170,40,0)');
    g.globalAlpha = 1; g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, 46 * tw, 0, 7); g.fill();
    g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.globalAlpha = fade; g.beginPath(); g.moveTo(p.x - 40 * tw, p.y); g.lineTo(p.x + 40 * tw, p.y); g.moveTo(p.x, p.y - 28 * tw); g.lineTo(p.x, p.y + 28 * tw); g.stroke();
    g.fillStyle = '#ffffff'; star(p.x, p.y, 9);
    // 다 휘두른 순간: 앞쪽으로 금빛 충격 고리와 별 조각이 퍼짐
    if (u > 0.85) { const k = Math.min(1, (e.anim - 290) / 170), fx0 = sx + Math.cos(th) * 70, fy0 = cy + 14 + Math.sin(th) * 40;
      g.globalAlpha = (1 - k) * 0.9; g.strokeStyle = '#ffd860'; g.lineWidth = 4 * (1 - k) + 1; g.beginPath(); g.ellipse(fx0, fy0, 20 + 70 * k, (20 + 70 * k) * 0.5, 0, 0, 7); g.stroke();
      g.fillStyle = '#fff0c0'; for (let i = 0; i < 10; i++) { const a = th + (i - 4.5) * 0.28, d = 20 + 110 * k; g.globalAlpha = 1 - k; star(fx0 + Math.cos(a) * d, fy0 + Math.sin(a) * d * 0.55, 4 * (1 - k) + 1.5); } }
  } else if (T.fx === 'ember') {   // 불티: 불꽃 궤적 + 불똥
    const p = arc(96, -170, 45, 16, '#ff6a10', 0.6); arc(90, -170, 45, 6, '#ffe08a', 0.6);
    g.fillStyle = '#ffb040'; for (let i = 0; i < 10; i++) { const ph = ((now / 260) + i / 10) % 1; g.globalAlpha = fade * (1 - ph); g.fillRect(p.x + Math.sin(i * 7.7) * 22 * ph, p.y - 30 * ph, 3, 3); }
  } else if (T.fx === 'spark' || T.fx === 'ring') {   // 서슬·북소리 (활): 시위를 당길 때 손에 빛이 모임
    const hx = sx + Math.cos(th) * 22, hy = cy - 30 + Math.sin(th) * 10, k = Math.min(1, u * 1.4);
    const gr = g.createRadialGradient(hx, hy, 1, hx, hy, 10 + 22 * k); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, c); gr.addColorStop(1, c + '00'); g.globalAlpha = fade; g.fillStyle = gr; g.beginPath(); g.arc(hx, hy, 10 + 22 * k, 0, 7); g.fill();
    if (T.fx === 'ring') { g.strokeStyle = c; for (let r = 0; r < 3; r++) { const kk = (u + r / 3) % 1; g.globalAlpha = fade * (1 - kk) * 0.8; g.lineWidth = 2; g.beginPath(); g.ellipse(sx, base, 20 + kk * 60, (20 + kk * 60) * 0.4, 0, 0, 7); g.stroke(); } }
    else { g.fillStyle = c; for (let i = 0; i < 6; i++) { const a = i + now / 120; g.globalAlpha = fade; g.fillRect(hx + Math.cos(a) * (24 - 16 * k), hy + Math.sin(a) * (24 - 16 * k), 2, 2); } }
  }
  g.restore();
}
// 별무리 망토를 입은 모습: 금빛 별자리 고리, 도는 큰 별, 떨어지는 별똥별, 발밑 별 문양
function starsAura(x, base, front) {
  const t = performance.now() / 1000;
  const star = (px, py, r) => { g.beginPath(); for (let q = 0; q < 10; q++) { const rr = q % 2 ? r * 0.4 : r, a = q * Math.PI / 5 - Math.PI / 2 + t; g.lineTo(px + Math.cos(a) * rr, py + Math.sin(a) * rr); } g.fill(); };
  g.save(); g.globalCompositeOperation = 'lighter';
  if (!front) {
    let gr = g.createRadialGradient(x, base - 55, 4, x, base - 55, 95); gr.addColorStop(0, 'rgba(255,224,138,0.45)'); gr.addColorStop(0.5, 'rgba(255,170,60,0.15)'); gr.addColorStop(1, 'rgba(255,170,60,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, base - 55, 62, 95, 0, 0, 7); g.fill();
    // 발밑 별 문양: 두 겹 고리 + 도는 여덟 꼭지 별
    g.strokeStyle = '#ffd860'; g.lineWidth = 1.5; g.globalAlpha = 0.7 + 0.2 * Math.sin(t * 2);
    g.beginPath(); g.ellipse(x, base, 40, 15, 0, 0, 7); g.stroke(); g.globalAlpha *= 0.6; g.beginPath(); g.ellipse(x, base, 32, 12, 0, 0, 7); g.stroke();
    g.beginPath(); for (let i = 0; i <= 16; i++) { const a = i * Math.PI / 8 + t * 0.5, r = i % 2 ? 14 : 31; g.lineTo(x + Math.cos(a) * r, base + Math.sin(a) * r * 0.38); } g.stroke();
    // 뒤쪽 별자리 고리 (몸 뒤로 지나가는 반쪽)
    const pts = []; for (let i = 0; i < 7; i++) { const a = i * Math.PI * 2 / 7 + t * 0.8; pts.push([x + Math.cos(a) * 46, base - 62 + Math.sin(a) * 15 - Math.cos(a * 2) * 6, Math.sin(a)]); }
    g.strokeStyle = 'rgba(255,230,160,0.35)'; g.lineWidth = 1; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.stroke();
    g.fillStyle = '#ffe08a'; for (const p of pts) if (p[2] < 0) { g.globalAlpha = 0.6; star(p[0], p[1], 3); }
  } else {
    // 앞쪽 별자리 고리의 별 (크게 반짝임)
    for (let i = 0; i < 7; i++) { const a = i * Math.PI * 2 / 7 + t * 0.8, px = x + Math.cos(a) * 46, py = base - 62 + Math.sin(a) * 15 - Math.cos(a * 2) * 6; if (Math.sin(a) < 0) continue;
      const tw = 0.7 + 0.3 * Math.sin(t * 6 + i * 2); const gr = g.createRadialGradient(px, py, 0, px, py, 12); gr.addColorStop(0, `rgba(255,250,220,${tw})`); gr.addColorStop(1, 'rgba(255,200,80,0)');
      g.globalAlpha = 1; g.fillStyle = gr; g.beginPath(); g.arc(px, py, 12, 0, 7); g.fill(); g.fillStyle = '#fff6d0'; star(px, py, 4.5 * tw); }
    // 머리 위 왕관처럼 도는 작은 별 셋
    g.fillStyle = '#ffd860'; for (let i = 0; i < 3; i++) { const a = t * 2 + i * 2.09; g.globalAlpha = 0.9; star(x + Math.cos(a) * 14, base - 118 + Math.sin(a) * 4, 3); }
    // 비스듬히 떨어지는 별똥별 (꼬리 달린 빛)
    for (let i = 0; i < 3; i++) { const ph = (t * 0.7 + i / 3) % 1, sx0 = x + 50 - i * 40, px = sx0 - ph * 50, py = base - 140 + ph * 120;
      const gr = g.createLinearGradient(px + 22, py - 26, px, py); gr.addColorStop(0, 'rgba(255,230,160,0)'); gr.addColorStop(1, `rgba(255,250,220,${1 - ph})`);
      g.globalAlpha = 1; g.strokeStyle = gr; g.lineWidth = 2; g.beginPath(); g.moveTo(px + 22, py - 26); g.lineTo(px, py); g.stroke(); g.fillStyle = '#ffffff'; g.globalAlpha = 1 - ph; g.fillRect(px - 1, py - 1, 3, 3); }
    // 몸 둘레 반짝이 가루
    g.fillStyle = '#fff0c0'; for (let i = 0; i < 12; i++) { const ph = (t * 0.5 + i / 12) % 1; g.globalAlpha = Math.sin(ph * Math.PI); g.fillRect(x + Math.sin(i * 5.7 + t) * 30, base - 10 - ph * 110, 2, 2); }
  }
  g.restore();
}
// 변신의 빛 기운: 발밑 빛 + 종류마다 다른 작은 움직임
function tfAura(tf, x, base, front) {
  if (tf === 'stars') return starsAura(x, base, front);
  if (TFK[tf]) return richAura(tf, x, base, front);
  const T = TFS[tf]; if (!T) return; const t = performance.now() / 1000, c = T.col;
  g.save(); g.globalCompositeOperation = 'lighter';
  if (!front) {
    const gr = g.createRadialGradient(x, base - 50, 4, x, base - 50, 70); gr.addColorStop(0, c + '66'); gr.addColorStop(1, c + '00');
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, base - 50, 46, 72, 0, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 0.55 + 0.25 * Math.sin(t * 3); g.strokeStyle = c; g.lineWidth = 2; g.beginPath(); g.ellipse(x, base, 30, 11, 0, 0, Math.PI * 2); g.stroke();
  } else {
    g.fillStyle = c; g.strokeStyle = c;
    for (let i = 0; i < 10; i++) {
      const ph = (t * 0.6 + i / 10) % 1, a = i * 2.4 + t * (T.fx === 'stars' ? 1.6 : 0.6);
      if (T.fx === 'stars') { const px = x + Math.cos(a) * 34, py = base - 60 + Math.sin(a) * 12 - 30 * Math.sin(a * 0.5); g.globalAlpha = 0.9; g.beginPath(); for (let k = 0; k < 5; k++) { const r = k % 2 ? 1.6 : 4, q = k * Math.PI * 2 / 5 - Math.PI / 2; g.lineTo(px + Math.cos(q) * r, py + Math.sin(q) * r); } g.fill(); }
      else if (T.fx === 'ember' || T.fx === 'spark') { g.globalAlpha = 1 - ph; g.fillRect(x + Math.sin(i * 7.3) * 22, base - 10 - ph * 100, 2, 4); }
      else if (T.fx === 'wind') { g.globalAlpha = 0.5 * (1 - ph); g.lineWidth = 1.5; g.beginPath(); g.arc(x, base - 20 - ph * 80, 18 + i * 2, a, a + 1.2); g.stroke(); }
      else if (T.fx === 'smoke') { g.globalCompositeOperation = 'source-over'; g.globalAlpha = 0.35 * (1 - ph); g.fillStyle = '#100818'; g.beginPath(); g.arc(x + Math.sin(i * 3.1 + t) * 20, base - 10 - ph * 70, 8 + ph * 10, 0, 7); g.fill(); g.globalCompositeOperation = 'lighter'; }
      else if (T.fx === 'frost' || T.fx === 'bubble') { g.globalAlpha = 0.8 * (1 - ph); g.beginPath(); g.arc(x + Math.sin(i * 5.7) * 24, base - 5 - ph * 90, T.fx === 'bubble' ? 3 : 1.8, 0, 7); T.fx === 'bubble' ? g.stroke() : g.fill(); }
      else { g.globalAlpha = 0.6 * (1 - ph); g.fillRect(x + Math.sin(i * 4.1) * 24, base - 5 - ph * 60, 2, 2); }
    }
  }
  g.restore();
}
function drawPlayer(e, p) {
  const s = toScreen(p.x, p.y); const base = s.y + TH / 2;
  if (e.stall && !e.dead) return drawStall(e, s.x, base);
  if (e.dead) { g.globalAlpha = 0.35; }
  shadow(s.x, base, 11);
  for (const b of e.buffs) { const col = BUFF[b][1]; g.strokeStyle = col; g.globalAlpha *= 0.6; g.lineWidth = 2; g.beginPath(); g.ellipse(s.x, base, 22 + Object.keys(BUFF).indexOf(b) * 2, 8, 0, 0, Math.PI * 2); g.stroke(); g.globalAlpha = e.dead ? 0.35 : 1; }
  const tf = e.tf && TFS[e.tf], tfSet = tf && setOf('tf', e.tf);
  const w = tfSet ? tf.w : e.weapon || 'longsword';
  let fr = 'idle';
  if (e.anim >= 0 && e.anim < ATK_T[5]) fr = 'f' + ATK_T.findIndex(t => e.anim < t);
  else if (e.moving) fr = 'w' + (Math.floor(performance.now() / 140) % 4);
  const im = tfSet ? kimg(w, fr, e.dir, 'tf', e.tf) : kimg(w, fr, e.dir, e.cls, e.gender), tint = tf ? (tfSet ? null : tf.tint) : tintOf(e.cls, e.gender);
  if (tf && !e.dead) tfAura(e.tf, s.x, base, false);
  if (ok(im)) {
    const hs = hitState(e.id, performance.now()); if (hs) { s.x += hs.ox; }
    // 그림 속 발바닥(160칸 그림의 117번째 줄 = 215 크기로 157)이 바닥 점(base)에 닿게
    const px = PXCHAR[`${tfSet || setOf(e.cls, e.gender)}/${w}`];
    let L = s.x - 107.5, top = base - 157, SZ = 215;
    if (px) { SZ = px.s * 2; L = Math.round((s.x - px.cx * 2) / 2) * 2; top = Math.round((base - px.foot * 2) / 2) * 2; g.imageSmoothingEnabled = false; }
    castShadow(im, 0, 0, im.width, im.height, L, top, SZ, SZ, s.x, base); if (tint) g.filter = tint; g.drawImage(im, L, top, SZ, SZ); g.filter = 'none';
    if (hs && hs.flash > 0) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = hs.flash * 0.6; g.drawImage(im, L, top, SZ, SZ); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
    g.imageSmoothingEnabled = true;
    // 칼 궤적(검상)은 그리지 않음 — 동작만 보이게
  } else { g.fillStyle = '#888'; g.fillRect(s.x - 8, base - 50, 16, 50); }
  if (tf && !e.dead) { tfAura(e.tf, s.x, base, true); tfSwing(e, s.x, base); }
  g.globalAlpha = 1;
  const self = e.id === state.me;
  if (SET.names || e.war) { tag(`${e.name}`, s.x, base - 104, self ? '#ffffff' : e.war ? '#ff4030' : (e.party || e.rec) ? '#7fb8ff' : '#ffd84a', 12, true);   /* 전쟁 중인 무리는 빨간 이름 */ /* 파티원·영입한 사람은 파란 이름, 그 밖의 사람은 노란 이름 */ if (e.clan) text(`[${e.clan}]`, s.x, base - 118, e.myClan || self ? '#7fd8ff' : '#e0a070', 11, true); }
  if (!self && !e.dead && SET.bars) hpBar(s.x, base - 100, e.hp, e.maxHp, '#3f8f3a');
  if (e.id === targetId && !e.dead) selRing(s.x, base, 0.85);
}
// 노점: 캐릭터 대신 포장마차 + 간판
function drawStall(e, x, base) {
  shadow(x, base, 30);
  const im = img['st:stall_cart'], a = STANCH.stall_cart;
  if (ok(im) && a) g.drawImage(im, x - a[0] * 0.72, base - a[1] * 0.72, im.width * 0.72, im.height * 0.72);
  else { g.fillStyle = '#7a3a12'; g.fillRect(x - 30, base - 60, 60, 60); }
  const t = e.stall.title || '노점', y = base - 128;
  g.font = '700 13px sans-serif'; const tw = Math.max(70, g.measureText(t).width + 18);
  g.fillStyle = 'rgba(40,16,4,.88)'; g.strokeStyle = '#e0a040'; g.lineWidth = 1.5;
  g.beginPath(); g.roundRect ? g.roundRect(x - tw / 2, y - 13, tw, 22, 5) : g.rect(x - tw / 2, y - 13, tw, 22); g.fill(); g.stroke();
  text(t, x, y + 3, '#ffe2a0', 13, true);
  if (SET.names) text(`${e.name} · ${e.stall.n}개`, x, y + 22, e.id === state.me ? '#ffffff' : '#ffd84a', 11, true);
  if (e.id === targetId) selRing(x, base, 1.4);
}
// 몬스터 임시 그림(블렌더 그림이 나오기 전): 모양 6가지 × 색
const SHAPE_H = { beast: 26, crawler: 16, flyer: 30, human: 50, small: 34, brute: 62 };
let MONANCH = null; fetch('assets/mon/sheets.json').then(r => r.ok ? r.json() : null).then(a => { MONANCH = a; }).catch(() => {});
const POSE_ROW = { idle: 0, walk1: 1, walk2: 2, attack1: 3, attack2: 4 };
function monSheet(type) { const k = 'ms:' + type; if (!img[k]) load(k, `assets/mon/${type}.png`); return img[k]; }
function drawMonster(e, p) {
  const s = toScreen(p.x, p.y), base = s.y + TH / 2, k = e.elite ? 1.35 : 1, H = SHAPE_H[e.shape] * k;
  if (MONANCH && MONANCH[e.type]) {
    let pose = 'idle';
    if (e.anim >= 0) pose = e.anim < 200 ? 'attack1' : 'attack2';
    else if (e.moving) pose = (Math.floor(performance.now() / 200) % 2) ? 'walk1' : 'walk2';
    const im = monSheet(e.type), a = MONANCH[e.type], c = toScreen(p.x, p.y);
    if (ok(im)) {
      const now = performance.now(), hs = hitState(e.id, now);
      if (hs) { c.x += hs.ox; c.y += hs.oy; }
      const k2 = (e.scale || 1) * (a.px || 1), sx = e.dir * a.w, sy = POSE_ROW[pose] * a.h;
      let dx0 = c.x - a.ax * k2, dy0 = c.y + TH / 2 - a.ay * k2;
      if (a.px) { dx0 = Math.round(dx0 / 2) * 2; dy0 = Math.round(dy0 / 2) * 2; g.imageSmoothingEnabled = false; }   // 손그림 도트: 또렷하게
      if (e.dead) {   // 쓰러짐: 옆으로 넘어지며 어두워지다 사라짐
        if (!DEADAT[e.id]) { DEADAT[e.id] = now; if (now - lastStateAt < 400) SFX.at('mon_die', e.x, e.y, myEnt(), { rate: e.boss ? 0.7 : 0.9 + Math.random() * 0.5, vol: 0.7, gap: 80 }); } const da = Math.min(1, (now - DEADAT[e.id]) / 450), fade = Math.max(0, 1 - (now - DEADAT[e.id] - 500) / 700);
        if (fade <= 0) return;
        const fx_ = c.x, fy_ = c.y + TH / 2, side = e.dir < 4 ? 1 : -1;
        g.save(); g.translate(fx_, fy_); g.rotate(side * da * da * 1.35); g.scale(1, 1 - 0.25 * da); g.translate(-fx_, -fy_);
        g.globalAlpha = fade; g.filter = `brightness(${1 - 0.5 * da})`;
        g.drawImage(im, sx, sy, a.w, a.h, dx0, dy0, a.w * k2, a.h * k2); g.filter = 'none'; g.restore(); g.globalAlpha = 1; g.imageSmoothingEnabled = true;
        return;
      }
      delete DEADAT[e.id];
      castShadow(im, sx, sy, a.w, a.h, dx0, dy0, a.w * k2, a.h * k2, c.x, c.y + TH / 2);
      g.drawImage(im, sx, sy, a.w, a.h, dx0, dy0, a.w * k2, a.h * k2);
      if (hs && hs.flash > 0) {   // 하얗게 번쩍
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = hs.flash * 0.85;
        g.drawImage(im, sx, sy, a.w, a.h, dx0, dy0, a.w * k2, a.h * k2);
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      }
      g.imageSmoothingEnabled = true;
      const top = c.y + TH / 2 - (a.ay - a.top) * k2;
      if (!e.dead) {
        if (!SET.names && !SET.bars) {}
        else if (e.boss) { if (SET.names) tag(`[${e.world ? '월드보스' : '중간보스'}] ${e.name}`, s.x, top - 10, e.world ? '#ff8a70' : '#d7a0ff', 13, true); }   // 몬스터 체력 막대는 보이지 않음
        else { if (SET.names) tag(e.name, s.x, top - 8, e.elite ? '#ff9a7a' : '#c9b99a', 11, e.elite); }
        if (e.id === targetId) selRing(c.x, c.y + TH / 2, k2);
      }
      return;
    }
  }
  g.globalAlpha = e.dead ? 0.3 : 1;
  shadow(s.x, base, (e.shape === 'brute' ? 26 : 18) * k);
  const t = performance.now(), bob = e.moving ? Math.sin(t / 90) * 2 : 0, lunge = e.anim >= 0 ? Math.sin(e.anim / 400 * Math.PI) * 6 : 0;
  const dx = [0, 1, 1, 1, 0, -1, -1, -1][e.dir], dy = [1, 1, 0, -1, -1, -1, 0, 1][e.dir];
  const x = s.x + dx * lunge, y = base + dy * lunge * 0.5 + bob;
  g.fillStyle = e.color; g.strokeStyle = '#000'; g.lineWidth = 1.5;
  const ell = (cx, cy, rx, ry) => { g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.fill(); g.stroke(); };
  if (e.shape === 'beast') {
    ell(x, y - H * 0.55, 16 * k, H * 0.32); ell(x + dx * 15 * k, y - H * 0.75 + dy * 2, 7 * k, 6 * k);
    for (const lx of [-10, -4, 4, 10]) g.fillRect(x + lx * k - 1.5, y - H * 0.3, 3, H * 0.3);
  } else if (e.shape === 'crawler') {
    ell(x, y - H * 0.5, 18 * k, H * 0.4);
    g.beginPath(); for (let i = -3; i <= 3; i++) { if (!i) continue; g.moveTo(x + i * 5 * k, y - H * 0.4); g.lineTo(x + i * 8 * k, y + 2); } g.stroke();
  } else if (e.shape === 'flyer') {
    const fy = y - 26 - Math.sin(t / 160) * 4, w = Math.sin(t / 70) * 10;
    ell(x, fy, 8 * k, 6 * k);
    g.beginPath(); g.moveTo(x, fy); g.lineTo(x - 20 * k, fy - 6 - w); g.lineTo(x - 8, fy + 3); g.moveTo(x, fy); g.lineTo(x + 20 * k, fy - 6 - w); g.lineTo(x + 8, fy + 3); g.fill(); g.stroke();
  } else {
    const w = (e.shape === 'brute' ? 15 : e.shape === 'small' ? 8 : 10) * k;
    g.beginPath(); g.moveTo(x - w * 0.8, y); g.lineTo(x - w, y - H * 0.7); g.quadraticCurveTo(x, y - H * 0.88, x + w, y - H * 0.7); g.lineTo(x + w * 0.8, y); g.closePath(); g.fill(); g.stroke();
    ell(x, y - H * 0.84, w * 0.6, w * 0.6);
    g.strokeStyle = '#8a8a8a'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + w * (dx || 1), y - H * 0.5); g.lineTo(x + (w + 12) * (dx || 1), y - H * 0.75); g.stroke();
  }
  g.globalAlpha = 1;
  if (!e.dead) { tag(`${e.name}`, s.x, base - H - 16, e.elite ? '#ff9a7a' : '#c9b99a', 11, e.elite); }
}
function drawDrop(d) {
  const s = toScreen(d.x, d.y);
  const col = d.set ? '#5ae0a0' : d.rarity && DATA && DATA.rarity ? DATA.rarity[d.rarity].color : { gold: '#ffd84a', weapon: '#c8c8d0', armor: '#a08a60', scroll: '#e8d07a', buff: '#9be3a0', potion: '#d03a30', arrows: '#9a7a50' }[d.kind] || '#aaa';
  const tw = Math.sin(performance.now() / 300 + d.x) * 0.3 + 0.7;
  g.fillStyle = col; g.globalAlpha = tw; g.beginPath(); g.arc(s.x, s.y + TH / 2 - 4, 4, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
  tag(d.name, s.x, s.y + TH / 2 - 10, col, 10);
}
function drawFx() {
  const now = performance.now();
  drawParts2(now);
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i], age = now - f.t;
    if (age < 0) continue;
    if (age > 1000) { fx.splice(i, 1); continue; }
    if (f.k === 'dmg') {
      if (!SET.dmg) continue; const s = toScreen(f.x, f.y);
      const pop = age < 140 ? 1 + (f.big ? 0.9 : 0.5) * (1 - age / 140) : 1, sz = Math.round((f.big ? 20 : 15) * pop);
      const rise = age < 300 ? age / 9 : 33 + (age - 300) / 30, side = (f.v % 7) - 3;
      const col = f.onMe ? '#ff4a3a' : f.mine ? (f.big ? '#ffd040' : '#fff2c8') : '#ffa080';
      if (age > 700) g.globalAlpha = 1 - (age - 700) / 300;
      text(String(f.v), s.x + 12 + side * 3, s.y - 46 - rise, col, sz, true); g.globalAlpha = 1;
    }
    else if (f.k === 'arrow' && age >= 0 && age < 250) {   // 쏘기 전(나이가 0보다 작을 때)에는 그리지 않음 — 전에는 뒤에 떠 있었음
      const a = toScreen(f.x0, f.y0), b = toScreen(f.x1, f.y1), k = age / 250;
      const ay = a.y + TH / 2 - 88, by = b.y + TH / 2 - 40;   // 활 든 손 높이 → 맞는 몸통 높이
      const x = a.x + (b.x - a.x) * k, y = ay + (by - ay) * k, L = Math.hypot(b.x - a.x, by - ay) || 1, ux = (b.x - a.x) / L, uy = (by - ay) / L;
      if (f.tf && TFS[f.tf]) {   // 변신 활: 빛나는 꼬리를 끄는 화살
        const c = TFS[f.tf].col, gr = g.createLinearGradient(x, y, x - ux * 90, y - uy * 90); gr.addColorStop(0, c); gr.addColorStop(1, c + '00');
        g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = gr; g.lineCap = 'round'; g.lineWidth = 7; g.globalAlpha = 0.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x - ux * 90, y - uy * 90); g.stroke();
        g.lineWidth = 2.5; g.globalAlpha = 1; g.stroke(); const hg = g.createRadialGradient(x, y, 0, x, y, 14); hg.addColorStop(0, '#ffffff'); hg.addColorStop(1, c + '00'); g.fillStyle = hg; g.beginPath(); g.arc(x, y, 14, 0, 7); g.fill(); g.restore();
      }
      g.strokeStyle = '#3a2614'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x - ux * 26, y - uy * 26); g.stroke();
      g.fillStyle = '#c8ccd2'; g.beginPath(); g.moveTo(x + ux * 5, y + uy * 5); g.lineTo(x - uy * 3, y + ux * 3); g.lineTo(x + uy * 3, y - ux * 3); g.fill();
      g.strokeStyle = '#e8e0cc'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - ux * 22, y - uy * 22); g.lineTo(x - ux * 26 - uy * 3, y - uy * 26 + ux * 3); g.moveTo(x - ux * 22, y - uy * 22); g.lineTo(x - ux * 26 + uy * 3, y - uy * 26 - ux * 3); g.stroke();
    } else if (f.k === 'tfhit') {
      // 변신 공격의 맞는 순간: 바위 충격파·불꽃 폭발·얼음 조각·별 터짐·붉은 초승달·발톱 자국·물보라·북소리 고리
      const T = TFS[f.tf], k = age / 700; if (k > 1) continue;
      const s = toScreen(f.x, f.y), base = s.y + TH / 2, cy = base - 45, fade = 1 - k, col = T.col;
      g.save(); g.globalCompositeOperation = 'lighter';
      if (f.tf === 'rock') {
        g.globalCompositeOperation = 'source-over';
        for (let r = 0; r < 2; r++) { g.globalAlpha = fade * (r ? 0.5 : 0.8); g.strokeStyle = r ? '#e8d8b0' : '#5a4a32'; g.lineWidth = 5 - r * 2; g.beginPath(); g.ellipse(s.x, base, 20 + k * 110 + r * 12, (20 + k * 110 + r * 12) * 0.42, 0, 0, Math.PI * 2); g.stroke(); }
        g.fillStyle = '#7a6a52'; for (let i = 0; i < 14; i++) { const a = i * 0.45, d = k * 90, h = Math.sin(k * Math.PI) * (30 + (i % 4) * 12); g.globalAlpha = fade; g.fillRect(s.x + Math.cos(a) * d - 3, base + Math.sin(a) * d * 0.42 - h - 3, 6, 6); }
        g.strokeStyle = '#2a2016'; g.lineWidth = 2; g.globalAlpha = fade * 0.9; for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.3; g.beginPath(); g.moveTo(s.x, base); g.lineTo(s.x + Math.cos(a) * 30 * Math.min(1, k * 4), base + Math.sin(a) * 13 * Math.min(1, k * 4)); g.lineTo(s.x + Math.cos(a + 0.2) * 60 * Math.min(1, k * 3), base + Math.sin(a + 0.2) * 26 * Math.min(1, k * 3)); g.stroke(); }
      } else if (f.tf === 'ice') {
        g.fillStyle = '#d8f4ff'; g.strokeStyle = '#7fd0ff';
        for (let i = 0; i < 10; i++) { const a = i * 0.63, d = 8 + k * 60, x = s.x + Math.cos(a) * d, y = cy + Math.sin(a) * d * 0.7; g.globalAlpha = fade; g.beginPath(); g.moveTo(x + Math.cos(a) * 12, y + Math.sin(a) * 12); g.lineTo(x + Math.cos(a + 1.6) * 3, y + Math.sin(a + 1.6) * 3); g.lineTo(x + Math.cos(a - 1.6) * 3, y + Math.sin(a - 1.6) * 3); g.fill(); }
        g.globalAlpha = fade * 0.6; g.lineWidth = 2; g.beginPath(); g.ellipse(s.x, base, 18 + k * 50, (18 + k * 50) * 0.42, 0, 0, Math.PI * 2); g.stroke();
      } else if (f.tf === 'stars') {   // 맞는 쪽은 작게 반짝이기만 (화려함은 휘두르는 쪽에)
        const kk = Math.min(1, k * 2); if (kk < 1) { const gr = g.createRadialGradient(s.x, cy, 1, s.x, cy, 22); gr.addColorStop(0, `rgba(255,246,208,${1 - kk})`); gr.addColorStop(1, 'rgba(255,200,80,0)'); g.globalAlpha = 1; g.fillStyle = gr; g.beginPath(); g.arc(s.x, cy, 22, 0, 7); g.fill(); }
      } else if (f.tf === 'crescent') {
        const a0 = Math.atan2(f.dy, f.dx) + Math.PI / 2; g.globalAlpha = fade; g.strokeStyle = '#ff2030'; g.lineWidth = 6 * fade + 1;
        g.beginPath(); g.arc(s.x, cy, 30 + k * 20, a0 - 1.2 + k, a0 + 1.2 + k); g.stroke(); g.strokeStyle = '#ffd0d0'; g.lineWidth = 1.5; g.stroke();
      } else if (f.tf === 'wolf') {
        g.strokeStyle = '#fff0d8'; g.lineCap = 'round';
        for (let i = 0; i < 3; i++) { const o = (i - 1) * 9, L = Math.min(1, k * 5) * 40; g.globalAlpha = fade; g.lineWidth = 3; g.beginPath(); g.moveTo(s.x - 18 + o, cy - 20 + o * 0.3); g.lineTo(s.x - 18 + o + L * 0.8, cy - 20 + o * 0.3 + L); g.stroke(); }
        g.strokeStyle = '#ff3a2a'; g.globalAlpha = fade * 0.6; g.lineWidth = 1; for (let i = 0; i < 3; i++) { const o = (i - 1) * 9; g.beginPath(); g.moveTo(s.x - 18 + o, cy - 20 + o * 0.3); g.lineTo(s.x + 14 + o, cy + 20 + o * 0.3); g.stroke(); }
      } else if (f.tf === 'isle') {
        g.fillStyle = '#9ff0e8'; for (let i = 0; i < 14; i++) { const a = -Math.PI * (0.1 + 0.8 * (i / 13)), v = 50 + (i % 3) * 20, px = s.x + Math.cos(a) * v * k, py = cy + 20 - Math.sin(-a) * v * k + 120 * k * k; g.globalAlpha = fade; g.beginPath(); g.arc(px, py, 2.5, 0, 7); g.fill(); }
        g.strokeStyle = '#40d0c0'; g.globalAlpha = fade * 0.7; g.lineWidth = 2; g.beginPath(); g.ellipse(s.x, base, 15 + k * 45, (15 + k * 45) * 0.42, 0, 0, Math.PI * 2); g.stroke();
      } else if (TFK[f.tf]) {   // 휘장 타격: 맞은 방향으로 베인 빛 + 섬광 + 뒤로 튀는 조각 (동그란 고리 대신)
        const K = TFK[f.tf], ha = Math.atan2(f.dy || 0, f.dx || 1), q = Math.min(1, k * 7), fl = Math.max(0, 1 - k * 2.5);
        // 섬광: 짧고 밝게, 맞은 방향으로 길쭉하게
        g.save(); g.translate(s.x, cy); g.rotate(ha); g.scale(2, 0.8);
        let gr = g.createRadialGradient(0, 0, 1, 0, 0, 40); gr.addColorStop(0, `rgba(255,255,255,${fl})`); gr.addColorStop(0.35, K.c + Math.round(fl * 220).toString(16).padStart(2, '0')); gr.addColorStop(1, K.c + '00');
        g.globalAlpha = 1; g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 40, 0, 7); g.fill(); g.restore();
        g.lineCap = 'round';
        const cut = (ang, L, w) => {   // 빛나는 베인 자국 한 줄 (가운데가 굵고 끝이 가늘게)
          const cx_ = Math.cos(ang), sy_ = Math.sin(ang) * 0.75, x0 = s.x - cx_ * L * q, y0 = cy - sy_ * L * q, x1 = s.x + cx_ * L * q, y1 = cy + sy_ * L * q;
          for (const [ww, c2] of [[w * 3.2, K.d], [w * 1.6, K.c], [w * 0.6, '#ffffff']]) { g.globalAlpha = fade; g.strokeStyle = c2; g.lineWidth = ww * fade + 0.5; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(s.x, cy - 4, x1, y1); g.stroke(); }
        };
        if (K.sw === 'thrust' || K.sw === 'charge') {   // 꿰뚫기: 맞은 방향으로 관통하는 빛줄기 + 뒤로 뿜는 꼬리
          const L = 30 + 100 * q, x1 = s.x + Math.cos(ha) * L, y1 = cy + Math.sin(ha) * L * 0.6;
          for (const [ww, c2] of [[16, K.d], [8, K.c], [3, '#ffffff']]) { const lg = g.createLinearGradient(s.x - Math.cos(ha) * 14, cy, x1, y1); lg.addColorStop(0, c2); lg.addColorStop(1, c2 + '00'); g.globalAlpha = fade; g.strokeStyle = lg; g.lineWidth = ww * fade + 0.5; g.beginPath(); g.moveTo(s.x - Math.cos(ha) * 14, cy - Math.sin(ha) * 8); g.lineTo(x1, y1); g.stroke(); }
          cut(ha + Math.PI / 2, 26, 4);
        } else if (K.sw === 'claw' || K.sw === 'slam') {   // 발톱·내려찍기: 비스듬한 세 줄
          for (let n = -1; n <= 1; n++) { g.save(); g.translate(Math.cos(ha + Math.PI / 2) * n * 9, Math.sin(ha + Math.PI / 2) * n * 7); cut(ha + Math.PI / 2 + 0.5, 36, 4); g.restore(); }
        } else {   // 휘두르기: 엇갈린 두 줄 (X)
          cut(ha + Math.PI / 2 + 0.55, 48, 5.5); cut(ha + Math.PI / 2 - 0.65, 36 * Math.min(1, k * 9), 4);
        }
        // 뒤로 튀는 조각: 맞은 방향 쪽 부채꼴로 흩어지며 떨어짐
        g.fillStyle = K.l;
        for (let n = 0; n < 18; n++) { const a = ha + (n / 17 - 0.5) * 1.8, v = 50 + (n * 37 % 70), px = s.x + Math.cos(a) * v * k, py = cy + Math.sin(a) * v * k * 0.6 + 40 * k * k;
          g.globalAlpha = fade; g.fillStyle = n % 3 ? K.c : K.l; shapeAt(K.p, px, py, 4.5 * (1 - k * 0.6), a + k * 6); }
        // 발밑: 짧은 그림자 번짐 (동그란 고리 대신 맞은 방향으로 끌린 자국)
        g.save(); g.translate(s.x + Math.cos(ha) * 10 * q, base); g.rotate(Math.atan2(Math.sin(ha) * 0.4, Math.cos(ha)));
        g.globalAlpha = fade * 0.55; g.strokeStyle = K.c; g.lineWidth = 2; g.beginPath(); g.moveTo(-12, 0); g.lineTo(18 + 26 * q, 0); g.stroke(); g.restore();
      } else {   // 서슬·북소리 (원거리): 빛 고리 두 겹
        for (let r = 0; r < 2; r++) { const kk = Math.min(1, k * 1.3 + r * 0.2); g.globalAlpha = (1 - kk) * 0.9; g.strokeStyle = col; g.lineWidth = 3 - r; g.beginPath(); g.ellipse(s.x, cy, 8 + kk * 45, 8 + kk * 45, 0, 0, Math.PI * 2); g.stroke(); }
      }
      g.restore();
    } else if (f.k === 'potion' || f.k === 'buff') {
      // 따라다닐 사람 위치
      const who = f.who && [...state.players].find(p => p.id === f.who), pp = who ? lerpEnt(who) : f;
      const s = toScreen(pp.x, pp.y), base = s.y + TH / 2;
      if (f.k === 'potion') {
        const pc = (DATA && DATA.potions && DATA.potions[f.type] && DATA.potions[f.type].color) || ['#ff8070', '#c01010'];
        const k = age / 650; if (k > 1) continue;
        const a = k < 0.15 ? k / 0.15 : Math.pow(1 - (k - 0.15) / 0.85, 1.6);   // 확 켜졌다 서서히 꺼짐
        g.save(); g.globalCompositeOperation = 'lighter';
        const cy = base - 60, R = 70 + 50 * k;
        const gr = g.createRadialGradient(s.x, cy, 4, s.x, cy, R); gr.addColorStop(0, pc[0]); gr.addColorStop(0.35, pc[1]); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.globalAlpha = a * 0.85; g.fillStyle = gr; g.beginPath(); g.ellipse(s.x, cy, R * 0.8, R, 0, 0, Math.PI * 2); g.fill();
        // 몸을 따라 올라가는 작은 빛 알갱이
        g.fillStyle = pc[0];
        for (let i = 0; i < 10; i++) { const ph = (i * 0.37 + k * 1.4) % 1, px = s.x + Math.sin(i * 2.3) * 18, py = base - 10 - ph * 110; g.globalAlpha = a * (1 - ph); g.beginPath(); g.arc(px, py, 2.2, 0, 7); g.fill(); }
        g.restore();
      } else {
        const col = (BUFF[f.type] || ['', '#ffe9a0'])[1];
        const k = age / 1000;
        const rise = Math.min(1, k / 0.35), fade = k < 0.55 ? 1 : 1 - (k - 0.55) / 0.45;
        g.save(); g.globalCompositeOperation = 'lighter';
        // 바닥 빛 고리
        g.globalAlpha = fade * 0.9; g.strokeStyle = col; g.lineWidth = 3;
        g.beginPath(); g.ellipse(s.x, base, 22 + 26 * rise, (22 + 26 * rise) * 0.42, 0, 0, Math.PI * 2); g.stroke();
        const fl = g.createRadialGradient(s.x, base, 2, s.x, base, 55); fl.addColorStop(0, col); fl.addColorStop(1, 'rgba(0,0,0,0)');
        g.globalAlpha = fade * 0.7; g.fillStyle = fl; g.beginPath(); g.ellipse(s.x, base, 55, 23, 0, 0, Math.PI * 2); g.fill();
        // 바닥에서 하늘로 솟는 빛기둥
        const top = base - 40 - rise * (base + 60), w = 26 + 10 * (1 - fade) + (f.tier || 1) * 4;
        const bm = g.createLinearGradient(s.x - w, 0, s.x + w, 0); bm.addColorStop(0, 'rgba(0,0,0,0)'); bm.addColorStop(0.5, col); bm.addColorStop(1, 'rgba(0,0,0,0)');
        g.globalAlpha = fade * 0.75; g.fillStyle = bm; g.fillRect(s.x - w, top, w * 2, base - top);
        const core = g.createLinearGradient(s.x - w * 0.3, 0, s.x + w * 0.3, 0); core.addColorStop(0, 'rgba(255,255,255,0)'); core.addColorStop(0.5, '#ffffff'); core.addColorStop(1, 'rgba(255,255,255,0)');
        g.globalAlpha = fade * 0.55; g.fillStyle = core; g.fillRect(s.x - w * 0.3, top, w * 0.6, base - top);
        // 솟아오르는 빛 조각
        g.fillStyle = col;
        for (let i = 0; i < 18; i++) { const ph = (i * 0.137 + k * 1.8) % 1, px = s.x + Math.sin(i * 1.7) * w * 0.9, py = base - ph * 260; g.globalAlpha = fade * (1 - ph); g.fillRect(px - 1.5, py - 6, 3, 12); }
        g.restore();
      }
    } else if (f.k === 'raidwarn' || f.k === 'raidslam' || f.k === 'raidsummon') {
      const s2 = toScreen(f.x, f.y), b = s2.y + TH / 2, R = (f.r || 4) * TW * 0.55;
      g.save();
      if (f.k === 'raidwarn') {   // 곧 내려찍을 자리: 붉은 원이 안쪽부터 차오름
        const k = Math.min(1, age / (f.ms || 1600)); if (age > (f.ms || 1600)) { g.restore(); fx.splice(i, 1); continue; }
        g.globalAlpha = 0.25 + 0.2 * Math.sin(age / 60); g.fillStyle = '#ff2010'; g.beginPath(); g.ellipse(s2.x, b, R * k, R * k * 0.5, 0, 0, 7); g.fill();
        g.globalAlpha = 0.9; g.strokeStyle = '#ff4020'; g.lineWidth = 3; g.beginPath(); g.ellipse(s2.x, b, R, R * 0.5, 0, 0, 7); g.stroke();
      } else if (f.k === 'raidslam') {
        const k = age / 700; if (k > 1) { g.restore(); continue; }
        if (age < 30) { const me = myEnt(); if (me && Math.hypot(me.x - f.x, me.y - f.y) < 16) { SHK.amp = 14; SHK.until = performance.now() + 450; } SFX.at('swing_heavy', f.x, f.y, me, { rate: 0.5, vol: 1, gap: 200 }); }
        for (let q = 0; q < 3; q++) { g.globalAlpha = (1 - k) * (1 - q * 0.25); g.strokeStyle = q ? '#d8b070' : '#5a3a1a'; g.lineWidth = 8 - q * 2; g.beginPath(); g.ellipse(s2.x, b, R * (0.4 + k * (0.8 + q * 0.15)), R * (0.4 + k * (0.8 + q * 0.15)) * 0.5, 0, 0, 7); g.stroke(); }
        g.fillStyle = '#8a6a40'; for (let j = 0; j < 24; j++) { const a = j * 0.26, d = k * R, h = Math.sin(k * Math.PI) * (30 + (j % 5) * 14); g.globalAlpha = 1 - k; g.fillRect(s2.x + Math.cos(a) * d - 4, b + Math.sin(a) * d * 0.5 - h - 4, 8, 8); }
      } else {
        const k = age / 900; if (k > 1) { g.restore(); continue; }
        g.globalCompositeOperation = 'lighter'; const gr = g.createRadialGradient(s2.x, b - 40, 2, s2.x, b - 40, 120); gr.addColorStop(0, '#e0a0ff'); gr.addColorStop(1, 'rgba(80,0,140,0)');
        g.globalAlpha = 1 - k; g.fillStyle = gr; g.beginPath(); g.arc(s2.x, b - 40, 120, 0, 7); g.fill();
      }
      g.restore();
    } else if (f.k === 'skill') {
      drawSkillFx(f, age);
    } else if (f.k === 'splash' || f.k === 'kraken') {   // 배 모험: 바다에서 뱃전으로 기어오를 때 물보라 (크라켄은 크게)
      const s2 = toScreen(f.x, f.y), big = f.k === 'kraken' ? 3 : 1, k = age / 1000, by = s2.y + TH / 2;
      g.save(); g.globalCompositeOperation = 'lighter';
      for (let j = 0; j < 10 * big; j++) {
        const a2 = (j * 2.39) % 6.28, sp = (40 + (j * 37) % 50) * big, up = (90 + (j * 53) % 70) * big;
        const px = s2.x + Math.cos(a2) * sp * k, py = by - up * k + 260 * big * k * k * 0.9;
        g.globalAlpha = (1 - k) * 0.7; g.fillStyle = j % 3 ? '#bfe6f5' : '#ffffff'; g.beginPath(); g.arc(px, py, (2.5 + (j % 3)) * (big > 1 ? 1.6 : 1), 0, 7); g.fill();
      }
      g.globalAlpha = (1 - k) * 0.5; g.strokeStyle = '#d8f2ff'; g.lineWidth = 2 * big; g.beginPath(); g.ellipse(s2.x, by, 20 * big + k * 50 * big, (8 + k * 20) * big, 0, 0, 7); g.stroke();
      g.restore();
    } else if (f.k === 'shiphit') {   // 몬스터가 돛대를 부숨: 나뭇조각이 튐
      const s2 = toScreen(f.x, f.y), k = age / 700; if (k <= 1) {
        for (let j = 0; j < 7; j++) { const a2 = j * 0.9 + 0.3, d = 14 + 40 * k; g.globalAlpha = 1 - k; g.fillStyle = j % 2 ? '#6a4a2a' : '#a07a4a';
          g.save(); g.translate(s2.x + Math.cos(a2) * d, s2.y - 30 + Math.sin(a2) * d * 0.5 + 60 * k * k); g.rotate(a2 + k * 6); g.fillRect(-4, -1.5, 8, 3); g.restore(); }
        g.globalAlpha = 1;
      }
    } else if (f.k === 'enchant' || f.k === 'levelup' || f.k === 'heal') {
      const s = toScreen(f.x, f.y), r = 10 + age / 15;
      g.strokeStyle = f.k === 'heal' ? '#ff7060' : (f.ok === false ? '#ff3020' : '#7fd3ff'); g.globalAlpha = 1 - age / 1000; g.lineWidth = 3;
      g.beginPath(); g.ellipse(s.x, s.y + TH / 2 - 30, r, r * 1.4, 0, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
      if (f.k === 'levelup') text('LEVEL UP', s.x, s.y - 70 - age / 20, '#ffe080', 16, true);
    }
  }
}


// ---------- 혈맹 ----------
const RANKN = { leader: '군주', officer: '수호기사', member: '혈맹원' };
function clanCommand(v) {
  if (/^@|^\/혈|^\/수호기사/.test(v)) { log('혈맹은 새로 고치는 중이라 잠시 쓸 수 없어요', 'info'); return true; }   // 혈맹 꺼 둠 (개편 예정)
  if (/^[@]/.test(v) || /^\/혈\s/.test(v)) { cmd({ t: 'clanChat', text: v.replace(/^@|^\/혈\s+/, '') }); return true; }
  const m = v.match(/^\/혈맹(창설|초대|가입|탈퇴|추방|위임|정보)?\s*(\S*)\s*(\S*)/); if (!m) { if (/^\/수호기사\s+\S+/.test(v)) { send({ t: 'clanRpc', op: 'rank', name: v.split(/\s+/)[1], rank: 'officer' }); return true; } return false; }
  const [, op, a] = m;
  if (!op || op === '정보') { send({ t: 'clanRpc', op: 'info' }); return true; }
  if (op === '창설') { if (!a) log('/혈맹창설 이름 — 금화 10,000개, 10레벨부터', 'info'); else cmd({ t: 'clanCreate', name: a }); return true; }
  if (op === '초대') { if (!a) log('/혈맹초대 아이디', 'info'); else send({ t: 'clanRpc', op: 'invite', name: a }); return true; }
  if (op === '가입') { if (!a) log('/혈맹가입 혈맹이름 — 초대받은 혈맹에 들어가요', 'info'); else send({ t: 'clanRpc', op: 'join', name: a }); return true; }
  if (op === '탈퇴') { ask('혈맹을 떠날까요?', { title: '혈맹' }).then(y => y && send({ t: 'clanRpc', op: 'leave' })); return true; }
  if (op === '추방') { if (a) ask(`${a}님을 혈맹에서 내보낼까요?`, { title: '혈맹', danger: true }).then(y => y && send({ t: 'clanRpc', op: 'kick', name: a })); return true; }
  if (op === '위임') { if (a) ask(`군주 자리를 ${a}님에게 넘길까요?`, { title: '혈맹' }).then(y => y && send({ t: 'clanRpc', op: 'rank', name: a, rank: 'leader' })); return true; }
  return true;
}
function onClanRes(m) {
  const r = m.r || {};
  if (m.op === 'info') {
    if (!r.clan) { log(`혈맹이 없어요. /혈맹창설 이름 (금화 10,000 · 10레벨) 으로 세우거나 초대를 받아 /혈맹가입 혈맹이름${r.invites && r.invites.length ? ` — 받은 초대: ${r.invites.map(esc).join(', ')}` : ''}`, 'clan'); return; }
    log(`<b>[${esc(r.clan)}]</b> 군주 ${esc(r.leader)} · ${(r.members || []).length}명 — ${(r.members || []).map(x => `${esc(x.name)}(${RANKN[x.rank] || ''} Lv${x.level})`).join(', ')}`, 'clan', true);
    log('혈맹 명령: @말 · /혈맹초대 아이디 · /혈맹추방 아이디 · /수호기사 아이디 · /혈맹위임 아이디 · /혈맹탈퇴', 'info'); return;
  }
  if (!r.ok) { log(r.error || '실패했어요', 'bad'); if (m.op === 'create') cmd({ t: 'clanRefund' }); return; }
  if (m.op === 'create') cmd({ t: 'clanSet', clan: r.clan });
  else if (m.op === 'join') { cmd({ t: 'clanSet', clan: r.clan, joined: true }); log(`혈맹 [${esc(r.clan)}]에 들어갔어요!`, 'clan', true); }
  else if (m.op === 'invite') cmd({ t: 'clanInvite', name: m.name });
  else if (m.op === 'leave') { cmd({ t: 'clanSet', clan: null }); log(r.disbanded ? `혈맹 [${esc(r.disbanded)}]을(를) 해산했어요` : '혈맹을 떠났어요', 'clan', true); }
  else if (m.op === 'kick') cmd({ t: 'clanKickSync', name: m.name });
  else if (m.op === 'rank') cmd({ t: 'clanRankSync', name: m.name, rank: m.rank });
}

// ---------- 손으로 그린 도트 효과 (pixelfx 로 만든 그림판) ----------
// 기술 → [효과 이름, 어디에(self 내 자리 · target 대상 · center 기술 가운데), 크기]
// 여러 겹: [효과, 자리, 크기, 시작을 당길 ms, 진하기, 빛 더하기]. 블렌더 몸통 + 도트 반짝임을 맞물려 섞음
const SKVFX = { p_judge: [['judge-b', 'center', 1, 0, 1], ['smite-high', 'center', 2, 165, 0.7, true]], a_star: [['star-fall-high', 'center', 2, 0, 1]] };
let VFXI = null; const VFXIMG = {};
fetch('assets/sfx/index.json').then(r => r.json()).then(j => { VFXI = j; for (const k of Object.keys(j)) { const im = new Image(); im.onload = () => { if (j[k].soft) VFXIMG[k] = softCanvas(im); }; im.src = `assets/sfx/${k}.png`; VFXIMG[k] = im; } }).catch(() => {});   // 블렌더로 찍은 효과는 건물·땅처럼 굵은 도트로 뭉갬
const vfx = [];
function playVfx(name, x, y, scale = 1.5, ago = 0, alpha = 1, add = false) { if (VFXI && VFXI[name]) vfx.push({ name, x, y, scale, t: performance.now() - ago, alpha, add }); }
function playVfxSet(list, x, y, ago = 0) { for (const L of list) playVfx(L[0], x, y, L[2], ago + (L[3] || 0), L[4] ?? 1, !!L[5]); }
function drawVfx() {
  const now = performance.now();
  for (let i = vfx.length - 1; i >= 0; i--) {
    const v = vfx[i], M = VFXI[v.name], im = VFXIMG[v.name], fr = Math.floor((now - v.t) / 1000 * M.fps);
    if (fr >= M.n) { vfx.splice(i, 1); continue; }
    if (!im || !im.complete) continue;
    g.save(); g.globalAlpha = v.alpha ?? 1; if (v.add) g.globalCompositeOperation = 'lighter';
    if (M.soft) { g.drawImage(im, (fr % M.cols) * M.fw, Math.floor(fr / M.cols) * M.fh, M.fw, M.fh, Math.round(toScreen(v.x, v.y).x - M.px * v.scale), Math.round(toScreen(v.x, v.y).y + TH / 2 - M.py * v.scale), M.fw * v.scale, M.fh * v.scale); g.restore(); continue; }
    const s = toScreen(v.x, v.y), sx = (fr % M.cols) * M.fw, sy = Math.floor(fr / M.cols) * M.fh;
    const prev = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false;
    g.drawImage(im, sx, sy, M.fw, M.fh, Math.round(s.x - M.px * v.scale), Math.round(s.y + TH / 2 - M.py * v.scale), M.fw * v.scale, M.fh * v.scale);
    g.imageSmoothingEnabled = prev; g.restore();
  }
}

// ---------- 직업 기술 연출 ----------
const SKCOL = { k: ['#cfe4ff', '#5a8ad8'], w: ['#ffd0a0', '#e0502a'], a: ['#e8ffd0', '#6ac04a'], p: ['#fff6c0', '#f0c040'], r: ['#e8d8ff', '#8a5ad8'], l: ['#d0f8ff', '#3ab0d0'], b: ['#ffb0a0', '#c01818'] };
function drawSkillFx(f, age) {
  const C = SKCOL[String(f.sk)[0]] || SKCOL.k, dur = f.type === 'buff' ? 1100 : f.type === 'rain' ? 900 : f.type === 'chain' ? 800 : f.type === 'shield' ? 900 : 650, k = age / dur; if (k > 1) return;
  const fade = 1 - k; g.save(); g.globalCompositeOperation = 'lighter';
  const ring = (x, y, R, w, a, col) => { const s = toScreen(x, y), b = s.y + TH / 2; g.globalAlpha = a; g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.ellipse(s.x, b, R, R * 0.5, 0, 0, Math.PI * 2); g.stroke(); };
  const glow = (sx, sy, R, a) => { const gr = g.createRadialGradient(sx, sy, 1, sx, sy, R); gr.addColorStop(0, C[0]); gr.addColorStop(0.4, C[1]); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = a; g.fillStyle = gr; g.beginPath(); g.arc(sx, sy, R, 0, 7); g.fill(); };
  if (f.type === 'aoe') {
    const s = toScreen(f.cx, f.cy), b = s.y + TH / 2, R = f.r * TW * 0.55;
    // 바닥을 쓸고 지나가는 칼날 고리 + 바깥으로 번지는 충격파
    for (let q = 0; q < 2; q++) ring(f.cx, f.cy, R * Math.min(1, k * 2.2 + q * 0.15), 6 - q * 3, fade * (q ? 0.5 : 0.9), q ? C[0] : C[1]);
    g.globalAlpha = fade; g.strokeStyle = C[0]; g.lineWidth = 3; g.lineCap = 'round';
    const rot = k * Math.PI * 3;
    for (let i = 0; i < 3; i++) { const a = rot + i * 2.09; g.beginPath(); g.ellipse(s.x, b - 18, R * 0.7, R * 0.35, 0, a, a + 1.1); g.stroke(); }
    glow(s.x, b - 20, R * 0.6, fade * 0.5);
  } else if (f.type === 'rain') {
    const s = toScreen(f.cx, f.cy), b = s.y + TH / 2, R = f.r * TW * 0.55;
    ring(f.cx, f.cy, R, 2, Math.min(1, k * 4) * fade * 0.8, C[1]);
    g.strokeStyle = C[0]; g.lineWidth = 2;
    for (let i = 0; i < 26; i++) {   // 하늘에서 내리꽂히는 화살들
      const ph = (k * 2.2 - (i % 9) * 0.12); if (ph < 0 || ph > 1) continue;
      const ax = s.x + Math.sin(i * 7.1) * R * 0.85, ay = b + Math.cos(i * 3.7) * R * 0.38, y = ay - 260 * (1 - ph);
      g.globalAlpha = fade; g.beginPath(); g.moveTo(ax - 6, y - 30); g.lineTo(ax, y); g.stroke();
      if (ph > 0.92) { g.globalAlpha = fade * 0.8; g.beginPath(); g.ellipse(ax, ay, 6, 3, 0, 0, 7); g.stroke(); }
    }
  } else if (f.type === 'dash') {
    const a = toScreen(f.x0 ?? f.x, f.y0 ?? f.y), b = toScreen(f.x, f.y);
    for (let i = 0; i < 6; i++) {   // 지나간 길에 남는 잔상
      const q = i / 6, x = a.x + (b.x - a.x) * q, y = a.y + (b.y - a.y) * q + TH / 2 - 40;
      g.globalAlpha = fade * q * 0.7; glow(x, y, 26, fade * q * 0.5);
    }
    g.globalAlpha = fade; g.strokeStyle = C[0]; g.lineWidth = 4 * fade + 1; g.beginPath(); g.moveTo(a.x, a.y + TH / 2 - 40); g.lineTo(b.x, b.y + TH / 2 - 40); g.stroke();
    if (f.tx != null) { const t2 = toScreen(f.tx, f.ty); glow(t2.x, t2.y + TH / 2 - 40, 50 * (1 - k * 0.5), fade); }
  } else if (f.type === 'strike' || f.type === 'multi') {
    const pts = f.tos || (f.tx != null ? [[f.tx, f.ty]] : []);
    for (const [x, y] of pts) {
      const s = toScreen(x, y), cy = s.y + TH / 2 - 42, del = f.type === 'multi' || String(f.sk).startsWith('a_') ? 0.3 : 0.2;
      if (k < del) continue; const kk = (k - del) / (1 - del), ff = 1 - kk;
      glow(s.x, cy, 30 + kk * 50, ff);
      g.globalAlpha = ff; g.strokeStyle = C[0]; g.lineWidth = 3;
      for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.3, r0 = 10 + kk * 20, r1 = r0 + 18 + kk * 30; g.beginPath(); g.moveTo(s.x + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(s.x + Math.cos(a) * r1, cy + Math.sin(a) * r1); g.stroke(); }
    }
    const me = toScreen(f.x, f.y); glow(me.x, me.y + TH / 2 - 50, 30, fade * 0.6);
  } else if (f.type === 'cone') {   // 앞쪽 부채꼴: 겹겹이 펼쳐지는 초승달 칼날 + 흩날리는 파편
    const s = toScreen(f.x, f.y), b = s.y + TH / 2 - 30, a0 = Math.atan2((f.ux - f.uy) * TW / 2, (f.ux + f.uy) * TH / 2), R = (f.r || 3) * TW * 0.5;
    for (let q = 0; q < 3; q++) {
      const kk = Math.min(1, Math.max(0, (k - q * 0.08) * 1.6)), ff = Math.max(0, 1 - kk);
      g.globalAlpha = ff * (1 - q * 0.25); g.strokeStyle = q ? C[1] : C[0]; g.lineWidth = (7 - q * 2) * ff + 1; g.lineCap = 'round';
      g.beginPath(); g.ellipse(s.x, b, R * (0.35 + kk * 0.75), R * (0.35 + kk * 0.75) * 0.5, 0, a0 - 0.6 - kk * 0.15, a0 + 0.6 + kk * 0.15); g.stroke();
    }
    g.fillStyle = C[0];
    for (let i = 0; i < 14; i++) { const a = a0 - 0.55 + (i % 7) * 0.18, d = R * (0.3 + k * (0.8 + (i % 3) * 0.15)); g.globalAlpha = fade * 0.8; g.fillRect(s.x + Math.cos(a) * d, b + Math.sin(a) * d * 0.5 - k * 10, 2, 2); }
  } else if (f.type === 'line') {   // 일직선: 앞으로 뻗는 빛살과 그 뒤에 남는 바닥 자국
    const a = toScreen(f.x, f.y), L = f.len || 4, e = toScreen(f.x + f.ux * L, f.y + f.uy * L), head = Math.min(1, k * 2.4);
    const hx = a.x + (e.x - a.x) * head, hy = a.y + (e.y - a.y) * head, by = TH / 2 - 38;
    g.globalAlpha = fade * 0.55; g.strokeStyle = C[1]; g.lineWidth = 10 * fade; g.lineCap = 'round'; g.beginPath(); g.moveTo(a.x, a.y + by); g.lineTo(hx, hy + by); g.stroke();
    g.globalAlpha = fade; g.strokeStyle = C[0]; g.lineWidth = 3 * fade + 1; g.beginPath(); g.moveTo(a.x, a.y + by); g.lineTo(hx, hy + by); g.stroke();
    glow(hx, hy + by, 26 * fade + 6, fade);
    g.globalAlpha = fade * 0.4; g.strokeStyle = C[1]; g.lineWidth = 2; g.beginPath(); g.moveTo(a.x, a.y + TH / 2); g.lineTo(hx, hy + TH / 2); g.stroke();
  } else if (f.type === 'chain') {   // 연쇄: 대상 사이를 차례로 튀는 빛줄기, 지나간 곳에 불티
    const pts = [[f.x, f.y], ...(f.tos || [])], seg = pts.length - 1, prog = Math.min(seg, k * seg * 1.8);
    for (let i = 0; i < seg; i++) {
      if (prog < i) break; const t0 = Math.min(1, prog - i), A = toScreen(pts[i][0], pts[i][1]), B = toScreen(pts[i + 1][0], pts[i + 1][1]), yy = TH / 2 - 40;
      const mx = A.x + (B.x - A.x) * t0, my = A.y + (B.y - A.y) * t0 - Math.sin(t0 * Math.PI) * 30;
      g.globalAlpha = fade; g.strokeStyle = C[0]; g.lineWidth = 2;
      g.beginPath(); g.moveTo(A.x, A.y + yy); for (let q = 1; q <= 8; q++) { const u = t0 * q / 8; g.lineTo(A.x + (B.x - A.x) * u + Math.sin(q * 7 + i) * 3, A.y + (B.y - A.y) * u + yy - Math.sin(u * Math.PI) * 30); } g.stroke();
      glow(mx, my + yy, 16, fade); if (t0 >= 1) glow(B.x, B.y + yy, 30 * fade, fade * 0.8);
    }
  } else if (f.type === 'blink') {   // 물러서기: 처음 자리에 흩어지는 그림자, 새 자리에 내려앉는 바람
    const a = toScreen(f.x0 ?? f.x, f.y0 ?? f.y), b2 = toScreen(f.x, f.y);
    g.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 10; i++) { const ang = i * 0.63, d = k * 26; g.globalAlpha = fade * 0.35; g.fillStyle = '#2a2420'; g.beginPath(); g.arc(a.x + Math.cos(ang) * d, a.y + TH / 2 - 20 + Math.sin(ang) * d * 0.5 - k * 14, 7 * fade + 2, 0, 7); g.fill(); }
    g.globalCompositeOperation = 'lighter'; ring(f.x, f.y, 14 + k * 26, 2, fade * 0.7, C[0]);
    g.globalAlpha = fade * 0.5; g.strokeStyle = C[0]; g.lineWidth = 1; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(a.x + (i - 1.5) * 6, a.y + TH / 2 - 30 + i * 6); g.lineTo(b2.x + (i - 1.5) * 6, b2.y + TH / 2 - 30 + i * 6); g.stroke(); }
  } else if (f.type === 'debuff' || f.type === 'dot') {   // 약화·지속 피해: 대상 발밑에 가라앉는 문양 + 피어오르는 기운
    const pts = f.r ? [[f.cx ?? f.x, f.cy ?? f.y, f.r]] : f.tx != null ? [[f.tx, f.ty, 0.8]] : [];
    const col = f.type === 'dot' ? (/poison|venom|cloud/.test(f.fxn || '') ? ['#c8ff90', '#3a9a20'] : /fire|burn/.test(f.fxn || '') ? ['#ffe0a0', '#e05010'] : ['#ffb0a0', '#a01010']) : C;
    for (const [x, y, r] of pts) {
      const s = toScreen(x, y), b = s.y + TH / 2, R = r * TW * 0.5, rot = k * 2;
      g.globalAlpha = fade * 0.9; g.strokeStyle = col[1]; g.lineWidth = 2;
      g.beginPath(); g.ellipse(s.x, b, R, R * 0.5, 0, 0, 7); g.stroke();
      g.beginPath(); for (let q = 0; q <= 5; q++) { const a = rot + q * Math.PI * 4 / 5; g[q ? 'lineTo' : 'moveTo'](s.x + Math.cos(a) * R * 0.8, b + Math.sin(a) * R * 0.4); } g.stroke();
      g.fillStyle = col[0]; for (let i = 0; i < 10; i++) { const ph = (i * 0.17 + k * 1.3) % 1; g.globalAlpha = fade * (1 - ph); g.fillRect(s.x + Math.sin(i * 2.3) * R * 0.6, b - 6 - ph * 60, 2, 3); }
    }
  } else if (f.type === 'taunt') {   // 도발: 몸에서 퍼지는 붉은 파동 고리
    for (let q = 0; q < 3; q++) { const kk = Math.min(1, Math.max(0, k * 1.5 - q * 0.18)); ring(f.x, f.y, 10 + kk * (f.r || 5) * TW * 0.5, 3 - q * 0.7, (1 - kk) * 0.9, q ? C[1] : '#ff5a3a'); }
    const s = toScreen(f.x, f.y); glow(s.x, s.y + TH / 2 - 50, 34, fade * 0.6);
  } else if (f.type === 'shield') {   // 보호막: 몸을 감싸는 육각 문양 방벽이 짜이듯 생김
    const who = f.who && state.players.find(p => p.id === f.who), pp = who ? lerpEnt(who) : f, s = toScreen(pp.x, pp.y), cx = s.x, cy = s.y + TH / 2 - 40, R = 44;
    const build = Math.min(1, k * 2.5);
    g.globalAlpha = fade * 0.25; g.fillStyle = C[1]; g.beginPath(); g.ellipse(cx, cy, R * build, R * 1.15 * build, 0, 0, 7); g.fill();
    g.strokeStyle = C[0]; g.lineWidth = 1.2;
    for (let i = 0; i < 18 * build; i++) { const a = i * 0.35, rr = R * (0.45 + (i % 3) * 0.25), hx = cx + Math.cos(a) * rr * build, hy = cy + Math.sin(a) * rr * 1.1 * build; g.globalAlpha = fade * 0.8;
      g.beginPath(); for (let q = 0; q <= 6; q++) { const aa = q * Math.PI / 3; g.lineTo(hx + Math.cos(aa) * 6, hy + Math.sin(aa) * 6); } g.stroke(); }
    g.globalAlpha = fade; g.lineWidth = 2; g.beginPath(); g.ellipse(cx, cy, R * build, R * 1.15 * build, 0, 0, 7); g.stroke();
  } else {   // 버프: 발밑에서 몸을 타고 오르는 은은한 빛기둥 + 위로 흩어지는 빛 알갱이 (바닥 고리 없음)
    const who = f.who && state.players.find(p => p.id === f.who), pp = who ? lerpEnt(who) : f, s = toScreen(pp.x, pp.y), b = s.y + TH / 2, dur2 = 1100, kk = Math.min(1, age / dur2);
    const up = Math.min(1, kk * 2.2), ff = 1 - Math.max(0, (kk - 0.45) / 0.55), H = 120;
    const gr = g.createLinearGradient(0, b, 0, b - H * up); gr.addColorStop(0, C[1]); gr.addColorStop(0.5, C[0]); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = ff * 0.32; g.fillStyle = gr; g.beginPath(); g.ellipse(s.x, b - H * up / 2, 20 + 6 * up, H * up / 2, 0, 0, 7); g.fill();
    g.globalAlpha = ff * 0.5; g.fillStyle = gr; g.fillRect(s.x - 3, b - H * up, 6, H * up);
    g.fillStyle = C[0];
    for (let i = 0; i < 22; i++) { const ph = (i * 0.137 + kk * 1.4) % 1, sw = Math.sin(i * 2.3 + kk * 5) * (10 + (i % 4) * 5), px = s.x + sw, py = b - 6 - ph * H; g.globalAlpha = ff * (1 - ph) * 0.9; g.fillRect(px - 1, py - 2, 2, i % 3 ? 3 : 5); }
    glow(s.x, b - 46, 44, ff * 0.28);
  }
  g.restore();
}
function bookSkill(id) { if (!DATA || !DATA.skills) return null; for (const [c, l] of Object.entries(DATA.skills)) { const k = l.find(x => x.id === id); if (k) return { ...k, cls: c }; } return null; }
// ---------- 기술: 직업마다 20개, 고서를 읽어 배우고, 6칸(A S D F G H)에 골라 넣어 씀 ----------
const BGRADE = ['', '기본', '숙련', '비기', '비전'], GRADEC = ['', '#c8b48a', '#6ab8ff', '#c070ff', '#ffb040'];
let SKSLOT = null;
const myCls = () => (state && state.self && state.self.stats && state.self.stats.cls) || (LCHAR && LCHAR.cls) || 'knight';
const clsSkills = () => (DATA && DATA.skills && DATA.skills[myCls()]) || [];
function loadSkSlot() { if (SKSLOT && SKSLOT.cls === myCls()) return SKSLOT; try { SKSLOT = JSON.parse(localStorage.getItem('bk_sk_' + myId) || 'null'); } catch (e) {} if (!SKSLOT || SKSLOT.cls !== myCls()) SKSLOT = { cls: myCls(), s: [null, null, null, null, null, null] }; return SKSLOT; }
function saveSkSlot() { try { localStorage.setItem('bk_sk_' + myId, JSON.stringify(SKSLOT)); } catch (e) {} pushPrefs(); }
const learnedSet = () => new Set((state && state.self && state.self.learned) || (LCHAR && LCHAR.learned) || []);
function skillDef(slot) { const id = loadSkSlot().s[slot]; return id ? clsSkills().find(k => k.id === id) : null; }
function useSkill(slot, quiet) {
  const s = state && state.self, d = skillDef(slot); if (!s || !d) { if (!quiet && s) log('비어 있는 기술칸이에요 (K: 기술창에서 넣어요)', 'info'); return false; }
  const idx = clsSkills().indexOf(d), info = s.skills && s.skills[idx]; if (!info) return false;
  if (!learnedSet().has(d.id)) { if (!quiet) log(`능력의 고서(${d.name})를 읽어야 써요`, 'bad'); return false; }
  if (info.left > 0) return false;
  let tid = null;
  const self = ['buff', 'heal', 'shield', 'blink', 'taunt'].includes(d.type) || (d.type === 'aoe' && d.center !== 'target') || d.type === 'cone' || d.type === 'line' || (d.type === 'debuff' && d.r);
  const cur = targetId && findEnt(targetId);
  if (cur && !cur.dead) tid = targetId;
  else if (!self || d.type === 'cone' || d.type === 'line') { const me = myEnt(); let best = null, bd = 9; if (me) for (const m of state.monsters) { if (m.dead) continue; const dd = Math.hypot(m.x - me.x, m.y - me.y); if (dd < bd) { bd = dd; best = m; } } if (best) { tid = best.id; if (!self) targetId = best.id; } }
  if (!tid && !self) { if (!quiet) log('먼저 대상을 골라 주세요', 'bad'); return false; }
  cmd({ t: 'skill', i: idx, targetId: tid }); info.left = d.cd * 1000; return true;
}
function renderSkills() {
  const s = state.self, el = $('skillbar'); if (!s.skills || !DATA || !DATA.skills) return;
  const L = learnedSet(), slots = loadSkSlot().s;
  const html = slots.map((id, i) => { const d = skillDef(i); if (!d) return `<div class="sk empty" data-sk="${i}"><b>${SKEYS[i]}</b></div>`;
    const info = s.skills[clsSkills().indexOf(d)] || { left: 0 }, lock = !L.has(d.id), cd = info.left > 0 ? Math.min(1, info.left / (d.cd * 1000)) : 0;
    return `<div class="sk${lock ? ' lock' : ''}" data-sk="${i}" style="background-image:url(assets/icons/skill_${d.id}.png)"><i style="--c:${(cd * 360).toFixed(0)}deg"></i>${info.left > 0 ? `<em>${Math.ceil(info.left / 1000)}</em>` : ''}<b>${SKEYS[i]}</b></div>`; }).join('');
  if (el.dataset.h === html) return; el.dataset.h = html; el.innerHTML = html;
  el.querySelectorAll('.sk').forEach(d => {
    const i = +d.dataset.sk;
    d.onclick = () => useSkill(i);
    d.oncontextmenu = ev => { ev.preventDefault(); if (loadSkSlot().s[i]) { SKSLOT.s[i] = null; saveSkSlot(); el.dataset.h = ''; renderSkills(); } };
    d.ondragover = ev => ev.preventDefault();
    d.ondrop = ev => { ev.preventDefault(); const id = ev.dataTransfer.getData('text/bksk'); if (!id) return; const S = loadSkSlot().s, j = S.indexOf(id); if (j >= 0) S[j] = S[i]; S[i] = id; saveSkSlot(); el.dataset.h = ''; renderSkills(); if (!$('skWin').hidden) renderSkWin(true); };
  });
}
// K: 기술창 — 20개 모두 보여 주고, 배운 것은 눌러서 기술칸에 넣음
function renderSkWin(force) {
  if ($('skWin').hidden && !force) return;
  const L = learnedSet(), S = loadSkSlot().s, list = clsSkills();
  const CN = { knight: '기사', warrior: '전사', archer: '궁수', paladin: '성기사', rogue: '도적', lancer: '창기병', berserker: '광전사' };
  const how = g => g === 1 ? '상인에게서 살 수 있어요' : g === 2 ? '몬스터가 가끔 떨어뜨려요' : g === 3 ? '정예 몬스터·보스가 떨어뜨려요' : '보스·고룡만 아주 드물게 떨어뜨려요';
  $('skBody').innerHTML = `<div class="skhead">${CN[myCls()]} 기술 <b>${list.filter(k => L.has(k.id)).length}</b> / ${list.length} · 고서는 거래시장에서도 사고팔 수 있어요</div><div class="skgrid">${list.map(k => {
    const on = L.has(k.id), slot = S.indexOf(k.id);
    return `<div class="skc${on ? ' on' : ''}" data-id="${k.id}" draggable="${on}"><img src="assets/icons/skill_${k.id}.png"><div><div class="skn">${esc(k.name)}${slot >= 0 ? ` <span class="sks">${SKEYS[slot]}</span>` : ''}</div><div class="skg" style="color:${GRADEC[k.grade]}">${BGRADE[k.grade]} · ${k.cd}초</div></div></div>`; }).join('')}</div>
    <div id="skInfo" class="hint">기술에 마우스를 올리면 설명이 보여요</div>`;
  $('skBody').querySelectorAll('.skc').forEach(el => {
    const k = list.find(x => x.id === el.dataset.id);
    el.onmouseenter = () => { $('skInfo').innerHTML = `<b style="color:${GRADEC[k.grade]}">${esc(k.name)}</b> <span class="hint">${BGRADE[k.grade]} · 다시 쓰기 ${k.cd}초</span><br>${esc(k.desc)}<br><span class="${L.has(k.id) ? 'good' : 'k'}">${L.has(k.id) ? '배운 기술 · 눌러서 기술칸에 넣거나, 아래 기술칸으로 끌어다 놓아요' : `아직 못 배웠어요 — 능력의 고서(${esc(k.name)}): ${how(k.grade)}`}</span>`; };
    el.ondragstart = ev => ev.dataTransfer.setData('text/bksk', k.id);
    el.onclick = () => { if (!L.has(k.id)) return; const S2 = loadSkSlot().s; if (S2.includes(k.id)) return; const j = S2.indexOf(null); if (j < 0) { log('기술칸이 가득 찼어요. 기술칸에서 오른쪽 클릭으로 빼고 넣어요', 'bad'); return; } S2[j] = k.id; saveSkSlot(); $('skillbar').dataset.h = ''; renderSkills(); renderSkWin(true); };
  });
}

// ---------- 자동사냥 (Z) ----------
// 가까운 괴물을 골라 공격하고, 떨어진 물건을 줍고, 체력이 낮으면 물약을 먹는다. 성 안에서는 쉰다.
let AUTO = false, autoNext = 0, autoHome = null;
function toggleAuto(on) {
  AUTO = on === undefined ? !AUTO : on;
  if (AUTO) { const me = state && state.players.find(p => p.id === state.me); autoHome = me ? { x: me.x, y: me.y } : null; }
  else autoHome = null;
  log(AUTO ? '자동사냥을 켰어요 (Z로 끄기)' : '자동사냥을 껐어요', 'info');
  const b = $('btnAuto'); if (b) b.classList.toggle('on', AUTO);
  if (!$('autoWin').hidden) renderAuto();
  if (typeof SFX !== 'undefined') SFX.play('ui_click', { vol: 0.6 });
}
setInterval(() => autoTick(performance.now()), 150);
setInterval(() => potTick(performance.now()), 120);   // 물약은 따로 자주 살핌
// 자동 물약: 설정한 체력(%) 아래로 내려가면 마심. 0 끄기 · 1 자동사냥 때만 · 2 항상
function potTick(now) {
  if (!state || !state.self || state.self.dead) return;
  if (!(SET.autopot === 2 || (SET.autopot === 1 && AUTO))) return;
  const s = state.self;
  const hpPct = s.hp / s.maxHp * 100;
  if (hpPct >= SET.pot || now - (potTick.last || 0) < (hpPct < 35 ? 250 : 450)) return;   // 위험할수록 더 빨리 연달아 마심
  const heal = i => (DATA && DATA.potions && DATA.potions[i.type] ? DATA.potions[i.type].heal || 0 : i.type === 'red' ? 35 : 0);
  const use = SET.apot || ['red', 'orange', 'clear'];   // 자동으로 마실 회복 물약 (설정에서 고름)
  const pots = s.bag.filter(i => i.kind === 'potion' && heal(i) > 0 && use.includes(i.type)).sort((a, b) => heal(a) - heal(b)); if (!pots.length) return;
  const need = s.maxHp - s.hp;
  const pot = hpPct < 30 ? pots[pots.length - 1] : SET.potpick === 1 ? pots[0] : SET.potpick === 2 ? pots[pots.length - 1] : (pots.find(i => heal(i) >= need * 0.8) || pots[pots.length - 1]);   // 아주 위험하면 가장 큰 물약부터
  potTick.last = now; cmd({ t: 'use', itemId: pot.id });
}
// 자동사냥 중 고른 가호가 없거나 곧 끝나면 가방의 스크롤을 읽음 (높은 단계부터)
function scrollTick(now) {
  if (!AUTO || !state || !state.self || state.self.dead || !((SET.ascr || []).length || (SET.abpot || []).length) || now - (scrollTick.last || 0) < 1200) return;
  const s = state.self;
  for (const k of SET.ascr) {
    const on = s.buffs.find(b => b.k === k);
    if (on && on.left > 5) continue;
    const sc = s.bag.filter(i => i.kind === 'buff' && i.type === k && (!on || i.tier >= on.tier)).sort((a, b) => b.tier - a.tier)[0];
    if (sc) { scrollTick.last = now; cmd({ t: 'use', itemId: sc.id }); return; }
  }
  // 고른 강화 물약(초록·보라·파랑): 효과가 없거나 곧 끝나면 마심
  for (const t of SET.abpot || []) {
    const bf = DATA && DATA.potions[t] && DATA.potions[t].buff; if (!bf) continue;
    const on = s.buffs.find(b => b.k === bf[0]); if (on && on.left > 3) continue;
    const it = s.bag.find(i => i.kind === 'potion' && i.type === t);
    if (it) { scrollTick.last = now; cmd({ t: 'use', itemId: it.id }); return; }
  }
}
// 자동 줍기 거르기: 금화는 늘, 장비(무기·방어구)는 고른 등급 이상만, 나머지(물약·주문서·화살·고서 등)는 켰을 때만
function lootWant(d) {
  if (d.kind === 'gold') return true;
  if (SET.loot === 2) return false;   // 금화만
  // 가방이 가득 차면 금화와 이미 있는 묶음(물약·주문서·화살)에 보탤 것만 줍고, 나머지는 건너뛰고 사냥을 이어감
  const bag = (state && state.self && state.self.bag) || [];
  if (bag.length >= ((DATA && DATA.bagSize) || 64) && !(['potion', 'scroll', 'arrows'].includes(d.kind) && bag.some(b => b.kind === d.kind && b.type === d.type))) return false;
  if (d.kind === 'weapon' || d.kind === 'armor') return !!d.set || (d.rarity || 0) >= (SET.lootMin || 0);
  return !!SET.lootEtc;
}
function autoTick(now) {
  potTick(now); scrollTick(now);
  if (!AUTO || !state || now < autoNext) return; autoNext = now + 150;
  const s = state.self, me = state.players.find(p => p.id === state.me);
  if (!me) return;
  if (s.dead) { toggleAuto(false); return; }
  // 1) 체력: 물약은 potTick 이 마심. 물약이 없고 체력이 많이 낮으면 멈춤
  if (!s.bag.some(i => i.kind === 'potion' && (SET.apot || ['red', 'orange', 'clear']).includes(i.type) && (!DATA || !DATA.potions || (DATA.potions[i.type] || {}).heal)) && s.hp / s.maxHp < Math.min(0.25, SET.pot / 100)) { toggleAuto(false); log('물약이 떨어져서 자동사냥을 멈췄어요', 'bad'); return; }
  if (s.safe) return;
  // 1-1) 버프: 기술칸의 버프가 안 걸려 있거나 곧(10초 안에) 끝나면 다시 걸기 — 싸우지 않을 때도
  //      (체력을 채우는 버프는 체력이 절반 아래일 때도 씀)
  for (let i = 0; i < 6; i++) {   // 기술칸(A S D F G H)에 넣은 기술만 씀
    const d = skillDef(i); if (!d || d.type !== 'buff') continue;
    const on = (s.skb || []).find(b => b.id === d.id), low = d.heal && s.hp / s.maxHp < 0.5;
    if (on && on.left > 10 && !low) continue;
    if (useSkill(i, true)) { autoNext = now + 500; return; }
  }
  // 2) 지금 싸우는 중이면 그대로
  const cur = targetId && state.monsters.find(m => m.id === targetId && !m.dead);
  if (cur && Math.hypot(cur.x - me.x, cur.y - me.y) < 6) {   // 공격 기술: 쓸 수 있으면 바로 (버프는 위에서)
    for (let i = 0; i < 6; i++) { const d = skillDef(i); if (!d || ['buff', 'heal', 'shield', 'blink', 'taunt'].includes(d.type)) continue; if (useSkill(i, true)) { autoNext = now + 500; return; } }
  }
  if (cur && Math.hypot(cur.x - me.x, cur.y - me.y) < 14) { if (now - (autoTick.lastCmd || 0) > 1500) { autoTick.lastCmd = now; keepId = cur.id; cmd({ t: 'attack', targetId: cur.id, keep: true }); } return; }
  // 2-1) 나를 노리는 괴물이 남아 있으면 줍기보다 먼저 잡음 (맞으면서 줍지 않게). 가장 가까운 놈부터
  let foe = null, fd = 14;
  for (const m of state.monsters) { if (!m.onMe) continue; const d = Math.hypot(m.x - me.x, m.y - me.y); if (d < fd) { fd = d; foe = m; } }
  if (foe) { targetId = foe.id; autoTick.lastCmd = now; keepId = foe.id; cmd({ t: 'attack', targetId: foe.id, keep: true }); return; }
  // 3) 떨어진 물건·금화 줍기 (설정에서 끌 수 있음). 여러 번 해도 못 주우면 그 물건은 건너뜀
  if (SET.loot) {
    const tries = autoTick.tries || (autoTick.tries = {});
    let near = null, nd = 10;
    for (const d of state.drops) {
      if ((tries[d.id] || 0) > 10) continue;
      if (!lootWant(d)) continue;   // 자동설정: 금화만 / 몇 등급 이상 / 소모품
      if (autoHome && Math.hypot(d.x - autoHome.x, d.y - autoHome.y) > SET.arange + 2) continue;
      const dd = Math.hypot(d.x - me.x, d.y - me.y); if (dd < nd) { nd = dd; near = d; }
    }
    // 하나 주우면 기다리지 않고 바로 다음 것으로 (같은 것을 다시 줍자고 할 때만 0.7초 쉼)
    if (near) { if (near.id !== autoTick.pickId || now - (autoTick.lastPick || 0) > 700) { autoTick.pickId = near.id; autoTick.lastPick = now; tries[near.id] = (tries[near.id] || 0) + 1; cmd({ t: 'pickup', dropId: near.id }); } return; }
  }
  // 4) 가장 가까운 괴물 (처음 켠 곳에서 너무 멀어지지 않게)
  let best = null, bd = 16;
  for (const m of state.monsters) {
    if (m.dead || (m.boss && !SET.aboss)) continue;
    if (autoHome && Math.hypot(m.x - autoHome.x, m.y - autoHome.y) > SET.arange) continue;
    const d = Math.hypot(m.x - me.x, m.y - me.y) + (m.boss ? 6 : 0); if (d < bd) { bd = d; best = m; }
  }
  if (best) { targetId = best.id; autoTick.lastCmd = now; keepId = best.id; cmd({ t: 'attack', targetId: best.id, keep: true }); return; }
  // 5) 없으면 처음 자리 근처를 돌아다님
  if (autoHome && now - (autoTick.lastWander || 0) > 3000) {
    autoTick.lastWander = now; const a = Math.random() * Math.PI * 2, r = 4 + Math.random() * 8;
    cmd({ t: 'move', x: autoHome.x + Math.cos(a) * r, y: autoHome.y + Math.sin(a) * r });
  }
}

// ---------- 입력 ----------
function pick(sx, sy) {
  let best = null, bd = 40;
  const cand = [...state.monsters.filter(m => !m.dead), ...state.players.filter(p => !p.dead && (p.id !== state.me || p.stall))];
  for (const e of cand) { const p = lerpEnt(e); const s = toScreen(p.x, p.y); const d = Math.hypot(s.x - sx, s.y + TH / 2 - 30 - sy); if (d < bd) { bd = d; best = e; } }
  return best;
}
function onWorldDown(ev) {
  if (!state || ev.button !== 0) return;
  if (ev.detail < 2) keepId = null;   // 한 번 누르면 계속 공격 표시를 끔 (두 번째 누름은 곧 두 번 누르기로 이어지므로 그대로 둠)
  if (showMap) { showMap = false; return; }
  for (const n of map.npcs || []) {
    const s2 = toScreen(n.x, n.y);
    if (Math.hypot(s2.x - ev.clientX, s2.y + TH / 2 - 35 - ev.clientY) < 26) { openNpc(n); return; }
  }
  const e = pick(ev.clientX, ev.clientY);
  if (e && e.stall) { if (e.id === state.me) openStallSetup(); else openStallOf(e); return; }   // 노점(포장마차)을 누르면 구경
  if (state.stall) { if (ev.detail < 2) log('노점을 연 동안에는 움직일 수 없어요. 오른쪽 아래 [노점 닫기]로 닫으세요', 'info'); return; }
  if (e) targetId = e.id;
  if (e) {
    if (e.id.startsWith('p:')) {
      if (e.party || e.rec) return;
      if (ev.shiftKey) cmd({ t: 'attack', targetId: e.id, once: true }); else if (ev.detail < 2) log('사람을 때리려면 Shift+클릭, 계속 공격하려면 두 번 빠르게 누르세요', 'info'); return;
    }
    return cmd({ t: 'attack', targetId: e.id, once: true });
  }
  const w = toWorld(ev.clientX, ev.clientY);
  let near = null, nd = 1.0;
  for (const d of state.drops) { const dd = Math.hypot(d.x - w.x, d.y - w.y); if (dd < nd) { nd = dd; near = d; } }
  if (near) return cmd({ t: 'pickup', dropId: near.id });
  if (AUTO) autoHome = { x: w.x, y: w.y };
  cmd({ t: 'move', x: w.x, y: w.y });
}
cv.addEventListener('mousedown', onWorldDown);
// 대화창 글 위를 눌러도 그 아래 게임 화면을 누른 것으로 (대화창에 가려진 NPC·땅·괴물도 누를 수 있게). 탭·입력칸은 그대로
$('log').addEventListener('mousedown', ev => { if (ev.button !== 0 || ev.offsetX >= $('log').clientWidth) return; ev.preventDefault(); onWorldDown(ev); });   // 오른쪽 스크롤 막대는 그대로

// 소지품에서 물건을 끌어 창 밖(게임 화면)에 놓으면 바닥에 떨어뜨림
cv.addEventListener('dragover', ev => { if (ev.dataTransfer.types.includes('text/bkinv')) ev.preventDefault(); });
cv.addEventListener('drop', async ev => {
  ev.preventDefault(); const d = JSON.parse(ev.dataTransfer.getData('text/bkinv') || 'null'); if (!d || !state) return;
  const s = state.self, it = d.from === 'bag' ? s.bag.find(i => i.id === d.id) : s.equip[d.slot]; if (!it) return;
  const nm = it.name || s.equipNames[d.slot] || '물건', precious = it.plus > 0 || (it.kind === 'armor' && DATA && DATA.armors[it.type] && DATA.armors[it.type].tf);
  if (precious && !(await ask(`${nm}을(를) 바닥에 버릴까요?`, { title: '버리기', ok: '버리기', danger: true }))) return;
  if (d.from === 'eq') { cmd({ t: 'unequip', slot: d.slot }); setTimeout(() => cmd({ t: 'drop', itemId: it.id }), 150); }
  else cmd({ t: 'drop', itemId: it.id });
});
// 두 번 빠르게 누르면 그 대상을 계속 공격
cv.addEventListener('dblclick', ev => {
  if (!state || showMap) return;
  const e = pick(ev.clientX, ev.clientY); if (!e || e.stall) return;
  if (e.party || e.rec) { log(e.rec ? '같은 편은 공격할 수 없어요' : '같은 파티원은 공격할 수 없어요', 'info'); return; }
  targetId = e.id; keepId = e.id; keepAt = performance.now(); cmd({ t: 'attack', targetId: e.id, keep: true });
  log(`${esc(e.name || '')} — 계속 공격해요 (땅을 누르면 멈춰요)`, 'info');
});
// 오른쪽 단추: 사람 위에서 파티 메뉴
cv.addEventListener('contextmenu', ev => {
  ev.preventDefault(); if (!state) return;
  const e = pick(ev.clientX, ev.clientY); if (!e || !e.id.startsWith('p:') || e.stall) return;
  const pt = state.self.party, lead = !pt || pt.leader === state.self.name, items = [];
  if (e.ai) {   // 이 세계에 사는 사람: 파티 대신 영입
    if (e.rec) items.push([`${esc(e.name)}님 보내 주기`, () => cmd({ t: 'recruitCmd', op: 'dismiss', name: e.name })]);
    else items.push([`${esc(e.name)}님에게 영입 제안`, () => cmd({ t: 'recruit', name: e.name })]);
  } else if (!e.party && lead) items.push([`${esc(e.name)}님에게 파티 신청`, () => cmd({ t: 'partyInvite', name: e.name })]);
  if (e.party && pt && pt.leader === state.self.name) items.push([`${esc(e.name)}님 파티에서 내보내기`, () => cmd({ t: 'partyKick', name: e.name })]);
  if (!e.party && !e.rec) items.push(e.war ? ['⚔ 전쟁 중인 무리예요', () => {}] : [`⚔ ${esc(e.name)}님 무리에 전쟁 선포`, () => cmd({ t: 'war', name: e.name })]);   // 상대 무리 전체와 전쟁
  items.push([`${esc(e.name)}님에게 귓속말`, () => { const c = $('chat'); c.value = `/귓 ${e.name} `; c.focus(); }]);
  showCtx(ev.clientX, ev.clientY, items);
});
// 마우스 모양: 몬스터·사람 위에서는 칼, NPC 위에서는 말풍선
cv.addEventListener('mousemove', ev => {
  if (!state) return;
  let k = '';
  if (!showMap) {
    if ((map.npcs || []).some(n => { const s2 = toScreen(n.x, n.y); return Math.hypot(s2.x - ev.clientX, s2.y + TH / 2 - 35 - ev.clientY) < 26; })) k = 'talk';
    else { const e = pick(ev.clientX, ev.clientY); if (e && !e.party && !e.rec) k = 'atk'; }
  }
  if (cv.dataset.k !== k) { cv.dataset.k = k; cv.className = k; }
});
// 파티 창·초대
function partyUi() {
  leftTop(); setTimeout(recruitUi, 0);
  const s = state.self, pt = s.party, el = $('party');
  el.hidden = !pt;
  if (pt) {
    const html = pt.members.filter(m => m.name !== s.name).map(m => `<div class="pm${m.dead ? ' dead' : ''}" data-n="${esc(m.name)}"><div class="nm"><span>${m.name === pt.leader ? '<i>♛</i>' : ''}${esc(m.name)}</span><span class="hint">Lv ${m.level} ${CLS[m.cls] ? CLS[m.cls][0] : ''}</span>${m.dead ? '' : `<button class="go" data-go="${esc(m.name)}" title="이 파티원 곁으로 순간이동 (금화 1,000 · 30초마다)">곁으로</button>`}</div><div class="bar"><b style="width:${Math.round(100 * Math.max(0, m.hp) / m.maxHp)}%"></b></div></div>`).join('')
      + (pt.leader === s.name ? '<div class="hint" style="margin-top:4px">사람을 오른쪽 단추로 눌러 더 부를 수 있어요</div>' : '');
    const L = $('partyList'); if (L.dataset.h !== html) { L.dataset.h = html; L.innerHTML = html; L.querySelectorAll('.pm').forEach(d => d.onclick = () => { const e = state.players.find(p => p.name === d.dataset.n); if (e) targetId = e.id; }); L.querySelectorAll('[data-go]').forEach(b => b.onclick = ev => { ev.stopPropagation(); cmd({ t: 'partyGoto', name: b.dataset.go }); }); }
  }
  $('invite').hidden = !s.invite && !s.clanInvite;
  if (s.invite) $('inviteTxt').textContent = `${s.invite}님이 파티에 초대했어요`;
  else if (s.clanInvite) $('inviteTxt').textContent = `${s.clanInvite.from}님이 혈맹 [${s.clanInvite.clan}]에 초대했어요`;
}
$('btnPartyLeave').onclick = () => cmd({ t: 'partyLeave' });
// 영입한 사람들과 지휘 단추
// 왼쪽 위 창들(파티·영입)은 가호 아이콘 줄 아래에서 시작 (가호가 두 줄이 되면 같이 내려감)
function leftTop() {
  const b = $('buffs'), t = Math.max(74, b && b.children.length ? b.offsetTop + b.offsetHeight + 8 : 74);
  if ($('party').style.top !== t + 'px') $('party').style.top = t + 'px';
  return t;
}
function recruitUi() {
  const s = state.self, R = s.recruits, el = $('recruits');
  el.hidden = !R;
  if (!R) return;
  const t0 = leftTop(); el.style.top = ($('party').hidden ? t0 : t0 + $('party').offsetHeight + 8) + 'px';
  $('recCount').textContent = `${R.list.length}/10`;
  document.querySelectorAll('#recCmd [data-op]').forEach(b => b.classList.toggle('on', b.dataset.op === R.mode));
  const html = R.list.map(m => `<div class="pm${m.dead ? ' dead' : ''}" data-n="${esc(m.name)}" title="오른쪽 단추: 보내 주기"><div class="nm"><span>${esc(m.name)}</span><span class="hint">${m.companion ? '<b style="color:#ffd84a" title="늘 함께하는 동료">★</b> ' : ''}Lv ${m.level} ${CLS[m.cls] ? CLS[m.cls][0] : ''}</span><span class="rb">${m.companion ? '' : '<button class="rbp" title="앞으로 늘 함께하자고 제안해요 (나갔다 들어와도 함께함)">제안</button>'}<button class="rbx" title="이 사람만 보내 주기">✕</button></span></div><div class="bar"><b style="width:${Math.round(100 * Math.max(0, m.hp) / m.maxHp)}%"></b></div></div>`).join('');
  const L = $('recList'); if (L.dataset.h !== html) {
    L.dataset.h = html; L.innerHTML = html;
    const bye = n => { const m = (state.self.recruits.list || []).find(x => x.name === n); if (m && m.companion) return ask(`${n}님은 늘 함께하기로 한 동료예요. 정말 보내 줄까요? (동료 약속도 풀려요)`, { title: '동료 보내기', danger: true }).then(y => y && cmd({ t: 'recruitCmd', op: 'dismiss', name: n })); cmd({ t: 'recruitCmd', op: 'dismiss', name: n }); };
    L.querySelectorAll('.rbx').forEach(b => { b.onclick = ev => { ev.stopPropagation(); bye(b.closest('.pm').dataset.n); }; });
    L.querySelectorAll('.rbp').forEach(b => { b.onclick = ev => { ev.stopPropagation(); const n = b.closest('.pm').dataset.n; cmd({ t: 'pledge', name: n }); log(`${esc(n)}님에게 앞으로 늘 함께하자고 제안했어요`, 'info'); }; });
    L.querySelectorAll('.pm').forEach(d => { d.onclick = () => { const e = state.players.find(p => p.name === d.dataset.n); if (e) targetId = e.id; }; d.oncontextmenu = ev => { ev.preventDefault(); showCtx(ev.clientX, ev.clientY, [[`${esc(d.dataset.n)}님 보내 주기`, () => bye(d.dataset.n)]]); }; });
  }
}
document.querySelectorAll('#recCmd [data-op]').forEach(b => b.onclick = () => {
  if (b.dataset.op === 'dismiss' && !confirmDismiss()) return;
  cmd({ t: 'recruitCmd', op: b.dataset.op });
});
let dismissAt = 0;
function confirmDismiss() { const now = performance.now(); if (now - dismissAt < 2500) { dismissAt = 0; return true; } dismissAt = now; log('한 번 더 누르면 영입한 사람들을 모두 보내 줘요', 'info'); return false; }
$('btnInvYes').onclick = () => { const s = state && state.self; if (s && !s.invite && s.clanInvite) send({ t: 'clanRpc', op: 'join', name: s.clanInvite.clan }); else cmd({ t: 'partyAnswer', yes: true }); $('invite').hidden = true; };
$('btnInvNo').onclick = () => { const s = state && state.self; if (s && !s.invite && s.clanInvite) cmd({ t: 'clanDecline' }); else cmd({ t: 'partyAnswer', yes: false }); $('invite').hidden = true; };
// ================= 화면 틀 (UI) =================
let DATA = null; fetch('data.json').then(r => r.json()).then(d => { DATA = d; }).catch(() => {});
let targetId = null, lastLevel = 0, wasDead = false; const FX = {};
const WIN = ['charWin', 'inv', 'roster', 'settings', 'keys', 'npc', 'autoWin', 'skWin'];
const kOf = e => e.key.length === 1 ? e.key.toLowerCase() : e.key;
// 단축칸 8개: 1 2 3 4 Q W E R (한글 자판 ㅂ ㅈ ㄷ ㄱ 도)
const QKEYS = ['1', '2', '3', '4', 'Q', 'W', 'E', 'R'];
const QKEY_OF = { '1': 0, '2': 1, '3': 2, '4': 3, q: 4, w: 5, e: 6, r: 7, 'ㅂ': 4, 'ㅈ': 5, 'ㄷ': 6, 'ㄱ': 7 };
// 직업 기술 3개: A S D (한글 자판 ㅁ ㄴ ㅇ)
const SKEY_OF = { a: 0, s: 1, d: 2, f: 3, g: 4, h: 5, 'ㅁ': 0, 'ㄴ': 1, 'ㅇ': 2, 'ㄹ': 3, 'ㅎ': 4, 'ㅗ': 5 }, SKEYS = ['A', 'S', 'D', 'F', 'G', 'H'];
const KEYMAP = { k: 'skWin', 'ㅏ': 'skWin', c: 'charWin', 'ㅊ': 'charWin', i: 'inv', 'ㅑ': 'inv', p: 'roster', 'ㅔ': 'roster' };
function toggleWin(w, on) {
  if (w === 'map') { showMap = on === undefined ? !showMap : on; return; }
  const el = $(w); el.hidden = on === undefined ? !el.hidden : !on;
  if (el.hidden) { $('tip').hidden = true; tipFor = null; }   // 창을 닫으면 설명창도 닫음
  if (!el.hidden) { el.style.zIndex = ++zTop; if (w === 'settings') renderSettings(); if (w === 'autoWin') renderAuto(); if (w === 'skWin') renderSkWin(true); }
  SFX.play(el.hidden ? 'ui_click' : 'ui_open', { vol: 0.5, gap: 80 });
  if (w === 'npc' && el.hidden) npcOpen = null;
  ui(true);
}
let zTop = 10;
addEventListener('keydown', e => {
  if (!myId || $('game').hidden || !state) return;
  const chat = $('chat');
  // 상점 개수·가격 칸 같은 입력칸에 글자를 넣는 중이면 단축키(스킬·물약·창 열기)를 쓰지 않음. Esc 만 그 칸에서 빠져나옴
  const ae = document.activeElement;
  if (ae && ae !== chat && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT' || ae.isContentEditable)) { if (e.key === 'Escape') ae.blur(); return; }
  if (document.activeElement === chat) {
    if (e.key === 'Enter') {
      const v = chat.value.trim(), m = v.match(/^\/파티\s*(\S*)/);
      const rm = v.match(/^\/영입\s*(\S*)/);
      if (clanCommand(v)) {}
      else if (rm) { if (rm[1]) cmd({ t: 'recruit', name: rm[1] }); else log('/영입 이름 — 이 세계 사람에게 영입 제안 (사람을 오른쪽 단추로 눌러도 돼요)', 'info'); }
      else if (m) { if (m[1] === '나가기' || m[1] === '탈퇴') cmd({ t: 'partyLeave' }); else if (m[1]) cmd({ t: 'partyInvite', name: m[1] }); else log('/파티 아이디 — 파티 신청, /파티 나가기 — 파티에서 나가기', 'info'); }
      else if (v) cmd({ t: 'chat', text: chat.value });
      chat.value = ''; chat.blur();
    }
    if (e.key === 'Escape') chat.blur();
    return;
  }
  const k = kOf(e);
  if (e.key === 'Enter') { chat.focus(); e.preventDefault(); }
  else if (KEYMAP[k]) toggleWin(KEYMAP[k]);
  else if (k === 'm' || k === 'ㅡ') toggleWin('map');
  else if (QKEY_OF[k] !== undefined) useQuick(QKEY_OF[k]);
  else if (SKEY_OF[k] !== undefined) useSkill(SKEY_OF[k]);
  else if (k === 'z' || k === 'ㅋ') toggleAuto();
  else if (e.key === 'Escape') {
    hideCtx();
    if (enchantScroll) { enchantScroll = null; ui(true); return; }
    if (showMap) { showMap = false; return; }
    const open = WIN.filter(w => !$(w).hidden).sort((a, b) => (+$(b).style.zIndex || 0) - (+$(a).style.zIndex || 0));
    if (open.length) toggleWin(open[0], false); else toggleWin('settings', true);
  }
});
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => toggleWin(b.dataset.close, false));
document.querySelectorAll('#bar .menu button').forEach(b => b.onclick = () => toggleWin(b.dataset.w));
$('btnAuto').onclick = () => toggleWin('autoWin');   // 바로 켜지 않고 설정 창을 엶 (창 안의 '시작'으로 켬)
$('btnAutoGo').onclick = () => { toggleAuto(); renderAuto(); if (AUTO) toggleWin('autoWin', false); };
// 자동사냥 창: 물약·줍기·사냥 범위·중간보스
function renderAuto() {
  const seg = (k, opts) => `<span class="seg">${opts.map(([v, t]) => `<span data-ak="${k}" data-v="${v}" class="${SET[k] == v ? 'on' : ''}">${t}</span>`).join('')}</span>`;
  const pots = (state && state.self ? state.self.bag : []).filter(i => i.kind === 'potion' && DATA && DATA.potions[i.type] && DATA.potions[i.type].heal && (SET.apot || ['red', 'orange', 'clear']).includes(i.type));
  const potCnt = pots.reduce((n, i) => n + (i.count || 1), 0);
  const potPick = (key, types, def) => types.map(t => {
    const n = (state && state.self ? state.self.bag : []).filter(i => i.kind === 'potion' && i.type === t).reduce((a, i) => a + (i.count || 1), 0), P = DATA && DATA.potions[t];
    return `<i data-ap="${key}" data-t="${t}" class="${(SET[key] || def).includes(t) ? 'on' : ''}${n ? '' : ' none'}" title="${P ? P.name + ' — ' + P.desc : t} (가방에 ${n}개)" style="background-image:url(assets/icons/potion_${t}.png)">${n ? `<b>${n}</b>` : ''}</i>`;
  }).join('');
  $('autoBody').innerHTML = `
    <div class="opt"><span>자동 물약</span>${seg('autopot', [[0, '끄기'], [1, '자동사냥 때만'], [2, '항상']])}</div>
    <div class="opt"><span>체력이 <b id="potV">${SET.pot}%</b> 아래면 마시기</span><input type="range" min="10" max="90" step="5" value="${SET.pot}" id="potR" style="width:150px"></div>
    <div class="opt ascr"><span>마실 회복 물약<br><small>고른 것만 마셔요</small></span><span class="ascrs">${potPick('apot', ['red', 'orange', 'clear'], ['red', 'orange', 'clear'])}</span></div>
    <div class="opt ascr"><span>강화 물약<br><small>자동사냥 중 효과가 끊기면 마셔요</small></span><span class="ascrs">${potPick('abpot', ['green', 'purple', 'blue'], [])}</span></div>
    <div class="opt"><span>어떤 물약부터</span>${seg('potpick', [[0, '모자란 만큼 알맞게'], [1, '작은 것부터'], [2, '큰 것부터']])}</div>
    <div class="opt"><span>물건·금화 줍기</span>${seg('loot', [[0, '끄기'], [1, '켜기'], [2, '금화만']])}</div>
    <div class="opt"><span>줍는 장비 등급<br><small>무기·방어구는 고른 등급 이상만</small></span>${seg('lootMin', (DATA && DATA.rarity ? DATA.rarity : []).map((r, i) => [i, i === 0 ? '모두' : r.name]))}</div>
    <div class="opt"><span>물약·주문서·화살·고서</span>${seg('lootEtc', [[0, '안 줍기'], [1, '줍기']])}</div>
    <div class="opt"><span>사냥 범위 (켠 자리에서)</span>${seg('arange', [[12, '좁게'], [22, '보통'], [35, '넓게']])}</div>
    <div class="opt"><span>중간보스도 잡기</span>${seg('aboss', [[0, '피하기'], [1, '잡기']])}</div>
    <div class="opt ascr"><span>자동 스크롤<br><small>고른 가호가 끊기면 읽어요</small></span><span class="ascrs">${DATA ? Object.keys(DATA.buffs).map(k => {
      const n = (state && state.self ? state.self.bag : []).filter(i => i.kind === 'buff' && i.type === k).reduce((a, i) => a + (i.count || 1), 0);
      return `<i data-as="${k}" class="${(SET.ascr || []).includes(k) ? 'on' : ''}${n ? '' : ' none'}" title="${DATA.buffs[k].name.replace('가호', '스크롤')} — ${DATA.buffs[k].desc} (가방에 ${n}개)" style="background-image:url(${buffIcon(k)})">${n ? `<b>${n}</b>` : ''}</i>`;
    }).join('') : ''}</span></div>
    <div class="hint" style="margin-top:6px">마실 회복 물약 가방에 ${potCnt}개 · 물약이 떨어지고 체력이 아주 낮으면 스스로 멈춰요</div>`;
  $('potR').oninput = () => { SET.pot = +$('potR').value; $('potV').textContent = SET.pot + '%'; saveSet(); };
  $('autoBody').querySelectorAll('[data-as]').forEach(el => el.onclick = () => { const k = el.dataset.as, a = SET.ascr = (SET.ascr || []).filter(x => x !== k); if (!el.classList.contains('on')) a.push(k); saveSet(); renderAuto(); });
  $('autoBody').querySelectorAll('[data-ap]').forEach(el => el.onclick = () => { const k = el.dataset.ap, t = el.dataset.t, cur = SET[k] || (k === 'apot' ? ['red', 'orange', 'clear'] : []); SET[k] = el.classList.contains('on') ? cur.filter(x => x !== t) : [...cur, t]; saveSet(); renderAuto(); });
  $('autoBody').querySelectorAll('[data-ak]').forEach(el => el.onclick = () => { SET[el.dataset.ak] = +el.dataset.v; saveSet(); renderAuto(); });
  $('btnAutoGo').textContent = AUTO ? '자동사냥 멈추기' : '자동사냥 시작'; $('btnAutoGo').classList.toggle('stop', AUTO);
}
$('btnRespawn').onclick = () => { cmd({ t: 'respawn' }); SFX.play('buff', { vol: 0.5, jitter: 0 }); };
$('btnKeys').onclick = () => toggleWin('keys', true);
$('btnSort').onclick = () => cmd({ t: 'bagSort' });
$('miniCv').onclick = () => toggleWin('map', true);
// 창 끌어 옮기기: 제목 줄이나 창의 빈 곳·테두리를 잡고 끌면 옮겨짐. 옮긴 자리는 이 브라우저에 기억
const WINPOS = (() => { try { return JSON.parse(localStorage.getItem('bk_winpos') || '{}'); } catch (e) { return {}; } })();
const NODRAG = 'button,input,select,textarea,a,canvas,label,table,.slot,.sk,.skc,.grid,.seg,.seg4,.seg2,.seg7,[draggable="true"],[data-a],[data-close],[data-q],[data-cell],[data-eqs],.x,.opt span';
function placeWin(w) { const P = WINPOS[w.id]; if (!P) return; w.style.transform = 'none'; w.style.right = 'auto'; const Z = zOf(w); w.style.left = Math.max(0, Math.min(innerWidth / Z - 80, P.x)) + 'px'; w.style.top = Math.max(0, Math.min(innerHeight / Z - 60, P.y)) + 'px'; }
document.querySelectorAll('.win').forEach(w => {
  placeWin(w);
  w.addEventListener('mousedown', e => {
    if (e.button !== 0) return;
    const onTitle = e.target.closest('.wt');
    if (!onTitle && e.target.closest(NODRAG)) return;   // 단추·칸·글 입력은 원래대로
    if (!onTitle && e.target !== w && getComputedStyle(e.target).cursor === 'pointer') return;
    if (e.target.classList.contains('x')) return;
    e.preventDefault();
    const r = w.getBoundingClientRect(); w.style.zIndex = ++zTop;
    const ox = e.clientX - r.left, oy = e.clientY - r.top;
    const Z = parseFloat(getComputedStyle(w).zoom) || 1;   // 커진 UI에서도 창이 마우스를 따라오게
    let x = 0, y = 0;
    const mv = ev => { x = Math.max(0, Math.min(innerWidth - 60, ev.clientX - ox)) / Z; y = Math.max(0, Math.min(innerHeight - 40, ev.clientY - oy)) / Z; w.style.transform = 'none'; w.style.left = x + 'px'; w.style.top = y + 'px'; w.style.right = 'auto'; };
    const up = () => { removeEventListener('mousemove', mv); removeEventListener('mouseup', up); if (x || y) { WINPOS[w.id] = { x, y }; try { localStorage.setItem('bk_winpos', JSON.stringify(WINPOS)); pushPrefs(); } catch (e2) {} } };
    addEventListener('mousemove', mv); addEventListener('mouseup', up);
  });
});
document.querySelectorAll('.win').forEach(w => w.addEventListener('mousedown', () => { w.style.zIndex = ++zTop; }));

// ---------- 설정 (이 브라우저에만 저장) ----------
function loadSet() { try { return JSON.parse(localStorage.getItem('bk_set') || '{}'); } catch (e) { return {}; } }
function saveSet() { try { localStorage.setItem('bk_set', JSON.stringify(SET)); } catch (e) {} pushPrefs(); }
// 단축칸·기술칸·설정·창 위치를 캐릭터와 함께 저장 → 다른 컴퓨터에서 로그인해도 그대로
let prefT = 0, prefPulled = false, prefNeed = false;
function prefsNow() {
  const g = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  return { v: 1, set: g('bk_set'), quick: g('bk_quick_' + myId), sk: g('bk_sk_' + myId), win: g('bk_winpos') };
}
function pushPrefs() {
  if (!myId || !prefPulled) return;
  clearTimeout(prefT); prefT = setTimeout(() => { if (state) cmd({ t: 'uiPrefs', ui: prefsNow() }); }, 1200);
}
function pullPrefs(id, ui) {
  prefPulled = true;
  if (!ui || ui.v !== 1) { prefNeed = true; return; }   // 처음이면 이 컴퓨터의 것을 그대로 올림 (방에 들어가면)
  const put = (k, v) => { try { if (v != null) localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  put('bk_set', ui.set); put('bk_quick_' + id, ui.quick); put('bk_sk_' + id, ui.sk); put('bk_winpos', ui.win);
  if (ui.quick) try { localStorage.setItem('bk_quick_v2_' + id, '1'); } catch (e) {}
  if (ui.set) { Object.assign(SET, ui.set); SET.px = 2; SET.retro = 0; SET.line = 0; applySet(); }
  if (ui.win) { for (const k in WINPOS) delete WINPOS[k]; Object.assign(WINPOS, ui.win); }
  QUICK = null; SKSLOT = null;
}
const SETDEF = [
  ['ui', 'UI 크기', [[100, '보통'], [115, '크게'], [130, '아주 크게']]],
  ['names', '이름 표시', [[0, '끄기'], [1, '켜기']]],
  ['dmg', '피해 숫자', [[0, '끄기'], [1, '켜기']]],
  ['weather', '날씨 (눈·불티·낙엽)', [[0, '끄기'], [1, '켜기']]],
];
function renderSettings() {
  $('setBody').innerHTML = SETDEF.map(([k, label, opts]) => `<div class="opt"><span>${label}</span><span class="seg">${opts.map(([v, t]) => `<span data-k="${k}" data-v="${v}" class="${SET[k] == v ? 'on' : ''}">${t}</span>`).join('')}</span></div>`).join('');
  $('setBody').querySelectorAll('[data-k]').forEach(el => el.onclick = () => { SET[el.dataset.k] = +el.dataset.v; saveSet(); applySet(); renderSettings(); });
  // 소리
  const V = SFX.vol, rng = (k, t) => `<div class="opt"><span>${t}</span><input type="range" min="0" max="100" value="${Math.round(V[k] * 100)}" data-vol="${k}" style="width:150px"></div>`;
  $('setBody').insertAdjacentHTML('beforeend', `<div class="opt"><span>소리</span><span class="seg"><span data-mute="0" class="${V.mute ? '' : 'on'}">켜기</span><span data-mute="1" class="${V.mute ? 'on' : ''}">끄기</span></span></div>${rng('sfx', '효과음')}${rng('music', '배경 음악')}${rng('amb', '주변 소리')}`);
  $('setBody').querySelectorAll('[data-vol]').forEach(el => el.oninput = () => { V[el.dataset.vol] = el.value / 100; SFX.applyVol(); });
  $('setBody').querySelectorAll('[data-mute]').forEach(el => el.onclick = () => { V.mute = el.dataset.mute === '1'; SFX.applyVol(); renderSettings(); });
}
function applySet() {
  PIX = SET.px; RETRO = !!SET.retro; OUTLINE = !!SET.line;
  applyUiScale();
  if (RETRO && !PAL_LUT) loadPalette();
}

// ---------- 물건 그림 (캔버스로 직접 그림) ----------
const iconCache = {};
const ICOL = { weapon: ['#3a3f4a', '#151820'], armor: ['#3d3424', '#16110a'], potion: ['#4a1a1a', '#160808'], scroll: ['#4a4020', '#151208'], buff: ['#203a40', '#081416'], arrows: ['#33302a', '#121110'] };
// 가호 무늬: 가호 색의 둥근 문장 + 이름 첫 글자
const buffIconCache = {};
function buffIcon(k) { return `assets/icons/buffmark_${k}.png`; }   // 가호 상징 문장(금빛 메달)

// 블렌더로 찍은 아이템 그림 (assets/icons/<종류>_<이름>.png). 다 받기 전에는 예전 그림을 씀
const ICONIMG = {};
function iconFile(it) { return `${it.kind}_${it.type}`; }
let iconGen = 0, iconT = 0;
function wantIcon(name) {
  if (ICONIMG[name]) return ICONIMG[name];
  const im = new Image(); im.onload = () => { for (const k in iconCache) if (k.startsWith(name.replace('_', ':') + ':')) delete iconCache[k]; iconGen++;
    clearTimeout(iconT); iconT = setTimeout(() => {   // 그림이 늦게 오면 그 그림을 쓰는 창을 다시 그림 (빈 네모로 남지 않게)
      if (state) ui(true); if (!$('npc').hidden) renderNpc(true); if (!$('stallWin').hidden) renderStall(true);
      if (MKT && !$('lobby').hidden && !$('lt_market').hidden) renderMarket(MKT);
    }, 120); };
  im.src = `assets/icons/${name}.png`; ICONIMG[name] = im; return im;
}
function icon(it) {
  const key = it.kind + ':' + it.type + ':' + (it.tier || 0);
  if (iconCache[key]) return iconCache[key];
  const pic = wantIcon(iconFile(it));
  if (ok(pic)) {
    const c = document.createElement('canvas'); c.width = c.height = 88; const x = c.getContext('2d');
    x.imageSmoothingQuality = 'high'; x.drawImage(pic, 2, 2, 84, 84);
    if (it.kind === 'buff') {   // 단계 표시
      x.fillStyle = '#1a0e06'; x.strokeStyle = '#e8c070'; x.lineWidth = 3; x.beginPath(); x.arc(70, 70, 15, 0, 7); x.fill(); x.stroke();
      x.fillStyle = '#ffe9b0'; x.font = 'bold 20px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(it.tier || 1, 70, 71);
    }
    return (iconCache[key] = c.toDataURL());
  }
  const c = document.createElement('canvas'); c.width = c.height = 44; const x = c.getContext('2d');
  const [a, b] = ICOL[it.kind] || ['#333', '#111'];
  const gr = x.createRadialGradient(22, 18, 2, 22, 22, 30); gr.addColorStop(0, a); gr.addColorStop(1, b); x.fillStyle = gr; x.fillRect(0, 0, 44, 44);
  x.lineCap = 'round'; x.lineJoin = 'round';
  const steel = (x0, y0, x1, y1, w) => { x.strokeStyle = '#1a1a1a'; x.lineWidth = w + 2; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke(); const g2 = x.createLinearGradient(x0, y0, x1 + 4, y1 - 4); g2.addColorStop(0, '#e8eef4'); g2.addColorStop(1, '#8a96a4'); x.strokeStyle = g2; x.lineWidth = w; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke(); };
  const wood = (x0, y0, x1, y1, w) => { x.strokeStyle = '#1a0d05'; x.lineWidth = w + 2; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke(); x.strokeStyle = '#8a5a2a'; x.lineWidth = w; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke(); };
  const gold = (x0, y0, x1, y1, w) => { x.strokeStyle = '#d0a040'; x.lineWidth = w; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke(); };
  const t = it.type;
  if (it.kind === 'weapon') {
    if (t === 'shortsword' || t === 'longsword' || t === 'greatsword') {
      const L = t === 'shortsword' ? 20 : t === 'longsword' ? 27 : 32, W = t === 'greatsword' ? 6 : 4;
      steel(13, 31, 13 + L * 0.72, 31 - L * 0.72, W); gold(8, 27, 18, 37, 3); wood(13, 31, 7, 37, 3); x.fillStyle = '#d0a040'; x.beginPath(); x.arc(6, 38, 2.2, 0, 7); x.fill();
    } else if (t === 'axe') {
      wood(10, 36, 32, 10, 3.5); x.fillStyle = '#c8d0d8'; x.strokeStyle = '#111'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(26, 8); x.quadraticCurveTo(40, 10, 38, 24); x.lineTo(28, 16); x.closePath(); x.fill(); x.stroke();
    } else if (t === 'spear') {
      wood(7, 39, 33, 13, 3); x.fillStyle = '#d8e0e8'; x.strokeStyle = '#111'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(39, 5); x.lineTo(30, 11); x.lineTo(34, 15); x.closePath(); x.fill(); x.stroke();
    } else if (t === 'bow') {
      x.strokeStyle = '#2a1408'; x.lineWidth = 5; x.beginPath(); x.arc(10, 34, 26, -Math.PI / 2 + 0.05, -0.05); x.stroke(); x.strokeStyle = '#a06a30'; x.lineWidth = 3; x.stroke();
      x.strokeStyle = '#eee'; x.lineWidth = 1; x.beginPath(); x.moveTo(10, 8); x.lineTo(36, 34); x.stroke();
    } else if (t === 'crossbow') {
      wood(10, 34, 32, 12, 5); x.strokeStyle = '#555c66'; x.lineWidth = 3; x.beginPath(); x.moveTo(17, 9); x.quadraticCurveTo(30, 17, 37, 29); x.stroke(); x.strokeStyle = '#ddd'; x.lineWidth = 1; x.beginPath(); x.moveTo(17, 9); x.lineTo(37, 29); x.stroke();
    }
  } else if (it.kind === 'armor') {
    const slot = DATA && DATA.armors[t] ? DATA.armors[t].slot : 'armor', iron = /iron|plate|tower/.test(t);
    const fill = iron ? '#9aa4b0' : t === 'red_cloak' ? '#8a1a14' : '#7a5230', edge = '#111';
    x.fillStyle = fill; x.strokeStyle = edge; x.lineWidth = 1.5; x.beginPath();
    if (slot === 'helmet') { x.arc(22, 25, 13, Math.PI, 0); x.lineTo(35, 32); x.lineTo(9, 32); x.closePath(); x.fill(); x.stroke(); x.fillStyle = '#111'; x.fillRect(13, 24, 18, 3); }
    else if (slot === 'armor') { x.moveTo(12, 9); x.lineTo(32, 9); x.lineTo(38, 15); x.lineTo(33, 19); x.lineTo(33, 37); x.lineTo(11, 37); x.lineTo(11, 19); x.lineTo(6, 15); x.closePath(); x.fill(); x.stroke(); x.strokeStyle = '#0006'; x.beginPath(); x.moveTo(22, 12); x.lineTo(22, 36); x.stroke(); }
    else if (slot === 'shield') { if (t === 'tower_shield') { x.moveTo(10, 7); x.lineTo(34, 7); x.lineTo(34, 28); x.lineTo(22, 39); x.lineTo(10, 28); x.closePath(); } else x.arc(22, 22, 15, 0, 7); x.fill(); x.stroke(); x.fillStyle = '#d0a040'; x.beginPath(); x.arc(22, 21, 4, 0, 7); x.fill(); }
    else if (slot === 'cloak') { x.moveTo(15, 7); x.lineTo(29, 7); x.lineTo(37, 38); x.quadraticCurveTo(22, 34, 7, 38); x.closePath(); x.fill(); x.stroke(); x.fillStyle = '#d0a040'; x.beginPath(); x.arc(22, 9, 2.5, 0, 7); x.fill(); }
    else { x.moveTo(15, 7); x.lineTo(25, 7); x.lineTo(25, 28); x.lineTo(36, 32); x.lineTo(36, 37); x.lineTo(13, 37); x.closePath(); x.fill(); x.stroke(); }
  } else if (it.kind === 'potion') {
    x.fillStyle = '#c8d8e0aa'; x.strokeStyle = '#111'; x.lineWidth = 1.5; x.beginPath(); x.rect(18, 6, 8, 8); x.fill(); x.stroke();
    x.fillStyle = '#7a3a1a'; x.fillRect(17, 4, 10, 4);
    const pc = (DATA && DATA.potions && DATA.potions[t] && DATA.potions[t].color) || ['#ff8070', '#a01010'];
    const pg = x.createRadialGradient(19, 25, 2, 22, 28, 14); pg.addColorStop(0, pc[0]); pg.addColorStop(1, pc[1]); x.fillStyle = pg; x.beginPath(); x.arc(22, 27, 12, 0, 7); x.fill(); x.stroke();
    x.fillStyle = '#ffffff88'; x.beginPath(); x.arc(17, 23, 3, 0, 7); x.fill();
  } else if (it.kind === 'scroll' || it.kind === 'buff') {
    x.fillStyle = '#e8d8a8'; x.strokeStyle = '#3a2a10'; x.lineWidth = 1.5; x.beginPath(); x.rect(9, 11, 26, 22); x.fill(); x.stroke();
    x.fillStyle = '#c8b480'; x.beginPath(); x.ellipse(9, 22, 3, 11, 0, 0, 7); x.fill(); x.stroke(); x.beginPath(); x.ellipse(35, 22, 3, 11, 0, 0, 7); x.fill(); x.stroke();
    x.strokeStyle = '#6a5a3a'; x.lineWidth = 1; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(14, 15 + i * 4); x.lineTo(30, 15 + i * 4); x.stroke(); }
    const sealC = it.kind === 'scroll' ? (t === 'weapon' ? '#3a7ad0' : '#3aa060') : (DATA && DATA.buffs[t] ? DATA.buffs[t].color : '#a33');
    x.fillStyle = sealC; x.strokeStyle = '#111'; x.beginPath(); x.arc(30, 31, 6, 0, 7); x.fill(); x.stroke();
    if (it.kind === 'buff') { x.fillStyle = '#fff'; x.font = 'bold 9px sans-serif'; x.textAlign = 'center'; x.fillText(it.tier, 30, 34); }
  } else if (it.kind === 'arrows') {
    for (let i = 0; i < 4; i++) { wood(10 + i * 3, 38, 26 + i * 3, 8, 1.5); x.fillStyle = '#ccc'; x.beginPath(); x.moveTo(26 + i * 3, 4); x.lineTo(23 + i * 3, 10); x.lineTo(29 + i * 3, 10); x.fill(); x.fillStyle = '#c03020'; x.fillRect(8 + i * 3, 34, 4, 5); }
  }
  x.strokeStyle = '#0008'; x.lineWidth = 1; x.strokeRect(0.5, 0.5, 43, 43);
  const url = c.toDataURL(); if (DATA) iconCache[key] = url; return url;   // 자료(data.json)가 오기 전엔 색이 다를 수 있어 저장 안 함
}
function slotHtml(it, extra = '', attrs = '') {
  if (!it) return `<div class="slotbox lit ${extra}" ${attrs}></div>`;
  return `<div class="slotbox lit ${extra}${it.rarity ? ' r' + it.rarity : ''}${it.set ? ' rs' : ''}" ${attrs} data-id="${it.id}"><img src="${icon(it)}">${it.plus ? `<span class="p">+${it.plus}</span>` : ''}${it.count > 1 ? `<span class="n">${it.count}</span>` : ''}</div>`;
}

// ---------- 설명창 ----------
function successChance(it) {
  const safe = DATA ? DATA.safe[it.kind === 'weapon' ? 'weapon' : 'armor'] : 6;
  return it.plus < safe ? 0.9 : Math.max(0.1, 0.5 - 0.08 * (it.plus - safe));
}
function itemTip(it, worn) {
  const RC = DATA && DATA.rarity && it.rarity ? DATA.rarity[it.rarity] : null;
  let h = `<div class="tt ${it.plus ? 'plus' : ''}" style="${RC ? `color:${it.set ? '#5ae0a0' : RC.color}` : ''}">${esc(it.name)}</div>`;
  if (!DATA) return h;
  if (it.kind === 'chest') h += `<div class="k">바다 모험 ${it.band || ''}단계 보상</div><div>두 번 클릭하면 열려요: 영웅 이상 장비 3개와 금화</div><div class="k">가방 빈칸 3칸 필요</div>`;
  if (RC || it.set) h += `<div style="color:${it.set ? '#5ae0a0' : RC.color};font-size:12px">${it.set ? `세트 장비 · ${esc(DATA.sets[it.set].name)}` : RC.name}</div>`;
  { const def = it.kind === 'weapon' ? DATA.weapons[it.type] : it.kind === 'armor' ? DATA.armors[it.type] : null;
    if (def && def.lv > 1) h += `<div class="${state && state.self && state.self.level < def.lv ? 'warn' : 'k'}">${def.lv}레벨부터 · ${DATA.tiers && DATA.tiers[def.tier] ? ['', '초원', '숲', '사막', '설원', '늪', '해안', '묘지', '화산'][def.tier] + ' 장비' : ''}</div>`; }
  if (it.kind === 'weapon') {
    const w = DATA.weapons[it.type], safe = DATA.safe.weapon;
    h += `<div><span class="k">공격력</span> ${w.dmg[0] + it.plus} ~ ${w.dmg[1] + it.plus}</div><div><span class="k">공격 속도</span> ${(1000 / w.cooldownMs).toFixed(1)}회/초</div><div><span class="k">사거리</span> ${w.range}칸</div>`;
    if (w.twoHanded) h += `<div class="k">양손 무기 (방패 못 듦)</div>`;
    if (w.ammo) h += `<div class="k">화살이 필요해요</div>`;
    if (w.armorPierce) h += `<div class="good">방어 ${Math.round(w.armorPierce * 100)}% 무시</div>`;
    h += `<div><span class="k">안전 강화</span> +${safe}까지 · 다음 강화 성공 ${Math.round(successChance(it) * 100)}%</div>`;
    if (it.plus >= safe) h += `<div class="warn">강화 실패 시 사라집니다</div>`;
  } else if (it.kind === 'armor') {
    const a = DATA.armors[it.type], safe = DATA.safe.armor;
    if (a.tf) {   // 휘장: 변신 + 직업 특기 능력 (강화 +1마다 10%씩)
      const CAT = { atk: ['공격력', v => '+' + Math.round(v)], def: ['방어', v => '+' + Math.round(v)], move: ['이동 속도', v => '+' + Math.round(v * 100) + '%'], aspd: ['공격 속도', v => '+' + Math.round(v * 100) + '%'],
        hp: ['최대 체력', v => '+' + Math.round(v * 100) + '%'], regen: ['체력 회복', v => '+' + (Math.round(v * 10) / 10) + '/초'], crit: ['치명타', v => '+' + Math.round(v * 100) + '%'], buff: ['가호 지속 시간', v => '+' + Math.round(v * 100) + '%'] };
      const k = 1 + 0.1 * (it.plus || 0), mine = !a.tf.cls || !state || !state.self || !state.self.stats || state.self.stats.cls === a.tf.cls;
      h += `<div class="tf">입으면 변신: <b>${esc(a.tf.desc)}</b></div>`;
      h += `<div class="${mine ? 'k' : 'warn'}">${a.tf.cls ? (DATA.classes && DATA.classes[a.tf.cls] ? DATA.classes[a.tf.cls].name : a.tf.cls) + '만 착용' : '아무 직업이나 착용'} · 레벨 제한 없음</div>`;
      for (const [c, v] of Object.entries(a.tf.b || {})) if (CAT[c]) h += `<div><span class="k">휘장 능력</span> <b class="good">${CAT[c][0]} ${CAT[c][1](v * k)}</b></div>`;
      h += `<div><span class="k">무기</span> ${a.tf.mode === 'none' ? '공격 불가' : a.tf.mode === 'ranged' ? '활·석궁만' : '근거리 무기만'}</div>`;
    }
    h += `<div><span class="k">부위</span> ${SLOT[a.slot]}</div><div><span class="k">방어</span> ${a.ac + (a.tf ? 0 : it.plus)}</div><div><span class="k">안전 강화</span> +${safe}까지 · 다음 강화 성공 ${Math.round(successChance(it) * 100)}%</div>`;
    if (it.plus >= safe) h += `<div class="warn">강화 실패 시 사라집니다</div>`;
  } else if (it.kind === 'buff') {
    const b = DATA.buffs[it.type], v = b.tiers[it.tier - 1];
    h += `<div>읽으면 <b>${b.name}</b>: ${b.desc} ${v < 1 ? '+' + Math.round(v * 100) + '%' : '+' + v}</div><div class="k">${Math.round(DATA.buffMs / 60000)}분 동안 · 같은 것 3장을 사제에게 가져가면 한 단계 위로</div>`;
  } else if (it.kind === 'scroll' && it.type === 'return') h += `<div>읽으면 가장 가까운 성의 사제 곁으로 돌아갑니다</div><div class="k">더블클릭하거나 단축칸에 넣어 써요</div>`;
  else if (it.kind === 'scroll') h += `<div>${it.type === 'weapon' ? '무기' : '방어구'}를 한 단계 강화합니다</div><div class="k">대장장이 곁에서만 쓸 수 있어요</div>`;
  else if (it.kind === 'potion') h += `<div>${DATA.potions && DATA.potions[it.type] ? DATA.potions[it.type].desc : '체력을 회복합니다'}</div>`;
  else if (it.kind === 'arrows') h += `<div>활·석궁을 쏠 때 하나씩 씁니다</div>`;
  else if (it.kind === 'book') { const k = bookSkill(it.type); if (k) { const CN = { knight: '기사', warrior: '전사', archer: '궁수', paladin: '성기사', rogue: '도적', lancer: '창기병', berserker: '광전사' }; h += `<div style="color:${GRADEC[k.grade]}">${BGRADE[k.grade]} 고서 · ${CN[k.cls]} 전용</div><div>${esc(k.desc)}</div><div class="k">다시 쓰기 ${k.cd}초 · 읽으면 기술을 깨우쳐요</div>${learnedSet().has(k.id) ? '<div class="warn">이미 배운 기술이에요</div>' : k.cls !== myCls() ? '<div class="warn">내 직업 고서가 아니에요 (거래시장에 팔 수 있어요)</div>' : ''}`; } }
  if (it.opts && it.opts.length && DATA.opts) h += `<div style="margin-top:4px">${it.opts.map(o => `<div class="good">${DATA.opts[o.k] ? DATA.opts[o.k].name : o.k} +${o.v}${DATA.opts[o.k] && DATA.opts[o.k].pct ? '%' : ''}</div>`).join('')}</div>`;
  if (it.set && DATA.sets[it.set]) {   // 세트: 몇 개 입었는지와 효과
    const S = DATA.sets[it.set], worn2 = state && state.self ? Object.values(state.self.equip).filter(e => e && e.set === it.set).length : 0;
    const fmt = b => Object.entries(b).filter(([k]) => k !== 'n').map(([k, v]) => `${DATA.opts[k] ? DATA.opts[k].name : k} +${v}${DATA.opts[k] && DATA.opts[k].pct ? '%' : ''}`).join(', ');
    h += `<div style="margin-top:5px;color:#5ae0a0">${esc(S.name)} (${worn2}/4)</div>` + (DATA.setPieces[it.set] || []).map(n => `<div style="font-size:12px;color:${state && state.self && Object.values(state.self.equip).some(e => e && e.named === n) ? '#9be3a0' : '#6a6050'}">· ${esc(n)}</div>`).join('')
      + S.bonus.map(b => `<div style="font-size:12px;color:${worn2 >= b.n ? '#5ae0a0' : '#6a6050'}">${b.n}세트: ${fmt(b)}</div>`).join('');
  }
  const use = worn ? '착용 중 · 두 번 클릭: 벗기' : { weapon: '두 번 클릭: 들기', armor: '두 번 클릭: 입기', potion: '두 번 클릭: 마시기 (Q)', buff: '두 번 클릭: 읽기', book: '두 번 클릭: 읽기', scroll: '클릭 후 장비 클릭: 강화' }[it.kind];
  if (use) h += `<div class="use">${use}</div>`;
  return h;
}
let tipFor = null;
document.addEventListener('mousemove', e => {
  const tip = $('tip');
  const place = () => { tip.hidden = false; const r = tip.getBoundingClientRect(), Z = zOf(tip); tip.style.left = Math.max(0, Math.min(innerWidth - r.width - 8, e.clientX + 16)) / Z + 'px'; tip.style.top = Math.max(0, Math.min(innerHeight - r.height - 8, e.clientY + 12)) / Z + 'px'; };
  // 직업 기술 설명
  const skb = e.target.closest && e.target.closest('#skillbar .sk');
  if (skb && state) {
    const d = skillDef(+skb.dataset.sk);
    if (d) { tip.innerHTML = `<div class="tt">${d.name} <span style="font-size:13px;color:#a89070">${SKEYS[+skb.dataset.sk]}</span></div><div>${d.desc}</div><div class="k">${BGRADE[d.grade]} · 다시 쓰기까지 ${d.cd}초 · 오른쪽 클릭: 칸에서 빼기</div>`; tipFor = 'sk'; return place(); }
  }
  // 왼쪽 위 가호: 이름·단계·효과·남은 시간
  const bf = e.target.closest && e.target.closest('#buffs .bf');
  if (bf && state && bf.dataset.k.startsWith('sk_')) {
    const id = bf.dataset.k.slice(3), b = (state.self.skb || []).find(x => x.id === id), d = bookSkill(id);
    if (b && d) { tip.innerHTML = `<div class="tt">${d.name} <span style="font-size:13px;color:#a89070">기술</span></div><div class="good">${d.desc}</div><div class="k">남은 시간 ${Math.floor(b.left / 60)}분 ${b.left % 60}초</div>`; tipFor = 'bf'; return place(); }
  }
  if (bf && state) {
    const b = state.self.buffs.find(x => x.k === bf.dataset.k), D = DATA && DATA.buffs[bf.dataset.k];
    if (b && D) {
      const v = D.tiers[b.tier - 1], val = v < 1 ? `+${Math.round(v * 100)}%` : (bf.dataset.k === "spring" ? `+${v} (1초마다)` : `+${v}`);
      tip.innerHTML = `<div class="tt">${D.name} <span style="font-size:13px;color:#a89070">${b.tier}단계</span></div><div class="good">${D.desc} ${val}</div><div class="k">남은 시간 ${Math.floor(b.left / 60)}분 ${b.left % 60}초</div>`;
      tipFor = 'bf'; return place();
    }
  }
  // 거래시장: 물건 줄·내가 올린 물건·올릴 물건 칸에 마우스를 올리면 성능(공격력·방어·추가 능력·세트 등)
  const mrow = e.target.closest && (e.target.closest('[data-mtip]') || e.target.closest('#mBag [data-mp]'));
  if (mrow && !$('lobby').hidden) {
    const it = mrow.dataset.mtip ? MTIP.get(mrow.dataset.mtip) : ((MKT && MKT.bag) || []).find(i => i.id === mrow.dataset.mp);
    if (it) { const key = 'm' + (mrow.dataset.mtip || mrow.dataset.mp); if (tipFor !== key) { tip.innerHTML = itemTip({ ...it, name: itemNameC(it), plus: it.plus || 0, tier: it.tier || 1 }, false).replace(/<div class="use">[^]*?<\/div>/, ''); tipFor = key; } return place(); }
  }
  // 상점 물건 줄: 물건 설명 + 값
  const row = e.target.closest && e.target.closest('[data-shop]');
  if (row && state && SHOPLIST && $('ctx').hidden) {
    const g = SHOPLIST[+row.dataset.shop], key = 'shop' + row.dataset.shop;
    if (tipFor !== key) { tip.innerHTML = itemTip({ ...g, id: key, name: shopName(g), plus: 0, tier: g.tier || 1 }, false).replace(/두 번 클릭: [^<·]*/g, '') + `<div class="k">값 금화 ${g.price.toLocaleString()} · 개수를 적고 '사기'</div>`; tipFor = key; }
    return place();
  }
  const el = e.target.closest && e.target.closest('.slotbox[data-id]');
  if (!el || !state || !$('ctx').hidden) { tip.hidden = true; tipFor = null; return; }
  const id = el.dataset.id, s = state.self;
  const it = s.bag.find(i => i.id === id) || Object.values(s.equip).find(i => i && i.id === id) || s.stash.find(i => i.id === id) || stallItems().find(i => i.id === id);
  if (!it) { tip.hidden = true; return; }
  const nm = it.name || s.equipNames[Object.keys(s.equip).find(k => s.equip[k] && s.equip[k].id === id)];
  const worn = Object.values(s.equip).some(i => i && i.id === id);
  const selling = !!el.dataset.sell;
  if (tipFor !== id + nm + it.plus + worn + selling) { tip.innerHTML = itemTip({ ...it, name: nm }, worn) + (selling ? `<div class="k" style="color:#f0c040">두 번 클릭하면 금화 ${sellPrice(it).toLocaleString()}개에 팔아요</div>` : ''); tipFor = id + nm + it.plus + worn + selling; }
  place();
});

// ---------- 오른쪽 클릭 메뉴 ----------
function hideCtx() { $('ctx').hidden = true; }
document.addEventListener('mousedown', e => { if (!e.target.closest('#ctx')) hideCtx(); });
function showCtx(x, y, items) {
  $('tip').hidden = true;
  const c = $('ctx'); c.innerHTML = items.map((m, i) => `<div data-i="${i}">${m[0]}</div>`).join(''); c.hidden = false;
  const Z = zOf(c), r = c.getBoundingClientRect(); c.style.left = Math.max(0, Math.min(innerWidth - r.width - 4, x)) / Z + 'px'; c.style.top = Math.max(0, Math.min(innerHeight - r.height - 4, y)) / Z + 'px';
  c.querySelectorAll('div').forEach(d => d.onclick = () => { hideCtx(); items[+d.dataset.i][1](); });
}

// ---------- 단축칸 ----------
let QUICK = null;
const quickKey = it => (it.kind === 'weapon' || it.kind === 'armor') ? 'id:' + it.id : `${it.kind}:${it.type}:${it.tier || 0}`;
function loadQuick() { try { QUICK = JSON.parse(localStorage.getItem('bk_quick_' + myId) || 'null'); } catch (e) {} if (!QUICK || QUICK.length !== 8 || !localStorage.getItem('bk_quick_v2_' + myId)) { const old = QUICK || []; QUICK = [old[1] || null, old[2] || null, old[3] || null, old[4] || null, old[0] || 'potion:red:0', old[5] || null, old[6] || null, old[7] || null]; try { localStorage.setItem('bk_quick_v2_' + myId, '1'); } catch (e) {} saveQuick(); } }
function saveQuick() { try { localStorage.setItem('bk_quick_' + myId, JSON.stringify(QUICK)); } catch (e) {} pushPrefs(); }
function quickItem(q) {
  if (!q || !state) return null; const s = state.self;
  if (q.startsWith('id:')) { const id = q.slice(3); return s.bag.find(i => i.id === id) || Object.values(s.equip).find(i => i && i.id === id) || null; }
  const [k, t, tier] = q.split(':'); const list = s.bag.filter(i => i.kind === k && i.type === t && (i.tier || 0) == tier);
  if (!list.length) return { kind: k, type: t, tier: +tier, id: '', count: 0, ghost: true };
  return { ...list[0], count: list.reduce((a, i) => a + (i.count || 1), 0) };
}
function useQuick(i) {
  const it = quickItem(QUICK[i]); if (!it || it.ghost) return;
  const inBag = state.self.bag.find(b => b.id === it.id);
  if (it.kind === 'weapon' || it.kind === 'armor') { if (inBag) cmd({ t: 'equip', itemId: it.id }); }
  else if (it.kind === 'potion' || it.kind === 'buff' || it.kind === 'book' || it.kind === 'chest' || (it.kind === 'scroll' && it.type === 'return')) cmd({ t: 'use', itemId: it.id });
  else if (it.kind === 'scroll') { enchantScroll = it.id; toggleWin('inv', true); }
}
function addQuick(it) { const k = quickKey(it); if (QUICK.includes(k)) return; const i = QUICK.indexOf(null); if (i < 0) { log('단축칸이 가득 찼어요', 'bad'); return; } QUICK[i] = k; saveQuick(); ui(true); }
let quickDragFrom = -1;
function renderQuick() {
  const s = state.self;
  const html = QUICK.map((q, i) => {
    const it = quickItem(q);
    const eqd = it && !it.ghost && Object.values(s.equip).some(e => e && e.id === it.id);
    if (!it) return `<div class="slotbox lit" data-q="${i}"><span class="lbl">${QKEYS[i]}</span></div>`;
    return `<div class="slotbox lit ${eqd ? 'sel' : ''}" data-q="${i}" ${it.ghost ? '' : `data-id="${it.id}"`} style="${it.ghost ? 'opacity:.35' : ''}"><img src="${icon(it)}"><span class="k">${QKEYS[i]}</span>${it.plus ? `<span class="p" style="top:12px">+${it.plus}</span>` : ''}${it.count > 1 || it.ghost ? `<span class="n">${it.count}</span>` : ''}</div>`;
  }).join('');
  const el = $('quick'); if (el.dataset.h === html) return; el.dataset.h = html; el.innerHTML = html;
  el.querySelectorAll('.slotbox').forEach(d => {
    const i = +d.dataset.q;
    d.onclick = () => useQuick(i);
    d.oncontextmenu = ev => { ev.preventDefault(); if (QUICK[i]) showCtx(ev.clientX, ev.clientY, [['단축칸에서 빼기', () => { QUICK[i] = null; saveQuick(); ui(true); }]]); };
    d.ondragover = ev => ev.preventDefault();
    d.ondrop = ev => { ev.preventDefault(); const k = ev.dataTransfer.getData('text/bk'); if (!k) return; const j = QUICK.indexOf(k); if (j >= 0) QUICK[j] = QUICK[i]; QUICK[i] = k; saveQuick(); ui(true); };
    if (QUICK[i]) { d.draggable = true; d.ondragstart = ev => { ev.dataTransfer.setData('text/bk', QUICK[i]); quickDragFrom = i; }; d.ondragend = ev => { if (ev.dataTransfer.dropEffect === 'none' && quickDragFrom === i && !document.elementFromPoint(ev.clientX, ev.clientY)?.closest('#quick')) { QUICK[i] = null; saveQuick(); ui(true); } quickDragFrom = -1; }; }
  });
}

// ---------- 매 상태마다 화면 틀 갱신 ----------
// 미니맵 아래 배 모험 진행도: 모험 시작 → 모험지역 도착 → 복귀
const mmss = ms => { const t = Math.ceil(ms / 1000); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
function voyUi(s) {
  const v = state.voy || {}, el = $('voyProg'); if (!el) return;
  let h = '';
  if (v.run) {
    const r = v.run, hp = Math.max(0, r.hp / r.max);
    const steps = r.names.map((n, i) => `<span class="vs ${i < r.phase || r.result === 'ok' ? 'done' : i === r.phase && !r.result ? 'now' : ''}">${i < r.phase || r.result === 'ok' ? '✓ ' : ''}${n}</span>`).join('');
    h = `<div class="vt">바다 모험 <b>${r.band}단계</b></div><div class="vsteps">${steps}</div>
      <div class="vbar"><div style="width:${(r.pct * 100).toFixed(1)}%"></div><span class="vship" style="left:${(r.pct * 100).toFixed(1)}%"></span></div>
      <div class="vrow">${r.result === 'ok' ? '<b class="good">모험 성공! 곧 항구로</b>' : r.result === 'fail' ? '<b class="bad">모험 실패… 곧 항구로</b>' : `${r.names[r.phase]} · 남은 시간 <b>${mmss(r.left)}</b>`}</div>
      <div class="vrow">배 내구도 <span class="vhp"><span style="width:${(hp * 100).toFixed(0)}%;background:${hp > 0.5 ? '#5fae5a' : hp > 0.25 ? '#d8a030' : '#d03a2a'}"></span></span></div>
      ${r.boss ? `<div class="vrow">크라켄 <span class="vhp"><span style="width:${(100 * r.boss.hp / r.boss.max).toFixed(0)}%;background:#a0309a"></span></span></div>` : ''}
      <div class="vrow dim">탑승 ${r.crew}명 · 배 위 몬스터 ${r.foes}</div>`;
  } else if (v.st === 'boarding' && v.mine) {
    h = `<div class="vt">바다 모험 출항 준비</div><div class="vrow">출항까지 <b>${mmss(v.left)}</b> · 탑승 <b>${v.n}/${v.cap}</b></div><div class="vrow dim">파티원은 부두 선장에게 탑승 요청</div>`;
  }
  if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; }
  el.hidden = !h;
}
function ui(force) {
  const s = state.self;
  if (!QUICK) loadQuick();
  partyUi();
  $('sLv').textContent = s.level; $('sName').textContent = s.name;
  $('orbFill').firstChild.style.height = (100 * Math.max(0, s.hp) / s.maxHp) + '%';
  if (!FX.orb && window.UIFX) { FX.orb = UIFX.attach('orbGl', 'orb'); FX.exp = UIFX.attach('expGl', 'gold'); FX.tgt = UIFX.attach('tGl', 'blood'); document.body.classList.toggle('gl', !!FX.orb); }
  if (FX.orb) { FX.orb.level = Math.max(0, s.hp) / s.maxHp; FX.orb.low = s.hp / s.maxHp < 0.3 ? 1 : 0; }
  if (FX.exp) FX.exp.level = s.exp / s.expNext; $('tHp').textContent = `${Math.max(0, s.hp)} / ${s.maxHp}`;
  $('orb').classList.toggle('low', s.hp / s.maxHp < 0.3);
  $('gExp').style.width = (s.level >= 99 ? 100 : 100 * s.exp / s.expNext) + '%'; $('tExp').textContent = s.level >= 99 ? '만렙 (99)' : `경험치 ${(100 * s.exp / s.expNext).toFixed(2)}%`;
  const sub = s.bounty ? `현상금 ${s.bounty}` : s.pk ? `PK ${s.pk}` : (s.castle || s.terrain || ''); if ($('sSub').textContent !== sub) $('sSub').textContent = sub;
  const meV = myEnt(), aboard = !!meV && inVoyC(meV.x, meV.y);
  $('where').textContent = aboard ? '먼 바다 · 모험 배 위' : s.castle || (s.site ? `${s.terrain} · ${s.site}` : s.terrain);
  voyUi(s); stallUi(s);
  if (prefNeed) { prefNeed = false; pushPrefs(); }
  // 레벨업·죽음 알림
  if (lastLevel && s.level > lastLevel) toast(`레벨 ${s.level}!`, '');
  if (lastLevel && s.level < lastLevel) toast(`레벨이 ${s.level}(으)로 내려갔습니다`, 'bad');
  lastLevel = s.level;
  if (s.dead && !wasDead) SFX.play('death', { jitter: 0, vol: 0.9 });
  wasDead = !!s.dead;
  // 배경음: 성 안은 성 음악+대장간, 밖은 지역에 따라
  // 성 안은 마을 곡, 가까이 중간보스·레이드 보스가 있거나 공성 중이면 전투 곡, 그 밖은 지역마다 테마곡
  const meE = myEnt(), bossNear = meE && state.monsters.some(m => m.boss && !m.dead && Math.hypot(m.x - meE.x, m.y - meE.y) < 14);
  const rk = map && map.regionNames ? Object.keys(map.regionNames).find(k => map.regionNames[k] === s.terrain) : null;
  SFX.setLoop('music', (bossNear || s.siegeHere) ? 'bgm_boss' : aboard ? 'bgm_coast' : s.safe ? 'bgm_village' : 'bgm_' + (rk || 'plain'));
  SFX.setLoop('amb', s.safe && !aboard ? 'amb_forge' : 'amb_wind');
  $('death').hidden = !s.dead;
  if (s.dead) {
    const wait = Math.ceil((s.respawnIn || 0) / 1000), b = $('btnRespawn');
    $('deathTxt').textContent = s.respawnTo ? `가장 가까운 마을: ${s.respawnTo}` : '';
    b.disabled = wait > 0; b.textContent = wait > 0 ? `가까운 마을에서 부활하기 (${wait})` : '가까운 마을에서 부활하기';
  }
  // 가호
  // 걸린 가호: 왼쪽 위부터 걸린 순서대로 한 줄. 새로 걸린 것만 튀어나오고, 남은 시간만 바꿔 씀
  const SKB = (s.skb || []).map(b => ({ k: 'sk_' + b.id, sk: b.id, tier: 0, left: b.left }));
  const ALLB = [...s.buffs, ...SKB];
  const BW = $('buffs'), have = new Set(ALLB.map(b => b.k));
  for (const el of [...BW.children]) if (!have.has(el.dataset.k)) el.remove();
  for (const b of ALLB) {
    let el = BW.querySelector(`[data-k="${b.k}"]`);
    const nm = DATA && DATA.buffs[b.k] ? DATA.buffs[b.k].name : b.k;
    if (!el || el.dataset.t != b.tier) {
      if (el) el.remove();
      el = document.createElement('div'); el.className = 'bf'; el.dataset.k = b.k; el.dataset.t = b.tier;
      el.innerHTML = b.sk ? `<i style="background-image:url(assets/icons/skill_${b.sk}.png)"></i><span></span>` : `<i style="background-image:url(${buffIcon(b.k)})"><b>${b.tier}</b></i><span></span>`;
      BW.appendChild(el);
    }
    const tx = `${Math.floor(b.left / 60)}:${String(b.left % 60).padStart(2, '0')}`; const sp = el.lastChild; if (sp.textContent !== tx) sp.textContent = tx;
    el.classList.toggle('ending', b.left <= 10);
  }
  for (const b of document.querySelectorAll('#bar .menu button')) b.classList.toggle('on', b.dataset.w === 'map' ? showMap : !$(b.dataset.w).hidden);
  renderQuick(); renderSkills();
  // 고룡 체력 막대: 둥지 가까이에서 깨어 있을 때만
  const rd = state.raid, meR = myEnt(), nearR = rd && meR && Math.hypot(rd.x - meR.x, rd.y - meR.y) < 30;
  $('raidbar').hidden = !(nearR && rd.alive);
  if (nearR && rd.alive) { $('rbName').textContent = rd.name; $('rbFill').style.width = (100 * rd.hp / rd.maxHp).toFixed(1) + '%'; $('rbTxt').textContent = `${rd.hp.toLocaleString()} / ${rd.maxHp.toLocaleString()}${rd.mine ? ` · 내가 준 피해 ${rd.mine.toLocaleString()}` : ''}`; }
  if (!$('inv').hidden) inv(force);
  if (!$('charWin').hidden) charWin(force);
  if (!$('roster').hidden) roster();
  renderTarget();
  if (pendingNpc) { const me = state.players.find(p => p.id === state.me); if (me && Math.hypot(me.x - pendingNpc.x, me.y - pendingNpc.y) <= 3.5) { const n = pendingNpc; pendingNpc = null; openNpc(n); } }
  if (npcOpen) renderNpc();
}
function toast(text, cls) {
  const d = document.createElement('div'); d.textContent = text; d.className = cls || ''; $('toast').appendChild(d);
  setTimeout(() => d.remove(), 2700);
}
function renderTarget() {
  const e = targetId && [...state.monsters, ...state.players].find(x => x.id === targetId);
  const el = $('target');
  el.hidden = true; if (e && e.dead) targetId = null; return;   // 화면 위 대상 창은 쓰지 않음
  if (!e || e.dead) { el.hidden = true; if (e && e.dead) targetId = null; return; }
  el.hidden = false;
  const isP = e.id.startsWith('p:');
  el.className = 'frame ' + (isP ? 'player' : e.boss ? 'boss' : e.elite ? 'elite' : '');
  $('tName').textContent = (e.boss ? (e.world ? '[월드보스] ' : '[중간보스] ') : '') + e.name; $('tLv').textContent = 'Lv ' + (isP ? e.level : e.lv);
  $('tHpBar').style.width = (100 * Math.max(0, e.hp) / e.maxHp) + '%';
  if (FX.tgt) { if (FX.tgtId !== e.id) { FX.tgt.shown = Math.max(0, e.hp) / e.maxHp; FX.tgtId = e.id; } FX.tgt.level = Math.max(0, e.hp) / e.maxHp; FX.tgt.cols = UIFX.pal[isP ? 'player' : e.boss ? 'boss' : 'blood']; FX.tgt.low = FX.tgt.level < 0.25 ? 1 : 0; } $('tHpTxt').textContent = isP ? '' : `${Math.max(0, e.hp)} / ${e.maxHp}`;
}

// ---------- 캐릭터 창 ----------
const DOLL = { helmet: [6, 22], armor: [6, 102], boots: [6, 182], weapon: [118, 22], shield: [118, 102], cloak: [118, 182], insignia: [62, 198] };   // insignia: 휘장 칸 (발밑 가운데)
function charWin(force) {
  const s = state.self, st = s.stats || {};
  const slots = Object.entries(DOLL).map(([k, [x, y]]) => slotHtml(s.equip[k] ? { ...s.equip[k], name: s.equipNames[k] } : null, '', `data-eq="${k}" style="left:${x}px;top:${y}px"`)
    .replace('</div>', s.equip[k] ? '</div>' : `<span class="lbl">${SLOT[k]}</span></div>`)).join('');
  const wt = wBase(s.equip.weapon && s.equip.weapon.type), cset = setOf(s.stats && s.stats.cls, s.stats && s.stats.gender);
  const doll = `<img class="fig" src="${cset ? `assets/chars/${cset}/${wt}` : `assets/knight/${wt}`}/idle_0.png">${slots}`;
  const row = (a, b) => `<tr><td>${a}</td><td>${b}</td></tr>`;
  const stats = `<table>
    ${row('레벨', s.level)}${row('경험치', s.level >= 99 ? '만렙' : `${s.exp} / ${s.expNext}`)}${row('체력', `${s.hp} / ${s.maxHp}`)}
    <tr><td class="sec" colspan="2">싸움</td></tr>
    ${row('공격력', st.atk ? `${st.atk[0]} ~ ${st.atk[1]}` : '-')}${row('공격 속도', st.cd ? (1000 / st.cd).toFixed(2) + '회/초' : '-')}${row('사거리', (st.range || 1) + '칸')}
    ${row('방어', s.ac)}${st.pierce ? row('방어 무시', Math.round(st.pierce * 100) + '%') : ''}${row('힘', st.str || 10)}
    <tr><td class="sec" colspan="2">기타</td></tr>
    ${row('이동 속도', (st.speed || 4) + '칸/초')}${row('체력 회복', (st.regen || 0.4) + '/초')}${row('PK', s.pk)}${row('현상금', s.bounty)}
  </table>`;
  const key = doll + stats; if (!force && $('charWin').dataset.k === key) return;
  $('charWin').dataset.k = key; $('doll').innerHTML = doll; $('stats').innerHTML = stats;
  $('doll').querySelectorAll('.slotbox[data-id]').forEach(d => {
    d.ondblclick = () => cmd({ t: 'unequip', slot: d.dataset.eq });
    d.onclick = () => { if (enchantScroll) { cmd({ t: 'enchant', scrollId: enchantScroll, itemId: d.dataset.id }); enchantScroll = null; ui(true); } };
    d.oncontextmenu = ev => { ev.preventDefault(); showCtx(ev.clientX, ev.clientY, [['벗기', () => cmd({ t: 'unequip', slot: d.dataset.eq })], ['단축칸에 등록', () => addQuick(s.equip[d.dataset.eq])]]); };
  });
}

// ---------- 소지품 창 ----------
const BAGN = 64;   // 가방 8 × 8
function inv(force) {
  const s = state.self;
  // 칸 번호(slot) 대로 놓기 — 칸 번호가 없거나 겹치면 앞 빈칸부터
  const grid = new Array(BAGN).fill(null), extra = [];
  for (const it of s.bag) { if (Number.isInteger(it.slot) && it.slot < BAGN && !grid[it.slot]) grid[it.slot] = it; else extra.push(it); }
  for (const it of extra) { const k = grid.indexOf(null); if (k >= 0) grid[k] = it; }
  const cells = grid.map((it, i) => slotHtml(it, it && enchantScroll === it.id ? 'sel' : (enchantScroll && it && (it.kind === 'weapon' || it.kind === 'armor') ? 'cand' : ''), `data-cell="${i}"` + (it ? ' draggable="true"' : '')));
  const html = cells.join('') + (s.bag.length > BAGN ? `<div class="hint" style="grid-column: span 8">+ ${s.bag.length - BAGN}개 더</div>` : '');
  const eqHtml = Object.entries(DOLL).map(([k, [x, y]]) => slotHtml(s.equip[k] ? { ...s.equip[k], name: s.equipNames[k] } : null, '', `data-eqs="${k}" style="left:${x}px;top:${y}px"` + (s.equip[k] ? ' draggable="true"' : ''))
    .replace('</div>', s.equip[k] ? '</div>' : `<span class="lbl">${SLOT[k]}</span></div>`)).join('');
  const wt = wBase(s.equip.weapon && s.equip.weapon.type), cset = setOf(s.stats && s.stats.cls, s.stats && s.stats.gender);
  const eq = `<img class="fig" src="${cset ? `assets/chars/${cset}/${wt}` : `assets/knight/${wt}`}/idle_0.png">${eqHtml}`;
  const hint = enchantScroll ? '강화할 장비를 클릭하세요 (착용 중인 장비도 돼요 · Esc: 취소)' : `${s.bag.length}칸 사용 · 끌어서 칸 옮기기 · 오른쪽 장비 칸에 끌어 놓으면 착용, 가방으로 끌면 벗기 · 두 번 클릭: 착용·사용`;
  const key = html + eq + hint + s.gold; if (!force && $('inv').dataset.k === key) return;
  $('inv').dataset.k = key; $('bag').innerHTML = html; $('invEq').innerHTML = eq; $('invhint').textContent = hint; $('invgold').textContent = `금화 ${(s.gold || 0).toLocaleString()}`;
  const slotOf = it => it.kind === 'weapon' ? 'weapon' : it.kind === 'armor' && DATA && DATA.armors[it.type] ? DATA.armors[it.type].slot : null;
  const clearOver = () => document.querySelectorAll('#inv .over, #inv .ok, #inv .dragging').forEach(x => x.classList.remove('over', 'ok', 'dragging'));
  // 가방 칸
  $('bag').querySelectorAll('.slotbox').forEach(el => {
    const cell = +el.dataset.cell, id = el.dataset.id, it = id && s.bag.find(i => i.id === id);
    if (it) el.ondragstart = ev => {
      ev.dataTransfer.setData('text/bk', quickKey(it)); ev.dataTransfer.setData('text/bkinv', JSON.stringify({ from: 'bag', id }));
      el.classList.add('dragging'); const sl = slotOf(it); if (sl) $('invEq').querySelector(`[data-eqs="${sl}"]`)?.classList.add('ok');
    };
    el.ondragend = clearOver;
    el.ondragover = ev => { if (ev.dataTransfer.types.includes('text/bkinv')) { ev.preventDefault(); el.classList.add('over'); } };
    el.ondragleave = () => el.classList.remove('over');
    el.ondrop = ev => {
      ev.preventDefault(); clearOver(); const d = JSON.parse(ev.dataTransfer.getData('text/bkinv') || 'null'); if (!d) return;
      if (d.from === 'bag' && d.id !== id) cmd({ t: 'bagMove', itemId: d.id, to: cell });
      else if (d.from === 'eq') { if (it) cmd({ t: 'unequip', slot: d.slot }); else cmd({ t: 'unequip', slot: d.slot, to: cell }); }
    };
    if (!it) return;
    el.onclick = () => {
      if (enchantScroll && id !== enchantScroll) { cmd({ t: 'enchant', scrollId: enchantScroll, itemId: id }); enchantScroll = null; ui(true); return; }
      if (it.kind === 'scroll' && it.type !== 'return') { enchantScroll = enchantScroll === id ? null : id; ui(true); }
    };
    el.ondblclick = () => {
      if (enchantScroll) return;
      if (it.kind === 'weapon' || it.kind === 'armor') cmd({ t: 'equip', itemId: id });
      else if (it.kind === 'potion' || it.kind === 'buff' || it.kind === 'book' || it.kind === 'chest' || (it.kind === 'scroll' && it.type === 'return')) cmd({ t: 'use', itemId: id });
    };
    el.oncontextmenu = ev => {
      ev.preventDefault(); const m = [];
      if (it.kind === 'weapon' || it.kind === 'armor') m.push([it.kind === 'weapon' ? '들기' : '입기', () => cmd({ t: 'equip', itemId: id })]);
      if (it.kind === 'potion' || it.kind === 'buff' || it.kind === 'book' || it.kind === 'chest' || (it.kind === 'scroll' && it.type === 'return')) m.push([it.kind === 'potion' ? '마시기' : it.kind === 'chest' ? '열기' : '읽기', () => cmd({ t: 'use', itemId: id })]);
      if (it.kind === 'scroll' && it.type !== 'return') m.push(['강화하기', () => { enchantScroll = id; ui(true); }]);
      if (it.kind !== 'arrows') m.push(['단축칸에 등록', () => addQuick(it)]);
      m.push(['버리기', () => { ask(`${it.name}을(를) 땅에 버릴까요?`, { title: '버리기', ok: '버리기', danger: true }).then(y => y && cmd({ t: 'drop', itemId: id })); }]);
      showCtx(ev.clientX, ev.clientY, m);
    };
  });
  // 착용 장비 칸
  $('invEq').querySelectorAll('.slotbox').forEach(el => {
    const k = el.dataset.eqs, worn = s.equip[k];
    if (worn) {
      el.ondragstart = ev => { ev.dataTransfer.setData('text/bk', quickKey(worn)); ev.dataTransfer.setData('text/bkinv', JSON.stringify({ from: 'eq', slot: k })); };
      el.ondragend = clearOver;
      el.ondblclick = () => cmd({ t: 'unequip', slot: k });
      el.onclick = () => { if (enchantScroll) { cmd({ t: 'enchant', scrollId: enchantScroll, itemId: worn.id }); enchantScroll = null; ui(true); } };
      el.oncontextmenu = ev => { ev.preventDefault(); showCtx(ev.clientX, ev.clientY, [['벗기', () => cmd({ t: 'unequip', slot: k })], ['단축칸에 등록', () => addQuick(worn)]]); };
    }
    el.ondragover = ev => { if (ev.dataTransfer.types.includes('text/bkinv')) { ev.preventDefault(); el.classList.add('over'); } };
    el.ondragleave = () => el.classList.remove('over');
    el.ondrop = ev => {
      ev.preventDefault(); clearOver(); const d = JSON.parse(ev.dataTransfer.getData('text/bkinv') || 'null'); if (!d || d.from !== 'bag') return;
      const it = s.bag.find(i => i.id === d.id); if (!it) return;
      const sl = slotOf(it);
      if (!sl) { log('그 물건은 입거나 들 수 없어요', 'info'); return; }
      if (sl !== k) log(`${SLOT[sl]} 칸에 입혔어요`, 'info');
      cmd({ t: 'equip', itemId: d.id });
    };
  });
}

// ---------- 사람 목록 ----------
function roster() {
  const list = (state.roster || []).slice().sort((a, b) => (b.level || 0) - (a.level || 0));
  const html = `<table>${list.map(r => `<tr class="${r.me ? 'me' : ''}"><td>${esc(r.name)}${r.dead ? ' <span class="hint">(쓰러짐)</span>' : ''}</td><td class="cls">${CLS[r.cls] ? CLS[r.cls][0] : ''}</td><td class="r">Lv ${r.level || '-'}</td><td class="r">${r.bounty ? '현상금 ' + r.bounty : r.pk ? 'PK ' + r.pk : ''}</td><td class="r">${r.me ? '' : `<span class="w" data-n="${esc(r.name)}">귓속말</span>`}</td><td class="r">${r.me ? '' : r.ai ? (r.rec ? '<span class="tag">영입됨</span>' : `<button class="small ask" data-op="recruit" data-n="${esc(r.name)}">영입</button>`) : (r.party ? '<span class="tag">파티원</span>' : `<button class="small ask" data-op="party" data-n="${esc(r.name)}">파티</button>`)}</td></tr>`).join('')}</table><div class="hint" style="margin-top:6px">${list.length}명 접속 중</div>`;
  const el = $('rosterBody'); if (el.dataset.h === html) return; el.dataset.h = html; el.innerHTML = html;
  el.querySelectorAll('.w').forEach(w => w.onclick = () => { const c = $('chat'); c.value = `/귓 ${w.dataset.n} `; c.focus(); });
  // 이 창에서 바로 영입(이 세계 사람) · 파티 신청(모험가)
  el.querySelectorAll('.ask').forEach(b => b.onclick = () => { cmd(b.dataset.op === 'recruit' ? { t: 'recruit', name: b.dataset.n } : { t: 'partyInvite', name: b.dataset.n }); b.disabled = true; b.textContent = '보냄'; });
}

// ---------- 대화창 거르기 ----------
let chatFilter = 'all';
const CAT = { chat: 'chat', whisper: 'whisper', kill: 'fight', bad: 'fight' };
document.querySelectorAll('#chatTabs span').forEach(t => t.onclick = () => {
  chatFilter = t.dataset.f; document.querySelectorAll('#chatTabs span').forEach(x => x.classList.toggle('on', x === t));
  for (const d of $('log').children) d.style.display = chatFilter === 'all' || d.dataset.c === chatFilter ? '' : 'none';
  $('log').scrollTop = $('log').scrollHeight;
});

// ---------- 작은 지도 ----------
let isoMap = null;
function buildIsoMap() {
  const W = map.w + map.h, H = Math.ceil((map.w + map.h) / 2) + 1;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const id = x.createImageData(W, H), d = id.data;
  // 지역 바탕색 + 물·돌·나무·성벽만 따로
  const RC = { plain: [92, 112, 58], forest: [46, 72, 38], desert: [176, 150, 100], snow: [205, 212, 220], swamp: [70, 78, 52], coast: [150, 140, 105], grave: [78, 76, 82], volcano: [70, 36, 26] };
  const keys = map.regionKeys || [];
  for (let ty = 0; ty < map.h; ty++) for (let tx = 0; tx < map.w; tx++) {
    const t = map.tiles[ty * map.w + tx], rk = keys[map.regions[ty * map.w + tx]];
    let cc = RC[rk] || [30, 30, 30];
    if (t === 3) cc = [32, 62, 96]; else if (t === 13) cc = [190, 70, 20]; else if (t === 7 || t === 18) cc = [150, 140, 120]; else if (t === 6) cc = [120, 112, 98];
    else if (t === 20) cc = [96, 86, 74]; else if (t === 21) cc = [140, 100, 60]; else if (t === 19) cc = [130, 104, 70];
    else if (t === 4) cc = cc.map(v => v * 0.6); else if (t === 5 || t === 16 || t === 2) cc = cc.map(v => v * 0.75); else if (t === 1) cc = cc.map(v => v * 1.12);
    const px = tx - ty + map.h - 1, py = (tx + ty) >> 1;
    for (const ox of [0, 1]) { const i = (py * W + px + ox) * 4; d[i] = cc[0]; d[i + 1] = cc[1]; d[i + 2] = cc[2]; d[i + 3] = 255; }
  }
  x.putImageData(id, 0, 0);
  x.strokeStyle = '#ffd070'; x.lineWidth = 1;
  for (const k of map.castles) { const p = (a, b) => [a - b + map.h - 1, (a + b) / 2], r = k.R || 13, X = k.cx + 0.5, Y = k.cy + 0.5; x.beginPath(); [[-r, -r], [r, -r], [r, r], [-r, r]].forEach(([u, v], i) => { const [px, py] = p(X + u, Y + v); i ? x.lineTo(px, py) : x.moveTo(px, py); }); x.closePath(); x.stroke(); }
  isoMap = c;
}
function drawMini() {
  if (!map || !state) return;
  if (!isoMap) buildIsoMap();
  const mc = $('miniCv'), m = mc.getContext('2d'), Z = 2, W = mc.width, H = mc.height;
  const me = state.players.find(p => p.id === state.me); if (!me) return;
  const P = (x, y) => [(x - y + map.h - 1), (x + y) / 2];
  const [cx, cy] = P(me.x, me.y);
  m.imageSmoothingEnabled = false; m.fillStyle = '#000'; m.fillRect(0, 0, W, H);
  m.drawImage(isoMap, cx - W / Z / 2, cy - H / Z / 2, W / Z, H / Z, 0, 0, W, H);
  const dot = (x, y, c, r) => { const [px, py] = P(x, y); const sx = (px - cx) * Z + W / 2, sy = (py - cy) * Z + H / 2; m.fillStyle = c; m.fillRect(sx - r, sy - r, r * 2, r * 2); };
  for (const mo of state.monsters) if (!mo.dead) dot(mo.x, mo.y, mo.boss ? '#c070ff' : '#e04030', mo.boss ? 2.5 : 1.5);
  for (const p of state.roster || []) if (!p.me && p.x != null && !p.dead) dot(p.x, p.y, p.party ? '#70e070' : p.rec ? '#f0b040' : '#60a8ff', 2);   // 파티원 초록 · 영입 주황 · 혈맹 파랑
  for (const b of state.wbs || []) dot(b.x, b.y, '#ff3030', 3.5);   // 월드보스
  if (state.raid && state.raid.alive) dot(state.raid.x, state.raid.y, '#c040ff', 3.5);
  if (targetId) { const t = [...state.monsters, ...state.players].find(e => e.id === targetId); if (t) { const [px, py] = P(t.x, t.y); m.strokeStyle = '#ffd36a'; m.strokeRect((px - cx) * Z + W / 2 - 4, (py - cy) * Z + H / 2 - 4, 8, 8); } }
  m.fillStyle = '#fff'; m.beginPath(); m.arc(W / 2, H / 2, 3, 0, 7); m.fill(); m.strokeStyle = '#000'; m.stroke();
  // 시계
  const frac = (Date.now() % DAY_MS) / DAY_MS, hr = (frac * 24 + 12) % 24, hh = Math.floor(hr), mm = Math.floor((hr - hh) * 60);
  const FT = QS.get('t'); const tag = FT === 'day' ? '☀ 낮' : FT === 'night' ? '☾ 밤' : hh >= 6 && hh < 18 ? '☀ 낮' : '☾ 밤';
  const ct = `${tag} ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`; if ($('clock').textContent !== ct) $('clock').textContent = ct;
  { // 미니맵 오른쪽 위: 낮이면 해, 밤이면 달 아이콘
    const isDay = tag.startsWith('☀'), x = W - 15, y = 15;
    m.save(); m.fillStyle = 'rgba(10,8,6,0.78)'; m.strokeStyle = '#8a6a3a'; m.lineWidth = 1.5; m.beginPath(); m.arc(x, y, 11, 0, 7); m.fill(); m.stroke();
    if (isDay) {
      m.strokeStyle = '#ffcf4a'; m.lineWidth = 1.6; m.lineCap = 'round';
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Date.now() / 4000; m.beginPath(); m.moveTo(x + Math.cos(a) * 6, y + Math.sin(a) * 6); m.lineTo(x + Math.cos(a) * 8.5, y + Math.sin(a) * 8.5); m.stroke(); }
      const gr = m.createRadialGradient(x - 1, y - 1, 0.5, x, y, 4.5); gr.addColorStop(0, '#fff6c0'); gr.addColorStop(1, '#ffb020'); m.fillStyle = gr; m.beginPath(); m.arc(x, y, 4.3, 0, 7); m.fill();
    } else {
      m.fillStyle = '#e8ecff'; m.beginPath(); m.arc(x, y, 6, 0, 7); m.fill();
      m.fillStyle = 'rgba(10,8,6,1)'; m.beginPath(); m.arc(x + 3, y - 2, 5.2, 0, 7); m.fill();   // 초승달
      m.fillStyle = '#ffffff'; m.fillRect(x - 7, y + 4, 1, 1); m.fillRect(x + 5, y + 5, 1, 1); m.fillRect(x + 6, y - 7, 1, 1);
    }
    m.restore();
  }
  { const R = state.roster || [], adv = R.filter(p => !p.ai).length, npc = R.length - adv;   // 미니맵 아래: 이 방에 있는 사람 수
    const wt = `접속 <b>${R.length}</b>명 <i>· 모험가 ${adv} · 주민 ${npc}</i>`; if ($('who').innerHTML !== wt) $('who').innerHTML = wt; }
}
setInterval(drawMini, 200);
// 게임 밖(로그인·캐릭터 선택·로비·거래시장)에서도 배경 음악: 마을 곡 (브라우저는 첫 클릭·키 입력 뒤부터 소리를 냄)
setInterval(() => { if ($('game').hidden && typeof SFX !== 'undefined') { SFX.setLoop('music', 'bgm_village'); SFX.setLoop('amb', null); } }, 500);

// ---------- NPC 창 ----------
let npcOpen = null, rankList = null;
const NPC_SPRITE = { merchant: 'keeper', cloaker: 'keeper' };   // captain: 자기 그림 (없으면 아래에서 창고지기로)
const SHOPQ = {};   // 상점에서 적어 둔 개수
let SHOPLIST = null; fetch('data.json').then(r => r.json()).then(d => { SHOPLIST = d.shop || null; }).catch(() => {});
const shopName = g => g.kind === 'book' ? `능력의 고서(${(bookSkill(g.type) || {}).name || g.type})` : g.kind === 'potion' ? potName(g.type) : g.kind === 'arrows' ? `화살 ${g.count}개` : g.kind === 'scroll' ? (g.type === 'return' ? '귀환 주문서' : g.type === 'weapon' ? '무기 강화 주문서' : '갑옷 강화 주문서') : g.kind === 'buff' ? `${BUFF[g.type] ? BUFF[g.type][0] : g.type}의 스크롤 1단계` : g.type;
function sellPrice(it) { const pl = it.plus || 0, W = DATA && DATA.weapons, A = DATA && DATA.armors;
  if (it.kind === 'weapon') { const d = W && W[it.type]; return Math.round(20 + (d ? (d.dmg[0] + d.dmg[1]) * 3 : 0) + pl * pl * 80); }
  if (it.kind === 'armor') { const a = A && A[it.type]; return Math.round((a && a.tf ? 3000 : 15 + (a ? a.ac * 12 : 0)) + pl * pl * 60); }
  if (it.kind === 'scroll') return (it.type === 'weapon' ? 300 : it.type === 'return' ? 20 : 230) * (it.count || 1); if (it.kind === 'buff') return 50 * Math.pow(3, (it.tier || 1) - 1) * (it.count || 1);
  if (it.kind === 'potion') return ({ red: 5, orange: 12, clear: 27, green: 20, purple: 20, blue: 17 }[it.type] || 5) * (it.count || 1); if (it.kind === 'arrows') return Math.floor((it.count || 1) / 5); if (it.kind === 'chest') return 5000; return 1; }
const ROLE_SAY = {
  cloaker: '휘장을 모두 받아 가겠소?',
  merchant: '물약, 화살, 주문서, 스크롤 다 있소. 쓸모없는 물건은 내가 사 주지.',
  smith: '쇠는 불을 견뎌야 단단해지는 법이지. 주문서를 고르고 강화할 장비를 골라 보게. (+6 넘으면 사라질 수 있네)',
  keeper: '맡긴 물건은 어느 성 창고에서든 찾을 수 있소. 최대 40칸.',
  priest: '같은 스크롤 세 장을 바치면, 한 단계 높은 스크롤로 축복해 드리지요(금화 2,000). 죽으면 이곳에서 깨어납니다.',
  mage: '어디로 보내 드릴까요? 차원의 문은 성과 성 사이에만 열립니다. (금화 1,000)',
  bounty: '사람을 쓰러뜨릴 때마다 현상금이 1씩 붙지. 현상금 붙은 놈을 잡으면 보상을 주겠네.',
  guard: '성 안에서는 칼을 뽑을 수 없소. 밖은… 몸조심하시오.',
  captain: '먼 바다로 모험을 떠나 보겠소? 금화 10,000개면 배를 내어 주지. 배를 빌리면 1분 동안 일행을 태우고 떠나오. 파티원과 영입한 동료까지 스무 명까지 탈 수 있소. 바다 괴물이 배로 기어오를 테니 배를 잘 지키시오!',
};
function openNpc(n) {
  const me = state.players.find(p => p.id === state.me); if (!me) return;
  if (Math.hypot(me.x - n.x, me.y - n.y) > 3.5) { cmd({ t: 'move', x: n.x + (n.dir === 7 || n.dir === 6 ? -1 : 1), y: n.y }); pendingNpc = n; return; }
  npcOpen = n; rankList = null; if (n.role === 'bounty') cmd({ t: 'ranking' });
  toggleWin('npc', true); renderNpc(true);
}
let pendingNpc = null;
$('npcClose').onclick = () => toggleWin('npc', false);
function renderNpc(force) {
  const n = npcOpen; if (!n) return;
  const me = state.players.find(p => p.id === state.me);
  if (!me || Math.hypot(me.x - n.x, me.y - n.y) > 4.5) { toggleWin('npc', false); return; }
  const s = state.self; let body = `<div class="say">${ROLE_SAY[n.role]}</div>`;
  if (n.role === 'smith') body += `<div class="btns"><button data-a="inv">소지품 열어 강화하기</button></div>`;
  if (n.role === 'keeper') {
    const li = (arr, a) => `<div class="grid">${arr.map(i => slotHtml(i, '', `data-a="${a}"`)).join('')}</div>` + (arr.length ? '' : '<div class="hint">비어 있음</div>');
    body += `<div class="cols"><div><div class="hint">가방 (클릭: 맡기기)</div>${li(s.bag, 'deposit')}</div><div><div class="hint">창고 ${s.stash.length}/40 (클릭: 찾기)</div>${li(s.stash, 'withdraw')}</div></div>`;
  }
  if (n.role === 'cloaker') body += `<div class="btns"><button data-a="cloakyes" class="lit">예</button><button data-a="cloakno" class="ghost">아니오</button></div>`;
  if (n.role === 'priest') {
    const groups = {};
    for (const i of s.bag) if (i.kind === 'buff' && i.tier < 3) { const k = i.type + ':' + i.tier; groups[k] = (groups[k] || 0) + 1; }
    const ok3 = Object.entries(groups).filter(([, c]) => c >= 3);
    body += ok3.length ? `<div class="btns">${ok3.map(([k]) => { const [t, tier] = k.split(':'); return `<button data-a="bless" data-t="${t}" data-tier="${tier}">${BUFF[t][0]}의 스크롤 ${tier}단계 ×3 → ${+tier + 1}단계</button>`; }).join('')}</div>` : '<div class="hint">축복할 수 있는 스크롤이 없어요 (같은 종류·단계 3장 필요)</div>';
  }
  if (n.role === 'merchant' && SHOPLIST) {
    // 상점: 왼쪽은 파는 물건(개수 정해서 사기), 오른쪽은 내 가방(두 번 클릭하면 팔기)
    const grid = new Array(BAGN).fill(null), extra = [];
    for (const it of s.bag) { if (Number.isInteger(it.slot) && it.slot < BAGN && !grid[it.slot]) grid[it.slot] = it; else extra.push(it); }
    for (const it of extra) { const k = grid.indexOf(null); if (k >= 0) grid[k] = it; }
    body += `<div class="shopcols"><div class="shopl"><div class="sht">상인의 물건</div><table class="shop">${SHOPLIST.map((g, i) => g.kind === 'book' && g.cls !== myCls() ? '' : `<tr data-shop="${i}"><td><img src="${icon(g)}" width="30" height="30"></td><td class="nm">${esc(shopName(g))}</td><td class="gold">${g.price.toLocaleString()}</td><td><input type="number" min="1" max="999" value="1" data-q="${i}"></td><td><button data-a="buy" data-i="${i}">사기</button></td></tr>`).join('')}</table></div>
      <div class="shopr"><div class="sht">내 가방 <span class="hint">두 번 클릭: 팔기</span></div><div class="grid bag6">${grid.map(it => it ? slotHtml(it, '', `data-sell="1"`) : slotHtml(null)).join('')}</div>
      <div class="gold-row">내 금화 <b class="gold">${(s.gold || 0).toLocaleString()}</b></div></div></div>`;
  }
  if (n.role === 'keeper') body += `<div class="btns gold-row">지닌 금화 ${(s.gold || 0).toLocaleString()} · 창고 금화 ${(s.stashGold || 0).toLocaleString()} <button data-a="gin">모두 맡기기</button><button data-a="gout">모두 찾기</button></div>`;
  if (n.role === 'captain') {
    const v = state.voy || {};
    if (v.st === 'boarding') {
      body += `<div class="hint">${esc(v.payer)}님이 빌린 배 · 출항까지 <b>${mmss(v.left)}</b> · 탑승 ${v.n}/${v.cap}</div><div class="hint">탄 사람: ${v.crew.map(esc).join(', ')} (영입한 동료는 주인과 함께 탐)</div>`;
      body += v.mine ? '<div class="btns"><button disabled>탔어요 · 출항을 기다리는 중</button></div>' : v.can ? '<div class="btns"><button data-a="voyboard" class="lit">탑승 요청</button></div>' : `<div class="hint">${esc(v.payer)}님의 파티원만 탈 수 있어요</div>`;
    } else if (v.st === 'sea') body += `<div class="hint">${esc(v.payer || '')}님 일행의 배가 바다에 나가 있어요. 돌아오면 다시 빌릴 수 있어요.</div>`;
    else body += `<div class="hint">순서: 모험 시작 → 모험지역 도착(바다 괴물) → 복귀 · 약 10분</div><div class="hint">보상: 많은 경험치·금화, 해적의 보물 상자, 가끔 휘장, 높은 단계에선 심해 군주 세트</div>
      <div class="btns"><button data-a="voystart" class="lit">배 빌리기 (금화 ${(DATA && DATA.voyage ? DATA.voyage.fee : 30000).toLocaleString()})</button></div>`;
  }
  if (n.role === 'mage') body += `<div class="btns">${map.castles.filter(c => c.key !== n.castle).map(c => `<button data-a="tp" data-k="${c.key}">${c.name}</button>`).join('')}</div>`;
  if (n.role === 'bounty') {
    body += `<div class="hint">내 PK ${s.pk}회 · 내 현상금 ${s.bounty}</div>`;
    body += rankList ? `<table>${rankList.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.id)}</td><td>PK ${r.pk}</td><td>현상금 ${r.bounty}</td></tr>`).join('')}</table>` : '<div class="hint">명단을 불러오는 중…</div>';
  }
  const key = body; if (!force && $('npcBody').dataset.k === key) return;
  $('npcBody').dataset.k = key; $('npcTitle').textContent = n.name; $('npcBody').innerHTML = body;
  $('npcBody').querySelectorAll('[data-sell]').forEach(el => el.ondblclick = () => cmd({ t: 'sell', itemId: el.dataset.id }));
  $('npcBody').querySelectorAll('[data-q]').forEach(el => { if (SHOPQ[+el.dataset.q]) el.value = SHOPQ[+el.dataset.q]; el.oninput = () => { SHOPQ[+el.dataset.q] = +el.value; }; });
  $('npc').classList.toggle('shopwin', n.role === 'merchant');
  $('npcBody').querySelectorAll('[data-a]').forEach(el => el.onclick = () => {
    const a = el.dataset.a;
    if (a === 'inv') toggleWin('inv', true);
    if (a === 'cloakyes') { cmd({ t: 'cloakGift' }); toggleWin('npc', false); toggleWin('inv', true); }
    if (a === 'cloakno') toggleWin('npc', false);
    if (a === 'deposit' || a === 'withdraw') cmd({ t: a, itemId: el.dataset.id });
    if (a === 'bless') cmd({ t: 'bless', type: el.dataset.t, tier: +el.dataset.tier });
    if (a === 'tp') { cmd({ t: 'teleport', castle: el.dataset.k }); toggleWin('npc', false); }
    if (a === 'voystart') cmd({ t: 'voyStart' });
    if (a === 'voyboard') cmd({ t: 'voyBoard' });
    if (a === 'buy') { const q = Math.max(1, Math.min(999, Math.floor(+($('npcBody').querySelector(`[data-q="${el.dataset.i}"]`) || {}).value || 1))); cmd({ t: 'buy', i: +el.dataset.i, n: q }); }
    if (a === 'sell') cmd({ t: 'sell', itemId: el.dataset.id });
    if (a === 'gin') cmd({ t: 'goldStash', dir: 'in', n: s.gold || 0 });
    if (a === 'gout') cmd({ t: 'goldStash', dir: 'out', n: s.stashGold || 0 });
  });
}

window.__bk = { get state() { return state; }, get map() { return map; }, toScreen, lerpEnt, lightSources, cmd, playVfx, playVfxSet: (k, x, y, ago) => playVfxSet(SKVFX[k], x, y, ago), vfxClear: () => { vfx.length = 0; } };
loadMap().then(() => { connect(); resize(); draw(); });

// ---------- 노점: 성 안에서 물건을 늘어놓고 팔기 · 다른 사람 노점 구경하고 사기 ----------
let stMode = null, stList = [], stTitle = '', stLookAt = null;   // stMode: 'setup' 내 노점 준비 · 'mine' 연 노점 · 'look' 남의 노점
const STALL_MAX = 20;
const stFair = it => Math.max(5, Math.round(sellPrice({ ...it, count: 1 }) * 3.5 / 10) * 10 || 10);
function stallItems() { return [...((state && state.stall && state.stall.items) || []), ...((state && state.look && state.look.items) || [])].map(e => e.item); }
function openStallSetup() {
  if (!state) return;
  if (state.stall) { stMode = 'mine'; toggleWin('stallWin', true); return renderStall(true); }
  if (!state.self.safe) return log('노점은 성 안에서만 열 수 있어요', 'info');
  stMode = 'setup'; stList = stList.filter(x => state.self.bag.some(i => i.id === x.id));
  if (!stTitle) stTitle = `${state.self.name}의 노점`;
  toggleWin('stallWin', true); renderStall(true);
}
function openStallOf(e) {
  stLookAt = e.name; stMode = 'look';
  const me = myEnt(); if (me && Math.hypot(me.x - e.x, me.y - e.y) > 4) cmd({ t: 'move', x: e.x + 0.5, y: e.y + 1.5 });
  cmd({ t: 'stallLook', owner: e.name });
  toggleWin('stallWin', true); renderStall(true);
}
let stKey = '';
function renderStall(force) {
  const w = $('stallWin'); if (w.hidden || !state) return;
  const s = state.self, body = $('stBody');
  if (stMode === 'setup' && state.stall) stMode = 'mine';
  if (stMode === 'mine' && !state.stall) stMode = 'setup';
  if (stMode === 'setup') {
    const key = 'setup' + iconGen + s.bag.map(i => i.id + ':' + (i.count || 1)).join() + stList.length;
    if (!force && stKey === key) return; stKey = key;
    $('stTitle').textContent = '노점 열기';
    const used = new Set(stList.map(x => x.id));
    const bag = s.bag.filter(i => i.kind !== 'gold');
    const rows = stList.map((x, k) => { const it = bag.find(i => i.id === x.id); if (!it) return '';
      return `<tr><td>${slotHtml(it)}</td><td>${esc(it.name || '')}</td><td>${(it.count || 1) > 1 ? `<input class="n" type="number" min="1" max="${it.count}" value="${x.n}" data-sn="${k}"> 개` : ''}</td><td>개당 <input type="number" min="1" value="${x.price}" data-sp="${k}"></td><td class="rm" data-rm="${k}">✕</td></tr>`; }).join('');
    body.innerHTML = `<div class="stcols"><div><div class="sth">내 가방 <span class="muted">눌러서 올리기</span></div><div class="grid">${bag.map(i => slotHtml(i, used.has(i.id) ? 'used' : '', `data-add="${i.id}"`)).join('')}</div></div>
      <div><div class="sth">팔 물건 ${stList.length} / ${STALL_MAX}</div><div class="muted" style="margin-bottom:6px">값은 처음에 적당한 값으로 적혀 있어요. 싸게 올리면 손님이 금방 사 가요.</div>
      <table>${rows || '<tr><td class="muted">왼쪽 가방에서 팔 물건을 눌러 주세요</td></tr>'}</table>
      <div class="sth" style="margin-top:10px">노점 이름</div><input class="tt" maxlength="24" id="stTt" value="${esc(stTitle)}"></div></div>
      <div class="foot"><span class="muted">노점을 열면 포장마차로 바뀌고, 닫을 때까지 움직일 수 없어요.</span><button class="lit" id="stGo">노점 열기</button></div>`;
    body.querySelectorAll('[data-add]').forEach(el => el.onclick = () => {
      if (stList.length >= STALL_MAX) return log(`물건은 ${STALL_MAX}개까지 올릴 수 있어요`, 'info');
      const it = bag.find(i => i.id === el.dataset.add); if (!it || used.has(it.id)) return;
      stList.push({ id: it.id, n: it.count || 1, price: stFair(it) }); renderStall(true);
    });
    body.querySelectorAll('[data-rm]').forEach(el => el.onclick = () => { stList.splice(+el.dataset.rm, 1); renderStall(true); });
    body.querySelectorAll('[data-sp]').forEach(el => el.oninput = () => { stList[+el.dataset.sp].price = Math.max(1, Math.floor(+el.value || 0)); });
    body.querySelectorAll('[data-sn]').forEach(el => el.oninput = () => { const x = stList[+el.dataset.sn], it = bag.find(i => i.id === x.id); x.n = Math.max(1, Math.min(it ? it.count || 1 : 1, Math.floor(+el.value || 1))); });
    $('stTt').oninput = e => { stTitle = e.target.value; };
    $('stGo').onclick = () => {
      if (!stList.length) return log('팔 물건을 하나 이상 올려 주세요', 'info');
      if (stList.some(x => !(x.price >= 1))) return log('값을 1 이상으로 적어 주세요', 'info');
      cmd({ t: 'stallOpen', title: stTitle, items: stList.map(x => ({ id: x.id, n: x.n, price: x.price })) }); stList = [];
    };
    return;
  }
  const st = stMode === 'mine' ? state.stall : state.look;
  if (stMode === 'look' && !st) { const k = 'wait'; if (stKey !== k) { stKey = k; $('stTitle').textContent = `${stLookAt || ''}의 노점`; body.innerHTML = '<div class="muted" style="padding:14px">노점이 닫혔거나 너무 멀어요.</div>'; } return; }
  if (!st) return;
  const key = stMode + iconGen + JSON.stringify([st.items.map(e => e.sid + ':' + (e.item.count || 1)), st.sales, st.lookers, st.far, s.gold]);
  if (!force && stKey === key) return; stKey = key;
  $('stTitle').textContent = st.title;
  const rows = st.items.map(e => `<tr><td>${slotHtml(e.item, '', 'data-stall="1"')}</td><td>${esc(e.item.name || '')}</td><td class="price">${e.price.toLocaleString()}${(e.item.count || 1) > 1 ? ' <span class="muted">/개 · ' + e.item.count + '개</span>' : ''}</td>`
    + (stMode === 'look' ? `<td>${(e.item.count || 1) > 1 ? `<input class="n" type="number" min="1" max="${e.item.count}" value="1" data-bn="${e.sid}">` : ''}</td><td><button class="btn-sm" data-buy="${e.sid}">사기</button></td>` : '') + '</tr>').join('');
  if (stMode === 'mine') {
    const sold = (st.sales || []).map(x => `<div class="sale">${esc(x.who)}님이 ${esc(x.name)} — 금화 ${x.gold.toLocaleString()}</div>`).join('');
    const look = (st.lookers || []).length ? `지금 구경하는 사람: ${st.lookers.map(esc).join(', ')}` : '아직 구경하는 사람이 없어요';
    body.innerHTML = `<div class="stcols"><div><div class="sth">늘어놓은 물건 (${st.items.length})</div><table>${rows}</table></div>
      <div><div class="sth">손님</div><div class="muted">${look}</div><div class="sth" style="margin-top:10px">팔린 것</div>${sold || '<div class="muted">아직 없어요</div>'}</div></div>
      <div class="foot"><span class="muted">닫으면 남은 물건은 가방으로 돌아와요.</span><button class="lit" id="stClose">노점 닫기</button></div>`;
    $('stClose').onclick = () => cmd({ t: 'stallClose' });
  } else {
    body.innerHTML = `<div class="muted" style="margin-bottom:6px">${esc(st.owner)}님의 노점${st.far ? ' · <b style="color:#a02010">조금 더 가까이 가야 살 수 있어요</b>' : ''} · 내 금화 ${s.gold.toLocaleString()}</div><table>${rows}</table>`;
    body.querySelectorAll('[data-buy]').forEach(el => el.onclick = () => {
      const e = st.items.find(x => x.sid === el.dataset.buy); if (!e) return;
      const ni = body.querySelector(`[data-bn="${e.sid}"]`), n = ni ? Math.max(1, Math.min(e.item.count, Math.floor(+ni.value || 1))) : 1;
      if (e.price * n > s.gold) return log(`금화가 모자라요 (${(e.price * n).toLocaleString()})`, 'info');
      if (st.far) { const me = myEnt(), o = state.players.find(p => p.name === st.owner); if (o) cmd({ t: 'move', x: o.x + 0.5, y: o.y + 1.5 }); }
      cmd({ t: 'stallBuy', owner: st.owner, sid: e.sid, n });
    });
  }
}
function stallUi(s) {
  const b = $('btnStall'), open = !!state.stall, show = open || (!!state.market && s.safe && !s.dead);   // 노점 열기는 노점방에서만
  if (b.hidden !== !show) b.hidden = !show;
  const t = open ? '노점 닫기' : '노점 열기'; if (b.textContent !== t) b.textContent = t;
  b.classList.toggle('open', open);
  renderStall(false);
}
window.__bk.openStallOf = openStallOf;
$('btnStall').onclick = () => { if (state && state.stall) { ask('노점을 닫을까요? 남은 물건은 가방으로 돌아와요.', { title: '노점 닫기', ok: '닫기' }).then(y => y && cmd({ t: 'stallClose' })); } else openStallSetup(); };

})();

// 밀대 채움 길이(--p)를 값에 맞춤: 새로 생긴 밀대도 바로 칠함
(() => {
  const paint = el => el.style.setProperty('--p', ((el.value - el.min) / ((el.max - el.min) || 1) * 100) + '%');
  document.addEventListener('input', e => { if (e.target.type === 'range') paint(e.target); });
  new MutationObserver(() => document.querySelectorAll('input[type=range]').forEach(paint)).observe(document.body, { childList: true, subtree: true });
})();