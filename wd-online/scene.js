// 로비·거래시장 뒤에 깔리는 움직이는 그림
// 그림 한 장 위에 모닥불·횃불·등불 빛의 일렁임, 불티, 흐르는 안개, 굴뚝 연기를 그리고, 화면은 아주 천천히 다가갔다 물러남.
// 위치는 그림 안의 비율(u: 왼쪽→오른쪽 0~1, v: 위→아래 0~1)로 적음.
(() => {
  const SCENES = {
    login: {   // 로그인·캐릭터 선택·캐릭터 만들기: 절벽 위 기사와 먼 성, 번개
      src: 'assets/ui/bg_login.jpg',
      lights: [
        { u: 0.605, v: 0.165, r: 0.09, c: '170,190,230', a: 0.2, f: 0.12 },   // 달
        { u: 0.255, v: 0.29, r: 0.025, c: '255,170,90', a: 0.35, f: 0.6 },    // 성 창불
        { u: 0.300, v: 0.27, r: 0.02, c: '255,170,90', a: 0.3, f: 0.7 },
        { u: 0.365, v: 0.33, r: 0.02, c: '255,170,90', a: 0.28, f: 0.5 },
      ],
      embers: [],
      fog: { v0: 0.42, v1: 0.9, n: 12, col: '160,170,185', a: 0.11 },
      smoke: [],
      bolts: [{ u: 0.62, v: 0.45 }, { u: 0.80, v: 0.44 }, { u: 0.12, v: 0.3 }],
    },
    rooms: {
      src: 'assets/ui/bg_lobby.jpg',
      lights: [
        { u: 0.307, v: 0.83, r: 0.17, c: '255,140,50', a: 0.55, f: 1 },     // 모닥불
        { u: 0.164, v: 0.40, r: 0.06, c: '255,150,60', a: 0.45, f: 1.3 },   // 왼쪽 횃불
        { u: 0.427, v: 0.47, r: 0.05, c: '255,150,60', a: 0.42, f: 1.2 },   // 성문 옆 횃불
        { u: 0.583, v: 0.14, r: 0.07, c: '170,190,255', a: 0.16, f: 0.15 }, // 달
      ],
      embers: [{ u: 0.307, v: 0.83, w: 0.025, rate: 22, col: '255,170,70' }],
      fog: { v0: 0.6, v1: 0.98, n: 9, col: '150,160,190', a: 0.09 },
      smoke: [],
    },
    market: {
      src: 'assets/ui/bg_market.jpg',
      lights: [
        { u: 0.625, v: 0.39, r: 0.09, c: '255,120,40', a: 0.5, f: 1.1 },    // 대장간 화덕
        { u: 0.075, v: 0.54, r: 0.05, c: '255,170,80', a: 0.4, f: 0.7 },
        { u: 0.238, v: 0.48, r: 0.04, c: '255,170,80', a: 0.38, f: 0.8 },
        { u: 0.308, v: 0.30, r: 0.035, c: '255,170,80', a: 0.35, f: 0.9 },
        { u: 0.350, v: 0.40, r: 0.03, c: '255,170,80', a: 0.32, f: 0.7 },
        { u: 0.420, v: 0.31, r: 0.035, c: '255,170,80', a: 0.35, f: 0.8 },
        { u: 0.480, v: 0.37, r: 0.03, c: '255,170,80', a: 0.3, f: 0.9 },
        { u: 0.738, v: 0.43, r: 0.04, c: '255,170,80', a: 0.36, f: 0.75 },
        { u: 0.780, v: 0.485, r: 0.04, c: '255,170,80', a: 0.36, f: 0.85 },
        { u: 0.950, v: 0.555, r: 0.05, c: '255,170,80', a: 0.4, f: 0.7 },
      ],
      embers: [{ u: 0.625, v: 0.40, w: 0.02, rate: 10, col: '255,150,60' }],
      fog: { v0: 0.45, v1: 0.95, n: 7, col: '120,110,100', a: 0.06 },
      smoke: [{ u: 0.637, v: 0.22 }],
    },
  };
  const cv = document.createElement('canvas'); cv.id = 'scene';
  document.body.prepend(cv);
  const g = cv.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  for (const k in SCENES) { const im = new Image(); im.src = SCENES[k].src; SCENES[k].img = im; SCENES[k].mix = 0; SCENES[k].parts = []; SCENES[k].puffs = []; SCENES[k].flash = 0; SCENES[k].nextBolt = 4; }
  // 안개 덩어리는 처음에 흩어 놓음
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const k in SCENES) { const f = SCENES[k].fog; SCENES[k].fogs = Array.from({ length: f.n }, () => ({ u: rnd() * 1.4 - 0.2, v: f.v0 + rnd() * (f.v1 - f.v0), w: 0.18 + rnd() * 0.25, s: 0.004 + rnd() * 0.006, a: f.a * (0.6 + rnd() * 0.8) })); }
  // 빛이 일렁이는 값: 여러 사인을 겹쳐 불규칙하게
  const flick = (t, f, i) => 0.78 + 0.12 * Math.sin(t * 7.1 * f + i) + 0.07 * Math.sin(t * 13.7 * f + i * 2.3) + 0.05 * Math.sin(t * 23.3 * f + i * 5.1);

  let last = performance.now(), W = 0, H = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const vis = id => { const e = document.getElementById(id); return e && !e.hidden; };
    const lobOn = vis('lobby'), logOn = vis('login') || vis('charsel') || vis('charmake');
    const on = lobOn || logOn;
    cv.style.display = on ? 'block' : 'none';
    if (!on) return;
    if (now - last < 33) return;   // 초당 30장이면 충분
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    const t = calm ? 0 : now / 1000;
    if (W !== innerWidth || H !== innerHeight) { W = cv.width = innerWidth; H = cv.height = innerHeight; }
    const cur = !lobOn ? 'login' : vis('lt_market') ? 'market' : 'rooms';
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = '#0b0907'; g.fillRect(0, 0, W, H);
    for (const key in SCENES) {
      const S = SCENES[key];
      S.mix += ((key === cur ? 1 : 0) - S.mix) * Math.min(1, dt * 3);   // 탭을 바꾸면 천천히 겹쳐 바뀜
      if (S.mix < 0.01 || !S.img.complete || !S.img.naturalWidth) continue;
      draw(S, t, dt);
    }
    // 가장자리를 어둡게
    const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.6)');
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = vg; g.fillRect(0, 0, W, H);
  }
  function draw(S, t, dt) {
    const im = S.img, iw = im.naturalWidth, ih = im.naturalHeight;
    const zoom = 1.07 + 0.025 * Math.sin(t / 22), sc = Math.max(W / iw, H / ih) * zoom;
    const ox = (W - iw * sc) / 2 + Math.sin(t / 31) * W * 0.012, oy = (H - ih * sc) / 2 + Math.cos(t / 27) * H * 0.008;
    const X = u => ox + u * iw * sc, Y = v => oy + v * ih * sc, L = iw * sc;
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = S.mix;
    g.drawImage(im, ox, oy, iw * sc, ih * sc);
    // 안개: 옆으로 천천히 흐르는 옅은 덩어리
    g.globalAlpha = S.mix;
    for (const f of S.fogs) {
      f.u += f.s * dt; if (f.u - f.w > 1.1) f.u = -0.1 - f.w;
      const x = X(f.u), y = Y(f.v), rw = f.w * L, rh = rw * 0.22;
      const gr = g.createRadialGradient(x, y, 0, x, y, rw); gr.addColorStop(0, `rgba(${S.fog.col},${f.a})`); gr.addColorStop(1, `rgba(${S.fog.col},0)`);
      g.save(); g.translate(x, y); g.scale(1, rh / rw); g.translate(-x, -y); g.fillStyle = gr; g.beginPath(); g.arc(x, y, rw, 0, 7); g.fill(); g.restore();
    }
    // 굴뚝 연기
    for (const sm of S.smoke) {
      if (Math.random() < dt * 3) S.puffs.push({ u: sm.u + (Math.random() - 0.5) * 0.006, v: sm.v, age: 0, life: 6 + Math.random() * 3, dr: 0.004 + Math.random() * 0.004 });
    }
    for (const p of S.puffs) {
      p.age += dt; p.v -= 0.012 * dt; p.u += p.dr * dt;
      const k = p.age / p.life, r = (0.01 + k * 0.05) * L, a = 0.18 * Math.sin(Math.PI * Math.min(1, k)) ;
      const x = X(p.u), y = Y(p.v), gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(110,105,100,${a})`); gr.addColorStop(1, 'rgba(110,105,100,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    S.puffs = S.puffs.filter(p => p.age < p.life);
    // 빛: 더해서 밝힘
    g.globalCompositeOperation = 'lighter';
    S.lights.forEach((l, i) => {
      const x = X(l.u), y = Y(l.v), r = l.r * L * (0.95 + 0.05 * Math.sin(t * 3 * l.f + i)), a = l.a * flick(t, l.f, i) * S.mix;
      const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${l.c},${a * 0.55})`); gr.addColorStop(0.35, `rgba(${l.c},${a * 0.22})`); gr.addColorStop(1, `rgba(${l.c},0)`);
      g.globalAlpha = 1; g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    });
    // 먼 번개: 가끔 구름 속이 번쩍이고 화면이 잠깐 밝아짐
    if (S.bolts && !calm) {
      S.nextBolt -= dt;
      if (S.nextBolt <= 0) { S.bolt = S.bolts[Math.floor(Math.random() * S.bolts.length)]; S.flash = 1; S.nextBolt = 6 + Math.random() * 10; S.double = Math.random() < 0.5; }
      if (S.flash > 0) {
        const k = S.flash, a = (k > 0.7 ? 1 : k / 0.7) * (S.double && k < 0.55 && k > 0.4 ? 0.3 : 1);
        const x = X(S.bolt.u), y = Y(S.bolt.v), r = 0.35 * L;
        const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(200,190,255,${0.35 * a * S.mix})`); gr.addColorStop(1, 'rgba(200,190,255,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
        g.fillStyle = `rgba(150,160,200,${0.07 * a * S.mix})`; g.fillRect(0, 0, W, H);
        S.flash -= dt * 2.2;
      }
    }
    // 불티: 아래에서 피어올라 흔들리며 사라짐
    for (const e of S.embers) {
      let n = e.rate * dt; while (n > 0) { if (Math.random() < n) S.parts.push({ u: e.u + (Math.random() - 0.5) * e.w, v: e.v, vu: (Math.random() - 0.5) * 0.01, vv: -(0.04 + Math.random() * 0.06), age: 0, life: 1.2 + Math.random() * 2, ph: Math.random() * 6, col: e.col, sz: Math.random() < 0.2 ? 2 : 1 }); n -= 1; }
    }
    for (const p of S.parts) {
      p.age += dt; p.u += (p.vu + Math.sin(p.age * 3 + p.ph) * 0.004) * dt; p.v += p.vv * dt; p.vv *= 0.995;
      const k = p.age / p.life, a = (1 - k) * (k < 0.1 ? k * 10 : 1) * S.mix, x = X(p.u), y = Y(p.v), s = p.sz * Math.max(1, sc * 1.4);
      g.globalAlpha = a * 0.35; g.fillStyle = `rgb(${p.col})`; g.beginPath(); g.arc(x, y, s * 2.2, 0, 7); g.fill();
      g.globalAlpha = a; g.fillStyle = '#ffd9a0'; g.fillRect(x - s / 2, y - s / 2, s, s);
    }
    S.parts = S.parts.filter(p => p.age < p.life);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  }
  requestAnimationFrame(frame);
})();
