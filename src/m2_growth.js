/* ============================================================
   m2_growth.js  단원 2. 모노네 일생 (성장곡선): 2-1 한 통의 일생, 2-2 조건을 바꾸면
   곡선과 단계 경계는 모두 model.js 의 Batch() 에서 뽑는다. 시간은 h, 농도는 mg/L
   ============================================================ */
{
  const r1 = v => Math.round(v * 10) / 10;
  const sf = (v, d = 0) => nf(v, d).replace('-', '−');                         // 음수에는 진짜 빼기 부호를 쓴다
  const upto = (line, t, y) => [...line.filter(d => d[0] < t), [t, y]];       // 처음부터 t 까지 그려진 곡선
  const svg = d => `<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ICON = {
    play: svg('<path fill="currentColor" d="M4.500 2.800v10.400l8-5.200z"/>'), pause: svg('<path d="M5 3v10M11 3v10"/>'),
    left: svg('<path d="M10 3L5 8l5 5"/>'), right: svg('<path d="M6 3l5 5-5 5"/>'), down: svg('<path d="M3 6l5 5 5-5"/>'), up: svg('<path d="M3 10l5-5 5 5"/>'), check: svg('<path d="M3 8.500l3.300 3.300L13 5"/>'), flag: svg('<path fill="currentColor" d="M4.500 2.500h8l-2.500 3 2.500 3h-8z"/><path d="M4.500 2v12"/>'),
  };

  /* ----------------------------------------------------------
     조작 부품: [−] 이름 값 [+]. 누르고 있으면 이어서 바뀐다(시간은 무대의 dt 로 센다)
     ---------------------------------------------------------- */
  const Hold = { go: null, t: 0, tick(dt) { if (!this.go) return; this.t += dt; while (this.go && this.t > 0) { this.t -= .07; this.go(); } } };
  const Stepper = (name, icons, labels, step) => {
    const val = el('b'), off = Bin.add(() => { Hold.go = null; });
    const key = (dir, i) => {
      let ran = false;
      return el('button', {
        type: 'button', 'aria-label': labels[i], html: ICON[icons[i]],
        onpointerdown() { ran = false; Hold.t = -.4; Hold.go = () => { ran = true; step(dir); }; },
        onpointerup: off, onpointerleave: off, onpointercancel: off,
        onclick() { if (!ran) step(dir); ran = false; },
      });
    };
    return { root: el('div', { class: 'g2-step', role: 'group', 'aria-label': name }, key(-1, 0), el('output', {}, el('small', { text: name }), val), key(1, 1)), set(s) { val.textContent = s; } };
  };

  /* 화면 좌표(px)를 그래프의 값으로. axis 는 'x' 또는 'y' */
  const valueAt = (ch, axis, px) => {
    const r = ch.root.getBoundingClientRect(), { min, max } = ch.cfg[axis], [f, o] = axis === 'x' ? [ch.X, r.left] : [ch.Y, r.top];
    return clamp(min + (max - min) * (px - o - f(min)) / (f(max) - f(min)), min, max);
  };
  /* 그래프를 좌우로 끌기. 화면을 넘기려고 세로로 미는 손길에는 반응하지 않는다 */
  const dragX = (ch, seek) => {
    const n = ch.root, at = e => valueAt(ch, 'x', e.clientX); let from = null, on = false;
    n.style.touchAction = 'pan-y'; n.style.cursor = 'ew-resize';
    n.addEventListener('pointerdown', e => { from = e.clientX; on = e.pointerType !== 'touch'; n.setPointerCapture(e.pointerId); if (on) seek(at(e)); });
    n.addEventListener('pointermove', e => { if (from == null) return; if (Math.abs(e.clientX - from) > 5) on = true; if (on) seek(at(e)); });
    n.addEventListener('pointerup', e => { if (from != null && !on) seek(at(e)); from = null; });
    n.addEventListener('pointercancel', () => { from = null; });
  };

  /* 봐야 할 to 가 화면 아래로 밀려나 있으면 그만큼만 올린다.
     휴대폰에서는 무대가 위에 붙박여 있어서 from 이 그 뒤로 숨지 않는 데까지, 넓은 화면에서는 무대의 윗변이 남는 데까지 올린다 */
  const frame = (sc, from, to) => {
    if (Opening) return;
    const wide = Wide(), over = Math.max(0, to.getBoundingClientRect().bottom + 14 - innerHeight);
    const top = wide ? Math.max(0, sc.stagebox.getBoundingClientRect().top) : from.getBoundingClientRect().top - Cover(from) - 10, by = Math.min(top, over);
    if (by) scrollBy({ top: by, behavior: Calm() ? 'instant' : 'smooth' });
  };
  /* 넓은 화면의 조작부는 무대(style.css: 최소 560 px)보다 길어질 수 없어서 그래프가 남는 높이를 쓴다.
     tall 과 low 는 보통 화면과 낮은 화면(780 px 이하, 제목을 접는다)에서 그래프를 뺀 나머지의 높이 */
  const spare = (tall, low) => Math.max(560, innerHeight - 118) - 36 - (innerHeight > 780 ? tall : low) - (innerWidth < 1200 ? 56 : 0);

  /* ----------------------------------------------------------
     실험실 소품. hour 는 시작(오전 9시)부터 흐른 시간이라 창밖의 낮과 밤으로 며칠이 지났는지 보인다
     ---------------------------------------------------------- */
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, k) => { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(lerp(v, B[i], clamp(k, 0, 1))).toString(16).padStart(2, '0')).join(''); };
  const sunAt = hour => Math.sin((hour + 3) / 12 * Math.PI);                  // 해의 높이 -1~1
  const dayAt = hour => clamp(.5 + 2.4 * sunAt(hour), 0, 1);                  // 밝기 0 밤 ~ 1 낮
  const Lab = {
    room({ c, w, h }, bench, hour = 3) {
      const d = dayAt(hour);
      c.fillStyle = mix('#A6CFD0', '#CDEDEA', d); c.fillRect(0, 0, w, h);
      c.fillStyle = mix('#8DBDBB', '#B4DDD8', d); c.fillRect(0, h - bench, w, bench);
      c.fillStyle = mix('#78A9A8', '#96C9C3', d); c.fillRect(0, h - bench, w, 3);
    },
    /* 창밖으로 처리장이 보인다 */
    window(c, x, y, w, h, hour) {
      const d = dayAt(hour), low = clamp(1 - Math.abs(sunAt(hour)) * 2.6, 0, 1), arc = k => [x + w * lerp(.06, .94, k), y + h * (.8 - .62 * Math.sin(k * Math.PI))], u = h / 110;
      Props.rect(c, x - 8 * u, y - 8 * u, w + 16 * u, h + 16 * u, 3 * u, '#F7FCFB');
      c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
      let g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, mix('#123A52', '#86D3E4', d)); g.addColorStop(1, mix('#2F6877', '#E4F7F1', d)); c.fillStyle = g; c.fillRect(x, y, w, h);
      if (low > 0) { g = c.createLinearGradient(0, y + h * .2, 0, y + h * .8); g.addColorStop(0, '#FFB27A00'); g.addColorStop(1, '#FFB27A'); c.globalAlpha = low * .75; c.fillStyle = g; c.fillRect(x, y, w, h); c.globalAlpha = 1; }
      if (d < 1) { c.fillStyle = '#fff'; for (let i = 0; i < 16; i++) { c.globalAlpha = (1 - d) * (.4 + i % 3 * .25); c.beginPath(); c.arc(x + w * ((i * .618 + .1) % 1), y + h * ((i * .377 + .05) % .62), (.8 + i % 2 * .5) * Math.max(.8, u), 0, TAU); c.fill(); } c.globalAlpha = 1; }
      const clock = (hour + 9) % 24, sky = mix('#1B4A60', '#9ADBE6', d);
      if (clock > 5 && clock < 19) { const [sx, sy] = arc((clock - 6) / 12); c.fillStyle = '#FFF3C4'; c.beginPath(); c.arc(sx, sy, h * .13, 0, TAU); c.fill(); c.fillStyle = '#FFE08A'; c.beginPath(); c.arc(sx, sy, h * .1, 0, TAU); c.fill(); }
      else { const [mx, my] = arc(((clock + 6) % 24) / 12); c.fillStyle = '#FDF6DC'; c.beginPath(); c.arc(mx, my, h * .1, 0, TAU); c.fill(); c.fillStyle = sky; c.beginPath(); c.arc(mx + h * .05, my - h * .03, h * .085, 0, TAU); c.fill(); }
      const hill = (yy, a, f, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(x, y + h); for (let i = 0; i <= 24; i++) c.lineTo(x + w * i / 24, y + h * (yy - a * Math.sin(i / 24 * f + 1))); c.lineTo(x + w, y + h); c.fill(); };
      hill(.74, .08, 5, mix('#1F5660', '#A5DCC6', d)); hill(.86, .04, 8, mix('#174850', '#6DBE9F', d));
      const wall = mix('#4C7880', '#F1F7F4', d), ink = mix('#0B2F38', '#4F8087', d), base = y + h * .93;
      c.lineWidth = Math.max(1, 1.4 * u); c.strokeStyle = ink;
      for (const [k, z] of [[.16, .17], [.37, .13]]) { c.fillStyle = wall; c.beginPath(); c.roundRect(x + w * k, base - h * .13, w * z, h * .16, 2); c.fill(); c.stroke(); c.fillStyle = mix('#1C6F79', '#53B9BC', d); c.beginPath(); c.ellipse(x + w * (k + z / 2), base - h * .13, w * z / 2, h * .035, 0, 0, TAU); c.fill(); c.stroke(); }
      c.fillStyle = wall; c.fillRect(x + w * .62, base - h * .22, w * .2, h * .25); c.strokeRect(x + w * .62, base - h * .22, w * .2, h * .25);
      c.fillStyle = ink; c.beginPath(); c.moveTo(x + w * .6, base - h * .22); c.lineTo(x + w * .72, base - h * .34); c.lineTo(x + w * .84, base - h * .22); c.fill();
      c.fillStyle = mix('#FFD874', '#9BD0D4', d); for (const k of [.655, .735]) c.fillRect(x + w * k, base - h * .14, w * .045, h * .08);
      c.restore();
      c.strokeStyle = LINE; c.lineWidth = Math.max(1.5, 1.8 * u); c.strokeRect(x, y, w, h);
      for (const [bx, by, bw, bh] of [[x, y + h * .4 - 2.5 * u, w, 5 * u], [x + w / 2 - 2.5 * u, y, 5 * u, h]]) { c.strokeRect(bx, by, bw, bh); }
      c.fillStyle = '#F7FCFB'; c.fillRect(x + 1, y + h * .4 - 2.5 * u, w - 2, 5 * u); c.fillRect(x + w / 2 - 2.5 * u, y + 1, 5 * u, h - 2);
      Props.rect(c, x - 13 * u, y + h + 7 * u, w + 26 * u, 7 * u, 2 * u, '#F7FCFB');
    },
    /* 선반: 빈 먹이 병, 시험관, 페트리 접시. x 왼쪽, y 선반 윗면 */
    shelf(c, x, y, w) {
      const u = w / 200, jar = (jx, jw, jh, fill, level) => {
        c.fillStyle = '#F2FBFA'; c.beginPath(); c.roundRect(jx, y - jh, jw, jh, [9 * u, 9 * u, 5 * u, 5 * u]); c.fill();
        c.fillStyle = fill; c.beginPath(); c.roundRect(jx + 2, y - jh * level, jw - 4, jh * level - 2, 4 * u); c.fill();
        c.strokeStyle = LINE; c.lineWidth = 2.2; c.beginPath(); c.roundRect(jx, y - jh, jw, jh, [9 * u, 9 * u, 5 * u, 5 * u]); c.stroke();
        Props.rect(c, jx + jw * .2, y - jh - 13 * u, jw * .6, 14 * u, 3 * u, '#5B767C', LINE, 2.2);
      };
      jar(x + 12 * u, 50 * u, 68 * u, '#FFC233', .1); Props.rect(c, x + 18 * u, y - 48 * u, 38 * u, 28 * u, 3 * u, '#fff', LINE, 1.6);
      for (const k of [-1, 0, 1]) Art.food(c, x + (37 + k * 11) * u, y - 34 * u, 5 * u, .3);
      const tubes = ['#5CC3C2', '#2B9299', '#A6DCD2']; tubes.forEach((f, i) => { const tx = x + (88 + i * 19) * u; c.beginPath(); c.roundRect(tx, y - 62 * u, 13 * u, 56 * u, [2, 2, 7 * u, 7 * u]); c.fillStyle = '#F2FBFA'; c.fill(); c.save(); c.clip(); c.fillStyle = f; c.fillRect(tx, y - (38 - i * 7) * u, 13 * u, 40 * u); c.restore(); c.strokeStyle = LINE; c.lineWidth = 2; c.stroke(); });
      Props.rect(c, x + 80 * u, y - 46 * u, 66 * u, 7 * u, 2, '#DCE9E8', LINE, 2); Props.rect(c, x + 80 * u, y - 9 * u, 66 * u, 9 * u, 2, '#DCE9E8', LINE, 2);
      for (let i = 0; i < 3; i++) Props.rect(c, x + 158 * u, y - (10 + i * 11) * u, 36 * u, 9 * u, 3, i % 2 ? '#FFF1CF' : '#E6F6F3', LINE, 2);
      Props.rect(c, x, y, w, 9 * u, 3, '#F7FCFB'); c.fillStyle = '#0b2f351f'; c.fillRect(x + 5, y + 9 * u + 2, w - 10, 4);
    },
    /* 벽에 걸린 숫자 시계 */
    clock(c, x, y, w, h, t) {
      Props.rect(c, x - w / 2, y - h / 2, w, h, h * .3, LINE, null);
      Props.rect(c, x - w / 2 + h * .12, y - h * .38, w - h * .24, h * .76, h * .2, '#D8F3EA', null);
      Art.text(c, nf(t, 1) + ' h', x, y, { size: h * .5, w: 700, col: PAL.ink });
    },
    /* 플라스크를 올려놓는 교반기. T 는 물의 온도 ℃ */
    stirrer(c, x, y, w, h, T, left, right) {
      Props.rect(c, x - w / 2, y + h * .14, w, h * .86, h * .22, '#DCE9E8');
      Props.rect(c, x - w * .48, y, w * .96, h * .28, h * .12, T > 20 ? mix('#F7FCFB', '#FF9A78', (T - 20) / 10) : mix('#F7FCFB', '#A9D3D8', (20 - T) / 10));
      const lcd = Math.max(17, h * .47), o = { size: Math.max(13, h * .34), w: 600, col: '#D8F3EA' }; Props.rect(c, x - w * .33, y + h * .635 - lcd / 2, w * .66, lcd, h * .12, PAL.ink, null);
      if (right) { Art.text(c, left, x - w * .29, y + h * .64, { ...o, align: 'left' }); Art.text(c, right, x + w * .29, y + h * .64, { ...o, align: 'right' }); } else Art.text(c, left, x, y + h * .64, o);
      for (const s of [-1, 1]) { c.fillStyle = '#F7FCFB'; c.strokeStyle = LINE; c.lineWidth = 2; c.beginPath(); c.arc(x + s * w * .41, y + h * .63, h * .16, 0, TAU); c.fill(); c.stroke(); }
    },
    /* 데운 플라스크 둘레의 아지랑이 */
    heat(g, F) {
      const c = g.c; c.strokeStyle = '#F0683F'; c.lineWidth = Math.max(2, F.h * .008); c.lineCap = 'round';
      for (const s of [-1, 1]) for (const i of [0, 1]) {
        const x = F.x + s * F.h * (.36 + i * .07), up = g.calm ? .5 : (g.t * .4 + i * .5) % 1, y = F.y - F.h * (.3 + i * .05 + up * .1);
        c.globalAlpha = Math.sin(up * Math.PI) * .8; c.beginPath(); for (let k = 0; k <= 12; k++) c.lineTo(x + Math.sin(k / 12 * TAU) * F.h * .012, y - k / 12 * F.h * .17); c.stroke();
      }
      c.globalAlpha = 1;
    },
    /* 바닥에서 도는 자석 막대 */
    bar(g, F) { const c = g.c, z = F.h * .05, k = g.calm ? 1 : Math.abs(Math.cos(g.t * 5)); c.fillStyle = '#fff'; c.strokeStyle = LINE; c.lineWidth = 1.5; c.beginPath(); c.ellipse(F.x, F.y - F.h * .028, z * (.25 + .75 * k), z * .2, 0, 0, TAU); c.fill(); c.stroke(); },
  };
  /* 다 먹은 물에는 부스러기도 그리지 않는다 */
  const eaten = B => ({ ...B, at: (k, t) => { const v = B.at(k, t); return k === 'S' && v < .05 ? 0 : v; } });
  /* 플라스크 하나를 통째로 그린다 */
  const drawFlask = (g, F, K, t) => { F.glass(g.c, g.calm ? 0 : g.t); F.clip(g.c, () => { Lab.bar(g, F); K.draw(g, F, t); }); F.shine(g.c); };

  const BASE = Batch();                                                       // 기준 조건: X₀ 2, S₀ 100 mg/L, 20 ℃

  /* ----------------------------------------------------------
     2-1 한 통의 일생
     ---------------------------------------------------------- */
  const life = (root, id) => {
    const B = BASE, M = B.m, END = 72, SLOW = [28, 38], { X0, S0 } = B.c;
    const when = v => B.t[B.S.findIndex(s => s <= v)], HALF = when(50), GONE = when(1);            // S 가 50, 1 mg/L 가 되는 때: 29.3 h, 37.0 h
    const muAt = B.t.map(x => B.state(x).mu * 24), WAKE = B.t[muAt.findIndex(v => v > .5)], TOP = B.t[muAt.indexOf(Math.max(...muAt))];   // μ 가 0.5를 넘는 때 7시간쯤, 가장 큰 때 26시간쯤
    const lineS = B.line('S').filter(d => d[0] <= END), lineX = B.line('X').filter(d => d[0] <= END);
    const trail = lineS.map(([x]) => { const s = B.state(x); return [s.S, s.mu * 24]; });          // Monod 그림 위를 지나온 자취
    let t = 0, seen = 0, shown = -1, low = -9, speed = 4, wait = 0, stay = 0, playing = false, told = false, found = false, stage = '';

    /* 단계마다 [끝나는 때, 부등호, 뜻, 표정, 말풍선] */
    const NOW = [
      [WAKE, 'μ ≈ 0', '효소 준비 중이에요', 'think', '새 물에 맞는 효소를 만드는 중이에요. 겉으로는 조용해도 놀고 있는 것은 아니에요.'],
      [M.lag, 'μ가 오르는 중', '준비된 모노부터 크기 시작해요', 'happy', '효소를 갖춘 모노부터 먹기 시작했어요. 그래서 μ가 조금씩 올라가요.'],
      [M.fast, 'μ ≫ b', 'μ가 b보다 훨씬 커요', 'chew', '먹이가 넉넉해요. 가장 빠를 때는 5시간마다 식구가 두 배가 돼요.'],
      [M.peak - .5, 'μ > b', '먹이가 줄어 μ가 떨어져요', 'hungry', '식구는 아직 늘지만 먹이가 모자라요. 배고픈 모노끼리 엉겨 <b>플록</b>이 되면 잘 가라앉아요.'],
      [M.peak + .5, 'μ = b', '태어나는 수와 사라지는 수가 같아요', 'starve', '남은 먹이가 0.4 mg/L예요. 이 농도에서는 버는 만큼 태워요.'],
      [M.stat, 'μ < b', '사라지는 수가 더 많아요', 'starve', '제 몸을 조금씩 태우는 <b>내생호흡</b>은 늘 하고 있었어요. 먹이가 떨어지니 이것만 남아서 식구가 줄어요.'],
      [Infinity, 'μ < b', '식구가 서서히 줄어요', 'starve', '하루에 10%쯤씩 식구가 줄어요. 너무 오래 굶으면 엉겼던 플록도 풀려요.'],
    ];
    const cS = Chip('S', 'S', 'mg/L'), cX = Chip('X', 'X', 'mg/L');
    const name = el('b'), alias = el('small'), rel = Eqn(''), mean = el('p'), now = el('div', { class: 'g2-now' }, name, alias, rel, mean);
    const slow = el('div', { class: 'g2-slow', text: '느리게 보는 중' });

    const play = Btn('', () => { if (playing) return pause(); if (t >= END) t = 0; playing = true; speed = 4; label(); }, 'go'); play.classList.add('play');
    const pause = () => { playing = false; wait = 0; label(); };
    const label = () => { play.innerHTML = playing ? ICON.pause + '멈춤' : ICON.play + '재생'; mission(); };
    const seek = v => { t = clamp(v, 0, END); pause(); };
    const hop = Stepper('시각', ['left', 'right'], ['한 시간 전', '한 시간 뒤'], d => seek(d > 0 ? Math.floor(t + 1e-6) + 1 : Math.ceil(t - 1e-6) - 1));
    const chart = Chart({ title: '시간에 따른 기질 S와 미생물 X', h: !Wide() ? 256 : clamp(spare(343, 300), 190, 304), x: { min: 0, max: END, ticks: [0, 12, 24, 36, 48, 60, 72], fmt: v => (v === END ? '72 h' : v) }, y: { min: 0, max: 100, label: '농도 (mg/L)' }, tip: false, strips: phaseStrips(M, END, 0) });
    dragX(chart, v => seek(Math.abs(v - M.peak) < .8 ? M.peak : v));                              // 꼭대기 언저리에서는 꼭대기에 붙는다
    add(chart, el('span', { class: 'g2-hint', text: '그래프를 좌우로 끌어도 돼요' }));
    const tip = Fb(), bar = el('div', { class: 'g2-ctl' }, play, Btn('처음으로', () => seek(0)), hop);

    /* 가계부: 먹은 S × 0.40 − 태운 몸 = 늘어난 X. 세 막대의 눈금이 같다 */
    const entry = (sign, text, kind) => { const bar = el('i', { class: kind }), lab = el('span', { text }), val = el('b'); return { root: el('div', { class: 'g2-entry' }, el('em', { text: sign }), lab, val, el('div', { class: 'tr' }, bar)), lab, set(from, to, v) { const full = KIN.Y * S0; bar.style.left = 100 * from / full + '%'; bar.style.width = 100 * (to - from) / full + '%'; val.textContent = nf(v, 1); } }; };
    const eat = entry('', '', 'S'), burn = entry('−', '스스로 태운 몸', 'N'), grow = entry('=', '늘어난 X', 'X');
    const book = el('section', { class: 'g2-book' }, el('h3', { text: '모노네 가계부 (mg/L)' }), eat, burn, grow);

    const pr = Predict(id, {
      q: '먹이 100 mg/L가 절반으로 줄기까지 29시간이 걸렸어요. 남은 절반이 거의 다 없어지는 데는 얼마나 걸릴까요?',
      opts: [
        { t: '29시간쯤', why: '8시간이면 충분했어요. 앞의 29시간 가운데 절반은 거의 먹지 못한 지체기였고, 그 뒤로 식구가 열 배로 늘었거든요.' },
        { t: '15시간쯤', why: '그보다도 빨랐어요. 앞의 29시간 가운데 절반은 거의 먹지 못한 지체기였어요. 그 뒤로 식구가 열 배로 늘어서 8시간 만에 1 mg/L만 남았어요.' },
        { t: '8시간쯤', ok: true, why: '적응은 이미 끝났고 식구는 열 배로 늘었어요. 그래서 37시간째에는 1 mg/L만 남았어요.' },
      ],
      start() { sc.wrap.classList.add('g2-on'); book.hidden = false; t = seen = 0; stage = ''; pause(); redraw(); frame(sc, bar, chart.root); },   // 아래의 시각 슬라이더를 먼저 만졌어도 처음부터 본다
    }, [bar, chart, tip]);

    const eq = EqCard('가계부를 식으로 쓰면', ['늘어난 X = 먹은 S × 수율 − 태운 몸', '', '느는 속도 = (μ − b) × X', '']);
    const clock = Slider({ label: '시각', unit: 'h', min: 0, max: END, step: .1, d: 1, value: 0 }, v => seek(v));
    const monodNote = el('p', { class: 'note' });
    const small = Chart({ title: 'Monod 곡선 위의 모노', h: 230, x: { min: 0, max: 100, label: '기질 농도 S (mg/L)', short: 'S' }, y: { min: 0, max: 5, label: '비성장률 μ (d⁻¹)' }, tip: false, series: [{ name: 'Monod 곡선', kind: 'N', data: Array.from({ length: 101 }, (_, i) => [i, monod(i)]), at: 80 }] });
    const say = Say('think', '');
    const fix = Fix(id, {
      say: '먹이가 절반 남았으니 시간도 절반 남았겠네.',
      opts: [
        { t: '맞는 말이에요. 먹이는 늘 같은 빠르기로 줄어요.', why: '처음 10시간에는 1 mg/L쯤만 줄지만, 30시간 무렵에는 한 시간에 8 mg/L씩 줄어요.' },
        { t: '그사이 식구가 열 배로 늘어서 남은 먹이는 훨씬 빨리 없어져요.', ok: true, why: '앞의 29시간에는 적응하는 시간도 들어 있었어요. 이제는 모두 먹을 준비가 됐고, 먹는 입도 열 배예요.' },
        { t: '먹이가 줄면 느리게 먹으니까 시간이 더 걸려요.', why: '한 마리는 느려져요. 하지만 식구가 열 배라서 통 전체로는 훨씬 빨리 먹어요.' },
      ],
      key: '모노는 먹은 먹이의 0.4배만큼 늘고, 먹이가 떨어지면 서서히 줄어요.',
    });
    const next = el('div', { class: 'card' }, el('p', { text: '처리장은 지수성장기가 끝나고 정체기로 넘어가는 때(감쇠증식기)를 골라 운전해요. 플라스크에서는 여섯 시간이면 지나가는 이 순간을 어떻게 붙잡아 둘까요?' }), el('div', {}, el('a', { class: 'btn', href: '#plant-2', text: '붙잡아 두는 장치 보러 가기' })));
    const sc = Scene(root, {
      h: innerWidth < 600 ? 372 : 414, chips: [cS, cX, now, slow], panel: [el('h2', { text: '사흘을 빨리 감아 보세요' }), pr],
      below: [el('div', { class: 'cols' }, el('div', { class: 'stack' }, say, el('div', { class: 'card' }, clock, small, monodNote), eq,
        More('X와 S가 만나는 점', '<p>두 곡선이 엇갈리는 곳에 특별한 뜻은 없어요. 같은 mg/L 눈금에 함께 그려서 겹쳤을 뿐이에요. S는 COD로, X는 VSS로 잰 값이에요.</p>')), el('div', { class: 'stack' }, fix,
        More('이름이 두 줄인 까닭', '<p>윗줄은 강의에서 쓰는 이름이고, 아랫줄은 국내 교재의 그림에 나오는 이름이에요. 경계를 긋는 곳이 달라서 이름도 달라요.</p><p>감쇠증식기는 식구가 아직 늘지만 속도가 꺾인 때예요. 강의에서 “지수성장기의 끝자락”이라고 부르는 때로, 그래프 윗줄에서는 지수성장기의 끝과 정체기의 첫머리에 걸쳐 있어요. 내생호흡기는 꼭대기를 지난 정체기의 뒷부분과 사멸기를 함께 부르는 이름이에요.</p>'),
        More('비유는 여기까지', '<p>세균은 뚱뚱해지지 않고 둘로 갈라져서 늘어요. X가 커진다는 것은 식구가 는다는 뜻이에요.</p><p>그림의 모노 한 마리는 실제로는 셀 수 없이 많은 세균을 대신해요.</p>'), next)), Drill('phase', 'xmax', 'phase-as')],
    });
    sc.wrap.classList.add('g2-life'); sc.wrap.classList.toggle('g2-on', pr.open); add(sc.wrap, book); book.hidden = !pr.open;

    /* 다 본 다음의 할 일: 꼭대기를 찾아 "쉬는 때"가 아님을 본다. 지나치지 않고 잠깐 머물러야 찾은 것이다 */
    const mission = () => {
      if (playing || !told) return tip.off();
      if (found) tip.ok('꼭대기에서도 쉬는 모노는 없어요. 1,000마리에서 하루에 <b>100마리가 태어나고 100마리가 사라져서</b> 수가 그대로예요.');
      else tip.tip('이제 <b>모노가 가장 많은 때</b>로 끌어 보세요. 그때 모노는 쉬고 있을까요?');
    };
    const aloud = () => (Wide() ? frame(sc, bar, tip.root) : ShowTo(tip, bar));      // 휴대폰에서는 글이 단추 위에 놓인다(m2_growth.css)
    const look = dt => {
      stay = Math.abs(t - M.peak) <= .5 ? stay + dt : 0;
      if (stay > .3) { found = true; mission(); aloud(); }
    };
    const marks = () => (told ? [{ x: HALF, y: 50, kind: 'S', hollow: true, r: 4.5, label: '절반까지 29시간', pos: 'l' }, { x: GONE, y: 1, kind: 'S', hollow: true, r: 4.5 }, { x: GONE + 1, y: 1600 / (chart.cfg.h - 112), r: .1, label: '나머지는 8시간', pos: 'r' }] : []);
    const redraw = () => chart.set({ strips: phaseStrips(M, END, t), points: marks(), series: seen >= END ? [{ name: '기질 S', kind: 'S', data: lineS, at: 3, dy: 20 }, { name: '미생물 X', kind: 'X', data: lineX, at: 54 }] : [] });

    const sync = () => {
      shown = t; seen = Math.max(seen, t);
      const s = B.state(t), mu = s.mu * 24, i = NOW.findIndex(n => t < n[0]), key = i + phaseOf(t, M).join() + (seen >= END) + (seen >= SLOW[1]);
      if (key !== stage) {
        stage = key; const [a, b] = phaseOf(t, M); name.textContent = a; alias.textContent = a === b ? '' : b; rel.set(NOW[i][1]); mean.textContent = NOW[i][2];
        if (seen >= SLOW[1] && !told && pr.open) { told = true; pr.reveal(); }
        redraw();
      }
      const tipS = B.at('S', seen), tipX = B.at('X', seen);                                         // 이름표는 곡선 끝을 따라가고, 엇갈리면 위아래를 바꾼다
      chart.live({ refs: [{ x: t }], series: seen < END ? [{ name: '기질 S', kind: 'S', data: upto(lineS, seen, tipS), ...(told ? { at: 3, dy: 20 } : { dy: tipS > tipX ? -9 : 20 }) }, { name: '미생물 X', kind: 'X', data: upto(lineX, seen, tipX), dy: tipX < tipS && tipS - tipX < 24 ? 20 : -9 }] : [], points: [{ x: t, y: 0, r: 8, kind: PAL.ink }, { x: t, y: s.S, kind: 'S' }, { x: t, y: s.X, kind: 'X' }] });
      cS.set(nf(s.S, 1)); cX.set(nf(s.X, 1)); hop.set(nf(t, 1) + ' h');
      const ate = r1(S0 - s.S), made = r1(KIN.Y * ate), gain = r1(s.X - X0), burnt = r1(made - gain), rate = (+nf(mu, 2) - KIN.b) * r1(s.X);   // 화면 숫자로 따라 셈해도 맞도록 반올림한 값으로 셈한다
      eat.lab.textContent = `먹은 S ${nf(ate, 1)} × 0.40`; eat.set(0, made, made); burn.set(gain, made, burnt); grow.set(0, gain, gain);
      if (playing && Math.abs(t - low) < .25) return;                                              // 아래쪽 글은 천천히 따라온다
      low = t; clock.set(t, true); say.set(NOW[i][3], NOW[i][4]);
      small.live({ series: [{ kind: 'X', data: trail.slice(0, Math.max(1, Math.round(t / .5) + 1)), at: false }], points: [{ x: s.S, y: mu, kind: 'X', label: 'μ ' + nf(mu, 2), pos: s.S < 25 ? 'r' : mu < .9 ? 't' : 'b' }] });
      monodNote.textContent = t < M.lag ? '지체기에는 효소가 모자라서 점이 곡선보다 아래에 있어요. 준비가 끝나 가면 곡선으로 올라와요.' : t < TOP ? '효소를 갖춘 모노가 늘면서 점이 곡선 가까이 올라와요. 먹은 만큼 왼쪽으로도 움직여요.' : '여기서는 아무도 먹이를 채워 주지 않아요. 먹은 만큼 점이 왼쪽으로 미끄러지고 μ도 함께 떨어져요.';
      eq.set(null, `X − X_0 = [S:${nf(ate, 1)}] × [N:0.40] − [N:${nf(burnt, 1)}] = [R:${nf(gain, 1)} mg/L]`, null, `r_X = ([N:${nf(mu, 2)}] − [N:0.10]) × [X:${nf(s.X, 1)}] = [R:${sf(rate, Math.abs(rate) < 10 ? 1 : 0)} mg/L·d]`);
    };

    /* 재생: 1초에 4시간. 먹이가 빠르게 없어지는 28~38시간은 1초에 0.8시간, 다 떨어지는 순간에는 2초 멈춘다 */
    const run = dt => {
      if (wait > 0) { wait -= dt; return; }
      speed = lerp(speed, t >= SLOW[0] && t < SLOW[1] ? .8 : 4, Math.min(1, dt * 7));
      const was = t; t = Math.min(END, t + speed * dt);
      if (was < GONE && t >= GONE) { t = GONE; wait = 2; }
      if (t >= END) { pause(); aloud(); }
    };

    /* 무대 */
    let F, K, at, size = '';
    const layout = g => {
      const W = sc.free(g), H = g.h, phone = W < 600, flat = H < 260, small = phone || flat, wide = Wide(), side = wide && innerWidth >= 1180 ? 236 : 0, bench = small ? 12 : 34, foot = small ? 30 : 42;   // flat 은 눕힌 휴대폰
      const y = H - bench - foot, edge = now.getBoundingClientRect().right - sc.stagebox.getBoundingClientRect().left;   // 넓은 화면에서는 유리가 단계 카드(오른쪽 끝 edge)와 가계부 사이에 들어간다
      const h = phone ? Math.min(y - 24, (W - 128) / .91) : Math.min(y - (flat ? 10 : 34), (W - side - 40) / .91, wide ? (W - side - edge - 30) / .655 : y);
      const x = phone ? W - 8 - h * .455 : flat ? W * .62 : wide ? Math.max((W - side) / 2 + 22, edge + h * .2 + 12) : W / 2;
      const ww = phone ? 72 : Math.min(280, W - x - h * .145 - 60, H * .8), wx = W - ww - (phone ? 16 : 34), wy = small ? 20 : 36, wh = ww * (phone ? .8 : .6), cy = wy + wh + (small ? 32 : 70), sy = H - 258;   // cy 벽시계의 가운데, sy 가계부 위에 놓이는 선반의 윗면
      F = Props.flask(x, y, h, .62); K = Props.culture(eaten(B), { per: phone ? 1 : 2 });
      at = { bench, foot, win: [wx, wy, ww, wh], clock: phone ? null : [wx + ww / 2, cy, small ? 78 : 132, small ? 30 : 46], shelf: side && sy - 84 > cy + 36 ? [W - 226, sy, 206] : null };
    };
    Stage(sc.stagebox, g => {
      const c = g.c, key = sc.free(g) + '×' + g.h; if (key !== size) { size = key; layout(g); }
      Hold.tick(g.dt); if (playing) run(g.dt); else if (told && !found) look(g.dt); if (t !== shown) sync();
      slow.hidden = !(playing && speed < 2);
      Lab.room(g, at.bench, t); Lab.window(c, ...at.win, t); if (at.clock) Lab.clock(c, ...at.clock, t); if (at.shelf) Lab.shelf(c, ...at.shelf);
      at.clock ? Lab.stirrer(c, F.x, F.y, F.h * .78, at.foot, 20, '20 ℃') : Lab.stirrer(c, F.x, F.y, F.h * .78, at.foot, 20, nf(t, 1) + ' h', '20 ℃');   // 휴대폰에서는 플라스크가 벽시계를 가려서 시각을 교반기에 적는다
      drawFlask(g, F, K, t);
      if (wait > 0) Art.text(c, '먹이가 거의 없어요', F.x, F.sf - F.h * .06, { size: F.h > 400 ? 20 : 15, bg: '#fff' });
    }, { label: '플라스크 속에서 모노가 분열해 불어나고 먹이가 줄어드는 모습' });
    label(); sync();
  };

  /* ----------------------------------------------------------
     2-2 조건을 바꾸면
     ---------------------------------------------------------- */
  /* 카드 그림(56×44). 카드, 무대의 팻말, 짝짓기 질문이 같은 그림을 쓴다. base 면 기준 통 쪽 그림(바뀐 것 하나만 다르다) */
  const thermo = (c, k, col) => {
    c.fillStyle = '#fff'; c.strokeStyle = LINE; c.lineWidth = 2.2; c.beginPath(); c.arc(28, 33, 7.5, -.95, Math.PI + .95); c.lineTo(23.6, 7); c.arc(28, 7, 4.4, Math.PI, 0); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = col; c.beginPath(); c.arc(28, 33, 4.6, 0, TAU); c.fill(); c.fillRect(26.2, lerp(28, 6, k), 3.6, lerp(4, 26, k));
    c.lineWidth = 1.6; for (const y of [10, 15, 20]) { c.beginPath(); c.moveTo(34.5, y); c.lineTo(38, y); c.stroke(); }
  };
  const PICS = {
    seed(c, base) { if (base) Art.mono(c, 30, 23, 27, { t: .4 }); else { Art.mono(c, 21, 15, 27, { a: -.2, t: .4 }); Art.mono(c, 37, 31, 27, { a: .15, t: .9 }); } },
    food(c, base) { for (const [x, y] of base ? [[21, 28], [35, 28], [28, 17]] : [[14, 30], [28, 33], [42, 30], [21, 19], [35, 19], [28, 8]]) Art.food(c, x, y, 6.6, x); },
    slud(c, base) { Art.mono(c, 30, 26, 38, { mood: base ? 'think' : 'chew', hat: !base, t: .4 }); },
    heat(c, base) { thermo(c, base ? .55 : .9, base ? '#5B767C' : '#E8502F'); },
    cold(c, base) { thermo(c, base ? .55 : .15, base ? '#5B767C' : '#2AA5A5'); },
  };
  const Pic = (k, base) => { const cv = el('canvas', { width: 168, height: 132, 'aria-hidden': 'true' }), c = cv.getContext('2d'); c.scale(3, 3); PICS[k](c, base); return cv; };

  /* 카드. o Batch 의 조건, ask 무엇을 바꿨나, why 왜 그렇게 됐나, plant 처리장에서는, nameAt 곡선 이름표를 둘 시각(깃발이 잘 오지 않는 낮은 곳), tagAt 기준 곡선 이름표의 자리
     spot 곡선에서 바뀌는 곳, look 그 차이가 잘 보이는 시각, hint 짝짓기가 틀렸을 때, yes 맞았을 때 */
  const h1 = v => nf(v, 1), M0 = BASE.m;
  const CARDS = [
    { tag: '씨앗 두 배', pic: 'seed', o: { X0: 4 }, nameAt: 21, who: '씨앗은', spot: 'start', look: () => 0,
      ask: '처음에 넣는 모노(씨앗)를 2에서 <b>4 mg/L</b>로 늘렸어요.',
      why: () => '씨앗 두 배는 분열 한 번을 미리 해 둔 셈이에요. 먹이가 같아서 높이는 거의 그대로예요.',
      plant: '새 처리장을 처음 돌릴 때는 옆 처리장의 슬러지를 얻어 와 넣어요. 이것을 식종(접종)이라고 해요. 씨앗이 많을수록 일찍 자리를 잡아요.',
      hint: m => `꼭대기 높이는 ${h1(M0.Xmax)}에서 ${h1(m.Xmax)} mg/L로 거의 같고, 지체기도 ${h1(M0.lag)}에서 ${h1(m.lag)}시간으로 조금 짧아졌을 뿐이에요. 두 통의 첫 모습을 견줘 보세요.`, yes: '시작이 높으니 꼭대기도 조금 일찍 와요.' },
    { tag: '먹이 두 배', pic: 'food', o: { S0: 200 }, nameAt: 26, who: '먹이는', spot: 'top', look: m => m.peak,
      ask: '먹이를 100에서 <b>200 mg/L</b>로 늘려 넣었어요.',
      why: () => '두 배 많은 먹이도 분열 한 번(약 5시간)이면 따라잡고, 먹이가 진해 그동안 조금 더 빨리 커요.',
      plant: '진한 하수가 들어오면 모노가 더 많이 늘어요. 그만큼 버려야 할 슬러지도 많아져요.',
      hint: m => `지체기도, 꼭대기에 오른 시각도 그대로였어요. ${h1(M0.Xmax)}에서 ${h1(m.Xmax)} mg/L로 바뀐 것은 무엇일까요?`, yes: '먹은 먹이의 0.4배만큼 늘어나니까요.' },
    { tag: '반송슬러지', pic: 'slud', o: { adapted: true }, nameAt: 15, nameNar: 22, who: '적응은', spot: 'lag', look: () => 10,
      ask: '반송슬러지에서 온 <b>이미 적응한 모노</b>로 시작해요.',
      why: m => `효소를 이미 갖춘 모노라서 바로 먹기 시작해요. 지체기가 ${h1(M0.lag)}시간에서 ${h1(m.lag)}시간으로 줄었어요.`,
      plant: '침전지에서 돌려보내는 반송슬러지가 바로 이런 모노예요. 돌아오자마자 일을 시작해요.',
      hint: m => `출발점은 2 mg/L로 같고 높이도 거의 같았어요. ${h1(M0.lag)}시간에서 ${h1(m.lag)}시간으로 줄어든 것은 무엇일까요?`, yes: '기다리는 시간만 사라지고 나머지는 그대로예요.' },
    { tag: '30 ℃', pic: 'heat', o: { T: 30 }, nameAt: 14, tagAt: { at: 84, anchor: 'end' }, who: '온도는', spot: 'rate', look: m => m.peak,
      ask: '물을 20에서 <b>30 ℃</b>로 데웠어요.',
      why: () => '10 ℃ 오르면 최고 속도가 두 배쯤 돼요. 지체기도 성장도 절반의 시간에 끝나요.',
      plant: '같은 처리장도 겨울이면 일이 더뎌요. 그래서 겨울에는 모노를 더 오래, 더 많이 붙잡아 둬요.',
      hint: m => `지체기는 ${h1(m.lag)}시간으로, 꼭대기는 ${h1(m.peak)}시간으로 모두 절반이 됐어요. 한 군데만 바뀐 것이 아니에요.`, yes: '준비도 식사도 분열도 다 같이 빨라져요.' },
    { tag: '10 ℃', pic: 'cold', o: { T: 10 }, nameAt: 58, tagAt: { at: 34, dy: -4, anchor: 'end' }, tagNar: { at: 37, dy: -13, anchor: 'end' },
      ask: '이번에는 물을 <b>10 ℃</b>로 식혔어요.',
      why: () => '식으면 반대예요. 같은 식구가 되는 데 시간이 두 배쯤 걸려요.',
      plant: '같은 처리장도 겨울이면 일이 더뎌요. 그래서 겨울에는 모노를 더 오래, 더 많이 붙잡아 둬요.' },
  ];
  const SPOTS = { start: '출발점', rate: '전체 빠르기', top: '꼭대기 높이', lag: '지체기 길이' };
  const GRAY = '#8FA7AC', near = (f, m) => [Math.abs(f.t - m.peak) <= 3, Math.abs(f.x - m.Xmax) <= m.Xmax * .1];   // 시각은 3시간, 높이는 10 % 안이면 맞은 것으로 본다

  /* 깃발과 실제 꼭대기의 차이를 말로 */
  const verdict = (f, m) => {
    const dt = Math.round(f.t - m.peak), dx = Math.round(f.x - m.Xmax), [okT, okX] = near(f, m), T = `${Math.abs(dt)}시간 ${dt < 0 ? '빨랐' : '늦었'}`, H = `${Math.abs(dx)} mg/L ${dx < 0 ? '낮았' : '높았'}어요`;
    return okT && okX ? '깃발이 꼭대기에 꽂혔어요.' : okX ? `깃발의 높이는 맞았고 시각은 ${T}어요.` : okT ? `깃발의 시각은 맞았고 높이는 ${H}.` : `깃발의 시각은 ${T}고 높이는 ${H}.`;
  };
  /* 그래프에 꽂는 깃발. 깃대 밑의 점이 꽂은 자리다. left 면 천이 왼쪽으로 날린다 */
  const Flag = (tag, kind, text) => {
    const root = el(tag, { class: 'g2-flag ' + kind, type: tag === 'button' ? 'button' : null }, el('b', { text }));
    return { root, at(x, y, left) { root.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; root.classList.toggle('left', left); } };
  };

  const change = (root, id) => {
    const END = 84, RATE = 8, cut = B => B.line('X').filter(d => d[0] <= END);
    const cards = CARDS.map(c => { const B = Batch(c.o); return { ...c, B, m: B.m, line: cut(B), done: false, hit: false }; }), four = cards.slice(0, 4), [, FOOD, , HEAT, COLD] = cards;
    const flag = { t: 38, x: 40 };
    /* mode: aim 깃발 꽂기, grow 자라는 중, told 결과, match 짝짓기, end 다 맞힘 */
    let card = FOOD, mode = 'aim', t = 0, reach = 0, wait = 0, slide = 0, moved = false, asked = 0, past = false, drawn = '';

    const head = el('h2'), ask = el('p', { 'aria-live': 'polite' });
    const deck = el('div', { class: 'g2-deck', role: 'group', 'aria-label': '바꿔 볼 조건' }, four.map(c => (c.key = el('button', { type: 'button', onclick: () => choose(c) }, Pic(c.pic), el('span', { text: c.tag }), el('i')))));
    const chart = Chart({
      title: '시간에 따른 미생물 X. 회색 점선은 기준 곡선', h: !Wide() ? clamp(Math.round(innerHeight * .54) - 136, 172, 232) : clamp(spare(447, 340), 170, 214), tip: false, x: { min: 0, max: END, ticks: [0, 12, 24, 36, 48, 60, 72, 84], fmt: v => (v === END ? '84 h' : v) }, y: { min: 0, max: 100, label: '미생물 X (mg/L)', ticks: [0, 20, 40, 60, 80, 100] },
    });
    /* 회색 점선은 기준 곡선. 이름표는 깃대가 서지 않는 점선 아래에 둔다. 온도 카드는 산호색 곡선이 그 자리를 지나서 다른 빈자리(tagAt)에 둔다 */
    const guide = () => chart.set({ series: [{ name: `기준 ${nf(M0.peak)} h, ${nf(M0.Xmax)} mg/L`, kind: GRAY, data: cut(BASE), dash: '6 5', w: 2, ...((!Wide() && card.tagNar) || card.tagAt || { at: END, dy: 20, anchor: 'end' }) }] });
    const hint = el('span', { class: 'g2-hint', text: '깃발을 끌어 보세요' }), mine = Flag('button', 'mine', '예상'), real = Flag('div', 'real', '실제'); add(chart, hint, real, mine);
    const hopT = Stepper('시각', ['left', 'right'], ['깃발을 한 시간 앞으로', '깃발을 한 시간 뒤로'], d => plant(flag.t + d, flag.x));
    const hopX = Stepper('높이', ['down', 'up'], ['깃발을 1 mg/L 아래로', '깃발을 1 mg/L 위로'], d => plant(flag.t, flag.x + d));
    const hops = el('div', { class: 'g2-hops' }, hopT, hopX), fb = Fb();
    const main = Btn('', () => press(), 'go'), again = Btn('다시 보기', () => grow()), cold = Btn('10 ℃로 식혀 보기', () => choose(COLD)); main.classList.add('play');
    const lab = el('div', { class: 'g2-part' }, deck, ask, chart, hops, fb, el('div', { class: 'g2-ctl' }, main, again, cold));

    /* 짝짓기 판: 기준 곡선 위의 네 자리 */
    const bx = v => 20 + v * 5.9, by = v => 158 - v * 2.8, d = BASE.line('X').filter(p => p[0] <= 62).map(([a, b], i) => (i ? 'L' : 'M') + bx(a).toFixed(1) + ' ' + by(b).toFixed(1)).join('');
    const arrow = 'marker-end="url(#g2-tip)"';
    const board = el('div', { class: 'g2-board', html: `<svg viewBox="0 0 400 216" aria-hidden="true"><defs><marker id="g2-tip" viewBox="0 0 8 8" refX="5" refY="4" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L8 4L0 8z" fill="#3C5A62"/></marker></defs>
      <path d="M12 158H392" stroke="#A9BFC1"/><path d="${d}" fill="none" stroke="#E5486B" stroke-width="4" stroke-linejoin="round"/>
      <g fill="none" stroke="#3C5A62" stroke-width="2"><path d="M20 102V141"/><path d="M20 166v8H${bx(M0.lag).toFixed(0)}v-8M62 174v8"/><path d="M${bx(23)} ${by(17)}L${bx(29)} ${by(37)}" ${arrow}/><path d="M288 154V${by(41)}" ${arrow} marker-start="url(#g2-tip)"/></g>
      <circle cx="20" cy="${by(2)}" r="7" fill="#E5486B" stroke="#fff" stroke-width="2.5"/></svg>` });
    const spots = Object.fromEntries(Object.entries(SPOTS).map(([k, text]) => [k, el('button', { type: 'button', class: 'g2-spot at-' + k, onclick: () => answer(k) }, el('span', { text }), el('b'))])); add(board, Object.values(spots));
    const quest = el('div', { class: 'g2-quest' }), note = Fb(), fixIt = Btn('모노의 착각 고치러 가기', () => fix.root.scrollIntoView({ block: 'center', behavior: Calm() ? 'instant' : 'smooth' }), 'go'), back = Btn('', () => { if (mode === 'match') return choose(card); four.forEach(c => { c.done = c.hit = false; }); choose(four[0]); });
    const quiz = el('div', { class: 'g2-part' }, quest, board, note, el('div', { class: 'g2-ctl' }, fixIt, back));

    const pr = Predict(id, {
      q: '먹이를 100에서 200 mg/L로 두 배 주면 곡선의 꼭대기는 어디로 갈까요?',
      opts: [
        { t: '두 배 높고, 두 배 늦게 온다', why: `높이는 ${nf(FOOD.m.Xmax)} mg/L로 두 배였지만 시각은 그대로였어요.` },
        { t: '두 배 높고, 시각은 거의 그대로다', ok: true, why: `높이만 ${nf(M0.Xmax)}에서 ${nf(FOOD.m.Xmax)} mg/L로 올라갔어요.` },
        { t: '높이는 그대로고, 두 배 늦게 온다', why: `높이가 ${nf(FOOD.m.Xmax)} mg/L로 두 배가 되고 시각은 그대로였어요.` },
      ],
      start(i) { choose(i == null ? four[0] : FOOD); }, see: () => [ask, main],          // 먹이를 예측했으면 먹이부터 키워 바로 견준다
    }, [lab, quiz]);

    /* 아래쪽 */
    const say = Say('think', ''), eq = EqCard('꼭대기의 높이', ['꼭대기 X = 씨앗 + 수율 × 먹은 먹이', '', ''], ' ');
    const fix = Fix(id, {
      say: '모노를 두 배로 넣으면 마지막 식구도 두 배가 되겠지?',
      opts: [
        { t: '맞아요. 시작이 두 배면 끝도 두 배예요.', why: `씨앗을 두 배로 넣은 통의 꼭대기는 ${h1(cards[0].m.Xmax)} mg/L였어요. 두 배인 80 mg/L에는 한참 못 미쳐요.` },
        { t: '씨앗을 더 넣으면 먹이를 나눠 먹느라 식구가 오히려 줄어요.', why: '한 마리 몫은 줄지만 다 합친 몫은 같아요. 꼭대기는 씨앗이 늘어난 만큼만 조금 높아져요.' },
        { t: '씨앗은 시작을 앞당길 뿐이에요. 마지막 높이는 먹이의 양과 수율이 정해요.', ok: true, why: '먹이 100 mg/L로 만들 수 있는 몸은 40 mg/L쯤이에요.' },
      ],
      key: '먹이는 높이를, 씨앗과 적응은 시작을, 온도는 빠르기를 바꿔요.',
    });
    const sc = Scene(root, {
      h: innerWidth < 600 ? 300 : 400, panel: [head, pr],
      below: [el('div', { class: 'cols' }, el('div', { class: 'stack' }, say, eq,
        More('왜 처리장은 몇 시간이면 될까', '<p>폭기조에는 이미 적응한 모노가 1,600 mg/L나 있어요. 2 mg/L에서 시작하는 플라스크보다 먹는 입이 800배 많아요. 그래서 몇 시간이면 먹이를 거의 다 먹어요.</p>'),
        More('적응에 대해', `<p>씨앗을 두 배로 넣으면 지체기도 ${h1(M0.lag)}시간에서 ${h1(cards[0].m.lag)}시간으로 조금 짧아져요. 씨앗이 많을수록 빨리 적응하는 경향만 넣은 값이라, 실제 폭은 물과 미생물에 따라 달라요.</p>`)), fix), Drill('xmax', 'phase')],
    });
    /* ---------- 진행 ---------- */
    const plant = (a, b) => { if (mode !== 'aim') return; moved = true; flag.t = clamp(Math.round(a), 1, END - 1); flag.x = clamp(Math.round(b), 2, 100); };
    const choose = c => { sc.wrap.classList.add('g2-on'); card = c; mode = 'aim'; t = reach = wait = 0; flag.t = 38; flag.x = 40; moved = false; slide = Calm() ? 0 : 1; guide(); show(); frame(sc, ask, main); };
    const grow = () => { mode = 'grow'; t = reach = wait = 0; show(); frame(sc, ask, main); };
    const last = () => Math.max(card.m.peak, M0.peak) + 1;
    const tell = () => { reach = t; t = last(); mode = 'told'; card.done = true; card.hit = near(flag, card.m).every(Boolean); if (card === FOOD) pr.reveal(); show(); frame(sc, card === FOOD ? pr.root : ask, main); };
    const press = () => { if (mode === 'aim') return grow(); if (mode === 'grow') return tell(); const n = four.find(c => !c.done); n ? choose(n) : match(); };
    const match = () => { asked = 0; for (const b of Object.values(spots)) { b.disabled = false; b.classList.remove('used'); b.lastChild.textContent = ''; } note.off(); turn(); frame(sc, quest, board); };
    const turn = () => { mode = 'match'; card = four[asked]; t = card.look(card.m); slide = Calm() ? 0 : 1; quest.replaceChildren(Pic(card.pic), el('p', { html: `<b>${card.who}</b> 곡선의 어디를 바꿨나요?` })); show(); };
    const answer = k => {
      if (card.spot !== k) return note.no(card.hint(card.m));
      spots[k].classList.add('used'); spots[k].lastChild.textContent = card.who.slice(0, 2); const yes = `<b>${card.who} ${SPOTS[k]}${k === 'start' ? '을' : '를'} 바꿔요.</b> ${card.yes}`;
      if (++asked < 4) { note.ok(yes); return turn(); }
      for (const b of Object.values(spots)) b.disabled = true;
      const n = four.filter(c => c.hit).length; mode = 'end'; note.ok(`${yes} 이제 조건 넷의 자리를 다 찾았어요. ${n ? `깃발은 넷 가운데 <b>${n}개</b>가 꼭대기에 꽂혔어요.` : '다시 깃발을 꽂으면 꼭대기 가까이 갈 거예요.'}`); show();
    };

    /* 글과 버튼. 상태가 바뀔 때만 */
    const show = () => {
      const told = mode === 'told', test = mode === 'match' || mode === 'end', next = four.find(c => !c.done), { B, m } = card, C = told ? B : BASE;
      head.textContent = test ? '조건마다 바꾼 곳이 달라요' : '한 가지만 바꿔 키워 보세요';
      past = past || (FOOD.done && !(told && card === FOOD)); pr.root.classList.toggle('g2-past', past);          // 예측 결과는 그 카드를 떠나면 접는다
      lab.hidden = test; lab.classList.toggle('g2-aim', !told); lab.classList.toggle('g2-tight', told && card === FOOD); quiz.hidden = !test; quest.hidden = mode === 'end'; fixIt.hidden = mode !== 'end'; back.textContent = mode === 'end' ? '처음부터 다시' : '실험으로 돌아가기';
      four.forEach(c => { c.key.setAttribute('aria-pressed', String(c === card)); c.key.lastChild.innerHTML = c.hit ? ICON.flag + '<span class="vh">깃발 적중</span>' : c.done ? ICON.check + '<span class="vh">해 봤어요</span>' : ''; c.key.className = c.hit ? 'hit' : c.done ? 'done' : ''; });
      ask.innerHTML = told ? `<b>${verdict(flag, m)}</b>` : wj(card.ask + ' 꼭대기가 올 자리에 깃발을 꽂아 보세요.'); ask.className = 'g2-ask' + (told && card.hit ? ' hit' : '');
      hops.hidden = told; hops.inert = mode === 'grow'; told ? fb.tip(card.why(m)) : fb.off();
      main.innerHTML = mode === 'aim' ? ICON.play + '키우기' : mode === 'grow' ? '결과 바로 보기' : next ? '다음: ' + next.tag : '조건 넷 정리하기';
      again.hidden = !told || card === HEAT; cold.hidden = !(told && card === HEAT);
      say.set(told ? 'happy' : 'think', told || test ? card.plant : '왼쪽은 앞에서 본 그 통이에요. 오른쪽은 한 가지만 바꾼 통이에요.');
      eq.set(null, `X = X_0 + Y(S_0 − S) = [X:${C.c.X0}] + [N:0.40] × ([S:${C.c.S0}] − [S:${h1(C.m.Speak)}]) = [R:${h1(C.c.X0 + KIN.Y * (C.c.S0 - C.m.Speak))} mg/L]`, told && B.c.T !== 20 ? `μ_{max} = [N:5.0] × 1.07^{${sf(B.c.T - 20)}} = [R:${h1(B.mu * 24)} d⁻¹]` : '');
      eq.note(`실제 꼭대기는 ${h1(C.m.Xmax)} mg/L예요. 자라는 동안 스스로 태운 몸만큼 낮아요.`);
      drawn = '';
    };
    /* 그래프의 움직이는 층과 깃발. 값이 바뀔 때만 */
    const sync = () => {
      const { B, m, line } = card, nameAt = (!Wide() && card.nameNar) || card.nameAt, told = mode === 'told', seen = told ? reach : t, up = (told || mode === 'grow') && seen >= m.peak, x0 = chart.X(0), key = [mode, card.tag, t, reach, flag.t, flag.x, moved, chart.X(END)].join();
      if (key === drawn || !x0) return; drawn = key;
      hopT.set(flag.t + ' h'); hopX.set(flag.x + ' mg/L'); mine.root.setAttribute('aria-label', `꼭대기 깃발, ${flag.t}시간 ${flag.x} mg/L. 화살표 키로 옮겨요`);
      hint.hidden = moved || mode !== 'aim'; mine.root.classList.toggle('new', !moved && mode === 'aim'); mine.root.disabled = mode !== 'aim'; real.root.hidden = !up;
      // 두 깃발의 천은 서로 반대쪽으로 날리되 그래프 밖으로는 나가지 않는다. 그래서 같은 쪽에 붙으면 하나를 한 칸 내려 단다
      const x1 = chart.X(END), px = chart.X(flag.t), qx = chart.X(m.peak), before = flag.t < m.peak, a = px > x1 - 44 || (up && before && px > x0 + 44), b = !before || qx > x1 - 44;
      mine.at(px, chart.Y(flag.x), a); real.at(qx, chart.Y(m.Xmax), b); real.root.classList.toggle('low', a === b && Math.abs(px - qx) < 48);
      chart.live(mode === 'aim' ? {} : {
        series: [told && { kind: PAL.ink, w: 1.6, dash: '3 4', at: false, data: [[flag.t, flag.x], [m.peak, flag.x], [m.peak, m.Xmax]] }, { name: card.tag, kind: 'X', w: 3, data: upto(line, seen, B.at('X', seen)), at: seen >= nameAt && nameAt, ...(nameAt > M0.peak ? { dy: 20 } : { dy: -4, anchor: 'end' }) }].filter(Boolean),
        points: told ? [] : [{ x: t, y: BASE.at('X', t), kind: GRAY }, { x: t, y: B.at('X', t), kind: 'X' }],
      });
    };

    /* 깃발 끌기: 깃발을 잡거나, 그래프의 빈 곳을 누른다 */
    let held = null, finger = false;
    const drag = e => plant(valueAt(chart, 'x', e.clientX - held[0]), valueAt(chart, 'y', e.clientY - held[1])), grab = (e, off) => { if (mode !== 'aim') return; held = off; mine.root.setPointerCapture(e.pointerId); mine.root.classList.add('by-hand'); mine.root.focus({ preventScroll: true }); };
    mine.root.addEventListener('pointerdown', e => { const r = chart.root.getBoundingClientRect(); e.stopPropagation(); e.preventDefault();   // 사파리는 막지 않으면 초점을 본문으로 옮겨 방향키가 듣지 않는다
      finger = false; grab(e, [e.clientX - r.left - chart.X(flag.t), e.clientY - r.top - chart.Y(flag.x)]); });
    mine.root.addEventListener('pointermove', e => { if (held) drag(e); });
    for (const k of ['pointerup', 'pointercancel']) mine.root.addEventListener(k, () => { held = null; });
    mine.root.addEventListener('blur', () => mine.root.classList.remove('by-hand'));
    mine.root.addEventListener('keydown', e => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (k) { e.preventDefault(); plant(flag.t + k[0], flag.x + k[1]); } });
    chart.root.addEventListener('pointerdown', e => { finger = e.pointerType === 'touch'; if (finger || mode !== 'aim') return; e.preventDefault(); grab(e, [0, 0]); drag(e); });
    chart.root.addEventListener('click', e => { if (finger && !e.target.closest('.g2-flag')) { held = [0, 0]; drag(e); held = null; } });

    /* 두 통이 같은 시계로 자란다. 바꾼 통이 꼭대기에 오르면 잠깐 멈춰 두 통을 견준다 */
    const run = dt => {
      if (wait > 0) { wait -= dt; return; }
      const was = t, top = card.m.peak; t = Math.min(last(), t + RATE * dt);
      if (was < top && t >= top) { t = top; wait = 1.2; } else if (t >= last()) tell();
    };

    /* ---------- 무대 ---------- */
    let F, K, at, size = '';
    const layout = g => {
      const W = sc.free(g), H = g.h, phone = W < 600 || H < 260, low = H < 520, bench = phone ? 10 : 34, foot = phone ? 30 : 44, y = H - bench - foot, h = Math.min(y - (phone ? 46 : low ? 56 : 176), W * (phone ? .53 : .49)), per = phone ? .5 : 1;
      const o = { per, food: per, L: clamp(.86 * Math.sqrt(.35 * h * h * 1.033 / (FOOD.m.Xmax * per)), 12, 32) }, tiny = phone && H < 290, ww = tiny ? (H < 240 ? 0 : 62) : phone ? 84 : low ? 154 : Math.min(236, W / 2 - 178), wy = tiny ? 6 : phone ? 12 : low ? 18 : 28;
      F = [.25, .75].map(k => Props.flask(W * k, y, h, .62)); K = [BASE, card.B].map(b => Props.culture(eaten(b), o));
      at = { W, phone, bench, foot, per, L: o.L, size: phone ? 13 : low ? 15 : 18, signs: phone || low ? null : [Pic(card.pic, true), Pic(card.pic)], win: [W / 2 - ww / 2, wy, ww, ww * .6], clock: [W / 2, wy + ww * .6 + (tiny ? 19 : phone ? 27 : low ? 42 : 58), phone ? 76 : 124, phone ? 28 : 44] };
    };
    /* 예상한 식구가 앉을 빈자리를 흰 테두리로 보여 준다 */
    const seats = (c, f, n) => {
      c.strokeStyle = '#ffffffd9'; c.fillStyle = '#ffffff2e'; c.lineWidth = Math.max(1.3, at.L * .07);
      for (let i = Math.ceil(card.B.c.X0 * at.per); i < n; i++) { const q = (i * .5698 + .3) % 1, [x, y] = f.at((((i * .7549 + .5) % 1) * 2 - 1) * .94, (q + Math.sqrt(q)) / 2); c.save(); c.translate(x, y); c.rotate(i * 2.4); Art.capsule(c, at.L * .9, at.L * .5); c.fill(); c.stroke(); c.restore(); }
    };
    /* 통 위의 팻말. 넓은 화면에서는 바뀐 것 하나를 그림으로 견준다 */
    const sign = (c, f, i, tag) => {
      const top = f.y - f.h * 1.022, bg = i ? PAL.ink : '#fff', col = i ? '#fff' : PAL.ink;
      if (!at.signs) return Art.text(c, tag, f.x, top - (at.phone ? 15 : 25), { size: at.size + 1, w: 700, col, bg });
      const w = 148, y = top - 122; Props.rect(c, f.x - w / 2, y, w, 108, 14, '#fff'); c.drawImage(at.signs[i], f.x - 45, y + 4, 90, 71);
      Props.rect(c, f.x - w / 2, y + 76, w, 32, [0, 0, 14, 14], bg); Art.text(c, tag, f.x, y + 92, { size: 18, w: 700, col });
    };
    Stage(sc.stagebox, g => {
      const c = g.c, key = [sc.free(g), g.h, card.tag].join(); if (key !== size) { size = key; layout(g); }
      Hold.tick(g.dt); if (mode === 'grow') run(g.dt); if (mode === 'told') reach = Math.min(END, reach + 120 * g.dt); slide = Math.max(0, slide - 2 * g.dt); sync();
      Lab.room(g, at.bench, t); if (at.win[2]) Lab.window(c, ...at.win, t); Lab.clock(c, ...at.clock, t);
      const growing = mode === 'grow' || mode === 'told', test = mode === 'match' || mode === 'end', aiming = mode === 'aim' && moved, T = card.B.c.T;
      [BASE, card.B].forEach((B, i) => {
        const f = F[i], pill = s => Art.text(c, s, f.x, f.sf - f.h * .055, { size: at.size, bg: '#fff' });
        c.save(); if (i) c.translate(ease(slide) * at.W * .5, 0);
        Lab.stirrer(c, f.x, f.y, f.h * .78, at.foot, i ? T : 20, (i ? T : 20) + ' ℃');
        f.glass(c, g.calm ? 0 : g.t); f.clip(c, () => { Lab.bar(g, f); if (i && aiming) seats(c, f, Math.round(flag.x * at.per)); K[i].draw(g, f, t); }); f.shine(c);
        if (i && T > 20) Lab.heat(g, f);
        sign(c, f, i, i ? card.tag : '기준');
        if (growing && t >= B.m.peak) pill(`꼭대기 ${h1(B.m.peak)} h, ${h1(B.m.Xmax)} mg/L`); else if (i && aiming) pill(`예상 ${flag.t} h, ${flag.x} mg/L`); else if (test) pill(`X ${h1(B.at('X', t))} mg/L`);
        c.restore();
      });
    }, { label: '기준 플라스크와 조건 하나를 바꾼 플라스크가 같은 시계로 나란히 자라는 모습' });
    guide(); pr.open ? choose(four[0]) : show();
  };

  Course.add({
    id: 'growth', nav: '성장곡선', title: '모노네 일생', topic: '미생물 성장곡선', q: '한 통의 먹이로 시작한 가족은 어떻게 될까요?', lec: '강의 4-2강',
    scenes: [
      { t: '한 통의 일생', d: '시간에 따른 X와 S', mount: life },
      { t: '조건을 바꾸면', d: '씨앗, 먹이, 적응, 온도', mount: change },
    ],
  });
}
