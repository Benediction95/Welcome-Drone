/* 웰컴드론 시뮬레이션 센터 — 농업용 기체의 수평계와 고도계 (모든 시점과 방제의 신에서 늘 보임)
   수평계: 화면에 보이는 기체 자세(D.rotation)를 그대로 씀. 앞으로 숙이면 지평선이 올라가고, 오른쪽으로 기울면 지평선이 왼쪽으로 돎
   고도계: 큰 숫자는 벼 끝에서 잰 높이(이륙 자리 위에서는 땅에서 잰 높이), 아래 작은 숫자는 이륙 자리에서 잰 높이. 초록 띠는 약이 가장 넓게 닿는 높이 */
const FN = '"Wanted Sans Variable","Wanted Sans",sans-serif', cl = (x, a, b) => Math.max(a, Math.min(b, x)), DG = 180 / Math.PI;
let sA = 0;
export function gauge(cv, V) {
  const w = cv.clientWidth, h = cv.clientHeight; if (!w || !V?.F) return; const d = Math.min(3, devicePixelRatio || 1); if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
  const g = cv.getContext('2d'), F = V.F, C = V.R0, port = h > w, u = port ? w / 104 : h / 172; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); g.textBaseline = 'middle';
  const T = (s, x, y, z, c = '#fff', a = 'center', b = 650) => { g.font = `${b} ${z}px ${FN}`; g.textAlign = a; g.fillStyle = c; g.fillText(s, x, y); };
  // ---- 수평계
  const r = (port ? 39 : 62) * u, cx = (port ? 52 : 74) * u, cy = (port ? 45 : 70) * u, pt = V.D.rotation.x * DG, rl = V.D.rotation.z * DG, k = r / 34;
  g.save(); g.beginPath(); g.arc(cx, cy, r, 0, 7); g.clip(); g.translate(cx, cy); g.rotate(-rl / DG); g.translate(0, -pt * k);
  g.fillStyle = '#2f86c9'; g.fillRect(-r * 3, -r * 6, r * 6, r * 6); g.fillStyle = '#7a5a34'; g.fillRect(-r * 3, 0, r * 6, r * 6); g.fillStyle = '#fff'; g.fillRect(-r * 3, -1 * u, r * 6, 2 * u);
  for (const a of [-30, -20, -10, 10, 20, 30]) { const q = (Math.abs(a) === 10 ? 13 : 19) * u; g.fillRect(-q, -a * k - .7 * u, q * 2, 1.4 * u); if (!port) for (const s of [-1, 1]) T(Math.abs(a), s * (q + 9 * u), -a * k, 9.5 * u, 'rgba(255,255,255,.9)', 'center', 600); } g.restore();
  // 좌우 기울기 눈금과 바늘
  g.save(); g.translate(cx, cy); g.strokeStyle = 'rgba(255,255,255,.9)'; for (const a of [-45, -30, -20, -10, 0, 10, 20, 30, 45]) { const t = (a - 90) / DG, i = r - (a % 30 ? 5 : 8) * u; g.lineWidth = (a ? 1.4 : 2.4) * u; g.beginPath(); g.moveTo(Math.cos(t) * r, Math.sin(t) * r); g.lineTo(Math.cos(t) * i, Math.sin(t) * i); g.stroke(); }
  g.rotate(-rl / DG); g.fillStyle = '#f0cc4e'; g.beginPath(); g.moveTo(0, -r + 9 * u); g.lineTo(5.5 * u, -r + 18 * u); g.lineTo(-5.5 * u, -r + 18 * u); g.fill(); g.restore();
  // 기체 표시(고정)
  g.strokeStyle = '#111'; for (const [c, q] of [['rgba(0,0,0,.65)', 6.5], ['#f0cc4e', 3.4]]) { g.strokeStyle = c; g.lineWidth = q * u; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); for (const s of [-1, 1]) { g.moveTo(cx + s * r * .62, cy); g.lineTo(cx + s * r * .30, cy); g.lineTo(cx + s * r * .22, cy + 6 * u); } g.stroke(); g.beginPath(); g.arc(cx, cy, .6 * u, 0, 7); g.stroke(); }
  g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 1.5 * u; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke();
  const P = Math.round(pt), R = Math.round(rl), ps = P ? `${P > 0 ? '앞' : '뒤'} ${Math.abs(P)}°` : '앞뒤 0°', rs = R ? `${R > 0 ? '오른쪽' : '왼쪽'} ${Math.abs(R)}°` : '좌우 0°'; T(`${ps} · ${rs}`, cx, cy + r + (port ? 11 : 17) * u, (port ? 10.5 : 13) * u, '#e8e8ea');
  // ---- 고도계
  const hc = V.crop(), crop = V.overCrop(), hb = V.F.y - V.F.hy, best = C.rh - .8, ok = crop && Math.abs(hc - best) < 1.05, col = hc < 1 && !F.land ? '#ff6a4d' : ok ? '#6fe08f' : '#fff', lb = crop ? '벼 위 높이' : '땅 위 높이';
  if (port) { const y = cy + r + 32 * u; T(crop ? '벼 위' : '땅 위', 8 * u, y + 2 * u, 11.5 * u, '#d2d2d5', 'left', 600); T('m', 97 * u, y + 4 * u, 11 * u, '#c9c9cc', 'right', 550); T(hc.toFixed(1), 85 * u, y, 24 * u, col, 'right', 720); return; }
  const x = 164 * u, y0 = 12 * u, th = 116 * u, m = y0 + th / 2, px = th / 9; sA += (hc - sA) * .35; if (Math.abs(hc - sA) > 6) sA = hc; g.save(); g.beginPath(); g.rect(x, y0, 32 * u, th); g.clip(); g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(x, y0, 32 * u, th);
  const Y = q => m - (q - sA) * px; if (crop) { g.fillStyle = 'rgba(80,200,110,.55)'; g.fillRect(x, Y(best + 1), 5 * u, px * 2); } g.fillStyle = crop ? 'rgba(74,140,50,.75)' : 'rgba(122,90,52,.8)'; g.fillRect(x, Y(0), 32 * u, 400);
  for (let q = Math.floor(sA - 5); q <= sA + 5; q++) { if (q < 0) continue; g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(x + 22 * u, Y(q) - .7 * u, 10 * u, 1.4 * u); T(q, x + 18 * u, Y(q), 10 * u, 'rgba(255,255,255,.9)', 'right', 600); } g.restore();
  g.fillStyle = '#f0cc4e'; g.beginPath(); g.moveTo(x + 33 * u, m); g.lineTo(x + 41 * u, m - 6 * u); g.lineTo(x + 41 * u, m + 6 * u); g.fill();
  T(lb, x + 48 * u, m - 26 * u, 13 * u, '#d2d2d5', 'left', 550); T(hc.toFixed(1), x + 47 * u, m + 1 * u, 33 * u, col, 'left', 720); { g.font = `720 ${33 * u}px ${FN}`; const q = g.measureText(hc.toFixed(1)).width; T('m', x + 51 * u + q, m + 7 * u, 14 * u, '#c9c9cc', 'left', 550); }
  T(`이륙점에서 ${hb < 0 ? '' : '+'}${hb.toFixed(1)}m`, x, cy + r + 17 * u, 13 * u, '#e8e8ea', 'left', 550);
}
