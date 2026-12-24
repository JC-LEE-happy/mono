/* ============================================================
   m2b_growth.js  단원 2. 모노네 일생 (2-3 지금 멈춰, 2-4 기울기 재기)
   두 장면은 실험대, 시간 자(0~60 h), 모눈종이를 함께 쓴다.
   숫자는 모두 Batch() 에서 나온다(기준: X₀ 2, S₀ 100, 20 ℃). 시간은 h, 농도는 mg/L
   ============================================================ */
{
  const TEND = 60;                                                            // 시간 자의 끝(h)
  const GOOD = '#0C7A57', BAD = '#AE2F1C', PAPER = '#FDFFFE', MUTE = '#3C5A62';
  const NUM = ['①', '②', '③', '④'];
  const glide = Show;
  const toward = (g, rate) => (g.calm ? 1 : 1 - Math.exp(-g.dt * rate));      // 한 화면에서 목표까지 다가가는 몫

  /* ----------------------------------------------------------
     두 장면이 함께 쓰는 그림. z 는 글자와 소품의 크기(휴대폰 1, 넓은 화면 1.25), X 와 Y 는 값을 자리로 바꾸는 함수
     ---------------------------------------------------------- */
  /* 실험실 벽과 실험대. y 가 실험대 윗면 */
  const lab = ({ c, w, h }, y) => { c.fillStyle = '#CDEDEA'; c.fillRect(0, 0, w, h); c.fillStyle = '#B4DDD8'; c.fillRect(0, y, w, h - y); c.fillStyle = '#96C9C3'; c.fillRect(0, y, w, 3); };
  /* 시간 자. y 는 자의 윗변이자 그래프의 가로축, win 은 되풀이해서 보여 주는 구간 */
  const ruler = (c, X, y, z, win) => {
    const a = X(0), b = X(TEND), h = 27 * z;
    Props.rect(c, a - 20, y, b - a + 48, h, [3, 3, 9, 9], PAPER);
    if (win) { c.fillStyle = '#A9DDD6'; c.fillRect(X(win[0]), y + 1.5, X(win[1]) - X(win[0]), h - 3); }
    c.strokeStyle = LINE; c.lineWidth = 1.2; c.beginPath();
    for (let t = 0; t <= TEND; t += 2) { c.moveTo(X(t), y); c.lineTo(X(t), y + (t % 10 ? 4 : 8) * z); }
    c.stroke();
    for (let t = 0; t <= TEND; t += 10) Art.text(c, t === TEND ? '60 h' : String(t), X(t), y + 18 * z, { size: 13 * z, col: PAL.ink });
  };
  /* 모눈종이. grid 에는 가로줄만, ticks 에는 숫자까지 넣는다 */
  const sheet = (c, { x0, x1, y0, ax, z }, Y, grid, ticks) => {
    Props.rect(c, x0 - 35, 5, x1 - x0 + 57, ax, 14, PAPER);
    c.strokeStyle = '#DFEAE8'; c.lineWidth = 1; c.beginPath(); for (const v of grid) { c.moveTo(x0, Y(v)); c.lineTo(x1, Y(v)); } c.stroke();
    let above = -99; for (const v of [...ticks].reverse()) if (Y(v) - above > 12.5) { above = Y(v); Art.text(c, String(v), x0 - 6, above, { size: 13, col: MUTE, align: 'right', w: 500 }); }   // 글자가 붙으면 아래쪽을 뺀다
    Art.text(c, '농도 (mg/L)', x0 - 26, y0 - 19 * z, { size: 13, col: MUTE, align: 'left' });
  };
  const curve = (c, X, Y, data, col, upto = TEND) => { c.beginPath(); for (const [t, v] of data) { if (t > upto) break; c.lineTo(X(t), Y(v)); } c.strokeStyle = col; c.lineWidth = 3; c.lineJoin = c.lineCap = 'round'; c.stroke(); };
  const dot = (c, x, y, r, col) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = col; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke(); };
  const plumb = (c, x, y0, y1, col = '#0B2F3580') => { c.save(); c.strokeStyle = col; c.lineWidth = 1.5; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y1); c.stroke(); c.restore(); };
  /* 단계 이름 띠 한 줄. 칸이 좁으면 짧은 이름을 쓴다. 강조한 칸은 이름이 들어갈 만큼 넓혀 맨 위에 그린다 */
  const strip = (c, X, y, row, z) => [...row].sort((p, q) => !!p.on - !!q.on).forEach(b => {
    const size = 13 * z, need = t => t.length * size * .93, x0 = X(b.x0), w0 = X(Math.min(b.x1, TEND)) - x0 - 2, w = b.on && b.short ? Math.max(w0, need(b.short) + 5) : w0, x = x0 - (w - w0) / 2, name = [b.label, b.short].find(t => t && need(t) <= w);
    Props.rect(c, x, y, w, 23 * z, 6, b.on ? PAL.ink : '#DCEBE8', null);
    if (name) Art.text(c, name, x + w / 2, y + 11.5 * z, { size, col: b.on ? '#fff' : PAL.ink });
  });
  /* 그 시각 모노의 표정. s = Batch().state(t), q(0~1)는 모노마다 다른 값 */
  const moodAt = (s, q) => (s.a < .5 ? 'think' : s.S < 1.2 ? 'starve' : q < s.S / (KIN.Ks + s.S) ? 'chew' : 'hungry');
  /* 갈라지는 모노 뒤에 까는 빛. k 는 갈라진 정도 0~1 */
  const glow = (c, x, y, L, k) => { if (!(k > 0)) return; c.save(); c.globalAlpha *= .8 * k; c.fillStyle = '#FFF0B0'; c.beginPath(); c.ellipse(x, y, L * .86, L * .66, 0, 0, TAU); c.fill(); c.restore(); };

  /* ----------------------------------------------------------
     2-3 지금 멈춰
     그래프를 가린 채 그림만 보고 깃발 넷을 꽂는다.
     플라스크에서 갈라지는 수는 dX/dt 를, 늘 세 마리만 비추는 돋보기에서 갈라지는 빈도는 한 마리의 속도(μ − b)를 따른다.
     ---------------------------------------------------------- */
  /* why: [보기, 고른 뒤의 설명], ok 는 맞는 이유의 번호 */
  const FLAGS = [
    { t: '적응이 끝나는 때', see: '머리 위 톱니바퀴는 효소를 만드는 중이라는 표시예요. 톱니바퀴가 사라지는 때를 찾아요.', ask: '모노가 이때부터 먹기 시작한 까닭은?', ok: 1,
      why: [['먹이가 새로 들어와서', '먹이는 처음에 한 번만 넣었어요. 그 먹이에 맞는 효소를 이제 갖춘 거예요.'], ['먹이에 맞는 효소를 갖춰서', '효소를 갖춰야 먹고 갈라질 수 있어요.'], ['식구가 많이 늘어서', '이때까지 식구는 두 배도 되지 않았어요. 먹이에 맞는 효소를 갖춘 거예요.']] },
    { t: '한 마리가 가장 빨리 크는 때', see: '돋보기 속 세 마리가 가장 자주 갈라지는 때를 찾아요. 갈라질 때마다 기록지에 한 줄씩 찍혀요.', ask: '한 마리가 이때 가장 빨리 크는 까닭은?', ok: 2,
      why: [['식구가 많아져서', '식구 수는 한 마리의 속도를 바꾸지 않아요. 적응과 먹이가 정해요.'], ['먹이가 가장 많은 때라서', '먹이는 맨 처음에 가장 많아요. 그때는 효소가 모자라 느렸어요.'], ['적응을 마쳤고 먹이도 넉넉해서', '적응과 먹이가 함께 갖춰진 때가 가장 빨라요.']] },
    { t: '플라스크 전체가 가장 빨리 느는 때', see: '이번에는 플라스크 전체를 봐요. 갈라지는 모노가 가장 많아서 기록지가 가장 촘촘한 때를 찾아요.', ask: '플라스크 전체가 이때 가장 빨리 느는 까닭은?', ok: 1,
      why: [['한 마리가 가장 빨라서', '한 마리가 가장 빠른 때는 몇 시간 앞이에요. 그 뒤로 식구가 더 늘었어요.'], ['한 마리의 속도 × 식구 수(μ × X)가 가장 커서', '한 마리는 조금 느려졌지만 식구가 훨씬 많아요.'], ['먹이가 가장 많아서', '이때 먹이는 처음의 30%쯤만 남았어요. 먹는 식구가 많아서 빠른 거예요.']] },
    { t: '처리장이 붙잡고 싶은 때', see: '먹이는 거의 없는데 모노는 아직 자라는 때예요. 남은 먹이와 모노의 모습을 함께 봐요.', ask: '처리장이 이때를 붙잡고 싶은 까닭은?', ok: 0,
      why: [['물에 남은 먹이가 적고, 모노가 엉겨 잘 가라앉아서', '방류수가 깨끗하고 침전지에서 모노를 되찾기 쉬워요.'], ['식구가 가장 빨리 늘어서', '가장 빨리 느는 때는 ③이에요. 그때는 먹이가 아직 많이 남아 있어요.'], ['모노가 더는 자라지 않아서', '아직 자라고 있어요. 자라기를 멈추는 때는 이 구간이 끝나는 곳이에요.']] },
  ];
  const PHASE = { 지체기: '지체기는 적응하느라 거의 늘지 않는 때예요.', 지수성장기: '지수성장기는 거의 일정한 빠르기로 두 배씩 늘어나는 때예요.', 정체기: '정체기는 태어나는 수와 사라지는 수가 비슷해서 거의 그대로인 때예요.', 사멸기: '사멸기는 먹이가 떨어져 식구가 줄어드는 때예요.' };
  const ROUND = [[{}, ''], [{ T: 25 }, '이번 플라스크는 25 ℃예요. 모노의 시간이 더 빨리 흘러요.'], [{ X0: 6 }, '이번 플라스크에는 씨앗을 세 배 넣었어요.']];
  /* 정답 구간 [시작, 끝, 절반 점수를 주는 앞뒤 여유]. ②와 ③은 빠르기가 최고의 95% 이상인 때 */
  const goalsOf = B => {
    const high = a => { const lim = .95 * Math.max(...a), on = a.map((v, i) => i).filter(i => a[i] >= lim); return [B.t[on[0]], B.t[on[on.length - 1]]]; };
    return [[B.m.lag - 1.5, B.m.lag + 1.5, 2.5], [...high(B.d.map((d, i) => d / B.X[i])), 3], [...high(B.d), 3], [B.t[B.S.findIndex(s => s <= KIN.Ks)], B.m.peak, 2]];
  };

  /* 되풀이 보기: 다이얼을 움직이는 동안은 그 시각을 바로 따라가고, 멈추면 앞뒤 1시간 반을 1초에 1시간씩 되풀이한다.
     t 보여 줄 시각, mid 가운데 시각, run 이번에 흐른 시간(h), jump 처음으로 돌아간 순간, fade 앞 그림이 남은 정도 */
  const Loop = () => {
    const HALF = 1.5; let mid = 0, u = 0, rest = 0, fade = 0, seen = false;
    return (dial, g) => {
      const lo = Math.max(-HALF, -mid), hi = Math.min(HALF, TEND - mid); let run = 0, jump = false;
      if (Math.abs(dial - mid) > .02) { const f = toward(g, 14); mid += (dial - mid) * f; u -= u * f; rest = fade = 0; seen = false; }
      else {
        rest += g.dt; fade = Math.max(0, fade - g.dt / .5);
        if (rest > .35 && !(g.calm && seen)) {                                // 움직임 줄이기에서는 멈출 때마다 한 번만 보여 준다
          if (g.calm && u === 0) u = lo;
          if (u >= hi) { seen = true; u = g.calm ? 0 : lo; jump = !g.calm; fade = +jump; } else { run = Math.min(g.dt, hi - u); u += run; }
        }
      }
      return { t: mid + u, mid, run, jump, fade };
    };
  };

  /* 돋보기: 언제나 모노 세 마리만 비춘다. 몸이 두 배로 길어지면 갈라지고, 새로 난 모노는 밖으로 나간다. 이번에 갈라진 수를 돌려준다 */
  const Lens = () => {
    const R = Rng(11), cell = [[-.3, -.42, -.12], [.27, .02, .16], [-.22, .47, -.05]].map(([u, v, a], i) => ({ u, v, a, p: i / 3, slide: 0, q: [.2, .55, .85][i] })), out = [];
    const food = Array.from({ length: 13 }, () => ({ x: R.range(-1, 1), y: R.range(-1, 1), w: R.range(.3, .8), a: R() * 6 }));
    return (g, { x, y, r }, s, run, hot) => {
      const c = g.c, T = g.calm ? 1 : g.t, L0 = r * .46, net = Math.max(0, s.d / s.X), busy = clamp(net / .06, 0, 1); let born = 0;   // busy: 거의 자라지 않는 때에는 갈라지는 모습도 그리지 않는다
      /* p 는 자란 정도 0~1. 갓 태어난 몸길이가 L0 이고 두 배가 되면 갈라진다 */
      const mono = (px, py, p, a, q) => { const L = L0 * (1 + p), split = busy * clamp((p - .55) / .45, 0, 1); glow(c, px, py, L * .8, split); Art.mono(c, px, py, L, { mood: moodAt(s, (q + T * .13) % 1), a, t: g.calm ? .5 : g.t + q * 9, split, fat: L0 * 1.35 / L }); };
      const gear = (gx, gy, z, a) => { c.save(); c.translate(gx, gy); c.rotate(a); c.globalAlpha = 1 - s.a * 1.2; c.fillStyle = '#FFE9A8'; c.strokeStyle = '#8A5200'; c.lineWidth = Math.max(1.3, z * .16); c.beginPath(); for (let i = 0; i < 16; i++) { const d = i % 4 < 2 ? z : z * .72, A = i / 16 * TAU; c.lineTo(Math.cos(A) * d, Math.sin(A) * d); } c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.arc(0, 0, z * .3, 0, TAU); c.fillStyle = '#8A5200'; c.fill(); c.restore(); };
      c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip();
      const b = c.createLinearGradient(0, y - r, 0, y + r); b.addColorStop(0, '#4DB9BA'); b.addColorStop(1, '#176E79'); c.fillStyle = b; c.fillRect(x - r, y - r, r * 2, r * 2);
      food.forEach((f, i) => { const k = clamp(s.S / 100 * food.length - i, 0, 1); if (k > 0) Art.food(c, x + (f.x * .92 + Math.sin(T * f.w + f.a) * .06) * r, y + (f.y * .92 + Math.cos(T * f.w * .8 + f.a) * .06) * r, r * .075 * (.5 + .5 * k), f.a + T * .2, .95); });
      for (const o of out) { o.k += g.dt / 1.6; mono(x + (o.x + o.dx * o.k * o.k * 2.2) * r, y + (o.y + o.dy * o.k * o.k * 2.2) * r, 0, o.a, o.q); }
      while (out.length && out[0].k > 1) out.shift();
      for (const e of cell) {
        e.p += run * net / Math.LN2; e.slide = Math.max(0, e.slide - g.dt / .8);
        if (e.p >= 1) { born++; e.p -= 1; e.slide = 1; const d = L0 / r * .5; if (!g.calm) out.push({ x: e.u - Math.cos(e.a) * d, y: e.v - Math.sin(e.a) * d, dx: e.u < 0 ? -1 : 1, dy: e.v * .6, a: e.a, q: e.q, k: 0 }); }
        const d = ease(e.slide) * L0 * .5, px = x + e.u * r + Math.cos(e.a) * d + Math.sin(T * .9 + e.q * 9) * r * .015, py = y + e.v * r + Math.sin(e.a) * d;
        mono(px, py, e.p, e.a, e.q); if (s.a < .5) gear(px + L0 * .62, py - L0 * .62, L0 * .24, T * 1.4 + e.q * 9);
      }
      c.restore();
      c.save(); c.lineCap = 'round'; const k = Math.SQRT1_2 * r; c.strokeStyle = LINE; c.lineWidth = r * .17; c.beginPath(); c.moveTo(x + k * 1.1, y + k * 1.1); c.lineTo(x + k * 1.42, y + k * 1.42); c.stroke();
      c.lineWidth = r * .1; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); c.strokeStyle = hot ? '#FFC233' : PAPER; c.lineWidth = r * .045; c.stroke(); c.restore();
      return born;
    };
  };

  /* 기록지: 모노가 갈라질 때마다 한 줄씩 찍힌다. 윗줄은 돋보기, 아랫줄은 플라스크. 촘촘할수록 자주 갈라진 것이다 */
  const Tape = () => {
    let now = 0; const marks = [[], []], stops = [], lamp = [0, 0];
    return {
      stop(t) { const last = stops[stops.length - 1]; if (last && now - last.at < .4) last.t = t; else stops.push({ at: now, t }); },
      run(h, born) { born.forEach((n, i) => { for (let j = 0; j < n; j++) marks[i].push(now + h * (j + 1) / n); if (n) lamp[i] = 1; }); now += h; },
      /* b = {x, y, w, z, span: 종이에 보이는 시간}, hot 은 지금 눈여겨볼 줄 */
      draw(g, { x, y, w, z, span }, hot) {
        const { c } = g, rh = 25 * z, left = x + 24 * z, right = x + w - 13 * z, X = at => right - (now - at) * (right - left) / span, old = now - span;
        for (const L of [...marks, stops]) while (L.length > 1 && (L[1].at ?? L[0]) < old) L.shift();
        Art.text(c, '갈라질 때마다 한 줄', x, y - 8 - 6 * z, { size: 13 * Math.max(1, z), col: PAL.ink, align: 'left' });
        Props.rect(c, x, y, w, rh * 2, 7, PAPER);
        c.save(); c.beginPath(); c.roundRect(x, y, w, rh * 2, 7); c.clip(); c.fillStyle = '#FFEDBF'; c.fillRect(x, y + hot * rh, w, rh);
        c.beginPath(); c.rect(left, y, right - left, rh * 2); c.clip();
        marks.forEach((L, i) => { c.strokeStyle = KIND.X; c.lineWidth = i ? 1.7 : 3; c.beginPath(); for (const at of L) { c.moveTo(X(at), y + rh * (i + .2)); c.lineTo(X(at), y + rh * (i + .8)); } c.stroke(); });
        c.strokeStyle = LINE; c.lineWidth = 1.5; for (const s of stops) if (s.at > old) { c.beginPath(); c.moveTo(X(s.at), y); c.lineTo(X(s.at), y + rh * 2); c.stroke(); }
        c.restore();
        c.strokeStyle = '#0B2F3530'; c.lineWidth = 1; c.beginPath(); c.moveTo(x + 2, y + rh); c.lineTo(right, y + rh); c.stroke();
        Props.rect(c, right, y - 3, 13 * z, rh * 2 + 6, 4, LINE, null);
        [0, 1].forEach(i => { lamp[i] = Math.max(0, lamp[i] - g.dt * 4); c.beginPath(); c.arc(right + 6.5 * z, y + rh * (i + .5), 3.6 * z, 0, TAU); c.fillStyle = lamp[i] > .1 ? '#FFC233' : '#3E6B73'; c.fill(); });
        c.save(); c.strokeStyle = LINE; c.lineWidth = 1.8; c.lineCap = c.lineJoin = 'round'; const ix = x + 12 * z, r = 4.6 * z;
        c.beginPath(); c.arc(ix - r * .2, y + rh * .46, r, 0, TAU); c.moveTo(ix + r * .5, y + rh * .46 + r * .75); c.lineTo(ix + r * 1.3, y + rh * .46 + r * 1.5); c.stroke();
        const fy = y + rh * 1.5; c.beginPath(); c.moveTo(ix - r * .4, fy - r * 1.4); c.lineTo(ix - r * .4, fy - r * .3); c.lineTo(ix - r * 1.3, fy + r * 1.3); c.lineTo(ix + r * 1.3, fy + r * 1.3); c.lineTo(ix + r * .4, fy - r * .3); c.lineTo(ix + r * .4, fy - r * 1.4); c.moveTo(ix - r * .8, fy - r * 1.4); c.lineTo(ix + r * .8, fy - r * 1.4); c.stroke(); c.restore();
        stops.forEach((s, i) => { const a = Math.max(left, X(s.at)), e = i + 1 < stops.length ? X(stops[i + 1].at) : right; if (e - a > 32) Art.text(c, `${s.t} h`, a + 1, y + rh * 2 + 10, { size: 13, col: PAL.ink, align: 'left' }); });
      },
    };
  };
  /* 깃발. (x, y) 는 깃대 밑, len 은 깃대 길이 */
  const flag = (c, x, y, len, n, z, o = {}) => {
    const s = o.flip ? -1 : 1, w = 25 * z, h = 18 * z, top = y - len;
    c.save(); c.globalAlpha *= o.alpha ?? 1; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = LINE; c.lineWidth = 2.4;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x, top); c.stroke();
    c.beginPath(); c.moveTo(x, top); c.lineTo(x + s * w, top + 1); c.lineTo(x + s * (w - 6 * z), top + h / 2); c.lineTo(x + s * w, top + h - 1); c.lineTo(x, top + h); c.closePath(); c.fillStyle = o.fill || PAL.ink; c.fill(); c.stroke();
    Art.text(c, String(n + 1), x + s * w * .4, top + h / 2, { size: 13 * z, w: 700, col: o.col || '#fff' }); c.restore();
  };
  /* 벽시계. 12시간에 한 바퀴 돌고, win 은 되풀이해서 보여 주는 구간 */
  const clock = (c, x, y, r, t, win) => {
    const turn = h => h / 12 * TAU, hand = (a, from, to) => { c.beginPath(); c.moveTo(Math.sin(a) * r * from, -Math.cos(a) * r * from); c.lineTo(Math.sin(a) * r * to, -Math.cos(a) * r * to); c.stroke(); };
    c.save(); c.translate(x, y); c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = PAPER; c.fill();
    c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r, turn(win[0]) - Math.PI / 2, turn(win[1]) - Math.PI / 2); c.closePath(); c.fillStyle = '#A9DDD6'; c.fill();
    c.strokeStyle = LINE; c.lineWidth = 2; for (let i = 0; i < 12; i++) hand(turn(i), i % 3 ? .78 : .66, .84);
    c.lineWidth = Math.max(3, r * .1); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke();
    c.strokeStyle = PAL.X; hand(turn(t), 0, .58); c.beginPath(); c.arc(0, 0, r * .1, 0, TAU); c.fillStyle = LINE; c.fill(); c.restore();
    Art.text(c, `${Math.floor(t / 24) + 1}일째`, x, y + r + 16, { size: Math.max(13, r * .32), col: PAL.ink });
  };
  /* 아직 꽂지 않은 깃발이 꽂혀 있는 시험관대 */
  const rack = (c, { x, y, d }, z) => { for (const dy of [30, 6]) Props.rect(c, x - d * .6, y - dy * z, d * 4.2, 8 * z, 3, PAPER, LINE, 2); c.fillStyle = LINE; for (const k of [-.45, 3.45]) c.fillRect(x + k * d - 2, y - 24 * z, 4, 20 * z); };

  const stop = (root, id) => {
    /* mode: find 자리 찾기, why 이유 고르기, full 다 꽂음, graph 결과, name 이름 붙이기, done 마무리 */
    let round = 0, B, m, goal, K, opt = {}, lineS, lineX, at, why, mode, k, dial = 0, named = 0, open = 0, drawn = 0, was = 0, heard = -1;
    const loop = Loop(), lens = Lens(), tape = Tape(), seat = NUM.map(() => null), snap = el('canvas');
    const start = n => { round = n % ROUND.length; B = Batch(ROUND[round][0]); m = B.m; goal = goalsOf(B); lineS = B.line('S'); lineX = B.line('X'); at = []; why = []; mode = 'find'; k = named = open = drawn = 0; };
    start(0);

    /* 채점: 자리 2점(여유 안이면 1점) + 이유 1점 */
    const judge = i => { const [a, b, half] = goal[i], t = at[i]; if (t == null) return null; const d = t < a ? t - a : t > b ? t - b : 0; return { d, spot: !d ? 2 : Math.abs(d) <= half ? 1 : 0, why: why[i] === FLAGS[i].ok ? 1 : 0 }; };
    const score = () => NUM.reduce((s, _, i) => { const r = judge(i); return s + (r ? r.spot + r.why : 0); }, 0);

    /* 조작부 */
    const h2 = el('h2', {}), view = el('div', { class: 'predict' }), names = Rng(3).shuffle(Object.keys(PHASE));
    const sl = Slider({ label: '시간', unit: '시간째', min: 0, max: TEND, step: 1, value: 0 }, v => { dial = v; });
    const tabs = NUM.map((n, i) => el('button', { type: 'button', onclick() { k = i; mode = 'find'; if (at[i] != null) sl.set(at[i]); turn(); } }));
    const tabBox = el('div', { class: 'seg', role: 'group', 'aria-label': '깃발 고르기' }, tabs);
    const turn = () => { paint(); glide(tabBox.hidden ? h2 : tabBox, 'nearest'); };   // 할 일이 바뀌면 조작부의 맨 위부터 보이게 한다
    const go = (to, then) => () => { mode = to; then?.(); turn(); };
    const again = n => () => { start(n); sl.set(0); below.hidden = true; turn(); };   // 앞 판의 그래프와 식은 새 판이 끝날 때까지 접어 둔다
    const next = () => { const i = NUM.findIndex((_, j) => why[j] == null); if (i < 0) mode = 'full'; else { k = i; mode = at[i] == null ? 'find' : 'why'; } };
    const reveal = () => { below.hidden = false; tell(); sl.set(Math.round(m.one)); };
    const resultRow = (f, i) => {
      const r = judge(i), [a, b] = goal[i], off = r && Math.round(Math.abs(r.d));
      const where = !r ? `정답은 ${nf(a, 1)}~${nf(b, 1)} h예요.` : !r.d ? '정답 구간 안에 꽂았어요.' : `${off ? off + '시간' : '조금'} ${r.d < 0 ? '일렀어요' : '늦었어요'}.`;
      const reason = !r ? f.why[f.ok][1] : r.why ? (r.d ? '이유는 맞았어요.' : '이유도 맞았어요.') : '이유는 달라요. ' + f.why[why[i]][1];
      return el('button', { type: 'button', class: 'g2b-row ' + (r ? ['no', 'half', 'ok'][r.spot] : 'ok'), onclick: () => sl.set(Math.round((a + b) / 2)) }, el('i', { text: i + 1 }), el('span', {}, el('b', { text: f.t }), el('small', { text: where + ' ' + reason })));
    };
    const nameKeys = () => {
      const fb = Fb(), row = phaseStrips(m, TEND)[0];
      return [el('div', { class: 'g2b-names' }, names.map(n => {
        const b = Btn(n, () => { if (n === row[named].label) { if (++named === row.length) mode = 'done'; turn(); } else { b.disabled = true; fb.no(PHASE[n]); } });
        b.disabled = row.slice(0, named).some(x => x.label === n); return b;
      })), fb];
    };
    const TITLE = { why: '왜 이때일까요?', full: '깃발 넷을 다 꽂았어요', graph: '가려 두었던 그래프', name: '단계 이름을 붙여요', done: '활성슬러지가 일하는 자리' };
    const VIEW = {
      find: f => [el('p', { class: 'lead', text: f.see }), sl,
        el('div', { class: 'row' }, Btn('−1시간', () => sl.set(dial - 1)), Btn('+1시간', () => sl.set(dial + 1)), Btn(`${NUM[k]} 여기에 꽂기`, go('why', () => { at[k] = dial; }), 'go')),
        el('p', { class: 'note', text: ROUND[round][1] || '손을 떼면 그 시각의 앞뒤 1시간 반을 되풀이해서 보여 줘요.' }),
        el('div', { class: 'pred' }, el('button', { type: 'button', class: 'skip', text: '게임은 건너뛰고 그래프 보기', onclick: go('graph', () => { at = []; why = []; reveal(); }) }))],
      why: f => [el('div', { class: 'pred' }, el('p', { class: 'stem', text: `${NUM[k]} ${f.ask}` }), f.why.map(([t], i) => Btn(t, () => { why[k] = i; next(); turn(); })), el('button', { type: 'button', class: 'skip', text: '자리를 다시 찾아볼래요', onclick: go('find') }))],
      full: () => [el('p', { class: 'lead', text: '고치고 싶은 깃발은 위의 번호를 눌러 다시 꽂을 수 있어요.' }), Btn('그래프 열기', go('graph', reveal), 'go')],
      graph: () => [el('p', { class: 'note', text: '줄을 누르면 정답인 때의 플라스크를 보여 줘요.' }), el('div', { class: 'g2b-rows' }, FLAGS.map(resultRow)), say,
        el('div', { class: 'row' }, Btn('단계 이름 붙이기', go('name'), 'go'), Btn('다시 꽂기', again(round)))],
      name: () => [el('p', { class: 'lead', text: '그래프 위의 짙은 칸은 어떤 단계일까요?' }), nameKeys()],
      done: () => [el('p', { class: 'lead', html: `④가 선 자리의 이름은 <b>감쇠증식기</b>예요. 지수성장기의 끝자락에서 정체기로 넘어가는 길목이에요. 플라스크에서는 ${Math.round(m.peak - m.fast)}시간이면 지나가요.` }),
        Been(id) ? null : Btn('모노의 착각 고쳐 주기', () => glide(fix.root, 'center'), 'go'),
        el('a', { class: Been(id) ? 'btn go' : 'btn', href: '#plant-2', text: '처리장은 이 순간을 어떻게 붙잡을까요?' }), Btn('다른 플라스크로 한 판 더', again(round + 1))],
    };
    const paint = () => {
      const had = view.contains(document.activeElement);
      h2.textContent = mode === 'find' ? `${NUM[k]} ${FLAGS[k].t}` : mode === 'graph' && at.length ? `12점 만점에 ${score()}점` : TITLE[mode];
      tabs.forEach((b, i) => { b.textContent = NUM[i] + (at[i] != null ? ` ${at[i]} h` : ''); b.setAttribute('aria-pressed', String(i === k && mode !== 'full')); b.setAttribute('aria-label', `깃발 ${i + 1} ${FLAGS[i].t}${at[i] != null ? `, ${at[i]}시간에 꽂음` : ''}`); });
      tabBox.hidden = !['find', 'why', 'full'].includes(mode);
      view.replaceChildren(); add(view, VIEW[mode](FLAGS[k]));
      if (had) $('button:not([disabled]),a', view)?.focus({ preventScroll: true });
    };

    /* 아래쪽: 그래프를 연 뒤에 보인다 */
    const say = Say('wow', ''), eq = EqCard('두 때를 나란히 재 보면', ['플라스크 전체가 느는 속도 = 한 마리가 크는 속도 × 식구 수', '', ''], 'μ − b는 내생호흡으로 줄어든 몫을 뺀 순 비성장률이에요.');
    const speeds = Chart({ title: '한 마리의 속도와 플라스크 전체의 속도', h: 230, x: { min: 0, max: TEND, label: '시간 (h)', short: 't' }, y: { min: 0, max: 110, ticks: [0, 50, 100], label: '가장 빠를 때를 100으로 본 속도 (%)' } });
    const tell = () => {
      const net = t => B.at('d', t) / B.at('X', t), pc = (f, top) => B.t.map((t, i) => [t, 100 * Math.max(0, f(i)) / top]).filter(([t], i) => t <= TEND && i % 10 === 0);
      say.set('wow', `②와 ③은 ${nf(m.fast - m.one, 1)}시간이나 떨어져 있어요. ③에서 한 마리의 속도는 최고의 ${Math.round(net(m.fast) / m.munet * 20) * 5}%쯤으로 떨어졌지만, 그사이 식구가 ${nf(B.at('X', m.fast) / B.at('X', m.one), 1)}배로 늘었어요.`);
      eq.set(null, ...[m.one, m.fast].map((t, i) => `${NUM[i + 1]} (μ − b) × X = [N:${nf(net(t), 3)} h⁻¹] × [X:${nf(B.at('X', t), 1)} mg/L] = [R:${nf(B.at('d', t), 1)} mg/L·h]`));
      speeds.set({ series: [{ name: '② 한 마리', kind: 'N', dash: '7 6', data: pc(i => B.d[i] / B.X[i], m.munet), at: m.lag - 1, dy: -8, anchor: 'end' }, { name: '③ 플라스크 전체', kind: 'X', data: pc(i => B.d[i], B.at('d', m.fast)), at: m.fast + 2.2, dy: 4 }], refs: [{ x: m.one }, { x: m.fast }] });
    };
    const fix = Fix(id, {
      say: '식구가 가장 빨리 늘 때 내가 가장 빨리 크고 있지!',
      opts: [
        { t: '맞는 말이에요. 두 때는 언제나 같아요.', why: '속도 그래프에서 두 산의 꼭대기를 비교해 보세요. 한 마리의 꼭대기가 먼저 와요.' },
        { t: '그때 한 마리의 속도는 이미 줄기 시작했어요. 식구가 많아서 플라스크 전체가 빠른 거예요.', ok: true, why: '전체가 느는 속도는 한 마리의 속도에 식구 수를 곱한 값이에요.' },
        { t: '식구가 가장 빨리 늘 때는 먹이가 가장 많은 때예요.', why: '먹이는 맨 처음에 가장 많아요. 그때는 식구가 적고 적응도 덜 돼서 거의 늘지 않아요.' },
      ],
      key: '식구가 가장 빨리 늘 때, 한 마리는 이미 느려져 있어요.',
    });
    const below = el('div', { class: 'cols' },
      el('div', { class: 'stack' }, el('div', { class: 'card' }, el('p', { class: 'g2b-legend' }, el('span', {}, '② 한 마리 ', Per('g')), el('span', {}, '③ 플라스크 전체 ', Per('m3'))), speeds), eq),
      el('div', { class: 'stack' }, fix,
        More('처리장 이야기', '<p>먹이가 넉넉하면 모노는 흩어져 살아요. 빨리 자라지만 가라앉지 않고, 물에도 먹이가 많이 남아요. 먹이가 거의 떨어지면 서로 엉겨서 플록이 돼요.</p><p>그래서 처리장은 ③과 X가 최대인 때 사이를 골라 운전해요.</p>'),
        More('비유는 여기까지', '<p>세균에게 표정이나 톱니바퀴는 없어요. 지체기의 세균은 새 먹이에 맞는 효소와 운반 단백질을 만들고 있어요.</p><p>돋보기 속 모노가 갈라지는 빈도는 그 시각의 순 비성장률로, 플라스크 속 모노가 갈라지는 수는 농도가 느는 속도로 그렸어요.</p>')));
    fix.root.addEventListener('click', () => { if (mode === 'done' && Been(id)) paint(); });   // 별을 받으면 조작부의 버튼도 다음 할 일로 바꾼다
    below.hidden = !Been(id); tell();
    const sc = Scene(root, { h: 380, hd: 'max(460px,calc(100vh - var(--head,118px)))', panel: [tabBox, h2, view], below: [below, Drill('phase', 'phase-data')] });
    sc.wrap.classList.add('g2b-stop'); paint();

    /* 무대 배치. 넓은 화면과 휴대폰의 차이는 여기에만 있다 */
    let P = null;
    const plan = (W, H) => {
      const small = W < 620 || H < 480, z = small ? 1 : 1.25, ax = H - 27 * z - 8, x0 = small ? 40 : 66, x1 = W - (small ? 34 : 46), base = ax - 40 * z, X = t => lerp(x0, x1, t / TEND);
      const y0 = small ? 84 : 116, Y = v => lerp(ax, y0, v / 100), r = W < 560 ? 57 : Math.min(H * .19, W * .15), h = Math.min(base - 26 * z, W * .68), hs = Math.min(Y(49) - y0 - 8, (x1 - X(37)) / .88), lx = W - r - 14 * z, d = 24 * z, side = W - (small ? 134 : 270);
      K = Props.culture(B, opt = { per: small ? 1 : 2 });
      return { W, H, B, small, z, ax, x0, x1, X, y0, Y, base, big: { x: W * .37, y: base, h }, tiny: { x: x1 - hs * .45, y: Y(49), h: hs }, lens: { x: lx, y: r + 14 * z, r }, tape: { x: side, y: r * 2 + (small ? 60 : 94), w: W - side - (small ? 10 : 12), z: small ? .8 : 1.3, span: small ? 8 : 11 }, rack: { x: W - d * 4.4 - (small && W > 560 ? 156 : 0), y: base + 3, d } };
    };
    /* 깃대 길이. 가까이 꽂은 깃발은 뒤의 것을 더 길게 해서 숫자가 가리지 않게 한다 */
    const poles = graph => { const put = [], near = (graph ? 30 : 14) * P.z; return NUM.map((_, i) => { if (at[i] == null) return 0; const x = P.X(at[i]); let len = graph ? P.ax - P.Y(B.at('X', at[i])) + 30 * P.z : 34 * P.z; while (put.some(([a, l]) => Math.abs(a - x) < near && Math.abs(l - len) < 22 * P.z)) len += 6; put.push([x, len]); return len; }); };
    const flags = (g, graph) => {
      const c = g.c, len = poles(graph), f = toward(g, 9);
      NUM.map((_, i) => i).sort((p, q) => len[q] - len[p]).forEach(i => {          // 긴 깃대부터 그려서 짧은 깃발이 앞에 온다
        const put = at[i] != null, now = i === k && mode === 'find', to = put ? [P.X(at[i]), P.ax, len[i]] : [P.rack.x + i * P.rack.d, P.rack.y - 6 * P.z, (now ? 61 : 50) * P.z];
        const [x, y, l] = seat[i] = seat[i] ? seat[i].map((v, j) => v + (to[j] - v) * f) : to, r = graph && drawn === 1 ? judge(i) : null;
        if (!put && (graph || ((P.small || P.H < 570) && (k === 1 || k === 2)))) return;
        flag(c, x, y, l, i, P.z, { alpha: put || now ? 1 : .75, flip: put && at[i] > 55, fill: r ? [BAD, '#fff', GOOD][r.spot] : null, col: r && r.spot === 1 ? GOOD : null });
      });
    };
    /* 플라스크 속을 그린다. culture 는 어느 모노가 갈라지는지 알려 주지 않아서, 그리는 동안만 Art.crowd 를 감싸 빛을 더한다 */
    const drawCulture = (g, F, t) => { const crowd = Art.crowd; Art.crowd = (c, x, y, L, o = {}) => { glow(c, x, y, L, o.split); crowd(c, x, y, L, o); }; try { K.draw(g, F, t); } finally { Art.crowd = crowd; } };

    /* 결과 그래프: 모눈종이가 올라오고 곡선이 그려진 뒤 정답 구간이 켜진다 */
    const paper = (g, e, v) => {
      const { c } = g, { X, Y, ax, x0, y0, z, small } = P, show = clamp((drawn - .8) * 5, 0, 1), upto = drawn * TEND;
      c.save(); c.globalAlpha = e; c.translate(0, (1 - e) * 40);
      sheet(c, P, Y, [25, 50, 75, 100], [50, 100]);
      goal.forEach(([a, b], i) => { const mid = (X(a) + X(b)) / 2, hot = mode === 'done' && i === 3; c.save(); c.globalAlpha = e * show; c.fillStyle = hot ? '#9ADBC0' : '#D3EEE0'; c.fillRect(X(a), y0 - 6, X(b) - X(a) - 1, ax - y0 + 6); c.beginPath(); c.arc(mid, y0 - 12, small ? 8.2 : 12, 0, TAU); c.fillStyle = GOOD; c.fill(); Art.text(c, String(i + 1), mid, y0 - 12, { size: 13 * z, w: 700 }); c.restore(); });
      curve(c, X, Y, lineS, KIND.S, upto); curve(c, X, Y, lineX, KIND.X, upto);
      const nm = (t, x, y) => { c.save(); c.lineWidth = 4; c.strokeStyle = '#fff'; c.lineJoin = 'round'; c.font = `700 ${14 * z}px ${FONT}`; c.textBaseline = 'middle'; c.strokeText(t, x, y); c.fillStyle = PAL.ink; c.fillText(t, x, y); c.restore(); };
      if (drawn > .2) nm('먹이 S', X(2), Y(100) + 17 * z); if (drawn > .8) nm('모노 X', X(46), Y(B.at('X', 46)) + 17 * z);
      if (drawn === 1) { plumb(c, X(v.t), y0, ax); dot(c, X(v.t), Y(B.at('S', v.t)), 5.5, KIND.S); dot(c, X(v.t), Y(B.at('X', v.t)), 5.5, KIND.X); }
      if (mode === 'graph') { const y = y0 + 16 * z; c.globalAlpha = e * show; Art.arrow(c, X(m.one), y, X(m.fast), y, { w: 3, col: PAL.ink }); Art.text(c, `${nf(m.fast - m.one, 1)}시간 차이`, (X(m.one) + X(m.fast)) / 2, y + 18 * z, { size: 13 * z, bg: '#fff' }); }
      else {
        const [top, low] = phaseStrips(m, TEND), edge = named ? top[named - 1].x1 : 0;
        strip(c, X, 10 * z, top.map((b, i) => ({ ...b, on: mode === 'name' && i === named, label: i < named ? b.label : '?', short: i < named ? b.short : '' })), z);
        strip(c, X, 35 * z, low.filter(b => b.x0 < edge - .1).map(b => ({ ...b, on: mode === 'done' && b.label === '감쇠증식기' })), z);
        if (mode === 'done') {                                                     // ④ 왼쪽에 놓되, 자리가 좁으면 두 줄로 적는다
          const x = x0 + 8, y = Y(60), room = X(goal[3][0]) - x, one = room > 230, w = one ? 200 : 88, size = one ? 17 : 13;
          Art.arrow(c, x + w + 4, y, X(goal[3][0]) - 2, y, { w: 3, col: PAL.ink });
          if (one) Art.text(c, '활성슬러지가 일하는 자리', x, y, { size, bg: '#fff', align: 'left' });
          else { Props.rect(c, x, y - 20, w, 40, 10, '#fff', null); Art.text(c, '활성슬러지가', x + w / 2, y - 8.5, { size, col: PAL.ink }); Art.text(c, '일하는 자리', x + w / 2, y + 8.5, { size, col: PAL.ink }); }
        }
      }
      c.restore();
    };

    let hand = false; const dragTo = x => sl.set(Math.round(clamp((x - P.x0) / (P.x1 - P.x0), 0, 1) * TEND));
    Stage(sc.stagebox, g => {
      const W = sc.free(g), H = g.h, { c, dt } = g; if (!P || P.W !== W || P.H !== H || P.B !== B) P = plan(W, H);
      const { X, ax, z, small } = P, graph = ['graph', 'name', 'done'].includes(mode), v = loop(dial, g), s = B.state(v.t), win = [Math.max(0, v.mid - 1.5), Math.min(TEND, v.mid + 1.5)];
      if (v.jump) { snap.width = g.cv.width; snap.height = g.cv.height; snap.getContext('2d').drawImage(g.cv, 0, 0); }
      open = clamp(open + (graph ? 1 : -1) * (g.calm ? 1 : dt / .8), 0, 1); drawn = open < 1 ? 0 : g.calm ? 1 : Math.min(1, drawn + dt / 1.5);
      const e = ease(open), F = Props.flask(lerp(P.big.x, P.tiny.x, e), lerp(P.big.y, P.tiny.y, e), lerp(P.big.h, P.tiny.h, e), .62);
      opt.L = clamp(.86 * Math.sqrt(.35 * F.h * F.h / K.N), 7, 32);

      lab(g, P.base - 14 * z);
      if (e < 1) { c.save(); c.globalAlpha = 1 - e; clock(c, small ? 46 : 96, small ? 52 : 100, small ? 30 : 52, v.t, win); c.restore(); }
      if (e > 0) paper(g, e, v);
      F.glass(c, g.calm ? 0 : g.t);
      F.clip(c, () => { drawCulture(g, F, v.t); if (v.fade && (e === 0 || e === 1)) { c.globalAlpha = v.fade; c.drawImage(snap, 0, 0, g.w, g.h); } });
      F.shine(c);
      const born = v.run && !v.jump ? Math.max(0, K.n(v.t) - K.n(was)) : 0; was = v.t;
      if (e < 1) {
        c.save(); c.globalAlpha = 1 - e; const n = P.lens, bx = F.x + F.h * .1, by = F.y - F.h * .42;
        c.strokeStyle = LINE; c.lineWidth = 1.5; c.setLineDash([4, 4]); c.beginPath(); c.arc(bx, by, F.h * .05, 0, TAU); c.moveTo(bx + F.h * .03, by - F.h * .04); c.lineTo(n.x - n.r * .9, n.y - n.r * .42); c.moveTo(bx + F.h * .04, by + F.h * .03); c.lineTo(n.x - n.r * .5, n.y + n.r * .86); c.stroke(); c.setLineDash([]);
        const split = lens(g, n, s, v.run, mode === 'find' && k < 2); Art.text(c, '언제나 세 마리', n.x - n.r * .1, n.y + n.r + (small ? -5 : 14 * z), { size: 13 * z, bg: '#fff' });
        if (v.run) { if (v.mid !== heard) tape.stop(dial); heard = v.mid; tape.run(v.run, [split, born]); }
        if (k === 1 || k === 2) tape.draw(g, P.tape, k - 1);
        if (!(small || P.H < 570) || (k !== 1 && k !== 2)) rack(c, P.rack, z); c.restore();
      }
      ruler(c, X, ax, z, win);
      c.strokeStyle = PAL.X; c.lineWidth = 2.5; c.beginPath(); c.moveTo(X(v.t), ax + 1); c.lineTo(X(v.t), ax + 26 * z); c.stroke();
      if (mode === 'find' && at[k] !== dial) flag(c, X(v.mid), ax, 38 * z, k, z, { alpha: .45, flip: v.mid > 55 });
      flags(g, graph);
    }, { grab: 'x', label: '모노가 사는 플라스크, 모노 세 마리를 비추는 돋보기, 0시간부터 60시간까지의 시간 자',
      down(x, y) { hand = open === 1 || y > P.ax - 44; if (hand) dragTo(x); }, move(x, y, held) { if (held && hand) dragTo(x); } });
  };

  /* ----------------------------------------------------------
     2-4 기울기 재기
     모눈종이 위의 X 곡선에 두 점 A, B 를 놓고 기울기를 잰다. 가로로 배가시간만큼 갈 때마다 가족이 두 배가 되는 계단을 함께 그린다.
     ---------------------------------------------------------- */
  /* 모노 n마리가 모인 무리. (x, y) 가 가운데, look(j) 는 j번째 모노의 표정 */
  const family = (g, x, y, n, L, split, look) => { for (let j = 0; j < n; j++) { const r = n === 1 ? 0 : L * .5 * Math.sqrt(j + .5), an = j * 2.4 + 1, px = x + Math.cos(an) * r, py = y + Math.sin(an) * r * .8 + (g.calm ? 0 : Math.sin(g.t * 1.6 + j * 2) * L * .05); glow(g.c, px, py, L, split); Art.crowd(g.c, px, py, L, { a: Math.sin(j * 1.7) * .5, split, mood: look(j) }); } };
  /* 예측 보기에 붙이는 곡선 그림 */
  const shape = (d, t) => `<svg class="g2b-shape" viewBox="0 0 44 30" width="44" height="30" aria-hidden="true"><path d="M3 2v26h39" fill="none" stroke="#8FA5A8" stroke-width="2"/><path d="${d}" fill="none" stroke="#E5486B" stroke-width="3" stroke-linecap="round"/></svg>${t}`;

  const slope = (root, id) => {
    const B = Batch(), m = B.m, line = B.line('X').filter(d => d[0] <= TEND), conc = t => B.at('X', t), TICKS = [2, 4, 8, 16, 32], LOW = 1.6, TOP = 46;
    let a = 16, b = 31, va = a, vb = b, log = false, k = 0, tool = false, last = null; const starred = Been(id);   // va, vb 는 화면에서 따라가는 자리, k 는 눈금이 바뀐 정도 0~1, last 는 앞서 잰 구간
    const rate = (p, q) => Math.log(conc(q) / conc(p)) / (q - p);
    /* 화면에 적는 값은 읽은 농도에서 다시 셈한다. 그래야 식을 손으로 따라 해도 같은 답이 나온다 */
    const read = t => +conc(t).toFixed(1), shown = () => { const mu = +(Math.log(read(b) / read(a)) / (b - a)).toFixed(3) || 0; return { mu, td: mu > 0 ? .693 / mu : null }; };

    const cMu = Chip('N', 'μ − b', 'h⁻¹'), cTd = Chip('N', 't_d', 'h'), fb = Fb();
    const seg = Seg([['lin', '보통 눈금'], ['log', '로그 눈금']], 'lin', v => { log = v === 'log'; }, '세로축 눈금');
    const move = (p, q) => { a = p; b = q; sa.set(a, true); sb.set(b, true); fb.off(); passed(false); sync(); };
    const passed = yes => { const more = yes && !Been(id); measureBtn.hidden = more; fixBtn.hidden = !more; };   // 재고 나면 버튼이 다음 할 일로 바뀌고, 점을 옮기면 되돌아온다
    const sa = Slider({ label: 'A 시작', unit: 'h', min: 0, max: TEND - 1, step: .5, d: 1, value: a }, v => move(v, Math.max(b, v + 1)));
    const sb = Slider({ label: 'B 끝', unit: 'h', min: 1, max: TEND, step: .5, d: 1, value: b }, v => move(Math.min(a, v - 1), v));
    const guide = el('p', { class: 'lead', text: '세로축을 로그 눈금으로 바꿔 보세요.' }), measureBtn = Btn('이 구간에서 재기', () => measure(), 'go'), fixBtn = Btn('모노의 착각 고쳐 주기', () => glide(fix.root, 'center'), 'go');
    const tools = el('div', { class: 'stack' }, sa, sb, measureBtn, fixBtn, fb); tools.hidden = true;
    const pr = Predict(id, {
      q: '세로축을 로그 눈금으로 바꾸면 지수성장기의 곡선은 어떤 모양이 될까요?',
      opts: [
        { t: shape('M4 26C24 26 34 20 39 3', '더 가파르게 휜다'), why: '로그 눈금은 두 배를 늘 같은 높이로 그려요. 그래서 휘지 않고 곧게 펴져요.' },
        { t: shape('M4 26L39 5', '곧은 직선이 된다'), ok: true, why: '두 배가 늘 같은 높이라서, 일정하게 두 배씩 늘면 직선이 돼요.' },
        { t: shape('M4 15H39', '수평선이 된다'), why: '수평선은 전혀 늘지 않을 때의 모양이에요. 두 배씩 늘고 있으니 같은 높이만큼씩 올라가요.' },
      ],
    }, [seg, guide, tools]);
    const openTool = () => { tool = true; pr.reveal(); guide.textContent = 'A와 B를 옮겨 가장 가파르고 곧은 곳의 기울기를 재요.'; tools.hidden = cMu.root.hidden = cTd.root.hidden = false; move(4, 44); if (!starred) glide(pr.root, Wide() ? 'nearest' : 'start'); };

    /* 재기: 5시간 이상 벌려서 0.125 h⁻¹ 이상이면 통과. 분홍 띠(지수성장기)에 꼭 맞추면 0.127 이 나온다 */
    const measure = () => {
      const { mu } = shown(), gap = b - a, early = a < m.lag - 1, late = b > m.fast + 1; last = { a, b, mu, ok: false };
      const slow = '느리게 늘어난 시간까지 넣어서 나누면 기울기가 작아져요.', tail = b > m.flat + 1 ? '정체기가' : '먹이가 모자라 느려진 끝자락이';
      if (mu <= 0) fb.no((mu ? 'B의 모노가 A보다 적어요.' : '두 점의 농도가 같아요.') + ' 늘지 않는 구간에는 배가시간이 없어요.');
      else if (gap < 5) fb.tip(`두 점 사이가 ${nf(gap, 1)}시간뿐이에요. 가까운 두 점으로 재면 눈금을 조금만 잘못 읽어도 답이 크게 흔들려요. ${a > 27.5 ? 'A를 왼쪽으로 옮겨' : 'B를 오른쪽으로 옮겨'} 5시간 넘게 벌려 보세요.`);
      else if (mu >= .125) { last.ok = true; passed(true); fb.ok(`곧은 구간만 골라서 쟀어요. 가장 가파른 순간의 기울기는 ${nf(m.munet, 3)}\u00a0h⁻¹이에요.`); }
      else if (early && late) fb.no(`지체기와 ${tail} 함께 들어갔어요. ${slow}`);
      else if (early) fb.no(`지체기가 들어갔어요. ${slow} A를 오른쪽으로 옮겨 보세요.`);
      else if (late) fb.no(`${tail} 들어갔어요. ${slow} ${a > 27.5 ? 'A와 B를 함께' : 'B를'} 왼쪽으로 옮겨 보세요.`);
      else fb.no('적응이 막 끝난 곳이라 아직 속도가 붙는 중이에요. 두 점을 조금 더 오른쪽으로 옮겨 보세요.');
      glide(fb.root, 'nearest');
    };

    const eq = EqCard('두 점에서 순 비성장률과 배가시간(세대시간) 구하기', ['순 비성장률 = ln(늘어난 배수) ÷ 걸린 시간', 'μ − b = {ln(X_2/X_1) | t_2 − t_1}', '', 't_d = {ln2 | μ − b} = {0.693 | μ − b}', ''], '기사 문제에서 b를 따로 주지 않으면 이 값을 그대로 μ라고 불러요.');
    const sync = () => {
      const { mu, td } = shown(); cMu.set(nf(mu, 3).replace('-', '−')); cTd.set(td ? nf(td, td < 100 ? 1 : 0) : '없음'); $('small', cTd.root).hidden = !td;
      eq.set(null, null, `μ − b = {ln([X:${nf(read(b), 1)}]/[X:${nf(read(a), 1)}]) | [N:${nf(b, 1)}] − [N:${nf(a, 1)}]} = [R:${nf(mu, 3).replace('-', '−')} h⁻¹]`, null, td ? `t_d = {0.693 | [N:${nf(mu, 3)}]} = [R:${nf(td, 1)} h]` : 'μ − b가 0보다 커야 두 배가 되는 시간이 있어요');
    };
    const fix = Fix(id, {
      say: '8배가 되는 데 걸리는 시간은 2배가 되는 시간의 네 배겠지?',
      opts: [
        { t: '맞는 말이에요. 8은 2의 네 배니까요.', why: '배가시간이 지날 때마다 식구에 2가 곱해져요. 네 번 지나면 16배예요.' },
        { t: '두 배, 네 배, 여덟 배니까 세 번이면 돼요.', ok: true, why: '8은 2를 세 번 곱한 수라서 배가시간의 세 배가 걸려요.' },
        { t: '식구가 많을수록 빨리 갈라지니까 두 번이면 돼요.', why: '식구가 많아져도 한 마리가 갈라지는 데 걸리는 시간은 같아요. 두 번이면 네 배예요.' },
      ],
      key: '지수성장기는 로그 눈금에서 직선이고, ln X의 기울기가 순 비성장률 μ − b예요.',
    });
    fix.root.addEventListener('click', () => { if (Been(id)) passed(false); });   // 별을 받으면 다시 재는 버튼으로 돌아온다
    const sc = Scene(root, {
      h: 384, chips: [cMu, cTd], panel: [el('h2', { text: '눈금을 바꾸고 기울기를 재요' }), pr],
      below: [el('div', { class: 'cols' }, el('div', { class: 'stack' }, Say('happy', '로그 눈금에서는 한 칸이 언제나 두 배예요. 같은 시간마다 두 배가 되면 계단의 높이가 모두 같아져요.'), eq),
        el('div', { class: 'stack' }, fix,
          More('여기서 잰 값은 μ − b예요', '<p>식구는 태어난 몫에서 사라진 몫을 뺀 만큼 늘어요. 그래서 성장곡선의 기울기로 재는 값은 순 비성장률 μ − b예요.</p><p>기사 문제는 b를 따로 주지 않으면 이 값을 그대로 μ라고 불러요.</p>'),
          More('비유는 여기까지', '<p>그림에서는 A의 식구를 한 마리로 놓고 세었어요. 실제 플라스크에는 1 mL에도 수백만 마리가 살아요. 갈라지는 때가 저마다 달라서, 전체로 보면 계단이 아니라 매끄러운 곡선으로 늘어요.</p>'))),
      Drill('mu-ln', 'td', 't-need', 'xt', 'td-n')],
    });
    sc.wrap.classList.add('g2b-slope'); cMu.root.hidden = cTd.root.hidden = true; sync();

    let P = null, K = null, held = null;
    const plan = (W, H) => { const small = W < 620 || H < 480, z = small ? 1 : 1.25, jar = small ? 82 : 176; K = Props.culture(B, { per: small ? 1 : 2, food: .6, L: small ? 7 : 11 }); const ax = H - 27 * z - 8, x0 = small ? 40 : 66, x1 = W - (small ? 34 : 46); return { W, H, small, z, ax, x0, x1, jar, y0: small ? 98 : 84, X: t => lerp(x0, x1, t / TEND) }; };
    /* A 에서 B 까지 가는 계단. 한 칸은 가로로 배가시간, 세로로 두 배. now 는 A 에서 B 로 흘러가는 시각 */
    const SIZE = [44, 38, 32, 27, 23];
    const stairs = (g, X, Y, now) => {
      const { c } = g, { z, small } = P, mu = rate(va, vb), xa = conc(va), td = Math.LN2 / mu, n = mu > 0 ? (vb - va) / td : 0, whole = Math.min(4, Math.floor(n + 1e-6)), T = i => va + i * td, V = i => xa * 2 ** i;
      c.save(); c.lineJoin = 'round';
      if (n > 0) {
        c.beginPath(); c.moveTo(X(va), Y(xa)); for (let i = 0; i <= whole; i++) { const t = Math.min(T(i + 1), vb); c.lineTo(X(t), Y(V(i))); c.lineTo(X(t), Y(i < whole ? V(i + 1) : conc(vb))); }
        c.strokeStyle = '#E09A00'; c.lineWidth = 2.5; c.stroke();
      }
      if (tool) {
        if (whole) { const o = { size: 13 * z, col: '#7A4B00' }; const s = `${nf(shown().td, 1)} h`, w = s.length * 7.4 * z, y = Y(xa) + 11 * z, edge = y > P.ax - 26 * z - P.jar * 1.05 ? X(TEND) - P.jar * 1.92 - 4 : 1e9, mid = Math.min(Math.max((X(va) + X(T(1))) / 2, X(va) + 32 * z), edge - w / 2);   // edge 는 플라스크 A의 왼쪽 끝
          if (y + 7 * z < P.ax && mid - w / 2 > X(va) + 13 * z) Art.text(c, s, mid, y, o); Art.text(c, '2배', X(T(1)) + 5, (Y(xa) + Y(V(1))) / 2, { ...o, align: 'left' }); }
        c.beginPath(); for (let i = 0; i <= 40; i++) { const t = lerp(va, vb, i / 40); c.lineTo(X(t), Y(xa * Math.exp(mu * (t - va)))); }
        c.strokeStyle = last?.ok && last.a === a && last.b === b ? GOOD : PAL.ink; c.lineWidth = 3; c.setLineDash([9, 6]); c.stroke();
      }
      c.restore();
      for (let i = 0; i <= whole; i++) {
        const count = 2 ** i, L = SIZE[i] * (small ? .56 : 1), R = L * (i ? .5 * Math.sqrt(count) + .35 : .5), s = B.state(Math.min(T(i), TEND));
        const pop = now >= T(i) ? Math.exp((T(i) - now) * .9) : 0;                   // 막 두 배가 된 무리는 잠깐 커진다
        const x = X(T(i)) - (R + 15 * z) * .8, y = Y(V(i)) - (R + 9 * z) * .62, push = Math.max(0, R + 26 * z - x);   // 왼쪽 끝에서는 점 위로 올려 놓는다
        family(g, x + push, y - push * .8, count, L * (1 + .22 * pop), i === whole ? Math.min(.95, n - whole) : 0, j => moodAt(s, (j * .37 + (g.calm ? 0 : g.t * .13)) % 1));
      }
    };
    Stage(sc.stagebox, g => {
      const W = sc.free(g), H = g.h, { c } = g; if (!P || P.W !== W || P.H !== H) P = plan(W, H);
      const { X, ax, x0, y0, z, small, jar } = P, f = toward(g, 9); k = clamp(k + (log ? 1 : -1) * (g.calm ? 1 : g.dt / 1.1), 0, 1); va += (a - va) * f; vb += (b - vb) * f;
      if (log && k === 1 && !tool) openTool();
      const e = ease(k), Y = v => lerp(ax, y0, lerp(v / TOP, Math.log(v / LOW) / Math.log(TOP / LOW), e)), top = phaseStrips(m, TEND)[0];
      lab(g, ax - 60 * z); sheet(c, P, Y, TICKS, TICKS);
      const grow = top[1]; c.fillStyle = '#FFF2F4'; c.fillRect(X(m.lag), 10 * z, X(m.fast) - X(m.lag) - 2, ax - 10 * z);
      c.strokeStyle = '#EADDE0'; c.lineWidth = 1; c.beginPath(); for (const v of TICKS) { c.moveTo(X(m.lag), Y(v)); c.lineTo(X(m.fast) - 2, Y(v)); } c.stroke();
      strip(c, X, 10 * z, top.map(b => ({ ...b, on: b === grow })), z);
      if (last && (last.a !== a || last.b !== b)) { c.save(); c.beginPath(); for (let i = 0; i <= 30; i++) { const t = lerp(last.a, last.b, i / 30); c.lineTo(X(t), Y(conc(last.a) * Math.exp(rate(last.a, last.b) * (t - last.a)))); } if (!small) { c.moveTo(x0 + 16, 200); c.lineTo(x0 + 40, 200); } c.strokeStyle = '#9FB4B7'; c.lineWidth = 3; c.stroke(); c.restore(); if (!small) Art.text(c, `앞에서 잰 값 ${nf(last.mu, 3)}`, x0 + 48, 200, { size: 15, col: MUTE, align: 'left' }); }
      const points = tool ? [['A', va, a], ['B', vb, b]] : [];
      for (const [, t] of points) plumb(c, X(t), Y(conc(t)), ax);
      points.forEach(([name, t, at], i) => {                                        // 두 시각의 플라스크와 농도
        const F = Props.flask(X(TEND) - jar * (.44 + (1 - i) * 1.02), ax - 26 * z, jar, .62);
        F.glass(c, g.calm ? 0 : g.t); F.clip(c, () => K.draw(g, F, t)); F.shine(c); Art.text(c, `${name} ${nf(read(at), 1)} mg/L`, F.x, ax - 12 * z, { size: 13 * z, col: PAL.ink, bg: PAPER });
      });
      const now = g.calm ? NaN : va + g.t * 6 % (vb - va + 8);                        // A 에서 B 까지 1초에 6시간씩, 닿으면 조금 쉬었다가 다시
      curve(c, X, Y, line, KIND.X); stairs(g, X, Y, now);
      ruler(c, X, ax, z, [va, vb]);
      if (now < vb) { dot(c, X(now), Y(conc(now)), 6, KIND.X); c.strokeStyle = PAL.X; c.lineWidth = 2.5; c.beginPath(); c.moveTo(X(now), ax + 1); c.lineTo(X(now), ax + 26 * z); c.stroke(); }
      points.forEach(([name, t]) => { const x = X(t), y = Y(conc(t)); c.beginPath(); c.arc(x, y, 12 * z, 0, TAU); c.fillStyle = PAL.ink; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.stroke(); Art.text(c, name, x, y + .5, { size: 14 * z, w: 700, col: '#fff' }); });
    }, { grab: 'x', label: '시간에 따른 미생물 농도 곡선. 점 A와 B 사이를 배가시간마다 두 배가 되는 계단으로 나누어 보여 준다',
      down(x) { if (!tool) return; held = Math.abs(x - P.X(a)) < Math.abs(x - P.X(b)) ? sa : sb; }, up() { held = null; },
      move(x, y, on) { if (!on || !held) return; const t = clamp((x - P.x0) / (P.x1 - P.x0), 0, 1) * TEND; held.set(Math.round(t * 2) / 2); } });
    if (starred) { log = true; k = 1; seg.set('log'); openTool(); }             // 이미 통과한 장면은 로그 눈금에서 시작한다
  };

  Course.add({
    id: 'growth', nav: '성장곡선', title: '모노네 일생', topic: '미생물 성장곡선', q: '한 통의 먹이로 시작한 가족은 어떻게 될까요?', lec: '강의 4-2강',
    scenes: [
      { t: '지금 멈춰', d: '그림만 보고 시점 찾기', mount: stop },
      { t: '기울기 재기', d: '로그 눈금과 배가시간', mount: slope },
    ],
  });
}
