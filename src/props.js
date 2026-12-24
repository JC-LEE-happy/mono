/* ============================================================
   props.js  여러 장면이 함께 쓰는 무대 소품
   자리를 계산한 물건을 먼저 만들고(크기가 바뀔 때만), 매 프레임 그리는 함수를 부른다.
     const F = Props.flask(x, 바닥y, 높이)      삼각플라스크
     const P = Props.plant(폭, 높이, {...})      폭기조 + 침전지 + 관 단면
     Props.cylinder(c, {...})                    1 L 메스실린더
   ============================================================ */
const LINE = '#083C47';
const Props = {
  /* 둥근 네모: r 은 숫자나 [좌상,우상,우하,좌하] */
  rect(c, x, y, w, h, r, fill, line = LINE, lw = 2.5) { c.beginPath(); c.roundRect(x, y, w, h, r); if (fill) { c.fillStyle = fill; c.fill(); } if (line) { c.strokeStyle = line; c.lineWidth = lw; c.stroke(); } },
  /* 관: 점들을 잇는다 */
  pipe(c, pts, d, fill, edge = LINE) {
    c.save(); c.lineJoin = 'round'; c.lineCap = 'butt';
    const go = (w, col, dy = 0) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y + dy) : c.moveTo(x, y + dy))); c.strokeStyle = col; c.lineWidth = w; c.stroke(); };
    go(d + 5, edge); go(d, fill); go(d * .16, '#ffffff30', -d * .26); c.restore();
  },
  /* 꺾은 선 위의 한 점. k 0~1 */
  along(pts, k) {
    const seg = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1])); let s = clamp(k, 0, 1) * seg.reduce((a, b) => a + b, 0);
    for (let i = 0; i < seg.length; i++) { if (s <= seg[i] || i === seg.length - 1) { const f = seg[i] ? Math.min(1, s / seg[i]) : 0; return [lerp(pts[i][0], pts[i + 1][0], f), lerp(pts[i][1], pts[i + 1][1], f)]; } s -= seg[i]; }
    return pts[pts.length - 1];
  },
  /* 밸브 손잡이. open 0~1 */
  valve(c, x, y, r, open = 1, col = '#FFC233') {
    c.save(); c.translate(x, y); c.fillStyle = '#fff'; c.strokeStyle = LINE; c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.stroke();
    c.rotate(open * Math.PI / 2); c.fillStyle = col; c.beginPath(); c.roundRect(-r * .22, -r * 1.45, r * .44, r * 2.9, r * .2); c.fill(); c.stroke(); c.restore();
  },
};

/* ------------------------------------------------------------
   삼각플라스크. x 가운데, y 바닥, h 전체 높이, level 액체 높이(몸통 0~1)
     F.glass(c)            유리와 액체(먼저)     F.shine(c)   유리 윤곽과 눈금(나중)
     F.clip(c, 그리기)      액체 안쪽에만 그린다
     F.at(u, v)            u -1~1 좌우, v 0 수면 ~ 1 바닥 → [x, y]
   ------------------------------------------------------------ */
Props.flask = (x, y, h, level = .6) => {
  const half = k => (k < .05 ? .4 + k * .6 : k < .68 ? lerp(.43, .115, (k - .05) / .63) : .115);
  const path = (c, m = 0) => { c.beginPath(); c.moveTo(x - (.115 - m) * h, y - h); c.lineTo(x - (.115 - m) * h, y - .68 * h); c.lineTo(x - (.425 - m) * h, y - .075 * h); c.quadraticCurveTo(x - (.455 - m) * h, y - m * h, x - .37 * h, y - m * h); c.lineTo(x + .37 * h, y - m * h); c.quadraticCurveTo(x + (.455 - m) * h, y - m * h, x + (.425 - m) * h, y - .075 * h); c.lineTo(x + (.115 - m) * h, y - .68 * h); c.lineTo(x + (.115 - m) * h, y - h); };
  const sf = y - level * h;
  const clip = (c, fn) => { c.save(); path(c, .012); c.closePath(); c.clip(); fn(c); c.restore(); };
  return {
    x, y, h, level, sf,
    glass(c, t = 0, col) {
      path(c); c.closePath(); c.fillStyle = '#F2FBFA'; c.fill();
      clip(c, () => { const g = c.createLinearGradient(0, sf, 0, y); const k = col || ['#5CC3C2', '#2B9299', '#12626D']; g.addColorStop(0, k[0]); g.addColorStop(.5, k[1]); g.addColorStop(1, k[2]); c.fillStyle = g; c.beginPath(); c.moveTo(x - h, y + 4); for (let i = -1; i <= 1.001; i += .05) c.lineTo(x + i * h * .5, sf + Math.sin(i * 14 + t * 1.6) * h * .006); c.lineTo(x + h, y + 4); c.fill(); });
    },
    shine(c) {
      c.save(); c.lineJoin = c.lineCap = 'round'; path(c); c.closePath(); c.strokeStyle = LINE; c.lineWidth = Math.max(2.5, h * .009); c.stroke();
      Props.rect(c, x - .145 * h, y - h - .022 * h, .29 * h, .04 * h, .02 * h, '#F2FBFA', LINE, Math.max(2.5, h * .009));
      c.strokeStyle = '#ffffffb8'; c.lineWidth = h * .016; c.beginPath(); c.moveTo(x - half(.6) * h * .66, y - .6 * h); c.lineTo(x - half(.2) * h * .84, y - .2 * h); c.stroke();
      c.strokeStyle = LINE; c.lineWidth = 2; for (const k of [.18, .32, .46]) { const e = x + half(k) * h; c.beginPath(); c.moveTo(e - .012 * h, y - k * h); c.lineTo(e - .075 * h, y - k * h); c.stroke(); } c.restore();
    },
    clip,
    at(u, v) { const k = lerp(level - .035, .035, v); return [x + u * (half(k) - .045) * h, y - k * h]; },
  };
};

/* ------------------------------------------------------------
   처리장 단면. 왼쪽부터 유입 → 폭기조 → 침전지 → 방류, 아래로 반송과 폐기
   Props.plant(w, h, {full: 땅을 칠할 전체 폭, top: 지면 y, waste: true, seed})
     P.back(c)              움직이지 않는 그림. 오프스크린에 한 번 그려 두고 쓴다: const im = P.still(g)
     P.tank {x0,x1,y0,y1,sf}   P.clar {x,r,y0,ys,y1,sf}   sf = 수면 y
     P.pipes {in, tr, ef, re, wa}   Props.along(P.pipes.re, k) 로 관 속을 움직인다
     P.inTank(u, v)  P.inClar(u, v)   0~1 을 물속 좌표로(침전지는 u -1~1)
     P.clipTank(c, fn)  P.clipClar(c, fn)
     P.bubbles(g, 0~1)      산기관 공기방울      P.blanket(c, 0~1, t, tone)  침전지 바닥 슬러지층
     P.rake(c, t)           슬러지 긁개          P.fan(c, t, 빠르기)         송풍기 날개
     P.valve {re:[x,y], wa:[x,y]}  P.u 크기 배율  P.nar 휴대폰 배치
   ------------------------------------------------------------ */
Props.plant = (w, h, o = {}) => {
  const nar = w < 620, full = o.full || w, u = nar ? .74 : clamp(Math.min(h / 540, w / 980), .72, 1.2), gy = o.top ?? (nar ? 74 : 104 * u), low = nar ? 50 : 84 * u;
  const T = { x0: nar ? w * .075 : w * .11, x1: nar ? w * .6 : w * .585, y0: gy - 10, y1: h - low }; T.sf = T.y0 + 17 * u; T.w = T.x1 - T.x0; T.h = T.y1 - T.sf;
  const C = { x: nar ? w * .81 : w * .79, r: nar ? w * .15 : w * .125, y0: gy - 10, y1: h - low - 2 }; C.ys = C.y0 + (C.y1 - C.y0) * .5; C.sf = C.y0 + 17 * u;
  const d = 20 * u, inY = gy + 44 * u, trY = gy + 32 * u, reY = h - (nar ? 19 : 32 * u), rx = nar ? w * .03 : w * .055, efY = gy + 18 * u;
  const pipes = {
    in: [[-20, inY], [T.x0 + 4, inY]], tr: [[T.x1 - 4, trY], [C.x - C.r * .2, trY]], ef: [[C.x + C.r - 4, efY], [full + 24, efY]],
    re: [[C.x, C.y1 - 4], [C.x, reY], [rx, reY], [rx, inY + d * 1.7], [T.x0 + 4, inY + d * 1.7]], wa: [[C.x, reY], [Math.min(full + 24, nar ? w + 24 : C.x + C.r + 150 * u), reY]],
  };
  const wall = 9 * u + 3, fan = [T.x0 - 34 * u, gy - 24 * u, 13 * u];
  const tub = (c, k) => { c.beginPath(); c.moveTo(C.x - C.r - k, C.y0); c.lineTo(C.x - C.r - k, C.ys); c.lineTo(C.x - 15 * u - k * .7, C.y1 + k); c.lineTo(C.x + 15 * u + k * .7, C.y1 + k); c.lineTo(C.x + C.r + k, C.ys); c.lineTo(C.x + C.r + k, C.y0); c.closePath(); };
  const halfAt = y => (y < C.ys ? C.r : lerp(C.r, 15 * u, clamp((y - C.ys) / (C.y1 - C.ys), 0, 1)));
  const ay = T.y1 - 15 * u, dif = Array.from({ length: nar ? 5 : 8 }, (_, i, a) => [lerp(T.x0 + 46 * u, T.x1 - 30 * u, i / ((nar ? 5 : 8) - 1)), ay - 9 * u]);
  const bub = Array.from({ length: nar ? 40 : 84 }, (_, i) => { const R = Rng(i * 97 + 5); return { d: i % dif.length, u: R(), v: R.range(.16, .32), r: R.range(2, 6), p: R() * 9 }; });
  const P = {
    nar, w, h, u, gy, tank: T, clar: C, pipes, fanAt: fan, dif, reY,
    valve: { re: [lerp(rx, C.x, nar ? .42 : .5), reY], wa: [C.x + (nar ? C.r * .62 : C.r * .95), reY] },
    back(c) {
      const R = Rng(o.seed || 5);
      let g = c.createLinearGradient(0, 0, 0, gy); g.addColorStop(0, '#8FD8D6'); g.addColorStop(1, '#D9F3EC'); c.fillStyle = g; c.fillRect(0, 0, full, gy + 2);
      c.fillStyle = '#83CDB8'; c.beginPath(); c.moveTo(0, gy); for (let x = 0; x <= full + 8; x += 8) c.lineTo(x, gy - 24 * u + Math.sin(x * .006 + 2) * 13 * u + Math.sin(x * .017) * 5 * u); c.lineTo(full, gy); c.fill();
      g = c.createLinearGradient(0, gy, 0, h); g.addColorStop(0, '#0E5560'); g.addColorStop(1, '#062C36'); c.fillStyle = g; c.fillRect(0, gy, full, h - gy);
      for (let i = 0; i < full / 9; i++) { c.fillStyle = i % 3 ? '#ffffff0d' : '#00000022'; c.beginPath(); c.ellipse(R() * full, gy + 22 + R() * (h - gy - 26), R.range(3, 15), R.range(2, 7), R() * 3, 0, TAU); c.fill(); }
      c.fillStyle = '#57B28F'; c.beginPath(); c.moveTo(0, gy - 3); c.lineTo(full, gy - 3); c.lineTo(full, gy + 9); for (let x = full; x >= 0; x -= 9) c.lineTo(x, gy + 9 + ((x / 9 | 0) % 2 ? 5 : 0)); c.fill();
      if (!nar) { const bx = fan[0] - 27 * u, by = gy - 48 * u; Props.rect(c, bx, by, 54 * u, 48 * u, 5, '#E3EFEE'); c.fillStyle = LINE; c.beginPath(); c.moveTo(bx - 5, by); c.lineTo(bx + 27 * u, by - 17 * u); c.lineTo(bx + 54 * u + 5, by); c.fill(); c.beginPath(); c.arc(fan[0], fan[1], 15 * u, 0, TAU); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = LINE; c.lineWidth = 2.5; c.stroke(); }
      Props.pipe(c, pipes.re, d * .8, '#A9674F'); if (o.waste !== false) Props.pipe(c, pipes.wa, d * .8, '#8C5442');
      Props.pipe(c, pipes.in, d * 1.25, '#6E7F63'); Props.pipe(c, pipes.ef, d, '#7CCBE0');
      Props.rect(c, T.x0 - wall, T.y0, T.w + wall * 2, T.y1 - T.y0 + wall, [0, 0, 12, 12], '#DCE9E8');
      c.save(); c.beginPath(); c.roundRect(T.x0, T.y0 - 2, T.w, T.y1 - T.y0 + 2, [0, 0, 8, 8]); c.clip(); c.fillStyle = '#CDEDEA'; c.fillRect(T.x0, T.y0 - 3, T.w, 40); g = c.createLinearGradient(0, T.y0, 0, T.y1); g.addColorStop(0, '#38A7A6'); g.addColorStop(.5, '#1B8189'); g.addColorStop(1, '#0D5662'); c.fillStyle = g; c.fillRect(T.x0, T.sf, T.w, T.y1); c.restore();
      c.strokeStyle = LINE; c.lineWidth = 2.5; c.beginPath(); c.moveTo(T.x0, T.y0); c.lineTo(T.x0, T.y1 - 8); c.quadraticCurveTo(T.x0, T.y1, T.x0 + 8, T.y1); c.lineTo(T.x1 - 8, T.y1); c.quadraticCurveTo(T.x1, T.y1, T.x1, T.y1 - 8); c.lineTo(T.x1, T.y0); c.stroke();
      Props.pipe(c, pipes.tr, d, '#1B8189');
      const air = () => { c.beginPath(); c.moveTo(nar ? T.x0 + 14 : fan[0] + 27 * u, gy - 18 * u); c.lineTo(T.x0 + 16 * u, gy - 18 * u); c.lineTo(T.x0 + 16 * u, ay); c.lineTo(T.x1 - 16 * u, ay); c.stroke(); }; c.lineJoin = 'round'; c.strokeStyle = LINE; c.lineWidth = 9 * u + 4; air(); c.strokeStyle = '#69A9F2'; c.lineWidth = 9 * u; air();
      for (const [x] of dif) Props.rect(c, x - 11 * u, ay - 10 * u, 22 * u, 7 * u, 3, '#fff', LINE, 2);
      tub(c, wall); c.fillStyle = '#DCE9E8'; c.fill(); c.strokeStyle = LINE; c.lineWidth = 2.5; c.stroke();
      c.save(); tub(c, 0); c.clip(); c.fillStyle = '#CDEDEA'; c.fillRect(C.x - C.r, C.y0, C.r * 2, 40); g = c.createLinearGradient(0, C.y0, 0, C.y1); g.addColorStop(0, '#9FE0EA'); g.addColorStop(.55, '#4FB3C4'); g.addColorStop(1, '#2A7F8F'); c.fillStyle = g; c.fillRect(C.x - C.r, C.sf, C.r * 2, C.y1); c.restore(); tub(c, 0); c.stroke();
      c.lineWidth = 3; c.beginPath(); for (const s of [-1, 1]) { c.moveTo(C.x + s * C.r * .34, C.y0 + 8); c.lineTo(C.x + s * C.r * .34, C.y0 + (C.ys - C.y0) * .62); c.lineTo(C.x + s * C.r * .5, C.y0 + (C.ys - C.y0) * .82); } c.stroke();
      Props.rect(c, C.x - C.r - wall - 6, C.y0 - 8 * u, C.r * 2 + wall * 2 + 12, 8 * u, 2, '#F7FCFB');
    },
    still(g) { const im = document.createElement('canvas'), k = g.dpr || 1; im.width = Math.ceil(full * k); im.height = Math.ceil(h * k); const b = im.getContext('2d'); b.scale(k, k); P.back(b); return im; },
    inTank: (a, b) => [T.x0 + 12 + a * (T.w - 24), lerp(T.sf + 10, T.y1 - 26 * u, b)],
    inClar(a, b) { const y = lerp(C.sf + 8, C.y1 - 6, b); return [C.x + a * (halfAt(y) - 8), y]; },
    clipTank(c, fn) { c.save(); c.beginPath(); c.roundRect(T.x0 + 1, T.y0, T.w - 2, T.y1 - T.y0 - 1, [0, 0, 8, 8]); c.clip(); fn(c); c.restore(); },
    clipClar(c, fn) { c.save(); tub(c, -1.5); c.clip(); fn(c); c.restore(); },
    surface(c, t) { c.fillStyle = '#ffffff70'; c.beginPath(); c.moveTo(T.x0 + 1, T.sf + 4); for (let x = T.x0 + 1; x <= T.x1 - 1; x += 8) c.lineTo(x, T.sf + Math.sin(x * .05 + t * 3) * 2.4); c.lineTo(T.x1 - 1, T.sf + 4); c.fill(); },
    bubbles(g, amt = 1) { const t = g.calm ? 1 : g.t; bub.forEach((b, i) => { if (i / bub.length > amt) return; const D = dif[b.d], k = (b.u + t * b.v) % 1; Art.bubble(g.c, D[0] + Math.sin(k * 9 + b.p) * 9 * u, lerp(D[1], T.sf + 4, k), b.r * u * (.6 + k * .6), .8); }); },
    /* 슬러지층: k 는 침전지 물 깊이에 대한 비율 */
    blanket(c, k, t = 0, tone = 'good') { const y = lerp(C.y1, C.sf, clamp(k, 0, .98)), [f, m] = FLOC[tone]; P.clipClar(c, () => { c.fillStyle = m; c.beginPath(); c.moveTo(C.x - C.r, h); for (let x = -C.r; x <= C.r; x += 6) c.lineTo(C.x + x, y + Math.sin(x * .09 + t * .6) * 2.5); c.lineTo(C.x + C.r, h); c.fill(); c.fillStyle = f; for (let i = 0; i < 60; i++) { const yy = y + 7 + (i * 29.7) % Math.max(1, C.y1 - y), hw = halfAt(yy); c.beginPath(); c.arc(C.x + (((i * 53.3) % 200) / 100 - 1) * hw, yy, (3 + i % 4) * u, 0, TAU); c.fill(); } }); return y; },
    rake(c, t) { c.save(); c.strokeStyle = LINE; c.lineWidth = 3; const s = Math.cos(t * .35); c.beginPath(); c.moveTo(C.x, C.y0); c.lineTo(C.x, C.y1 - 14 * u); for (const k of [1, -1]) { c.moveTo(C.x, C.y1 - 14 * u); c.lineTo(C.x + k * s * C.r * .7, lerp(C.y1, C.ys, .7) - 4); } c.stroke(); c.restore(); },
    fan(c, t, v = 1) { if (nar) return; c.save(); c.translate(fan[0], fan[1]); c.rotate(t * 5 * v); c.fillStyle = '#2F7DE1'; for (let i = 0; i < 3; i++) { c.rotate(TAU / 3); c.beginPath(); c.ellipse(fan[2] * .5, 0, fan[2] * .5, fan[2] * .24, 0, 0, TAU); c.fill(); } c.restore(); },
  };
  return P;
};

/* ------------------------------------------------------------
   1 L 메스실린더. x 가운데, y 바닥, w 폭, h 물이 1,000 mL 일 때의 높이
   {bed: 슬러지 경계면 0~1, cloud: 윗물 탁도 0~1, tone, t, seed, marks: 눈금 글자}
   ------------------------------------------------------------ */
Props.cylinder = (c, o) => {
  const { x, y, w, h, bed = 1, cloud = 0, t = 0, tone = 'good', marks = true } = o, L = x - w / 2, [f, m, e] = FLOC[tone], by = y - bed * h, z = clamp(w / 110, .55, 1.5);
  c.save(); c.lineJoin = 'round';
  Props.rect(c, x - w * .82, y + 2, w * 1.64, 15 * z, 6 * z, '#DCE9E8');
  c.beginPath(); c.roundRect(L, y - h - 40 * z, w, h + 40 * z + 3, [6, 6, w * .16, w * .16]); c.fillStyle = '#F4FCFB'; c.fill(); c.save(); c.clip();
  let g = c.createLinearGradient(0, y - h, 0, y); g.addColorStop(0, '#BFE9EE'); g.addColorStop(1, '#8FD0DC'); c.fillStyle = g; c.fillRect(L, y - h, w, h + 6);
  if (cloud > 0) { c.globalAlpha = cloud * .55; c.fillStyle = '#B98F7C'; c.fillRect(L, y - h, w, h * (1 - bed)); c.globalAlpha = 1; const n = Math.round(cloud * 46); c.fillStyle = m; for (let i = 0; i < n; i++) { const u = (i * .7549 + .13) % 1, v = (i * .5698 + t * .008) % 1; c.beginPath(); c.arc(L + 5 + u * (w - 10), lerp(y - h + 8, by - 4, v), 1.7 * z, 0, TAU); c.fill(); } }
  g = c.createLinearGradient(0, by, 0, y); g.addColorStop(0, m); g.addColorStop(1, e); c.fillStyle = g; c.beginPath(); c.moveTo(L, y + 5); for (let i = 0; i <= 12; i++) c.lineTo(L + w * i / 12, by + Math.sin(i * 1.7 + t) * 1.6); c.lineTo(L + w, y + 5); c.fill();
  c.fillStyle = f; const N = Math.round(26 + 34 * bed); for (let i = 0; i < N; i++) { const u = (i * .7549) % 1, v = (i * .5698 + .05) % 1; c.beginPath(); c.arc(L + u * w, lerp(by + 6, y, v), (2.2 + i % 4 * .9) * z, 0, TAU); c.fill(); }
  c.restore(); c.fillStyle = '#ffffff80'; c.fillRect(L + w * .1, y - h * .97, w * .07, h * .82);
  c.strokeStyle = LINE; c.lineWidth = 2.5; c.beginPath(); c.roundRect(L, y - h - 40 * z, w, h + 40 * z + 3, [6, 6, w * .16, w * .16]); c.stroke();
  Props.rect(c, L - 7 * z, y - h - 46 * z, w + 14 * z, 10 * z, 5 * z, '#F4FCFB');
  c.lineWidth = 2; for (let i = 1; i <= 10; i++) { const yy = y - h * i / 10, k = i % 5 ? .16 : .28; c.beginPath(); c.moveTo(L + w, yy); c.lineTo(L + w - w * k, yy); c.stroke(); }
  c.restore();
  if (marks) for (const v of [250, 500, 750, 1000]) Art.text(c, nf(v), L - 9, y - h * v / 1000, { size: 13, align: 'right', col: o.ink || '#fff' });
  return by;
};

/* ------------------------------------------------------------
   100칸 판. COD 100을 100칸으로 보고 몸(산호), 밥 태운 산소(파랑), 숨 쉰 산소(옅은 파랑)로 칠한다
     const B = Props.board();  B.set([57, 43, 0]);  B.draw(g, x, y, 한 변)   바뀐 칸은 차례로 뒤집힌다
   ------------------------------------------------------------ */
Props.board = () => {
  const cell = Array.from({ length: 100 }, () => ({ k: 3, to: 3, f: 1, w: 0 }));
  const FACE = [[PAL.X, '#C9335A'], [PAL.O, '#1E5FB3'], ['#BBD7FA', '#7FAEE8'], ['#EAF0F0', '#C9D6D6'], [PAL.S, '#B97400']];
  return {
    cell,
    /* 칸 수. 넷째는 빈칸, 다섯째는 아직 안 먹은 먹이. now=true 면 바로 바꾼다 */
    set(n, now = false) {
      const lim = []; let s = 0, q = 0; for (const v of n) lim.push(s += Math.round(v));
      cell.forEach((c, i) => { let k = lim.findIndex(v => i < v); if (k < 0) k = 3; if (k === c.to) return; c.to = k; if (now || Calm()) { c.k = k; c.f = 1; } else { c.f = 0; c.w = q++ * .012; } });
    },
    draw(g, x, y, z) {
      const c = g.c, u = z / 10; Props.rect(c, x - 7, y - 7, z + 14, z + 14, 12, '#F7FCFB');
      cell.forEach((e, i) => {
        if (e.f < 1) { if (e.w > 0) e.w -= g.dt; else { e.f = Math.min(1, e.f + g.dt * 4); if (e.f >= .5) e.k = e.to; } }
        const X = x + (i % 10 + .5) * u, Y = y + (Math.floor(i / 10) + .5) * u, sq = Math.max(.08, Math.abs(1 - e.f * 2)), [f, d] = FACE[e.k];
        c.save(); c.translate(X, Y); c.scale(sq, 1); c.beginPath(); c.roundRect(-u * .43, -u * .43, u * .86, u * .86, u * .2); c.fillStyle = f; c.fill(); c.fillStyle = d;
        if (e.k === 0) { c.beginPath(); c.ellipse(0, 0, u * .26, u * .16, -.4, 0, TAU); c.fill(); }
        else if (e.k === 1 || e.k === 2) { c.beginPath(); c.arc(-u * .11, 0, u * .14, 0, TAU); c.arc(u * .11, 0, u * .14, 0, TAU); c.fill(); }
        else if (e.k === 4) { c.beginPath(); c.arc(0, 0, u * .15, 0, TAU); c.fill(); }
        c.restore();
      });
    },
  };
};

/* ------------------------------------------------------------
   플라스크 속 모노네. Batch() 결과를 시각 t(시간)의 그림으로 바꾼다. t 만으로 그림이 정해지므로 앞뒤로 끌어도 맞다
     const K = Props.culture(B, {per: 1 mg/L 당 모노 수(기본 2), food: 1 mg/L 당 먹이 알 수(기본 1), seed, L: 몸길이})
     K.draw(g, F, t)   F = Props.flask(...). F.glass 와 F.shine 사이에서, F.clip 안에 부른다
     K.n(t)            지금 살아 있는 모노 수(화면의 마리 수)
   분열하는 빈도는 dX/dt 를, 씹는 모노의 비율은 S/(Ks+S) 를 따른다. X 최대 뒤에는 죽은 모노가 가라앉으며 흐려진다
   ------------------------------------------------------------ */
Props.culture = (B, o = {}) => {
  const per = o.per || 2, fd = o.food || 1, dt = B.t[1], n = B.X.length, top = Math.round(B.m.peak / dt), N = Math.max(1, Math.round(B.m.Xmax * per)), R = Rng(o.seed || 7), D = 1.3;
  const area = q => (-.155 + Math.sqrt(.024 + .1609 * q)) / .275;          // 아래가 넓은 플라스크에 고르게 퍼뜨린다
  let k = 0; const M = Array.from({ length: N }, (_, i) => {
    const thr = (i + .5) / per; while (k < top && B.X[k] < thr) k++;
    return { a: B.X[0] >= thr ? -99 : k * dt, z: Infinity, p: i ? Math.floor(R() * i) : 0, u: ((i * .7549 + .5) % 1) * 2 - 1, v: area((i * .5698 + .3) % 1), f: R() * TAU, w: R.range(.5, 1.1), g: R.range(-.5, .5) + (R() < .4 ? Math.PI : 0), q: R(), kids: [] };
  });
  for (let i = N - 1, j = top; i >= 0; i--) { const thr = (i + .5) / per; while (j < n && B.X[j] >= thr) j++; if (j >= n) break; M[i].z = j * dt; }
  M.forEach((m, i) => { if (m.a > 0) M[m.p].kids.push(m.a); });
  const nc = clamp(Math.round(N / 13), 3, 8), C = Array.from({ length: nc }, (_, i) => ({ u: ((i * .618 + .2) % 1) * 1.5 - .75, v: area((i + .6) / nc) * .8 + .12 }));
  const FN = Math.round(B.c.S0 * fd), F = Array.from({ length: FN }, (_, i) => ({ u: R() * 2 - 1, v: area((i + R()) / FN), f: R() * TAU, w: R.range(.3, .8) })).sort((a, b) => a.w - b.w);
  const ramp = (x, a, b) => clamp((x - a) / (b - a), 0, 1), end = B.m.stat ?? 1e9;
  return {
    N, n: t => M.reduce((s, m) => s + (t >= m.a && t < m.z ? 1 : 0), 0),
    /* 뭉침 0~1: 먹이가 줄면 엉기고 오래 굶으면 풀린다 */
    clump: t => ramp(t, B.m.fast - 1, B.m.peak) * (1 - .65 * ramp(t, end, end + 26)),
    draw(g, fl, t) {
      const c = g.c, T = g.calm ? 1 : g.t, S = B.at('S', t), al = B.at('a', t), s = S / (KIN.Ks + S), h = fl.h, L = o.L || clamp(.86 * Math.sqrt(.35 * h * h * (fl.level / .6) / N), 12, 32), cl = this.clump(t);
      const pos = (m, i) => { const [x, y] = fl.at(m.u * .94, m.v), e = C[i % nc], [cx, cy] = fl.at(e.u * .8, e.v), j = Math.floor(i / nc), rr = L * .43 * Math.sqrt(j + .3), an = j * 2.4 + i % nc; return [lerp(x, cx + Math.cos(an) * rr, cl * .92) + Math.sin(T * m.w + m.f) * L * .16 * (1 - cl * .6), lerp(y, cy + Math.sin(an) * rr * .8, cl * .92) + Math.cos(T * m.w * .8 + m.f) * L * .13 * (1 - cl * .6)]; };
      if (cl > .15) C.forEach(e => { const [x, y] = fl.at(e.u * .8, e.v), r = L * (.43 * Math.sqrt(N / nc) + .62); c.save(); c.globalAlpha *= .34 * cl; c.fillStyle = '#F1D3BF'; c.beginPath(); c.ellipse(x, y, r, r * .82, 0, 0, TAU); c.fill(); c.restore(); });
      const left = S * fd; F.forEach((f, i) => { const k = clamp(left - i, 0, 1); if (k <= 0) return; const [x, y] = fl.at(f.u * .97, f.v); Art.food(c, x + Math.sin(T * f.w + f.f) * 5, y + Math.cos(T * f.w * .7 + f.f) * 4, L * .2 * (.4 + .6 * k), f.f + T * .2, .95); });
      let live = 0, busy = 0;
      M.forEach((m, i) => {
        if (t < m.a) return; let [x, y] = pos(m, i);
        if (t >= m.z) { const k = (t - m.z) / 14; if (k > 1) return; const [, by] = fl.at(m.u, .97); Art.crowd(c, x, lerp(y, by, Math.min(1, k * 2)), L * .92, { mood: 'dead', a: m.g + k, alpha: 1 - k }); return; }
        live++; if (t < m.a + D && m.a > 0) { const [px, py] = pos(M[m.p], m.p), k = ease((t - m.a) / D); x = lerp(px + Math.cos(m.g) * L * .5, x, k); y = lerp(py + Math.sin(m.g) * L * .5, y, k); }
        const nx = m.kids.find(z => z >= t && z - t < D), sp = nx != null ? 1 - (nx - t) / D : 0, chew = al > .5 && (m.q + T * .13) % 1 < s; if (chew) busy++;
        Art.crowd(c, x, y, L, { a: m.g + Math.sin(T * .5 + m.f) * .15, split: sp, mood: al < .5 ? 'think' : S < 1.2 ? 'starve' : chew ? 'chew' : 'hungry' });
        if (al < .5) { const z = L * .2, gx = x + L * .5, gy = y - L * .52; c.save(); c.translate(gx, gy); c.rotate(T * 1.4 + m.f); c.globalAlpha *= Math.max(0, 1 - al * 1.6); c.fillStyle = '#FFE9A8'; c.strokeStyle = '#8A5200'; c.lineWidth = 1.3; c.beginPath(); for (let q = 0; q < 16; q++) { const r = q % 4 < 2 ? z : z * .72, A = q / 16 * TAU; c.lineTo(Math.cos(A) * r, Math.sin(A) * r); } c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.arc(0, 0, z * .3, 0, TAU); c.fillStyle = '#8A5200'; c.fill(); c.restore(); }
      });
      return { live, busy, L };
    },
  };
};
