/* ============================================================
   m1b_monod.js  1-2 누가 빨리 자랄까
   모노(μmax 5.0, Ks 20)와 사상이(μmax 2.5, Ks 2)를 같은 물에서 키운다. 수율 Y 0.40과 내생호흡 b 0.10은 같다.
   1 넘치는 물(S 100, 12 h)  2 드문 물(S 5, 24 h)  3 비기는 점(S 16)  4 한 탱크(하수가 계속 들어온다)
   ============================================================ */
{
  const NAME = ['모노', '사상이'], KC = ['X', 'V'], TWO = [KIN, { ...KIN, mu: 2.5, Ks: 2, k: 6.25 }];
  const muOf = (i, S) => monod(S, TWO[i].mu, TWO[i].Ks);
  /* 네 마리를 농도 S에서 h시간 키운 마릿수. 내생호흡은 두 균이 같아서 빼고 μ만으로 센다 */
  const grown = (i, S, h) => Math.round(4 * Math.exp(muOf(i, S) * h / 24));

  /* 몸의 성질 [모노, 사상이]. 길이의 단위는 모노의 몸길이 U */
  const LONG = [1, 2.1];                          // 몸길이
  const REACH = [.56, 1.22];                      // 몸 가운데에서 얼굴 끝까지
  const YOUNG = [.75, .85];                       // 갓 갈라진 몸의 길이(다 자란 몸 = 1)
  const WIDE = [.55, .8], TALL = [.45, .36];      // 옆과 위아래로 차지하는 자리
  const LOW = 260;                                // 무대가 이보다 낮으면 이름표와 관을 작게 한다
  const CHEW = [1.2, 2.4];                        // 한 알을 씹는 시간(초). μmax가 절반이면 두 배 오래 씹는다

  /* ----------------------------------------------------------
     사상이: 세포가 실처럼 이어진 균. 원점이 몸 한가운데, 오른쪽 끝에 얼굴이 있다.
     갈라질 때(cut 0~1)는 세포마다 둘로 나뉘어 길어지고, 꼬리 쪽에 새 얼굴이 생긴 뒤 가운데가 끊어진다
     ---------------------------------------------------------- */
  const thread = (c, U, { len, cut, t, p, mood }) => {
    const K = SKIN.sasang, L = U * LONG[1] * len, w = U * .37, n = cut ? 10 : 5, z = L / n;
    const sway = x => Math.sin(x / U * 2.4 - t * 2.2 + p) * U * .08;
    c.strokeStyle = K.ln; c.lineWidth = Math.max(1, U * .032);
    for (let i = 0; i < n; i++) {
      const x = z * (i + .5) - L / 2;
      c.save(); c.translate(x, sway(x)); c.rotate(Math.atan2(sway(x + 1) - sway(x - 1), 2));
      c.beginPath(); c.roundRect(-z * .54, -w / 2, z * 1.08, w, w * .36); c.fillStyle = K.b; c.fill(); c.stroke();
      c.beginPath(); c.roundRect(-z * .3, -w * .33, z * .6, w * .18, w * .09); c.fillStyle = K.hi; c.fill(); c.restore();
    }
    const face = (side, alpha) => {
      const x = L / 2 - U * .32;
      c.save(); c.scale(side, 1); Art.mono(c, x, sway(x * side), U * .88, { skin: 'sasang', mood, t: t + p, tail: false, alpha }); c.restore();
    };
    if (cut > .35) face(-1, (cut - .35) / .65);
    face(1, 1);
  };

  /* ----------------------------------------------------------
     물속. 마릿수(want)와 농도(S)만 정해 주면 그림이 따라간다: 먹이를 붙잡아 씹고, 갈라지고, 떠내려간다
     칸은 셋: 0 모노 칸, 1 사상이 칸, 2 칸막이를 뺀 한 탱크(P.tank). P.pour 이면 하수가 들어오고 넘치는 균은 관으로 나간다
     P.blocks 는 이름표처럼 비켜 가야 할 자리 [{x0,y0,x1,y1}], P.cut 은 갈라지는 데 걸리는 시간(초)
     ---------------------------------------------------------- */
  const Pond = () => {
    const R = Rng(5), all = [], food = [], P = { S: 100, want: [4, 4], tank: false, pour: false, cut: .5, U: 0, W: 0, H: 0, stack: false, tight: false, blocks: [] };
    let rooms = [], solid = [], gate = 0, due = 0, clock = 0;                    // gate: 칸막이 0 닫힘, 1 빠짐
    const here = i => (P.tank ? 2 : i), inlet = () => (P.tight ? 88 : 150);
    const outlet = () => [P.W - (P.tight ? 34 : 46), P.H - (P.tight ? 58 : 84)];
    P.count = i => all.filter(a => a.i === i && !a.gone).length;

    /* 한 마리에게 돌아가는 넓이의 한 변. 식구가 늘면 조금 물러나서 본다 */
    const cell = i => {
      const [x0, y0, x1, y1] = rooms[here(i)], n = P.tank ? P.count(0) + P.count(1) : Math.max(P.count(0), P.count(1));
      const taken = solid.reduce((s, b) => s + (b.x0 < x1 && b.x1 > x0 && b.y0 < y1 && b.y1 > y0 ? (b.x1 - b.x0) * (b.y1 - b.y0) : 0), 0);
      return Math.sqrt(((x1 - x0) * (y1 - y0) - taken) / Math.max(4, n));
    };
    const size = () => {
      const [x0, y0, x1, y1] = rooms[0], most = P.tank ? clamp(Math.min(P.W, P.H) * .12, 40, 60) : clamp(Math.min((x1 - x0) * .19, (y1 - y0) * .24), 40, 84);
      return clamp(Math.min(cell(0), cell(1)) * .58, 18, most);
    };

    const make = (i, x, y, o) => { const d = R() < .5 ? -1 : 1; return { i, x, y, d, f: d, tilt: R.range(-.28, .28), p: R() * 9, len: 1, cut: 0, k: 0, last: clock + R(), eat: 0, got: 0, need: R.range(.4, 1.6), ...o }; };
    const dodge = (o, hx, hy, r, step) => { for (const b of solid) if (o.x + hx > b.x0 && o.x - hx < b.x1 && o.y + hy > b.y0 && o.y - hy < b.y1) o.y += Math.sign(r[1] + r[3] - b.y0 - b.y1) * step; };
    /* 서로 밀어내며 칸을 고르게 채운다. 몸이 가로로 길어서 거리는 납작한 타원으로 잰다 */
    const spread = dt => {
      const U = P.U, far = [cell(0) * 1.15, cell(1) * 1.15];
      for (let j = 1; j < all.length; j++) for (let k = 0; k < j; k++) {
        const a = all[j], b = all[k]; if (a.gone || b.gone || (a.i !== b.i && !P.tank)) continue;
        const w = WIDE[a.i] + WIDE[b.i], h = TALL[a.i] + TALL[b.i], dx = a.x - b.x + (j % 2 ? U : -U) * .15, dy = a.y - b.y || .1, d = Math.hypot(dx / w, dy / h);
        if (d > far[a.i]) continue;
        const p = d < U ? 2 : 1, nx = dx / w ** p, ny = dy / h ** p, v = ((1 - d / far[a.i]) * 3 + Math.max(0, 1 - d / U) * 6) * U * dt / Math.hypot(nx, ny);   // 겹칠 만큼 가까우면 위아래로 비킨다
        a.x += nx * v; a.y += ny * v; b.x -= nx * v; b.y -= ny * v;
      }
      for (const a of all) {
        if (a.gone) continue;
        const r = rooms[here(a.i)], hx = U * REACH[a.i] * a.len + 5, hy = U * .36 + 4, hop = P.W * 1.5 * dt;      // 칸이 바뀌면 헤엄쳐서 옮겨 간다
        dodge(a, hx, hy, r, U * 6 * dt); a.x += clamp(clamp(a.x, r[0] + hx, r[2] - hx) - a.x, -hop, hop); a.y += clamp(clamp(a.y, r[1] + hy, r[3] - hy) - a.y, -hop, hop);
      }
    };
    /* 갈라져서 늘리지 않고 한꺼번에 넣는다 */
    P.fill = n => { P.want = n; n.forEach((v, i) => { const [x0, y0, x1, y1] = rooms[here(i)]; for (let k = P.count(i); k < v; k++) all.push(make(i, lerp(x0, x1, R()), lerp(y0 + 30, y1, R()))); }); };
    /* stack 은 두 칸을 위아래로 놓는 좁은 무대, tight 는 관과 글자를 작게 그리는 무대(가로로 눕힌 휴대폰도) */
    P.place = (w, h, stack) => {
      for (const a of all) { a.x *= w / P.W; a.y *= h / P.H; }
      Object.assign(P, { W: w, H: h, stack, tight: stack || h < LOW }); const top = P.tight ? 0 : 58;
      rooms = stack ? [[0, 0, w, h / 2 - 7], [0, h / 2 + 7, w, h]] : [[0, top, w / 2 - 7, h], [w / 2 + 7, top, w, h]]; rooms.push([0, 0, w, h - 24]);
      solid = P.blocks; if (!all.length) { P.fill(P.want); P.U = size(); for (let k = 0; k < 200; k++) spread(.03); }
    };

    /* 뒤쪽 절반이 새 마리가 되고 서로 등을 진다 */
    const divide = a => {
      const q = YOUNG[a.i], r = q * LONG[a.i] * P.U / 2, dx = a.d * Math.cos(a.tilt) * r, dy = Math.sin(a.tilt) * r;
      all.push(make(a.i, a.x - dx, a.y - dy, { d: -a.d, f: -a.d, tilt: -a.tilt, len: q, k: 1 }));
      Object.assign(a, { x: a.x + dx, y: a.y + dy, cut: 0, len: q, last: clock });
    };
    const leave = a => Object.assign(a, { gone: P.pour ? 'pipe' : 'fade', u: 0, v: P.pour ? R.range(.7, 1.2) : 4, sx: a.x, sy: a.y });
    const keepCount = () => [0, 1].forEach(i => {
      const mine = all.filter(a => a.i === i && !a.gone), lack = P.want[i] - mine.length - mine.filter(a => a.cut).length;
      if (lack > 0) mine.filter(a => !a.cut && a.len >= 1).sort((a, b) => a.last - b.last).slice(0, lack).forEach(a => { a.cut = .001; });
      for (let over = mine.length - P.want[i]; over > 0; over--) leave(mine.splice(P.pour ? Math.floor(R() * mine.length) : -1, 1)[0]);
    });

    /* ---------- 먹이 ---------- */
    const near = (o, list) => { let best = null, m = 1e12; for (const e of list) { const d = (e.x - o.x) ** 2 + (e.y - o.y) ** 2; if (d < m) { m = d; best = e; } } return best; };
    const bite = (a, f) => { a.eat = CHEW[a.i]; if (!f) return; Object.assign(f, { to: a, u: 0, sx: f.x, sy: f.y }); if (!a.i && !a.cut) a.d = f.x > a.x ? 1 : -1; };
    const drop = (f, r) => {
      const [x0, y0, x1, y1] = rooms[r]; Object.assign(f, { r, vx: R.range(-9, 9), vy: R.range(-6, 6), a: R() * 6, to: null, o: 0 });
      for (let k = 0; k < 8; k++) { f.x = lerp(x0 + 8, x1 - 8, R()); f.y = lerp(y0 + 8, y1 - 8, R()); if (!solid.some(b => f.x > b.x0 - 8 && f.x < b.x1 + 8 && f.y > b.y0 - 8 && f.y < b.y1 + 8)) break; }
      return f;
    };
    const feed = (dt, still) => {
      /* 먹이를 만나기까지 기다리는 시간은 Ks/S에 비례한다. 그래서 씹는 비율이 저절로 S/(Ks+S)가 된다(1-1과 같다) */
      for (const a of all) if (!a.gone) {
        if (a.eat > 0) { a.eat -= dt; if (a.eat <= 0) { a.got = 0; a.need = R.range(.45, 1.55); } }
        else if ((a.got += dt * P.S / TWO[a.i].Ks / CHEW[a.i]) >= a.need) bite(a, near(a, food.filter(f => !f.to && !f.jet && f.r === here(a.i))));
      }
      /* 떠 있는 먹이 알의 수는 농도에 비례한다 */
      const per = clamp(P.W * P.H / 900000, .3, .6) * (P.tank ? 1.6 : 1);
      for (const r of [0, 1, 2]) {
        const n = (r === 2) !== P.tank || P.S < 1 ? 0 : Math.max(1, Math.round(P.S * per)), free = food.filter(f => f.r === r && !f.to && !f.jet);
        for (let k = free.length; k < n; k++) food.push(drop({}, r));
        for (let k = n; k < free.length; k++) food.splice(food.indexOf(free[k]), 1);
      }
      /* 하수관에서 쏟아지는 먹이(jet)는 두 균이 μ·X의 몫대로 나눠 먹는다 */
      if (P.pour) for (due += dt * (P.tight ? 9 : 14); due > 1; due--) {
        food.push({ r: 2, jet: R.range(.25, 1.3), x: P.tight ? 36 : 44, y: inlet() + R.range(-6, 6), vx: R.range(60, P.W * .34), vy: R.range(-26, 70), a: R() * 6, to: null, o: 1 });
      }
      for (const f of [...food]) {
        const gone = () => food.splice(food.indexOf(f), 1);
        if (f.to) {
          const m = f.to, e = ease(f.u += dt / .28); f.x = lerp(f.sx, m.x + m.d * P.U * (m.i ? .72 : .3), e); f.y = lerp(f.sy, m.y + P.U * .06, e);
          if (f.u >= 1) f.jet ? gone() : drop(f, f.r); continue;
        }
        f.o = Math.min(1, f.o + dt * 3); if (!still || f.jet) { f.x += f.vx * dt; f.y += f.vy * dt; }
        if (f.jet) {
          f.vx *= 1 - dt; f.jet -= dt; if (f.jet > 0) continue;
          const eats = [0, 1].map(i => muOf(i, P.S) * P.count(i)), i = R() * (eats[0] + eats[1]) < eats[0] ? 0 : 1, a = near(f, all.filter(e => e.i === i && !e.gone && e.eat < CHEW[i] / 2));
          a ? bite(a, f) : gone(); continue;
        }
        const r = rooms[f.r]; if (f.x < r[0] + 6 || f.x > r[2] - 6) f.vx *= -1; if (f.y < r[1] + 8 || f.y > r[3] - 6) f.vy *= -1;
        const y = f.y; dodge(f, 8, 8, r, 40 * dt); if (f.y !== y) f.vy = Math.sign(f.y - y) * Math.abs(f.vy);      // 이름표에 닿으면 되돌아간다
        f.x = clamp(f.x, r[0] + 6, r[2] - 6); f.y = clamp(f.y, r[1] + 8, r[3] - 6);
      }
    };

    /* ---------- 한 걸음 ---------- */
    const live = g => {
      const { dt, t } = g, [ox, oy] = outlet(); clock += dt;
      solid = P.tank ? [...P.blocks, { x0: 0, x1: 64, y0: inlet() - 44, y1: inlet() + 20 }, { x0: ox - 60, x1: P.W, y0: oy - 44, y1: oy + 18 }] : P.blocks;
      P.U = lerp(P.U, size(), Math.min(1, dt * 2.5)); gate = clamp(gate + (P.tank ? dt : -dt) / .9, 0, 1);
      keepCount(); spread(dt); feed(dt, g.calm);
      for (const a of [...all]) {
        a.k = Math.min(1, a.k + dt * 3.5); a.f += clamp(a.d - a.f, -dt * 8, dt * 8);
        if (a.gone) {
          a.u += dt * a.v; const e = Math.min(1, a.u) ** 1.8;
          if (a.gone === 'pipe') { a.x = lerp(a.sx, ox + 40, e); a.y = lerp(a.sy, oy, Math.min(1, e * 1.6)); a.d = 1; a.tilt *= 1 - Math.min(1, dt * 5); a.k = 1 - .62 * e; } else a.k = 1 - a.u;
          if (a.u >= 1) all.splice(all.indexOf(a), 1);
        } else {
          if (!g.calm) { a.x += Math.cos(t * .5 + a.p) * P.U * .2 * dt; a.y += Math.sin(t * .8 + a.p * 2) * P.U * .16 * dt; }
          if (a.cut) { a.cut = Math.min(1, a.cut + dt / P.cut); a.len = 1 + (2 * YOUNG[a.i] - 1) * ease(a.cut); if (a.cut >= 1) divide(a); }
          else if (a.len < 1) a.len = Math.min(1, a.len + dt * .6 / P.cut);
        }
      }
    };
    /* 한 탱크에서는 버티는 균이 편안하고, 못 버티는 균이 배고프거나 굶는다 */
    const mood = a => {
      if (a.gone === 'pipe') return 'wow'; if (a.eat > 0) return 'chew';
      if (P.tank && P.need && P.S >= P.need[a.i] * .97) return 'happy';
      return muOf(a.i, P.S) < KIN.b || (P.pour && P.S < 1) ? 'starve' : P.S / (TWO[a.i].Ks + P.S) >= .8 ? 'full' : 'hungry';
    };

    /* ---------- 그리기 ---------- */
    const body = (g, a) => {
      const { c } = g, t = g.calm ? .6 : g.t, k = ease(a.k), m = mood(a), f = Math.max(Math.abs(a.f), a.i ? .3 : .5) * (Math.sign(a.f) || a.d);      // 돌아설 때 종잇장처럼 얇아지지 않게 한다
      c.save(); c.translate(a.x, a.y); c.scale(f * k, k); c.rotate(a.tilt + (g.calm ? 0 : Math.sin(t * .7 + a.p) * .07));
      if (a.i) thread(c, P.U, { len: a.len, cut: a.cut, t, p: a.p, mood: m });
      else (P.U > 33 && all.length < 60 ? Art.mono : Art.crowd)(c, 0, 0, P.U * a.len, { mood: m, fat: 1 / a.len, split: a.cut, t: t + a.p });
      c.restore();
    };
    /* 폭기조 바닥의 공기관과 공기방울, 하수관과 폐슬러지관. e 0~1 로 밀려 들어온다 */
    const aerate = (g, e) => {
      const { c } = g, t = g.calm ? 1 : g.t, y = P.H - 12, n = P.stack ? 5 : 9; c.save(); c.globalAlpha = e;
      Props.rect(c, -10, y, g.w + 20, 8, 0, '#69A9F2'); for (let i = 0; i < n; i++) Props.rect(c, P.W * (i + .5) / n - 11, y - 7, 22, 7, 3, '#fff', LINE, 2);
      for (let i = 0; i < n * 6; i++) { const k = (i * .377 + t * (.12 + i % 5 * .03)) % 1; Art.bubble(c, P.W * (i % n + .5) / n + Math.sin(k * 9 + i) * 10, lerp(y - 10, 10, k), 2 + i % 4, .55 * e); }
      c.restore();
    };
    const pipes = (g, e) => {
      const { c } = g, [ox, oy] = outlet(), s = (1 - e) * 110, d = P.tight ? 20 : 26, y = inlet(), x = P.tight ? 34 : 42, size = P.tight ? 13 : 15;
      Props.pipe(c, [[-20 - s, y], [x - s, y]], d, '#6E7F63'); Props.pipe(c, [[ox + s, oy], [g.w + 40 + s, oy]], d, '#8C5442');
      Art.text(c, '하수', 18 - s, y - d - 3, { bg: '#fff', size, align: 'left' }); Art.text(c, '버리는 슬러지', P.W - 18 + s, oy - d - 3, { bg: '#fff', size, align: 'right' });
    };
    P.draw = g => {
      const { c } = g, t = g.calm ? .6 : g.t; Art.water(g); live(g);
      const e = ease(gate), bit = f => Art.food(c, f.x, f.y, clamp(P.U * .13, 4.5, 7), f.a + t * .3, f.o);
      if (e > 0) aerate(g, e);
      food.filter(f => !f.to).forEach(bit);
      if (e > 0) all.forEach(a => body(g, a));
      else for (const i of [0, 1]) { const [x0, , x1, y1] = rooms[i]; c.save(); c.beginPath(); c.rect(x0, P.stack ? rooms[i][1] : 0, x1 - x0, y1); c.clip(); all.forEach(a => a.i === i && body(g, a)); c.restore(); }
      food.filter(f => f.to).forEach(bit);
      if (e < 1) P.stack ? Props.rect(c, e * (P.W + 20) - 6, P.H / 2 - 7, P.W + 12, 14, 4, '#DCE9E8') : Props.rect(c, P.W / 2 - 7, -6 - e * (P.H + 20), 14, P.H + 12, 4, '#DCE9E8');
      if (e > 0) pipes(g, e);
    };
    return P;
  };

  /* ----------------------------------------------------------
     장면
     ---------------------------------------------------------- */
  const STEP = [
    { t: '먹이 많이', h: '먹이가 넘치는 물에서 키워요', S: 100, hours: 12, win: ['X', '모노'] },
    { t: '먹이 조금', h: '이번에는 먹이가 드물어요', S: 5, hours: 24, win: ['V', '사상이'] },
    { t: '비기는 점', h: '둘이 비기는 농도를 찾아요' },
    { t: '한 탱크', h: '칸막이를 빼고 함께 키워요' },
  ];
  const HPS = 2.4;                                 // 1, 2판에서 1초에 흐르는 시간(h)
  const FEED = { S0: 320, hrt: .3 };               // 한 탱크로 들어오는 하수: mg COD/L, d
  const DAYS = { 6: 20, 0.45: 40 };                // SRT마다 지켜보는 날수
  const TALE = {
    6: '사상이가 먹이를 0.24 mg/L까지 먹어 치웠어요. 모노가 버티려면 1.1 mg/L가 필요해요. 버려지는 만큼 자라지 못한 모노는 사라져요.',
    0.45: '균을 금방 내보내는 탱크예요. 처음에는 균이 많아 먹이가 바닥이라 모노가 먼저 줄었어요. 균이 씻겨 나가 먹이가 남기 시작하자, 더 빨리 크는 모노가 따라잡았어요.',
  };

  const race = (root, id) => {
    const P = Pond(), won = [], tank = { X: [800, 800], S: 0, t: 0, srt: 6, on: false, seen: {} };
    let at = 0, S = 100, far = Been(id) ? 3 : 0;      // 지금 단계, 농도, 열린 단계. won[단계] = 나온 결과 [색, 이름]
    let stage = 0, clock = 0, bet = null, hold = 0;        // 1, 2판: 0 준비, 1 키우는 중, 2 끝 / 흐른 시간(h) / 2판에서 고른 균 / 비긴 채로 머문 시간
    const show = (n, on) => { (n.root || n).hidden = !on; }, both = f => [0, 1].map(f);

    /* 무대 위 이름표와 마릿수 */
    const cS = Chip('S', 'S', 'mg/L'), cT = Chip('N', '키운 시간');
    const who = [['빨리 먹는 균', '5.0', 20], ['적은 먹이를 잘 붙잡는 균', '2.5', 2]].map(([trait, mu, Ks], i) => {
      const num = el('b'), spec = `${eqHTML('μ_{max}')} ${mu} d⁻¹, ${eqHTML('K_s')} ${Ks} mg/L`;
      return { num, root: el('div', { class: KC[i] }, el('div', { class: 'm1b-tag' }, el('b', { text: NAME[i] }), el('span', { text: trait }), el('small', { html: spec })), el('div', { class: 'm1b-n' }, num, '마리')) };
    });
    const lab = el('div', { class: 'm1b-lab' }, who);

    /* 1 넘치는 물 */
    const b1 = Btn('', () => grow(), 'go play'), n1 = Btn('먹이가 드문 물로', () => go(1), 'go'), f1 = Fb();
    const s1 = el('div', { class: 'rest' }, f1, el('div', { class: 'row' }, n1, b1), el('p', { class: 'note', text: '먹은 만큼 바로 채워 줘서 농도는 그대로예요.' }));
    /* 2 드문 물 */
    const guess = i => { bet = i; mine.innerHTML = `<p><b>내 예측</b> ${NAME[i]}</p>`; grow(); };
    const q2 = el('div', { class: 'rest' }, el('p', { class: 'm1b-q', text: '먹이를 5\u00a0mg/L로 줄였어요. 24시간 뒤에는 누가 더 많을까요?' }), el('div', { class: 'row eq' }, NAME.map((n, i) => Btn(n, () => guess(i)))));
    const mine = el('div', { class: 'pred mine' }), f2 = Fb(), b2 = Btn('다시 키우기', () => grow(), 'play'), n2 = Btn('비기는 농도 찾기', () => go(2), 'go');
    const s2 = el('div', { class: 'rest' }, q2, mine, f2, el('div', { class: 'row' }, n2, b2));
    /* 3 비기는 점 */
    const sl = Slider({ label: '기질 농도', sym: 'S', kind: 'S', unit: 'mg/L', min: 1, max: 100, step: 1, value: 5, scale: 'log', ends: ['먹이가 드물어요', '먹이가 넘쳐요'] }, v => { S = v; sync(); });
    /* 로그 눈금에서는 방향키 한 칸이 1 mg/L보다 작아 값이 제자리로 되돌아온다. 한 번에 1 mg/L씩 옮긴다 */
    sl.input.addEventListener('keydown', e => {
      const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
      if (d && !e.defaultPrevented) { e.preventDefault(); sl.set(sl.value + d); }
    });
    const curve = i => Array.from({ length: 101 }, (_, k) => [k * k / 100, muOf(i, k * k / 100)]);
    const chart = Chart({
      title: '두 균의 Monod 곡선', h: 192, tip: false, x: { min: 0, max: 100, label: '기질 농도 S (mg/L)' }, y: { min: 0, max: 5, ticks: [0, 1, 2, 3, 4, 5], label: '비성장률 μ (d⁻¹)' },
      series: both(i => ({ name: NAME[i], kind: KC[i], data: curve(i), at: 74, dy: [-10, 20][i] })),
    });
    const f3 = Fb(), n3 = Btn('한 탱크에 넣어 보기', () => go(3), 'go'), s3 = el('div', { class: 'rest' }, f3, sl, n3, chart);
    /* 4 한 탱크 */
    const seg = Seg([[6, 'SRT 6일'], [.45, 'SRT 0.45일']], 6, v => { if (tank.on && v === tank.srt) return; refill(v); play(); }, '고형물 체류시간');
    const b4 = Btn('', () => { if (tank.t >= DAYS[tank.srt]) refill(tank.srt); play(); }, 'go play');
    const mix = Split('탱크 속 두 균의 비율', [['X', NAME[0]], ['V', NAME[1]]]), bar = el('i'), marks = both(i => el('span', { class: KC[i] })); mix.root.classList.add('m1b-mix');
    const need = el('div', { class: 'm1b-need' }, el('div', { class: 'st', html: '버티는 데 필요한 S <small>mg/L, 노란 막대가 지금 S</small>' }), el('div', { class: 'tr' }, bar, marks));
    const f4 = Fb(), n4 = Btn('', () => next4(), 'go'), unseen = () => [6, .45].find(v => !tank.seen[v]);      // 아직 안 본 SRT
    const next4 = () => { const v = unseen(); if (!v) return solved ? mend() : quiz(true); seg.set(v); refill(v); play(); };
    const run4 = el('div', { class: 'rest' }, el('p', { class: 'note', text: '하수가 계속 들어오고 균은 조금씩 버려지는 폭기조예요. SRT(고형물 체류시간)는 균이 머무는 평균 시간이에요.' }), el('div', { class: 'row' }, seg, b4), need, mix, f4, n4);
    const MEND = '모노의 착각 고치기', mend = () => Show(fix.root, 'center'); let solved = false;
    const ask = Ask({ q: '방류수의 기질을 2\u00a0mg/L 아래로 지켜야 하는 처리장이라면 어떤 균이 많을까요?', opts: [
      { t: 'Ks가 작은 균', ok: true, why: '방류수가 깨끗하다는 것은 탱크 안에 먹이가 거의 없다는 뜻이에요. 그런 물에서는 먹이를 잘 붙잡는 균이 남아요.' },
      { t: 'μmax가 큰 균', why: 'μmax가 힘을 내려면 먹이가 넘쳐야 해요. 2\u00a0mg/L는 모노의 Ks보다 훨씬 묽어요.' },
      { t: '둘이 반반', why: '둘이 비기는 농도는 16\u00a0mg/L였어요. 2\u00a0mg/L에서는 한쪽이 앞서요.' },
    ], done() { solved = true; clean(); show(last, true); show(real, true); reveal(last); } });
    const last = el('div', { class: 'row' }, Btn(MEND, () => mend(), 'go'), Btn('탱크 다시 보기', () => quiz(false)));
    const real = el('p', { class: 'note', html: wj('여기서는 먹이 경쟁 하나만 봤어요. 모노 처리장도 SRT가 6일이지만, 산소와 영양이 넉넉하고 F/M이 알맞으면 플록으로 뭉치는 모노가 자리를 지켜요. 사상균이 늘어나는 조건은 <a href="#plant-4">30분 가라앉히기</a>와 <a href="#plant-6">30일 게임</a>에서 다시 만나요.') });
    const end4 = el('div', { class: 'rest' }, ask, last, real), s4 = el('div', { class: 'rest' }, run4, end4); show(last, false); show(real, false);
    const quiz = on => { show(run4, !on); show(end4, on); on ? face(ask, ask) : face(h2, b4); };

    /* 진행 표시. 끝난 단계는 더 많아진 균의 색과 이름을 단다 */
    const h2 = el('h2'), dots = STEP.map((s, k) => el('button', { type: 'button', onclick: () => go(k) }, el('i', { text: k + 1 }), el('span', { text: s.t }), el('small')));
    const parts = [s1, s2, s3, s4], pr = Predict(id, {
      q: '먹이가 넘치는 물(S 100\u00a0mg/L)에 두 균을 네 마리씩 넣었어요. 12시간 뒤 더 많은 쪽은?',
      opts: [
        { t: '모노', ok: true, why: '먹이가 널려 있으면 입이 빌 틈이 없어요. 이럴 때는 빨리 씹는 쪽이 앞서고, 그 실력이 μmax예요.' },
        { t: '사상이', why: '먹이가 널려 있으면 잘 붙잡는 힘은 쓸 데가 없어요. 빨리 씹는 모노가 앞서고, 그 실력이 μmax예요.' },
        { t: '비슷하다', why: '둘 다 입은 거의 꽉 찼지만 씹는 빠르기가 달라요. 빨리 씹는 모노가 사상이의 두 배를 넘었어요.' },
      ],
      start(i) { if (i == null) far = 3; sync(); toTop(); },    // 건너뛴 사람에게는 모든 단계를 열어 둔다
      see: () => [h2, Hand(s1)],
    }, parts);

    const say = Say('happy', ''), eq = EqCard('지금 이 순간의 식', ['크는 속도 = 최고 속도 × 먹이 충분도', 'μ = μ_{max} × {S | K_s + S}', '', ''], ' ');
    eq.root.firstChild.append(' ', Per('g'));
    const fix = Fix(id, {
      say: '먹이가 많든 적든 최고 속도가 빠른 내가 이기지!',
      opts: [
        { t: '맞는 말이에요. μmax가 크면 언제나 더 빨리 자라요.', why: '드문 물에서는 μmax가 절반인 사상이가 더 많이 불어났어요.' },
        { t: '먹이가 바닥이면 Ks가 작은 균이 더 빨리 자라요.', ok: true, why: '두 곡선은 16\u00a0mg/L에서 자리를 바꿔요. 그보다 묽은 물에서는 먹이를 잘 붙잡는 쪽이 앞서요.' },
        { t: '먹이가 바닥이면 Ks가 큰 균이 더 빨리 자라요.', why: 'Ks는 입의 절반이 바빠지는 농도예요. Ks가 크면 먹이가 많아야 입이 차요.' },
      ],
      key: 'μmax는 먹이가 넘칠 때의 실력, Ks는 먹이가 모자랄 때의 실력이에요.', sub: 'Ks가 작을수록 적은 먹이를 잘 붙잡아요. 기사에서는 친화도가 크다고 해요.',
    });
    const sc = Scene(root, {
      h: 372, chips: [cS, cT], panel: [h2, el('div', { class: 'm1b-steps' }, dots), pr],
      below: [el('div', { class: 'cols' }, el('div', { class: 'stack' }, say, eq,
        More('처리장 이야기', '<p>활성슬러지에 실처럼 자라는 균(사상균)이 너무 많아지면 슬러지가 엉성해져 잘 가라앉지 않아요. 이것을 사상균 벌킹(슬러지 팽화)이라고 해요. 산소나 먹이가 모자란 탱크에서 잘 생기는 까닭이 방금 본 경쟁이에요.</p><p>그래서 물에 녹은 산소(DO)를 2\u00a0mg/L 이상으로 유지해요. 실제 폭기조는 길어서 들어오는 쪽에는 먹이가 진하고, 그 자리에서는 μmax가 큰 균이 앞서요. SRT가 6일인 처리장을 사상균이 다 차지하지 못하는 까닭이에요. 일부러 먹이가 진한 작은 칸(선택조)을 두기도 해요.</p><p>질산화균은 μmax가 작아서 천천히 자라요. 씻겨 나가지 않게 하려면 SRT가 길어야 해요.</p>'),
        More('비유는 여기까지', '<p>사상균은 곰팡이가 아니라 대부분 실처럼 이어져 자라는 세균이에요. 한 가닥이 길어지다가 끊어져 여러 가닥이 돼요.</p><p>두 균의 μmax와 Ks는 차이가 잘 보이게 고른 예시 값이에요.</p><p>한 탱크에는 기질 320\u00a0mg COD/L인 하수가 들어와 평균 0.3일 머물고(HRT), 두 균은 800\u00a0g VSS/m³씩 넣고 시작했어요. 먹이와 균이 고르게 섞인다고 보고 계산했고, 일정한 양의 VSS를 한 마리로 그렸어요.</p>')), fix), Drill('mu', 'monod-odd')],
    });
    sc.hud.prepend(lab);
    const reveal = n => Show(n), toTop = () => { sc.panel.scrollTop = 0; if (!Wide() && sc.wrap.getBoundingClientRect().top < 0) Show(sc.wrap, 'start'); };
    const face = (a, b) => { sc.panel.scrollTop = 0; if (!Wide()) ShowTo(a, b); };       // 새 글과 다음에 만질 것을 함께 보인다

    /* ---------- 진행 ---------- */
    const go = k => {
      at = k; far = Math.max(far, k); stage = 0; bet = null; hold = 0; tank.on = P.pour = false; const back = P.tank && k < 3; P.tank = k === 3; h2.textContent = STEP[k].h;
      parts.forEach((n, i) => show(n, i === k)); show(lab, k < 3); lab.classList.toggle('mini', k === 2); if (pr.pick != null) show(pr.root.firstChild, k === 0);
      if (back) P.fill([4, 4]);                        // 한 탱크에서 사라진 균은 갈라져 늘 수 없다. 모자라면 네 마리까지 다시 넣는다
      if (k < 2) { S = STEP[k].S; P.want = [4, 4]; cT.set('0시간'); }
      if (k === 2) { S = sl.value; P.cut = .22; cT.set('12시간'); }
      if (k === 3) { quiz(false); seg.set(6); refill(6); }
      sync(); face(k === 2 ? f3 : h2, [b1, q2, sl, b4][k]);
    };
    const grow = () => { stage = 1; clock = 0; P.cut = .5; P.want = [4, 4]; lab.classList.add('mini'); sync(); };
    const grew = () => {
      stage = 2; won[at] = STEP[at].win;
      if (at === 0) { pr.reveal(); if (pr.pick == null) f1.tip('먹이가 넘치면 빨리 씹는 모노가 앞서요. 이 실력이 <b>μmax</b>예요.'); }
      else f2[bet ? 'ok' : 'no'](`<b>${bet ? '예측이 맞았어요.' : '이번에는 사상이예요.'}</b> 드문 먹이를 붙잡는 힘이 승부를 갈랐어요. 그 실력이 <b>Ks</b>이고, 작을수록 잘 붙잡아요.`);
      sync(); face(at ? f2 : pr.pick == null ? f1 : $('.pred', pr.root), at ? n2 : n1);
    };
    /* 한 탱크: 반반(각 800 g VSS/m³)으로 되돌리기, 흘려 보내기와 멈춤, 끝 */
    const heads = () => tank.X.map(x => Math.round(x / (P.W * P.H < 4e5 ? 32 : 16)));      // 한 마리 = 16 g VSS/m³(좁은 무대는 32)
    const refill = srt => { Object.assign(tank, { X: [800, 800], srt, t: 0, on: false }); tank.S = chemoS(tank.X, TWO, FEED); P.pour = false; P.fill(heads()); sync(); };
    const play = () => { tank.on = P.pour = !tank.on; P.cut = .3; sync(); };
    const settle4 = () => {
      tank.on = P.pour = false; tank.seen[tank.srt] = 1; won[3] = !unseen() ? ['T', 'SRT 따라'] : tank.srt === 6 ? ['V', '사상이'] : ['X', '모노'];
      sync(); ShowTo(f4, n4);
    };
    /* 마지막 질문을 맞히면 그런 처리장(SRT 6일, 20일 뒤)을 무대에 보여 준다 */
    const clean = () => { seg.set(6); Object.assign(tank, { X: [800, 800], srt: 6, t: DAYS[6] }); chemoStep(tank, TWO, { ...FEED, srt: 6 }, DAYS[6]); P.fill(heads()); sync(); };

    const text = v => nf(v, Number.isInteger(v) ? 0 : v < 10 ? 2 : 1);
    const button = (b, main, t, off) => { b.classList.toggle('go', main); b.textContent = t; b.disabled = !!off; };
    const sync = () => {
      if (at === 3) S = tank.S; P.S = S; cS.set(text(S));
      dots.forEach((d, k) => { d.disabled = k > far; [d.className, d.lastChild.textContent] = won[k] || ['', '']; k === at ? d.setAttribute('aria-current', 'step') : d.removeAttribute('aria-current'); });
      const m = both(i => muOf(i, +text(S))); eq.set(null, null, ...both(i => `μ_{${NAME[i]}} = [N:${nf(TWO[i].mu, 1)}] × {[S:${text(S)}] | [N:${TWO[i].Ks}] + [S:${text(S)}]} = [R:${nf(m[i], 2)} d⁻¹]`));
      eq.note(at < 3 ? '먹이로 몸을 만드는 비율(수율 Y 0.40 g VSS/g COD)과 제 몸을 태우는 빠르기(내생호흡계수 b 0.10\u00a0d⁻¹, 기사에서는 kd)는 두 균이 같아요. 그래서 마릿수는 태우는 몫을 빼고 μ만으로 셌어요.' : `이 탱크에서 버티려면 μ가 b + 1/SRT = ${nf(KIN.b + 1 / tank.srt, 2)}\u00a0d⁻¹ 이상이어야 해요.`);
      [sync1, sync2, sync3, sync4][at](m);
    };
    const sync1 = () => {
      button(b1, stage < 2, ['12시간 키우기', '키우는 중', '다시 키우기'][stage], stage === 1); show(n1, stage === 2); show(f1, stage === 2 && pr.pick == null);
      say.set(stage === 2 ? 'full' : 'happy', stage === 2 ? '먹이를 찾을 필요가 없으니 씹는 대로 자라요.' : '나는 혼자 다니고, 사상이는 세포가 실처럼 이어져 살아요. 먹이는 똑같이 나눠 받았어요.');
    };
    const sync2 = () => {
      show(q2, bet == null); show(mine, stage === 1); show(f2, stage === 2); show(b2, stage === 2); show(n2, stage === 2);
      say.set('hungry', stage === 2 ? '내가 기다리는 동안 사상이는 지나가는 먹이를 금방 붙잡았어요.' : '먹이가 멀리 있어서 기다리는 시간이 길어졌어요.');
    };
    const sync3 = m => {
      P.want = both(i => grown(i, S, 12));
      const hi = m[1] > m[0] ? 1 : 0, lo = 1 - hi, tie = m[hi] - m[lo] < .07;
      /* 지금 S의 세로선. 아래쪽 점의 숫자 자리에서 끊고, 찾은 뒤에는 '비기는 점 16' 글자를 가로지르지 않게 두 점 사이만 잇는다 */
      const foot = won[2] ? [] : [[S, 0], [S, Math.max(0, m[lo] - (tie ? 0 : 1.2))], [S, null]];
      chart.live({
        series: [{ data: [...foot, [S, m[lo]], [S, m[hi]]], kind: 'N', w: 1.5, dash: '5 4' }],
        points: [{ x: S, y: m[hi], kind: KC[hi], r: tie ? 9 : 6, label: nf(m[hi], 1), pos: 't' }, { x: S, y: m[lo], kind: KC[lo], r: tie ? 5 : 6, label: tie ? '' : nf(m[lo], 1), pos: m[lo] < 1.3 ? 'r' : 'b' }],
      });
      const zone = S < 14.5 ? 0 : S > 17.5 ? 2 : 1;                                          // 묽다, 비긴다, 진하다
      if (!won[2]) f3.tip('12시간 뒤의 모습이에요. ' + ['지금은 사상이가 더 많아요. 먹이를 늘려 두 수를 같게 만들어 보세요.', '두 무리의 수가 거의 같아졌어요.', '이제 모노가 더 많아요. 먹이를 조금 줄여 두 수를 같게 만들어 보세요.'][zone]);
      show(n3, won[2]);
      say.set(['hungry', 'think', 'chew'][zone], ['이만큼 묽으면 내 입은 절반도 못 차요.', '여기서는 사상이와 똑같이 자라요.', '이만큼 진하면 내 빠른 입이 힘을 내요.'][zone]);
    };
    const found = () => {
      won[2] = ['T', '16 mg/L']; chart.set({ series: [...chart.cfg.series, { name: '비기는 점 16', data: [[16, 0], [16, muOf(0, 16)]], kind: 'N', w: 1.5, dash: '5 4', at: 16 }] });
      f3.ok('<b>16\u00a0mg/L에서 비겨요.</b> 둘 다 μ가 2.2\u00a0d⁻¹이에요. 이보다 진하면 모노가, 묽으면 사상이가 앞서요.'); sl.set(16); ShowTo(f3, n3);      // 15나 17에서 멈췄어도 16에 붙인다
    };
    const sync4 = () => {
      const x = tank.X[0] / (tank.X[0] + tank.X[1]), end = tank.t >= DAYS[tank.srt], pos = v => 100 * clamp(Math.log(v / .1) / Math.log(1000), 0, 1) + '%', pc = v => (v < .06 ? '' : nf(v * 100) + '%');
      P.want = heads(); P.need = TWO.map(k => CSTR.S(tank.srt, k)); cT.set(Math.floor(tank.t + 1e-6) + '일'); mix.set([x, 1 - x], [pc(x), pc(1 - x)]); bar.style.width = pos(S);
      marks.forEach((n, i) => { const v = P.need[i]; n.style.left = pos(v); n.textContent = `${NAME[i]} ${text(v)}`; n.classList.toggle('low', S < v * .99); });
      button(b4, !end, tank.on ? '멈춤' : end ? '다시' : tank.t ? '이어서' : '하수 흘려 보내기'); end ? f4.tip(TALE[tank.srt]) : f4.off();
      show(n4, end); n4.textContent = { 6: 'SRT를 6일로 늘리면?', 0.45: 'SRT를 0.45일로 줄이면?' }[unseen()] || (solved ? MEND : '마지막 질문 풀기');
      say.set(...(!tank.t ? ['think', '이제 사상이와 한 물에서 같은 먹이를 먹어요.'] : tank.srt === 6 ? ['starve', '들어오는 먹이를 사상이가 먼저 붙잡아서 내 몫이 남지 않아요.'] : ['happy', '여기서는 빨리 커야 버틸 수 있어요. 그건 내가 잘해요.']));
    };

    /* 이름표와 숫자표의 자리(무대 좌표) */
    const measure = () => {
      const o = sc.stagebox.getBoundingClientRect(), box = n => { const b = n.getBoundingClientRect(); return { x0: b.left - o.left, x1: b.right - o.left, y0: b.top - o.top, y1: b.bottom - o.top }; };
      P.blocks = [...$$('.m1b-tag,.m1b-n', lab), ...sc.chips.children].filter(n => n.offsetParent).map(box);
    };
    let tick = 0;
    Stage(sc.stagebox, g => {
      const w = sc.free(g), stack = w < 660, low = !stack && g.h < LOW;                      // 좁으면 두 칸을 위아래로 놓고, 숫자표를 칸막이 위에 얹는다
      if (w !== P.W || g.h !== P.H) { lab.style.width = w + 'px'; lab.classList.toggle('stack', stack); lab.classList.toggle('low', low); sc.chips.style.setProperty('--mid', w / 2 + 'px'); tick = 0; }
      if ((tick -= g.dt) <= 0) { tick = .3; sc.chips.classList.toggle('m1b-mid', (stack || low) && at < 3); measure(); }
      if (w !== P.W || g.h !== P.H) { P.place(w, g.h, stack); if (at === 3) P.fill(heads()); }
      if (stage === 1) {
        const { S: s, hours } = STEP[at]; clock = Math.min(hours, clock + g.dt * HPS); cT.set(Math.floor(clock + 1e-6) + '시간');
        P.want = both(i => grown(i, s, Math.min(hours, clock + P.cut * HPS)));               // 갈라지는 데 걸리는 시간만큼 미리 시작한다
        if (clock >= hours && both(i => P.count(i) === P.want[i]).every(Boolean)) grew();
      }
      if (at === 2 && !won[2]) { hold = Math.abs(S - 16) <= 1.5 ? hold + g.dt : 0; if (hold > .7) found(); }
      if (tank.on) {
        const d = Math.min(g.dt * (tank.srt === 6 ? 2.5 : clamp(1 + tank.t / 2, 1, 6)), DAYS[tank.srt] - tank.t);   // SRT가 짧으면 처음 며칠을 천천히 본다
        chemoStep(tank, TWO, { ...FEED, srt: tank.srt }, d); tank.t += d;
        if (DAYS[tank.srt] - tank.t < 1e-6) { tank.t = DAYS[tank.srt]; settle4(); } else sync();
      }
      P.draw(g); who.forEach((o, i) => { const n = String(P.count(i)); if (o.num.textContent === n) return; o.num.textContent = n; if (!g.calm) o.num.animate([{ transform: 'scale(1.2)' }, { transform: 'none' }], 220); });
    }, { label: '두 칸의 물속에서 산호색 모노와 실처럼 이어진 보라색 사상이가 먹이를 먹고 갈라져 늘어나는 모습' });
    go(0);
  };

  Course.add({
    id: 'monod', nav: 'Monod', title: '모노의 식사', topic: 'Monod 식', q: '먹이를 두 배 주면 두 배로 빨리 클까요?', lec: '강의 6강, Monod 과제',
    scenes: [{ t: '누가 빨리 자랄까', d: 'μmax와 Ks가 다른 두 균', mount: race }],
  });
}
