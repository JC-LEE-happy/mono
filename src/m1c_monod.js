/* ============================================================
   m1c_monod.js  단원 1의 뒤쪽 두 장면
   1-3 1 g의 몫, 탱크의 몫   저울 위의 1 g과 물 1 m³를 나란히 놓고 그 사이에 X를 곱한다
   1-4 속도 맞추기           바쁜 입 : 노는 입 = S : Ks. 두 막대의 갈라지는 점을 맞춘다
   ============================================================ */
{
  /* 미생물 1 g이 하루에 [먹는 COD, 새로 만드는 몸, 태우는 몸] */
  const perGram = S => { const eat = KIN.k * S / (KIN.Ks + S); return [eat, KIN.Y * eat, KIN.b]; };
  const EVEN = KIN.Ks * KIN.b / (KIN.mu - KIN.b);       // 본전 농도 0.41 mg/L. 여기서 μ = b
  /* 유효숫자 세 자리 */
  const sig3 = v => nf(v, clamp(2 - Math.floor(Math.log10(Math.max(1e-9, Math.abs(v)))), 0, 4));
  /* 값이 목표를 부드럽게 뒤따른다. 가까워지면 딱 붙는다 */
  const chase = (a, b, dt, k = 9) => (Math.abs(b - a) < 1e-3 * Math.max(1, Math.abs(b)) ? b : lerp(a, b, 1 - Math.exp(-k * dt)));
  /* 휴대폰에서 새로 나온 글이 위에 붙은 무대 뒤에 가려졌으면 보이는 데까지 내린다. 무대와 나란히 있을 때는 가릴 일이 없다 */
  const peek = (sc, part) => {
    const n = part.root || part, box = sc.stagebox.getBoundingClientRect(), at = n.getBoundingClientRect(), d = at.top - box.bottom - 14;
    if (!Wide() && n.offsetParent && at.left < box.right && d < 0) scrollBy({ top: d, behavior: Calm() ? 'instant' : 'smooth' });
  };

  /* 무대 글자에 기호를 섞는다. rich(c, '남는 몸 {r_X} +1,800 g', x, y, {size, w, col, align, bg}) */
  const MATH = '"STIX Two Text","Cambria Math","Times New Roman",serif';
  const runs = (c, s, o) => {
    const z = o.size || 15, out = [];
    s.split(/\{(.+?)\}/).forEach((p, i) => {
      if (!p) return;
      if (i % 2 === 0) return out.push([p, `${o.w || 600} ${z}px ${FONT}`, 0]);
      const [sym, sub] = p.split('_'); out.push([sym, `italic 600 ${z * 1.16}px ${MATH}`, 0]);
      if (sub) out.push([sub, `600 ${z * .8}px ${MATH}`, z * .3]);
    });
    c.save(); for (const r of out) { c.font = r[1]; r[3] = c.measureText(r[0]).width; } c.restore();
    return out;
  };
  const textW = (c, s, o = {}) => runs(c, s, o).reduce((a, r) => a + r[3], 0);
  const rich = (c, s, x, y, o = {}) => {
    const z = o.size || 15, run = runs(c, s, o), w = run.reduce((a, r) => a + r[3], 0);
    let px = o.align === 'left' ? x : o.align === 'right' ? x - w : x - w / 2;
    c.save(); c.textAlign = 'left'; c.textBaseline = 'middle';
    if (o.bg) { c.fillStyle = o.bg; c.beginPath(); c.roundRect(px - z * .75, y - z * .92, w + z * 1.5, z * 1.84, z * .92); c.fill(); }
    c.fillStyle = o.col || PAL.ink;
    for (const [t, f, dy, tw] of run) { c.font = f; c.fillText(t, px, y + dy + z * .04); px += tw; }
    c.restore();
  };

  /* ----------------------------------------------------------
     1-3 1 g의 몫, 탱크의 몫
     화살표 굵기는 저울 쪽이 √(1 g당 값), 상자 쪽이 그 굵기 × X 다.
     그래서 X를 두 배로 하면 상자 쪽만 정확히 두 배로 굵어지고, 본전에서는 두 화살표의 굵기가 같다.
     ---------------------------------------------------------- */
  const thick = v => Math.sqrt(v / KIN.k);                // 0~1
  const FLOW = {                                          // 색과, 띠 속을 흐르는 것(r 은 반지름)
    eat: { fill: '#FFDB80', edge: '#A96A00', r: .2, max: 9, bit: (c, x, y, r, a) => Art.food(c, x, y, r, a) },
    grow: { fill: '#FFC2CD', edge: '#A32447', r: .36, max: 13, bit: (c, x, y, r) => Art.crowd(c, x, y, r * 2, { a: -.3 }) },
    burn: { fill: '#A9B9BA', edge: '#3F565B', r: .2, max: 7, bit: (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = '#ffffffb0'; c.fill(); } },
  };
  /* 위아래로 흐르는 화살표. y0 꼬리, y1 촉, w 굵기 */
  const flow = (c, kind, x, y0, y1, w, t) => {
    const F = FLOW[kind], d = Math.sign(y1 - y0), h = w / 2, wing = h + clamp(w * .16 + 5, 5, 16), neck = y1 - d * clamp(w * .5 + 8, 11, 46), p = new Path2D();
    p.moveTo(x - h, y0); p.lineTo(x - h, neck); p.lineTo(x - wing, neck); p.lineTo(x, y1); p.lineTo(x + wing, neck); p.lineTo(x + h, neck); p.lineTo(x + h, y0); p.closePath();
    c.save(); c.lineJoin = 'round'; c.fillStyle = F.fill; c.fill(p);
    if (w > 7) {
      const r = clamp(w * F.r, 1.6, F.max), col = Math.max(1, Math.floor(w / (r * 2.7))), gap = r * 3.6, len = Math.abs(y1 - y0), n = Math.ceil(len / gap) + 1;
      c.save(); c.clip(p);
      for (let i = 0; i < col; i++) for (let j = 0; j < n; j++) {
        const s = (j * gap + (i % 2) * gap * .5 + t * 46) % (n * gap), wob = Math.sin(i * 7 + j * 3.3);
        F.bit(c, x + (i - (col - 1) / 2) * (w / col) + wob * r * .2, y0 + d * (s - gap * .5), r * (1 + wob * .1), j * 1.7 + t);
      }
      c.restore();
    }
    c.strokeStyle = F.edge; c.lineWidth = w < 7 ? 1.4 : 2.2; c.stroke(p); c.restore();
  };
  /* 세 화살표의 가운데 자리. 굵어지면 옆 화살표가 비켜 준다 */
  const lanes = (x, w, ws, need, most = 1e3) => {
    const slot = ws.map((t, i) => Math.max(t - 4, need[i])), sum = slot[0] + slot[1] + slot[2], gap = Math.min(most, (w - sum) / 2);
    let p = x + (w - sum - gap * 2) / 2; return slot.map(s => { const m = p + s / 2; p += s + gap; return m; });
  };

  /* 전자저울. x 가운데, yp 접시 높이, yb 바닥, w 너비 */
  const drawScale = (c, x, yp, yb, w, text) => {
    const h = yb - yp, T = yp + h * .3;
    c.fillStyle = '#0b2f3522'; c.beginPath(); c.ellipse(x, yb + 2, w * .56, h * .09, 0, 0, TAU); c.fill();
    for (const s of [-1, 1]) Props.rect(c, x + s * w * .36 - w * .06, yb - h * .08, w * .12, h * .1, 3, '#3C5A62', LINE, 1.5);
    Props.rect(c, x - w * .13, yp + h * .08, w * .26, h * .3, 3, '#B9CACC');
    c.beginPath(); c.moveTo(x - w * .4, T); c.lineTo(x + w * .4, T); c.quadraticCurveTo(x + w * .44, T, x + w * .455, T + h * .12); c.lineTo(x + w * .5, yb - h * .14); c.quadraticCurveTo(x + w * .5, yb - h * .04, x + w * .45, yb - h * .04); c.lineTo(x - w * .45, yb - h * .04); c.quadraticCurveTo(x - w * .5, yb - h * .04, x - w * .5, yb - h * .14); c.lineTo(x - w * .455, T + h * .12); c.quadraticCurveTo(x - w * .44, T, x - w * .4, T); c.closePath();
    const gr = c.createLinearGradient(0, T, 0, yb); gr.addColorStop(0, '#FFFFFF'); gr.addColorStop(.3, '#F1F7F6'); gr.addColorStop(1, '#CFDEDD');
    c.fillStyle = gr; c.fill(); c.strokeStyle = LINE; c.lineWidth = 2.5; c.lineJoin = 'round'; c.stroke();
    const lh = h * .4, ly = T + h * .13; Props.rect(c, x - w * .33, ly, w * .5, lh, lh * .2, '#0F3B43', LINE, 2);
    Art.text(c, text, x + w * .13, ly + lh * .52, { size: Math.min(lh * .66, w * .13), w: 700, col: '#BDF3DF', align: 'right' });
    for (const [i, col] of [[0, '#FFC233'], [1, '#8FA8AB']]) { c.beginPath(); c.arc(x + w * (.26 + i * .1), ly + lh * .5, h * .06, 0, TAU); c.fillStyle = col; c.fill(); c.lineWidth = 1.6; c.stroke(); }
    const pl = c.createLinearGradient(x - w / 2, 0, x + w / 2, 0); pl.addColorStop(0, '#9FB4B7'); pl.addColorStop(.3, '#F3F8F8'); pl.addColorStop(.7, '#D3E0E1'); pl.addColorStop(1, '#93A9AC');
    Props.rect(c, x - w * .5, yp, w, h * .13, h * .065, pl);
  };

  /* 물 1 m³ 상자. (x, y)는 앞면의 왼쪽 위. dx, dy 는 뒤로 물러난 깊이. inside 는 앞면 안쪽에 그릴 것 */
  const drawBox = (c, B, t, inside) => {
    const { x, y, w, h, dx, dy } = B;
    c.save(); c.lineJoin = 'round';
    c.fillStyle = '#0b2f3520'; c.beginPath(); c.moveTo(x - 4, y + h); c.lineTo(x + w, y + h + 5); c.lineTo(x + w + dx + 12, y + h - dy + 6); c.lineTo(x + w + dx, y + h - dy); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(x + w, y); c.lineTo(x + w + dx, y - dy); c.lineTo(x + w + dx, y + h - dy); c.lineTo(x + w, y + h); c.closePath(); c.fillStyle = '#0C5A66'; c.fill(); c.strokeStyle = LINE; c.lineWidth = 2.5; c.stroke();
    const lid = new Path2D(); lid.moveTo(x, y); lid.lineTo(x + dx, y - dy); lid.lineTo(x + w + dx, y - dy); lid.lineTo(x + w, y); lid.closePath(); c.fillStyle = '#7CCFCE'; c.fill(lid); c.save(); c.clip(lid);
    c.strokeStyle = '#ffffff90'; c.lineWidth = 1.6; for (let i = 0; i < 5; i++) { const yy = y - dy * (.16 + i * .18), x0 = x + dx * .5 + ((i * 97 + t * 9) % w) - 20; c.beginPath(); c.moveTo(x0, yy); c.quadraticCurveTo(x0 + 13, yy - 2.6, x0 + 26, yy); c.stroke(); }
    c.restore(); c.stroke(lid);
    const gr = c.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#2BA0A4'); gr.addColorStop(.5, '#127681'); gr.addColorStop(1, '#0A5360');
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = gr; c.fillRect(x, y, w, h);
    c.fillStyle = '#ffffff14'; c.beginPath(); c.moveTo(x + w * .1, y); c.lineTo(x + w * .22, y); c.lineTo(x + w * .06, y + h); c.lineTo(x - w * .06, y + h); c.fill();
    inside(); c.restore();
    c.strokeStyle = LINE; c.lineWidth = 2.5; c.strokeRect(x, y, w, h);
    c.strokeStyle = '#ffffff66'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 5, y + h * .3); c.lineTo(x + 5, y + 6); c.lineTo(x + w * .16, y + 6); c.stroke(); c.restore();
  };

  const shares = (root, id) => {
    const BUNDLE = 100, START = 2000, XMAX = 4000, OK = [.37, .45];   // 상자 속 모노 한 마리는 100 g을 대신한다
    let S = 5, X = START, step = Been(id) ? 2 : 0, hold = 0;
    let boom = null, flash = 0;                           // boom {t: 두 배가 된 뒤 흐른 시간, k: 그 전의 굵기 배율}

    /* ---- 조작부 ---- */
    const neat = v => +v.toFixed(v < 2 ? 2 : v < 10 ? 1 : 0), showS = v => nf(v, v < 2 ? 2 : v < 10 ? 1 : 0);
    const title = el('h2'), lead = el('p', { class: 'lead' }), say = Say('hungry', '');
    const eq = EqCard('1 g의 속도에서 탱크의 속도로', ['탱크 1 m³의 속도 = 1 g의 속도 × 모노의 양 X', '', '', ''], 'g COD/(g VSS·d)에 g VSS/m³를 곱하면 g VSS가 지워지고 g COD/(m³·d)가 남아요.');
    const sX = Slider({ label: '탱크 속 모노의 양', sym: 'X', kind: 'X', unit: 'g VSS/m³', min: 500, max: XMAX, step: 100, value: X }, v => setX(v));
    const sS = Slider({ label: '물에 남아 있는 먹이', sym: 'S', kind: 'S', unit: 'mg/L', min: .1, max: 200, step: .001, value: S, scale: 'log', fmt: showS }, v => { S = neat(v); hold = 0; boom = null; sync(); });
    const mark = (v, name) => el('span', { style: { '--x': Math.log(v / .1) / Math.log(2000) } }, el('b', { text: v }), el('i', { html: name }));
    const even = mark(.41, '본전'), marks = el('div', { class: 'm1c-marks' }, even, mark(1.1, '모노 처리장'), mark(20, eqHTML('K_s')));
    even.className = 'l';                                 // 1.1과 가까워서 글자를 선 왼쪽에 둔다
    const twice = Btn('X 두 배', () => { const up = X <= XMAX / 2; boom = up ? { t: 0, k: X / XMAX } : null; sX.set(up ? X * 2 : START); }, 'go');
    const partX = el('div', { class: 'rest m1c-x' }, el('div', { class: 'row' }, twice), sX), tour = el('div', { class: 'row m1c-tour' }, Btn('S 80으로', () => sS.set(80)), Btn('S 0.2로', () => sS.set(.2))), partS = el('div', { class: 'rest m1c-s' }, el('div', {}, sS, marks), tour);
    const pr = Predict(id, {
      q: 'S는 그대로 두고 X만 두 배로 늘리면, 두 배가 되는 것은 무엇일까요?',
      opts: [
        { t: `1 g의 성장 속도 ${eqHTML('μ')}`, why: `μ는 1 g의 속도라서 먹이가 그대로면 1.0 d⁻¹ 그대로예요. 1 m³의 속도 ${eqHTML('r_g')}만 두 배가 됐어요.` },
        { t: `1 m³의 성장 속도 ${eqHTML('r_g')}`, ok: true, why: `${eqHTML('r_g')}는 μ에 X를 곱한 값이라 두 배가 됐어요. μ는 1.0 d⁻¹ 그대로예요.` },
        { t: '둘 다', why: 'μ는 먹이 농도 S가 정해요. S가 그대로라서 저울 쪽은 변하지 않고 상자 쪽만 두 배가 됐어요.' },
      ], start: () => go(1),
    }, [lead, partS, partX]);
    /* 0 예측 전 · 1 X 두 배 · 2 본전 찾기 · 3 마음대로 */
    const go = k => {
      step = k; partS.hidden = k < 2; tour.hidden = k < 3; even.hidden = k < 3;
      title.textContent = ['1 g과 1 m³를 견주어 보세요', '모노를 두 배로 늘려 보세요', '본전 농도를 찾아보세요', '본전은 0.41 mg/L예요'][k];
      lead.innerHTML = wj(['', '먹이 농도 S는 그대로 두었어요. 저울 쪽과 상자 쪽 화살표를 함께 보세요.', 'S를 낮춰서 <b>몸이 되기</b>와 <b>태우기</b>(내생호흡) 화살표의 굵기를 똑같이 맞춰 보세요. 그때는 자라지도 줄지도 않아요.', ''][k]);
      twice.className = k === 1 ? 'btn go' : 'btn'; sync(); k > 1 ? ShowTo(lead, k === 2 ? sS : tour) : peek(sc, lead);
    };
    const setX = v => {
      const n0 = Math.round(X / BUNDLE), n = Math.round(v / BUNDLE);
      for (let i = n0; i < n; i++) Object.assign(M[i], { u: 0, mom: M[i % n0] });
      if (step === 1 && !boom && v >= START * 2) boom = { t: 0, k: START / XMAX };
      X = v; sync();
    };
    const sync = () => {
      const [eat, mu, b] = perGram(S), net = (mu - b) * X, x = `[X:${nf(X)}]`;
      tag.S.set(showS(S)); twice.textContent = X <= XMAX / 2 ? 'X 두 배' : 'X 2,000으로';
      eq.set(null, `r_{su} = [S:${sig3(eat)}] × ${x} = [S:${nf(eat * X)} g COD/m³·d]`, `r_g = Y r_{su} = μX = [X:${sig3(mu)} d⁻¹] × ${x} = [X:${nf(mu * X)} g VSS/m³·d]`, `r_X = r_g − b X = [X:${nf(mu * X)}] − [N:${nf(b * X)}] = [R:${nf(net).replace('-', '−')} g VSS/m³·d]`);
      if (step === 3) lead.textContent = Math.abs(net) < 1 ? 'S를 80과 0.2로 바꾸면서 태우는 화살표의 굵기를 지켜보세요.'
        : `1 m³에서 하루에 ${nf(mu * X)} g을 벌고 ${nf(b * X)} g을 태워요. ` + (net < 0 ? '먹고 있는데도 줄어들어요.' : S >= 40 ? '배부를 때도 소모는 똑같아요. 티가 안 날 뿐이에요.' : S > .7 && S < 1.7 ? '모노 처리장의 폭기조가 이 근처예요.' : '태우는 화살표는 S를 바꿔도 굵기가 같아요.');
      if (step < 2) say.set('happy', '저울 위의 나는 딱 1 g이에요. 오른쪽 상자에는 물 1 m³와 우리 식구가 들어 있어요.');
      else if (S < OK[0]) say.set('starve', '버는 것보다 태우는 것이 많아졌어요. 제 몸을 태우는 <b>내생호흡</b>은 배부를 때도 늘 하고 있어요.');
      else if (S <= OK[1]) say.set('think', '버는 만큼 태우고 있어요. 그래서 자라지도 줄지도 않아요.');
      else if (S < 4) say.set('hungry', '배가 고파도 내 몸을 태우는 속도 b는 0.10 d⁻¹ 그대로예요.');
      else if (S < 40) say.set('chew', '내 속도 μ는 먹이 농도 S가 정해요. 식구가 몇이든 상관없어요.');
      else say.set('full', `지금 1 g이 크는 속도는 ${nf(mu, 1)} d⁻¹이에요. 먹이를 더 줘도 5.0 d⁻¹을 넘지는 못해요.`);
    };

    const tag = { g: Per('g'), S: Chip('S', 'S', 'mg/L'), m3: Per('m3') };
    const sc = Scene(root, {
      h: 388, panel: [title, pr],
      below: [el('div', { class: 'cols' }, el('div', { class: 'stack' }, say, eq,
        More('비(比)가 붙은 이름', '<p>비성장률과 비기질이용률은 앞에 비가 붙어요. 비열처럼 <b>1 g당</b>이라는 뜻이에요. F/M비와 반송비는 뒤에 비가 붙어요. 이쪽은 두 양을 나눈 값이에요.</p><p>μ가 5 d⁻¹이라고 하루에 5배가 되는 것은 아니에요. 새로 난 모노도 바로 먹기 시작해서, 이 속도가 하루 이어지면 e⁵, 곧 약 148배가 돼요.</p>'),
        More('부호가 다른 책', `<p>${eqHTML('r_{su}')}를 음수로 쓰는 책도 있어요. 먹이가 사라지는 속도라서 그래요. 여기서는 크기만 써요.</p>`),
        More('비유는 여기까지', '<p>저울 위의 모노는 미생물 1 g, 상자 속 모노 한 마리는 100 g을 대신해요. 실제로는 세균 1 g이 1조 마리가 넘어요.</p><p>먹이를 계속 채워 준다고 보고 S를 고정했어요. 채워 주지 않으면 X가 늘수록 S가 빨리 줄고, 그러면 μ도 낮아져요.</p><p>화살표는 작은 값도 보이도록 굵기 차이를 줄여 그렸어요. 정확한 크기는 숫자로 보세요.</p>')),
      Fix(id, {
        say: '식구가 늘면 나도 더 빨리 크지?',
        opts: [
          { t: '맞아요. 식구가 두 배면 μ도 두 배가 돼요.', why: 'X를 두 배로 늘렸을 때 저울 쪽 화살표는 그대로였어요. μ에는 X가 들어 있지 않아요.' },
          { t: '내 속도 μ는 먹이가 정해요. 탱크 1 m³의 속도는 거기에 식구 수 X를 곱한 값이에요.', ok: true, why: '단위로도 알 수 있어요. μ는 d⁻¹이고, r은 g VSS/m³·d예요.' },
          { t: '식구가 늘면 먹이를 나눠 먹으니까 μ는 바로 절반이 돼요.', why: 'S가 그대로면 μ도 그대로예요. 식구가 늘어 S가 줄어든 다음에야 μ가 낮아져요.' },
        ],
        key: 'μ는 1 g의 속도, r은 1 m³의 속도예요. 둘 사이에는 X를 곱해요.',
      })), Drill('rsu', 'munet', 'mumax', 'mu-word', 'unit-name')],
    });
    sc.wrap.classList.add('m1c-scene'); tag.S.root.classList.add('m1c-chip'); add(sc.hud, tag.g, tag.S, tag.m3);

    /* ---- 무대 ---- */
    const view = { S, X, k: X / XMAX, v: 0 };             // 화면에 보이는 값. k 는 상자 쪽 굵기 배율(살짝 출렁인다)
    const M = Array.from({ length: XMAX / BUNDLE }, (_, i) => ({ u: 1, p: (i * .618) % 1, a: ((i * .37) % 1 - .5) * .5, back: i % 3 === 1 }));
    const F = Array.from({ length: 60 }, (_, i) => ({ x: (i * .618 + .3) % 1, y: (i * .414 + .2) % 1, p: i }));
    let L = null;                                          // 자리. 무대 크기가 바뀔 때만 다시 잡는다
    const place = g => {
      const W = sc.free(g), H = g.h, wide = W >= 560, tall = H >= 520, pad = wide ? 24 : 8;
      const lw = W * (wide ? .315 : .375), mw = W * (wide ? .14 : .115), rx = pad + lw + mw, rw = W - pad - rx, z = tall ? [15, 25, 13] : [13, W < 380 ? 17 : 18, 13];
      const rows = tall ? [78, 106, 131] : [50, 69, 87], top = tall ? 150 : 101, floor = H - (tall ? 78 : 42), room = Math.max(40, floor - top);
      const dx = rw * .1, dy = dx * .55, bh = room * .58, box = { x: rx, y: floor - bh, w: rw - dx, h: bh, dx, dy };
      const len = Math.min(lw * .82, room * (tall ? .46 : .66)), pan = floor - room * (tall ? .25 : .23);
      L = { W, H, wide, tall, pad, lw, mw, rx, rw, z, rows, top, floor, box, len, pan, mono: [pad + lw * .5, pan - len * .27], mid: [pad + lw + mw / 2 - (wide ? 0 : 3), floor - room * (tall ? .42 : .46)], small: clamp(box.w * .115, 20, tall ? 46 : 30) };
      /* 상자 속 자리. 앞에서부터 몇 마리를 놓아도 고르게 퍼지도록, 이미 놓은 자리에서 가장 먼 곳을 고른다 */
      const R = Rng(11), l = L.small, at = [];
      for (const m of M) {
        let best = null, far = -1;
        for (let k = 0; k < 60; k++) { const q = [R.range(l * .62, box.w - l * .62), R.range(bh * .14, bh - (tall ? 32 : 21) - l * .25)], d = Math.min(1e4, ...at.map(p => Math.hypot((p[0] - q[0]) * .62, p[1] - q[1]))); if (d > far) { far = d; best = q; } }
        at.push(best); m.x = box.x + best[0]; m.y = box.y + best[1];
      }
      for (const [k, x] of [['g', wide ? pad + lw / 2 : 58], ['S', L.mid[0] + (wide ? 0 : 6)], ['m3', rx + rw / 2]]) Object.assign((tag[k].root || tag[k]).style, { position: 'absolute', left: x + 'px', top: (tall ? 34 : 22) + 'px', transform: 'translate(-50%,-50%)', fontSize: k === 'S' ? null : tall ? '16px' : '13px' });
    };
    const wR = k => perGram(view.S).map(v => thick(v) * k * L.rw * .44);     // 상자 쪽 굵기
    const face = u => (S < EVEN * .97 ? 'starve' : u < S / (KIN.Ks + S) ? 'chew' : 'hungry');
    const coin = (c, x, y, r, s, col = PAL.ink) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = LINE; c.lineWidth = 2; c.stroke(); Art.text(c, s, x, y - r * .07, { size: r * 1.15, w: 700, col }); };

    Stage(sc.stagebox, g => {
      if (!L || L.W !== sc.free(g) || L.H !== g.h) place(g);
      const { c, dt } = g, t = g.calm ? 1 : g.t, { tall, wide, box, mono, mid, top, rows, z } = L;
      /* 시간 */
      view.S = g.calm ? S : Math.exp(chase(Math.log(view.S), Math.log(S), dt, 12)); view.X = g.calm ? X : chase(view.X, X, dt, 7);
      if (g.calm) view.k = X / XMAX; else { view.v += ((X / XMAX - view.k) * 170 - view.v * 11) * dt; view.k = Math.max(.02, view.k + view.v * dt); }
      if (boom) { boom.t += dt; if (boom.t > 1.6 && step === 1) { pr.reveal(); go(2); if (pr.pick != null) ShowTo($('.pred', pr.root), sS); } if (boom.t > 5) boom = null; }
      if (step === 2 && S >= OK[0] && S <= OK[1]) { hold += dt; if (hold > .4) { S = EVEN; sS.set(EVEN, true); flash = 1; go(3); } }
      flash = Math.max(0, flash - dt / 1.4);

      /* 실험실 벽과 실험대 */
      const desk = L.floor - (tall ? 42 : 20), tile = tall ? 74 : 52;
      c.fillStyle = '#CDEDEA'; c.fillRect(0, 0, g.w, g.h); c.strokeStyle = '#C0E5E1'; c.lineWidth = 1.5; c.beginPath();
      for (let x = tile * .4; x < g.w; x += tile) { c.moveTo(x, 0); c.lineTo(x, desk); } for (let y = desk - tile; y > 0; y -= tile) { c.moveTo(0, y); c.lineTo(g.w, y); } c.stroke();
      c.fillStyle = '#B4DDD8'; c.fillRect(0, desk, g.w, g.h); c.fillStyle = '#93C6C0'; c.fillRect(0, desk, g.w, 3);

      const one = perGram(view.S), tank = one.map(v => v * view.X), net = one[1] - one[2], wl = one.map(v => thick(v) * L.lw * (wide ? .32 : .28)), wr = wR(view.k);
      /* 칸 너비는 이름표와 숫자가 서로 닿지 않을 만큼. 휴대폰에서는 가장 긴 '몸이 되기' 옆을 넓힌다 */
      const lc = lanes(L.pad, L.lw + (wide ? 0 : 7), wl, tall ? [90, 78, 56] : wide ? [52, 68, 52] : [44, 42, 56], tall ? 8 : 12);
      const rc = lanes(L.rx, L.rw + (wide ? 0 : 6), wr, wide ? [92, 92, 84] : [60, 58, 50]);

      /* 저울 쪽 */
      const head = mono[1] - L.len * .28;
      drawScale(c, mono[0], L.pan, L.floor, L.lw * .88, '1.00 g');
      flow(c, 'grow', lc[1], mono[1], top, wl[1], t); flow(c, 'burn', lc[2], mono[1], top, wl[2], t);
      Art.mono(c, mono[0], mono[1], L.len, { mood: face(g.calm ? .5 : (g.t / 3) % 1), a: Math.PI, t: g.calm ? .4 : g.t, tail: false, look: [.5, -.7] });
      flow(c, 'eat', lc[0], top, head - 5, wl[0], t);

      /* 상자 쪽 */
      const q = view.S * .3, surf = box.y - box.dy * .5;
      drawBox(c, box, t, () => {
        F.forEach((f, i) => { if (i >= q) return; const r = (tall ? 7 : 4.6) * Math.sqrt(Math.min(1, q - i)); Art.food(c, box.x + box.w * ((f.x + Math.sin(t * .13 + f.p) * .03 + 1) % 1), box.y + box.h * (.08 + .84 * ((f.y + Math.sin(t * .17 + f.p * 2) * .03 + 1) % 1)), r, f.p + t * .3); });
        const n = Math.round(X / BUNDLE);
        M.forEach((m, i) => {
          if (i >= n) return;
          m.u = g.calm ? 1 : Math.min(1, m.u + dt / .9);
          if (m.u < .35) { m.mom.cut = ease(m.u / .35) * .9; return; }                 // 아직 어미와 붙어 있다
          const k = m.u < 1 ? ease((m.u - .35) / .65) : 1, o = k < 1 ? m.mom : m;
          Art.crowd(c, lerp(o.x, m.x, k) + Math.sin(t * .8 + i) * 2, lerp(o.y, m.y, k) + Math.sin(t * 1.1 + i * 2) * 2, L.small * lerp(.7, 1, k), { mood: face((m.p + (g.calm ? 0 : g.t * .04)) % 1), a: m.back ? Math.PI - m.a : m.a, split: m.cut || 0 }); m.cut = 0;
        });
        c.strokeStyle = '#ffffffb0'; c.lineWidth = 1.6; const by = box.y + box.h - (tall ? 15 : 11);
        c.beginPath(); for (const x of [box.x + 8, box.x + box.w - 8]) { c.moveTo(x, by - 4); c.lineTo(x, by + 4); } c.moveTo(box.x + 8, by); c.lineTo(box.x + box.w - 8, by); c.stroke();
        Art.text(c, '1 m', box.x + box.w / 2, by, { size: tall ? 15 : 13, bg: '#0E616C', col: '#fff' });
      });
      flow(c, 'grow', rc[1], surf, top, wr[1], t); flow(c, 'burn', rc[2], surf, top, wr[2], t); flow(c, 'eat', rc[0], top, box.y + box.h * .07, wr[0], t);

      /* 두 배가 된 순간: 상자 쪽은 처음 굵기를 점선으로 남기고, 저울 쪽은 그대로 */
      const midL = (top + head) / 2, midR = (top + surf) / 2, rc2 = tall ? 21 : 15;
      if (boom && boom.t > .25) {
        const a = Math.min(1, (5 - boom.t) * 2), pop = g.calm ? 1 : Math.min(1, (boom.t - .25) / .25), big = pop < 1 ? pop * (1.6 - .6 * pop) : 1;
        c.save(); c.globalAlpha = a; c.setLineDash([5, 4]); c.lineWidth = 2; c.strokeStyle = PAL.ink;
        wR(boom.k).forEach((w, i) => { c.beginPath(); for (const s of [-1, 1]) { c.moveTo(rc[i] + s * w / 2, i ? surf : top); c.lineTo(rc[i] + s * w / 2, i ? top + (tall ? 40 : 24) : surf - (tall ? 30 : 18)); } c.stroke(); });
        c.setLineDash([]); rc.forEach(x => coin(c, x, midR, rc2 * big, '×2', '#A32447'));
        Art.text(c, '그대로', (lc[0] + lc[2]) / 2, midL, { size: (tall ? 17 : 14) * big, bg: '#fff' }); c.restore();
      } else if (step >= 2) {
        /* 버는 몸과 태우는 몸 견주기 */
        const eqn = Math.abs(net) < 1e-3, sg = eqn ? '=' : net > 0 ? '>' : '<', r = rc2 * (eqn ? 1.15 + flash * .5 : 1);
        for (const [x, y] of [[(lc[1] + wl[1] / 2 + lc[2] - wl[2] / 2) / 2, midL], [(rc[1] + wr[1] / 2 + rc[2] - wr[2] / 2) / 2, midR]]) {
          if (flash > 0) { c.save(); c.globalAlpha = flash; c.strokeStyle = '#FFC233'; c.lineWidth = 5; c.beginPath(); c.arc(x, y, r + (1 - flash) * (tall ? 90 : 55), 0, TAU); c.stroke(); c.restore(); }
          coin(c, x, y, r, sg);
        }
      }

      /* 가운데: × X */
      const beat = boom && boom.t < .6 && !g.calm ? Math.sin(boom.t / .6 * Math.PI) : 0, r0 = (tall ? 30 : 17) * (1 + beat * .3), r1 = r0 * .38, y1 = mid[1] + (tall ? 30 : 17);
      c.beginPath(); c.arc(mid[0], mid[1], r0, 0, TAU); c.fillStyle = PAL.X; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = r0 * .22; c.lineCap = 'round';
      c.beginPath(); for (const s of [-1, 1]) { c.moveTo(mid[0] - r1, mid[1] - r1 * s); c.lineTo(mid[0] + r1, mid[1] + r1 * s); } c.stroke();
      rich(c, '{X}', mid[0], y1 + (tall ? 20 : 13), { size: tall ? 21 : 16, col: '#A32447' });
      Art.text(c, nf(view.X), mid[0], y1 + (tall ? 45 : 31), { size: (tall ? 23 : 15) * (1 + beat * .15), w: 700, col: PAL.ink });
      Art.text(c, wide ? 'g VSS/m³' : 'g/m³', mid[0], y1 + (tall ? 68 : 48), { size: tall ? 15 : 13, col: '#3C5A62' });

      /* 이름과 값과 단위 */
      const names = wide ? [['먹기', '몸이 되기 {μ}', '태우기 {b}'], ['먹기 {r_su}', '몸이 되기 {r_g}', '태우기 {bX}']] : [['먹기', '몸이 되기', '태우기'], ['먹기', '몸이 되기', '태우기']];
      const units = [[tall ? 'g COD/g VSS·d' : 'g COD/d', 'd⁻¹', 'd⁻¹'], wide ? ['g COD/m³·d', 'g VSS/m³·d', 'g VSS/m³·d'] : ['g COD/d', 'g VSS/d', 'g VSS/d']];
      [lc, rc].forEach((at, k) => at.forEach((x, i) => {
        rich(c, names[k][i], x, rows[0], { size: z[0] }); Art.text(c, units[k][i], x, rows[2], { size: z[2], w: 500, col: '#3C5A62' });
        Art.text(c, k ? nf(tank[i]) : nf(one[i], one[i] < .995 ? 2 : 1), x, rows[1], { size: z[1], w: 700, col: PAL.ink });
      }));
      const sum = (v, d) => (Math.abs(v) < .5 / 10 ** d ? '0' : (v > 0 ? '+' : '−') + nf(Math.abs(v), d)), yp = L.H - (tall ? 38 : 20), o = { size: tall ? 17 : 13, bg: Math.abs(net) < 1e-3 ? '#FFC233' : '#fff' };
      rich(c, `남는 몸 ${wide ? '{μ − b}  ' : ''}${sum(net, 2)} d⁻¹`, L.pad + L.lw / 2, yp, o);
      rich(c, `남는 몸 ${wide ? '{r_X}  ' : ''}${sum(net * view.X, 0)} g VSS/${wide ? 'm³·' : ''}d`, L.rx + L.rw / 2, yp, o);
    }, { label: '왼쪽 저울에는 모노 1 g, 오른쪽에는 모노 무리가 든 물 1 m³ 상자가 있다. 양쪽 모두 먹기, 몸이 되기, 태우기 화살표가 값만큼 굵게 흐른다.' });
    go(step);
  };

  /* ----------------------------------------------------------
     1-4 속도 맞추기
     모노 20마리와 두 막대가 같은 스무 칸을 나눠 쓴다. 그래서 바쁜 모노가 끝나는 곳, 위 막대가 갈라지는 곳,
     아래 막대가 갈라지는 곳이 한 줄에 놓이면 S : Ks = 바쁜 입 : 노는 입이다.
     ---------------------------------------------------------- */
  const share = S => S / (KIN.Ks + S);                      // 먹이 충분도 = 바쁜 입의 몫 f
  const sFor = f => KIN.Ks * f / (1 - f);                   // 바쁜 입의 몫이 f가 되는 S
  const pct = f => nf(f * 100) + '%';
  /* 16, 4 → '4 : 1'. 줄이 바뀔 때 갈라지지 않게 붙임 빈칸을 쓴다 */
  const ratio = (a, b) => {
    const k = Math.max(a, b) / Math.min(a, b), t = nf(k, Math.abs(k - Math.round(k)) < .004 ? 0 : 1);
    return (a >= b ? `${t} : 1` : `1 : ${t}`).replace(/ /g, '\u00a0');
  };

  const match = (root, id) => {
    const N = 20, MAGNET = .028;                             // 갈라지는 점이 이만큼(막대 길이의 몫) 가까우면 달라붙는다
    const GOALS = [.5, .8, .2, Rng().pick([.75, .25, .9])], MARKED = [.2, .8, .9], solved = new Set(), Ks = eqHTML('K_s');
    let goal = GOALS[0], turn = 0, step = 'count', n = 0, S = 4;
    let hold = 0, glow = 0;                                  // 맞춘 채로 머문 시간, 맞은 뒤 흐른 시간(0이면 아직)
    let veil = false;                                        // Ks와 S의 값을 가렸는가
    const target = () => Math.round(goal * N), exact = () => sFor(target() / N);
    const neat = v => +v.toFixed(v < 10 ? 1 : 0), showS = v => nf(v, v >= 10 ? 0 : Math.abs(v - neat(v)) < 1e-6 ? 1 : 2);

    /* ---- 조작부 ---- */
    const title = el('h2'), lead = el('p', { class: 'lead' }), tell = el('p', { class: 'note', 'aria-live': 'polite' }), say = Say('happy', '');
    const goalChip = Chip('X', '목표 속도'), eq = EqCard('막대를 식으로 쓰면', ['S ÷ K_s = 바쁜 입 ÷ 노는 입', '', ''], 'f는 목표 속도를 최고 속도로 나눈 값, 곧 μ ÷ μmax예요.');
    const tally = el('output', { 'aria-live': 'polite' });
    const oneMore = (t, d, name) => { const b = Btn(t, () => setN(n + d)); b.setAttribute('aria-label', name); return b; };
    const count = el('div', { class: 'm1c-count' }, oneMore('−', -1, '바쁜 모노 한 마리 줄이기'), tally, oneMore('+', 1, '바쁜 모노 한 마리 늘리기'));
    /* step 이 굵으면 화살표 키가 반올림에 걸려 못 나아간다. 잘게 움직이고 보이는 값만 다듬는다 */
    const sS = Slider({ label: '물에 남아 있는 먹이', sym: 'S', kind: 'S', unit: 'mg/L', min: 1, max: 400, step: .01, value: S, scale: 'log', fmt: v => showS(Math.abs(v - exact()) < .001 ? v : neat(v)) }, v => setS(v));
    const marks = el('div', { class: 'm1c-marks' }), ksMark = el('i', { html: Ks });
    const mark = (v, name) => marks.append(el('span', { style: { '--x': Math.log(v) / Math.log(400) } }, el('b', { text: showS(v) }), name));
    const feed = el('div', { class: 'm1c-feed' }, sS, marks, tell), hit = Btn('다음 목표', () => next(), 'go m1c-next');
    const view = Seg([['.9', '90%일 때'], ['.1', '10%일 때']], '.9', v => { goal = +v; n = target(); S = exact(); sync(); }, '속도 고르기');
    const why = Fb(), quiz = Ask({
      q: '90%일 때의 S는 10%일 때의 S의 몇 배일까요?',
      opts: [
        { t: '9배', why: `속도의 비 90 ÷ 10을 그대로 썼어요. 노는 입까지 세면 ${ratio(9, 1)}과 ${ratio(1, 9)}예요.` },
        { t: '81배', ok: true },
        { t: `${Ks}를 모르면 구할 수 없다`, why: `두 농도가 모두 ${Ks}의 몇 배인지로 나타나요. 두 막대를 번갈아 보면서 칸을 세어 보세요.` },
      ],
      done: () => { why.ok(`<b>81배, 맞아요.</b> S는 ${Ks}의 9배였다가 ${Ks}의 1/9이 돼요. 나누면 ${Ks}가 지워지고 9 × 9 = 81만 남아요.`); enter('free'); ShowTo(why, free); },
    });
    const secret = el('div', { class: 'rest m1c-secret' }, view, quiz);
    const free = el('div', { class: 'row m1c-free' }, [.9, .8, .75, .5, .25, .2].map(f => Btn(pct(f), () => { goal = f; n = f === .5 ? 4 : 10; sS.set(4, true); S = 4; veil = false; why.off(); enter('count'); })));
    const swap = `바쁜 입과 노는 입이 ${ratio(1, 4)}에서 ${ratio(4, 1)}로`;
    const pr = Predict(id, {
      q: '속도를 최고 속도의 20%에서 80%로 네 배 올리려면, 먹이 농도는 몇 배가 되어야 할까요?',
      opts: [
        { t: '4배', why: `속도의 비 80 ÷ 20을 그대로 썼어요. 노는 입까지 세면 ${ratio(1, 4)}에서 ${ratio(4, 1)}로 바뀌고, S는 5에서 80\u00a0mg/L로 16배가 돼요.` },
        { t: '8배', why: `${swap} 바뀌어요. 그래서 S는 5에서 80\u00a0mg/L로 16배가 돼요.` },
        { t: '16배', ok: true, why: `${swap} 바뀌니까 4 × 4 = 16배예요. S는 5에서 80\u00a0mg/L가 됐어요.` },
      ], start: () => enter('count'),
    }, [why, lead, count, feed, hit, secret, free]);

    /* count 마릿수 → feed 먹이 → hit 맞음, 네 판 뒤에 secret 가린 Ks → free 마음대로 */
    const parts = { count, feed, hit, secret, free };
    const enter = k => { step = k; hold = glow = 0; for (const p in parts) parts[p].hidden = p !== k; sync(); ShowTo(lead, { ...parts, feed: sS, secret: view }[k]); };
    const next = () => {
      const last = ++turn - GOALS.length;
      if (last < 0) { goal = GOALS[turn]; enter('count'); }
      else if (last === 0) { view.set('.9'); goal = .9; n = target(); S = exact(); veil = true; enter('secret'); }
      else enter('free');
    };
    const win = () => {
      if (!solved.has(goal)) { if (goal === .5) add(ksMark, ', 50%'); else if (MARKED.includes(goal)) mark(S, pct(goal)); }
      solved.add(goal); enter('hit'); glow = 1e-3;
      if (turn === 2 && solved.has(.8) && solved.has(.2)) { pr.reveal(); if (pr.pick != null) ShowTo($('.pred', pr.root), hit); }
    };
    const setN = k => { if (step === 'count') { n = clamp(k, 0, N); hold = 0; sync(); } };
    /* onStage: 무대의 손잡이로 바꿨다. 슬라이더로 바꿨을 때는 달라붙는 순간에만 슬라이더를 옮긴다 */
    const setS = (v, onStage) => {
      if (step !== 'feed') return;
      v = clamp(neat(v), 1, 400); const near = Math.abs(share(v) - n / N) < MAGNET; if (near) v = exact();
      if (v !== S) hold = 0;
      S = v; if (near || onStage) sS.set(S, true); sync();
    };
    const sync = () => {
      const f = target() / N, q = f / (1 - f), rate = ratio(n, N - n), known = step !== 'count' && step !== 'feed';
      const [so, be] = /[2459]$/.test(rate) ? ['니까', '예요'] : ['이니까', '이에요'];       // 1 : 4예요, 4 : 1이에요
      goalChip.set(pct(goal)); goalChip.root.hidden = !pr.open; tally.innerHTML = `바쁜 입 <b>${n}</b> <i>노는 입 <b>${N - n}</b></i>`;
      title.textContent = !pr.open ? '먹이로 속도를 맞춰요' : { hit: '딱 맞았어요', secret: '이번에는 Ks를 몰라요', free: veil ? '비만 물으면 Ks는 몰라도 돼요' : '다른 목표를 골라 보세요' }[step] || `최고 속도의 ${pct(goal)}로 맞춰요`;
      const text = {
        count: solved.size ? '바쁜 입은 몇 마리여야 할까요?' : '입이 바쁜 만큼 자라요. 속도가 절반이려면 20마리 가운데 몇 마리가 바빠야 할까요? 모노를 누르거나 버튼으로 옮겨 보세요.',
        feed: ['이제 먹이를 맞출 차례예요. S를 움직여 두 막대가 갈라지는 점을 일직선으로 맞춰 보세요.', '이번에도 두 막대가 갈라지는 점을 맞춰 보세요.', '바쁜 입이 줄었어요. S는 얼마여야 할까요?'][solved.size] || 'S가 얼마여야 할지 먼저 셈해 보고 맞춰 보세요.',
        hit: `바쁜 입 : 노는 입이 ${rate}${so} ${eqHTML('S : K_s')}도 ${rate}${be}. ` + (goal === .5 ? `절반이 바쁜 농도가 바로 ${Ks}예요.` : `S는 <span class="m1c-nb">20 ${f > .5 ? '× ' + nf(q) : '÷ ' + nf(1 / q)} = ${showS(exact())} mg/L</span>예요.`),
        secret: `어떤 균인지 몰라서 ${Ks}를 비워 두었어요. 두 속도를 번갈아 누르며 막대의 칸을 세어 보세요. 노란 칸이 S, 회색 칸이 ${Ks}예요.`,
        free: veil ? '75%와 25%라면 3 × 3 = 9배예요. 이제 다른 목표도 골라서 맞춰 보세요.' : '',
      }[step];
      lead.innerHTML = wj(text); lead.hidden = !text;
      hit.textContent = turn + 1 < GOALS.length ? '다음 목표' : turn + 1 === GOALS.length ? '마지막 문제' : '다른 목표 고르기';
      const busy = Math.round(N * share(S)), gap = share(S) - n / N;
      tell.textContent = Math.abs(gap) < 1e-6 ? '맞았어요. 그대로 잠깐 두세요.' : busy === n ? '거의 다 왔어요. 조금만 더 움직여 보세요.'
        : gap < 0 ? `먹이가 모자라요. 바빠야 할 모노 ${n - busy}마리가 기다리고 있어요.` : `먹이가 많아요. 쉬어야 할 모노 ${busy - n}마리까지 씹고 있어요.`;
      const qs = veil && q < 1 ? '1/9' : sig3(q);
      eq.set(null, `{S | K_s} = {f | 1 − f} = {[X:${nf(f, 2)}] | [N:${nf(1 - f, 2)}]} = [X:${qs}]`,
        veil ? `S = K_s × {f | 1 − f} = K_s × [X:${qs}]` : `S = K_s × {f | 1 − f} = [N:20] × [X:${qs}] = [R:${known ? showS(sFor(f)) : '?'} mg/L]`);
      if (goal > .5) say.set('chew', '절반보다 많이 바쁜 속도예요. 그러려면 S가 Ks보다 커야 해요.');
      else if (goal < .5) say.set('hungry', '절반도 안 바쁜 속도예요. S가 Ks보다 작으면 이렇게 돼요.');
      else say.set('happy', known ? 'S가 Ks와 같으면 꼭 절반이 바빠요.' : '먹이를 문 입은 바쁘고, 못 문 입은 놀아요. 먹이가 늘면 하나씩 씹기 시작해요.');
    };

    const sc = Scene(root, {
      h: 388, chips: [goalChip], panel: [title, pr],
      below: [el('div', { class: 'cols' }, el('div', { class: 'stack' }, say, eq,
        More('식으로 확인하기', `<p>바쁜 입의 몫 f와 노는 입의 몫 1 − f는 분모가 같아요.</p><div class="eqn">${eqHTML('f = {S | K_s + S}')}</div><div class="eqn">${eqHTML('1 − f = {K_s | K_s + S}')}</div><p>앞의 식을 뒤의 식으로 나누면 분모가 지워져요.</p><div class="eqn">${eqHTML('{f | 1 − f} = {S | K_s}')}</div>`),
        More('비유는 여기까지', '<p>모노 20마리는 비율을 세기 쉽게 고른 수예요. 바쁜 비율은 실제로는 셀 수 없이 많은 세균의 효소 가운데 먹이를 붙잡고 있는 몫이에요.</p><p>목표 속도는 내생호흡을 빼기 전의 성장 속도 μ로 셌어요.</p>')),
      Fix(id, {
        say: '속도를 네 배로 올리려면 먹이도 네 배면 되겠지?',
        opts: [
          { t: '맞아요. 20%에서 80%로 올릴 때 S도 5에서 20\u00a0mg/L로 늘리면 돼요.', why: '20\u00a0mg/L에서는 절반만 바빠요. 최고 속도의 50%까지만 올라가요.' },
          { t: `${swap} 바뀌어야 해서 16배가 필요해요.`, ok: true, why: 'S로는 5에서 80\u00a0mg/L예요.' },
          { t: '속도를 네 배로 올릴 때는 언제나 16배가 필요해요.', why: `10%에서 40%로 올릴 때는 ${ratio(1, 9)}에서 2\u00a0:\u00a03이 되어 6배면 돼요. 어디에서 출발하는지에 따라 달라요.` },
        ],
        key: `S ÷ Ks = 바쁜 입 ÷ 노는 입. 80%는 ${ratio(4, 1)}, 20%는 ${ratio(1, 4)}예요.`,
      })), Drill('ratio', 's-need')],
    });

    /* ---- 무대 ---- */
    const M = Array.from({ length: N }, (_, i) => ({ u: 0, p: i * 1.7 }));                       // u 0 아랫줄, 1 윗줄
    const F = Array.from({ length: 90 }, (_, i) => ({ x: (i * .618 + .13) % 1, y: (i * .414 + .3) % 1, p: i }));
    let L = null, a = 0, b = share(S), vb = 0, rise = 0, food = 0;                               // 화면에 보이는 값. a, b 위아래 막대가 갈라지는 점, rise 먹이 막대가 나온 정도
    const place = g => {
      const W = sc.free(g), H = g.h, tall = H >= 520, thin = W < 560, x = Math.max(16, g.w * .03), w = W - x - (thin ? 16 : 26), pitch = w / N;
      const bh = tall ? 64 : thin ? 40 : 44, top = tall ? 74 : 58, y0 = H - (tall ? 104 : 66) - bh * 2, row = Math.max(20, (y0 - top) / 2);
      const tiers = thin ? 3 : 2, len = Math.min(pitch * tiers * .97, row * .84 / (tiers * .58));   // 한 줄 안에서 몇 층으로 엇갈려 서는가
      L = { W, H, tall, x, w, pitch, bh, y0, row, tiers, len, up: top + row / 2, low: top + row * 1.5 };
    };
    const seat = (i, up) => [L.x + (i + .5) * L.pitch, lerp(L.low, L.up, up) + (i % L.tiers - (L.tiers - 1) / 2) * L.len * .58];

    const drawMonos = (g, t, busy) => {
      const { c } = g, { len } = L;
      /* 빈자리: 한 마리마다 윗줄과 아랫줄에 자리가 하나씩 있다 */
      c.save(); c.strokeStyle = '#ffffff4a'; c.lineWidth = 1.5; c.setLineDash([4, 5]);
      M.forEach((m, i) => { const [x, y] = seat(i, i < n ? 0 : 1); c.beginPath(); c.roundRect(x - len * .47, y - len * .25, len * .94, len * .5, len * .25); c.stroke(); });
      c.restore();
      for (let i = N - 1; i >= 0; i--) {
        const m = M[i], up = i < n ? 1 : 0; m.u = g.calm ? up : chase(m.u, up, g.dt, 9);
        const cheer = glow && up && !g.calm ? Math.max(0, Math.sin((glow - (n - i) * .03) * 9)) * Math.max(0, 1 - glow / 1.1) : 0;   // 갈라지는 점에서 왼쪽으로 번지는 뜀
        const [x, y] = seat(i, m.u);
        Art.mono(c, x, y - (Math.sin(m.u * Math.PI) + cheer) * len * .3 + Math.sin(t * 1.3 + m.p) * 2, len, { mood: i < busy ? 'chew' : 'hungry', t: g.calm ? .4 : g.t + m.p, a: Math.sin(t * .8 + m.p) * .06 });
      }
    };

    /* 맞댄 자 두 개. 위 눈금은 모노 한 마리씩, 아래 눈금은 S와 Ks 가운데 작은 쪽 하나씩. 맞으면 두 눈금이 한 줄로 이어진다 */
    const drawBars = (g, lock, flash) => {
      const { c } = g, { x, w, y0, bh, tall } = L, y1 = y0 + bh * rise, r = tall ? 18 : 12, hw = tall ? 13 : 10, o = { size: tall ? 20 : 15, w: 700 };
      const bar = (y, v, fill) => { c.fillStyle = '#D3DDDD'; c.fillRect(x, y, w, bh); c.fillStyle = fill; c.fillRect(x, y, w * v, bh); };
      const tick = (v, ya, yb, wide, col) => { c.fillStyle = col; c.fillRect(x + w * v - wide / 2, ya, wide, yb - ya); };
      const put = (list, p, q, y) => { const s = list.find(s => textW(c, s, o) <= w * (q - p) - 8); if (s) rich(c, s, x + w * (p + q) / 2, y, o); };   // 들어가는 것 가운데 가장 긴 글
      const cell = Math.min(b, 1 - b), cuts = [], d = b >= .5 ? -cell : cell; for (let v = b + d; v > .004 && v < .996; v += d) cuts.push(v);
      if (rise < 1) { c.save(); c.setLineDash([7, 6]); c.strokeStyle = '#ffffff70'; c.lineWidth = 2; c.beginPath(); c.roundRect(x, y0, w, bh * 2, r); c.stroke(); c.restore(); }
      c.save(); c.beginPath(); c.roundRect(x, y0, w, bh * (1 + rise), r); c.clip();
      if (rise > 0) {
        const yt = y1 + bh * .6, m = lock ? 0 : hw / w, side = (p, q) => (lock || a <= p || a >= q ? [p, q] : a - p > q - a ? [p, a] : [a, q]);   // 목표선이 글자를 지나지 않게 넓은 쪽에 쓴다
        bar(y1, b, PAL.Sf);
        if (veil) { const at = [0, ...cuts, b, 1].sort((p, q) => p - q); at.slice(1).forEach((q, i) => put([b > .5 ? '{K_s}' : '{S}'], at[i], q, yt)); }
        else { put([`{S} ${showS(S)} mg/L`, `{S} ${showS(S)}`, showS(S)], ...side(0, b - m), yt); put(['{K_s} 20 mg/L', '{K_s} 20', '{K_s}'], ...side(b + m, 1), yt); }
        for (const v of cuts) tick(v, y1, y1 + bh * .2, 2, '#0b2f3560');
      }
      bar(y0, a, PAL.Xf); put([`바쁜 입 ${n}`, `${n}`], 0, a, y0 + bh * .4); put([`노는 입 ${N - n}`, `${N - n}`], a, 1, y0 + bh * .4);
      for (let i = 1; i < N; i++) tick(i / N, y0 + bh * .82, y0 + bh, 1.5, '#0b2f3550');
      if (lock && Math.abs(a - b) < .004) for (const v of cuts) tick(v, y1 - bh * .32, y1 + bh * .32, 3, PAL.ink);
      c.restore();
      c.strokeStyle = LINE; c.lineWidth = 2.5; c.beginPath(); c.roundRect(x, y0, w, bh * (1 + rise), r); c.stroke();
      if (rise > 0) { c.lineWidth = 2; c.beginPath(); c.moveTo(x, y0 + bh); c.lineTo(x + w, y0 + bh); c.stroke(); }

      /* 갈라지는 점: 맞추기 전에는 목표선과 손잡이, 맞으면 한 줄의 빛 */
      const xa = x + w * a, xb = x + w * b, y2 = y1 + bh;
      c.save(); c.lineCap = 'round';
      if (lock) {
        c.shadowColor = '#FFE9A8'; c.shadowBlur = 10 + flash * 30; c.strokeStyle = '#fff'; c.lineWidth = 4 + flash * 6;
        c.beginPath(); c.moveTo(xa, lerp(y0 - 8, L.up - L.row * .5, glow ? 1 - flash * .2 : 0)); c.lineTo(xa, y2 + 8); c.stroke();
      } else if (step === 'feed') {
        c.strokeStyle = PAL.ink; c.lineWidth = 2; c.setLineDash([6, 5]); c.beginPath(); c.moveTo(xa, y0 - 10); c.lineTo(xa, y2 + 10); c.stroke(); c.setLineDash([]);
        Props.rect(c, xb - hw, y1 - 4, hw * 2, bh + 12, hw * .8, '#fff');
        c.strokeStyle = '#8A5200'; c.beginPath(); for (const s of [-1, 1]) { c.moveTo(xb + s * hw * .22, y1 + bh * .5 - 5); c.lineTo(xb + s * hw * .22, y1 + bh * .5 + 9); } c.stroke();
      }
      if (flash > 0 && !g.calm) { c.globalAlpha = flash; for (let i = 0; i < 14; i++) { const k = i / 14 * TAU, R = (1 - flash) * (tall ? 120 : 70); c.fillStyle = i % 2 ? '#fff' : '#FFC233'; c.beginPath(); c.arc(xa + Math.cos(k) * R, y1 + Math.sin(k) * R * .8, tall ? 5 : 3.4, 0, TAU); c.fill(); } }
      c.restore();
    };

    /* 막대 아래 셈. 마릿수를 맞출 때는 몇 %인지, 먹이를 맞출 때는 두 비를 나란히. 등호를 세로로 맞춘다 */
    const drawSums = (c, lock) => {
      const { tall } = L, z = tall ? 18 : 14, x = L.x + L.w / 2 + z * .6, y = L.y0 + L.bh * 2 + (tall ? 34 : 20), sPair = veil ? '? : ?' : `${showS(S)} : 20`, arm = Math.max(z * 2.3, textW(c, sPair, { size: z }) / 2 + z * .7);
      const line = (yy, name, pair, out, hot) => {
        rich(c, name, x - arm - z * .7, yy, { size: z, col: '#fff', align: 'right' }); for (const k of [-arm, arm]) Art.text(c, '=', x + k, yy, { size: z });
        Art.text(c, pair, x, yy, { size: z }); Art.text(c, out, x + arm + z * 3, yy, { size: z, w: 700, bg: hot ? '#FFC233' : '#fff' });
      };
      if (step === 'count') return line(y, '바쁜 입 ÷ 모두', `${n} ÷ ${N}`, pct(n / N), n === target());
      line(y, '바쁜 입 : 노는 입', `${n} : ${N - n}`, ratio(n, N - n), lock); line(y + (tall ? 38 : 28), '{S} : {K_s}', sPair, ratio(S, KIN.Ks), lock);
    };

    let press = null;                                        // 누르기 시작한 자리
    const onBars = y => y > L.y0 - 24;
    const drag = x => { const k = clamp((x - L.x) / L.w, .01, .99); if (step === 'count') setN(Math.round(k * N)); else if (onBars(press[1])) setS(sFor(k), true); };
    const tap = (x, y) => {
      if (step !== 'count') return drag(x);
      const far = i => Math.min(...[0, 1].map(up => { const [sx, sy] = seat(i, up); return Math.hypot(x - sx, (y - sy) * 1.7); }));
      const i = M.reduce((best, m, i) => (far(i) < far(best) ? i : best), 0); setN(i < n ? i : i + 1);
    };
    Stage(sc.stagebox, g => {
      if (!L || L.W !== sc.free(g) || L.H !== g.h) place(g);
      const { c, dt } = g, t = g.calm ? 1 : g.t, f = share(S), feedOn = step !== 'count', lock = feedOn && Math.abs(f - n / N) < 1e-6;
      /* 시간 */
      if (step === 'count' && n === target() && pr.open) { hold += dt; if (hold > .8) enter('feed'); }
      if (step === 'feed' && lock) { hold += dt; if (hold > .35) win(); }
      if (glow) glow += dt;
      const flash = glow ? Math.max(0, 1 - glow / .9) : 0, fill = feedOn ? Math.min(F.length, S * (L.tall ? .5 : .28)) : 0;
      if (g.calm) { a = n / N; b = f; rise = feedOn ? 1 : 0; food = fill; }
      else { a = chase(a, n / N, dt, 16); vb += ((f - b) * 900 - vb * 38) * dt; b += vb * dt; rise = chase(rise, feedOn ? 1 : 0, dt, 14); food = chase(food, fill, dt, 5); }

      Art.water(g);
      F.forEach((p, i) => { if (i < food) Art.food(c, L.x + L.w * ((p.x + Math.sin(t * .1 + p.p) * .02 + 1) % 1), 20 + (L.y0 - 40) * ((p.y + Math.sin(t * .13 + p.p * 2) * .03 + 1) % 1), (L.tall ? 7 : 4.6) * Math.sqrt(Math.min(1, food - i)), p.p + t * .3, .9); });
      drawMonos(g, t, feedOn ? Math.round(N * f) : n); drawBars(g, lock, flash); drawSums(c, lock);
      if (step === 'count' && !solved.size && n === 0 && pr.open) Art.text(c, '모노를 누르면 윗줄로 가서 먹어요', L.x + L.w / 2, L.up, { bg: '#fff', size: L.tall ? 17 : 14 });
    }, {
      label: '모노 20마리가 두 줄로 있다. 윗줄은 먹는 모노, 아랫줄은 기다리는 모노이고, 아래에는 바쁜 입과 노는 입의 막대, S와 Ks의 막대가 위아래로 붙어 있다.',
      down: (x, y) => { press = [x, y]; },
      move: (x, y, held, e) => {
        if (press && e.buttons && Math.abs(x - press[0]) > 6) drag(x);
        e.target.style.cursor = step === 'count' ? 'pointer' : step === 'feed' && onBars(y) ? 'ew-resize' : '';
      },
      up: (x, y, e) => { if (press && e.type !== 'pointercancel' && Math.abs(x - press[0]) <= 6) tap(x, y); press = null; },
    });
    sc.wrap.classList.add('m1c-scene'); mark(KIN.Ks, ksMark); enter('count');
  };

  Course.add({
    id: 'monod', nav: 'Monod', title: '모노의 식사', topic: 'Monod 식', q: '먹이를 두 배 주면 두 배로 빨리 클까요?', lec: '강의 6강, Monod 과제',
    scenes: [
      { t: '1 g의 몫, 탱크의 몫', d: 'μ, k, r 구분하기', mount: shares },
      { t: '속도 맞추기', d: '목표 속도에 필요한 S', mount: match },
    ],
  });
}
