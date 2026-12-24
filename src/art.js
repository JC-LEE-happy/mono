/* ============================================================
   art.js  그림: 모노(주인공)와 친구들, 먹이, 산소, 플록, 물
   모든 함수의 첫 인자는 캔버스 컨텍스트 c, 좌표는 중심 기준(px)
   ============================================================ */
const PAL = {
  ink: '#0B2F35', S: '#E08900', Sf: '#FFC233', X: '#E5486B', Xf: '#FF8DA3', O: '#2F7DE1', Of: '#8EC1FF', N: '#5B767C',
  line: '#D5E2E1', mist: '#EFF7F4', deep: '#083C47', water: '#0F6B76', aqua: '#2AA5A5', floc: '#C98A72', flocD: '#9A5B48', white: '#fff',
};
const SKIN = {
  mono: { hi: '#FFB3C0', b: '#F5748E', lo: '#DC4C6F', ln: '#8F1F3C' },        // 모노(보통 세균)
  thin: { hi: '#EBC6CC', b: '#D99FAA', lo: '#BE7E8C', ln: '#7D4A57' },        // 굶은 모노
  dead: { hi: '#DCD6D7', b: '#BFB6B8', lo: '#A3999C', ln: '#6F6568' },        // 죽은 세포
  sasang: { hi: '#CDB4F0', b: '#A283D6', lo: '#7A5AB4', ln: '#43297A' },      // 사상이(사상균)
  nitro: { hi: '#A8E6CB', b: '#58C39A', lo: '#2E9C75', ln: '#0F5A40' },       // 니트로(질산화균)
  nocar: { hi: '#E0BD95', b: '#BE8B57', lo: '#966433', ln: '#573513' },       // 노카(갈색거품)
};
const Art = {};

/* 캡슐 몸통 경로. split 0~1 이면 가운데가 잘록해진다(분열) */
Art.capsule = (c, L, W, split = 0) => {
  const hw = W / 2, hl = L / 2, s = Math.max(hl - hw, 0.01), p = Math.min(hw * 0.9, s), k = hw * (1 - split);
  c.beginPath();
  c.moveTo(-s, -hw);
  if (split > 0) { c.lineTo(-p, -hw); c.bezierCurveTo(-p * .4, -hw, -p * .3, -k, 0, -k); c.bezierCurveTo(p * .3, -k, p * .4, -hw, p, -hw); }
  c.lineTo(s, -hw); c.arc(s, 0, hw, -Math.PI / 2, Math.PI / 2);
  if (split > 0) { c.lineTo(p, hw); c.bezierCurveTo(p * .4, hw, p * .3, k, 0, k); c.bezierCurveTo(-p * .3, k, -p * .4, hw, -p, hw); }
  c.lineTo(-s, hw); c.arc(-s, 0, hw, Math.PI / 2, Math.PI * 1.5); c.closePath();
};

/* ------------------------------------------------------------
   모노
   Art.mono(c, x, y, L, {mood, a, t, fat, look:[-1~1,-1~1], split, skin, alpha, tail, hat})
   mood: happy(기본) hungry(배고픔) chew(씹는 중) full(배부름) starve(굶음)
         sleep(지체기) dead(사멸) wow(놀람) think(생각) boss(안전모) work(힘쓰는 중)
   L 은 몸 길이. 왼쪽을 향해도 얼굴은 뒤집히지 않는다.
   ------------------------------------------------------------ */
Art.mono = (c, x, y, L, o = {}) => {
  const mood = o.mood || 'happy', t = o.t || 0, a = o.a || 0, split = o.split || 0;
  const thin = mood === 'starve', dead = mood === 'dead';
  const fat = (o.fat || 1) * (thin ? 0.76 : mood === 'full' ? 1.14 : 1);
  const S = SKIN[o.skin || (dead ? 'dead' : thin ? 'thin' : 'mono')];
  const W = L * 0.56 * fat, hw = W / 2, hl = L / 2;
  c.save(); c.translate(x, y);
  if (o.alpha != null) c.globalAlpha *= o.alpha;
  if (Math.cos(a) < 0) { c.scale(-1, 1); c.rotate(Math.PI - a); } else c.rotate(a);
  c.lineJoin = c.lineCap = 'round';
  const big = L > 26;
  /* 편모 */
  if (o.tail !== false && !dead) {
    c.strokeStyle = S.lo; c.lineWidth = Math.max(1, L * 0.028);
    const n = big ? 3 : 1, sp = thin ? 2 : mood === 'sleep' ? 0.8 : 7;
    for (let i = 0; i < n; i++) {
      const y0 = (i - (n - 1) / 2) * W * 0.3, len = L * (i === 1 || n === 1 ? 0.62 : 0.5);
      c.beginPath(); c.moveTo(-hl + hw * 0.25, y0 * 0.7);
      for (let k = 1; k <= 12; k++) { const u = k / 12; c.lineTo(-hl + hw * 0.25 - len * u, y0 * (1 + u * 0.9) + Math.sin(u * 7.5 - t * sp + i * 1.3) * L * 0.055 * u); }
      c.stroke();
    }
  }
  /* 섬모(짧은 털) */
  if (big && !dead) {
    c.strokeStyle = S.lo; c.lineWidth = Math.max(1, L * 0.02); c.beginPath();
    for (let i = 0; i < 7; i++) { const px = lerp(-hl + hw * 0.7, hl - hw * 0.7, i / 6), w = Math.sin(t * 3 + i * 2) * L * 0.012, q = split && Math.abs(px) < hw * .5 ? 1 - split * .8 : 1; for (const s of [-1, 1]) { c.moveTo(px, s * hw * q * .96); c.lineTo(px + w, s * (hw * q + L * 0.05)); } }
    c.stroke();
  }
  /* 몸통 */
  Art.capsule(c, L, W, split);
  const gr = c.createLinearGradient(0, -hw, 0, hw); gr.addColorStop(0, S.hi); gr.addColorStop(0.42, S.b); gr.addColorStop(1, S.lo);
  c.fillStyle = gr; c.fill();
  if (big) {
    c.save(); c.clip();
    c.globalAlpha *= 0.5; c.fillStyle = '#fff';
    c.beginPath(); c.ellipse(-hl * 0.42, -hw * 0.56, L * 0.17, W * 0.09, -0.05, 0, TAU); c.fill();
    c.beginPath(); c.ellipse(-hl * 0.42 + L * 0.24, -hw * 0.58, L * 0.035, W * 0.07, 0, 0, TAU); c.fill();
    c.globalAlpha *= 0.5; c.fillStyle = S.ln; // 핵양체(DNA) 무늬
    c.beginPath(); c.ellipse(-hl * 0.42, hw * 0.24, L * 0.1, W * 0.1, 0.3, 0, TAU); c.fill();
    c.restore();
  }
  c.strokeStyle = S.ln; c.lineWidth = Math.max(1, L * 0.032); Art.capsule(c, L, W, split); c.stroke();
  /* 얼굴 */
  const fx = hl - hw * 1.04, r = W * 0.165, d = W * 0.235, ey = -W * 0.07;
  if (L < 15) {
    c.fillStyle = S.ln; for (const s of [-1, 1]) { c.beginPath(); c.arc(fx + s * d * .9, ey, Math.max(.8, r * .7), 0, TAU); c.fill(); }
    c.restore(); return;
  }
  const lk = o.look || [0.35, 0], INK = '#2A0E18', lw = Math.max(1.1, L * 0.032);
  const cheek = (dx, rr, al) => { c.save(); c.globalAlpha *= al; c.fillStyle = '#FF3D6A'; c.beginPath(); c.arc(fx + dx, W * 0.15, rr, 0, TAU); c.fill(); c.restore(); };
  c.strokeStyle = INK; c.lineWidth = lw;
  const eyes = (R, pr, dy = 0) => { for (const s of [-1, 1]) {
    c.fillStyle = '#fff'; c.beginPath(); c.arc(fx + s * d, ey, R, 0, TAU); c.fill();
    c.fillStyle = INK; c.beginPath(); c.arc(fx + s * d + lk[0] * (R - pr) * .9, ey + (lk[1] + dy) * (R - pr) * .9, pr, 0, TAU); c.fill();
    if (L > 22) { c.fillStyle = '#fff'; c.beginPath(); c.arc(fx + s * d + lk[0] * (R - pr) * .9 - pr * .3, ey + (lk[1] + dy) * (R - pr) * .9 - pr * .35, pr * .34, 0, TAU); c.fill(); }
  } };
  const arcs = up => { for (const s of [-1, 1]) { c.beginPath(); c.arc(fx + s * d, ey + (up ? r * .45 : -r * .25), r * .8, up ? Math.PI * 1.12 : Math.PI * .12, up ? Math.PI * 1.88 : Math.PI * .88); c.stroke(); } };
  const smile = (w, h, y = W * .15) => { c.beginPath(); c.moveTo(fx - w, y); c.quadraticCurveTo(fx, y + h, fx + w, y); c.stroke(); };
  const mouthO = (rx, ry, y = W * .22) => { c.fillStyle = '#6E1230'; c.beginPath(); c.ellipse(fx, y, rx, ry, 0, 0, TAU); c.fill(); if (L > 24) { c.fillStyle = '#FF8FA6'; c.beginPath(); c.ellipse(fx, y + ry * .55, rx * .62, ry * .4, 0, 0, TAU); c.fill(); } };
  const brow = (k) => { for (const s of [-1, 1]) { c.beginPath(); c.moveTo(fx + s * (d + r * .8), ey - r * (1.25 - k)); c.lineTo(fx + s * (d - r * .7), ey - r * (1.25 + k)); c.stroke(); } };
  switch (mood) {
    case 'hungry': eyes(r * 1.12, r * .62, -.1); brow(.28); mouthO(W * .13, W * (.12 + .05 * Math.sin(t * 7))); break;
    case 'chew': { const m = Math.sin(t * 9); cheek(-d * 1.25, W * .13, .38); cheek(d * 1.25, W * (.13 + .02 * m), .38); arcs(true); c.beginPath(); c.ellipse(fx, W * .2 + m * W * .012, W * .085, W * (.035 + .02 * Math.abs(m)), 0, 0, TAU); c.stroke(); break; }
    case 'full': cheek(-d * 1.3, W * .1, .32); cheek(d * 1.3, W * .1, .32); arcs(true); smile(W * .15, W * .15); break;
    case 'starve': eyes(r, r * .55, .35); c.fillStyle = S.b; for (const s of [-1, 1]) { c.beginPath(); c.arc(fx + s * d, ey, r * 1.08, Math.PI * 1.02, Math.PI * 1.98); c.fill(); } for (const s of [-1, 1]) { c.beginPath(); c.moveTo(fx + s * d - r, ey - r * .12); c.lineTo(fx + s * d + r, ey - r * .12); c.stroke(); } c.beginPath(); c.moveTo(fx - W * .13, W * .23); c.quadraticCurveTo(fx - W * .06, W * .16, fx, W * .22); c.quadraticCurveTo(fx + W * .06, W * .28, fx + W * .13, W * .2); c.stroke(); break;
    case 'sleep': arcs(false); c.beginPath(); c.ellipse(fx, W * .2, W * .045, W * (.05 + .015 * Math.sin(t * 2)), 0, 0, TAU); c.stroke();
      if (big) { c.save(); if (Math.cos(a) < 0) c.scale(-1, 1); c.fillStyle = '#fff'; for (let i = 0; i < 2; i++) { const u = ((t * .35 + i * .5) % 1); c.globalAlpha = (o.alpha ?? 1) * Math.sin(u * Math.PI); c.font = `700 ${L * (.13 + .1 * u)}px sans-serif`; c.fillText('z', (Math.cos(a) < 0 ? -1 : 1) * (hl * .8 + u * L * .22) - L * .05, -hw - u * L * .3); } c.restore(); } break;
    case 'dead': for (const s of [-1, 1]) { c.beginPath(); c.moveTo(fx + s * d - r * .6, ey - r * .6); c.lineTo(fx + s * d + r * .6, ey + r * .6); c.moveTo(fx + s * d + r * .6, ey - r * .6); c.lineTo(fx + s * d - r * .6, ey + r * .6); c.stroke(); } c.beginPath(); c.moveTo(fx - W * .1, W * .22); c.lineTo(fx + W * .1, W * .22); c.stroke(); break;
    case 'wow': eyes(r * 1.25, r * .5); mouthO(W * .075, W * .1); break;
    case 'think': eyes(r * 1.05, r * .6, -.75); for (const [s, a, b] of [[-1, 1.34, 1.3], [1, 1.62, 1.86]]) { c.beginPath(); c.moveTo(fx + s * (d - r * .7), ey - r * a); c.lineTo(fx + s * (d + r * .8), ey - r * b); c.stroke(); } c.beginPath(); c.moveTo(fx - W * .09, W * .22); c.lineTo(fx + W * .1, W * .17); c.stroke(); break;
    case 'work': eyes(r * 1.02, r * .62); brow(-.42); c.beginPath(); c.moveTo(fx - W * .11, W * .22); c.quadraticCurveTo(fx, W * .12, fx + W * .11, W * .22); c.stroke(); break;
    default: cheek(-d * 1.55, W * .075, .3); cheek(d * 1.45, W * .075, .3); eyes(r * 1.05, r * .64); smile(W * .11, W * .12);
  }
  /* 안전모 */
  if (mood === 'boss' || o.hat) {
    c.save(); c.translate(fx - W * .02, -hw * .62); c.rotate(.12); c.fillStyle = '#fff'; c.strokeStyle = PAL.ink; c.lineWidth = lw;
    c.beginPath(); c.arc(0, 0, W * .42, Math.PI, 0); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = PAL.aqua; c.beginPath(); c.rect(-W * .075, -W * .47, W * .15, W * .42); c.fill(); c.stroke();
    c.fillStyle = '#fff'; c.beginPath(); c.roundRect(-W * .52, -W * .05, W * 1.1, W * .11, W * .05); c.fill(); c.stroke(); c.restore();
  }
  c.restore();
};

/* 무리용 빠른 모노: 몸은 미리 그려 둔 그림을 쓴다. 수십~수백 마리일 때 사용 */
const _sp = new Map();
Art.crowd = (c, x, y, L, o = {}) => {
  const q = Math.max(4, Math.round(L / 2) * 2), mood = o.mood || 'happy', fat = Math.round((o.fat || 1) * 10) / 10;
  const sp = o.split ? Math.round(o.split * 5) / 5 : 0, k = [mood, q, fat, o.skin || '', sp].join();
  let s = _sp.get(k);
  if (!s) {
    const R = 2, m = q * 0.75, cv = document.createElement('canvas'); cv.width = cv.height = Math.ceil((q + 2 * m) * R);
    const d = cv.getContext('2d'); d.scale(R, R); Art.mono(d, q / 2 + m, q / 2 + m, q, { mood, fat, skin: o.skin, split: sp, t: .5 });
    if (_sp.size > 260) _sp.clear();
    _sp.set(k, s = { cv, z: q + 2 * m });
  }
  const a = o.a || 0; c.save(); c.translate(x, y); if (o.alpha != null) c.globalAlpha *= o.alpha;
  if (Math.cos(a) < 0) { c.scale(-1, 1); c.rotate(Math.PI - a); } else c.rotate(a);
  const f = L / q; c.drawImage(s.cv, -s.z * f / 2, -s.z * f / 2, s.z * f, s.z * f); c.restore();
};

/* 먹이: 포도당 고리에서 따온 호박색 육각형 */
Art.food = (c, x, y, r, a = 0, alpha = 1) => {
  c.save(); c.globalAlpha *= alpha; c.translate(x, y); c.rotate(a); c.lineJoin = 'round';
  c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(Math.cos(i * TAU / 6) * r, Math.sin(i * TAU / 6) * r); c.closePath();
  c.fillStyle = '#FFC233'; c.fill(); if (r > 2.6) { c.strokeStyle = '#B87200'; c.lineWidth = Math.max(.9, r * .16); c.stroke(); }
  if (r > 5) { c.strokeStyle = '#FFE9A8'; c.lineWidth = r * .16; c.beginPath(); c.moveTo(Math.cos(3.4) * r * .62, Math.sin(3.4) * r * .62); c.lineTo(Math.cos(4.2) * r * .62, Math.sin(4.2) * r * .62); c.stroke(); }
  c.restore();
};
/* 원자 공: kind C H O N. 글자를 넣으려면 txt:true */
const ATOM = { C: ['#4B5B60', '#fff', '#26343A'], H: ['#F4F7F7', '#0B2F35', '#8FA5A8'], O: ['#5AA2F5', '#fff', '#1B4F99'], N: ['#58C39A', '#07382A', '#0F5A40'] };
Art.atom = (c, x, y, r, kind, txt = true) => {
  const [f, tx, ln] = ATOM[kind]; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = f; c.fill(); c.strokeStyle = ln; c.lineWidth = Math.max(1, r * .12); c.stroke();
  c.save(); c.globalAlpha *= .45; c.fillStyle = '#fff'; c.beginPath(); c.arc(x - r * .34, y - r * .38, r * .24, 0, TAU); c.fill(); c.restore();
  if (txt && r > 6) { c.fillStyle = tx; c.font = `700 ${r * 1.05}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(kind, x, y + r * .06); }
};
Art.o2 = (c, x, y, r, a = 0, alpha = 1) => { c.save(); c.globalAlpha *= alpha; c.translate(x, y); c.rotate(a); Art.atom(c, -r * .8, 0, r, 'O', false); Art.atom(c, r * .8, 0, r, 'O', false); c.restore(); };
Art.co2 = (c, x, y, r, a = 0, alpha = 1) => { c.save(); c.globalAlpha *= alpha; c.translate(x, y); c.rotate(a); Art.atom(c, -r * 1.35, 0, r * .85, 'O', false); Art.atom(c, r * 1.35, 0, r * .85, 'O', false); Art.atom(c, 0, 0, r, 'C', false); c.restore(); };
Art.h2o = (c, x, y, r, a = 0, alpha = 1) => { c.save(); c.globalAlpha *= alpha; c.translate(x, y); c.rotate(a); Art.atom(c, -r * .95, r * .6, r * .62, 'H', false); Art.atom(c, r * .95, r * .6, r * .62, 'H', false); Art.atom(c, 0, 0, r, 'O', false); c.restore(); };
/* 공기방울 */
Art.bubble = (c, x, y, r, alpha = 1) => { c.save(); c.globalAlpha *= alpha; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = '#ffffff22'; c.fill(); c.strokeStyle = '#ffffffb0'; c.lineWidth = Math.max(.8, r * .13); c.stroke(); if (r > 3) { c.beginPath(); c.arc(x, y, r * .62, 3.5, 4.4); c.lineCap = 'round'; c.strokeStyle = '#fff'; c.stroke(); } c.restore(); };

/* 플록: 미생물 덩어리. seed 가 같으면 모양이 같다. tone: good(갈색) young(엷은) old(어두운) */
const FLOC = { good: ['#CF9279', '#A9674F', '#7C4433'], young: ['#E6BFA9', '#CC987E', '#9C6B55'], old: ['#A98274', '#80594B', '#55392F'], black: ['#7D7470', '#544C49', '#332D2B'] };
Art.floc = (c, x, y, r, seed = 1, o = {}) => {
  const R = Rng(seed * 7919 + 13), [f, m, l] = FLOC[o.tone || 'good'];
  c.save(); c.translate(x, y); c.rotate(o.a || 0); if (o.alpha != null) c.globalAlpha *= o.alpha;
  const n = r > 14 ? 9 : 6, B = []; for (let i = 0; i < n; i++) { const a = i / n * TAU + R.range(-.3, .3), d = r * R.range(.38, .62); B.push([Math.cos(a) * d, Math.sin(a) * d * .86, r * R.range(.34, .5)]); }
  B.push([0, 0, r * .6]);
  c.fillStyle = l; for (const [bx, by, br] of B) { c.beginPath(); c.arc(bx, by, br + Math.max(.8, r * .05), 0, TAU); c.fill(); }
  c.fillStyle = m; for (const [bx, by, br] of B) { c.beginPath(); c.arc(bx, by, br, 0, TAU); c.fill(); }
  if (r > 7) { c.fillStyle = f; for (const [bx, by, br] of B) { c.beginPath(); c.arc(bx - br * .16, by - br * .2, br * .66, 0, TAU); c.fill(); } }
  if (r > 13) for (let i = 0; i < Math.min(7, r / 5); i++) { const a = i / Math.min(7, r / 5) * TAU + R.range(-.3, .3), d = r * R.range(.3, .62), L = clamp(r * .27, 6, 20); Art.crowd(c, Math.cos(a) * d, Math.sin(a) * d * .8, L, { a: R() * TAU, mood: o.mood || 'happy' }); }
  c.restore();
};
/* 사상균 실: 점들을 따라 마디가 이어진 긴 실 */
Art.filament = (c, pts, w = 5, skin = 'sasang') => {
  const S = SKIN[skin]; c.save(); c.lineCap = c.lineJoin = 'round';
  const path = () => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); };
  path(); c.strokeStyle = S.ln; c.lineWidth = w + 2; c.stroke(); path(); c.strokeStyle = S.b; c.lineWidth = w; c.stroke();
  path(); c.strokeStyle = S.hi; c.lineWidth = w * .3; c.setLineDash([w * 1.4, w * .9]); c.stroke(); c.restore();
};
/* 물방울 캐릭터 */
Art.drop = (c, x, y, r, o = {}) => {
  c.save(); c.translate(x, y); c.rotate(o.a || 0); if (o.alpha != null) c.globalAlpha *= o.alpha; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(0, -r * 1.45); c.bezierCurveTo(r * .55, -r * .65, r, -r * .2, r, r * .25); c.arc(0, r * .25, r, 0, Math.PI); c.bezierCurveTo(-r, -r * .2, -r * .55, -r * .65, 0, -r * 1.45); c.closePath();
  c.fillStyle = o.fill || '#9FE0EE'; c.fill(); c.strokeStyle = '#1B6E86'; c.lineWidth = Math.max(1, r * .1); c.stroke();
  c.save(); c.globalAlpha *= .7; c.fillStyle = '#fff'; c.beginPath(); c.ellipse(-r * .42, -r * .02, r * .16, r * .34, .35, 0, TAU); c.fill(); c.restore();
  if (r > 7) { const I = '#0B3542'; c.fillStyle = I; for (const s of [-1, 1]) { c.beginPath(); c.arc(s * r * .32 + r * .1, r * .22, r * .12, 0, TAU); c.fill(); } c.strokeStyle = I; c.lineWidth = Math.max(1, r * .09); c.lineCap = 'round'; c.beginPath(); c.arc(r * .1, r * .38, r * .2, .25, Math.PI - .25); c.stroke(); }
  c.restore();
};

/* 물속 배경. top: 수면 높이(px), 0이면 화면 전체가 물속 */
Art.water = (g, o = {}) => {
  const { c, w, h } = g, top = o.top || 0, t = g.calm ? 0 : g.t;
  if (top > 0) { c.fillStyle = o.sky || '#CDEDEA'; c.fillRect(0, 0, w, top + 8); }
  const gr = c.createLinearGradient(0, top, 0, h); const col = o.col || ['#2BA0A4', '#127681', '#084955'];
  gr.addColorStop(0, col[0]); gr.addColorStop(.45, col[1]); gr.addColorStop(1, col[2]);
  c.fillStyle = gr; c.beginPath(); c.moveTo(0, h); c.lineTo(0, top);
  if (top > 0) for (let x = 0; x <= w + 12; x += 12) c.lineTo(x, top + Math.sin(x * .021 + t * 1.3) * 3 + Math.sin(x * .05 - t) * 1.5); else c.lineTo(w, 0);
  c.lineTo(w, h); c.closePath(); c.fill();
  if (o.rays !== false) { c.save(); c.beginPath(); c.rect(0, top + 5, w, h); c.clip(); for (let i = 0; i < 5; i++) { const x = w * (i + .3) / 4.6 + Math.sin(t * .18 + i * 2) * 26, ww = w * .035 + 22 + i % 2 * 26; const lg = c.createLinearGradient(0, top, 0, h * .85); lg.addColorStop(0, '#ffffff17'); lg.addColorStop(1, '#ffffff00'); c.fillStyle = lg; c.beginPath(); c.moveTo(x, top); c.lineTo(x + ww, top); c.lineTo(x + ww - h * .28, h); c.lineTo(x - h * .34, h); c.fill(); } c.restore(); }
  c.fillStyle = '#ffffff'; for (let i = 0; i < Math.min(46, w / 16); i++) { const X = ((i * 137.5 + t * (3 + i % 4)) % (w + 20)) - 10, Y = top + 14 + ((i * 89.3 + Math.sin(t * .4 + i) * 9) % Math.max(20, h - top - 20)); c.globalAlpha = .07 + (i % 5) * .025; c.beginPath(); c.arc(X, Y, 1 + i % 3 * .7, 0, TAU); c.fill(); }
  c.globalAlpha = 1;
};
const FONT = '"IBM Plex Sans KR","IBM Plex Sans","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
/* 무대 위 글자. {size, w:굵기, col, align, bg:'#fff' 배경 알약} */
Art.text = (c, s, x, y, o = {}) => {
  const z = o.size || 15; c.save(); c.font = `${o.w || 600} ${z}px ${o.disp ? '"Bagel Fat One",' : ''}${FONT}`; c.textAlign = o.align || 'center'; c.textBaseline = 'middle';
  const m = c.measureText(s).width;
  if (o.bg) { const px = z * .7, ph = z * 1.75, x0 = o.align === 'left' ? x - px : o.align === 'right' ? x - m - px : x - m / 2 - px; c.fillStyle = o.bg; c.beginPath(); c.roundRect(x0, y - ph / 2, m + px * 2, ph, ph / 2); c.fill(); }
  c.fillStyle = o.col || (o.bg ? PAL.ink : '#fff'); c.fillText(s, x, y + z * .04); c.restore(); return m;
};
/* 이름표와 지시선 */
Art.tag = (c, s, x, y, tx, ty, o = {}) => { c.save(); c.strokeStyle = o.line || '#ffffffcc'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(tx, ty); c.lineTo(x, y); c.stroke(); c.beginPath(); c.arc(tx, ty, 3, 0, TAU); c.fillStyle = '#fff'; c.fill(); c.restore(); Art.text(c, s, x, y, { bg: '#fff', size: 14, ...o }); };
/* 화살표 */
Art.arrow = (c, x1, y1, x2, y2, o = {}) => { const a = Math.atan2(y2 - y1, x2 - x1), w = o.w || 4, k = w * 2.2; c.save(); c.strokeStyle = c.fillStyle = o.col || '#fff'; c.lineWidth = w; c.lineCap = 'round'; if (o.dash) { c.setLineDash(o.dash); c.lineDashOffset = -(o.off || 0); } c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2 - Math.cos(a) * k, y2 - Math.sin(a) * k); c.stroke(); c.setLineDash([]); c.translate(x2, y2); c.rotate(a); c.beginPath(); c.moveTo(0, 0); c.lineTo(-k * 1.3, -k * .8); c.lineTo(-k * 1.3, k * .8); c.closePath(); c.fill(); c.restore(); };
