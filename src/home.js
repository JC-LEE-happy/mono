/* ============================================================
   home.js  첫 화면: 처리장 단면 지도와 단원 안내
   도시 → 폭기조 → 침전지 → 하천 순서로 물이 흐르고, 슬러지는 되돌아온다.
   ============================================================ */
/* 처음 온 학생이 먼저 볼 장면 */
const CORE = ['monod-1', 'growth-1', 'cod-3', 'plant-1', 'plant-2', 'plant-6'];
function Home(root) {
  const all = Course.flat(), got = all.filter(x => Stars.has(x.id)).length, prog = got / all.length;
  const mix = (a, b, k = prog ** .7) => 'rgb(' + [1, 3, 5].map(i => Math.round(lerp(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), k))).join(',') + ')';
  /* ---- 자리 배치: 넓은 화면과 휴대폰 화면 ---- */
  const plan = (w, h) => {
    const nar = w < 760, gy = Math.round(h * (nar ? 0.5 : 0.47)), u = nar ? 0.72 : clamp(h / 680, 0.75, 1.1);
    const tank = nar ? { x0: w * .05, x1: w * .6, y0: gy - 8, y1: h * .9 } : { x0: w * .165, x1: w * .545, y0: gy - 10, y1: h * .875 };
    const cx = nar ? w * .81 : w * .735, cr = nar ? w * .145 : w * .094;
    return { nar, gy, u, w, h, tank, cl: { x: cx, r: cr, y0: gy - 10, ys: gy + (h - gy) * .42, y1: h * .86 }, river: nar ? w + 40 : w * .872 };
  };
  let P = null, back = null;

  /* ---- 움직이지 않는 그림은 한 번만 그려 둔다 ---- */
  const INK = '#083C47';
  const paintBack = (c, w, h) => {
    const { gy, u, tank: T, cl: C, river: RX, nar } = P;
    const rect = (x, y, ww, hh, r, f, s = INK, lw = 2.5) => { c.beginPath(); c.roundRect(x, y, ww, hh, r); if (f) { c.fillStyle = f; c.fill(); } if (s) { c.strokeStyle = s; c.lineWidth = lw; c.stroke(); } };
    /* 하늘과 언덕 */
    let gr = c.createLinearGradient(0, 0, 0, gy); gr.addColorStop(0, '#8FD8D6'); gr.addColorStop(1, '#D9F3EC'); c.fillStyle = gr; c.fillRect(0, 0, w, gy + 2);
    if (!nar) { c.fillStyle = '#FFFFFF66'; c.beginPath(); c.arc(w * .83, h * .11, 46 * u, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(w * .83, h * .11, 32 * u, 0, TAU); c.fill(); }
    const hill = (y, amp, f, k) => { c.fillStyle = f; c.beginPath(); c.moveTo(0, gy + 2); for (let x = 0; x <= w + 8; x += 8) c.lineTo(x, y + Math.sin(x * .0042 * k + k) * amp + Math.sin(x * .011 + k * 3) * amp * .35); c.lineTo(w, gy + 2); c.fill(); };
    hill(gy - 74 * u, 22 * u, '#A9DFCF', 1); hill(gy - 38 * u, 16 * u, '#83CDB8', 1.7);
    for (let i = 0; i < (nar ? 5 : 15); i++) { const x = (i * 211.7 + 60) % w, y = gy - 6, s = (12 + i * 7 % 9) * u; c.fillStyle = '#4FAE93'; c.beginPath(); c.arc(x, y - s * 1.5, s, 0, TAU); c.arc(x - s * .7, y - s * .8, s * .8, 0, TAU); c.arc(x + s * .7, y - s * .8, s * .8, 0, TAU); c.fill(); c.fillStyle = '#2F7F6C'; c.fillRect(x - 2, y - s, 4, s + 6); }
    /* 땅속 */
    gr = c.createLinearGradient(0, gy, 0, h); gr.addColorStop(0, '#0E5560'); gr.addColorStop(1, '#062C36'); c.fillStyle = gr; c.fillRect(0, gy, w, h - gy);
    const R = Rng(5); for (let i = 0; i < w / 9; i++) { c.fillStyle = i % 3 ? '#ffffff0d' : '#00000022'; c.beginPath(); c.ellipse(R() * w, gy + 22 + R() * (h - gy - 26), R.range(3, 15), R.range(2, 7), R() * 3, 0, TAU); c.fill(); }
    c.fillStyle = '#57B28F'; c.beginPath(); c.moveTo(0, gy - 3); c.lineTo(w, gy - 3); c.lineTo(w, gy + 9); for (let x = w; x >= 0; x -= 9) c.lineTo(x, gy + 9 + (x / 9 % 2 ? 5 : 0)); c.fill();
    /* 도시 */
    if (!nar) {
      const B = [[.006, 60, 74], [.05, 46, 104], [.087, 58, 66]];
      for (const [bx, bw, bh] of B) { const x = bx * w; rect(x, gy - bh * u, bw * u, bh * u, 5, '#F7FCFB'); c.fillStyle = '#4C8E96'; for (let a = 0; a < 3; a++) for (let b = 0; b < Math.floor(bh / 24); b++) c.fillRect(x + (9 + a * (bw - 16) / 3) * u, gy - (bh - 11 - b * 21) * u, 9 * u, 11 * u); }
      /* 송풍기실 */
      const bx = w * .134, by = gy - 46 * u; rect(bx, by, 52 * u, 46 * u, 5, '#E3EFEE'); c.fillStyle = INK; c.beginPath(); c.moveTo(bx - 5, by); c.lineTo(bx + 26 * u, by - 17 * u); c.lineTo(bx + 52 * u + 5, by); c.fill();
      c.beginPath(); c.arc(bx + 26 * u, by + 23 * u, 15 * u, 0, TAU); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.5; c.stroke();
      P.fan = [bx + 26 * u, by + 23 * u, 13 * u];
    }
    /* 관: 유입, 이송, 방류, 반송, 폐기 */
    const pipe = (pts, d, f, edge = INK) => { c.lineJoin = 'round'; c.lineCap = 'butt'; for (const [k, s] of [[d + 5, edge], [d, f]]) { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.strokeStyle = s; c.lineWidth = k; c.stroke(); } c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y - d * .26) : c.moveTo(x, y - d * .26))); c.strokeStyle = '#ffffff30'; c.lineWidth = d * .16; c.stroke(); };
    const d = 20 * u, inY = gy + 44 * u, trY = gy + 34 * u, reY = h - (nar ? 18 : 30 * u), rx = nar ? w * .022 : w * .148;
    P.pipes = { in: [[-20, inY], [T.x0 + 4, inY]], re: [[C.x, C.y1 - 4], [C.x, reY], [rx, reY], [rx, inY + d * 1.7], [T.x0 + 4, inY + d * 1.7]], tr: [[T.x1 - 4, trY], [C.x - C.r * .2, trY]], ef: [[C.x + C.r - 4, gy + 20 * u], [RX + 14, gy + 20 * u]] };
    pipe(P.pipes.re, d * .8, '#A9674F'); if (!nar) { pipe([[C.x, reY], [RX - 70 * u, reY]], d * .8, '#A9674F'); rect(RX - 92 * u, reY - 26 * u, 62 * u, 42 * u, 6, '#8C5442'); for (let i = 0; i < 5; i++) Art.floc(c, RX - (80 - i * 11) * u, reY - (26 + i % 2 * 5) * u, 10 * u, i + 2, { tone: 'old' }); }
    pipe(P.pipes.in, d * 1.25, '#6E7F63'); if (!nar) pipe(P.pipes.ef, d, '#7CCBE0');
    /* 폭기조 */
    const wall = 9 * u + 3; rect(T.x0 - wall, T.y0, T.x1 - T.x0 + wall * 2, T.y1 - T.y0 + wall, [0, 0, 12, 12], '#DCE9E8');
    c.save(); c.beginPath(); c.roundRect(T.x0, T.y0 - 2, T.x1 - T.x0, T.y1 - T.y0 + 2, [0, 0, 8, 8]); c.clip();
    c.fillStyle = '#CDEDEA'; c.fillRect(T.x0, T.y0 - 3, T.x1 - T.x0, 40); gr = c.createLinearGradient(0, T.y0, 0, T.y1); gr.addColorStop(0, '#38A7A6'); gr.addColorStop(.5, '#1B8189'); gr.addColorStop(1, '#0D5662'); c.fillStyle = gr; c.fillRect(T.x0, T.y0 + 17 * u, T.x1 - T.x0, T.y1); c.restore();
    c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath(); c.moveTo(T.x0, T.y0); c.lineTo(T.x0, T.y1 - 8); c.quadraticCurveTo(T.x0, T.y1, T.x0 + 8, T.y1); c.lineTo(T.x1 - 8, T.y1); c.quadraticCurveTo(T.x1, T.y1, T.x1, T.y1 - 8); c.lineTo(T.x1, T.y0); c.stroke();
    /* 공기관과 산기관 */
    const ay = T.y1 - 15 * u; c.strokeStyle = INK; c.lineWidth = 9 * u + 4; c.lineJoin = 'round'; const air = () => { c.beginPath(); if (nar) c.moveTo(T.x0 + 14, T.y0 - 16); else c.moveTo(P.fan[0] + 26 * u, gy - 18 * u); c.lineTo(T.x0 + 16 * u, nar ? T.y0 - 16 : gy - 18 * u); c.lineTo(T.x0 + 16 * u, ay); c.lineTo(T.x1 - 16 * u, ay); c.stroke(); }; air(); c.strokeStyle = '#69A9F2'; c.lineWidth = 9 * u; air();
    P.dif = []; const nd = nar ? 5 : 8; for (let i = 0; i < nd; i++) { const x = lerp(T.x0 + 48 * u, T.x1 - 30 * u, i / (nd - 1)); P.dif.push([x, ay - 9 * u]); rect(x - 11 * u, ay - 10 * u, 22 * u, 7 * u, 3, '#fff', INK, 2); }
    /* 침전지 */
    const tub = k => { c.beginPath(); c.moveTo(C.x - C.r - k, C.y0); c.lineTo(C.x - C.r - k, C.ys); c.lineTo(C.x - 15 * u - k * .7, C.y1 + k); c.lineTo(C.x + 15 * u + k * .7, C.y1 + k); c.lineTo(C.x + C.r + k, C.ys); c.lineTo(C.x + C.r + k, C.y0); c.closePath(); };
    tub(wall); c.fillStyle = '#DCE9E8'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.5; c.stroke();
    c.save(); tub(0); c.clip(); c.fillStyle = '#CDEDEA'; c.fillRect(C.x - C.r, C.y0, C.r * 2, 40); gr = c.createLinearGradient(0, C.y0, 0, C.y1); gr.addColorStop(0, '#9FE0EA'); gr.addColorStop(.55, '#4FB3C4'); gr.addColorStop(1, '#2A7F8F'); c.fillStyle = gr; c.fillRect(C.x - C.r, C.y0 + 17 * u, C.r * 2, C.y1); c.restore();
    tub(0); c.stroke();
    c.beginPath(); c.moveTo(C.x - C.r * .34, C.y0 + 8); c.lineTo(C.x - C.r * .34, C.y0 + (C.ys - C.y0) * .62); c.lineTo(C.x - C.r * .5, C.y0 + (C.ys - C.y0) * .82); c.moveTo(C.x + C.r * .34, C.y0 + 8); c.lineTo(C.x + C.r * .34, C.y0 + (C.ys - C.y0) * .62); c.lineTo(C.x + C.r * .5, C.y0 + (C.ys - C.y0) * .82); c.lineWidth = 3; c.stroke();
    /* 다리 난간 */
    rect(C.x - C.r - wall - 8, C.y0 - 9 * u, C.r * 2 + wall * 2 + 16, 9 * u, 2, '#F7FCFB'); c.lineWidth = 2.5; c.beginPath(); for (let i = 0; i <= 6; i++) { const x = lerp(C.x - C.r, C.x + C.r, i / 6); c.moveTo(x, C.y0 - 9 * u); c.lineTo(x, C.y0 - 32 * u); } c.moveTo(C.x - C.r, C.y0 - 32 * u); c.lineTo(C.x + C.r, C.y0 - 32 * u); c.stroke();
    /* 실험실, 하천, 문제판 */
    if (!nar) {
      const lx = w * .562, lw = 86 * u, lh = 104 * u, ly = gy - lh; P.lab = { x: lx + lw / 2, y: ly + 62 * u, u };
      rect(lx, ly, lw, lh, 6, '#F7FCFB'); rect(lx - 6, ly - 11 * u, lw + 12, 13 * u, 4, '#4C8E96'); rect(lx + 10 * u, ly + 16 * u, lw - 20 * u, 66 * u, 5, '#0F6B76');
      c.save(); c.beginPath(); c.rect(RX, gy - 6, w, h); c.clip(); gr = c.createLinearGradient(0, gy, 0, h); gr.addColorStop(0, mix('#BDBF93', '#7ED3E2')); gr.addColorStop(.6, mix('#8A9A72', '#2F9CB4')); gr.addColorStop(1, mix('#4C6A5A', '#0F6A84')); c.fillStyle = gr;
      c.beginPath(); c.moveTo(RX - 2, gy + 12); c.bezierCurveTo(RX + 26 * u, gy + 60 * u, RX + 6 * u, h * .8, RX + 50 * u, h + 4); c.lineTo(w + 4, h + 4); c.lineTo(w + 4, gy + 12); c.closePath(); c.fill(); c.strokeStyle = INK; c.lineWidth = 2.5; c.stroke(); c.restore();
      const qx = w * .945; c.strokeStyle = INK; c.lineWidth = 6 * u; c.beginPath(); c.moveTo(qx - 24 * u, gy + 6); c.lineTo(qx - 24 * u, gy - 34 * u); c.moveTo(qx + 24 * u, gy + 6); c.lineTo(qx + 24 * u, gy - 34 * u); c.stroke();
      rect(qx - 44 * u, gy - 92 * u, 88 * u, 62 * u, 7, '#12636C', '#fff', 5); rect(qx - 47 * u, gy - 95 * u, 94 * u, 68 * u, 9, null, INK, 2.5);
      Art.text(c, 'μ = ?', qx, gy - 70 * u, { size: 20 * u, w: 700 }); Art.text(c, 'SRT = ?', qx, gy - 47 * u, { size: 15 * u, w: 600 });
      c.fillStyle = '#4FAE93'; for (const k of [0, 1, 2]) { c.beginPath(); c.ellipse(RX + (24 + k * 13) * u, h - 8, 4 * u, (22 + k * 9) * u, .1 * k, 0, TAU); c.fill(); }
    }
  };

  /* ---- 움직이는 것들 ---- */
  const R = Rng(21);
  const swim = Array.from({ length: 15 }, (_, i) => ({ x: R(), y: R.range(.24, .86), v: R.range(.012, .03) * (i % 2 ? 1 : -1), L: R.range(24, 42), p: R() * 9, eat: 0 }));
  const food = Array.from({ length: 24 }, () => ({ x: R() ** 1.6, y: R.range(.2, .9), p: R() * 9 }));
  const bub = Array.from({ length: 52 }, (_, i) => ({ d: i % 8, u: R(), v: R.range(.16, .3), r: R.range(2, 6), p: R() * 9 }));
  const along = (pts, k) => { const seg = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1])), all = seg.reduce((a, b) => a + b, 0); let s = k * all; for (let i = 0; i < seg.length; i++) { if (s <= seg[i]) { const f = s / seg[i]; return [lerp(pts[i][0], pts[i + 1][0], f), lerp(pts[i][1], pts[i + 1][1], f)]; } s -= seg[i]; } return pts[pts.length - 1]; };
  const fish = (c, x, y, s, f, t) => { c.save(); c.translate(x, y); c.scale(f, 1); c.fillStyle = '#F7FCFB'; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(-s * .8, 0); c.lineTo(-s * 1.4, -s * .42 + Math.sin(t * 7) * s * .12); c.lineTo(-s * 1.4, s * .42 + Math.sin(t * 7) * s * .12); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.ellipse(0, 0, s, s * .52, 0, 0, TAU); c.fill(); c.stroke(); c.fillStyle = INK; c.beginPath(); c.arc(s * .5, -s * .08, s * .1, 0, TAU); c.fill(); c.restore(); };

  const box = el('div', { class: 'stagebox' });
  const seen = Store.get('last'), resume = seen && (at => { const L = Course.flat(), k = L.findIndex(x => x.id === at?.id); return k < 0 ? at : [...L.slice(k), ...L.slice(0, k)].find(x => !Stars.has(x.id)) || at; })(Course.at(seen));   // 별을 받은 장면이면 별이 없는 다음 장면으로
  const intro = el('p', { text: '세균 모노를 따라 처리장을 한 바퀴 돌아 보세요. Monod 식, 성장곡선, COD 수지, 활성슬러지 운전이 그림 하나로 이어져요.' });
  /* 첫 체험: 하수 한 방울을 폭기조에 넣으면 COD 100칸이 몸 57칸과 산소 43칸으로 바뀐다 */
  const bcv = el('canvas', { width: 248, height: 248, 'aria-hidden': 'true' }), said = el('p', { 'aria-live': 'polite' }), why = el('a', { class: 'btn', href: '#cod-3', text: '왜 57과 43일까요?' });
  const go = el('div', { class: 'row' }, el('a', { class: 'btn go', href: '#' + (resume ? resume.id : 'monod-1'), text: resume ? '이어서: ' + resume.m.scenes[resume.i].t : '첫 장면부터 시작' }), got > 0 && el('span', { class: 'chip', text: `별 ${got}개 / ${all.length}개` }));
  const acts = el('div', { class: 'row' }, why), hook = el('div', { class: 'hook', hidden: true }, bcv, el('div', {}, said, acts)), board = Props.board(), bg = { c: bcv.getContext('2d'), dt: 0 };
  const dcv = el('canvas', { width: 120, height: 140, 'aria-hidden': 'true' }), drip = el('button', { type: 'button', class: 'drip', 'aria-label': '하수 한 방울을 폭기조에 넣기' }, dcv, el('span', { text: '하수 한 방울을 폭기조에 넣어 보세요' }));
  Art.drop(dcv.getContext('2d'), 60, 82, 44, { fill: '#C9A94E' });
  let D = null;                                                 // 떨어지는 방울 {x, y, v, on: 물에 닿은 뒤 흐른 시간}
  const put = (x, y) => { if (D) return; D = { x, y, v: 0, on: -1 }; drip.hidden = true; };
  { let from = null, moved = false;
    drip.addEventListener('pointerdown', e => { from = [e.clientX, e.clientY]; moved = false; drip.setPointerCapture(e.pointerId); });
    drip.addEventListener('pointermove', e => { if (!from) return; const dx = e.clientX - from[0], dy = e.clientY - from[1]; if (Math.hypot(dx, dy) > 6) moved = true; drip.style.transform = `translate(${dx}px,${dy}px)`; });
    drip.addEventListener('pointerup', () => { if (!from) return; from = null; const r = dcv.getBoundingClientRect(), q = box.getBoundingClientRect(), x = r.left + r.width / 2 - q.left, y = r.top + r.height * .6 - q.top; drip.style.transform = ''; if (moved && x > P.tank.x0 - 30 && x < P.tank.x1 + 30 && y > P.tank.y0 - 90) put(clamp(x, P.tank.x0 + 40, P.tank.x1 - 40), y); });
    drip.addEventListener('pointercancel', () => { from = null; drip.style.transform = ''; });
    drip.addEventListener('click', () => { if (!moved) { const r = dcv.getBoundingClientRect(), q = box.getBoundingClientRect(); put(clamp(r.left + r.width / 2 - q.left, P.tank.x0 + 40, P.tank.x1 - 40), r.top + r.height * .6 - q.top); } }); }
  const ttl = el('div', { class: 'ttl' }, el('h1', { text: '모노의 하수처리장' }), intro, hook, go);
  /* 단원 표지의 자리: [넓은 화면 x, y, 휴대폰 x, y] */
  const SPOT = { monod: [.265, .5, .33, .555], cod: [.445, .5, .33, .765], growth: [.597, .165, .83, .325], plant: [.735, .245, .8, .59], exam: [.922, .2, .8, .8] };
  const spots = Course.mods.map(m => SPOT[m.id] && el('a', { class: 'spot', href: '#' + m.id + '-1', style: { '--x': SPOT[m.id][0] * 100 + '%', '--y': SPOT[m.id][1] * 100 + '%', '--xm': SPOT[m.id][2] * 100 + '%', '--ym': SPOT[m.id][3] * 100 + '%' } }, el('span', {}, el('b', { text: m.title }), el('small', { text: m.topic }))));
  const hero = el('section', { class: 'hero' + (seen || got ? ' again' : '') }, box, ttl, drip, spots); add(root, hero);
  /* 방울의 자리. 실험실 건물을 덮으면 왼쪽으로, 글이나 단추를 덮으면 글 아래로 옮긴다. 거기서 표지판과 겹치면 단추 오른쪽 하늘에 놓고, 그래도 자리가 없으면 치운다.
     방울이 위아래로 까닥이는 만큼(6 px)은 겹침으로 보지 않는다 */
  const place = () => {
    if (D) return void (drip.hidden = true);
    drip.style.top = drip.style.left = ''; drip.classList.remove('side'); drip.hidden = false;
    const q = hero.getBoundingClientRect(), rect = () => drip.getBoundingClientRect(), hit = (a, b) => a.left < b.right && b.left < a.right && a.top + 6 < b.bottom && b.top + 6 < a.bottom, T = ttl.getBoundingClientRect();
    const over = P?.lab ? rect().right - q.left - (P.lab.x - 54 * P.u) : 0; if (over > 0) drip.style.left = drip.offsetLeft - over + 'px';
    if (hit(rect(), T)) drip.style.top = T.bottom - q.top + 8 + 'px';
    const shut = () => { const d = rect(); return d.right > q.right - 6 || spots.some(s => { if (!s) return false; const b = s.getBoundingClientRect(); return d.left < b.right && b.left < d.right && d.top < b.bottom && b.top < d.bottom + 8; }); };
    if (shut()) {
      const g = go.getBoundingClientRect(), up = [hook, intro, ttl.firstChild].find(n => n.offsetParent).getBoundingClientRect(), x = Math.max((go.lastElementChild || go).getBoundingClientRect().right - q.left + 28, drip.offsetLeft);
      drip.classList.add('side'); drip.style.left = x + 'px'; drip.style.top = Math.max(up.bottom + 2, g.top + (g.height - rect().height) / 2) - q.top + 'px';
      if (P?.lab && rect().right > q.left + P.lab.x - 54 * P.u) return void (drip.hidden = true);
    }
    drip.hidden = !!D || shut();
  };
  if (window.ResizeObserver) { const ro = new ResizeObserver(place); ro.observe(ttl); ro.observe(hero); Bin.add(() => ro.disconnect()); }

  Stage(box, g => {
    const { c, w, h } = g, t = g.calm ? 3 : g.t;
    if (!P || P.w !== w || P.h !== h) { P = plan(w, h); back = document.createElement('canvas'); back.width = w * g.dpr; back.height = h * g.dpr; const b = back.getContext('2d'); b.scale(g.dpr, g.dpr); paintBack(b, w, h); place(); }
    c.drawImage(back, 0, 0, w, h);
    const { tank: T, cl: C, u, gy, nar, river: RX } = P, tw = T.x1 - T.x0, th = T.y1 - T.y0;
    /* 구름 */
    c.fillStyle = '#ffffffc9'; for (const [k, y, s] of [[.1, .34, .8], [.52, .1, 1], [.86, .07, .8]]) { const x = ((k * w + t * 5) % (w + 160)) - 80, yy = y * gy * (nar ? 1.1 : 1.6), q = 20 * u * s; c.beginPath(); c.arc(x, yy, q, 0, TAU); c.arc(x + q * 1.1, yy - q * .5, q * 1.2, 0, TAU); c.arc(x + q * 2.4, yy, q, 0, TAU); c.rect(x, yy, q * 2.4, q); c.fill(); }
    if (P.fan) { c.save(); c.translate(P.fan[0], P.fan[1]); c.rotate(t * 5); c.fillStyle = '#2F7DE1'; for (let i = 0; i < 3; i++) { c.rotate(TAU / 3); c.beginPath(); c.ellipse(P.fan[2] * .5, 0, P.fan[2] * .5, P.fan[2] * .24, 0, 0, TAU); c.fill(); } c.restore(); }
    /* 관 속 흐름 */
    for (let i = 0; i < (nar ? 1 : 6); i++) { const [x, y] = along(P.pipes.in, (t * .09 + i / 6) % 1); Art.food(c, x, y + Math.sin(i * 3 + t) * 4 * u, 6 * u, t + i); }
    for (let i = 0; i < 16; i++) { const [x, y] = along(P.pipes.re, (t * .035 + i / 16) % 1); Art.floc(c, x, y, 5.2 * u, i % 4 + 1); }
    for (let i = 0; i < 3; i++) { const [x, y] = along(P.pipes.tr, (t * .14 + i / 3) % 1); Art.floc(c, x, y, 6 * u, i + 1); }
    if (!nar) for (let i = 0; i < 2; i++) { const [x, y] = along(P.pipes.ef, (t * .16 + i / 2) % 1); Art.drop(c, x, y + 2, 7 * u); }
    /* 폭기조 속 */
    c.save(); c.beginPath(); c.rect(T.x0 + 2, T.y0, tw - 4, th - 2); c.clip();
    c.fillStyle = '#ffffff70'; c.beginPath(); const sy = T.y0 + 17 * u; c.moveTo(T.x0, sy + 4); for (let x = T.x0; x <= T.x1; x += 8) c.lineTo(x, sy + Math.sin(x * .05 + t * 3) * 2.4); c.lineTo(T.x1, sy + 4); c.fill();
    for (const b of bub) { const D = P.dif[b.d % P.dif.length]; const k = (b.u + t * b.v) % 1; Art.bubble(c, D[0] + Math.sin(k * 9 + b.p) * 9 * u, lerp(D[1], sy + 4, k), b.r * u * (.6 + k * .6), .8); }
    for (const f of food) { const k = (f.x + t * .012) % 1; Art.food(c, T.x0 + 24 + k * k * (tw - 40), T.y0 + f.y * th + Math.sin(t + f.p) * 5, 6.5 * u, t * .5 + f.p, 1 - k * .75); }
    for (let i = 0; i < 4; i++) Art.floc(c, T.x0 + tw * (.3 + i * .2) + Math.sin(t * .4 + i * 2) * 10, T.y0 + th * (.42 + (i % 2) * .34) + Math.cos(t * .5 + i) * 7, (20 + i * 3) * u, i + 5);
    for (const s of swim) { s.x += s.v * g.dt * (g.calm ? 0 : 1); if (s.x > .97 || s.x < .03) s.v = -Math.sign(s.x - .5) * Math.abs(s.v); if (nar && s.p > 4.5) continue; Art.crowd(c, T.x0 + s.x * tw, T.y0 + s.y * th + Math.sin(t * 1.1 + s.p) * 7, s.L * u, { mood: s.x < .45 ? 'chew' : s.p > 6 ? 'full' : 'happy', a: s.v > 0 ? .1 : Math.PI - .1, t }); }
    if (D && D.on >= 0) for (let i = 0; i < 26; i++) {               // 방울이 터져 먹이가 되고, 가까운 모노가 차례로 먹는다
      const k = clamp((D.on - i * .11) / .9, 0, 1); if (k >= 1) continue; const q = ease(Math.min(1, D.on / .8)), A = i * 2.4, r0 = (24 + i * 4.5) * u, m = i % 2 ? .25 : .735, gx = lerp(T.x0 + tw * (nar ? .34 : m) + 34 * u, T.x0, 0), gy2 = T.y0 + th * .64;
      const x = D.x + Math.cos(A) * r0 * q, y = clamp(sy + 40 * u + Math.sin(A) * r0 * .7 * q + 30 * u * q, sy + 8, T.y1 - 30 * u); Art.food(c, lerp(x, gx, ease(k)), lerp(y, gy2, ease(k)), 8 * u, t + i, 1 - k * .5);
    }
    c.restore();
    if (D) {
      if (D.on < 0) { D.v += 900 * g.dt; D.y += D.v * g.dt; Art.drop(c, D.x, D.y, 20 * u, { fill: '#C9A94E' }); if (D.y > sy) { D.on = 0; intro.hidden = true; hook.hidden = false; if (!nar) { const b = go.firstChild; b.textContent = resume ? '이어서 하기' : '첫 장면부터 시작'; acts.append(b); go.hidden = true; } board.set([0, 0, 0, 0, 100], true); said.innerHTML = '모노들이 COD 100을 먹고 있어요.'; why.hidden = true; } }
      else {
        D.on += g.dt; const k = clamp((D.on - .7) / 3, 0, 1); board.set([57 * k, 43 * k, 0, 0, 100 - Math.round(57 * k) - Math.round(43 * k)]);
        for (let i = 0; i < 3; i++) { const q = (D.on - i * .12) / .7; if (q > 0 && q < 1) { c.strokeStyle = `rgba(255,255,255,${.8 * (1 - q)})`; c.lineWidth = 3; c.beginPath(); c.ellipse(D.x, sy, (14 + 60 * q) * u, (4 + 12 * q) * u, 0, 0, TAU); c.stroke(); } }
        if (k >= 1 && why.hidden) { said.innerHTML = '먹은 COD 100 가운데 <b>57은 모노의 몸</b>이 되고, <b>43은 산소로 태워</b> 힘을 얻어요.'; why.hidden = false; }
        if (D.on > 9) { D = null; drip.classList.add('again'); place(); }
      }
    }
    if (!hook.hidden) { bg.dt = g.dt; bg.c.setTransform(2, 0, 0, 2, 0, 0); bg.c.clearRect(0, 0, 124, 124); board.draw(bg, 9, 9, 106); }
    /* 주인공 둘: 먹는 모노, 숨 쉬는 모노 */
    const bx = T.x0 + tw * (nar ? .34 : .25), by = T.y0 + th * .62 + Math.sin(t * 1.2) * 5, e = D && D.on >= 0 && D.on < 3.8 ? 2 : t % 3.2; Art.mono(c, bx, by, (nar ? 84 : 118) * u, { mood: e < 1.7 ? 'hungry' : 'chew', t, a: -.06, look: [.7, -.1] }); if (e < 1.7) Art.food(c, bx + (nar ? 78 : 112) * u - e * 22 * u, by + 10 * u, 10 * u, t);
    if (!nar) { const ox = T.x0 + tw * .735, oy = T.y0 + th * .64 + Math.cos(t * 1.1) * 5; Art.mono(c, ox, oy, 112 * u, { mood: D && D.on >= 0 && D.on < 3.8 ? 'chew' : 'full', t, a: .04 }); for (let i = 0; i < 3; i++) { const k = (t * .3 + i / 3) % 1; Art.co2(c, ox + 52 * u + k * 34 * u, oy - 20 * u - k * 80 * u, 6.5 * u, k, 1 - k); } Art.o2(c, ox - 84 * u + Math.sin(t) * 6, oy - 32 * u, 8 * u, t * .6); }
    /* 침전지 속 */
    c.save(); c.beginPath(); c.moveTo(C.x - C.r + 2, C.y0); c.lineTo(C.x - C.r + 2, C.ys); c.lineTo(C.x - 14 * u, C.y1 - 2); c.lineTo(C.x + 14 * u, C.y1 - 2); c.lineTo(C.x + C.r - 2, C.ys); c.lineTo(C.x + C.r - 2, C.y0); c.clip();
    const bl = lerp(C.ys, C.y1, .3); c.fillStyle = '#A9674F'; c.beginPath(); c.moveTo(C.x - C.r, h); for (let x = -C.r; x <= C.r; x += 6) c.lineTo(C.x + x, bl + Math.sin(x * .09 + t * .6) * 3 + Math.abs(x) / C.r * 5); c.lineTo(C.x + C.r, h); c.fill(); c.fillStyle = '#C98A72'; for (let i = 0; i < 16; i++) { c.beginPath(); c.arc(C.x + ((i * 53) % (C.r * 1.7)) - C.r * .85, bl + 9 + (i * 17) % 60 * u, (4 + i % 4) * u, 0, TAU); c.fill(); }
    for (let i = 0; i < 6; i++) { const k = (t * .06 + i / 6) % 1, s = i % 2 ? 1 : -1; Art.floc(c, C.x + s * C.r * (.42 + (i % 3) * .16) * Math.min(1, .4 + k * 1.4), lerp(C.y0 + (C.ys - C.y0) * .75, bl + 4, k), (8 + i % 3 * 2) * u, i + 1); }
    c.restore();
    c.strokeStyle = INK; c.lineWidth = 3; const sw = Math.cos(t * .35); c.beginPath(); c.moveTo(C.x, C.y0); c.lineTo(C.x, C.y1 - 16 * u); c.moveTo(C.x, C.y1 - 14 * u); c.lineTo(C.x + sw * C.r * .7, lerp(C.y1, C.ys, .7) - 4); c.moveTo(C.x, C.y1 - 14 * u); c.lineTo(C.x - sw * C.r * .7, lerp(C.y1, C.ys, .7) - 4); c.stroke();
    Art.mono(c, C.x + Math.sin(t * .25) * C.r * .45, C.y0 - 27 * u + Math.abs(Math.sin(t * 2.6)) * -2, 62 * u, { mood: 'boss', t, tail: false, a: Math.cos(t * .25) > 0 ? 0 : Math.PI });
    if (nar) return;
    /* 실험실 창 안의 플라스크: 12초마다 한 번 자란다 */
    const Lb = P.lab, q = (t % 12) / 12, m = Math.round(3 + 13 * ease((q - .15) / .45)); c.save(); c.translate(Lb.x, Lb.y); const s = u; c.beginPath(); c.moveTo(-7 * s, -36 * s); c.lineTo(-7 * s, -18 * s); c.lineTo(-25 * s, 12 * s); c.quadraticCurveTo(-27 * s, 18 * s, -20 * s, 18 * s); c.lineTo(20 * s, 18 * s); c.quadraticCurveTo(27 * s, 18 * s, 25 * s, 12 * s); c.lineTo(7 * s, -18 * s); c.lineTo(7 * s, -36 * s); c.fillStyle = '#E9FAF8'; c.fill(); c.save(); c.clip(); c.fillStyle = '#8FD8D6'; c.fillRect(-30 * s, -8 * s, 60 * s, 40 * s); for (let i = 0; i < m; i++) Art.crowd(c, ((i * 37) % 38 - 19) * s, ((i * 23) % 22 - 5) * s, 9 * s, { a: i * 1.3 + t * .4 }); c.restore(); c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.stroke(); c.restore();
    for (let i = 0; i < Math.round(prog * 6 + .3); i++) { const k = (t * .035 * (1 + i * .13) + i * .37) % 1, f = i % 2 ? -1 : 1, x = f > 0 ? lerp(RX + 40 * u, w + 50, k) : lerp(w + 50, RX + 40 * u, k); c.save(); c.beginPath(); c.rect(RX + 24 * u, gy + 24, w, h); c.clip(); fish(c, x, gy + (60 + i * 47) * u + Math.sin(t + i) * 5, (12 + i % 3 * 3) * u, f, t + i); c.restore(); }
    if (prog < 1) { const say = prog ? ['별을 더 모으면', '더 맑아져요'] : ['별을 모으면', '강이 맑아져요'], o = { size: 14, w: 600 }; w < 1200 ? say.forEach((s, i) => Art.text(c, s, Math.min(w * .938, w - 56), h - 66 * u + i * 19 - 9, o)) : Art.text(c, say.join(' '), Math.min(w * .938, w - 92), h - 66 * u, o); }
    c.fillStyle = '#ffffff8c'; for (let i = 0; i < 4; i++) c.fillRect(RX + (34 + i * 34) * u + Math.sin(t + i) * 5, gy + (20 + i % 2 * 9) * u, 20 * u, 2.5);
  }, { label: '하수처리장 단면 그림. 도시에서 온 하수가 폭기조와 침전지를 지나 하천으로 나가고, 가라앉은 슬러지는 폭기조로 되돌아온다.' });

  /* ---- 단원 안내 ---- */
  const first = CORE.map(id => all.find(x => x.id === id)).filter(Boolean);
  add(root, el('div', { class: 'course' }, first.length > 2 && el('section', { class: 'path' }, el('h2', { text: `처음이라면 이 ${['', '한', '두', '세', '네', '다섯', '여섯'][first.length]} 장면부터` }), el('ol', {}, first.map(x => el('li', { class: Stars.has(x.id) ? 'done' : '' }, el('a', { href: '#' + x.id }, el('b', { text: x.s.t }), el('small', { text: x.s.d }))))), el('p', { class: 'note', text: '여섯 장면에 50분쯤 걸려요. 단원 하나는 30~40분, 활성슬러지는 게임까지 한 시간쯤이에요.' })), Course.mods.map(m => el('section', { class: 'unit' },
    el('div', { style: { display: 'grid', gap: '6px', alignContent: 'start' } }, el('h2', {}, el('a', { href: `#${m.id}-1`, text: m.title })), el('p', { class: 'q', text: m.q }), el('p', { class: 'src', text: m.lec })),
    el('ul', {}, m.scenes.map((s, i) => el('li', {}, el('a', { href: `#${m.id}-${i + 1}` }, el('b', {}, s.t, ' ', Stars.has(`${m.id}-${i + 1}`) && starEl()), el('small', { text: s.d }))))))),
    (got > 0 || Store.get('last')) && el('div', { class: 'row' }, Twice('별과 기록을 모두 지우고 처음부터', () => { Store.clear(); route(); }))));
}
