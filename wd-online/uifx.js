// 화면 틀 쉐이더 효과 (그래픽 카드에서 그림)
//  - 피 구슬: 소용돌이치는 핏물, 출렁이는 수면, 떠오르는 거품, 유리 굴절
//  - 경험치·대상 체력 줄: 흐르는 쇳물/핏물
//  - 청동 장식: 마우스를 따라 움직이는 빛 반사
(function () {
  const NOISE = `
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
    float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * n(p); p *= 2.03; a *= 0.5; } return s; }`;
  const ORB = `precision highp float; uniform vec2 R; uniform float T, L, LOW;` + NOISE + `
    void main(){
      vec2 uv = (gl_FragCoord.xy / R) * 2.0 - 1.0; float r = length(uv);
      if (r > 1.0) discard;
      vec2 q = uv * (1.0 - 0.22 * r * r);                       // 유리 굴절 (가장자리가 휘어 보임)
      float lv = L * 2.0 - 1.0;
      float wave = 0.04 * sin(q.x * 6.0 + T * 2.2) + 0.022 * sin(q.x * 11.0 - T * 3.1) + 0.015 * sin(T * 1.3);
      wave *= smoothstep(1.0, 0.85, abs(lv));                   // 가득/텅 빌 때는 잔잔하게
      float surf = lv + wave;
      vec3 col = vec3(0.025, 0.004, 0.004) + vec3(0.06, 0.012, 0.01) * (1.0 - r);   // 빈 유리 속
      float ref = fbm(q * 3.0 + vec2(0.0, T * 0.05));
      col += vec3(0.08, 0.03, 0.02) * smoothstep(0.55, 0.8, ref) * step(surf, q.y);
      if (q.y < surf) {
        vec2 p = q * 2.1; p.y += T * 0.12;
        vec2 w = vec2(fbm(p + vec2(T * 0.18, 0.0)), fbm(p + vec2(5.2, 1.3) - T * 0.14));
        float f = fbm(p + w * 2.0);
        vec3 deep = vec3(0.26, 0.0, 0.01), mid = vec3(0.78, 0.05, 0.03), hi = vec3(1.0, 0.38, 0.25);
        col = mix(deep, mid, smoothstep(0.25, 0.75, f));
        col = mix(col, hi, pow(smoothstep(0.55, 0.95, f), 3.0) * 0.55);
        col *= 0.5 + 0.5 * smoothstep(-1.1, surf, q.y);            // 깊을수록 어둡게
        float d = surf - q.y;
        col += vec3(1.0, 0.5, 0.38) * smoothstep(0.035, 0.0, d) * 0.75;   // 수면의 밝은 선
        col += vec3(0.6, 0.12, 0.08) * smoothstep(0.12, 0.0, d) * 0.25;
        for (int i = 0; i < 7; i++) {                              // 거품
          float fi = float(i), sp = 0.5 + fract(fi * 0.71);
          vec2 bp = vec2(sin(fi * 12.9) * 0.62, mod(fi * 0.37 + T * 0.11 * sp, 2.0) - 1.0);
          float bd = length(q - bp), rad = 0.018 + 0.016 * fract(fi * 1.7);
          col += vec3(1.0, 0.55, 0.45) * smoothstep(rad + 0.012, rad, bd) * 0.28 * step(bp.y, surf - 0.03);
        }
        if (LOW > 0.5) col *= 1.0 + 0.4 * (0.5 + 0.5 * sin(T * 7.0));
      }
      col *= mix(0.25, 1.0, smoothstep(1.0, 0.55, r));                 // 테두리 안쪽 그늘
      col += vec3(1.0, 0.92, 0.85) * pow(max(0.0, 1.0 - length(uv - vec2(-0.38, 0.46)) * 1.7), 3.0) * 0.4;   // 유리 반사
      col += vec3(1.0, 0.6, 0.5) * pow(max(0.0, 1.0 - length(uv - vec2(0.45, -0.5)) * 3.5), 2.0) * 0.08;
      gl_FragColor = vec4(col, 1.0);
    }`;
  const BAR = `precision highp float; uniform vec2 R; uniform float T, L, LOW; uniform vec3 A, B, C;` + NOISE + `
    void main(){
      vec2 uv = gl_FragCoord.xy / R;
      vec3 col = vec3(0.04, 0.025, 0.015) * (0.6 + 0.4 * uv.y);
      if (uv.x < L) {
        vec2 p = vec2(uv.x * R.x / R.y * 0.9 - T * 0.35, uv.y * 1.2);
        float f = fbm(p * 2.0 + vec2(fbm(p * 1.5 + T * 0.2), 0.0));
        col = mix(A, B, smoothstep(0.3, 0.75, f));
        col = mix(col, C, pow(smoothstep(0.6, 0.95, f), 2.0) * 0.7);
        col *= 0.65 + 0.55 * smoothstep(0.0, 0.75, uv.y) - 0.25 * smoothstep(0.75, 1.0, uv.y);
        float edge = smoothstep(0.03, 0.0, L - uv.x);              // 끝머리가 달아오름
        col += C * edge * (0.6 + 0.3 * sin(T * 6.0));
        if (LOW > 0.5) col *= 1.0 + 0.3 * (0.5 + 0.5 * sin(T * 7.0));
      }
      col += vec3(1.0) * smoothstep(0.85, 1.0, uv.y) * 0.08;
      gl_FragColor = vec4(col, 1.0);
    }`;

  function make(canvas, frag, extra) {
    const gl = canvas.getContext('webgl', { premultipliedAlpha: false, alpha: true, antialias: false });
    if (!gl) return null;
    const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(s)); return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }'));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, frag)); gl.linkProgram(pr); gl.useProgram(pr);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = {}; for (const k of ['R', 'T', 'L', 'LOW', 'A', 'B', 'C']) u[k] = gl.getUniformLocation(pr, k);
    const fx = { gl, u, canvas, level: 1, shown: 1, low: 0, cols: extra };
    return fx;
  }
  function fit(fx) {
    const dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(fx.canvas.clientWidth * dpr), h = Math.round(fx.canvas.clientHeight * dpr);
    if (w && h && (fx.canvas.width !== w || fx.canvas.height !== h)) { fx.canvas.width = w; fx.canvas.height = h; }
  }
  const list = [];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function frame(now) {
    const t = reduce ? 0 : now / 1000;
    for (const fx of list) {
      if (!fx.canvas.isConnected || fx.canvas.offsetParent === null) continue;
      fit(fx); const { gl, u } = fx;
      fx.shown += (fx.level - fx.shown) * 0.12;
      gl.viewport(0, 0, fx.canvas.width, fx.canvas.height);
      gl.uniform2f(u.R, fx.canvas.width, fx.canvas.height); gl.uniform1f(u.T, t); gl.uniform1f(u.L, fx.shown); gl.uniform1f(u.LOW, fx.low);
      if (fx.cols) { gl.uniform3fv(u.A, fx.cols[0]); gl.uniform3fv(u.B, fx.cols[1]); gl.uniform3fv(u.C, fx.cols[2]); }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    requestAnimationFrame(frame);
  }
  const PAL = {
    gold: [[0.35, 0.16, 0.02], [0.85, 0.55, 0.12], [1.0, 0.9, 0.55]],
    blood: [[0.25, 0.0, 0.01], [0.7, 0.06, 0.04], [1.0, 0.4, 0.28]],
    boss: [[0.15, 0.02, 0.25], [0.45, 0.12, 0.7], [0.85, 0.6, 1.0]],
    player: [[0.03, 0.08, 0.25], [0.15, 0.35, 0.75], [0.6, 0.85, 1.0]],
  };
  const api = {
    ok: false,
    attach(id, kind) {
      const c = document.getElementById(id); if (!c) return null;
      const fx = make(c, kind === 'orb' ? ORB : BAR, kind === 'orb' ? null : PAL[kind]);
      if (!fx) return null; list.push(fx); api.ok = true; return fx;
    },
    pal: PAL,
  };
  window.UIFX = api;
  requestAnimationFrame(frame);

  // ---- 청동에 비치는 빛: 마우스 위치를 따라 반사가 움직임 ----
  let mx = -999, my = -999, pending = false;
  addEventListener('mousemove', e => { mx = e.clientX; my = e.clientY; if (!pending) { pending = true; requestAnimationFrame(shine); } });
  function shine() {
    pending = false;
    for (const el of document.querySelectorAll('.lit')) {
      if (el.offsetParent === null) continue;
      const r = el.getBoundingClientRect();
      const dx = mx - (r.left + r.width / 2), dy = my - (r.top + r.height / 2), d = Math.hypot(dx, dy);
      const k = Math.max(0, 1 - d / 420);   // 가까울수록 밝게
      el.style.setProperty('--lx', (50 + Math.max(-60, Math.min(60, dx / 4))) + '%');
      el.style.setProperty('--ly', (50 + Math.max(-60, Math.min(60, dy / 4))) + '%');
      el.style.setProperty('--li', k.toFixed(2));
    }
  }
})();
