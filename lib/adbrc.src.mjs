/* 웰컴드론 시뮬레이션 센터 — DJI RC Plus 2 / RC Plus / RC Pro 를 USB 로 읽기 (만든 것: 이 파일 → sim-adb.js)
   · 조종기는 안드로이드라 게임패드로 잡히지 않음. USB 디버깅(ADB)으로 `getevent` 를 실행해 스틱 값을 읽기만 함. 조종기 설정은 바꾸지 않음
   · 근거(공개 자료): 스틱 = "DJI embedded joystick" 의 ABS_X·Y·RX·RY(±32768), 다이얼 ABS_Z·RZ(0~255, 가운데 127), L1~L3·R1~R3 = KEY_F1~F6
     github.com/retspen/DJI-RC-Plus-2-TKPL2-Native-Gamepad-Bridge-for-Gaming (docs/PROTOCOL.md), rcplus-wireless-sim (hardware-mapping.md) */
import { Adb, AdbDaemonTransport } from '@yume-chan/adb';
import { AdbDaemonWebUsbDeviceManager } from '@yume-chan/adb-daemon-webusb';
import CredentialStore from '@yume-chan/adb-credential-web';

const clamp = v => Math.max(-1, Math.min(1, v));
export class RcError extends Error { constructor(code, cause) { super(code); this.code = code; this.cause = cause; } }

// getevent 글줄 → 스틱 값. 따로 떼어 시험할 수 있게 둠
export function makeParser() {
  const st = { yaw: 0, thr: 0, roll: 0, pitch: 0, dialL: 0, dialR: 0, keys: {}, ev: [], name: '', got: 0 }, names = {}; let cur = '', rest = '';
  const line = l => {
    let m = l.match(/^add device \d+: (\S+)/); if (m) { cur = m[1]; return; }
    m = l.match(/^\s+name:\s+"(.*)"/); if (m) { names[cur] = m[1]; if (/DJI.*joystick/i.test(m[1])) st.name = m[1]; return; }
    m = l.match(/^(?:\[[^\]]*\]\s*)?(\/dev\/input\/\S+):\s+([0-9a-f]{4})\s+([0-9a-f]{4})\s+([0-9a-f]{8})/i); if (!m) return;
    const type = parseInt(m[2], 16), code = parseInt(m[3], 16), v = parseInt(m[4], 16) | 0, joy = /joystick/i.test(names[m[1]] || '');
    if (type === 3 && joy) { const s = clamp(v / 32767); st.got++;
      if (code === 0) st.yaw = s; else if (code === 1) st.thr = -s; else if (code === 3) st.roll = s; else if (code === 4) st.pitch = -s;
      else if (code === 2) st.dialL = clamp((v - 127) / 127); else if (code === 5) st.dialR = clamp((v - 127) / 127); }
    else if (type === 1 && code >= 59 && code <= 64) { st.keys['L1 L2 L3 R1 R2 R3'.split(' ')[code - 59]] = v !== 0; st.got++; }
    // 휠·C 버튼·모드 스위치처럼 공개 자료가 없는 신호는 이름 그대로 넘김(화면 터치·마우스 움직임 제외)
    else if ((type === 1 && code < 320 || type === 1 && code > 340 || type === 2 && code > 1 || type === 3 && code < 40 || type === 5) && !/touch|_ts\b|goodix|fts/i.test(names[m[1]] || '')) { st.ev.push({ id: `${names[m[1]] || m[1]}|${type}|${code}`, type, code, v }); if (st.ev.length > 200) st.ev.splice(0, 100); }
  };
  return { st, push(t) { rest += t; const a = rest.split(/\r?\n/); rest = a.pop(); a.forEach(line); } };
}

export async function connect({ usb = navigator.usb, store, onStep = () => {}, onLost = () => {}, onRaw } = {}) {
  if (!usb) throw new RcError('nousb');
  const mgr = new AdbDaemonWebUsbDeviceManager(usb); let dev;
  try { dev = await mgr.requestDevice(); } catch (e) { throw new RcError(e?.name === 'SecurityError' ? 'blocked' : 'usb', e); }
  if (!dev) throw new RcError('cancel');
  // 열기(open)와 잡기(claim) 가운데 어디서 막혔는지 남김. 윈도우는 다른 프로그램이 잡았을 때와 WinUSB 드라이버가 없을 때 같은 오류를 내므로 단정하지 않음
  let con; for (let i = 0; !con; i++) try { con = await dev.connect(); } catch (e) { const claim = dev.raw.opened; try { await dev.raw.close(); } catch {} if (i < 2) { await new Promise(r => setTimeout(r, 500)); continue; } const q = new RcError('locked', e?.cause || e), h = n => (n || 0).toString(16).padStart(4, '0'); q.info = { stage: claim ? 'claim' : 'open', dev: `${dev.raw.manufacturerName || ''} ${dev.raw.productName || ''}`.trim(), id: h(dev.raw.vendorId) + ':' + h(dev.raw.productId) }; throw q; }
  onStep('auth');      // 조종기 화면에 "USB 디버깅을 허용하시겠습니까?" 가 뜸
  let adb, dead = false; const lost = () => { if (!dead) { dead = true; onLost(); } };
  try { adb = new Adb(await AdbDaemonTransport.authenticate({ serial: dev.serial, connection: con, credentialStore: store || new CredentialStore('Welcome Drone') })); }
  catch (e) { try { await dev.raw.close(); } catch {} throw new RcError('auth', e); }
  adb.disconnected.then(lost, lost);
  onStep('read');
  const p = await adb.subprocess.noneProtocol.spawn('getevent'), ps = makeParser(), dec = new TextDecoder();
  const rd = p.output.getReader();
  (async () => { try { for (;;) { const { done, value } = await rd.read(); if (done) break; const x = dec.decode(value, { stream: true }); ps.push(x); onRaw?.(x); } } catch {} lost(); })();
  for (let i = 0; i < 40 && !ps.st.name && !dead; i++) await new Promise(r => setTimeout(r, 100));
  const close = async () => { dead = true; try { await p.kill(); } catch {} try { await adb.close(); } catch {} };
  if (!ps.st.name) { await close(); throw new RcError('nostick'); }
  return { state: ps.st, model: adb.banner.model || '', close, adb };
}
