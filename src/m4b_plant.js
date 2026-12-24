/* ============================================================
   m4b_plant.js  단원 4. 4-3 밥상 차리기, 4-4 30분 가라앉히기, 4-5 돌려보내기
   기준 처리장: Q 10,000 m³/d, V 3,000 m³, BOD 200 mg/L, MLSS 2,000 mg/L, SVI 125 mL/g
   ============================================================ */
{
  /* ---------- 세 장면이 함께 쓰는 것 ---------- */
  const OKAY = '#0C7A57', RED = '#AE2F1C', GREEN = '#43BF8F';
  /* 목표로 부드럽게 다가간다. 움직임 줄이기에서는 바로 옮긴다 */
  const toward = (a, b, g, v = 7) => (g.calm ? b : a + (b - a) * (1 - Math.exp(-v * g.dt)));
  /* 자리로 미끄러지는 무리. 프레임마다 go(g, 자리들, 태어나는 곳)를 부르면 늘고 줄고 옮겨 간다. 자리의 s 는 크기 0~1 */
  const Flock = (v = 6) => {
    const all = []; let first = true;
    all.go = (g, to, born) => {
      to.forEach((p, i) => { const a = all[i] || (all[i] = { ...(born && !first ? born(i) : p), s: first ? 1 : 0 }); a.x = toward(a.x, p.x, g, v); a.y = toward(a.y, p.y, g, v); a.s = toward(a.s, p.s ?? 1, g, 8); });
      for (let i = all.length - 1; i >= to.length; i--) { all[i].s = toward(all[i].s, 0, g, 10); if (all[i].s < .04) all.pop(); }
      first = false; return all;
    };
    return all;
  };
  /* 움직이지 않는 배경은 크기가 바뀔 때만 다시 그린다 */
  const Still = paint => {
    let im, key = '';
    return (g, ...a) => {
      const k = [g.w, g.h, g.dpr, ...a].join();
      if (k !== key) { key = k; im = document.createElement('canvas'); im.width = Math.ceil(g.w * g.dpr); im.height = Math.ceil(g.h * g.dpr); const c = im.getContext('2d'); c.scale(g.dpr, g.dpr); paint(c, g.w, g.h, ...a); }
      g.c.drawImage(im, 0, 0, g.w, g.h);
    };
  };
  /* 하늘과 언덕, gy 아래는 땅속 */
  const Land = () => Still((c, w, h, gy) => {
    const R = Rng(11); let k = c.createLinearGradient(0, 0, 0, gy); k.addColorStop(0, '#8FD8D6'); k.addColorStop(1, '#D9F3EC'); c.fillStyle = k; c.fillRect(0, 0, w, gy + 2);
    c.fillStyle = '#83CDB8'; c.beginPath(); c.moveTo(0, gy); for (let x = 0; x <= w + 8; x += 8) c.lineTo(x, gy - 26 + Math.sin(x * .006 + 2) * 13 + Math.sin(x * .017) * 5); c.lineTo(w, gy); c.fill();
    k = c.createLinearGradient(0, gy, 0, h); k.addColorStop(0, '#0E5560'); k.addColorStop(1, '#062C36'); c.fillStyle = k; c.fillRect(0, gy, w, h - gy);
    for (let i = 0; i < w / 9; i++) { c.fillStyle = i % 3 ? '#ffffff0d' : '#00000022'; c.beginPath(); c.ellipse(R() * w, gy + 22 + R() * (h - gy - 26), R.range(3, 15), R.range(2, 7), R() * 3, 0, TAU); c.fill(); }
    c.fillStyle = '#57B28F'; c.fillRect(0, gy - 3, w, 10);
  });
  const wave = (c, x0, x1, y, t) => { c.fillStyle = '#ffffff80'; c.beginPath(); c.moveTo(x0, y + 4); for (let x = x0; x <= x1; x += 8) c.lineTo(x, y + Math.sin(x * .05 + t * 2.4) * 1.8); c.lineTo(x1, y + 4); c.fill(); };

  /* ============================================================
     4-3 밥상 차리기
     폭기조가 밥상이다. 상의 길이는 V, 모노 1마리는 MLSS 250 kg, 밥 1알은 하루 BOD 25 kg.
     그래서 한 마리 앞의 밥알 수가 F/M × 10 이고, 네 칸 식판에 2~4알이 차면 알맞다(0.2~0.4).
     ============================================================ */
  const Q = 10000, GOOD = { hrt: [6, 8], load: [.3, .8], fm: [.2, .4], mlss: [1500, 2500] };
  const design = ({ bod, V, X }) => { const F = Q * bod / 1000, M = V * X / 1000; return { F, M, hrt: V / Q * 24, load: F / V, fm: F / M, mlss: X }; };
  const off = (k, v) => (v < GOOD[k][0] - 1e-6 ? -1 : v > GOOD[k][1] + 1e-6 ? 1 : 0);      // -1 낮다, 0 알맞다, 1 높다
  const srtOf = fm => 1 / (.8 * fm - KIN.b);                                                 // 1/SRT = 0.8·F/M − 0.1
  const VR = [1500, 5000], XR = [1000, 4000];

  const DIAL = [
    { k: 'hrt', t: 'HRT', u: 'h', min: 3, max: 12, d: 1, say: ['짧아요', '길어요'] },
    { k: 'load', t: '용적부하', u: 'kg/m³·d', min: 0, max: 1.4, d: 2, say: ['적어요', '많아요'] },
    { k: 'fm', t: 'F/M', u: 'd⁻¹', min: 0, max: .7, d: 2, say: ['모자라요', '넘쳐요'] },
    { k: 'mlss', t: 'MLSS', u: 'mg/L', min: 1000, max: 4000, d: 0, say: ['적어요', '많아요'] },
  ];
  /* 계기 하나. v 는 바늘이 가리키는 값, now 는 글자로 쓰는 값. hot 은 방금 움직였다는 표시, still 은 꿈쩍 않았다는 표시 */
  const dial = (c, D, v, now, b, tall, hot, still) => {
    const { x, y, w, h } = b, r = tall ? 24 : h * .34, cx = tall ? x + w / 2 : x + r + 18, cy = y + (tall ? 49 : h * .64), s = off(D.k, now), col = s ? RED : OKAY;
    const at = z => Math.PI * (1 + clamp((z - D.min) / (D.max - D.min), 0, 1));
    if (hot > .02) { c.save(); c.globalAlpha = Math.min(1, hot); Props.rect(c, x + 3, y + 4, w - 6, h - 8, 14, '#FFF1CF', null); c.restore(); }
    c.save(); c.lineCap = 'butt'; c.lineWidth = r * .32;
    c.strokeStyle = '#D3E0DF'; c.beginPath(); c.arc(cx, cy, r, Math.PI, TAU); c.stroke();
    c.strokeStyle = GREEN; c.beginPath(); c.arc(cx, cy, r, at(GOOD[D.k][0]), at(GOOD[D.k][1])); c.stroke();
    const a = at(v); c.lineCap = 'round'; c.strokeStyle = s ? RED : PAL.ink; c.lineWidth = Math.max(3, r * .1); c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * r * 1.02, cy + Math.sin(a) * r * 1.02); c.stroke();
    c.fillStyle = s ? RED : PAL.ink; c.beginPath(); c.arc(cx, cy, Math.max(4.5, r * .15), 0, TAU); c.fill(); c.restore();
    const word = still ? '그대로' : s ? D.say[s > 0 ? 1 : 0] : '알맞아요', pill = still ? { bg: PAL.ink, col: '#fff' } : { col };
    if (tall) {
      Art.text(c, D.t, cx, y + 13, { size: 13, w: 700, col: PAL.ink }); Art.text(c, nf(now, D.d), cx, y + 63, { size: 16, w: 700, col });
      Art.text(c, still ? word : D.u, cx, y + 79, still ? { size: 13, w: 700, col: PAL.ink } : { size: 13, w: 500, col: '#3C5A62' });
    } else {
      const tx = cx + r + 16, big = h > 100, word1 = nf(now, D.d), num = Math.min(big ? 25 : 20, (w - (tx - x) - 6) / (word1.length * .55));
      Art.text(c, D.t, tx, y + h * .27, { size: big ? 16 : 14, w: 700, col: PAL.ink, align: 'left' }); Art.text(c, word1, tx, y + h * .53, { size: num, w: 700, col, align: 'left' });
      Art.text(c, D.u, tx, y + h * .77, { size: 13, w: 500, col: '#3C5A62', align: 'left' }); Art.text(c, word, cx, y + h * .83, { size: big ? 14 : 13, w: 600, ...pill });
    }
  };

  /* 설계 지도. 가로 V, 세로 MLSS. 조건의 띠는 겹칠수록 짙어지고, 네 띠가 모두 겹치면 초록이 된다
     set({bod, V, X, all: 네 조건을 다 그릴지, lock: 'x'|'y'|null 움직일 수 있는 축, gap: 틈 표시, hit: 초록에 들어왔는지})   on(V, X) */
  const PlanMap = on => {
    const H = 190, P = { l: 46, r: 8, t: 22, b: 22 }, box = el('div', {}), dot = el('div', { class: 'p4b-dot', html: '<svg viewBox="-22 -22 44 44" width="44" height="44" aria-hidden="true"><path class="h" d="M-12-5v10l-7-5zM12-5v10l7-5z"/><path class="v" d="M-5-12h10l-5-7zM-5 12h10l-5 7z"/><circle r="7.500"/></svg>' });
    const root = el('div', { class: 'p4b-map', role: 'img', 'aria-label': '설계 지도. 가로는 폭기조 부피, 세로는 MLSS예요. 네 조건의 띠가 모두 겹치는 곳이 초록이에요. 아래 손잡이로도 움직일 수 있어요.' }, box, dot);
    let W = 0, s = null, held = false;
    const vx = V => P.l + (W - P.l - P.r) * (V - VR[0]) / (VR[1] - VR[0]), xy = X => H - P.b - (H - P.t - P.b) * (X - XR[0]) / (XR[1] - XR[0]);
    const put = e => {
      const b = root.getBoundingClientRect(), V = lerp(VR[0], VR[1], (e.clientX - b.left - P.l) / (W - P.l - P.r)), X = lerp(XR[0], XR[1], (H - P.b - (e.clientY - b.top)) / (H - P.t - P.b));
      on(s.lock === 'y' ? s.V : clamp(Math.round(V / 50) * 50, ...VR), s.lock === 'x' ? s.X : clamp(Math.round(X / 100) * 100, ...XR));
    };
    box.addEventListener('click', put);
    dot.addEventListener('pointerdown', e => { held = true; dot.setPointerCapture(e.pointerId); });
    dot.addEventListener('pointermove', e => { if (held) put(e); });
    for (const k of ['pointerup', 'pointercancel']) dot.addEventListener(k, () => { held = false; });
    const area = (v0, v1, lo, hi) => { const up = [], dn = []; for (let i = 0; i <= 40; i++) { const V = lerp(v0, v1, i / 40), a = clamp(lo(V), ...XR), b = clamp(hi(V), ...XR); if (b < a) continue; up.push([vx(V), xy(b)]); dn.unshift([vx(V), xy(a)]); } return up.length > 1 ? 'M' + [...up, ...dn].map(p => p.map(z => z.toFixed(1)).join(' ')).join('L') + 'Z' : ''; };
    const draw = () => {
      W = root.clientWidth; if (!W || !s) return;
      const F = Q * s.bod / 1000, hr = GOOD.hrt.map(z => z * Q / 24), lo = [F / GOOD.load[1], F / GOOD.load[0]], fmX = z => V => 1000 * F / (z * V), M = GOOD.mlss, cut = v => clamp(v, ...VR);
      const band = d => (d ? `<path class="bd" d="${d}"/>` : ''), T = (x, y, t, a = 'middle', k = '') => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${a}" class="${k}">${t}</text>`, col = (a, b) => area(cut(a), cut(b), () => XR[0], () => XR[1]);
      let g = `<rect x="${P.l}" y="${P.t}" width="${W - P.l - P.r}" height="${H - P.t - P.b}" class="bg"/>` + band(col(...hr)) + band(col(...lo));
      if (s.all) g += band(area(...VR, () => M[0], () => M[1])) + band(area(...VR, fmX(GOOD.fm[1]), fmX(GOOD.fm[0])));
      const v0 = Math.max(hr[0], lo[0]), v1 = Math.min(hr[1], lo[1]);
      if (v1 > v0) g += `<path class="${s.all ? 'ok' : 'half'}" d="${s.all ? area(v0, v1, V => Math.max(M[0], fmX(GOOD.fm[1])(V)), V => Math.min(M[1], fmX(GOOD.fm[0])(V))) : area(v0, v1, () => XR[0], () => XR[1])}"/>`;
      for (const v of [2000, 3000, 4000]) g += T(vx(v), H - 4, nf(v));
      for (const x of [1000, 2000, 3000, 4000]) g += T(P.l - 7, xy(x) + 4.5, nf(x), 'end');
      g += T(0, 13, 'MLSS (mg/L)', 'start', 'ax') + T(W - P.r, H - 4, 'V (m³)', 'end', 'ax');
      g += T((vx(hr[0]) + vx(hr[1])) / 2, P.t + 16, 'HRT', 'middle', 'nm') + T((Math.max(vx(hr[1]), vx(cut(lo[0]))) + W - P.r) / 2, P.t + 16, '용적부하', 'middle', 'nm');
      if (s.all) g += T(W - P.r - 6, xy(2000) + 4, 'MLSS', 'end', 'nm') + (s.gap ? T(vx(4250), xy(fmX(.29)(4250)), 'F/M', 'middle', 'nm') : T(Math.max(P.l + 22, vx(fmX(.29)(3050))), xy(3050), 'F/M', 'middle', 'nm'));
      if (s.gap) { const a = vx(hr[1]), b = vx(lo[0]), y = xy(1500); g += `<path class="gap" d="M${a} ${P.t + 26}V${H - P.b}M${b} ${P.t + 26}V${H - P.b}"/>` + T((a + b) / 2, y, '틈', 'middle', 'no'); }
      box.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true">${g}</svg>`;
      dot.style.left = vx(s.V) + 'px'; dot.style.top = xy(s.X) + 'px'; dot.className = `p4b-dot ${s.lock || ''} ${s.hit ? 'in' : ''}`;
    };
    const ro = new ResizeObserver(() => { if (root.clientWidth !== W) draw(); }); ro.observe(root); Bin.add(() => ro.disconnect());
    return { root, set(p) { s = p; draw(); } };
  };

  /* 식 카드의 i번째 줄 끝에 배지를 단다 */
  const badge = (card, i, tag) => { const e = card.root.querySelectorAll('.eqn')[i], row = el('div', { class: 'p4b-line' }); e.replaceWith(row); row.append(e, tag); };

  /* 아래 카드에 들어가는 작은 무대 */
  const Mini = (h, draw, label) => { const box = el('div', { class: 'stagebox p4b-mini', style: { '--hm': h + 'px', '--hd': h + 'px' } }); Stage(box, draw, { label }); return box; };

  /* F/M 과 SRT 의 시소. 1/SRT = 0.8 × F/M − 0.1 */
  const seesaw = () => {
    let fm = 1 / 3, tilt = 0;
    const eq = Eqn(''), set = v => { fm = Math.abs(v - .33) < .001 ? 1 / 3 : v; eq.set(`{1 | SRT} = 0.8 × F/M − 0.1 = 0.8 × [S:${fm === 1 / 3 ? '1/3' : nf(fm, 2)}] − 0.1 = [N:${nf(.8 * fm - .1, 3)} d⁻¹]`); };
    const box = Mini(212, g => {
      const { c, w, h } = g, T = g.calm ? 0 : g.t, srt = srtOf(fm), y0 = h - 30, px = w / 2, py = y0 - 46, half = Math.min(w * .4, 210);
      tilt = toward(tilt, -Math.log(fm * 3) / Math.log(1.8) * .2, g, 6);      // 무거운 쪽이 내려간다
      c.fillStyle = '#CDEDEA'; c.fillRect(0, 0, w, h); c.fillStyle = '#B4DDD8'; c.fillRect(0, y0, w, h);
      c.beginPath(); c.moveTo(px, py); c.lineTo(px + 30, y0 + 2); c.lineTo(px - 30, y0 + 2); c.closePath(); c.fillStyle = PAL.aqua; c.fill(); c.strokeStyle = LINE; c.lineWidth = 2.5; c.lineJoin = 'round'; c.stroke();
      c.save(); c.translate(px, py); c.rotate(tilt);
      Props.rect(c, -half, -7, half * 2, 13, 6, '#F6E9CC'); c.beginPath(); c.arc(0, 0, 5, 0, TAU); c.fillStyle = LINE; c.fill();
      const n = Math.round(fm * 10); for (let i = 0; i < n; i++) Art.food(c, -half + 86 + (i % 3) * 17, -16 - Math.floor(i / 3) * 15, 8, i);
      Art.mono(c, -half + 38, -24, 58, { mood: fm > .4 ? 'full' : fm < .2 ? 'hungry' : 'chew', t: T, fat: clamp(.75 + fm * .7, .8, 1.2) });
      /* 날짜 한 장이 SRT 하루 */
      const s = 17; for (let i = 0; i < Math.ceil(srt - .05); i++) { const q = Math.min(1, srt - i), x = half - 20 - Math.floor(i / 5) * (s + 3), y = -9 - (i % 5) * (s + 1); c.save(); c.globalAlpha = q < .95 ? .5 : 1; Props.rect(c, x - s / 2, y - s + 1, s, s - 1, 3, '#fff', LINE, 1.6); c.fillStyle = PAL.X; c.fillRect(x - s / 2 + 1, y - s + 2, s - 2, 4); c.restore(); }
      c.restore();
      Art.text(c, `F/M ${nf(fm, 2)} d⁻¹`, 20, 22, { bg: '#fff', align: 'left', size: 15 }); Art.text(c, `SRT ${nf(srt, 1)}일`, w - 20, 22, { bg: '#fff', align: 'right', size: 15 });
    }, 'F/M과 SRT의 시소. 밥이 늘면 밥 쪽이 내려가고, 날짜 쪽은 가벼워져 올라가요.');
    const sl = Slider({ label: '모노 1 g에게 주는 밥 F/M', kind: 'S', unit: 'd⁻¹', min: .2, max: .6, step: .01, value: .33, d: 2 }, set); set(.33);
    return el('div', { class: 'card' }, el('h3', { text: 'F/M과 SRT는 시소예요' }), box, sl, eq, el('p', { text: '밥을 많이 줄수록 빨리 크고, 빨리 큰 만큼 많이 버려야 재고가 일정해요.' }),
      el('p', { class: 'note', text: '0.8은 수율 0.40에 COD/BOD 비 1.6을 곱하고 MLVSS/MLSS 비 0.8로 나눈 값이에요. 0.1은 내생호흡계수 b예요. 준 밥을 거의 다 먹고, 유입수의 고형물은 없다고 본 간이식이에요. 진짜 하수에는 분해되지 않는 고형물이 섞여 있어 그만큼 더 버려야 해요. 그래서 아래 표의 SRT는 이 식보다 짧아요.' }));
  };

  /* 무대의 자리: 위에 계기판, 아래에 밥상(폭기조). 상의 길이는 V 에 비례하고 5,000 m³ 가 꽉 찬 폭이다 */
  const feastPlan = (w, h) => {
    const nar = w < 620, low = h < 520, u = low ? 1 : clamp(Math.min(w / 876, h / 702), .85, 1.35);
    const tiny = h < 300, board = { x: nar ? 8 : 20, y: tiny ? 4 : nar ? 8 : low ? 10 : 18, w: w - (nar ? 16 : 40), h: nar ? (tiny ? 88 : 90) : low ? 82 : 122 };
    const gy = board.y + board.h + (low ? (tiny ? 34 : 36) : 60 * u), y1 = h - (low ? (tiny ? 43 : 50) : 84 * u), x0 = nar ? 34 : 96 * u, sf = gy + (low ? 5 : 11), top = sf + (low ? (tiny ? 28 : 33) : 58 * u), rows = clamp(Math.floor((y1 - top) / 40), 2, 4);
    return { nar, low, tiny, u, board, gy, y1, x0, sf, full: w - x0 - (nar ? 22 : 74 * u), rows, row: (y1 - top) / rows, top, wall: low ? 6 : 11, L: low ? 27 : 46 * u, tray: low ? 21 : 36 * u, pipe: low ? 13 : 22 * u };
  };

  /* 상을 넓힐 수 있는 자리. 말뚝이 1,000 m³ 마다 서 있다 */
  const Pit = () => Still((c, w, h, x0, full, gy, y1, low) => {
    c.save(); c.beginPath(); c.roundRect(x0, gy + 8, full, y1 - gy - 8, [0, 0, 10, 10]); c.fillStyle = '#ffffff12'; c.fill(); c.clip();
    c.strokeStyle = '#ffffff10'; c.lineWidth = 7; c.beginPath(); for (let x = x0 - h; x < x0 + full; x += 34) { c.moveTo(x, y1); c.lineTo(x + y1 - gy, gy); } c.stroke(); c.restore();
    c.strokeStyle = '#ffffff66'; c.lineWidth = 2; c.setLineDash([7, 7]); c.beginPath(); c.moveTo(x0, y1); c.lineTo(x0 + full, y1); c.lineTo(x0 + full, gy + 8); c.stroke(); c.setLineDash([]);
    for (const V of [2000, 3000, 4000, 5000]) { const x = x0 + full * V / VR[1], z = low ? 12 : 22; Props.rect(c, x - 2.5, gy - z, 5, z + 8, 2, '#F6E9CC', LINE, 1.5); }
  });

  const feast = (root, id) => {
    const BODS = [150, 200, 250, 300], FROM = { 150: [1750, 1000], 200: [4500, 1500], 250: [2500, 1500], 300: [3300, 2500] };
    const st = { bod: 200, V: 3000, X: 1500 }, done = new Set();
    let mode = 'lab', step = 2, wait = 0, hot = { hrt: 0, load: 0, fm: 0, mlss: 0 }, still = 0, push = 0, joy = 0;       // mode: lab 예측 확인, play 설계, gap 못 맞춘다고 보고함, cut 1차 침전지를 넣음

    /* ---- 조작 ---- */
    const sV = Slider({ label: '폭기조 부피', sym: 'V', unit: 'm³', min: VR[0], max: VR[1], step: 50, value: st.V }, v => move(v, st.X));
    const sX = Slider({ label: '모노의 농도 MLSS', kind: 'X', unit: 'mg/L', min: XR[0], max: XR[1], step: 100, value: st.X }, v => move(st.V, v));
    const fb = Fb(), next = Btn('설계 시작하기', () => go(), 'go'), quit = Btn('맞출 수 없다고 보고하기', () => report()), live = el('p', { class: 'vh', role: 'status' });
    const seg = Seg(BODS.map(b => [b, String(b)]), null, b => open(b), '유입 BOD (mg/L)'), map = PlanMap((V, X) => move(V, X));
    const bods = el('div', { class: 'p4b-bods' }, el('span', { html: '유입 BOD<small>mg/L</small>' }), seg);
    const hands = el('div', { class: 'p4b-hands' }, sV, sX);
    const pr = Predict(id, {
      q: '같은 하수에 MLSS만 1,500에서 3,000 mg/L로 늘리면, 함께 움직이는 바늘은 무엇일까요?',
      opts: [
        { t: 'HRT와 F/M', why: 'HRT는 V ÷ Q라서 모노가 몇 마리든 그대로예요. F/M만 0.44에서 0.22로 내려갔어요.' },
        { t: 'F/M만', ok: true, why: '밥은 그대로인데 모노가 두 배라서 F/M이 0.44에서 0.22로 절반이 됐어요. HRT와 용적부하에는 모노가 들어 있지 않아요.' },
        { t: '용적부하와 F/M', why: '용적부하는 1 m³에 들어오는 밥이라서 모노가 늘어도 그대로예요. F/M만 0.44에서 0.22로 내려갔어요.' },
      ],
      see: () => [fb, sX],
    }, [bods, fb, next, hands, quit, map, live]);
    const eq = EqCard('지금 밥상의 식', ['F/M = 하루에 준 밥 ÷ 모노의 무게', '', '', '', ''], '여기부터는 먹이를 BOD로, 모노를 MLSS로 재요. 앞 장면의 COD 320은 BOD 200 mg/L(÷ 1.6), MLVSS 1,600은 MLSS 2,000 mg/L(÷ 0.8)예요. 용적부하는 F/M과 MLSS(kg/m³)의 곱이에요.');

    const all4 = m => DIAL.every(D => !off(D.k, m[D.k]));
    const locks = () => { sV.lock(mode === 'lab' || step === 2 || mode === 'gap'); sX.lock(mode !== 'lab' && step === 1 || mode === 'gap'); };
    const paint = () => {
      const m = design(st);
      map.set({ ...st, all: step !== 1, lock: step === 1 ? 'x' : step === 2 ? 'y' : null, gap: mode === 'gap', hit: all4(m) });
      eq.set(null, `F/M = {Q·S_0 | V·X} = {[S:${nf(m.F)} kg/d] | [X:${nf(m.M)} kg]} = [R:${nf(m.fm, 2)} d⁻¹]`, `용적부하 = {Q·S_0 | V} = {[S:${nf(m.F)} kg/d] | [N:${nf(st.V)} m³]} = [R:${nf(m.load, 2)} kg/m³·d]`,
        `HRT = {V | Q} = {[N:${nf(st.V)} m³] | [N:10,000 m³/d]} × 24 = [R:${nf(m.hrt, 1)} h]`, `용적부하 = F/M × MLSS = [N:${nf(m.fm, 3)}] × [X:${nf(st.X / 1000, 1)}] = [R:${nf(m.fm * st.X / 1000, 2)}]`);
      clearTimeout(say4); say4 = setTimeout(() => { live.textContent = `HRT ${nf(m.hrt, 1)}시간, 용적부하 ${nf(m.load, 2)}, F/M ${nf(m.fm, 2)}, MLSS ${nf(m.mlss)}`; }, 500);
    };
    let say4 = 0; Bin.add(() => { clearTimeout(say4); clearTimeout(wait); });

    /* V 나 MLSS 가 바뀔 때마다. 과제를 채운 채 0.5초 머물면 다음으로 넘어간다 */
    const move = (V, X) => {
      if (mode === 'gap') return;
      const dv = V !== st.V, dx = X !== st.X; if (!dv && !dx) return;
      Object.assign(st, { V, X }); sV.set(V, true); sX.set(X, true);
      if (dv) { Object.assign(hot, { hrt: 1.6, load: 1.6, fm: 1.6 }); push = .5; still = 0; }
      if (dx) { Object.assign(hot, { fm: 1.6, mlss: 1.6 }); if (!dv) still = 1.6; }
      paint(); clearTimeout(wait); wait = setTimeout(check, 500);
    };
    const check = () => {
      const m = design(st);
      if (mode === 'lab') { if (st.X >= 2950 && next.hidden) { pr.reveal(); fb.off(); if (pr.pick == null) fb.tip('밥은 그대로인데 모노가 두 배라서 F/M이 0.44에서 0.22로 절반이 됐어요. HRT와 용적부하에는 모노가 들어 있지 않아요.'); next.hidden = false; ShowTo(pr.pick == null ? fb : $('.pred', pr.root), next); } return; }
      if (mode === 'gap' || (done.has(st.bod) && !next.hidden)) return;
      if (step === 1 && !off('hrt', m.hrt) && !off('load', m.load)) { step = 2; joy = 1.2; locks(); fb.ok('HRT와 용적부하가 맞았어요. 이제 <b>MLSS만</b> 움직여 F/M(0.2~0.4)을 맞추세요. 앞의 두 바늘은 꿈쩍도 하지 않아요.'); ShowTo(fb, hands); return paint(); }
      if (!all4(m)) {
        const h = off('hrt', m.hrt), l = off('load', m.load), up = l > 0 || h < 0;
        if (mode === 'cut') fb.tip(h || l ? (up ? '밥은 줄었는데 V가 작아요. <b>V를 늘려</b> HRT와 용적부하를 초록에 넣어 보세요.' : `밥이 줄어서 이제 V가 너무 커요. HRT가 ${nf(m.hrt, 1)}시간이에요. <b>V를 줄여</b> 보세요.`) : `V는 맞았어요. 이제 <b>MLSS를 ${off('fm', m.fm) > 0 || off('mlss', m.mlss) < 0 ? '늘려' : '줄여'}</b> 보세요.`);
        return;
      }
      joy = 2.4; done.add(mode === 'cut' ? 300 : st.bod); mark();
      fb.ok(mode === 'cut' ? '1차 침전지가 밥을 30% 덜어 내니 네 바늘이 모두 맞아요. 폭기조가 받을 수 있는 BOD에는 한계가 있어서 1차 침전지가 필요해요.' : `V ${nf(st.V)} m³, MLSS ${nf(st.X)} mg/L에서 네 바늘이 모두 초록이에요.`);
      quit.hidden = true; const i = BODS.indexOf(st.bod); next.hidden = false; next.textContent = mode === 'cut' || i < 0 ? '처음 판부터 다시' : `BOD ${BODS[i + 1]} mg/L 받기`; ShowTo(fb, next);
    };
    const mark = () => BODS.forEach((b, i) => seg.root.children[i].classList.toggle('done', done.has(b)));
    const INTRO = {
      150: '<b>V만</b> 움직여 HRT(6~8시간)와 용적부하(0.3~0.8)를 초록에 넣으세요. 설계 지도의 점을 끌어도 돼요.',
      200: '밥이 진해졌어요. 이번에는 V와 MLSS를 모두 써요. V를 먼저 맞추면 쉬워요.',
      250: '밥이 더 진해졌어요. 지도의 초록이 얼마나 좁아졌는지 보세요.',
      300: '아주 진한 하수예요. 네 바늘을 모두 맞춰 보고, 안 되면 아래의 보고 단추를 누르세요.',
    };
    const open = b => {
      mode = 'play'; pr.root.firstChild.hidden = true; hands.hidden = false; step = b === 150 ? 1 : 0; seg.set(b); const [V, X] = FROM[b]; Object.assign(st, { bod: b, V, X }); sV.set(V, true); sX.set(X, true);
      fb.tip(INTRO[b]); next.hidden = true; after(0, () => ShowTo(bods, hands)); map.root.hidden = bods.hidden = false; quit.hidden = b === 150; quit.disabled = false; still = 0; locks(); paint(); clearTimeout(wait);
    };
    const go = () => {
      if (mode === 'lab') return open(150);
      if (mode === 'gap') { mode = 'cut'; hands.hidden = false; st.bod = 210; hot = { hrt: 0, load: 1.6, fm: 1.6, mlss: 0 }; fb.tip('1차 침전지가 BOD를 300에서 210 mg/L로 줄였어요. 용적부하 바늘이 초록으로 내려오는지 보세요.'); next.hidden = true; locks(); paint(); ShowTo(fb, hands); clearTimeout(wait); wait = setTimeout(check, 1800); return; }
      open(BODS[mode === 'cut' ? 0 : BODS.indexOf(st.bod) + 1]);
    };
    const report = () => {
      if (st.bod !== 300) { fb.no('아직 방법이 있어요. 설계 지도에 초록이 남아 있으면 맞출 수 있어요.'); return ShowTo(fb, hands); }
      mode = 'gap'; quit.hidden = hands.hidden = true; joy = 1.6; locks(); paint();
      fb.ok('맞는 보고예요. 용적부하를 0.8까지 낮추려면 V가 3,750 m³여야 하는데, 그러면 HRT가 9시간이라 알맞은 6~8시간을 벗어나요. 유입 BOD가 267 mg/L를 넘으면 두 띠가 만나지 않아요.');
      next.hidden = false; next.textContent = '1차 침전지에서 BOD 30% 먼저 빼기'; ShowTo(fb, next);
    };

    /* ---- 아래: 식, 시소, 더 보기, 착각 ---- */
    badge(eq, 1, Per('g')); badge(eq, 2, Per('m3'));
    const given = More('F는 준 밥이에요', '<p>F/M의 F는 먹은 밥이 아니라 <b>준 밥</b>(Q × 유입 BOD)이에요. 먹은 밥(Q × (유입 − 유출))으로 나눈 값은 비기질이용률 U라고 따로 써요. 처리 효율이 90%면 U는 F/M의 0.9배예요.</p>');
    const kinds = More('공정마다 밥상이 달라요', '<table class="p4b-tab"><tr><th>공정</th><th>F/M (d⁻¹)</th><th>SRT (d)</th></tr><tr><td>고율</td><td>0.4~1.5</td><td>0.5~2</td></tr><tr><td>표준</td><td>0.2~0.4</td><td>3~6</td></tr><tr><td>장기포기</td><td>0.04~0.10</td><td>20~40</td></tr></table><p>이 장면의 네 띠는 표준 활성슬러지법의 값이에요. HRT 6~8시간, 용적부하 0.3~0.8 kg/m³·d, F/M 0.2~0.4 d⁻¹, MLSS 1,500~2,500 mg/L예요. 책마다 숫자가 조금씩 달라요.</p>');
    const limit = More('비유는 여기까지', '<p>모노는 식판에 앉지 않아요. 물속을 떠다니며 녹은 유기물을 먹어요. 밥알과 모노의 수는 무게를 나눠 그린 것이에요. 밥 1알은 하루 BOD 25 kg, 모노 1마리는 MLSS 250 kg이에요.</p>');
    const fix = Fix(id, {
      say: '밥상은 넉넉할수록 좋은 거 아니야?',
      opts: [
        { t: 'F/M이 너무 높으면 모노가 흩어져 안 가라앉아요. 0.2~0.4가 알맞아요.', ok: true, why: '밥이 넘치면 모노가 플록으로 뭉치지 않고 흩어져요. 그러면 침전지에서 물과 갈라지지 않아요.' },
        { t: 'F/M은 낮을수록 좋아요. 0.05 아래로 낮춰야 해요.', why: '너무 낮으면 모노가 굶어 플록이 잘게 부서져요. 그렇게 낮추려면 폭기조도 훨씬 커야 해요.' },
        { t: '밥의 양은 상관없어요. HRT만 맞으면 돼요.', why: 'HRT가 같아도 하수가 진하면 밥이 넘쳐요. HRT에는 BOD가 들어 있지 않아요.' },
      ],
      key: 'F/M은 준 밥 ÷ 모노예요. F/M이 높으면 SRT는 짧아요.', sub: 'V는 HRT, 용적부하, F/M을 모두 움직여요. MLSS는 F/M만 움직여요.',
    });
    const sc = Scene(root, { side: true, h: 388, hd: 'max(460px,calc(100vh - var(--head,118px)))', panel: [el('h2', { text: '밥상 차리기' }), pr], below: [
      el('div', { class: 'cols p4b-flow' }, el('div', { class: 'stack' }, eq, fix), el('div', { class: 'stack' }, seesaw(), given, kinds, limit)),
      Drill('fm', 'vload', 'fm-v', 'fm-x', 'vload-v', 'range')] });

    /* ---- 무대 ---- */
    const land = Land(), dig = Pit(), needle = {}, monos = Flock(5), grains = Flock(5.5), trays = Flock(7); let W = null, trip = 0;
    Stage(sc.stagebox, g => {
      const { c, t } = g, w = sc.free(g), h = g.h, L = feastPlan(w, h), m = design(st), T = g.calm ? 0 : t;
      W = W == null ? L.full * st.V / VR[1] : toward(W, L.full * st.V / VR[1], g, 9);
      const x1 = L.x0 + W, n = Math.round(m.M / 250), G = Math.round(m.F / 25), over = clamp((m.fm - .4) / .5, 0, 1), loose = m.fm > .4 + 1e-6 ? .35 + .65 * over : 0;
      for (const k in hot) hot[k] = Math.max(0, hot[k] - g.dt); still = Math.max(0, still - g.dt); push = Math.max(0, push - g.dt); joy = Math.max(0, joy - g.dt);

      land(g, L.gy); dig(g, L.x0, L.full, L.gy, L.y1, L.low);
      /* 들어오는 관과 나가는 관 */
      const py = L.sf + L.pipe * .75;
      Props.pipe(c, [[x1, py], [g.w + 20, py]], L.pipe, '#7CCBE0'); Props.pipe(c, [[-20, py], [L.x0, py]], L.pipe, '#7F9A6E');
      /* 폭기조 */
      Props.rect(c, L.x0 - L.wall, L.gy - 10, W + L.wall * 2, L.y1 - L.gy + 10 + L.wall, [3, 3, 12, 12], '#DCE9E8');
      c.save(); c.beginPath(); c.roundRect(L.x0, L.gy - 12, W, L.y1 - L.gy + 12, [0, 0, 8, 8]); c.clip(); c.fillStyle = '#CDEDEA'; c.fillRect(L.x0, L.gy - 12, W, 40);
      const k = c.createLinearGradient(0, L.sf, 0, L.y1); k.addColorStop(0, '#38A7A6'); k.addColorStop(.5, '#1B8189'); k.addColorStop(1, '#0D5662'); c.fillStyle = k; c.fillRect(L.x0, L.sf, W, L.y1); wave(c, L.x0, x1, L.sf, T); c.restore();
      c.strokeStyle = LINE; c.lineWidth = 2.5; c.beginPath(); c.moveTo(L.x0, L.gy - 10); c.lineTo(L.x0, L.y1 - 8); c.quadraticCurveTo(L.x0, L.y1, L.x0 + 8, L.y1); c.lineTo(x1 - 8, L.y1); c.quadraticCurveTo(x1, L.y1, x1, L.y1 - 8); c.lineTo(x1, L.gy - 10); c.stroke();

      /* 긴 밥상 */
      const rows = L.rows, seat = i => { const r = i % rows, q = Math.floor(i / rows), z = Math.ceil((n - r) / rows), sp = W / Math.max(1, z); return { x: L.x0 + sp * (q + .5), y: L.top + r * L.row, sp }; };
      const near = W / Math.max(1, Math.ceil(n / rows)), len = Math.min(L.L, near * 1.1), z = Math.min(L.tray, near * .9), ty = L.tiny ? L.L * .26 + L.tray * .42 : L.L * .36 + L.tray * .62;                 // len 모노 길이, z 식판 한 변, ty 자리에서 식판까지
      for (let r = 0; r < rows; r++) { const y = L.top + r * L.row + ty - L.tray * .5; Props.rect(c, L.x0 + 5, y, W - 10, L.tray * 1.02, 6, '#F6E9CC', LINE, 2); c.fillStyle = '#D9C296'; c.fillRect(L.x0 + 7, y + L.tray * .88, W - 14, L.tray * .1); }
      const seats = Array.from({ length: n }, (_, i) => seat(i));
      trays.go(g, seats.map(s => ({ x: s.x, y: s.y + ty })));
      for (const a of trays) { const q = z * a.s; Props.rect(c, a.x - q / 2, a.y - q / 2, q, q, q * .16, '#fff', '#7FA3A6', 1.5); c.fillStyle = '#D6E6E5'; for (const i of [-1, 1]) for (const j of [-1, 1]) { c.beginPath(); c.arc(a.x + i * q * .225, a.y + j * q * .225, q * .19, 0, TAU); c.fill(); } }

      c.save(); c.beginPath(); c.rect(L.x0 + 1, L.gy - 10, W - 2, L.y1 - L.gy + 8); c.clip();
      /* 모노. 밥이 넘치면 자리를 떠나 흩어지고, 모자라면 홀쭉해진다 */
      monos.go(g, seats.map((s, i) => { const f = i * 2.4; return { x: clamp(s.x + Math.cos(f) * near * .42 * loose, L.x0 + len * .5, x1 - len * .5), y: s.y - Math.abs(Math.sin(f * 1.7)) * L.row * (i % rows ? .3 : .1) * loose }; }));
      monos.forEach((a, i) => {
        const sway = loose ? Math.sin(T * 1.7 + i * 2) * 5 * loose : 0, busy = Math.sin(T * 1.1 + i * 1.9) > -.55, mood = joy > 0 && !loose ? 'happy' : loose ? 'full' : m.fm < .12 ? 'starve' : m.fm < .2 - 1e-6 ? 'hungry' : busy ? 'chew' : 'happy';
        Art.crowd(c, a.x + sway, a.y + (joy > 0 && !g.calm ? -Math.abs(Math.sin(t * 7 + i)) * 5 : 0), len * a.s, { mood, a: loose ? Math.sin(T * .8 + i * 1.3) * .7 * loose : Math.floor(i / rows) % 2 ? Math.PI : 0 });
      });
      /* 밥알. j 번째 알은 floor(j·n/G) 번째 모노 몫이고 넷이 넘으면 떠오른다 */
      grains.go(g, Array.from({ length: G }, (_, j) => {
        const o = Math.floor(j * n / G), q = j - Math.ceil(o * G / n - 1e-9), s = seats[o], d = z * .225;
        if (q < 4) return { x: s.x + (q % 2 ? d : -d), y: s.y + ty + (q < 2 ? d : -d) };
        const f = j * 2.4, R = 10 + (q % 7) * 6; return { x: clamp(s.x + Math.cos(f) * R * 1.6, L.x0 + 8, x1 - 8), y: Math.max(s.y - L.L * .3 - Math.abs(Math.sin(f)) * R - 4, L.top - L.L * .5 + (j % 6) * L.L * .16) };
      }), () => ({ x: L.x0, y: py }));
      grains.forEach((a, j) => { const q = j - Math.ceil(Math.floor(j * n / G) * G / n - 1e-9), up = q >= 4; Art.food(c, a.x + (up ? Math.sin(T + j) * 4 : 0), a.y + (up ? Math.cos(T * .9 + j) * 4 : 0), Math.max(2.8, z * .155) * a.s, j + (up ? T * .4 : 0)); });
      c.restore();

      /* 물 한 방울의 여행. 빠르기는 늘 같아서 상이 길수록 오래 머문다(HRT) */
      const speed = L.full / 12, stay = m.hrt; trip += g.dt * 1.7; if (trip > stay + 1.6) trip = 0;
      const at = g.calm ? stay : Math.min(trip, stay), dx = clamp(L.x0 + at * speed, L.x0 + 9, x1 - 9), dr = L.low ? 6.5 : 10, gone = trip > stay && !g.calm ? 1 - (trip - stay) / 1.6 : 1;
      Art.drop(c, dx, py + (L.low ? 1 : 4), dr, { alpha: gone, a: Math.sin(T * 3) * .1 });
      const tip = nf(at, 1) + '시간' + (at >= stay && W > 210 ? ' 머물렀어요' : ''), right = at >= stay || dx > x1 - 76;
      c.save(); c.globalAlpha = gone; Art.text(c, tip, dx + (right ? -1 : 1) * (dr + 14), py + (L.low ? 1 : 4), { size: 13, align: right ? 'right' : 'left', bg: '#083C47c0', col: '#fff' }); c.restore();

      /* 들어오는 밥. 1차 침전지를 넣으면 30%가 그 바닥에 쌓인다 */
      if (!g.calm) for (let i = 0; i < 3; i++) { const u = (t * .45 + i / 3) % 1; Art.food(c, lerp(-8, L.x0 - L.wall - 4, u), py + Math.sin(i * 3 + t) * 2, L.low ? 3 : 4.6, t + i); }
      if (mode === 'cut') {
        const pw = L.x0 - L.wall - 12, px = 5 + pw / 2, pt = L.gy - 6, ph = L.low ? 74 : 128 * L.u;
        c.beginPath(); c.moveTo(px - pw / 2, pt); c.lineTo(px + pw / 2, pt); c.lineTo(px + pw / 2, pt + ph * .45); c.lineTo(px + pw * .14, pt + ph); c.lineTo(px - pw * .14, pt + ph); c.lineTo(px - pw / 2, pt + ph * .45); c.closePath(); c.fillStyle = '#8FB6A0'; c.fill(); c.strokeStyle = LINE; c.lineWidth = 2.5; c.stroke();
        c.save(); c.clip(); for (let i = 0; i < 36; i++) { const r = Math.floor(i / 6); Art.food(c, px + (i % 6 - 2.5 + (r % 2) * .4) * pw * .13, pt + ph - 5 - r * pw * .115, Math.max(2.6, pw * .065), i); } c.restore();
        if (!L.nar) Art.text(c, '1차 침전지', px, pt + (L.low ? 14 : 18), { size: 13, w: 700, col: PAL.ink });
      }
      /* 소장 모노는 벽 위에 앉아 벽과 함께 움직인다 */
      const bl = L.low ? 31 : 66 * L.u;
      for (const V of [2000, 3000, 4000, 5000]) { const x = L.x0 + L.full * V / VR[1]; if (Math.abs(x - x1) > bl * .5 + 30 && !(L.nar && V === 2000)) Art.text(c, nf(V) + (V === 5000 && !L.low ? ' m³' : ''), x, L.gy - (L.low ? 22 : 33), { size: 13, w: 600, col: PAL.ink }); }

      /* 글자 */
      Art.text(c, `하루 밥 ${nf(m.F)} kg`, L.nar ? 10 : 18, L.gy - (L.low ? 23 : 34 * L.u), { size: L.low ? 13 : 15, align: 'left', bg: '#fff' });
      const y = (L.y1 + L.wall + h) / 2; Art.text(c, `모노 ${n}마리에 밥 ${G}알. 한 마리에 ${nf(G / n, 1)}알`, w / 2, y - (L.low ? 9 : 12), { size: L.low ? 14 : 18, w: 700 });
      Art.text(c, L.nar ? '모노 1마리 250 kg, 밥 1알 하루 25 kg' : '모노 1마리는 MLSS 250 kg, 밥 1알은 하루 BOD 25 kg이에요', w / 2, y + (L.low ? 10 : 15), { size: L.low ? 13 : 14, w: 500, col: '#BFE3E0' });

      /* 계기판 */
      const B = L.board; Props.rect(c, B.x, B.y + 3, B.w, B.h, 18, '#0b2f3526', null); Props.rect(c, B.x, B.y, B.w, B.h, 18, '#fff', LINE);
      DIAL.forEach((D, i) => {
        needle[D.k] = needle[D.k] == null ? m[D.k] : toward(needle[D.k], clamp(m[D.k], D.min, D.max), g, 8);
        dial(c, D, needle[D.k], m[D.k], { x: B.x + 4 + i * (B.w - 8) / 4, y: B.y, w: (B.w - 8) / 4, h: B.h }, L.nar, hot[D.k], still > 0 && i < 2);
      });
      Art.mono(c, x1 + L.wall * .5 - bl * .1, L.gy - 10 - bl * .3 - (joy > 0 && !g.calm ? Math.abs(Math.sin(t * 7)) * 6 : 0), bl, { mood: joy > 0 ? 'happy' : push > 0 ? 'work' : all4(m) ? 'happy' : 'think', hat: true, t: T, a: -.05, look: [-.6, .5] });
    }, { label: '폭기조 밥상. 모노들이 식판 앞에 앉아 하루치 밥을 나눠 먹어요. 위의 계기 넷이 HRT, 용적부하, F/M, MLSS를 가리켜요.' });

    /* 처음에는 예측을 확인하는 실험만 보인다 */
    fb.tip('V는 3,000 m³로 고정했어요. <b>MLSS를 3,000 mg/L까지</b> 올리면서 위의 바늘 넷을 보세요.'); next.hidden = quit.hidden = map.root.hidden = bods.hidden = true; locks(); paint();
  };

  /* ============================================================
     4-4 30분 가라앉히기
     모노 10마리가 슬러지 1 g이다. A 는 1.5 g, B 는 3 g이 들었는데 30분 뒤 눈금은 똑같이 300 mL 다.
     ============================================================ */
  const DROP = 12;                                                     // 30분을 몇 초로 보여 줄지
  const sviOf = (sv, X) => sv * 1000 / X;                               // SV30 mL/L, MLSS mg/L → mL/g
  const PAIR = [{ n: 'A', X: 1500, svi: 200 }, { n: 'B', X: 3000, svi: 100 }];
  const labPlan = (w, h, exam) => {
    const nar = w < 620, low = h < 520, base = h - (low ? (exam ? 88 : 62) : exam ? 132 : 104), H = base - (low ? 58 : exam ? 124 : 168), cw = low ? (nar ? 66 : exam ? 72 : 92) : clamp(H * .34, 104, 170), ax = nar ? 45 + cw / 2 : w * .22;
    return { nar, low, base, H, cw, ax, bx: w - ax, mid: w / 2, yb: base + (low ? 10 : 22) };
  };
  /* 실험실 벽과 실험대 */
  const Bench = () => Still((c, w, h, yb) => {
    const k = c.createLinearGradient(0, 0, 0, yb); k.addColorStop(0, '#DDF4EF'); k.addColorStop(1, '#C2E6E2'); c.fillStyle = k; c.fillRect(0, 0, w, yb);
    c.strokeStyle = '#ffffff66'; c.lineWidth = 2; c.beginPath(); for (let y = yb - 74; y > 0; y -= 74) { c.moveTo(0, y); c.lineTo(w, y); } for (let j = 0, y = yb; y > 0; y -= 74, j++) for (let x = j % 2 ? 55 : 0; x < w; x += 110) { c.moveTo(x, y); c.lineTo(x, y - 74); } c.stroke();
    const d = c.createLinearGradient(0, yb, 0, h); d.addColorStop(0, '#0F6B76'); d.addColorStop(1, '#083C47'); c.fillStyle = d; c.fillRect(0, yb, w, h - yb);
    Props.rect(c, -6, yb - 5, w + 12, 13, 4, '#F7FCFB', LINE);
  });
  /* 눈금 숫자. side -1 은 왼쪽(눈금선도 왼쪽에 새로 긋는다), 1 은 오른쪽 */
  const scale = (c, x, L, side, every) => {
    const e = x + side * L.cw / 2;
    for (let v = 100; v <= 1000; v += 100) {
      const y = L.base - L.H * v / 1000; if (side < 0) { c.strokeStyle = LINE; c.lineWidth = 2; c.beginPath(); c.moveTo(e, y); c.lineTo(e + L.cw * (v % 500 ? .16 : .28), y); c.stroke(); }
      if (v % every === 0) Art.text(c, nf(v), e + side * 8, y, { size: 13, align: side < 0 ? 'right' : 'left', col: PAL.ink, w: v % 500 ? 500 : 700 });
    }
  };
  /* 실린더 속 모노. 층이 얼마나 가라앉았든(bed) 1 g마다 같은 자리에 머문다 */
  const Sludge = (X, seed = 0) => {
    const G = X / 1000, N = Math.round(G * 10), R = Rng(seed * 31 + 7), M = [];
    /* 1 g씩 열 마리. 후보 열여섯 자리 가운데 이웃과 가장 먼 곳에 놓아 뭉치지 않게 한다 */
    for (let i = 0; i < N; i++) { const g = Math.floor(i / 10), top = Math.min(1, G - g); let best = null, far = -1; for (let k = 0; k < 16; k++) { const u = R(), v = R() * top, d = Math.min(9, ...M.filter(m => m.g === g).map(m => Math.hypot(m.u - u, (m.v - v) * .8))); if (d > far) { far = d; best = { g, u, v, f: i * 2.1 }; } } M.push(best); }
    return { G, M, draw(c, x, L, bed, T, o = {}) {
      const z = L.low ? 19 : clamp(L.cw * .25, 28, 40), pad = z * .34, w = L.cw - z * .9, H = L.H * bed;
      M.forEach((m, i) => { if (o.only != null && (m.g === 0) !== o.only) return; const y = L.base - pad - (H - pad * 2) * (m.g + m.v) / G; Art.crowd(c, x + (m.u - .5) * w + Math.sin(T * .9 + m.f) * bed * 4, y + Math.cos(T * .7 + m.f) * bed * 3, z, { mood: bed > .62 ? 'happy' : 'sleep', a: (m.f % 1 - .5) * .7 + (i % 3 ? 0 : Math.PI) }); });
    } };
  };
  const clock = (c, x, y, r, min) => {
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = '#fff'; c.fill(); const a = min / 60 * TAU - Math.PI / 2;
    c.fillStyle = '#FFE3A3'; c.beginPath(); c.moveTo(x, y); c.arc(x, y, r * .82, -Math.PI / 2, a); c.closePath(); c.fill();
    c.strokeStyle = LINE; c.lineWidth = Math.max(2.5, r * .08); c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke();
    c.lineWidth = 2; c.beginPath(); for (let i = 0; i < 12; i++) { const q = i * TAU / 12, k = i % 3 ? .88 : .8; c.moveTo(x + Math.cos(q) * r * .94, y + Math.sin(q) * r * .94); c.lineTo(x + Math.cos(q) * r * k, y + Math.sin(q) * r * k); } c.stroke();
    c.lineCap = 'round'; c.lineWidth = Math.max(3, r * .09); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * r * .72, y + Math.sin(a) * r * .72); c.stroke(); c.lineCap = 'butt';
    c.fillStyle = LINE; c.beginPath(); c.arc(x, y, Math.max(3.5, r * .09), 0, TAU); c.fill();
  };
  /* 돋보기로 본 플록 */
  const lens = (c, x, y, r, kind, T) => {
    c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = kind === 'pin' ? '#D5DCD3' : '#C9ECEF'; c.fill(); c.clip();
    const line = (n, len, w) => { const R = Rng(n * 37 + 5), a = R() * TAU, x0 = x + R.range(-.4, .4) * r, y0 = y + R.range(-.35, .35) * r, p = R() * 9; Art.filament(c, Array.from({ length: 15 }, (_, i) => { const q = (i / 14 - .5) * len * r, k = Math.sin(i * .55 + p + T * .5) * r * .06; return [x0 + Math.cos(a) * q - Math.sin(a) * k, y0 + Math.sin(a) * q + Math.cos(a) * k]; }), w); };
    if (kind === 'pin') for (let i = 0; i < 34; i++) { const q = r * .96 * Math.sqrt((i + .5) / 34), a = i * 2.4 + T * .02; Art.floc(c, x + Math.cos(a) * q, y + Math.sin(a) * q, r * (.045 + (i * 7 % 5) * .012), i + 1, { tone: 'old' }); }
    if (kind === 'good') { for (let i = 0; i < 3; i++) line(i, .55, r * .035); [[-.38, -.24, .4], [.36, -.08, .44], [-.08, .46, .4]].forEach(([u, v, z], i) => Art.floc(c, x + u * r, y + v * r, z * r, i + 2, { a: Math.sin(T * .3 + i) * .05 })); }
    if (kind === 'bulk') { for (let i = 0; i < 6; i++) line(i + 20, 2.1, r * .06); [[-.42, -.3, .25], [.4, .02, .28], [-.1, .48, .24]].forEach(([u, v, z], i) => Art.floc(c, x + u * r, y + v * r, z * r, i + 6)); for (let i = 0; i < 4; i++) line(i + 31, 1.8, r * .06); }
    c.restore(); c.strokeStyle = LINE; c.lineWidth = Math.max(6, r * .06); c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); c.strokeStyle = '#FFC233'; c.lineWidth = Math.max(2.5, r * .028); c.stroke();
  };

  /* 진단할 표본 [MLSS, SV30] 과 상태 */
  const CASE = {
    good: { t: '잘 가라앉는 보통 슬러지', act: '<b>조치</b> 지금 운전을 그대로 지켜요.', set: [[2500, 250], [2000, 200], [3000, 300], [2500, 200], [2500, 300], [2000, 250]], why: 'SVI가 50~150 사이이고 윗물이 맑아요. 플록도 단단히 뭉쳐 있어요.', clue: '윗물이 맑은지, 플록이 뭉쳐 있는지 다시 보세요. SVI는 50~150 안에 있어요.' },
    pin: { t: '핀플록(잘게 부서진 플록)', act: '<b>까닭</b> SRT가 너무 길거나 F/M이 낮거나 바람이 셀 때 생겨요. <b>조치</b> 폐기를 늘려 SRT를 줄이고 바람을 낮춰요.', set: [[2500, 100], [3000, 100], [2800, 100], [3500, 150], [3750, 150]], why: 'SVI가 50보다 작은데 윗물이 뿌예요. 플록이 잘게 부서져 함께 가라앉지 못했어요.', clue: '눈금은 낮지만 윗물을 보세요. 플록이 잘게 부서져 남아 있어요.' },
    bulk: { t: '사상균 벌킹(실 모양 균이 부풀린 슬러지, 슬러지 팽화)', act: '<b>까닭</b> DO나 질소, 인이 모자라거나 먹이가 몰려 F/M이 높을 때 잘 생겨요. <b>조치</b> DO를 2 mg/L 위로 올리고, 영양을 채우고, 폐기를 줄여 F/M을 낮춰요. 급하면 반송슬러지에 염소를 넣어요.', set: [[2000, 500], [2400, 600], [2500, 600], [2000, 600], [3000, 750], [2600, 650]], why: 'SVI가 200보다 커요. 윗물은 맑은데, 실처럼 뻗은 사상균이 플록을 벌려 놓아 층이 높아요. 침전지에서는 이 층이 물과 함께 넘쳐 방류수가 탁해져요.', clue: '윗물은 맑은데 층이 아주 높아요. 돋보기에 실처럼 뻗은 균이 보여요.' },
  };
  const ZONE = [[0, 50, '핀플록 의심', '50 미만', '#D9C3B8'], [50, 150, '양호', '50~150', '#7CCFAF'], [150, 200, '나빠지는 중', '150~200', '#FFD980'], [200, 300, '벌킹 의심', '200 이상', '#CDB4F0']];
  /* SVI 를 고르는 보기 셋. 흔한 실수로 나오는 값을 섞는다 */
  const sviOpts = (X, sv) => {
    const ans = sviOf(sv, X), far = (a, b) => Math.abs(a - b) / Math.max(a, b) > .15, out = [{ v: ans, ok: true, why: 'SV30을 MLSS로 나누면 슬러지 1 g의 부피가 나와요.' }];
    for (const [v, why] of [[sv, 'SV30을 그대로 읽은 값이에요. MLSS로 나눠 1 g의 부피로 바꿔야 해요.'], [X / sv, '분자와 분모가 뒤집혔어요. SVI는 부피 ÷ 무게예요.'], [ans * 2, '두 배가 됐어요. 눈금을 다시 읽어 보세요.'], [ans / 10, '1,000을 곱하는 대신 100을 곱했어요. 1 g은 1,000 mg이에요.']])
      if (out.length < 3 && out.every(o => far(o.v, v))) out.push({ v, why });
    return out.sort((a, b) => a.v - b.v).map(o => ({ ...o, t: nf(o.v) }));
  };

  const thirty = (root, id) => {
    let t = 0, run = false, pull = 0, want = 0, same = 0, mode = 'pair', done = false;    // want 1 이면 1 g씩 꺼낸 모습으로, same 은 같은 눈금 금이 그어진 정도
    const jars = [Sludge(PAIR[0].X, 0), Sludge(PAIR[1].X, 4)];
    /* ---- 두 실린더 ---- */
    const go = Btn('30분 가라앉히기', () => { if (t >= 30) t = 0; want = 0; run = true; sync(); }, 'go play');
    const sT = Slider({ label: '지난 시간', unit: '분', min: 0, max: 30, step: .5, value: 0, fmt: v => nf(v) }, v => { t = v; run = false; want = 0; sync(); });
    const pick = Btn('1 g씩 꺼내 보기', () => { want = want ? 0 : 1; sync(); }, 'go'), fb = Fb(), eqs = el('div', { class: 'p4b-two' }, ...PAIR.map(j => el('div', {}, el('b', { text: j.n }), Eqn(`{300 × 1,000 | [X:${nf(j.X)}]} = [R:${j.svi} mL/g]`)))), exam = Btn('슬러지 진단하기', () => start(), 'go');
    const pr = Predict(id, {
      q: '30분 뒤 슬러지 부피가 둘 다 300 mL예요. MLSS는 A가 1,500, B가 3,000 mg/L예요. 어느 쪽이 더 잘 가라앉은 걸까요?',
      opts: [
        { t: 'A', why: '1 g이 차지하는 부피가 A는 200 mL, B는 100 mL예요. B가 더 촘촘히 가라앉았어요.' },
        { t: 'B', ok: true, why: '같은 300 mL에 모노가 두 배 담겼어요. 1 g이 차지하는 부피가 A는 200 mL, B는 100 mL예요.' },
        { t: '똑같다', why: '눈금은 같아도 담긴 양이 달라요. 1 g이 차지하는 부피가 A는 200 mL, B는 100 mL예요.' },
      ],
    }, [sT, el('div', { class: 'row eq' }, go, pick), fb, eqs, exam]);
    const pair = el('div', { class: 'rest' }, pr);
    const sync = () => {
      const end = t >= 30; go.disabled = run; go.textContent = run ? '가라앉는 중' : end ? '처음부터 다시' : t > 0 ? '이어서 가라앉히기' : '30분 가라앉히기'; go.classList.toggle('go', !end);
      sT.set(t, true); pick.hidden = !end; pick.textContent = want ? '다시 넣기' : '1 g씩 꺼내 보기'; pick.classList.toggle('go', !want && !done); if (!done) eqs.hidden = exam.hidden = true;
    };
    const taken = () => { done = true; pr.reveal(); fb.ok('슬러지 1 g이 차지하는 부피가 <b>SVI(슬러지 용적지수)</b>예요. 부피(SV30)를 무게(MLSS)로 나눠요. A가 먼저 내려간 것은 모노가 적어 덜 붐볐기 때문이에요. SVI는 빠르기가 아니라 30분 뒤의 부피로 셈해요.'); eqs.hidden = exam.hidden = false; ShowTo(pr.pick == null ? fb : $('.pred', pr.root), exam); };

    /* ---- 진단 ---- */
    const R = Rng(), quiz = el('div', { class: 'rest', hidden: true }); let list = [], k = -1, now = null, clock2 = 0, stage = 0, joy = 0;     // stage 0 SVI 읽기, 1 상태 판정, 2 끝
    const start = () => { mode = 'exam'; pair.hidden = true; quiz.hidden = false; list = R.shuffle(['good', 'pin', 'bulk']).map(kind => { const [X, sv] = R.pick(CASE[kind].set); return { kind, X, sv, svi: sviOf(sv, X), jar: Sludge(X, 2) }; }); k = -1; next(); };
    const next = () => { k++; now = list[k]; clock2 = 0; stage = 0; show(); };
    const show = () => { fill(); FromTop(quiz); };
    const fill = () => {
      const head = el('div', { class: 'p4b-head' }, el('b', { text: `표본 ${k + 1} / ${list.length}` }), el('span', { html: `MLSS <b>${nf(now.X)}</b> mg/L` }));
      const read = Eqn(`SVI = [N:${nf(now.sv)}] × 1,000 ÷ [X:${nf(now.X)}] = [R:${nf(now.svi)} mL/g]`);
      if (stage === 0) { const a = Ask({ q: '눈금을 읽고 SVI(mL/g)를 고르세요.', opts: sviOpts(now.X, now.sv), done() { after(650, () => { stage = 1; joy = 1; show(); }); } }); a.root.classList.add('p4b-three'); return quiz.replaceChildren(head, a.root); }
      const ask = Ask({ q: '윗물과 돋보기 속 플록을 보고 상태를 고르세요.', opts: ['good', 'pin', 'bulk'].map(x => ({ t: CASE[x].t, ok: x === now.kind, why: x === now.kind ? CASE[x].why : CASE[now.kind].clue })), done() { stage = 2; joy = 1.6; foot.hidden = false; Show(foot); } });
      const last = k === list.length - 1, foot = el('div', { class: 'rest', hidden: true }, el('p', { class: 'note', html: wj(CASE[now.kind].act) }), last && el('p', { class: 'lead', text: '세 표본을 모두 진단했어요.' }), el('div', { class: 'row eq' }, last && Btn('두 실린더로', () => { mode = 'pair'; pair.hidden = false; quiz.hidden = true; FromTop(pair); }), Btn(last ? '표본 세 개 더' : '다음 표본', () => (last ? start() : next()), 'go')));
      quiz.replaceChildren(head, read.root, ask.root, foot);
    };

    /* ---- 아래 ---- */
    const card = EqCard('SVI의 식', ['SVI = 30분 뒤 슬러지 부피 ÷ 슬러지 무게', 'SVI = {SV_{30} × 1,000 | MLSS} = {[N:300 mL/L] × 1,000 | [X:3,000 mg/L]} = [R:100 mL/g]', 'SDI = {100 | SVI} = {100 | 100} = [R:1.0 g/100 mL]'], wj('SV30이 %로 주어지면 10을 곱해 mL/L로 바꿔요. 30%는 300 mL/L예요. SDI는 슬러지 밀도지수예요.'));
    badge(card, 0, el('span', { class: 'per X', text: '슬러지 1 g당' }));
    const limit = More('실린더의 한계', '<p>SVI 250인 슬러지의 MLSS가 4,000 mg/L면 1 L를 거의 다 채워서 가라앉지 않아요. 1 L 실린더로는 10⁶ ÷ MLSS보다 큰 SVI를 잴 수 없어요.</p><p>이럴 때는 처리수로 묽게 만들어 재고, 묽힌 만큼 되돌려 계산해요.</p>');
    const books = More('양호의 기준은 책마다 달라요', '<p>여기서는 50~150 mL/g을 양호로 봐요. 100 아래만 양호로 보는 책도 있어요. 문제에 기준이 적혀 있으면 그 기준을 따르세요.</p>');
    const only = More('비유는 여기까지', '<p>모노 10마리를 1 g으로 그렸어요. 진짜 1 g에는 세균이 1조 마리쯤 들어 있고, 플록에는 살아 있는 균 말고도 무기물이 섞여 있어요.</p>');
    const fix = Fix(id, {
      say: 'SVI는 작을수록 좋은 거지?',
      opts: [
        { t: 'SVI는 클수록 좋아요. 부피가 커야 모노가 많아요.', why: 'SVI가 크면 1 g이 넓게 퍼져 있다는 뜻이에요. 200을 넘으면 층이 높아져 침전지에서 넘칠 수 있어요.' },
        { t: '50 아래로 내려가면 플록이 잘게 부서져 윗물이 탁해져요.', ok: true, why: '너무 낮은 SVI는 핀플록의 신호예요. 가라앉은 층은 낮아도 잔 플록이 윗물에 남아 방류수로 나가요.' },
        { t: 'SVI는 볼 필요 없어요. SV30만 낮으면 돼요.', why: 'SV30은 MLSS에 따라 달라져요. A와 B는 SV30이 같았지만 가라앉는 솜씨는 두 배 차이였어요.' },
      ],
      key: 'SV30은 부피, SVI는 슬러지 1 g의 부피예요. 50~150이면 잘 가라앉아요.',
    });
    const sc = Scene(root, { side: true, h: 388, panel: [el('h2', { text: '30분 가라앉히기' }), pair, quiz], below: [
      el('div', { class: 'cols p4b-flow' }, el('div', { class: 'stack' }, card, limit, books, only), el('div', { class: 'stack' }, fix)),
      Drill('svi', 'sdi', 'svi-judge', 'sv-back', 'svi-noact', 'bulk-odd')] });

    const bench = Bench();
    if (Been(id)) fb.tip('A의 MLSS는 1,500, B는 3,000 mg/L예요. 30분 가라앉힌 다음 1 g씩 꺼내서 부피를 견줘 보세요.');
    Stage(sc.stagebox, g => {
      const { c } = g, w = sc.free(g), T = g.calm ? 0 : g.t, L = labPlan(w, g.h, mode === 'exam'); joy = Math.max(0, joy - g.dt);
      bench(g, L.yb);
      if (mode === 'exam') return drawExam(g, w, T, L);
      if (run) { t = Math.min(30, t + g.dt * 30 / DROP); if (t >= 30) { run = false; sync(); } else sT.set(t, true); }
      pull = g.calm ? want : clamp(pull + (want ? 1 : -1.6) * g.dt / 1.5, 0, 1); if (pull >= 1 && !done) taken();
      const p = ease(pull), end = t >= 30, gap = L.low ? 8 : 16; same = end ? toward(same, 1, g, 4) : 0;

      PAIR.forEach((j, i) => {
        const x = i ? L.bx : L.ax, side = i ? 1 : -1, bed = settle(t, j.X, j.svi), one = j.svi / 1000 * L.H, S = jars[i];
        Props.cylinder(c, { x, y: L.base, w: L.cw, h: L.H, bed, t: T, marks: false }); scale(c, x, L, side, L.low ? 200 : 100);
        const glass = () => { c.beginPath(); c.roundRect(x - L.cw / 2, L.base - L.H, L.cw, L.H + 3, [0, 0, L.cw * .16, L.cw * .16]); };
        c.save(); glass(); c.clip(); S.draw(c, x, L, bed, T, { only: pull > 0 ? false : null });
        if (pull > 0) {                                                 // 1 g씩 자른 금과 빠져나간 자리
          c.globalAlpha = Math.min(1, pull * 3); c.fillStyle = '#D9F0F1'; c.fillRect(x - L.cw / 2, L.base - one, L.cw, one + 4); c.strokeStyle = '#fff'; c.lineWidth = 2; c.setLineDash([6, 5]);
          c.beginPath(); for (let v = one; v < bed * L.H - 2; v += one) { c.moveTo(x - L.cw / 2, L.base - v); c.lineTo(x + L.cw / 2, L.base - v); } c.stroke();
        }
        c.restore(); c.strokeStyle = LINE; c.lineWidth = 2.5; glass(); c.stroke();
        if (pull > 0) {                                                 // 가운데로 미끄러져 나온 1 g
          const sx = lerp(x, L.mid + side * (L.cw / 2 + gap), p), W = L.cw - 4; const k = c.createLinearGradient(0, L.base - one, 0, L.base); k.addColorStop(0, FLOC.good[1]); k.addColorStop(1, FLOC.good[2]);
          Props.rect(c, sx - W / 2, L.base - one, W, one, 6, k); c.save(); c.beginPath(); c.roundRect(sx - W / 2 + 1, L.base - one + 1, W - 2, one - 2, 5); c.clip(); S.draw(c, sx, L, bed, T, { only: true }); c.restore();
          c.save(); c.globalAlpha = clamp(p * 3 - 2, 0, 1); Art.text(c, `1 g에 ${j.svi} mL`, sx - (L.nar ? side * 4 : 0), L.base - one - (L.low ? 15 : 20) - (L.nar && !i ? Math.max(0, 27 - .1 * L.H) : 0), { size: L.low ? 13 : 17, w: 700, bg: '#fff' }); c.restore();
        }
        const y = L.base - bed * L.H; if (!end && bed < .94 && L.nar) Props.rect(c, x - L.cw / 2 + 4, y - 21, L.cw - 8, 16, 4, '#C9EBF0e0', null); if (!end && bed < .94) Art.text(c, `${nf(bed * 1000)} mL`, L.nar ? x : x - side * (L.cw / 2 + 12), y - (L.nar ? 13 : 0), { size: L.low ? 13 : 16, w: 700, align: L.nar ? 'center' : i ? 'right' : 'left', col: PAL.ink });
        Art.text(c, L.nar ? `${j.n} MLSS ${nf(j.X)}` : `${j.n}  MLSS ${nf(j.X)} mg/L`, L.nar ? (i ? w - 14 : 14) : x, L.yb + (L.low ? 23 : 32), { size: L.low ? 14 : 18, w: 700, align: L.nar ? (i ? 'right' : 'left') : 'center' });
        Art.text(c, `모노 ${jars[i].M.length}마리`, L.nar ? (i ? w - 14 : 14) : x, L.yb + (L.low ? 41 : 57), { size: L.low ? 13 : 15, w: 500, col: '#CFE8E7', align: L.nar ? (i ? 'right' : 'left') : 'center' });
      });
      if (end) {                                                        // 같은 눈금에서 멈춘 순간
        const y = L.base - .3 * L.H; c.save(); c.globalAlpha = 1 - p * .75; c.strokeStyle = RED; c.lineWidth = 2.5; c.setLineDash([8, 6]); c.beginPath(); for (const x of [L.ax - L.cw / 2 - 6, L.bx + L.cw / 2 + 6]) { c.moveTo(x, y); c.lineTo(lerp(x, L.mid, same), y); } c.stroke(); c.globalAlpha = (1 - p) * clamp(same * 3 - 2, 0, 1); Art.text(c, '둘 다 300 mL', L.mid, y, { size: L.low ? 14 : 18, w: 700, bg: RED, col: '#fff' }); c.restore();
      }
      if (pull >= 1 || !L.nar) Art.text(c, '모노 10마리가 1 g', L.mid, L.yb + (L.low ? 32 : 44), { size: L.low ? 13 : 15, w: 500, col: '#CFE8E7' });
      /* 시계와 선반 위의 모노 */
      const cr = L.low ? 25 : 50, cy = L.low ? 36 : 74; clock(c, L.mid, cy, cr, t); Art.text(c, `${nf(t)}분`, L.mid, cy + cr + (L.low ? 13 : 20), { size: L.low ? 14 : 18, w: 700, col: PAL.ink });
      const my = L.low ? Math.min(156, L.base - .3 * L.H - 24) : lerp(cy + cr, L.base - .3 * L.H, .56), z = L.low ? 46 : 92; const shelf = z * (L.nar ? .6 : .72); c.save(); if (L.low) c.globalAlpha = 1 - p; Props.rect(c, L.mid - shelf, my, shelf * 2, L.low ? 7 : 11, 4, '#F6E9CC');
      Art.mono(c, L.mid - z * .05, my - z * .28 - (g.calm ? 0 : Math.sin(same * Math.PI) * z * .2), z, { mood: pull >= 1 ? 'happy' : end ? 'wow' : 'think', t: T, look: end ? [0, 1] : [Math.sin(T * .8) * .9, .7], tail: !L.low }); c.restore();
    }, { label: '실험대 위 실린더 두 개. 30분 동안 슬러지 경계면이 내려와 둘 다 300 mL에서 멈춰요. 1 g씩 꺼내면 A는 200 mL, B는 100 mL예요.' });

    /* 진단 무대: 실린더 하나, 돋보기, SVI 판정 띠 */
    const drawExam = (g, w, T, L) => {
      const c = g.c, x = L.nar ? 48 + L.cw / 2 : w * .25, lx = L.nar ? w - 104 : w * .68, lr = L.nar ? 88 : L.low ? 96 : Math.min(168, w * .19), ly = L.nar ? Math.min(118, L.yb - 84) : L.base - lr - (L.low ? 14 : 96);
      clock2 = g.calm ? 30 : Math.min(30, clock2 + g.dt * 13); const bed = settle(clock2, now.X, now.svi), cloudy = now.kind === 'pin' ? .9 : 0;
      Props.cylinder(c, { x, y: L.base, w: L.cw, h: L.H, bed, cloud: cloudy, t: T, tone: now.kind === 'pin' ? 'old' : 'good', marks: false }); scale(c, x, L, -1, 100);
      if (now.kind === 'bulk') { c.save(); c.beginPath(); c.rect(x - L.cw / 2 + 2, L.base - bed * L.H, L.cw - 4, bed * L.H); c.clip(); for (let i = 0; i < 9; i++) { const y = L.base - bed * L.H * (i + .5) / 9, q = (i * .618) % 1 - .5; Art.filament(c, Array.from({ length: 9 }, (_, n) => [x + q * L.cw * .5 + (n - 4) * L.cw * .09, y + Math.sin(n * .8 + i * 2) * 5 + (n - 4) * (i % 2 ? 1.5 : -1.5)]), L.low ? 2.4 : 4); } c.restore(); }
      c.save(); c.beginPath(); c.roundRect(x - L.cw / 2 + 2, L.base - L.H, L.cw - 4, L.H + 1, [0, 0, L.cw * .14, L.cw * .14]); c.clip(); now.jar.draw(c, x, L, bed, T); c.restore();
      /* 돋보기: SVI 를 맞히면 열린다 */
      const y0 = L.base - bed * L.H * .5; c.save(); if (!stage) c.globalAlpha = .4; c.strokeStyle = LINE; c.lineWidth = 2; c.setLineDash([5, 5]); c.beginPath(); c.moveTo(x + L.cw * .3, y0 - 7); c.lineTo(lx - lr * .75, ly - lr * .66); c.moveTo(x + L.cw * .3, y0 + 7); c.lineTo(lx - lr * .75, ly + lr * .66); c.stroke(); c.setLineDash([]); c.strokeRect(x + L.cw * .3 - 14, y0 - 7, 14, 14); c.restore();
      c.save(); c.lineCap = 'round'; c.strokeStyle = LINE; c.lineWidth = lr * .17; c.beginPath(); c.moveTo(lx + lr * .74, ly + lr * .74); c.lineTo(lx + lr * 1.02, ly + lr * 1.02); c.stroke(); c.restore();
      if (stage) lens(c, lx, ly, lr, now.kind, T); else { c.beginPath(); c.arc(lx, ly, lr, 0, TAU); c.fillStyle = '#EAF6F5'; c.fill(); c.strokeStyle = LINE; c.lineWidth = 6; c.stroke(); Art.text(c, 'SVI를 맞히면', lx, ly - 10, { size: L.low ? 14 : 17, w: 600, col: '#3C5A62' }); Art.text(c, '플록이 보여요', lx, ly + 12, { size: L.low ? 14 : 17, w: 600, col: '#3C5A62' }); }
      if (!L.low) Art.mono(c, w * .5, L.yb - 24, 78, { mood: stage === 2 ? 'happy' : 'think', hat: true, t: T, look: [stage ? .8 : -.9, -.4], a: joy > 0 ? Math.sin(T * 12) * .06 : 0 });
      /* 판정 띠 */
      const a = L.nar ? 14 : w * .08, b = w - a, at = v => lerp(a, b, clamp(v / 300, 0, 1)), y = L.yb + (L.low ? 30 : 46), h = L.low ? 12 : 18;
      Art.text(c, 'SVI (mL/g)', at(L.nar ? 172 : 185), y - (L.low ? 16 : 22), { size: 13, w: 600, col: '#CFE8E7' });
      ZONE.forEach(([p, q, name, range, col]) => { const on = stage === 2 && now.svi >= p && (now.svi < q || q === 300), mx = (at(p) + at(q)) / 2; Props.rect(c, at(p) + 1, y - h / 2, at(q) - at(p) - 2, h, 5, col, on ? '#fff' : null, 3); Art.text(c, L.nar ? name.replace(' 의심', '').replace('나빠지는 중', '주의') : name, mx, y + h / 2 + (L.low ? 12 : 16), { size: L.low ? 13 : 15, w: on ? 700 : 600 }); Art.text(c, range, mx, y + h / 2 + (L.low ? 28 : 36), { size: 13, w: 500, col: '#CFE8E7' }); });
      list.forEach((s, i) => { if (i > k || (i === k && !stage)) return; const px = at(s.svi), z = L.low ? 7 : 9; c.fillStyle = i === k ? PAL.X : '#fff'; c.strokeStyle = LINE; c.lineWidth = 2.5; c.beginPath(); c.moveTo(px, y + 1); c.lineTo(px - z, y - z * 1.8); c.arc(px, y - z * 1.8, z, Math.PI, 0); c.closePath(); c.fill(); c.stroke(); });
      Art.text(c, `MLSS ${nf(now.X)} mg/L`, x, L.base - L.H - (L.low ? 42 : 46 * clamp(L.cw / 110, .55, 1.5) + 20), { size: L.low ? 14 : 17, w: 700, bg: '#fff' });
    };
    fb.off(); sync();
  };

  /* ============================================================
     4-5 돌려보내기
     유입수는 늘 3컵, 반송슬러지는 3R 컵. 모노 1마리는 한 컵을 1,000 mg/L로 만드는 양이다.
     8,000 mg/L 반송슬러지 한 컵에는 8마리가 있고 3 + 1 = 4컵에 섞이면 컵마다 2마리, 곧 MLSS 2,000 이 된다.
     ============================================================ */
  const GOAL = 2000, xrOf = svi => 1e6 / svi, mixOf = (svi, R) => xrOf(svi) * R / (1 + R), needR = svi => GOAL / (xrOf(svi) - GOAL);
  const exactR = p => (p === 33 ? 1 / 3 : p === 67 ? 2 / 3 : p / 100);              // 33%와 67%는 1컵, 2컵으로 딱 떨어지게
  const tidy = v => nf(v, Math.abs(v - Math.round(v)) < .06 ? 0 : 1);
  const cupN = v => nf(v, Math.abs(v - Math.round(v)) < .006 ? 0 : 2);                      // 식에 적는 컵 수. 그대로 계산해도 같은 답이 나오게 소수 둘째 자리까지
  const cupPlan = (w, h) => {
    const nar = w < 620, low = h < 520, gy = low ? 59 : 98, base = h - (low ? 94 : 172), vw = nar ? 86 : low ? 130 : clamp(w * .19, 130, 200), x = nar ? [72, w / 2, w - 72] : [w * .2, w * .5, w * .8];
    const py = h - (low ? 20 : 52), d = low ? 13 : 24, out = vw / 2 + (nar ? 15 : 34), wall = low ? 5 : 9;
    return { nar, low, gy, base, vw, x, py, d, wall, u: (base - gy - (low ? 4 : 12)) / 9, z: nar ? 21 : low ? 24 : clamp(vw * .225, 32, 42), re: [[x[2] + vw / 2 - 4, base - d], [x[2] + out, base - d], [x[2] + out, py], [x[0] - out, py], [x[0] - out, base - d], [x[0] - vw / 2 + 4, base - d]] };
  };

  /* 알약 [글, 바탕, 글자색]과 기호를 가운데로 나란히 놓는다. CUP 은 패널 식의 칩과 같은 색이다 */
  const CUP = { N: '#EAF0F0', X: '#FFC9D3' };
  const chips = (c, x, y, size, list) => {
    c.font = `700 ${size}px ${FONT}`; const gap = size * .3, w = list.map(p => c.measureText(p[0]).width + (p[1] ? size * 1.4 : 0)); let a = x - (w.reduce((p, q) => p + q, 0) + gap * (w.length - 1)) / 2;
    list.forEach(([t, bg, col], i) => { Art.text(c, t, a + w[i] / 2, y, { size, w: 700, bg, col: col || (bg ? PAL.ink : '#fff') }); a += w[i] + gap; });
  };

  /* 통 셋: 섞기 전, 폭기조, 30분 뒤. svi 와 R 이 바뀌면 컵과 모노가 따라 미끄러진다 */
  const Cups = () => {
    const land = Land(), flocks = [Flock(5), Flock(5), Flock(5)]; let vol = null, flow = 0, sv = 125;
    return (g, w, { svi, R, joy }) => {
      const c = g.c, L = cupPlan(w, g.h), T = g.calm ? 0 : g.t, { u, vw, base, x, z } = L; vol = vol == null ? 3 * R : toward(vol, 3 * R, g, 6); sv = toward(sv, svi, g, 4); flow += g.calm ? 0 : g.dt * (.35 + R) * .16;
      const xr = xrOf(svi), N = 3 * R * xr / 1000, X = mixOf(svi, R), all = 3 + vol, ok = Math.abs(X - GOAL) <= 40;
      land(g, L.gy);
      /* 반송관 */
      Props.pipe(c, L.re, L.d, '#A9674F'); const n = clamp(Math.round(xr / (L.nar ? 1100 : 700)), 2, 16); for (let i = 0; i < n; i++) { const [a, b] = Props.along(L.re, (i / n + flow) % 1); Art.crowd(c, a, b, L.d * .92, { mood: 'sleep', a: T * .5 + i }); }
      const top = v => base - v * u, box = i => [x[i] - vw / 2, L.gy - 8], iy = L.gy + (L.low ? 15 : 34);
      const fill = (i, y0, y1, a, b) => { const k = c.createLinearGradient(0, y0, 0, y1); k.addColorStop(0, a); k.addColorStop(1, b); c.fillStyle = k; c.fillRect(x[i] - vw / 2, y0, vw, y1 - y0 + 1); };
      /* 물을 붓는 화살표(통 사이) */
      for (const i of [0, 1]) { const a = x[i] + vw / 2 + L.wall + 5, b = x[i + 1] - vw / 2 - L.wall - 4, y = base - 1.6 * u; Art.arrow(c, a, y, b, y, { w: L.low ? 3.5 : 6, col: '#CFF1F0' }); }
      [0, 1, 2].forEach(i => {
        const [bx, by] = box(i);
        Props.rect(c, bx - L.wall, by, vw + L.wall * 2, base - by + L.wall, [3, 3, 12, 12], i === 1 ? '#DCE9E8' : '#EFFAFA');
        if (i === 0) Props.pipe(c, [[-20, iy], [bx + 2, iy]], L.low ? 11 : 20, '#7F9A6E');
        c.save(); c.beginPath(); c.roundRect(bx, by - 2, vw, base - by + 2, [0, 0, 8, 8]); c.clip(); c.fillStyle = '#CDEDEA'; c.fillRect(bx, by - 2, vw, base - by + 4);
        const y = top(all), mid = top(vol);
        if (i === 0 && y > iy + 8) {                                      // 관에서 떨어지는 유입수
          const d = L.low ? 10 : 18, e = bx + d * 1.5, fall = () => { c.beginPath(); c.moveTo(bx - 4, iy); c.quadraticCurveTo(e, iy, e, Math.min(iy + d * 1.7, y)); c.lineTo(e, y + 6); c.stroke(); };
          c.strokeStyle = '#A9BE93'; c.lineWidth = d; fall(); c.strokeStyle = '#ffffff70'; c.lineWidth = 2; c.setLineDash([12, 16]); c.lineDashOffset = -T * 130; fall(); c.setLineDash([]);
          for (let q = 0; q < 3; q++) { const k = (T * .75 + q / 3) % 1; Art.food(c, e + Math.sin(q * 4) * d * .2, lerp(iy + d, y + 4, k * k), L.low ? 2.8 : 4.6, T * 2 + q); }
        }
        if (i === 0) { fill(0, y, mid, '#A9BE93', '#7F9A6E'); fill(0, mid, base, '#B57A60', '#8C5442'); for (let q = 0; q < 12; q++) Art.food(c, bx + 10 + ((q * .618) % 1) * (vw - 20) + Math.sin(T + q) * 3, lerp(y + 9, mid - 9, (q + .5) / 12), L.low ? 3 : 5, q + T * .2, .9); }
        if (i === 1) { fill(1, y, base, '#38A7A6', '#0D5662'); c.globalAlpha = clamp(X / 9000, 0, .6); c.fillStyle = '#A9674F'; c.fillRect(bx, y, vw, base - y); c.globalAlpha = 1; for (let q = 0; q < 14; q++) { const k = (q * .618 + T * .22) % 1; Art.bubble(c, bx + 8 + ((q * .381) % 1) * (vw - 16) + Math.sin(T * 2 + q) * 3, lerp(base - 4, y + 5, k), (L.low ? 2 : 3.6) * (.6 + k * .6), .8); } }
        if (i === 2) { fill(2, y, mid, '#A6E3EC', '#5CBBCB'); fill(2, mid, base, '#B57A60', '#7C4433'); }
        /* 컵 눈금 */
        c.strokeStyle = '#ffffffa0'; c.lineWidth = 1.5; c.setLineDash([5, 5]); c.beginPath(); for (let v = 1; v < all - .05; v++) { const q = i === 0 || i === 2 ? (v <= 3 ? all - v : vol - (v - 3)) : v; if (q <= .05) continue; c.moveTo(bx, top(q)); c.lineTo(bx + vw, top(q)); } c.stroke(); c.setLineDash([]);
        if (i !== 1) { c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(bx, mid); c.lineTo(bx + vw, mid); c.stroke(); }
        /* 사상균 실 */
        const f = Math.round(clamp((sv - 150) / 22, 0, 11)); for (let q = 0; q < f; q++) { const h = i === 1 ? all : vol, y0 = base - h * u * (q + .5) / f, q1 = (q * .618) % 1 - .5; Art.filament(c, Array.from({ length: 9 }, (_, m) => [x[i] + q1 * vw * .5 + (m - 4) * vw * .085, y0 + Math.sin(m * .8 + q * 2 + T * .6) * (L.low ? 3 : 5) + (m - 4) * (q % 2 ? 1.6 : -1.6)]), L.low ? 2.4 : 4); }
        /* 모노 */
        const h = i === 1 ? all : vol, count = Math.max(0, Math.ceil(N - .04)), pad = z * .32, H = Math.max(1, h * u - pad * 2);
        flocks[i].go(g, Array.from({ length: count }, (_, k) => ({ x: x[i] + ((k * .618 + .22 + i * .1) % 1 - .5) * (vw - z * 1.1), y: base - pad - H * (k + .5) / count, s: Math.min(1, N - k) })), k => (i === 0 ? { x: bx, y: base - L.d } : { x: x[i], y: base - pad }));
        flocks[i].forEach((a, k) => Art.crowd(c, a.x + (i === 1 ? Math.sin(T * 1.3 + k * 2) * z * .14 : 0), a.y + (i === 1 ? Math.cos(T * 1.1 + k) * z * .1 : 0), z * a.s, { mood: i === 1 ? (Math.sin(T + k * 1.7) > -.3 ? 'chew' : 'happy') : 'sleep', a: (k % 5 - 2) * .14 + (k % 3 ? 0 : Math.PI) + (i === 1 ? Math.sin(T * .7 + k) * .2 : 0) }));
        if (i !== 1) Art.text(c, i ? '맑은 물' : '유입수', x[i], (y + mid) / 2, { size: L.low ? 13 : 16, w: 700, bg: '#ffffffd9' });
        c.restore();
        wave(c, bx, bx + vw, y, T + i); c.strokeStyle = LINE; c.lineWidth = 2.5; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx, base - 8); c.quadraticCurveTo(bx, base, bx + 8, base); c.lineTo(bx + vw - 8, base); c.quadraticCurveTo(bx + vw, base, bx + vw, base - 8); c.lineTo(bx + vw, by); c.stroke();
      });
      /* 통 아래 셈: 그림이 그대로 식이 된다 */
      const slim = w < 880, back = tidy(3 * R) + '컵', sum = tidy(3 + 3 * R) + '컵', sv30 = nf(100 * R / (1 + R)) + '%', z1 = L.low || L.nar ? 14 : 18, z2 = L.low || L.nar ? 13 : 16, y1 = base + L.wall + (L.low ? 13 : 22), y2 = y1 + (L.low ? 23 : 33), W7 = { size: z1, w: 700 };
      Art.text(c, '섞기 전', x[0], y1, W7); chips(c, x[0], y2, z2, [[slim ? '3컵' : '유입수 3컵', CUP.N], ['+'], [slim ? back : '반송 ' + back, CUP.X]]);
      Art.text(c, '폭기조', x[1], y1, W7); chips(c, x[1], y2, z2, [[tidy(N) + '마리', CUP.X], ['÷'], [sum, CUP.N], ...(L.nar ? [] : [['='], [tidy(X / 1000) + '마리', ok ? OKAY : RED, '#fff']])]);
      Art.text(c, L.nar ? '30분 뒤' : '30분 가라앉힌 뒤', x[2], y1, W7); chips(c, x[2], y2, z2, slim ? [['SV ' + sv30]] : [[back, CUP.X], ['÷'], [sum, CUP.N], ['= SV ' + sv30]]);
      /* 목표와 지금 값 */
      const py = L.low ? 17 : 34; Art.text(c, `MLSS ${nf(X)} mg/L`, x[1], py, { size: L.low ? 14 : 21, w: 700, bg: ok ? OKAY : RED, col: '#fff' }); Art.text(c, `목표 ${nf(GOAL)}`, x[1], py + (L.low ? 21 : 33), { size: L.low ? 13 : 15, w: 600, col: PAL.ink });
      const vx = x[1] - (L.nar ? 74 : 170); Props.valve(c, vx, L.py, L.low || L.nar ? 8 : 13, clamp(R, .05, 1)); Art.text(c, `반송비 ${nf(R * 100)}%`, vx + (L.low || L.nar ? 17 : 29), L.py, { size: z2, w: 700, align: 'left', bg: '#fff' });
      Art.text(c, `${L.nar ? '' : '반송슬러지 '}${nf(xr)} mg/L`, x[1] + (L.nar ? 42 : 0), L.py, { size: z2, w: 700, align: 'left', bg: CUP.X });
      const bz = L.low ? 34 : 70; Art.mono(c, (x[1] + x[2]) / 2 + (L.nar ? 0 : 6), L.gy - bz * .32 - (joy > 0 && !g.calm ? Math.abs(Math.sin(g.t * 7)) * 7 : 0), bz, { mood: ok ? 'happy' : X < GOAL ? 'think' : 'wow', hat: true, t: T, look: [-.8, .5], tail: !L.nar });
    };
  };

  /* 반송비 식 셋은 한 그림이다. 슬러지 칸과 물 칸의 비는 그대로이고 읽는 단위만 바뀐다 */
  const sameThing = () => {
    const LOOK = {
      x: { t: '농도', v: [2000, 6000, 8000], u: '', n: ['X', 'Xr − X', 'Xr'], eq: 'R = {X | X_r − X} = {[X:2,000] | [N:8,000] − [X:2,000]} = [R:33%]', say: '칸 아래 숫자는 칸의 길이를 견준 비예요. 그 칸의 농도가 아니에요. 슬러지 칸은 8,000, 물 칸은 0, 모두 섞은 폭기조는 2,000 mg/L예요.' },
      svi: { t: 'SVI', v: [2000, 6000, 8000], u: '', n: ['X', '10⁶/SVI − X', '10⁶/SVI'], eq: 'R = {X | 10⁶/SVI − X} = {[X:2,000] | [N:10⁶/125] − [X:2,000]} = [R:33%]', say: 'Xr 자리에 10⁶/SVI를 넣었어요. SVI 125면 8,000 mg/L예요.' },
      sv: { t: '부피 %', v: [25, 75, 100], u: '%', n: ['SV', '100 − SV', '실린더'], eq: 'R = {SV | 100 − SV} = {[X:25] | [N:100] − [X:25]} = [R:33%]', say: '농도 식의 분자와 분모에 SVI/10⁴ = 0.0125를 곱하면 2,000은 25, 8,000은 100이 돼요.' },
      cup: { t: '컵', v: [1, 3, 4], u: '컵', n: ['반송', '유입수', '폭기조'], eq: 'R = {[X:1컵] | [N:3컵]} = [R:33%]', say: '가라앉은 슬러지 1컵이 물 3컵으로 돌아가요.' },
    };
    let k = 'x', fade = 1; const eq = Eqn(LOOK.x.eq), say = el('p', { html: LOOK.x.say });
    const seg = Seg(Object.entries(LOOK).map(([q, o]) => [q, o.t]), 'x', q => { k = q; fade = 0; eq.set(LOOK[q].eq); say.innerHTML = wj(LOOK[q].say); }, '읽는 단위');
    const box = Mini(184, g => {
      const { c, w } = g, T = g.calm ? 0 : g.t, o = LOOK[k], x0 = 22, W = w - 44, y0 = 62, h = 62, mid = x0 + W / 4; fade = toward(fade, 1, g, 5);
      c.fillStyle = '#CDEDEA'; c.fillRect(0, 0, w, g.h);
      c.save(); c.beginPath(); c.roundRect(x0, y0, W, h, 12); c.clip(); c.fillStyle = '#8AD6DC'; c.fillRect(x0, y0, W, h); const q = c.createLinearGradient(0, y0, 0, y0 + h); q.addColorStop(0, '#B57A60'); q.addColorStop(1, '#7C4433'); c.fillStyle = q; c.fillRect(x0, y0, W / 4, h);
      const N = W < 420 ? 3 : 4, z = clamp(W / 16, 22, 30); for (let i = 0; i < 8; i++) { const r = Math.floor(i / N), left = Math.min(N, 8 - r * N); Art.crowd(c, x0 + 3 + (W / 4 - 6) * (.5 + (i % N - (left - 1) / 2) / N), y0 + h * (r + .5) / Math.ceil(8 / N), z, { mood: 'sleep', a: Math.sin(i * 2) * .3 }); }
      c.strokeStyle = '#ffffffb0'; c.lineWidth = 2; c.setLineDash([5, 5]); c.beginPath(); for (const i of [2, 3]) { c.moveTo(x0 + W * i / 4, y0); c.lineTo(x0 + W * i / 4, y0 + h); } c.stroke(); c.restore();
      Props.rect(c, x0, y0, W, h, 12, null, LINE); c.strokeStyle = LINE; c.lineWidth = 2.5; c.beginPath(); c.moveTo(mid, y0); c.lineTo(mid, y0 + h); c.stroke();
      /* 전체는 위에, 두 칸은 아래에 */
      const brace = (a, b, y, d) => { c.strokeStyle = LINE; c.lineWidth = 2; c.beginPath(); c.moveTo(a + 2, y); c.lineTo(a + 2, y + d * 7); c.lineTo(b - 2, y + d * 7); c.lineTo(b - 2, y); c.stroke(); };
      brace(x0, x0 + W, y0 - 5, -1); brace(x0, mid, y0 + h + 5, 1); brace(mid, x0 + W, y0 + h + 5, 1);
      const nar = W < 420, at = (i, x, y) => { c.save(); c.globalAlpha = fade; Art.text(c, o.n[i], x, y, { size: 14, w: 600, col: '#3C5A62' }); Art.text(c, nf(o.v[i]) + o.u, x, y + 19, { size: nar ? 15 : 17, w: 700, col: PAL.ink }); c.restore(); };
      at(2, x0 + W / 2, 17); at(0, x0 + W / 8, y0 + h + 24); at(1, x0 + W * 5 / 8, y0 + h + 24);
    }, '슬러지 한 칸과 물 세 칸. 농도, SVI, 부피, 컵으로 읽어도 비는 같아요.');
    return el('div', { class: 'card' }, el('h3', { text: '식은 달라도 같은 그림이에요' }), seg, box, eq, say);
  };

  /* 현장: 처리장 모형을 하루 돌린다. 모노 1마리는 MLSS 100 kg.
     하루에 버리는 무게(W, kg)를 정해 두고, 반송 두 배와 폐기 두 배를 견준다 */
  const PLAN = { keep: [3333, 1000], back: [6667, 1000], waste: [3333, 2000] }, total = p => p.X * 3 + p.Mc;      // [반송 m³/d, 폐기 kg/d]
  const stepDay = (p, W, dt) => { for (let d = dt; d > 1e-9; d -= .005) { p.Qw = W * 1000 / p.Xr; p.step(Math.min(d, .005)); } return p; };
  const NEXT = {}; for (const k in PLAN) NEXT[k] = stepDay(PlantSim({ Qr: PLAN[k][0] }), PLAN[k][1], 1);                    // 하루 뒤의 처리장
  const Yard = () => {
    const DAY = 8; let P = null, im = null, key = '', plan, sim, W, hour, on = false, end = null, out, spin = 0, M, seq;      // 하루를 8초로
    /* 자리는 고르게 흩어지는 수열로 정한다. 물속이면 T, 침전지 바닥이면 C, 관 속이면 go */
    const make = zone => { const i = ++seq; return { zone, u: (i * .7548777) % 1, v: (i * .5698403) % 1, f: i * 2.4, s: 1 }; }, has = z => M.filter(m => m.zone === z).length;
    const begin = kind => { const [Qr, w] = PLAN[kind]; plan = kind; sim = PlantSim({ Qr }); W = w; hour = out = seq = 0; M = []; for (let i = 0; i < 66; i++) M.push(make(i < 60 ? 'T' : 'C')); };
    begin('keep');
    const send = (m, path, to) => { if (m) Object.assign(m, { zone: 'go', path, to, k: 0 }); };
    const run = dt => {
      hour = Math.min(24, hour + dt * 24 / DAY); stepDay(sim, W, dt / DAY);
      /* 버린 100 kg 마다 한 마리가 나가고, 자란 만큼 폭기조에서 태어난다 */
      const bed = [P.clar.x, P.clar.y1 - 6], one = z => M.find(m => m.zone === z); out += W * dt / DAY / 100;
      if (out >= 1) { out--; has('C') ? send(one('C'), [bed, ...P.pipes.wa], 'out') : send(one('T'), [...P.pipes.tr, bed, ...P.pipes.wa], 'out'); }
      if (has('C') > Math.round(sim.Mc / 100)) send(one('C'), P.pipes.re, 'T');
      if (M.filter(m => m.to !== 'out').length < Math.round(total(sim) / 100)) { const p = one('T'); M.push({ ...make('T'), u: clamp(p.u + .04, 0, 1), v: p.v, s: .2 }); }
      if (hour >= 24) { on = false; sim = NEXT[plan]; end?.(); }
    };
    return {
      go(kind, done) { begin(kind); end = done; on = true; }, reset() { on = false; begin('keep'); },
      draw(g, w, { joy, proud }) {
        const c = g.c, T = g.calm ? 0 : g.t, k = [w, g.h, g.w, g.dpr].join(); if (k !== key) { key = k; P = Props.plant(w, g.h, { full: g.w }); im = P.still(g); }
        if (on) run(g.dt); const t = P.tank, C = P.clar, u = P.u, z = clamp(Math.sqrt(t.w * t.h / 60) * .62, 17, 40), fast = sim.Qr > 5000;
        c.drawImage(im, 0, 0, g.w, g.h); P.bubbles(g, .8); P.surface(c, T); P.fan(c, T); const bed = P.blanket(c, .05 + .16 * sim.Mc / 600, T), low = C.y1 - z * .42; P.rake(c, T); spin += g.calm ? 0 : g.dt * (fast ? .18 : .09);
        const n = Math.round(sim.Xr / 620); for (let i = 0; i < n; i++) { const [x, y] = Props.along(P.pipes.re, (i / n + spin) % 1); Art.floc(c, x, y, (P.nar ? 5 : 7.5) * u, i + 1); }
        const paint = m => {
          let x, y, a = Math.sin(T * .6 + m.f) * .5, mood = 'sleep'; m.s = Math.min(1, m.s + g.dt * 2);
          if (m.zone === 'go') {
            m.k += g.dt / (g.calm ? .3 : 1.5); [x, y] = Props.along(m.path, m.k);
            if (m.k >= 1) { if (m.to === 'out') { m.gone = true; return; } const q = make('T'); Object.assign(m, { zone: 'T', to: null, u: .02, v: .12, u1: q.u, v1: q.v }); }
          } else if (m.zone === 'T') {
            if (m.u1 != null) { m.u = toward(m.u, m.u1, g, 1.6); m.v = toward(m.v, m.v1, g, 1.6); }
            [x, y] = P.inTank(.03 + m.u * .94, .04 + m.v * .9); x += Math.sin(T * .8 + m.f) * 5; y += Math.cos(T * .6 + m.f) * 5; mood = (m.f + T * .2) % 1 < .6 ? 'chew' : 'happy'; if (Math.sin(m.f * 3) > 0) a += Math.PI;
          } else [x, y] = P.inClar((m.u - .5) * 1.1, (lerp(Math.min(bed + z * .3, low), low, m.v) - C.sf - 8) / (C.y1 - C.sf - 14));
          Art.crowd(c, x, y, z * (m.zone === 'go' ? .8 : 1) * m.s, { mood, a });
        };
        P.clipTank(c, () => M.filter(m => m.zone === 'T').forEach(paint)); M.filter(m => m.zone !== 'T').forEach(paint); M = M.filter(m => !m.gone);
        /* 이름표: 모두 = 폭기조 + 침전지 */
        const nar = P.nar, S = { size: nar ? 13 : 16, w: 700, bg: '#fff' }, mt = Math.round(sim.X * 3 / 100), mc = Math.round(sim.Mc / 100), tx = (t.x0 + t.x1) / 2, y0 = nar ? 17 : 25, y1 = nar ? 45 : 63 * u, mx = nar ? 76 : (tx + C.x) / 2;
        if (!nar) { c.strokeStyle = PAL.ink; c.lineWidth = 2; c.beginPath(); c.moveTo(tx, y1 - 12); c.lineTo(tx, y0); c.lineTo(C.x, y0); c.lineTo(C.x, y1 - 12); c.stroke(); }
        Art.text(c, `처리장 모두 ${mt + mc}마리`, mx, y0, { ...S, bg: PAL.ink, col: '#fff', size: nar ? 13 : 18 }); Art.text(c, hour ? `${nf(hour)}시간 뒤` : '지금', w - (nar ? 14 : 26), y0, { ...S, align: 'right' });
        Art.text(c, `폭기조 ${mt}${nar ? '' : '마리'}`, tx, y1, S); Art.text(c, `침전지 ${mc}${nar ? '' : '마리'}`, C.x, y1, S);
        if (!nar) { const o = { size: 15, w: 600 }, ly = P.reY - 25 * u; Art.text(c, `반송 ${nf(sim.Qr)} m³/d, ${nf(Math.round(sim.Xr / 10) * 10)} mg/L`, P.valve.re[0], ly, o); Art.text(c, `폐기 ${nf(W)} kg/d`, w - 22, ly, { ...o, align: 'right' }); }
        const vr = nar ? 7 : g.h < 520 ? 8 : 10; Props.valve(c, ...P.valve.re, vr, fast ? 1 : .5); Props.valve(c, ...P.valve.wa, vr, W > 1500 ? 1 : .5);
        if (!nar) { const b = 58 * u; Art.mono(c, C.x + C.r + 47 * u, P.gy - b * .34 - (joy > 0 && !g.calm ? Math.abs(Math.sin(g.t * 7)) * 7 : 0), b, { mood: on ? 'work' : proud ? 'happy' : 'think', hat: true, t: T, look: [-.8, .6] }); }
      },
    };
  };

  const sendBack = (root, id) => {
    let svi = 125, pct = 33, phase = 0, joy = 0, wait = 0, tab = 'cup';           // phase 0 균형, 1 SVI 250, 2 SVI 400, 3 마음대로
    const cups = Cups(), yard = Yard(), R = () => exactR(pct);
    Bin.add(() => clearTimeout(wait));
    /* ---- 컵으로 계산 ---- */
    const sS = Slider({ label: '슬러지 용적지수 SVI', unit: 'mL/g', min: 80, max: 400, step: 5, value: svi, ends: ['잘 가라앉음', '벌킹(슬러지 팽화)'] }, v => { svi = v; turn(); });
    const sR = Slider({ label: '반송비', sym: 'R', kind: 'X', unit: '%', min: 10, max: 200, step: 1, value: pct }, v => { pct = v; turn(); });
    const fb = Fb(), eq = Eqn(''), next = Btn('SVI가 250으로 나빠지면?', () => go(), 'go'), sum = el('div', { class: 'p4b-sum' }, eq), hands = el('div', { class: 'p4b-hands' }, sR, sS);
    const pr = Predict(id, {
      q: 'SVI가 125에서 250 mL/g으로 나빠졌어요. MLSS 2,000 mg/L를 지키려면 반송비 33%를 얼마로 바꿔야 할까요?',
      opts: [
        { t: '그대로 33%', why: '반송슬러지가 8,000에서 4,000 mg/L로 묽어져서 33%로는 MLSS가 1,000밖에 안 돼요. 100%까지 올려야 해요.' },
        { t: '두 배인 67%', why: '67%로는 MLSS가 1,600이에요. 반송이 늘면 전체 컵 수도 함께 늘어서 세 배인 100%가 필요해요.' },
        { t: '세 배인 100%', ok: true, why: '반송슬러지가 4,000 mg/L로 묽어졌으니 유입수와 같은 양을 섞어야 2,000이 돼요.' },
      ],
    }, [fb, next, hands, sum]);
    const curve = Chart({ title: 'SVI와 필요한 반송비', h: 230, x: { min: 80, max: 400, label: 'SVI (mL/g)', short: 'SVI', ticks: [100, 200, 300, 400] }, y: { min: 0, max: 400, label: 'MLSS 2,000을 지키는 반송비 (%)', ticks: [0, 100, 200, 300, 400] },
      refs: [{ y: 200, label: '이 처리장 펌프의 한계', left: true }], series: [{ tn: '필요한 반송비 (%)', kind: 'X', data: Array.from({ length: 65 }, (_, i) => [80 + i * 5, 100 * needR(80 + i * 5)]) }] });
    const card = EqCard('컵 셈을 식으로', ['폭기조 농도 = 반송슬러지 농도 × 반송의 몫', '', ''], '10⁶/SVI는 30분 침전만큼 농축됐다고 본 한계 농도예요. 침전지에 슬러지가 넉넉히 쌓여 있을 때만 이 농도로 나와요. 첫 줄의 식은 새로 자라는 몫을 빼고 셈한 간이식이에요.');
    const paint = () => {
      const xr = nf(xrOf(svi)), r = R(), X = nf(mixOf(svi, r)), k = cupN(3 * r), rt = pct === 33 ? '1/3' : pct === 67 ? '2/3' : nf(r, 2);
      eq.set(`MLSS = {[X:${xr}] × [X:${k}컵] | [N:3컵] + [X:${k}컵]} = [R:${X} mg/L]`);
      card.set(null, `X = X_r × {R | 1 + R} = [X:${xr}] × {[N:${rt}] | 1 + [N:${rt}]} = [R:${X} mg/L]`, `X_r = {10⁶ | SVI} = {1,000,000 | [N:${nf(svi)}]} = [X:${xr} mg/L]`);
      curve.live({ points: [{ x: svi, y: Math.min(400, 100 * needR(svi)), kind: 'X' }, { x: svi, y: 100 * r, kind: 'N', label: '지금', pos: r > 1.7 ? 'b' : 't', hollow: true }] });
    };
    const turn = () => { paint(); clearTimeout(wait); wait = setTimeout(check, 500); };
    const offer = t => { next.textContent = t; next.hidden = false; };
    const check = () => {
      if (!next.hidden) return;
      if (phase === 1 && Math.abs(mixOf(svi, R()) - GOAL) <= 40) { joy = 2; pr.reveal(); fb.ok('다시 2,000이 됐어요. 묽어진 슬러지는 유입수와 같은 3컵이 필요해요.'); offer('SVI가 400까지 나빠지면?'); ShowTo(fb, next); }
      if (phase === 2 && pct >= 195) { fb.no('끝까지 올려도 1,667 mg/L예요. 400%가 필요한데 펌프는 200%까지예요. 그래서 벌킹이 무서워요.'); offer('두 손잡이 모두 풀기'); ShowTo(fb, next); }
    };
    const go = () => {
      if (phase === 3) { seg.set('field'); view('field'); return FromTop(field); }
      phase++; next.hidden = true;
      if (phase === 1) { svi = 250; fb.tip('사상균이 늘어 반송슬러지 한 컵의 모노가 8마리에서 4마리로 줄었어요. <b>반송비를 올려</b> MLSS를 2,000으로 되돌리세요.'); }
      if (phase === 2) { svi = 400; pr.root.firstChild.hidden = true; fb.tip('한 컵에 2.5마리뿐이에요. 이번에도 MLSS 2,000을 지켜 보세요.'); }
      if (phase === 3) { svi = 200; pct = 67; sR.set(67, true); sS.lock(false); fb.tip('SVI를 바꾸고, 그때 필요한 반송비를 셈해서 맞춰 보세요. SVI 200이면 67%예요.'); offer('진짜 처리장에서 해 보기'); }
      /* 식의 결과(MLSS)가 조작부 밖으로 밀려나면 보일 만큼 굴린다 */
      sR.lock(false); sS.set(svi, true); turn(); after(60, () => ShowTo(fb, Wide() ? sum : phase === 3 ? hands : sR));
    };

    /* ---- 현장에서는 ---- */
    const DAY = Object.fromEntries(Object.entries(NEXT).map(([k, p]) => [k, [p.X, p.Xr, total(p)].map(v => nf(Math.round(v / 10) * 10))])), tried = new Set(), tell = Fb(), cells = {};
    const row = (k, t) => { cells[k] = ['', '', ''].map(() => el('td')); return el('tr', {}, el('th', { text: t }), cells[k]); }, fill = k => cells[k].forEach((d, i) => { d.textContent = DAY[k][i]; });
    const START = { back: '반송 펌프를 두 배로 돌려요. 하루에 버리는 무게는 그대로예요.', waste: '하루에 버리는 무게를 두 배로 늘려요. 반송은 그대로예요.' };
    const END = { back: `모두 합치면 ${DAY.back[2]} kg, 그대로 둔 처리장은 ${DAY.keep[2]} kg이에요. 컵 셈으로는 MLSS가 ${nf(mixOf(125, 2 / 3))} mg/L지만, 침전지에 쌓인 모노가 6마리뿐이라 금방 바닥나고 반송슬러지가 묽어졌어요.`, waste: `하루에 1,000 kg을 더 버리니 모노가 ${DAY.waste[2]} kg으로 줄었어요.` };
    const ready = () => runs.forEach((b, i) => { b.disabled = false; b.classList.toggle('go', !tried.has(KEY[i]) && (i === 0 || tried.has('back'))); }), KEY = ['back', 'waste'];
    const runs = KEY.map((k, i) => Btn(i ? '폐기를 두 배로' : '반송을 두 배로', () => {
      runs.forEach(b => { b.disabled = true; }); tell.tip(START[k]);
      yard.go(k, () => { fill(k); tried.add(k); ready(); if (tried.size < 2) { tell.tip(END[k]); return Show(tell); } joy = 2; tell.ok(`${END[k]} 반송은 모노를 옮길 뿐이에요. 식구 수를 바꾸는 손잡이는 <b>폐기</b>예요.`); Show(tell); });
    }));
    const field = el('div', { class: 'rest', hidden: true }, el('p', { class: 'lead', html: wj(`하루 돌려 보세요. 모노 1마리는 100 kg이에요. 컵 셈에서 뺐던 자라는 몫이 들어가서, 그대로 두어도 MLSS가 ${DAY.keep[0]} mg/L가 돼요.`) }), el('div', { class: 'row eq' }, runs), tell,
      el('table', { class: 'p4b-tab num' }, el('tr', {}, ['하루 뒤', 'MLSS (mg/L)', '반송슬러지 (mg/L)', '모두 (kg)'].map(t => el('th', { text: t }))), row('keep', '그대로'), row('back', '반송 두 배'), row('waste', '폐기 두 배')));
    const view = v => { tab = v; pr.root.hidden = v !== 'cup'; field.hidden = v !== 'field'; yard.reset(); tell.off(); ready(); }, seg = Seg([['cup', '컵으로 계산'], ['field', '현장에서는']], 'cup', view, '보는 방법');

    const ssNote = More('유입수에도 고형물이 있다면', `<p>유입수가 고형물 X₀를 데리고 오면 그만큼 덜 돌려보내도 돼요. 문제에 “유입수의 SS는 무시한다”는 말이 있으면 X₀는 0이에요.</p><div class="eqn">${eqHTML('R = {X − X_0 | X_r − X}')}</div>`);
    const dayNote = More('며칠 더 두면 MLSS가 오르기도 해요', '<p>반송을 늘리면 반송슬러지가 묽어져요. 버리는 부피(m³/d)를 그대로 두면 버려지는 모노의 무게가 줄어서 며칠 뒤에는 MLSS가 올라가요. 늘어난 까닭은 반송이 아니라 덜 버린 데 있어요.</p>');
    const cupNote = More('비유는 여기까지', '<p>컵은 유입수를 3컵으로 놓고 본 비율이에요. 진짜 처리장에는 하루 10,000 m³가 쉬지 않고 들어오고, 반송비 33%면 하루 3,333 m³를 돌려보내요.</p>');
    const fix = Fix(id, {
      say: '반송을 늘리면 모노가 늘어나지!',
      opts: [
        { t: '침전지에 있던 모노를 옮길 뿐이에요. 총량은 폐기량이 정해요.', ok: true, why: '반송관에서는 모노가 태어나지 않아요. 자란 만큼 버리면 총량이 일정하고, 덜 버리면 늘어요.' },
        { t: '반송관 속에서 모노가 분열해서 늘어나요.', why: '반송관에는 먹이도 산소도 거의 없어요. 모노는 폭기조에서 밥을 먹고 자라요.' },
        { t: '반송을 늘리면 폐슬러지도 저절로 늘어서 모노가 줄어요.', why: '폐기는 따로 있는 손잡이예요. 반송 밸브를 돌려도 버리는 양을 정해 주지 않아요.' },
      ],
      key: '반송은 모노를 옮기고, 폐기는 모노의 총량을 정해요.',
    });
    const sc = Scene(root, { side: true, h: 388, panel: [el('h2', { text: '돌려보내기' }), seg, pr, field], below: [
      el('div', { class: 'cols p4b-flow' }, el('div', { class: 'stack' }, card, sameThing(), ssNote), el('div', { class: 'stack' }, el('div', { class: 'card' }, curve), fix, dayNote, cupNote)),
      Drill('r-xr', 'r-svi', 'r-sv', 'r-ss', 'x-from-r', 'svi-from-r')] });
    Stage(sc.stagebox, g => { const w = sc.free(g); joy = Math.max(0, joy - g.dt); tab === 'cup' ? cups(g, w, { svi, R: R(), joy }) : yard.draw(g, w, { joy, proud: tried.size > 1 }); }, { label: '유입수 3컵에 반송슬러지를 섞으면 폭기조가 되고, 30분 뒤 가라앉은 슬러지가 관을 따라 다시 돌아가요. 현장 탭에서는 처리장을 하루 돌려 봐요.' });
    fb.tip('반송슬러지 한 컵에 모노가 8마리 있어요. 유입수 3컵과 섞이면 4컵에 컵마다 2마리, 곧 MLSS 2,000 mg/L예요.'); sR.lock(true); sS.lock(true); fill('keep'); ready(); paint();
  };

  Course.add({ id: 'plant', nav: '활성슬러지', title: '처리장 소장 되기', topic: '설계와 운전', q: '물은 일곱 시간, 모노는 며칠을 머물러야 할까요?', lec: '강의 7강, 7-2강',
    scenes: [
      { t: '밥상 차리기', d: 'F/M과 용적부하', mount: feast },
      { t: '30분 가라앉히기', d: 'SV30과 SVI', mount: thirty },
      { t: '돌려보내기', d: '반송비', mount: sendBack },
    ] });
}
