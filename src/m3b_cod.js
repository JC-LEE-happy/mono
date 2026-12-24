/* ============================================================
   m3b_cod.js  단원 3. 먹은 COD의 행방(뒷부분). 세 장면이 같은 100칸 판(Props.board)을 이어 쓴다
     3-3 100의 행방        : 양팔 저울에서 몸의 이름표를 VSS 에서 COD 로 뒤집는다
     3-4 다섯 칸 계산      : 단위가 맞아야 물리는 열차로 하루 산소량까지 간다
     3-5 오래 데리고 있으면 : SRT 를 늘리면 몸 칸이 숨 쉰 산소 칸으로 뒤집힌다
   ============================================================ */
{
  /* ---------------- 세 장면이 함께 쓰는 100칸 판 ---------------- */
  const BODY = 0, MEAL = 1, BREATH = 2, NONE = 3, FOOD = 4;       // 몸, 밥 태운 산소, 숨 쉰 산소, 빈칸, 먹이
  /* 칸 i 를 kindOf(i) 로 바꾼다. 바뀌는 칸만 하나씩 뒤집힌다. down 이면 번호가 큰 칸부터 */
  const repaint = (B, kindOf, { gap = .014, down = false } = {}) => {
    const list = B.cell.map((e, i) => [e, kindOf(i)]).filter(([e, k]) => k !== e.to); if (down) list.reverse();
    list.forEach(([e, k], n) => Object.assign(e, Calm() ? { to: k, k, f: 1 } : { to: k, f: 0, w: n * gap }));
  };
  /* 0번 칸이 왼쪽 아래에 오도록 그린다(아래부터 차오른다) */
  const drawBoard = (B, g, x, y, z) => { const { c } = g; c.save(); c.translate(0, 2 * y + z); c.scale(1, -1); B.draw(g, x, y, z); c.restore(); };
  const cellAt = (i, x, y, z) => [x + (i % 10 + .5) * z / 10, y + z - (Math.floor(i / 10) + .5) * z / 10];
  /* 판에서 떨어져 나온 칸 하나. 판의 칸과 같은 모양 */
  const FACE = { [BODY]: [PAL.X, '#C9335A'], [MEAL]: [PAL.O, '#1E5FB3'], [BREATH]: ['#BBD7FA', '#7FAEE8'], [FOOD]: [PAL.S, '#B97400'] };
  const drawTile = (c, x, y, u, k, a = 0) => {
    const [face, mark] = FACE[k]; c.save(); c.translate(x, y); c.rotate(a);
    c.beginPath(); c.roundRect(-u * .43, -u * .43, u * .86, u * .86, u * .2); c.fillStyle = face; c.fill();
    c.fillStyle = mark; c.beginPath(); if (k === BODY) c.ellipse(0, 0, u * .26, u * .16, .4, 0, TAU); else if (k === FOOD) c.arc(0, 0, u * .15, 0, TAU); else for (const s of [-1, 1]) c.arc(s * u * .11, 0, u * .14, 0, TAU);
    c.fill(); c.restore();
  };
  const g1 = v => nf(v, Math.abs(v - Math.round(v)) < .05 ? 0 : 1);          // 40, 56.8
  /* 소수 lo 자리부터 hi 자리까지, 딱 떨어질 만큼만 늘려 적는다. 화면의 숫자끼리 계산해도 답이 맞는다 */
  const exact = (v, lo, hi) => { let d = lo; while (d < hi && Math.abs(v * 10 ** d - Math.round(v * 10 ** d)) > 1e-6) d++; return nf(v, d); };
  /* 숫자 뒤의 조사. 마지막 숫자를 읽은 소리에 받침이 있으면 앞의 것을 붙인다. josa('0.26', '은', '는') = '0.26은' */
  const josa = (num, closed, open) => num + ('013678'.includes(num.at(-1)) ? closed : open), toward = num => num + ('036'.includes(num.at(-1)) ? '으로' : '로');

  /* 실험실 벽과 실험대(3-1, 3-2 와 같은 방). desk 는 실험대 윗면의 y */
  const drawRoom = (g, desk) => {
    const { c, w, h } = g, wall = c.createLinearGradient(0, 0, 0, desk); wall.addColorStop(0, '#DDF4F0'); wall.addColorStop(1, '#BCE2DE');
    c.fillStyle = wall; c.fillRect(0, 0, w, desk); c.strokeStyle = '#ffffff66'; c.lineWidth = 2; c.beginPath();
    for (let y = desk - 58; y > 0; y -= 58) { c.moveTo(0, y); c.lineTo(w, y); } for (let x = 29; x < w; x += 58) { c.moveTo(x, 0); c.lineTo(x, desk); } c.stroke();
    c.fillStyle = '#2B8388'; c.fillRect(0, desk, w, h - desk);
    if (h - desk > 60) for (let x = 14; x < w; x += 214) { Props.rect(c, x, desk + 40, 200, h - desk, 10, '#3A979A', LINE, 2); Props.rect(c, x + 84, desk + 54, 32, 7, 3.5, '#DCE9E8', LINE, 2); }
    Props.rect(c, -8, desk, w + 16, 13, 4, '#F7FCFB');
  };

  /* ============================================================
     3-3 100의 행방
     저울: 먹은 COD 100 g 과 몸 + 산소를 맞춘다. 몸의 이름표를 VSS 에서 COD 로 뒤집으면 저울이 기운다
     식탁: 모노가 100알을 먹으면 판이 몸과 산소로 나뉜다. 여기서 수율을 바꿔 본다
     ============================================================ */
  /* 이름표 두 면. 진한 색은 COD 로 잰 값, 옅은 색은 VSS 로 잰 값 */
  const TAG = { food: ['#FFC233', '#0B2F35'], vss: ['#FFE4E9', '#A32447'], cod: [PAL.X, '#fff'], o2: [PAL.O, '#fff'] };
  /* 끈에 매달린 이름표. (x, y)는 끈을 묶은 자리, turn 0~1 은 뒤집힌 정도, faces [[종류, 윗줄, 숫자], 뒷면] */
  const drawTag = (c, x, y, w, h, swing, turn, faces, glow = 0) => {
    const [kind, top, num] = faces[turn > .5 && faces[1] ? 1 : 0], [fill, ink] = TAG[kind], cord = h * .2, sq = Math.max(.05, Math.abs(Math.cos(turn * Math.PI)));
    c.save(); c.translate(x, y); c.rotate(swing); c.strokeStyle = LINE; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, cord + 5); c.stroke();
    c.translate(0, cord); c.scale(sq, 1);
    if (glow) { c.strokeStyle = `rgba(255,255,255,${glow})`; c.lineWidth = 9; c.beginPath(); c.roundRect(-w / 2, 0, w, h, 10); c.stroke(); }
    c.beginPath(); c.moveTo(-w * .2, 0); c.lineTo(w * .2, 0); c.lineTo(w / 2, h * .24); c.lineTo(w / 2, h - 7); c.quadraticCurveTo(w / 2, h, w / 2 - 7, h); c.lineTo(-w / 2 + 7, h); c.quadraticCurveTo(-w / 2, h, -w / 2, h - 7); c.lineTo(-w / 2, h * .24); c.closePath();
    c.fillStyle = fill; c.fill(); c.strokeStyle = LINE; c.lineWidth = 2.5; c.lineJoin = 'round'; c.stroke();
    c.beginPath(); c.arc(0, h * .13, Math.max(2.5, h * .06), 0, TAU); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 1.5; c.stroke();
    Art.text(c, top, 0, h * .4, { size: Math.max(13, h * .22), col: ink }); Art.text(c, num, 0, h * .73, { size: Math.max(15, h * .33), w: 700, col: ink }); c.restore();
  };
  /* 이름표 사이에 놓는 동그란 연산 기호 */
  const drawOp = (c, x, y, r, sign) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = LINE; c.lineWidth = 2; c.stroke(); Art.text(c, sign, x, y, { size: r * 1.7, w: 700, col: LINE }); };
  /* 저울의 자리. (x, desk)는 받침 바닥 가운데, z 접시에 올릴 판의 한 변, arm 가운데에서 접시까지, a 기운 각도(오른쪽이 내려가면 +).
     축은 접시가 끝까지 내려가도 이름표가 실험대에 닿지 않는 높이에 둔다 */
  const scaleAt = (x, desk, z, arm, a) => {
    const tw = clamp(z * .44, 66, 108), th = clamp(z * .27, 44, 64);                         // 이름표의 폭과 높이
    const pivot = desk - Math.max(z * .37, arm * .15 - z * .11 + th * 1.2 + 4), pan = s => { const jx = x + s * arm * Math.cos(a), jy = pivot + s * arm * Math.sin(a); return { x: jx, joint: jy, y: jy - z * .17 }; };
    return { x, desk, z, a, pivot, tw, th, seat: pivot - z * .2, L: pan(-1), R: pan(1) };
  };
  const drawScale = (c, S) => {
    const { x, desk, z, pivot } = S, bar = z * .06;
    c.save(); c.lineCap = 'round'; const line = (x1, y1, x2, y2, w, col) => { for (const [ww, cc] of [[w + 5, LINE], [w, col]]) { c.strokeStyle = cc; c.lineWidth = ww; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); } };
    line(x, S.seat, x, pivot, bar * .8, '#C9D9D8');
    for (const p of [S.L, S.R]) line(p.x, p.joint, p.x, p.y + 4, bar * .7, '#C9D9D8');
    line(S.L.x, S.L.joint, S.R.x, S.R.joint, bar, '#F7FCFB');
    for (const p of [S.L, S.R]) { c.beginPath(); c.arc(p.x, p.joint, bar * .85, 0, TAU); c.fillStyle = '#8FBDBE'; c.fill(); c.strokeStyle = LINE; c.lineWidth = 2.5; c.stroke(); Props.rect(c, p.x - z * .6, p.y, z * 1.2, z * .06, [3, 3, z * .06, z * .06], '#E3EFEE'); }
    /* 받침과 눈금판 */
    c.lineJoin = 'round'; c.beginPath(); c.moveTo(x - z * .4, desk); c.lineTo(x - z * .2, pivot + z * .03); c.quadraticCurveTo(x, pivot - z * .1, x + z * .2, pivot + z * .03); c.lineTo(x + z * .4, desk); c.closePath(); c.fillStyle = '#2F9096'; c.fill(); c.strokeStyle = LINE; c.lineWidth = 2.5; c.stroke();
    const dy = desk - z * .05, r = z * .21, needle = clamp(S.a * 7.5, -1.2, 1.2), even = Math.abs(needle) < .05;
    c.beginPath(); c.arc(x, dy, r, Math.PI, 0); c.closePath(); c.fillStyle = even ? '#DCF4E8' : '#fff'; c.fill(); c.stroke();
    c.lineWidth = 2; c.beginPath(); for (let i = -4; i <= 4; i++) { const t = i * .3, q = i ? .8 : .66; c.moveTo(x + Math.sin(t) * r * .92, dy - Math.cos(t) * r * .92); c.lineTo(x + Math.sin(t) * r * q, dy - Math.cos(t) * r * q); } c.stroke();
    c.strokeStyle = even ? '#0C7A57' : '#AE2F1C'; c.lineWidth = Math.max(3, z * .018); c.beginPath(); c.moveTo(x, dy); c.lineTo(x + Math.sin(needle) * r * .84, dy - Math.cos(needle) * r * .84); c.stroke();
    c.fillStyle = LINE; c.beginPath(); c.arc(x, dy, z * .03, Math.PI, 0); c.fill();
    c.beginPath(); c.arc(x, pivot, bar * .9, 0, TAU); c.fillStyle = '#8FBDBE'; c.fill(); c.strokeStyle = LINE; c.lineWidth = 2.5; c.stroke();
    Props.rect(c, x - z * .19, S.seat - z * .035, z * .38, z * .07, z * .035, PAL.aqua); c.restore();
  };

  /* 판 위를 막는 벽돌 두 줄 */
  const drawWall = (c, x, y, w, h) => {
    c.save(); c.beginPath(); c.roundRect(x, y, w, h, 4); c.clip(); c.fillStyle = '#F6E7D8'; c.fillRect(x, y, w, h);
    const u = w / 6; for (let j = 0; j < 2; j++) for (let i = 0; i < 7; i++) { c.fillStyle = (i + j) % 2 ? '#C9764A' : '#D98B5F'; c.beginPath(); c.roundRect(x + (i - j * .5) * u + 1.5, y + j * h / 2 + 1.5, u - 3, h / 2 - 3, 2); c.fill(); }
    c.restore(); c.beginPath(); c.roundRect(x, y, w, h, 4); c.strokeStyle = LINE; c.lineWidth = 2.5; c.stroke();
  };

  const hundred = (root, id) => {
    const VSS = 100 * KIN.Y, COD = VSS * CODX, REST = 100 - COD, WALL = 1 / CODX;      // 40, 56.8, 43.2, 0.704
    let step = 'ask', o2 = 0, cod = false, Y = KIN.Y;          // step: ask 예측 전 · tag 이름표 앞 · tune 산소 맞추기 · even 수평 · meal 식탁
    const food = Props.board(), dish = Props.board(); food.set([0, 0, 0, 0, 100], true);        // 왼쪽 접시의 먹이, 오른쪽 접시의 몸과 산소
    const body = () => (cod ? COD : VSS), diff = () => body() + o2 - 100;

    /* ---- 조작부 ---- */
    const title = el('h2'), lead = el('p', { class: 'lead' });
    const bTurn = Btn('몸의 이름표 뒤집기', () => turn(), 'go'), bMeal = Btn('모노에게 100알 먹이기', () => meal(), 'go');
    const sO = Slider({ label: '쓴 산소', kind: 'O', unit: 'g', min: 0, max: 110, step: 1, value: 60, fmt: g1 }, v => load(v));
    const fine = el('div', { class: 'row' }, Btn('1 g 덜기', () => load(hopTo(-1))), Btn('1 g 더하기', () => load(hopTo(1))), Btn('이름표 뒤집기', () => turn()));
    const sY = Slider({ label: '수율', sym: 'Y', kind: 'X', unit: 'g VSS/g COD', min: .05, max: .75, step: .01, value: Y, ends: ['0.05', '벽 0.704'], fmt: v => (v > WALL ? nf(WALL, 3) : nf(v, 2)) }, v => yieldTo(v));
    const again = el('div', { class: 'row' }, Btn('다시 먹이기', () => meal(), 'play'), Btn('저울로 돌아가기', () => { step = 'even'; cod = true; o2 = REST; sO.set(o2, true); tray(); sync(); }));
    const pr = Predict(id, {
      q: '모노가 COD 100 g을 먹고 VSS 40 g이 늘었어요. 산소는 몇 g 썼을까요?',
      opts: [
        { t: '60 g', g: 60, why: 'COD에서 VSS 무게를 그대로 뺐어요. 몸을 COD로 바꾸면 56.8 g이라 산소는 43.2 g이에요.' },
        { t: '43 g', g: 43, ok: true, why: '몸 40 g은 COD로 56.8 g이에요. 100에서 빼면 43.2 g이 남아요.' },
        { t: '40 g', g: 40, why: '40은 산소가 아니라 늘어난 몸의 VSS 무게예요. COD로 바꾸면 56.8 g이라 산소는 43.2 g이에요.' },
        { t: '100 g', g: 100, why: '사라진 COD가 모두 산화된 것은 아니에요. 56.8 g은 몸이 됐어요.' },
      ], start(i) { begin(this.opts[i]?.g ?? 60); },
    }, [lead, bTurn, bMeal, sO, fine, sY, again]);

    const say = Say('think', ''), eq = EqCard('사라진 COD는 두 곳으로 가요', ['사라진 COD = 몸이 된 COD + 쓴 산소', '', ''], '');
    const sc = Scene(root, {
      h: 390, panel: [title, pr],
      below: [el('div', { class: 'cols' }, el('div', { class: 'stack' }, say, eq,
        More('같은 세포, 세 가지 자', '<p>포도당에서 자란 세포의 수율은 0.42 g VSS/g 포도당, 0.39 g VSS/g COD, 0.56 g COD/g COD로 적을 수 있어요. 모두 같은 세포를 다른 자로 잰 값이에요.</p><p>무게로 재면 먹은 COD의 약 40%가, COD로 재면 56%가 몸이 되고 나머지 44%를 산소로 태워요.</p>'),
        More('숨 쉬는 방법이 다른 모노들', '<p><b>산소로 숨 쉬는 균</b> Y 0.40. 몸 56.8 g + 산소 43.2 g</p><p><b>질산으로 숨 쉬는 균</b> Y 0.30. 몸 42.6 g + 질산성 질소 20.1 g(57.4 ÷ 2.86)</p><p><b>메탄을 만드는 균</b> Y 0.05. 몸 7.1 g + 메탄 32.5 L(92.9 × 0.35)</p><p>질산성 질소 1 g은 산소 2.86 g이 할 일을 대신해요. 메탄은 COD 1 g에서 0.35 L가 나와요(0 ℃, 1기압).</p><p>COD 100 g을 먹었을 때의 값이에요. 몸이 덜 되는 균일수록 슬러지가 적게 나와요.</p>'),
        More('비유는 여기까지', '<p>모노가 밥을 삼킨 뒤에 몸과 산소로 나누는 것은 아니에요. 같은 먹이의 전자 가운데 일부는 새 세포에 남고, 나머지는 산소로 건너가요.</p><p>1.42는 이미 쓴 산소가 아니라, 그 세포를 태운다면 들 산소예요. 그래서 몸을 COD로 재는 자가 돼요.</p>')),
        Fix(id, {
          say: '100을 먹고 40이 몸이 됐으니 60을 태웠네!',
          opts: [
            { t: '맞아요. 100에서 40을 빼면 60이에요.', why: '100은 COD, 40은 VSS 무게예요. 저울에 올리면 16.8 g이 넘쳐요.' },
            { t: '40은 VSS 무게예요. COD로 바꾸면 56.8이라서 태운 것은 43.2예요.', ok: true, why: '100 − 40 × 1.42 = 43.2 g이에요.' },
            { t: '40을 1.42로 나눈 28.2가 몸이라서 71.8을 태웠어요.', why: '세포 1 g VSS를 태우려면 산소 1.42 g이 들어요. VSS에서 COD로 갈 때는 곱해요.' },
          ],
          key: '먹은 COD 100은 몸 57과 산소 43으로 나뉘어요. 빼기 전에 단위부터 맞춰요.', sub: '강의의 “40%는 세포 합성, 60%는 산화”는 몸을 VSS 무게로 잰 말로 읽어요. 산소의 양을 구할 때는 몸도 COD로 바꿔 57과 43으로 나눠요.',
        })), Drill('o2-per', 'yobs', 'part-cell', 'nutri-n', 'y-conv')],
    });

    /* ---- 진행 ---- */
    let tilt = -.16, speed = 0, flip = 0, over = 0, table = 0, wall = 0, ring = 9, bump = 9;            // 저울 각도와 빠르기, 이름표 뒤집힌 정도, 넘친 칸, 저울 0 식탁 1, 벽이 내려온 정도, 수평과 벽에 닿은 뒤 흐른 시간
    const tray = () => { const b = Math.round(body()), n = b + Math.round(o2); repaint(dish, i => (i < b ? BODY : i < n ? MEAL : NONE)); };
    const begin = v => { step = 'tag'; o2 = v; sO.set(v, true); tray(); sync(); };
    /* 한 칸 옆. 수평(43.2)에 붙은 자리에서 누르면 다시 붙지 않을 만큼 옮긴다 */
    const hopTo = s => { const v = s < 0 ? Math.ceil(o2) - 1 : Math.floor(o2) + 1; return cod && Math.abs(o2 - REST) < .05 && Math.abs(v - REST) < .5 ? v + s : v; };
    const load = v => { o2 = clamp(v, 0, 110); if (cod && Math.abs(diff()) < .5) level(); sO.set(o2, true); tray(); sync(); };
    /* 수평이 되면 위에 답과 단추가 나와서 아래가 밀린다. 이어 누르던 손가락이 슬라이더에 닿지 않게 잠깐 쉰다 */
    const level = () => { o2 = REST; if (step === 'even') return; step = 'even'; ring = 0; pr.reveal(); after(350, () => ShowTo(pr.pick == null ? lead : $('.pred', pr.root), bMeal)); for (const p of [sO.root, fine]) { p.style.pointerEvents = 'none'; after(700, () => { p.style.pointerEvents = ''; }); } };
    const turn = () => { cod = !cod; if (step === 'tag') { step = 'tune'; after(420, () => step === 'tune' && ShowTo(lead, fine)); } after(Calm() ? 0 : 260, () => load(o2)); sync(); };
    const shares = () => { const b = 100 * Y * CODX; return [b, 100 - b]; };
    const yieldTo = v => {
      const was = Y; Y = Math.min(v, WALL); if (v > WALL) bump = 0;
      served = 100; bites = []; const n = Math.round(shares()[0]); repaint(dish, i => (i < n ? BODY : MEAL), { down: Y < was }); sync();
    };

    /* 식탁: 100알을 하나씩 먹는다. 몸이 될 알과 태울 알이 수율대로 섞여 나온다 */
    let served = 100, bites = [], clock = 0, got = [0, 0], stamp = 0;
    const meal = () => { step = 'meal'; served = 0; clock = 0; got = [0, 0]; bites = []; stamp = 0; repaint(dish, () => NONE, { gap: 0 }); if (Calm()) yieldTo(Y); sync(); };
    const bite = () => {
      const n = Math.round(shares()[0]), k = served++, toBody = Math.floor((k + 1) * n / 100) > Math.floor(k * n / 100);
      bites.push({ from: 99 - k, kind: toBody ? BODY : MEAL, cell: toBody ? got[0]++ : 99 - got[1]++, t: 0 });
      if (served === 100) sync();
    };

    const sync = () => {
      const on = { ask: [], tag: [lead, bTurn], tune: [lead, sO, fine], even: [bMeal, sO, fine], meal: [sY, again, lead] }[step];
      for (const p of [lead, bTurn, bMeal, sO, fine, sY, again]) (p.root || p).hidden = !on.includes(p);
      title.textContent = step === 'meal' ? '수율을 바꿔 보세요' : '저울을 수평으로 맞춰 보세요'; const [b, o] = shares();
      lead.innerHTML = { tag: '몸의 이름표에는 VSS 무게가 적혀 있어요. 뒤집으면 COD로 잰 값이 나와요.', tune: cod ? '몸을 COD로 재니 무거워졌어요. 산소를 덜거나 더해 수평을 맞춰 보세요.' : '몸의 이름표가 다시 VSS 무게예요. 왼쪽은 COD라서 이대로는 견줄 수 없어요. 이름표를 뒤집어 보세요.', meal: 'Y는 균의 체질이고, 대개 0.05에서 0.60 사이예요. 운전자가 바꾸는 것은 SRT예요.' }[step] || '';
      const done = step === 'even' || step === 'meal' || Been(id), y = step === 'meal' ? Y : KIN.Y, part = step === 'meal' ? o : REST;
      eq.set(null, 'ΔS = 1.42 × ΔX + [O:O₂]', `[S:100] = [X:${g1(100 * y)}] × 1.42 + [O:${done ? g1(part) : '?'}] g COD`);
      eq.note(done ? `몸 ${g1(100 * y)} g VSS에는 질소가 ${g1(100 * y)} × 14/113 = ${nf(100 * y * 14 / 113, 1)} g 들어 있어요. ` + (Math.abs(y - KIN.Y) < .005 ? '그래서 COD(BOD) 100에 질소 5, 인 1이 필요해요(100 : 5 : 1).' : y < KIN.Y ? '몸이 덜 되는 균은 질소도 5보다 적게 들어요.' : '몸이 더 되는 균은 질소도 5보다 많이 들어요.') : '');
      if (step === 'meal') say.set(Y >= WALL ? 'wow' : 'full', Y >= WALL ? '먹은 것이 모두 몸이 되면 태울 몫이 없어요. 수율은 0.704를 넘을 수 없어요.' : `COD 100 g 가운데 ${g1(b)} g은 몸에 남고, ${g1(o)} g은 산소로 태웠어요.`);
      else if (step === 'even' && cod) say.set('happy', '이제 양쪽이 모두 COD예요. 같은 자로 재야 더하고 뺄 수 있어요.');
      else say.set('think', cod ? '몸 40 g을 태운다면 산소 56.8 g이 들어요. 그래서 COD로 재면 56.8 g이에요.' : '100 g은 COD로, 40 g은 VSS 무게로 쟀어요. 그대로 더해도 될까요?');
    };

    /* ---- 무대 ---- */
    const headline = () => {
      if (step === 'ask') return '산소를 얼마나 올려야 수평이 될까요?';
      if (step === 'meal') return Y >= WALL && bump < 6 ? '여기를 넘으면 먹은 것보다 몸이 커져요' : served < 100 ? '한 알씩 몸이 되거나 산소로 타요' : `100 = 몸 ${g1(shares()[0])} + 산소 ${g1(shares()[1])} g COD`;
      const d = diff(), sum = `${g1(body())} + ${g1(o2)} = ${g1(body() + o2)} g`;
      return Math.abs(d) < .05 ? sum + (cod || step === 'tag' ? ', 수평이에요' : ', 그런데 서로 다른 자예요') : `${sum}, ${g1(Math.abs(d))} g ${d > 0 ? '넘쳐요' : '모자라요'}`;
    };
    let tagBox = null;                                      // 몸 이름표의 자리(누르면 뒤집힌다)
    const onTag = (x, y) => tagBox && (step === 'tag' || step === 'tune' || step === 'even') && Math.abs(x - tagBox[0]) < tagBox[2] / 2 + 6 && Math.abs(y - tagBox[1]) < tagBox[3] / 2 + 8;
    const st = Stage(sc.stagebox, g => {
      const { c, dt, calm } = g, W = sc.free(g), H = g.h, desk = H - clamp(H * .12, 32, 86), small = W < 560;
      const z = Math.min(W * .287, (desk - 40) * .42), arm = Math.min(W * .255, z * 1.3), aim = .15 * Math.tanh((step === 'ask' ? -60 : diff()) / 12);
      if (calm) { tilt = aim; speed = 0; } else { speed += ((aim - tilt) * 60 - speed * 5.5) * dt; tilt += speed * dt; }
      const slide = (v, to, rate) => (calm ? to : v + clamp(to - v, -rate * dt, rate * dt));
      flip = slide(flip, cod ? 1 : 0, 2.2); table = slide(table, step === 'meal' ? 1 : 0, 1.7); over = slide(over, step === 'meal' ? 0 : Math.max(0, Math.round(body()) + Math.round(o2) - 100), 60); ring += dt; bump += dt;
      const k = ease(table), S = scaleAt(W / 2, desk, z, arm, tilt), R = S.R;
      drawRoom(g, desk);

      /* 모노의 자리와 표정. 저울에서는 접시 뒤에, 식탁에서는 판 앞에 그린다 */
      const L1 = Math.min((2 * arm - z) * .68, z * .62), hop = ring < .9 && !calm ? Math.abs(Math.sin(ring * 7)) * z * .06 : 0, L2 = Math.min(W * .25, H * .3), d = step === 'ask' ? -60 : diff(), even = Math.abs(d) < .1, eating = step === 'meal' && served < 100;
      const mx = lerp(S.x + L1 * .06, W * .265, k), my = lerp(S.seat - L1 * .3 - hop, desk * .5, k), size = lerp(L1, L2 * (.86 + .35 * Y), k);
      const mood = step === 'ask' ? 'happy' : step === 'meal' ? (eating ? 'chew' : Y >= WALL ? 'wow' : 'full') : even ? 'happy' : flip > .1 && flip < .95 || (cod && Math.abs(d) > 9) ? 'wow' : 'think';
      const drawMono = () => Art.mono(c, mx, my, size, { mood, t: calm ? 1 : g.t, a: step === 'meal' ? Math.sin((calm ? 0 : g.t) * 1.2) * .04 : tilt * .5, look: step === 'meal' ? [.6, eating ? .6 : 0] : step === 'ask' ? [1, .3] : [clamp(d / 12, -1, 1), .25] });

      /* 저울 */
      if (k < 1) {
        c.save(); c.globalAlpha = 1 - k; c.translate(0, k * 50); drawScale(c, S); c.restore(); if (k < .5) drawMono();
        c.save(); c.globalAlpha = 1 - k; c.translate(0, k * 50); drawBoard(food, g, S.L.x - z / 2, S.L.y - z - 8, z);
        const { tw, th } = S, swing = clamp(-speed * .16, -.35, .35), wait = step === 'tag' && !calm ? .5 + .5 * Math.sin(g.t * 5) : 0;
        drawTag(c, S.L.x, S.L.y + z * .06, tw * 1.08, th, swing, 0, [['food', '먹은 COD', '100 g']]);
        drawTag(c, R.x - tw * .58, R.y + z * .06, tw, th, swing + wait * .05 * Math.sin(g.t * 11), flip, [['vss', '몸 VSS', '40 g'], ['cod', '몸 COD', '56.8 g']], wait);
        tagBox = [R.x - tw * .58, R.y + z * .06 + th * .7, tw, th];
        if (step !== 'ask') { drawTag(c, R.x + tw * .58, R.y + z * .06, tw, th, swing, 0, [['o2', '산소', `${g1(o2)} g`]]); drawOp(c, R.x, R.y + z * .06 + th * .75, small ? 9 : 13, '+'); }
        c.restore();
        if (ring < 1.5 && !calm) for (let i = 0; i < 3; i++) { const q = clamp(ring - i * .18, 0, 1.1) / 1.1; if (q > 0 && q < 1) { c.strokeStyle = `rgba(255,255,255,${.8 * (1 - q)})`; c.lineWidth = 5; c.beginPath(); c.arc(S.x, S.pivot, 20 + q * W * .55, 0, TAU); c.stroke(); } }
      }

      /* 판: 접시 위에 있다가 식탁 옆 벽으로 옮겨 간다 */
      const z2 = Math.min(W * .42, desk * .56), shake = bump < .5 && !calm ? Math.sin(bump * 60) * 7 * (1 - bump * 2) : 0;
      const bz = lerp(z, z2, k), bx = lerp(R.x - z / 2, W - z2 - W * .05, k) + shake, by = lerp(R.y - z - 8, Math.max((desk - z2) * .46, small ? 50 : 100), k);        // 벽이 내려와도 머리말과 겹치지 않는 높이
      drawBoard(dish, g, bx, by, bz);
      wall = slide(wall, step === 'meal' && Y >= WALL ? 1 : 0, 4); if (wall > 0) { const h = small ? 20 : 34; c.save(); c.globalAlpha = Math.min(1, wall * 2); drawWall(c, bx - 8, lerp(by - h - 60, by - h - 7, ease(wall)), bz + 16, h); c.restore(); }
      if (step === 'ask') Art.text(c, '?', bx + bz / 2, by + bz * .3, { size: bz * .42, disp: true, col: '#7C979B' });
      for (let i = 0; i < Math.ceil(over); i++) { const [x, y] = cellAt(100 + i, bx, by - 8, bz), q = Math.min(1, over - i), w = Math.sin(i * 7.3); drawTile(c, x + w * bz * .008, y - (1 - q) * 30, bz / 10 * (.6 + .4 * q), MEAL, w * .16); }

      /* 식탁 위의 먹이 100알(1 g씩)과 먹는 모습 */
      const px = W * .265, gap = Math.min(W * .43 / 19, 14), pile = i => { let j = 0; while (i >= 19 - 2 * j) i -= 19 - 2 * j++; return [px + (i - 9 + j) * gap, desk - 12 - gap * .5 - j * gap * .84]; };
      if (k > .3) {
        c.save(); c.globalAlpha = (k - .3) / .7; Props.rect(c, px - gap * 10.4, desk - 12, gap * 20.8, 12, [3, 3, 12, 12], '#F7FCFB'); for (let i = 0; i < 100 - served; i++) Art.food(c, ...pile(i), gap * .52, i * .7); c.restore();
      }
      if (eating && table >= 1) { clock += dt; while (served < 100 && clock > served * .05) bite(); }
      const mouth = [mx + size * .22, my + size * .06];
      for (const b of bites) if ((b.t += dt / .4) < 1) { const q = ease(b.t), [x, y] = pile(b.from); Art.food(c, lerp(x, mouth[0], q) + Math.sin(q * Math.PI) * size * .3, lerp(y, mouth[1], q), gap * .52, q * 3); if (b.kind === MEAL) Art.o2(c, lerp(mx - size * .5, mx, q), lerp(-12, my - size * .1, q), size * .035, q * 2, .95); }
      if (k >= .5) drawMono();
      bites = bites.filter(b => { if (b.t < 1) return true; if (b.t < 2) { const q = ease(b.t - 1), [x, y] = cellAt(b.cell, bx, by, bz); drawTile(c, lerp(mx, x, q), lerp(my, y, q) - Math.sin(q * Math.PI) * size * .35, bz / 10, b.kind, (1 - q) * 5); return true; } Object.assign(dish.cell[b.cell], { k: b.kind, to: b.kind, f: 1 }); return false; });

      /* 판에 붙는 이름과 질소 도장 */
      if (step === 'meal' && served >= 100 && !bites.length) {
        const [b, o] = shares(), z3 = small ? 14 : 18, edge = bz - bz * b / 100; stamp = slide(stamp, 1, 3);
        if (o > 3) Art.text(c, `산소 ${g1(o)} g`, bx + bz / 2, by + Math.max(edge / 2, 16), { size: z3, bg: '#fff', col: '#1B4F99', w: 700 });
        Art.text(c, `몸 ${g1(b)} g`, bx + bz / 2, bz - edge < 34 ? by + bz + z3 + 2 : by + (bz + edge) / 2, { size: z3, bg: '#fff', col: '#A32447', w: 700 });
        const q = 1 + (1 - ease(stamp)) * 1.4, r = small ? 27 : 40; c.save(); c.globalAlpha = stamp; c.translate(bx - r * .75, by + bz - r * .3); c.rotate(-.18); c.scale(q, q); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = '#A8E6CB'; c.fill(); c.strokeStyle = '#0F5A40'; c.lineWidth = 2.5; c.stroke(); c.beginPath(); c.arc(0, 0, r - 5, 0, TAU); c.lineWidth = 1.2; c.stroke();
        Art.text(c, '질소', 0, -r * .3, { size: small ? 13 : 15, w: 600, col: '#0F5A40' }); Art.text(c, `${nf(100 * Y * 14 / 113, 1)} g`, 0, r * .3, { size: small ? 15 : 20, w: 700, col: '#0F5A40' }); c.restore();
      }
      Art.text(c, headline(), W / 2, small ? 26 : 40, { size: small ? 15 : 20, bg: '#fff', w: 700 });
    }, { label: '양팔 저울. 왼쪽 접시에는 먹은 COD 100 g, 오른쪽 접시에는 늘어난 몸과 쓴 산소가 올라가요', down: (x, y) => { if (onTag(x, y)) turn(); }, move: (x, y) => { st.cv.style.cursor = onTag(x, y) ? 'pointer' : ''; } });

    repaint(dish, i => (i < 40 ? BODY : NONE)); if (pr.open) begin(60); else sync();
  };

  /* ---------------- 처리장 소품(3-4, 3-5) ---------------- */
  /* 하늘, 언덕, 땅. ground 는 땅의 y, shift 는 언덕이 밀린 거리 */
  const drawField = (g, ground, shift = 0) => {
    const { c, w, h } = g; let s = c.createLinearGradient(0, 0, 0, ground); s.addColorStop(0, '#8FD8D6'); s.addColorStop(1, '#DDF4EE'); c.fillStyle = s; c.fillRect(0, 0, w, ground + 2);
    c.fillStyle = '#ffffff70'; for (let i = 0; i < 5; i++) { const r = 13 + i % 3 * 5, x = ((i * 389 + 150 - shift * .12) % (w + 240) + w + 240) % (w + 240) - 120, y = ground * (.2 + (i * .37) % .42); c.beginPath(); c.roundRect(x - r * 3, y, r * 6, r * 1.5, r * .75); c.arc(x - r * .8, y, r * 1.2, 0, TAU); c.arc(x + r * .9, y + r * .15, r * .9, 0, TAU); c.fill(); }
    for (const [col, up, far] of [['#A5DCCB', 74, .25], ['#83CDB8', 34, .5]]) { c.fillStyle = col; c.beginPath(); c.moveTo(0, ground); for (let x = 0; x <= w + 8; x += 8) { const q = x + shift * far; c.lineTo(x, ground - up - Math.sin(q * .006 + up) * 15 - Math.sin(q * .017) * 6); } c.lineTo(w, ground); c.fill(); }
    s = c.createLinearGradient(0, ground, 0, h); s.addColorStop(0, '#0E5560'); s.addColorStop(1, '#062C36'); c.fillStyle = s; c.fillRect(0, ground, w, h - ground);
    c.fillStyle = '#57B28F'; c.beginPath(); c.moveTo(0, ground - 3); c.lineTo(w, ground - 3); for (let x = w + 9 - (w + shift) % 9, i = Math.floor((w + shift) / 9); x >= -9; x -= 9, i--) c.lineTo(x, ground + 7 + (i % 2 ? 5 : 0)); c.closePath(); c.fill();
  };
  /* 송풍기 집. (x, y)는 바닥 가운데, s 는 폭, turn 은 날개 각도 */
  const drawBlower = (c, x, y, s, turn) => {
    const h = s * .84; Props.rect(c, x - s / 2, y - h, s, h, 5, '#F4FAF9'); c.fillStyle = LINE; c.beginPath(); c.moveTo(x - s * .6, y - h); c.lineTo(x, y - h - s * .32); c.lineTo(x + s * .6, y - h); c.fill();
    c.save(); c.translate(x, y - h * .5); c.beginPath(); c.arc(0, 0, s * .3, 0, TAU); c.fillStyle = '#DCE9E8'; c.fill(); c.strokeStyle = LINE; c.lineWidth = 2.5; c.stroke(); c.rotate(turn); c.fillStyle = PAL.O; for (let i = 0; i < 3; i++) { c.rotate(TAU / 3); c.beginPath(); c.ellipse(s * .13, 0, s * .13, s * .065, 0, 0, TAU); c.fill(); } c.restore();
  };
  /* 물탱크 단면. (x, y)는 안쪽 왼쪽 위, w h 는 안쪽 크기, inside(c) 는 물속에만 그려진다 */
  const drawBasin = (g, x, y, w, h, inside) => {
    const { c } = g, wall = clamp(w * .03, 8, 14), sf = y + h * .08; Props.rect(c, x - wall, y - 6, w + wall * 2, h + wall + 6, [0, 0, 12, 12], '#DCE9E8');
    c.save(); c.beginPath(); c.roundRect(x, y - 7, w, h + 7, [0, 0, 8, 8]); c.clip(); c.fillStyle = '#CDEDEA'; c.fillRect(x, y - 7, w, h); const s = c.createLinearGradient(0, sf, 0, y + h); s.addColorStop(0, '#38A7A6'); s.addColorStop(.5, '#1B8189'); s.addColorStop(1, '#0D5662'); c.fillStyle = s;
    c.beginPath(); c.moveTo(x, y + h); for (let i = 0; i <= w + 8; i += 8) c.lineTo(x + i, sf + Math.sin(i * .05 + (g.calm ? 0 : g.t) * 2.4) * 2.2); c.lineTo(x + w + 8, y + h); c.fill(); inside(c, sf); c.restore();
    c.strokeStyle = LINE; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x, y - 6); c.lineTo(x, y + h - 8); c.quadraticCurveTo(x, y + h, x + 8, y + h); c.lineTo(x + w - 8, y + h); c.quadraticCurveTo(x + w, y + h, x + w, y + h - 8); c.lineTo(x + w, y - 6); c.stroke();
  };

  /* ============================================================
     3-4 다섯 칸 계산
     빈 칸 다섯 개짜리 열차. 계산 카드를 고르면 화물칸이 굴러 와 부딪힌다
     앞 칸의 단위와 카드가 받는 단위가 같으면 물리고, 다르면 튕겨 나가며 이유를 말한다
     ============================================================ */
  const TINT = { S: ['#FFC233', '#FFF1CF', '#8A5200'], X: ['#FF8DA3', '#FFE4E9', '#A32447'], O: ['#8EC1FF', '#E1EDFF', '#1B4F99'], N: ['#C9D6D6', '#EAF0F0', '#2F464C'] };        // 띠, 바탕, 글자
  const UNIT = { 'mg COD/L': 'S', 'g VSS/g COD': 'X', 'g COD/g COD': 'S', 'g O₂/g COD': 'O', 'kg O₂/d': 'O' };
  /* 다섯 칸. op 카드의 계산, need 앞 칸에서 받는 단위, unit 이 칸에 실리는 단위, ask 이 칸이 묻는 것 */
  const CARS = [
    { id: 'eaten', name: '먹은 COD ΔS', op: '<i>S</i><sub>0</sub> − <i>S</i>', txt: 'S₀ − S', unit: 'mg COD/L', kind: 'S', ask: '물 1 L에서 <b>먹은 COD</b>는 몇 mg일까요? 맞는 카드를 눌러 보세요.' },
    { id: 'yobs', name: '관측수율', op: 'Δ<i>X</i> ÷ Δ<i>S</i>', txt: 'ΔX ÷ ΔS', need: 'mg COD/L', unit: 'g VSS/g COD', kind: 'X', ask: 'COD 1 g을 먹고 <b>VSS</b>가 몇 g 남았을까요?' },
    { id: 'toCod', name: '몸이 된 COD', op: '× 1.42', txt: '× 1.42', need: 'g VSS/g COD', unit: 'g COD/g COD', kind: 'X', ask: '남은 몸을 <b>COD로</b> 재면 몇 g일까요?' },
    { id: 'minus', name: '쓴 산소', op: '1 − 앞 칸', txt: '1 − 앞 칸', need: 'g COD/g COD', unit: 'g O₂/g COD', kind: 'O', ask: '그러면 <b>산소로 태운 몫</b>은 몇 g일까요?' },
    { id: 'day', name: '하루 산소', op: '× Δ<i>S</i> × <i>Q</i>', txt: '× ΔS × Q', need: 'g O₂/g COD', unit: 'kg O₂/d', kind: 'O', ask: '<b>하루 전체</b>로는 산소가 몇 kg 들까요?' },
  ];
  const TRAPS = [{ id: 'byS0', op: 'Δ<i>X</i> ÷ <i>S</i><sub>0</sub>', txt: 'ΔX ÷ S₀', need: 'mg COD/L' }, { id: 'divide', op: '÷ 1.42', txt: '÷ 1.42', need: 'g VSS/g COD' }];

  const drawWheel = (c, x, y, r, turn) => { c.save(); c.translate(x, y); c.rotate(turn); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = '#3C5A62'; c.fill(); c.strokeStyle = LINE; c.lineWidth = 2.5; c.stroke(); c.strokeStyle = '#A9BFC1'; c.lineWidth = 2; c.beginPath(); for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; c.moveTo(Math.cos(a) * r * .7, Math.sin(a) * r * .7); c.lineTo(-Math.cos(a) * r * .7, -Math.sin(a) * r * .7); } c.stroke(); c.restore(); };
  const drawUnit = (c, s, x, y, align, size) => { const [, bg, ink] = TINT[UNIT[s]] || TINT.N; Art.text(c, s, x + (align === 'right' ? -size * .7 : size * .7), y, { size, align, bg, col: ink }); };
  /* 화물칸. (x, y)는 레일 위 가운데. car = {kind, name, num, unit | need, bad, tank} */
  const drawCar = (c, x, y, w, h, car, cargo) => {
    const r = h * .17, top = y - r * 1.7 - h, band = h * .28, [strip] = TINT[car.kind], fs = clamp(h * .15, 13, 15);
    cargo?.(x, top + 4);
    for (const s of [-1, 1]) { c.fillStyle = '#5B767C'; c.fillRect(x + s * w * .5 - 8, y - r * 1.75, 16, r * .5); }
    if (car.tank) { Props.rect(c, x - w * .1, top - 9, w * .2, 14, 4, '#C9D6D6'); Props.rect(c, x - w / 2, top, w, h, h * .34, '#fff'); } else Props.rect(c, x - w / 2, top, w, h, [5, 5, 9, 9], '#fff');
    c.save(); c.beginPath(); c.roundRect(x - w / 2 + 1.2, top + 1.2, w - 2.4, h - 2.4, car.tank ? h * .33 : 5); c.clip(); c.fillStyle = strip; c.fillRect(x - w / 2, top, w, band); c.restore();
    for (const s of [-1, 1]) drawWheel(c, x + s * w * .29, y - r, r, x / r);
    Art.text(c, car.name, x, top + band * .54, { size: fs, col: PAL.ink, w: 700 }); Art.text(c, car.num, x, top + h * .5, { size: h * (car.num.length > 8 ? .22 : .27), w: 700, col: car.bad ? '#AE2F1C' : PAL.ink });
    if (car.need) drawUnit(c, car.need, x - w / 2 + 6, top + h * .81, 'left', 13); else if (car.unit) drawUnit(c, car.unit, x + w / 2 - 6, top + h * .81, 'right', 13);
    return top;
  };
  /* 뒤에서 미는 기관차. 오른쪽을 본다 */
  const drawLoco = (c, x, y, w, h, t, puff) => {
    const r = h * .17, top = y - r * 1.7 - h, body = '#2F9096';
    for (let i = 0; i < 5; i++) { const k = (t * .5 + i / 5) % 1; c.beginPath(); c.arc(x + w * .28 - k * w * .5, top - h * .1 - k * h * .7, h * (.07 + .13 * k), 0, TAU); c.fillStyle = `rgba(255,255,255,${(.75 - .7 * k) * puff})`; c.fill(); }
    Props.rect(c, x + w * .2, top - h * .02, w * .16, h * .4, [4, 4, 0, 0], '#5B767C'); Props.rect(c, x + w * .17, top - h * .1, w * .22, h * .12, 3, '#5B767C');
    Props.rect(c, x - w * .2, top + h * .3, w * .68, h * .56, [8, 26, 6, 4], body); c.fillStyle = '#F7FCFB'; c.fillRect(x - w * .1, top + h * .62, w * .55, h * .07);
    Props.rect(c, x - w * .48, top - h * .06, w * .42, h * .92, [10, 6, 4, 6], body); Props.rect(c, x - w * .4, top + h * .08, w * .26, h * .32, 6, '#CDEDEA'); Props.rect(c, x - w * .52, top - h * .14, w * .5, h * .11, 5, '#F7FCFB');
    c.beginPath(); c.arc(x + w * .45, top + h * .45, h * .08, 0, TAU); c.fillStyle = '#FFE9A8'; c.fill(); c.strokeStyle = LINE; c.lineWidth = 2.5; c.stroke();
    for (const q of [-.32, .02, .32]) drawWheel(c, x + q * w, y - r, r, x / r);
  };

  const train = (root, id) => {
    const R = Rng(), FIRST = { S0: 400, S: 50, X: 140, Q: 1000 };                                // 첫 판은 강의의 예와 같다
    const roll = () => { const eaten = R.num(200, 500, 50), S = R.num(30, 60, 10); return { S0: eaten + S, S, X: Math.round(eaten * R.num(.22, .38, .02)), Q: R.pick([500, 800, 1200, 2000, 5000, 10000]) }; };
    let p = FIRST, v = null, n = 0, act = null, perL = false, told = false;        // p 문제, v 다섯 칸의 값, n 이은 칸 수, act 굴러 오는 칸, perL 물 1 L로 보기
    const solve = () => { const eaten = p.S0 - p.S, yobs = p.X / eaten, body = yobs * CODX; v = { eaten, yobs, body, o2: 1 - body, day: (eaten - p.X * CODX) * p.Q / 1000 }; };
    const show = i => [nf(v.eaten), nf(v.yobs, 2), exact(v.body, 3, 4), exact(v.o2, 3, 4), nf(v.day, 1)][i], liter = x => exact(x, 1, 2);        // 칸에 적는 숫자, 물 1 L당 숫자

    /* ---- 조작부 ---- */
    const given = el('div', { class: 'c3b-given' }), lead = el('p', { class: 'lead' }), fb = Fb();
    const deck = el('div', { class: 'c3b-deck' }), cards = new Map([...CARS, ...TRAPS].map(k => [k, el('button', { type: 'button', class: 'c3b-card', onclick: () => pick(k) }, el('b', { html: k.op }), el('span', { class: 'c3b-need ' + (UNIT[k.need] || 'N'), text: k.need ? k.need + ' 뒤에' : '맨 앞에' }))]));
    const bNew = Btn('다른 숫자로 한 번 더', () => { start(roll()); ShowTo(given, deck); }, 'go'), bShort = Btn('지름길로 확인하기', () => shortcut());
    const done = el('div', { class: 'row' }, bNew, bShort);
    const pr = Predict(id, {
      q: '제거한 COD가 350 mg/L, 새로 생긴 VSS가 140 mg/L예요. 산소를 구하려고 350에서 140을 바로 빼도 될까요?',
      opts: [
        { t: '된다', why: '140은 VSS예요. 바로 빼면 산소 몫이 0.60으로 커지고, 1.42를 곱하고 빼야 0.432가 나와요.' },
        { t: '안 된다. 먼저 1.42를 곱한다', ok: true, why: '140 × 1.42 = 198.8 mg COD/L로 바꾼 다음에 빼면 151.2 mg/L가 산소예요.' },
        { t: '안 된다. 먼저 1.42로 나눈다', why: '나누면 몸이 0.28로 작아져요. VSS 1 g을 태우려면 산소가 1.42 g 들어서 곱해야 해요.' },
      ],
    }, [given, lead, fb, deck, done]);
    const say = Say('think', '앞 칸의 단위와 카드에 적힌 단위를 견줘 보세요. 같아야 물려요.');
    const eq = EqCard('지금까지 이은 계산', ['쓴 산소 = 먹은 COD − 몸이 된 COD', '', '', '', '', '', '']), rows = $$('.eqn', eq.root);
    const sc = Scene(root, {
      h: 390, panel: [el('h2', { text: '단위가 맞는 카드를 이어 보세요' }), pr],
      below: [el('div', { class: 'cols' }, el('div', { class: 'stack' }, say, eq,
        More('BOD₅로 주어지거나 공기량을 물으면', '<p>BOD₅로 주어지면 먼저 0.68로 나눠 최종 BOD로 바꿔요. 산소요구량은 다 분해될 때까지 쓰는 양이기 때문이에요.</p><p>공기량은 산소를 공기 1 m³에 든 산소와 전달효율로 나눠요. 산소 151.2 kg/d라면 151.2 ÷ (0.277 × 0.08) = 6,823 m³/d예요.</p>'),
        More('비유는 여기까지', '<p>단위가 맞아도 뜻이 다를 수 있어요. ΔX ÷ S₀는 단위가 맞지만, 먹지 않고 나간 COD까지 넣었기 때문에 수율이 아니에요.</p><p>140 mg/L는 유출수에서 잰 VSS예요. 반송 없이 흘려보내는 조라서, 조 안에서 자란 몸이 그대로 유출수로 나온다고 봤어요. 그래서 유출수의 VSS가 새로 생긴 몸 ΔX예요.</p>')),
        Fix(id, {
          say: '숫자끼리 빼면 되지, 단위는 나중에 보자.',
          opts: [
            { t: '맞아요. 350 − 140 = 210 mg/L가 산소예요.', why: '350은 COD, 140은 VSS라서 210은 어느 쪽도 아닌 숫자예요. 실제 산소는 151.2 mg/L예요.' },
            { t: '먼저 빼고, 나온 210에 1.42를 곱해요.', why: '빼는 순간 이미 단위가 섞였어요. 298.2 mg/L가 되어 실제보다 두 배쯤 커져요.' },
            { t: '단위가 같아야 뺄 수 있어요. 먼저 1.42를 곱해요.', ok: true, why: '140 × 1.42 = 198.8 mg COD/L예요. 350 − 198.8 = 151.2 mg/L가 산소예요.' },
          ],
          key: '1.42를 곱한 다음에 빼요. 같은 단위끼리만 뺄 수 있어요.',
        })), Drill('o2-day', 'o2-per', 'o2-bod', 'air')],
    });

    /* ---- 왜 안 물리는지: [이유, 화물칸에 뜨는 잘못된 값] ---- */
    const refuse = (k, i) => {
      const daily = share => nf(share * v.eaten * p.Q / 1000, share === 1 ? 0 : 1), y = nf(v.yobs, 2), S0 = nf(p.S0);
      if (k === 'byS0' && i < 2) return [`${p.X} ÷ ${S0} = ${josa(nf(p.X / p.S0, 2), '이에요', '예요')}. 나가는 물에 남은 ${p.S} mg/L는 먹지 않았으니 먹은 COD로 나눠야 해요.`, nf(p.X / p.S0, 2)];
      if (k === 'divide' && i === 2) return [`${y} ÷ 1.42 = ${toward(nf(v.yobs / CODX, 2))} 작아져요. VSS 1 g의 COD는 1.42 g이니 곱해야 해요.`, nf(v.yobs / CODX, 2)];
      if (k === 'minus' && i === 2) return [`1.42를 건너뛰면 1 − ${y} = ${josa(nf(1 - v.yobs, 2), '이', '가')} 나와요. 1은 COD, ${josa(y, '은', '는')} VSS라서 뺄 수 없어요.`, nf(1 - v.yobs, 2)];
      if (k === 'day' && i === 1) return [`빼지 않고 곱하면 하루 ${daily(1)} kg이에요. 이건 하루에 먹은 COD예요. 몸이 된 몫을 빼야 산소예요.`, `${daily(1)} kg/d`];
      if (k === 'day' && i === 2) return [`지금 곱하면 하루 ${daily(v.yobs)} kg VSS예요. 이건 하루에 늘어난 몸이에요.`, `${daily(v.yobs)} kg/d`];
      if (k === 'day' && i === 3) return [`지금 곱하면 하루 ${daily(v.body)} kg COD예요. 이건 몸이 된 몫이라서 나머지가 산소예요.`, `${daily(v.body)} kg/d`];
      if (k === 'divide' && i === 3) return ['여기서 나누면 방금 곱한 1.42가 사라져서 VSS로 되돌아가요.', y];
      const need = [...CARS, ...TRAPS].find(x => x.id === k).need;
      return [i ? `이 카드는 앞 칸이 ${need}일 때 물려요. 지금 앞 칸은 ${CARS[i - 1].unit}예요.` : `이 카드는 앞 칸이 ${need}일 때 물려요. 맨 앞 칸부터 채워 보세요.`, '?'];
    };
    const praise = i => [`${nf(p.S0)} − ${p.S} = ${show(0)} mg/L를 먹었어요.`, `${p.X} ÷ ${show(0)} = ${show(1)}. COD 1 g을 먹고 VSS ${show(1)} g이 남았어요.`, `${show(1)} × 1.42 = ${show(2)}. 이제 양쪽이 모두 COD예요.`, `1 − ${show(2)} = ${show(3)}. 나머지는 산소로 태웠어요.`, `${show(3)} × ${show(0)} mg/L × ${nf(p.Q)} m³/d ÷ 1,000 = 하루 ${show(4)} kg이에요.`][i];

    /* ---- 진행 ---- */
    const board = Props.board();
    /* 판 한 장은 먹은 COD 1 g. 이은 칸까지만 칠한다 */
    const paint = () => split(v.body, n < 4 ? FOOD : MEAL);
    const split = (body, rest) => { const b = n < 3 && body === v.body ? 0 : Math.round(100 * body); repaint(board, i => (n === 0 ? NONE : i < b ? BODY : rest)); };        // 틀린 카드도 이걸로 칠해 보인다
    const start = q => { p = q; n = 0; act = null; perL = false; solve(); fb.off(); [...R.shuffle([...cards.values()])].forEach(b => deck.append(b)); paint(); sync(); };
    const pick = k => { if (act || n > 4) return; const car = CARS[n]; act = { k, ok: k === car, t: 0, hit: false, bad: k === car ? '' : refuse(k.id, n)[1] }; sync(); };
    const hit = () => {
      act.hit = true; act.t = 0; jolt = 0;
      if (!act.ok) { fb.no(refuse(act.k.id, n)[0]); ShowTo(fb, deck); if (n === 2 && act.k.id === 'minus') split(v.yobs, MEAL); if (n === 2 && act.k.id === 'divide') split(v.yobs / CODX, FOOD); return; }
      fb.ok(praise(n)); n++; hop = 0; act = null; paint(); if (n === 5) { arrive = 0; pr.reveal(); } sync(); if (n < 5) return ShowTo(lead, deck); ShowTo(told || pr.pick == null ? fb : $('.pred', pr.root), done); told = true;
    };
    const shortcut = () => { perL = !perL; perL ? fb.tip(`물 1 L로 재도 같아요. 몸은 ${p.X} × 1.42 = ${liter(p.X * CODX)} mg/L, 산소는 ${show(0)} − ${liter(p.X * CODX)} = ${liter(v.eaten - p.X * CODX)} mg/L예요. 유량 ${nf(p.Q)} m³/d를 곱하면 똑같이 하루 ${show(4)} kg이에요.`) : fb.ok(praise(4)); sync(); };
    const sync = () => {
      given.replaceChildren(...[['유입 COD', '<i>S</i><sub>0</sub>', p.S0, 'mg/L', 'S'], ['유출 COD', '<i>S</i>', p.S, 'mg/L', 'S'], ['새로 생긴 VSS', 'Δ<i>X</i>', p.X, 'mg/L', 'X'], ['유량', '<i>Q</i>', p.Q, 'm³/d', 'N']].map(([t, s, x, u, k]) => el('div', { class: k }, el('small', { text: t }), el('b', { html: `${s} ${nf(x)}` }), el('small', { text: u }))));
      lead.innerHTML = CARS[n]?.ask || '';
      lead.hidden = deck.hidden = n > 4; given.hidden = n > 4 && !Wide(); done.hidden = n < 5; bShort.innerHTML = perL ? 'COD 1 g당으로 보기' : '지름길로 확인하기';
      cards.forEach((b, k) => { b.disabled = !!act; b.hidden = CARS.slice(0, n).includes(k); });
      const E = [`ΔS = S_0 − S = [S:${nf(p.S0)}] − [S:${p.S}] = [R:${show(0)} mg/L]`, `Y_{obs} = {X | ΔS} = {[X:${p.X}] | [S:${show(0)}]} = [R:${show(1)} g VSS/g COD]`, `몸이 된 COD = [X:${show(1)}] × 1.42 = [R:${show(2)}]`, `쓴 산소 = 1 − [X:${show(2)}] = [R:${show(3)} g O₂/g COD]`, `하루 산소 = [O:${show(3)}] × [S:${show(0)}] × [N:${nf(p.Q)}] ÷ 1,000 = [R:${show(4)} kg/d]`, `지름길 [S:${show(0)}] − [X:${p.X}] × 1.42 = [O:${liter(v.eaten - p.X * CODX)} mg/L]`];
      eq.set(null, ...E); rows.forEach((r, i) => { r.hidden = i > 0 && (i <= 5 ? i > n : !perL); });
      if (n === 5) say.set('happy', perL ? '1 g으로 재든 1 L로 재든 판의 칸 수는 그대로예요.' : `COD 1 g짜리 판이 하루에 ${nf(v.eaten * p.Q)}장이에요. 한 장에 산소 ${show(3)} g이 들어요.`); else say.set('think', '앞 칸의 단위와 카드에 적힌 단위를 견줘 보세요. 같아야 물려요.');
    };

    /* ---- 무대 ---- */
    let cam = null, jolt = 9, hop = 9, arrive = -1, spin = 0, turnBody = 0, faceBody = null, sheets = 0, station = 1;
    const st = Stage(sc.stagebox, g => {
      const { c, dt, calm } = g, W = sc.free(g), H = g.h, small = H < 480, t = calm ? 1 : g.t;
      const pitch = small ? 144 : clamp((W - 32) / 5.86, 144, 194), cw = pitch - (small ? 20 : pitch * .14), ch = small ? 76 : cw * .7, rail = H - (small ? 34 : 70), whole = 5 * pitch + cw;
      jolt += dt; hop = Math.min(1, hop + dt / .5); if (arrive >= 0) arrive = calm ? 1 : Math.min(1, arrive + dt / 1.8); if (calm) hop = 1;
      /* 카메라. 열차가 다 들어오는 폭이면 멈춰 있고, 좁으면 지금 이을 자리를 따라간다. 다 이으면 송풍기 역이 보인다 */
      const fits = whole <= W - 24, go = n === 5 ? ease(arrive) * pitch * (fits ? .2 : .3) : 0, focus = n === 5 ? 6.05 * pitch : (n + .55) * pitch, aim = fits ? -(W - whole) / 2 - cw / 2 : Math.max(focus - W * (small && n < 5 ? .62 : .5), -pitch * (small ? .9 : .66));
      cam = cam == null || calm ? aim : cam + (aim - cam) * (1 - Math.exp(-dt * 4)); const X = w => w - cam;
      drawField(g, rail + 6, cam);
      c.strokeStyle = '#3C5A62'; c.lineWidth = 7; c.beginPath(); for (let x = -((cam % 30) + 30) % 30; x < g.w + 30; x += 30) { c.moveTo(x, rail + 9); c.lineTo(x + 13, rail + 9); } c.stroke(); c.fillStyle = '#C9D6D6'; c.fillRect(0, rail, g.w, 5); c.fillStyle = LINE; c.fillRect(0, rail + 5, g.w, 2);

      /* 송풍기 역: 산소가 도착하면 날개가 돈다 */
      const sx = X(6.05 * pitch), bw = small ? 118 : 178, bh = small ? 74 : 108, bx = sx + (small ? 58 : 84), on = n === 5 && arrive > .75; if (on) spin += dt * 7;
      const near = !fits || !pr.open || n > 2 ? 1 : 0; station = calm ? near : station + clamp(near - station, -dt * 4, dt * 1.6); c.save(); c.globalAlpha = station;
      drawBasin(g, bx, rail - bh - 8, bw, bh, (c2, sf) => {
        if (on) for (let i = 0; i < 26; i++) { const k = (t * .4 + i * .618) % 1; Art.o2(c2, bx + 10 + ((i * 47) % (bw - 20)), lerp(rail - 14, sf + 4, k), small ? 2.4 : 3.4, i, .95); }
        for (let i = 0; i < 3; i++) Art.mono(c2, bx + bw * (.2 + .3 * i), sf + bh * (.36 + .22 * (i % 2)) + Math.sin(t * 1.5 + i * 2) * 3, small ? 34 : 50, { mood: on ? 'happy' : 'starve', t: t + i, a: i % 2 ? .15 : -.15, skin: 'mono' });
      });
      if (n === 5 && arrive > .7) { const hx = X(5 * pitch) + go + cw / 2, k = ease((arrive - .7) / .3); Props.pipe(c, [[hx - 3, rail - ch * .72], [lerp(hx, sx, k), rail - ch * .72]], small ? 6 : 9, '#69A9F2'); }
      Props.pipe(c, [[sx, rail - bh * .28], [bx - 4, rail - bh * .28]], small ? 7 : 10, '#69A9F2'); drawBlower(c, sx, rail, small ? 66 : 92, spin); c.restore();

      /* 빈 칸 */
      const top = rail - ch * .289 - ch; for (let i = n; i < 5; i++) {
        const x = X((i + 1) * pitch), now = i === n, blink = now && !act && !calm ? .6 + .4 * Math.sin(t * 4) : .55; if (x < -cw || x > g.w + cw) continue; if (now && act?.hit && act.ok) continue;
        c.save(); c.globalAlpha = now ? 1 : .55; c.setLineDash([9, 7]); c.lineWidth = 2.5; c.strokeStyle = now ? `rgba(8,60,71,${blink})` : '#3C5A62'; c.beginPath(); c.roundRect(x - cw / 2, top, cw, ch, 9); c.fillStyle = now ? '#ffffffb0' : '#ffffff5c'; c.fill(); c.stroke(); c.setLineDash([]);
        Art.text(c, CARS[i].name, x, top + ch * .22, { size: 14, col: PAL.ink }); Art.text(c, '?', x, top + ch * .62, { size: ch * .4, disp: true, col: '#5F7A81' }); c.restore();
      }

      /* 열차 */
      const shake = jolt < .5 && !calm ? Math.sin(jolt * 34) * 5 * (1 - jolt * 2) : 0, hook = x => Props.rect(c, x - 5, rail - ch * .25, pitch - cw + 10, 7, 3, '#5B767C', LINE, 2);
      for (let i = 0; i < n; i++) hook(X((i + 1) * pitch) - pitch / 2 - (pitch - cw) / 2 + go + shake);
      drawLoco(c, X(0) + go + shake, rail, cw * .98, ch, t, act || arrive >= 0 && arrive < 1 ? 1 : .55);
      const cargo = kind => (x, y) => { for (let i = -2; i <= 2; i++) { const q = x + i * cw * .17, w = Math.abs(i) * 2; if (kind === 'S') Art.food(c, q, y - 6 + w, ch * .13, i); else if (kind === 'X') Art.crowd(c, q, y - 4 + w, ch * .3, { a: i * .3 }); else Art.o2(c, q, y - 5 + w, ch * .085, i * .8); } };
      CARS.slice(0, n).forEach((k, i) => drawCar(c, X((i + 1) * pitch) + go + shake, rail, cw, ch, { ...k, need: null, num: show(i), tank: i === 4 }, i < 4 ? cargo(k.kind) : null));

      /* 굴러 오는 칸 */
      if (act) {
        const home = X((n + 1) * pitch), from = Math.max(home + cw * 1.6, g.w + cw); act.t += dt; let x;
        if (!act.hit) { const k = calm ? 1 : Math.min(1, act.t / .8); x = lerp(from, home, 1 - (1 - k) ** 2); if (k >= 1) hit(); }
        else { const k = clamp(act.t / 1.7, 0, 1); const back = cw * (small ? .22 : .55); x = calm ? home : home + Math.sin(Math.min(1, k * 2.2) * Math.PI / 2) * back + Math.max(0, k - .7) / .3 * (from - home - back); }
        if (act) {
          drawCar(c, x, rail, cw, ch, { kind: 'N', name: act.hit ? act.k.txt : '계산 카드', num: act.hit ? act.bad : act.k.txt, need: act.hit ? null : act.k.need, bad: act.hit });
          if (act.hit && act.t < .55) { const q = act.t / .55, ox = home - cw / 2 - 8, oy = rail - ch * .3; c.strokeStyle = `rgba(174,47,28,${1 - q})`; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; c.moveTo(ox + Math.cos(a) * (8 + q * 14), oy + Math.sin(a) * (8 + q * 14)); c.lineTo(ox + Math.cos(a) * (16 + q * 30), oy + Math.sin(a) * (16 + q * 30)); } c.stroke(); }
          if (act.hit && act.t > 1.7) { act = null; paint(); sync(); }
        }
      }
      if (n && jolt < .6 && !act) { const q = jolt / .6, ox = X(n * pitch) - cw / 2 - (pitch - cw) / 2 + go; c.strokeStyle = `rgba(12,122,87,${1 - q})`; c.lineWidth = 5; c.beginPath(); c.arc(ox, rail - ch * .22, 8 + q * 34, 0, TAU); c.stroke(); }

      /* 모노: 마지막 칸 위에 타고, 새 칸이 물리면 건너뛴다 */
      const L = small ? 60 : clamp(cw * .62, 76, 100), step = X((n - (1 - ease(hop)) * (n ? 1 : 0)) * pitch) + go + shake, lift = Math.sin(hop * Math.PI) * L * .7 * (n ? 1 : 0), bumped = act?.hit && !act.ok;
      Art.mono(c, step - (n ? 0 : cw * .1), top - L * (n ? .3 : .42) - lift, L, { mood: bumped ? 'wow' : act ? 'work' : 'happy', hat: true, t, look: [act ? .9 : .5, bumped ? .3 : -.1], a: bumped && !calm ? Math.sin(act.t * 20) * .12 * Math.max(0, 1 - act.t) : 0 });

      /* 판과 이름표. 봉에 매달려 있다 */
      const z = small ? clamp(top - 69, 64, 116) : clamp(Math.min(H * .4, W * .33), 170, 380), rx = small ? 18 : 46, ry = small ? 16 : 34, by = ry + (small ? 12 : 20), tw = small ? 74 : clamp(W * .146, 100, 160), th = small ? 50 : tw * .625, tags = rx + z + (small ? 24 : 46);
      Props.rect(c, rx - 10, ry - 4, tags - rx + tw * 2 + (small ? 14 : 30), 8, 4, '#5B767C', LINE, 2); c.strokeStyle = LINE; c.lineWidth = 2; for (const q of [.2, .8]) { c.beginPath(); c.moveTo(rx + z * q, ry + 4); c.lineTo(rx + z * q, by); c.stroke(); }
      sheets += ((n === 5 && !perL ? 1 : 0) - sheets) * (calm ? 1 : Math.min(1, dt * 5)); const lay = small ? 3 : 7; for (let i = small ? 3 : 4; i > 0; i--) if (sheets > .02) Props.rect(c, rx - 7 + i * lay * sheets, by + i * lay * sheets, z + 14, z + 14, 12, '#F7FCFB', LINE, 2);
      drawBoard(board, g, rx, by + 7, z);
      Art.text(c, n === 5 && !perL ? `하루 ${nf(v.eaten * p.Q)}장` : perL ? `먹은 COD ${nf(v.eaten)} mg/L` : '먹은 COD 1 g', Math.max(rx + z / 2 + sheets * lay * 2, small && perL ? 72 : 0), small ? lerp(by + z + 22, by + 7 + z * .82, sheets) : by + z + 26 + sheets * lay * 4, { size: small ? 13 : 15, bg: '#fff' });
      const face = n < 2 ? null : perL ? ['cod', '몸 mg/L', liter(p.X * CODX)] : n === 2 ? ['vss', '몸 g VSS', show(1)] : ['cod', '몸 g COD', show(2)];
      if (face) { const key = face.join(); if (!faceBody || faceBody.key !== key) { faceBody = { key, old: faceBody?.now || face, now: face }; turnBody = faceBody.old === face || calm ? 1 : 0; } turnBody = Math.min(1, turnBody + dt * 2.2); drawTag(c, tags + tw / 2, ry + 4, tw, th, 0, turnBody, [faceBody.old, faceBody.now]); } else faceBody = null;
      if (!pr.open) { const x2 = tags + tw * 1.5 + (small ? 8 : 16); drawTag(c, tags + tw / 2, ry + 4, tw, th, 0, 0, [['food', '먹은 COD', '350']]); drawTag(c, x2, ry + 4, tw, th, 0, 0, [['vss', '몸 VSS', '140']]); drawOp(c, (tags + tw / 2 + x2) / 2, ry + 4 + th * .75, small ? 9 : 14, '−'); }
      if (n > 3) drawTag(c, tags + tw * 1.5 + (small ? 8 : 16), ry + 4, tw, th, 0, 0, [['o2', perL ? '산소 mg/L' : '산소 g', perL ? liter(v.eaten - p.X * CODX) : show(3)]]);
      if (on) Art.text(c, `하루 ${show(4)} kg O₂`, small ? Math.max(W * .5, (tags + W) / 2) : fits ? Math.min(step, W - 120) : sx + bw * .5, small ? ry + th + 44 : top - L * .8 - 34, { size: small ? 18 : 26, bg: '#fff', w: 700, col: '#1B4F99' });
    }, { label: '계산 카드를 고르면 화물칸이 굴러 와 열차에 이어져요' });

    solve(); start(FIRST);
  };

  /* ============================================================
     3-5 오래 데리고 있으면
     모노 처리장의 하루. SRT 를 늘리면 몸 칸이 하나씩 숨 쉰 산소 칸으로 뒤집힌다
     부하를 두 배로 올린 첫날에는 판이 한 장 더 오고, 새 판에는 숨 쉰 산소가 없다
     ============================================================ */
  const drawTruck = (c, x, y, w, level, t) => {
    const s = w / 250; c.save(); c.translate(x, y); c.scale(s, s); c.lineJoin = 'round'; const lw = 2.5 / s;
    const hopper = () => { c.beginPath(); c.moveTo(4, -122); c.lineTo(174, -122); c.lineTo(162, -40); c.lineTo(18, -40); c.closePath(); };
    Props.rect(c, 8, -42, 232, 13, 4, '#5B767C', LINE, lw); hopper(); c.fillStyle = '#F4FCFB'; c.fill();
    c.save(); hopper(); c.clip(); const top = -40 - level * 84; c.fillStyle = '#A9674F'; c.beginPath(); c.moveTo(0, -38); for (let i = 0; i <= 180; i += 6) c.lineTo(i, top + Math.sin(i * .09) * 2.5 - Math.sin(i / 180 * Math.PI) * 5); c.lineTo(180, -38); c.fill();
    for (let i = 0; i < 46; i++) { const q = (i * .5698) % 1, yy = lerp(-42, top + 8, q); c.fillStyle = i % 3 ? '#CF9279' : '#8C5442'; c.beginPath(); c.arc(14 + (i * 61.8) % 152, yy, 4 + i % 4 * 1.6, 0, TAU); c.fill(); }
    for (let i = 0; i < 4; i++) Art.crowd(c, 36 + i * 36, Math.min(top + 6 + (i % 2) * 5, -48), 30, { mood: 'sleep', a: i % 2 ? .2 : -.15 }); c.restore();
    hopper(); c.strokeStyle = LINE; c.lineWidth = lw; c.stroke();
    c.beginPath(); c.moveTo(180, -36); c.lineTo(180, -100); c.quadraticCurveTo(180, -108, 188, -108); c.lineTo(218, -108); c.quadraticCurveTo(226, -108, 230, -100); c.lineTo(242, -74); c.lineTo(248, -70); c.lineTo(248, -36); c.closePath(); c.fillStyle = '#2F9096'; c.fill(); c.stroke();
    c.beginPath(); c.moveTo(192, -96); c.lineTo(216, -96); c.lineTo(230, -72); c.lineTo(192, -72); c.closePath(); c.fillStyle = '#CDEDEA'; c.fill(); c.stroke(); c.beginPath(); c.arc(243, -54, 5, 0, TAU); c.fillStyle = '#FFE9A8'; c.fill(); c.stroke(); c.restore();
    for (const q of [46, 88, 210]) drawWheel(c, x + q * s, y - 19 * s, 19 * s, 0);
  };
  /* 산소 두 알. 밥 태우는 산소는 파랑, 숨 쉬는 산소는 옅은 파랑 */
  const drawO2 = (c, x, y, r, breath, a) => { if (!breath) return Art.o2(c, x, y, r, a, .95); c.fillStyle = '#D6E7FC'; c.strokeStyle = '#7FAEE8'; c.lineWidth = Math.max(1, r * .3); for (const s of [-1, 1]) { c.beginPath(); c.arc(x + Math.cos(a) * s * r * .8, y + Math.sin(a) * s * r * .8, r, 0, TAU); c.fill(); c.stroke(); } };

  /* 글자와 칸 그림을 한 줄로 이은 흰 알약. parts 에서 숫자는 칸의 종류, 글자는 그대로 */
  const drawSum = (c, parts, x, y, f) => {
    c.save(); c.font = `700 ${f}px ${getComputedStyle(document.body).fontFamily}`; const gap = f * .4, size = parts.map(p => (typeof p === 'number' ? f * 1.15 : c.measureText(p).width)), w = size.reduce((a, b) => a + b + gap, -gap); let at = x - w / 2;
    Props.rect(c, at - f * .8, y - f, w + f * 1.6, f * 2, f, '#fff', null); c.restore();
    parts.forEach((p, i) => { if (typeof p === 'number') drawTile(c, at + size[i] / 2, y, f * 1.25, p); else Art.text(c, p, at, y, { size: f, w: 700, align: 'left', col: '#1B4F99' }); at += size[i] + gap; });
  };

  const keep = (root, id) => {
    const EAT = 3200, BURN = 1 - CODX * KIN.Y, SOLID = .8;                                    // 하루에 먹는 COD(kg), 먹으면서 태우는 몫 0.432, MLVSS/MLSS
    /* 처리장의 하루(kg/d). load 2 는 부하를 두 배로 올린 첫날이라 재고와 버리는 양이 아직 그대로다 */
    const dayOf = (d, times = 1) => { const yobs = CSTR.Yobs(d), stock = EAT * yobs * d, eat = EAT * times, meal = eat * BURN, breath = CODX * KIN.b * stock; return { yobs, stock, eat, meal, breath, o2: meal + breath, body: eat - meal - breath, waste: EAT * yobs }; };
    let srt = 0, load = 1, view = 'per', seen = Been(id) ? 30 : 0, tried = false;       // seen 지금까지 가 본 가장 긴 SRT, tried 부하 두 배를 해 봤는지
    const per = () => view === 'per';

    /* ---- 조작부 ---- */
    const lead = el('p', { class: 'lead' });
    const sl = Slider({ label: 'SRT(고형물 체류시간)', unit: 'd', min: 0, max: 30, step: 1, value: 0 }, v => { srt = v; const first = seen < 12 && v >= 12; if (first) { view = 'day'; seg.set(view); pr.reveal(); } seen = Math.max(seen, v); sync(); if (first) after(500, () => ShowTo(pr.pick == null ? lead : $('.pred', pr.root), bLoad)); });
    const chart = Chart({ title: 'SRT에 따라 버리는 슬러지와 필요한 산소', h: 166, x: { min: 0, max: 30, label: 'SRT (d)', short: 'SRT', ticks: [0, 6, 12, 20, 30] }, y: { min: 0, max: 100, label: '' } }); chart.root.classList.add('c3b-line');
    const seg = Seg([['per', 'COD 100 g당'], ['day', '하루 전체']], view, v => { view = v; sync(); }, '무엇을 기준으로 볼까요');
    const bLoad = Btn('부하 두 배', () => { const first = !tried; load = 3 - load; if (load === 2) { tried = true; view = 'day'; seg.set(view); } sync(); if (first) Show(quiz); });
    /* 휴대폰에서는 판 옆에 글을 쓸 자리가 없다. 판의 세 색을 조작부에 적는다 */
    const parts = [['meal', '밥 태운 산소'], ['breath', '숨 쉰 산소'], ['body', '남은 몸']].map(([k, t]) => { const b = el('b'); return { b, root: el('div', { class: k }, el('small', {}, el('i'), t), b) }; }), share = el('div', { class: 'c3b-share' }, parts.map(p => p.root));
    const fill = [null, null], fb = Fb(), KINDS = [['meal', '밥 태우는'], ['breath', '숨 쉬는']];
    const blank = (i, before, after) => el('div', { class: 'c3b-fill' }, el('span', { text: before }), Seg(KINDS, null, v => { fill[i] = v; check(); }, before + ' 늘어나는 산소'), el('span', { text: after }));
    const blanks = el('div', { class: 'rest' }, blank(0, '부하가 커지면', '산소가,'), blank(1, 'SRT가 길어지면', '산소가 늘어요.')), quiz = el('div', { class: 'rest c3b-quiz' }, blanks, fb);
    const check = () => {
      if (!fill[0] || !fill[1]) return;
      if (fill[0] !== 'meal' || fill[1] !== 'breath') { fb.no('어느 색 칸이 늘었는지 판을 다시 보세요.'); return Show(fb); }
      blanks.hidden = true; fb.ok('하루 전체로 보면, 부하가 커질 때는 <b>밥 태우는</b> 산소가, SRT가 길어질 때는 <b>숨 쉬는</b> 산소가 늘어요. 산소가 느는 까닭은 이 두 가지예요.'); Show(fb);
    };
    const pr = Predict(id, {
      q: 'SRT를 6일에서 12일로 늘리면, 하루에 버리는 슬러지와 필요한 산소는 어떻게 될까요?',
      opts: [
        { t: '둘 다 는다', why: '산소는 2,064에서 2,374 kg으로 늘지만, 버리는 슬러지는 1,000에서 727 kg으로 줄어요.' },
        { t: '슬러지는 줄고 산소는 는다', ok: true, why: '슬러지는 1,000에서 727 kg으로 줄고, 산소는 2,064에서 2,374 kg으로 늘어요.' },
        { t: '슬러지는 늘고 산소는 준다', why: '반대로 슬러지가 1,000에서 727 kg으로 줄고, 산소가 2,064에서 2,374 kg으로 늘어요.' },
      ],
    }, [lead, ...(Wide() ? [] : [bLoad]), share, sl, chart, el('div', { class: 'row c3b-view' }, seg, ...(Wide() ? [bLoad] : [])), quiz]);
    const say = Say('happy', ''), eq = EqCard('데리고 있는 날이 분모에 들어가요', ['관측수율 = {수율 | 1 + 내생호흡계수 × SRT}', '', ''], '몸을 태워 숨 쉬는 것이 내생호흡이고, 식의 b는 내생호흡계수예요. 기사에서는 b를 kd, SRT를 θc로 써요.');
    const sc = Scene(root, {
      h: 390, panel: [el('h2', { text: 'SRT를 늘려 보세요' }), pr],
      below: [el('div', { class: 'cols' }, el('div', { class: 'stack' }, say, eq,
        More('질산화까지 일어나면', '<p>SRT가 길어지면 느리게 크는 질산화균도 살아남아요. 암모니아성 질소 1 g을 질산으로 바꾸는 데 산소가 4.57 g 더 들어요. 여기서는 유기물에 드는 산소만 셌어요.</p>'),
        More('비유는 여기까지', '<p>한 마리가 늙고 마르는 게 아니에요. 무리가 먹은 것 가운데 몸으로 남는 몫이 줄어드는 거예요.</p><p>먹은 COD는 SRT가 바뀌어도 하루 3,200 kg으로 같다고 봤어요. SRT가 아주 짧으면 모노가 씻겨 나가서 이 계산을 쓸 수 없어요.</p><p>하루 값은 반올림해 적어서, 더하면 1 kg쯤 다를 수 있어요.</p>')),
        Fix(id, {
          say: '오래 데리고 있으면 식구가 늘어서 버릴 슬러지도 늘겠지?',
          opts: [
            { t: '맞아요. 재고가 많아지니 버릴 것도 많아져요.', why: '재고는 6,000에서 8,727 kg MLSS로 늘지만, 하루에 버리는 양은 1,000에서 727 kg으로 줄어요(SRT 6일에서 12일).' },
            { t: '재고도 줄고 버리는 양도 줄어요.', why: '재고는 늘어요. SRT 6일에 6,000 kg, 12일에 8,727 kg MLSS예요.' },
            { t: '탱크 안의 재고는 늘지만, 하루에 새로 남는 몸은 줄어요.', ok: true, why: '오래 머무는 동안 몸의 일부를 태워 숨을 쉬기 때문이에요.' },
          ],
          key: 'SRT가 길수록 슬러지는 덜 남고, 숨 쉬는 산소는 더 들어요.',
        })), Drill('yobs-srt', 'px-cod')],
    });

    /* ---- 숫자와 그래프 ---- */
    const board = Props.board(), extra = Props.board(); extra.set([57, 43], true);                 // extra 는 늘어난 부하의 판. 막 먹은 COD 라서 57 : 43 이다
    let was = 57;
    const sync = () => {
      const d = dayOf(srt, load), one = per() ? d : dayOf(srt), k = 100 / one.eat, body = Math.round(one.body * k), show = v => (per() ? `${nf(v * 100 / d.eat, 1)} g` : `${nf(v)} kg`);
      repaint(board, i => (i < body ? BODY : i < 57 ? BREATH : MEAL), { gap: .03, down: body < was }); was = body;
      /* 그래프: 가 본 SRT 까지만 그린다. 부하가 두 배면 원래 산소 선은 옅게 남긴다 */
      const need = (x, times = load) => { const q = dayOf(x, times); return per() ? q.o2 * 100 / q.eat : q.o2; }, out = (x, times = load) => { const q = dayOf(x, times); return per() ? q.waste * 100 / q.eat : q.waste / SOLID; };
      const upto = Math.max(seen, .5), curve = f => Array.from({ length: 61 }, (_, i) => i / 2).filter(x => x <= upto).map(x => [x, f(x)]), far = upto > 23, tag = t => (far ? t : '\u00A0' + t), num = v => nf(v, per() ? 1 : 0), dot = (x, f, kind) => ({ x, y: f(x), kind, r: 4.5, pos: x < 2 ? 'r' : load < 2 ? 't' : kind === 'X' ? (far && f(x) > (per() ? 24 : 1200) ? 'b' : 't') : per() && f(x) - out(x) > 44 ? 'b' : 't', label: num(f(x)) }), tagAt = load === 2 && far && srt > 17 ? 13 : upto;
      chart.set({
        y: { min: 0, max: per() ? 100 : load === 2 ? 5000 : 3000, label: per() ? 'COD 100 g당 (g)' : '하루 (kg)' },
        series: [...(load === 2 ? [{ kind: 'O', data: curve(x => need(x, 1)), at: false, o: .35 }] : []), { name: tag('산소'), kind: 'O', data: curve(need), at: tagAt, anchor: far ? 'end' : 'start', dy: upto < 4 ? -7 : far ? 20 : 5 }, { name: tag(per() ? '버리는 VSS' : '버리는 MLSS'), kind: 'X', data: curve(out), at: tagAt, anchor: far ? 'end' : 'start', dy: upto < 4 ? 17 : far ? -9 : 5 }],
        points: load === 2 ? [dot(srt, need, 'O'), dot(srt, out, 'X')] : [6, 12].filter(x => seen >= x).flatMap(x => [dot(x, need, 'O'), dot(x, out, 'X')]),
      });
      chart.live({ points: [{ x: srt, y: need(srt), kind: 'O', r: 5, hollow: true }, { x: srt, y: out(srt), kind: 'X', r: 5, hollow: true }] });
      const ready = seen >= 12 || Been(id); bLoad.hidden = !ready; bLoad.className = 'btn' + (seen >= 12 && !tried ? ' go' : ''); bLoad.textContent = load === 2 ? '부하 되돌리기' : '부하 두 배'; quiz.hidden = !tried; lead.hidden = tried;
      lead.innerHTML = seen < 6 ? (seen < 1 ? '지금은 막 먹었을 때예요. ' : '') + 'SRT를 <b>6일</b>까지 늘리며 판을 보세요.' : seen < 12 ? `SRT 6일이면 몸에서 ${nf(dayOf(6).breath / 32, 1)} g을 더 태워요. 이제 <b>12일</b>까지 늘려 보세요.` : '이번에는 먹이를 늘려 볼까요? <b>부하 두 배</b>를 눌러 보세요.';
      const kept = 100 * d.yobs, burnt = nf(100 - CODX * kept, 1), n = [1, 2].find(n => nf(100 - CODX * nf(kept, n), 1) === burnt);        // n 은 적힌 숫자로 계산해도 답이 맞는 가장 짧은 자리
      eq.set(null, `Y_{obs} = {Y | 1 + b·SRT} = {[X:${nf(KIN.Y, 2)}] | 1 + ${nf(KIN.b, 2)} × [N:${srt}]} = [R:${exact(d.yobs, 2, 3)} g VSS/g COD]`, load === 2 ? `쓴 산소 = 밥 태운 [O:${nf(d.meal)}] + 숨 쉰 [O:${nf(d.breath)}] ${Math.round(d.meal) + Math.round(d.breath) === Math.round(d.o2) ? '=' : '≈'} [R:${nf(d.o2)} kg/d]` : `쓴 산소 = 100 − 1.42 × [X:${nf(kept, n)}] = [O:${burnt} g/100 g COD]`);
      if (load === 2 && !srt) say.set('chew', '막 먹었을 때는 숨 쉬느라 태운 몸이 아직 없어요. 그래서 먹이가 두 배면 산소도 꼭 두 배예요.');
      else if (load === 2) say.set('chew', per() ? `먹이만 두 배이고 숨 쉬는 모노 수는 그대로예요. 그래서 COD 100 g당 산소는 ${nf(dayOf(srt).o2 / 32, 1)}에서 ${nf(d.o2 / 64, 1)} g으로 줄어요.` : `첫날에는 밥 태우는 산소만 두 배예요. 두 배가 계속되면 재고와 숨 쉬는 산소도 두 배로 늘어, 산소가 하루 ${nf(2 * dayOf(srt).o2)} kg까지 들어요.`);
      else if (srt === 0) say.set('happy', '막 먹었을 때는 몸 57과 산소 43이에요. 아직 몸을 태우지 않았어요.');
      else say.set(srt > 14 ? 'starve' : 'think', per() ? `평균 ${srt}일 데리고 있는 동안, 먹은 COD 100 g마다 몸에서 ${nf(d.breath / 32, 1)} g을 더 태웠어요. 남은 몸은 ${nf(d.body / 32, 1)} g이에요.` : `남은 몸 ${nf(d.body)} kg COD는 VSS로 ${nf(d.waste)} kg, MLSS로 ${nf(d.waste / SOLID)} kg이에요. 이만큼을 날마다 버려야 SRT가 ${srt}일로 유지돼요.`);
      [d.meal, d.breath, d.body].forEach((v, i) => { parts[i].b.textContent = show(v); });
      text = {
        head: (srt ? `SRT ${srt}일` : '막 먹었을 때') + (load === 2 ? ', 부하 두 배 첫날' : ''),
        food: `먹은 COD ${per() ? '100 g' : nf(d.eat) + ' kg'}`, air: ['산소', show(d.o2)], waste: per() ? `VSS ${show(d.waste)}` : `MLSS ${nf(d.waste / SOLID)} kg`, stock: per() || !srt ? '' : `재고 ${nf(d.stock / SOLID)} kg MLSS`,
        parts: [[MEAL, '밥 태운 산소', show(d.meal), 57, 100], [BREATH, '숨 쉰 산소', show(d.breath), body, 57], [BODY, per() ? '남은 몸' : '남은 몸(COD)', show(d.body), 0, body]],
        sum: [nf(d.meal), nf(d.breath), `${nf(d.o2)} kg`, Math.round(d.meal) + Math.round(d.breath) === Math.round(d.o2) ? '=' : '≈'],        // 반올림한 값끼리 더해 1이 어긋나면 ≈ 로 적는다
      };
    };
    let text = null;

    /* ---- 무대 ---- */
    const crew = Array.from({ length: 40 }, (_, i) => ({ u: (i * .7549 + .31) % 1, v: (i * .5698 + .22) % 1, a: ((i * 37) % 10 - 5) * .06 + (i % 3 === 0 ? Math.PI : 0), s: 0 }));
    let level = .5, flow = 0, spin = 0, second = 0;                    // 트럭에 실린 정도, 흐른 시간, 날개 각도, 둘째 판이 나온 정도
    const st = Stage(sc.stagebox, g => {
      const { c, dt, calm } = g, W = sc.free(g), H = g.h, small = H < 480, t = calm ? 1 : g.t, d = dayOf(srt, load), to = (v, aim, rate) => (calm ? aim : v + (aim - v) * (1 - Math.exp(-dt * rate)));
      const u = small ? 1 : clamp(Math.min(W / 876, H / 702), .7, 1.4), ground = H - (small ? 34 : 76 * u), bx = small ? 12 : 48 * u, bw = W * (small ? .41 : .47), bh = small ? clamp(H * .39, 92, 118) : 236 * u, by = ground - bh - 10, s = small ? 50 : 84 * u, ax = bx + bw + (small ? 38 : 74 * u), tw = small ? Math.min(124, W * .32, H * .4) : 238 * u, tx = W - tw - (small ? 8 : 18);
      level = to(level, d.waste / EAT / KIN.Y * .92, 5); flow += dt; spin += dt * d.o2 / 420; second = to(second, load === 2 && !per() ? 1 : 0, 6);
      drawField(g, ground);
      const y = small ? lerp(42, 64, second) : u < 1 ? 74 : 60, tall = ground - tw * .62 - 32 - y, z = small ? lerp(clamp(tall, 70, 132), clamp(Math.min(tall, (W - 168) / 2), 60, 112), second) : 226 * u, x = W - z - (small ? 16 : 40 * u), x2 = x - (z + (small ? 12 : 26)) * second, z3 = small ? 14 : 17, post = small ? 5 : 8;
      for (const bx2 of second > .02 ? [x, x2] : [x]) for (const q of [.2, .8]) Props.rect(c, bx2 + z * q - post / 2, y + z, post, ground - y - z, 0, '#8FA9AD', LINE, 2);

      /* 버리는 길: 폭기조 바닥에서 땅속으로 가서 트럭 위로 올라온다 */
      const pw = small ? 7 : 12 * u, ux = tx - (small ? 8 : 14 * u), high = ground - tw * .62, hop = tx + tw * .3, low = ground + (small ? 17 : 34 * u);
      Props.pipe(c, [[bx + bw * .8, ground - 6], [bx + bw * .8, low], [ux, low], [ux, high], [hop, high], [hop, high + pw * 1.6]], pw, '#A9674F');
      drawTruck(c, tx, ground, tw, level, t);
      for (let i = 0; i < 4; i++) { const k = (flow * 1.1 + i / 4) % 1; if (i / 4 < d.waste / EAT / KIN.Y + .1) { c.beginPath(); c.arc(hop + Math.sin(i * 5) * 3, lerp(high + pw * 2, ground - tw * (.17 + .33 * level), k), pw * .42, 0, TAU); c.fillStyle = '#A9674F'; c.fill(); } }

      /* 폭기조와 송풍기 */
      const count = Math.max(3, Math.round(d.stock / (small ? 480 : 300))), eating = d.meal / d.o2, L = small ? 26 : 46 * u, inlet = by - (small ? 26 : 44 * u);
      Props.pipe(c, [[-20, inlet], [bx + bw * .16, inlet], [bx + bw * .16, by - 8]], small ? 11 : 20 * u, '#6E7F63');
      drawBasin(g, bx, by, bw, bh, (c2, sf) => {
        const bottom = by + bh - 12; c2.strokeStyle = '#69A9F2'; c2.lineWidth = small ? 4 : 7; c2.beginPath(); c2.moveTo(bx + 12, bottom); c2.lineTo(bx + bw, bottom); c2.stroke();
        const dots = small ? 26 : 46, many = dots * d.o2 / EAT / .9; for (let i = 0; i < many; i++) { const k = (t * (.16 + (i % 5) * .025) + i * .618) % 1; drawO2(c2, bx + 14 + (i * 97.3) % (bw - 28), lerp(bottom - 6, sf + 5, k), small ? 2.6 : 4.2, ((i * .382) % 1) > eating, i); }
        crew.forEach((m, i) => { m.s = to(m.s, i < count ? 1 : 0, 5); if (m.s < .03) return; const x = bx + L * .8 + m.u * (bw - L * 1.6) + Math.sin(t * .6 + i) * 5, y = sf + L * .5 + m.v * (bottom - sf - L * 1.05) + Math.cos(t * .8 + i * 2) * 4; Art.crowd(c2, x, y, L * (.5 + .5 * m.s), { a: m.a, alpha: m.s, mood: (i * .618) % 1 < eating ? 'chew' : 'starve' }); });
        for (let i = 0; i < 6 * load; i++) { const k = (t * .7 + i / 6 / load) % 1; Art.food(c2, bx + bw * .16 + Math.sin(i * 9) * (small ? 5 : 9) * load, lerp(by - 4, sf + bh * .32, k), small ? 4.5 : 7.5, k * 4 + i, 1 - k * .5); }
      });
      Props.pipe(c, [[ax, ground - s * .2], [bx + bw - 2, ground - s * .2]], small ? 6 : 9, '#69A9F2'); drawBlower(c, ax, ground, s, spin);

      /* 판: 큰 간판. 하루 전체에서 부하가 두 배면 한 장이 더 나온다 */
      if (second > .02) drawBoard(extra, g, x2, y, z); drawBoard(board, g, x, y, z);
      if (small) { if (second > .5) for (const [name, left] of [['늘어난 먹이', x2], ['원래 먹이', x]]) Art.text(c, name, left + z / 2, y - 14, { size: 13, bg: '#FFF1CF', col: '#8A5200' }); }
      else if (second < .5) { c.save(); c.globalAlpha = 1 - second * 2; let last = -99; for (const [kind, name, num, a, b] of text.parts) { if (b - a < 1) continue; const yy = Math.max(last + (small ? 38 : 48), y + z * (1 - (a + b) / 200)); last = yy; const lx = x - (small ? 16 : 24); c.strokeStyle = LINE; c.lineWidth = 2; c.beginPath(); c.moveTo(lx + 4, yy); c.lineTo(x - 7, y + z * (1 - (a + b) / 200)); c.stroke(); Art.text(c, name, lx, yy - z3 * .55, { size: z3 - 1, align: 'right', col: PAL.ink }); Art.text(c, num, lx, yy + z3 * .65, { size: z3 + 3, w: 700, align: 'right', col: ['#A32447', '#1B4F99', '#3A6EA8'][kind] }); } c.restore(); }
      else {
        const f = 16, mid = (x2 + x + z) / 2, [meal, breath, all, sign] = text.sum, line = ['밥 태운 산소', MEAL, meal, '+  숨 쉰 산소', BREATH, breath, sign, all];
        for (const [name, left] of [['늘어난 먹이', x2], ['원래 먹이', x]]) Art.text(c, name + ' 3,200 kg', left + z / 2, y + z + f * 1.6, { size: f, bg: '#FFF1CF', col: '#8A5200' });
        drawSum(c, line, mid, y + z + f * 3.7, f);
      }

      /* 이름과 숫자 */
      const f = small ? 13 : 16; Art.text(c, text.head, small ? W / 2 : 40, small ? 22 : 40, { size: small ? 15 : 20, bg: '#fff', w: 700, align: small ? 'center' : 'left' });
      Art.text(c, text.food, small ? 14 : 22, inlet - (small ? 22 : 18 + 20 * u), { size: f, bg: '#FFF1CF', col: '#8A5200', align: 'left', w: 700 });
      const [name, num] = text.air; if (small) { const y = ground - s * 1.62; Props.rect(c, ax - 31, y - 19, 62, 38, 12, '#E1EDFF', null); Art.text(c, name, ax, y - 8, { size: f, col: '#1B4F99' }); Art.text(c, num, ax, y + 9, { size: f, col: '#1B4F99', w: 700 }); }
      else Art.text(c, `${name} ${num}`, ax, ground - s * 1.5, { size: f, bg: '#E1EDFF', col: '#1B4F99', w: 700 });
      Art.text(c, text.waste, tx + tw * .5, high - (small ? 16 : 26), { size: f, bg: '#FFE4E9', col: '#A32447', w: 700 });
      if (text.stock) Art.text(c, text.stock, bx + bw * .5, by + bh - (small ? 20 : 34), { size: f, bg: '#ffffffe6', w: 700 });
    }, { label: '모노 처리장의 하루. 폭기조, 송풍기, 슬러지 트럭 위에 100칸 판이 걸려 있어요' });

    repaint(board, i => (i < 57 ? BODY : MEAL)); sync();
  };

  Course.add({
    id: 'cod', nav: 'COD 수지', title: '먹은 COD의 행방', topic: '양론과 산소요구량', q: '100을 먹으면 몸이 되는 것은 얼마, 태우는 것은 얼마일까요?', lec: '강의 2강, 5강',
    scenes: [
      { t: '100의 행방', d: '수율과 1.42', mount: hundred },
      { t: '다섯 칸 계산', d: '하루 산소량까지', mount: train },
      { t: '오래 데리고 있으면', d: 'SRT와 관측수율', mount: keep },
    ],
  });
}
