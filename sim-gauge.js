/* 웰컴드론 시뮬레이션 센터 — 농업용 기체의 고도계 (모든 시점과 방제의 신에서 늘 보임)
   고도계: 큰 숫자는 벼 끝에서 잰 높이(이륙 자리 위에서는 땅에서 잰 높이), 아래 작은 숫자는 이륙 자리에서 잰 높이. 초록 띠는 약이 가장 넓게 닿는 높이 */
const FN = '"Wanted Sans Variable","Wanted Sans",sans-serif', cl = (x, a, b) => Math.max(a, Math.min(b, x));
let sA = 0;
export function gauge(cv, V) {
  const w = cv.clientWidth, h = cv.clientHeight; if (!w || !V?.F) return; const d = Math.min(3, devicePixelRatio || 1); if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
  const g = cv.getContext('2d'), F = V.F, C = V.R0, port = w > h * 1.6, u = port ? w / 104 : h / 172; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); g.textBaseline = 'middle';
  const T = (s, x, y, z, c = '#fff', a = 'center', b = 650) => { g.font = `${b} ${z}px ${FN}`; g.textAlign = a; g.fillStyle = c; g.fillText(s, x, y); };
  // ---- 고도계
  const hc = V.crop(), crop = V.overCrop(), hb = V.F.y - V.F.hy, best = C.rh - .8, ok = crop && Math.abs(hc - best) < 1.05, col = hc < 1 && !F.land ? '#ff6a4d' : ok ? '#6fe08f' : '#fff', lb = crop ? '벼 위 높이' : '땅 위 높이';
  if (port) { const y = h / 2; T(crop ? '벼 위' : '땅 위', 8 * u, y + 2 * u, 11.5 * u, '#d2d2d5', 'left', 600); T('m', 97 * u, y + 4 * u, 11 * u, '#c9c9cc', 'right', 550); T(hc.toFixed(1), 85 * u, y, 24 * u, col, 'right', 720); return; }
  const x = 16 * u, y0 = 12 * u, th = 116 * u, m = y0 + th / 2, px = th / 9; sA += (hc - sA) * .35; if (Math.abs(hc - sA) > 6) sA = hc; g.save(); g.beginPath(); g.rect(x, y0, 32 * u, th); g.clip(); g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(x, y0, 32 * u, th);
  const Y = q => m - (q - sA) * px; if (crop) { g.fillStyle = 'rgba(80,200,110,.55)'; g.fillRect(x, Y(best + 1), 5 * u, px * 2); } g.fillStyle = crop ? 'rgba(74,140,50,.75)' : 'rgba(122,90,52,.8)'; g.fillRect(x, Y(0), 32 * u, 400);
  for (let q = Math.floor(sA - 5); q <= sA + 5; q++) { if (q < 0) continue; g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(x + 22 * u, Y(q) - .7 * u, 10 * u, 1.4 * u); T(q, x + 18 * u, Y(q), 10 * u, 'rgba(255,255,255,.9)', 'right', 600); } g.restore();
  g.fillStyle = '#f0cc4e'; g.beginPath(); g.moveTo(x + 33 * u, m); g.lineTo(x + 41 * u, m - 6 * u); g.lineTo(x + 41 * u, m + 6 * u); g.fill();
  T(lb, x + 48 * u, m - 26 * u, 13 * u, '#d2d2d5', 'left', 550); T(hc.toFixed(1), x + 47 * u, m + 1 * u, 33 * u, col, 'left', 720); { g.font = `720 ${33 * u}px ${FN}`; const q = g.measureText(hc.toFixed(1)).width; T('m', x + 51 * u + q, m + 7 * u, 14 * u, '#c9c9cc', 'left', 550); }
  T(`이륙점에서 ${hb < 0 ? '' : '+'}${hb.toFixed(1)}m`, x, 149 * u, 13 * u, '#e8e8ea', 'left', 550);
}
