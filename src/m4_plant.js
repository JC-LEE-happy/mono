/* ============================================================
   m4_plant.js  단원 4. 처리장 소장 되기 (앞의 두 장면)
     4-1 물과 모노의 다른 여행   HRT, SRT, 반송
     4-2 러닝머신 위의 모노      정상상태와 유출 농도 S
   ============================================================ */
{
  /* 모노 처리장: 폭기조 3,000 m³, MLSS 2 kg/m³(재고 6,000 kg), 침전 슬러지 8 kg/m³ */
  const V = 3000, MLSS = 2, XR = 8, STOCK = V * MLSS;
  const pathLen = pts => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
  /* 관을 따라 gap 간격으로 알갱이를 흘린다. off 는 지금까지 흐른 거리(px) */
  const flow = (pts, gap, off, draw) => { const len = pathLen(pts); let i = -Math.floor(off / gap); for (let s = off % gap; s < len; s += gap) draw(...Props.along(pts, s / len), i++); };
  const seq = (i, k) => (i * k + .37) % 1;                       // 고르게 흩어진 0~1

  /* ----------------------------------------------------------
     4-1 물과 모노의 다른 여행
     이름표 여행: 물방울 100개와 모노 100마리가 나가는 때는 지수분포를 100등분한 값이다.
       지난 시간을 체류시간으로 나눈 값(hw, hm)이 자기 문턱 E 를 넘으면 나간다. 그래서 도중에 밸브를 돌려도 남은 수가 맞다.
     상자로 세기: 재고 6,000 kg 을 100 kg 상자 60개로 보고 하루에 나가는 만큼씩 묶는다.
     두 보기 모두 '지금 재고' 기준이다. 재고가 며칠에 걸쳐 바뀌는 과정은 4-2에서 다룬다.
     ---------------------------------------------------------- */
  const journey = (root, id) => {
    const N = 100, R = Rng(41);
    let Q = 10000, Qw = 125, open = true, leak = false, view = 'trip', step = Been(id) ? 4 : 0;
    const hrt = () => V / Q, outKg = () => (open ? Qw * XR + (leak ? (Q - Qw) * .01 : 0) : Q * MLSS), srt = () => STOCK / outKg();
    const stay = d => (d < 1 ? `${nf(d * 24, 1)}시간` : `${nf(d, 1)}일`);

    /* ---- 이름표 여행 ---- */
    const tags = kind => R.shuffle(Array.from({ length: N }, (_, i) => i)).map((q, i) => ({ kind, E: -Math.log(1 - (q + .5) / N), a: seq(i, .7549), b: seq(i, .5698), p: R() * TAU, w: R.range(.5, 1.1), rest: R.range(1, 24), at: 'gone', z: 1 }));
    const drops = tags('W'), monos = tags('X'), left = (set, h) => set.reduce((n, m) => n + (m.E > h), 0);
    const trip = { on: false, wait: 0, t: 0, hw: 0, hm: 0 }, pool = { S: CSTR.S(6), X: [CSTR.X(6, { Q: 10000, V, S0: 320 })] };
    const full = () => pool.X[0] / CSTR.X(6, { Q: 10000, V, S0: 320 });                                    // 처음 재고에 대한 지금 모노의 몫
    let rec = null, old = null, redo = 0, seen = 0, drawn = 0;
    const rate = () => (step ? 1.4 : 1) * clamp(.1 + .3 * trip.t, .1, 1.6);   // 화면의 1초에 며칠이 흐르는지. 처음에는 천천히
    const send = (m, pts, next, v) => Object.assign(m, { path: pts, len: pathLen(pts), s: 0, next, v, at: 'move' });
    const put = () => {
      redo = 0; if (!P) return; if (rec?.W.length > 9) old = rec; rec = { W: [[0, N]], M: [[0, N]] }; Object.assign(trip, { on: true, wait: Calm() ? 0 : 1, t: 0, hw: 0, hm: 0 });
      for (const m of [...drops, ...monos]) { const [x, y] = P.inTank(m.a, m.b); Calm() ? m.at = 'tank' : send(m, [[x, -20 - R() * P.h * .7], [x, y]], 'tank', P.h * 1.5); }
    };

    /* ---- 조작부 ---- */
    const cT = Chip('N', ''), cW = Chip('W', '물방울'), cM = Chip('X', '모노'), cK = Chip('X', '재고'), cD = Chip('N', '하루에 나가는 양');
    const say = Say('hungry', ''); let said = null;
    const todo = el('p', { class: 'p4-todo' }), fb = Fb(), fl = Fb(), eq = EqCard('머무는 시간 = 조 안에 있는 양 ÷ 하루에 나가는 양', ['', '']);
    const chart = Chart({ title: '남은 이름표 수', h: 152, x: { min: 0, max: 20, fmt: v => v + '일' }, y: { min: 0, max: 100, ticks: [0, 50, 100], label: '조에 남은 이름표 수' }, tip: false });
    const ruler = Ruler(), plotAt = el('div', { class: 'p4-plot' });
    const sW = Slider({ label: '폐기량', sym: 'Q_w', kind: 'X', unit: 'm³/d', min: 50, max: 400, step: 25, value: Qw }, v => { Qw = v; turn(); });
    const sQ = Slider({ label: '들어오는 하수', sym: 'Q', unit: 'm³/d', min: 5000, max: 20000, step: 500, value: Q }, v => { Q = v; turn(); });
    const bPut = Btn('다시 넣기', put, 'play'), bLock = Btn('반송 잠그기', () => { open = !open; if (!open && step === 2) step = 3; turn(true); });
    const bDay = Btn('하루 보내기', () => { if (!ship) ship = { t: 0 }; }, 'play'), bLeak = Btn('유출수로 새는 것도 세기', () => { const was = srt(); leak = !leak; turn(); if (leak) fl.tip(`유출수에 부유물질(SS)이 10 mg/L만 있어도 하루에 ${nf((Q - Qw) * .01)} kg이 강으로 새요. 이것까지 세면 SRT는 ${nf(was, 1)}일에서 ${nf(srt(), 1)}일로 줄어요.`); if (leak) Show(fl); });
    const seg = Seg([['trip', '이름표 여행'], ['box', '상자로 세기']], view, v => { view = v; open = true; leak = false; ship = null; if (v === 'box' && Q !== 10000) sQ.set(Q = 10000, true); turn(true); }, '무대 보기');
    const pr = Predict(id, {
      q: '지금 물은 7.2시간, 모노는 6.0일을 머물러요. 하루에 뽑아 버리는 슬러지의 부피, 곧 폐기량 Q<sub>w</sub>를 두 배로 늘리면 HRT는 어떻게 될까요?',
      opts: [
        { t: '절반이 된다', why: 'HRT는 V ÷ Q라서 7.2시간 그대로예요. 절반이 되는 것은 SRT예요. 폐기량이 두 배면 6일에서 3일로 줄어요.' },
        { t: '그대로다', ok: true, why: 'HRT는 V ÷ Q라서 Q<sub>w</sub>와 상관없어요. 바뀌는 것은 SRT예요. 폐기량이 두 배면 6일에서 3일로 줄어요.' },
        { t: '두 배가 된다', why: 'HRT는 V ÷ Q라서 7.2시간 그대로예요. 더 버리면 모노의 시간만 짧아져요. 폐기량이 두 배면 SRT가 6일에서 3일로 줄어요.' },
      ], start() { step = 1; turn(); }, see: () => [todo, sW],
    }, [el('div', { class: 'p4-col' }, seg, sW, sQ), eq, el('div', { class: 'p4-col' }, plotAt, ruler, el('div', { class: 'row p4-act' }, bPut, bLock, bDay, bLeak), fl)]);
    const tale = el('p', { class: 'lead', html: wj('물방울 100개와 모노 100마리에게 이름표를 달았어요. 함께 넣으면 누가 더 오래 남아 있을까요?') });
    const bGo = Btn('함께 넣기', () => { if (seen) return next(); put(); sync(); bGo.hidden = true; }, 'go play');
    const intro = el('div', { class: 'rest p4-intro' }, el('div', { class: 'p4-col' }, el('h2', { text: '물과 모노를 함께 넣어 보세요' }), tale, el('div', { class: 'row' }, bGo)), chart);
    const next = () => { intro.hidden = true; pr.root.hidden = false; plotAt.append(chart.root); };

    const TODO = ['', '폐기량을 두 배인 250 m³/d까지 올려 보세요.', '이번에는 반송을 잠가 보세요.', '<b>상자로 세기</b>를 눌러 보세요.', '마음대로 바꿔 보세요. 아래에 모노의 착각이 있어요.'];
    const sync = () => {
      const T = srt(), H = hrt(), box = view === 'box';
      if (step === 1 && Qw >= 250) { pr.reveal(); step = 2; if (pr.pick == null) fb.tip('HRT는 V ÷ Q라서 7.2시간 그대로예요. 바뀐 것은 SRT예요. 폐기량이 두 배면 6일에서 3일로 줄어요.'); }
      if (step === 3 && box && Math.abs(T - 10) < .05) { step = 4; fb.ok('<b>맞았어요.</b> 하루에 여섯 상자, 600 kg만 버리면 6,000 ÷ 600 = 10일이에요. 덜 버릴수록 모노가 오래 머물러요.'); }
      eq.set(`HRT = {V | Q} = {[N:3,000 m³] | [N:${nf(Q)} m³/d]} = [R:${nf(H, 2)} d] = [R:${nf(H * 24, 1)} h]`,
        open ? `SRT = {V·X | Q_w·X_r${leak ? ' + Q_e·X_e' : ''}} = {[X:6,000 kg] | [X:${nf(Qw * XR)}${leak ? ` + ${nf((Q - Qw) * .01)}` : ''} kg/d]} = [R:${nf(T, 1)} d]` : `SRT = {V·X | Q·X} = ${STOCK * full() < 10 ? '{V | Q}' : `{[X:${nf(STOCK * full())} kg] | [X:${nf(outKg() * full())} kg/d]}`} = [R:${nf(T, 2)} d]`);
      ruler.set(H, T); todo.innerHTML = step === 3 && box ? '폐기량을 조절해서 SRT를 10일로 맞춰 보세요.' : TODO[step]; todo.hidden = !step; sc.below.hidden = !step; sc.chips.hidden = !step && !rec;
      for (const [n, on] of [[seg, step > 2], [sW, open], [sQ, !box && step > 3], [bPut, !box], [bLock, !box && step > 1], [chart, !box], [cT, !box], [cW, !box], [cM, !box], [ruler, box], [bDay, box], [bLeak, box && step > 3], [cK, box], [cD, box]]) (n.root || n).hidden = !on;
      bLock.textContent = open ? '반송 잠그기' : '반송 열기'; bLeak.setAttribute('aria-pressed', String(leak)); bLeak.classList.toggle('dark', leak); bLock.classList.toggle('dark', !open);
      seg.set(view);
      [[sW.root, step === 1 || (step === 3 && box)], [bLock, step === 2], [seg.root, step === 3 && !box]].forEach(([n, on]) => n.classList.toggle('p4-hot', on));
      cK.set('60상자'); cD.set(`${nf(perDay())}상자`);
      if (said !== open) { said = open; say.set(open ? 'hungry' : 'wow', open ? '하수 속 먹이는 320 mg/L지만, 조에 닿으면 넓게 퍼지고 식구들이 곧바로 먹어 치워요. 그래서 내가 만나는 먹이는 320이 아니라 <b>1.1\u00a0mg/L</b>예요.' : '반송이 잠기니 가라앉은 모노가 돌아오지 못해요. 먹을 모노가 모자라서 물에 남는 먹이가 늘어요.'); }
    };
    /* 조작이 바뀌면 숫자는 바로, 이름표 여행은 손을 뗀 뒤 다시 시작한다. moved 는 보기나 반송을 바꾼 때 */
    const turn = moved => {
      fl.off(); const ask = $('.pred', pr.root), H = hrt(), mix = { Q, V, S0: 320 };
      if (step > 1 && (moved || !open)) {
        ask.hidden = step > 2 || !open; fb.off();
        if (!open) fb.tip(`모노도 물처럼 ${stay(H)}만 머물러요. ` + (CSTR.S(H) < 320 ? `모노(MLSS)는 2,000에서 ${nf(MLSS * 1000 * CSTR.X(H, mix) / CSTR.X(6, { Q: 10000, V, S0: 320 }))} mg/L로 줄고, 먹이는 1.1에서 ${nf(CSTR.S(H))} mg/L로 늘어요.` : '자라기 전에 쓸려 나가서 모노가 사라지고, 먹이는 320 mg/L 그대로 남아요.'));
        else if (view === 'box') fb.tip('슬러지 6,000 kg을 100 kg씩 상자 60개로 나눴어요. 같은 숫자는 같은 날 나가는 묶음이라, 묶음이 몇 개인지가 곧 SRT예요.');
      }
      if (step === 4 && !moved && open && !fb.root.classList.contains('ok')) fb.off();
      const won = step; sync(); if (moved && step > 1 || step !== won) { const hot = $('.p4-hot', pr.root); hot ? ShowTo(todo, hot) : Show(fb); } if (view === 'trip' && step) redo = .5;
    };

    const sc = Scene(root, {
      side: false, h: 388, hd: 'clamp(300px, calc(100vh - 424px), 620px)', chips: [cT, cW, cM, cK, cD], panel: [intro, todo, fb, pr],
      below: [el('div', { class: 'cols' }, el('div', { class: 'stack' }, say,
        More('HRT에 반송을 넣지 않는 까닭', '<p>HRT는 하수가 들어와서 나갈 때까지 머무는 평균 시간이라 V ÷ Q로 정해요.</p><p>반송되는 물이 하루 3,333 m³예요. 이것까지 더하면 폭기조를 한 번 지나는 시간은 3,000 ÷ 13,333 = 0.225일, 곧 5.4시간이에요. 네 방울 가운데 한 방울은 반송관으로 되돌아와 평균 1.3번을 지나니 합하면 다시 7.2시간이에요. 모노는 평균 27번을 돌아요.</p>'),
        More('유출수로 새는 모노까지 세면', '<p>침전지를 넘어 강으로 나가는 부유물질(SS)을 10 mg/L로 잡으면 하루에 99 kg, 한 상자쯤이 새요. 분모에 더하면 SRT는 6.0일에서 5.5일로 줄어요.</p><p>시험에서 유출 SS를 주면 SRT = V·X ÷ (Q<sub>w</sub>·X<sub>r</sub> + Q<sub>e</sub>·X<sub>e</sub>)로 풀어요. V에는 보통 폭기조만 넣어요.</p>'),
        More('비유는 여기까지', '<p>상자는 며칠치인지 세는 그림이에요. 진짜 폭기조는 잘 섞여 있어서 먼저 들어온 모노가 먼저 나가지 않아요. 나가는 날은 이름표 여행처럼 제각각이에요.</p><p>모노는 여행하는 동안 둘로 나뉘기도 해요. 여기서는 그 가운데 한 마리만 이름표를 이어받는다고 보았어요.</p><p>폐기량을 바꾸면 재고와 먹이도 며칠에 걸쳐 바뀌어요. 이 장면은 지금 재고로 계산해서 먹이도 1.1 mg/L에 멈춰 있어요. SRT를 3일로 계속 두면 먹이는 1.9 mg/L까지 올라가요. 다음 장면에서 볼 수 있어요.</p>')),
        Fix(id, {
          say: 'SRT가 6일이면 6일째에 다 같이 나가는 거지?',
          opts: [
            { t: '맞는 말이에요. 6일이 되면 모두 한꺼번에 나가요.', why: '이름표를 세어 보면 6일이 지나도 100마리 중 37마리가 남아 있어요.' },
            { t: '6일은 평균이에요. 먼저 나가는 모노도 있고 오래 남는 모노도 있어요.', ok: true, why: '6일이 지나도 100마리 중 37마리, 12일이 지나도 14마리가 남아 있어요.' },
            { t: '반송이 있으니 한 번 들어온 모노는 나가지 않아요.', why: '돌아오는 모노 가운데 일부가 날마다 폐기돼요. 평균 27번쯤 돌고 나면 나가요.' },
          ],
          key: '물은 7시간, 모노는 6일. 반송이 둘의 시간을 갈라놓아요.', sub: 'HRT = V ÷ Q, SRT(슬러지 일령) = 재고 ÷ 하루에 나가는 양',
        })), Drill('hrt', 'srt', 'qw', 'srt-xe', 'v-srt')],
    });
    sc.wrap.classList.add('stick', 'p4-way');

    /* ---- 무대 1. 처리장 단면 ---- */
    let P = null, im = null, yard = null, size = '', way = {}, bin = null, bank = 0;
    const spr = [1, 2, 3, 4].map(k => { const cv = document.createElement('canvas'); cv.width = cv.height = 120; const c = cv.getContext('2d'); c.scale(2, 2); Art.floc(c, 30, 30, 22, k, { mood: 'hungry' }); return cv; });
    const build = g => {
      const wide = g.w * .86 >= 620; P = Props.plant(wide ? g.w * .86 : Math.min(619, g.w * .93), g.h, { full: g.w }); im = P.still(g); yard = null;
      const { u, gy, clar: C, pipes: p } = P, b = im.getContext('2d'); bank = C.x + C.r + 52 * u;
      way = { river: [...p.tr, [C.x + C.r * .6, C.sf + 16 * u], p.ef[0], [wide ? bank + 30 * u : g.w + 24, p.ef[0][1]]], loop: [...p.tr, [C.x, C.ys], ...p.re], waste: [...p.tr, [C.x, C.ys], [C.x, C.y1 - 4], ...p.wa] };
      bin = null; if (!wide) return;
      /* 강과 폐슬러지 저류조 */
      const deep = gy + 92 * u, gr = b.createLinearGradient(0, gy, 0, deep); gr.addColorStop(0, '#7CCBE0'); gr.addColorStop(1, '#2F8CA3');
      b.beginPath(); b.moveTo(bank, gy + 2); b.quadraticCurveTo(bank + 16 * u, deep, bank + 84 * u, deep); b.lineTo(g.w + 4, deep); b.lineTo(g.w + 4, gy + 2); b.closePath(); b.fillStyle = gr; b.fill(); b.strokeStyle = LINE; b.lineWidth = 2.5; b.stroke();
      const x = p.wa[1][0] - 26 * u, w = Math.min(170 * u, g.w - x - 16), y = P.reY - 74 * u, h = 92 * u; bin = { x, y, w, h };
      Props.rect(b, x, y, w, h, [4, 4, 12, 12], '#DCE9E8'); Props.rect(b, x + 8, y + 5, w - 16, h - 13, [2, 2, 8, 8], '#0B4752', LINE, 2);
    };
    const spot = (m, t) => { const [x, y] = P.inTank(m.a, m.b); return [x + Math.sin(t * m.w + m.p) * 6 * P.u, y + Math.cos(t * m.w * .8 + m.p) * 5 * P.u]; };
    const plant = g => {
      const { c, dt } = g, t = g.calm ? 1 : g.t, { u, tank: T, clar: C, pipes: p } = P, d = 330 * u, S = pool.S;
      c.drawImage(im, 0, 0, g.w, g.h); P.fan(c, t);
      /* 하수의 먹이: 관 속에서는 빽빽하고 조에 닿으면 번진다 */
      const inn = p.in[1], gr = c.createRadialGradient(inn[0], inn[1], 0, inn[0], inn[1], 120 * u); gr.addColorStop(0, '#FFC233B8'); gr.addColorStop(.35, '#FFC23340'); gr.addColorStop(1, '#FFC23300');
      flow(p.in, 11 * u, t * 34 * u * Q / 10000, (x, y, i) => Art.food(c, x, y + (Math.abs(i) % 3 - 1) * 5.5 * u, 4.4 * u, i));
      P.clipTank(c, () => {
        P.surface(c, t); P.bubbles(g, .55);
        for (let i = 0; i < 22 * full(); i++) { const [x, y] = spot({ a: seq(i, .618), b: seq(i, .29), p: i, w: .5 }, t), r = (P.nar ? 26 : 46 * u) * (.75 + i % 3 * .2); c.globalAlpha = .72; c.drawImage(spr[i % 4], x - r / 2, y - r / 2, r, r); } c.globalAlpha = 1;
        c.fillStyle = gr; c.fillRect(inn[0], inn[1] - 130 * u, 130 * u, 260 * u);
        for (let i = 0; i < 12; i++) { const k = (seq(i, .618) + t * .42) % 1, an = (seq(i, .41) - .5) * 2.4; Art.food(c, inn[0] + Math.cos(an) * k * 104 * u, inn[1] + Math.sin(an) * k * 104 * u, 4.4 * u * (1 - k * .7), i + t, (1 - k) ** 1.3); }
        for (let i = 0, n = clamp(S * 1.7, 2, 110); i < n; i++) { const [x, y] = spot({ a: seq(i + 300, .7549), b: seq(i + 300, .5698), p: i * 2, w: .7 }, t); Art.food(c, x, y, 3.6 * u + .6, i, .9); }
      });
      P.blanket(c, open ? .2 : .06, t); P.rake(c, t);
      const mud = (x, y, i) => { c.beginPath(); c.arc(x, y + (Math.abs(i) % 3 - 1) * 3.4 * u, (2.6 + Math.abs(i) % 2) * u, 0, TAU); c.fill(); }; c.fillStyle = '#E2AE97';
      if (open) flow(p.re, 9 * u, t * 80 * u, mud); flow(p.wa, open ? lerp(30, 6, Qw / 400) * u : 5 * u, t * 60 * u, mud);
      if (bin) { c.fillStyle = '#A9674F'; const k = clamp((N - left(monos, trip.hm)) / N, 0, 1) * .62 + .16, h = (bin.h - 13) * k; c.beginPath(); c.roundRect(bin.x + 9, bin.y + bin.h - 9 - h, bin.w - 18, h, [0, 0, 7, 7]); c.fill(); }
      /* 이름표 달린 물방울과 모노 */
      const L = P.nar ? 15.5 : 29 * u, busy = S / (KIN.Ks + S);
      const each = (set, draw, gone) => set.forEach((m, i) => {
        if (m.at === 'tank') {
          if (gone(m)) { if (g.calm) { m.at = 'gone'; return; } send(m, [spot(m, t), ...(m.kind === 'W' ? way.river : way.waste)], 'gone', d * 1.25); }
          else if (m.kind === 'X' && open && !g.calm && (m.rest -= dt) < 0) { m.rest = R.range(9, 34); if (!trip.on || (m.E - trip.hm) * srt() / rate() > 7) send(m, [spot(m, t), ...way.loop, spot(m, t)], 'tank', d); }
        } else if (m.at === 'move' && (m.s += m.v * dt) >= m.len) m.at = m.next;
        if (m.at === 'gone') return;
        const [x, y] = m.at === 'tank' ? spot(m, t) : Props.along(m.path, m.s / m.len), pour = m.at === 'move' && m.path.length === 2;
        m.z += ((m.at === 'tank' || pour ? 1 : .72) - m.z) * Math.min(1, dt * 6); m.back = m.at === 'move' ? x < m.x - .4 : i % 3 === 1; m.x = x; draw(m, x, y, pour, i);
      });
      each(drops, (m, x, y) => Art.drop(c, x, y, L * .3 * m.z), m => m.E <= trip.hw);
      each(monos, (m, x, y, pour) => {
        const l = L * m.z; Art.crowd(c, x, y, l, { a: m.back ? Math.PI - .1 : .1, mood: pour ? 'wow' : m.at === 'move' ? 'sleep' : m.p / TAU < busy ? 'chew' : 'hungry' });
        c.fillStyle = '#fff'; c.strokeStyle = '#8F1F3C'; c.lineWidth = 1; c.beginPath(); c.roundRect(x - l * (m.back ? -.08 : .36), y - l * .02, l * .28, l * .2, 2); c.fill(); c.stroke();
      }, m => m.E <= trip.hm);
      if (bank < g.w) { const n = Math.min(26, N - left(drops, trip.hw)), W = g.w - bank - 20 * u; if (n && rec) for (let i = 0; i < n; i++) { const k = (seq(i, .618) + t * .06) % 1; Art.drop(c, bank + 28 * u + k * W, P.gy + (22 + i % 3 * 20) * u + Math.sin(t * 2 + i) * 2, L * .3, { alpha: Math.min(1, k * 8) }); } }
      Props.valve(c, ...P.valve.re, 11 * u, open ? 1 : 0, open ? '#FFC233' : '#E2543C'); Props.valve(c, ...P.valve.wa, 11 * u, open ? .15 + .85 * Qw / 400 : 1);
      label(g);
    };
    const label = g => {
      const { c } = g, { u, tank: T, clar: C, valve: v } = P, z = P.nar ? 13 : 14, o = { bg: '#fff', size: z };
      Art.text(c, `폭기조 먹이 ${nf(pool.S, pool.S < 10 ? 1 : 0)} mg/L`, (T.x0 + T.x1) / 2, T.sf + (P.nar ? 14 : 16), o);
      if (!open) Art.text(c, `모노(MLSS) ${nf(MLSS * 1000 * full())} mg/L`, (T.x0 + T.x1) / 2, T.sf + (P.nar ? 40 : 46), o);
      Art.text(c, '침전지', C.x, C.sf + (P.nar ? 14 : 16), o);
      Art.text(c, open ? '반송' : '반송 잠김', v.re[0] + (P.nar ? 34 : 24 * u + 18), v.re[1] - (P.nar ? 0 : 0), { ...o, align: 'left' });
      if (P.nar) Art.text(c, '폐기', C.x + C.r, v.wa[1] - 22, o); else { Art.text(c, '유입 320 mg/L', Math.max(124, T.x0 - 12 * u), P.gy + 82 * u, { ...o, align: 'right' }); Art.text(c, '강', g.w - 40 * u, P.gy + 74 * u, o); Art.text(c, '폐슬러지', bin.x + bin.w / 2, bin.y + 18 * u, o); }
    };

    /* ---- 무대 2. 상자로 세기 ---- */
    let ship = null, Y = null;                                    // ship 하루가 지나는 중
    const boxes = () => Math.round(Qw * XR / 100), leaks = () => (leak ? Math.round((Q - Qw) * .01 / 100) : 0), perDay = () => boxes() + leaks();
    const yardOf = g => {
      const nar = g.w < 700, low = nar && g.h < 380, row = low ? 15 : 10, s = low ? 18 : nar ? 24 : clamp(Math.min(g.h / 10.4, g.w / 22.5), 28, 48), q = s + (low ? 2.5 : nar ? 3 : 4), road = g.h - (nar ? 14 : 34), yb = low ? Math.min(200, g.h - 88) : nar ? 268 : road - 12, x0 = nar ? g.w / 2 - q * row / 2 + 2 : g.w * .22, rest = g.w - x0 - q * 10, m = nar ? 11.5 : Math.min(s * .62, rest * .84 / 12);
      Y = { nar, low, row, s, q, road, yb, x0, m, tx: nar ? 190 : x0 + q * 10 + rest * .14, x1: x0 + q * 10, w: g.w, h: g.h };
      const wide = q * row, deep = q * 60 / row;
      yard = document.createElement('canvas'); yard.width = g.w * g.dpr; yard.height = g.h * g.dpr; const c = yard.getContext('2d'); c.scale(g.dpr, g.dpr);
      const base = road - (nar ? 0 : 8); let gr = c.createLinearGradient(0, 0, 0, base); gr.addColorStop(0, '#8FD8D6'); gr.addColorStop(1, '#D9F3EC'); c.fillStyle = gr; c.fillRect(0, 0, g.w, g.h);
      c.fillStyle = '#83CDB8'; c.beginPath(); c.moveTo(0, base); for (let x = 0; x <= g.w + 8; x += 8) c.lineTo(x, base - g.h * .16 + Math.sin(x * .006 + 2) * 18 + Math.sin(x * .017) * 7); c.lineTo(g.w, base); c.fill();
      if (!nar) for (const [x, k] of [[.025, .8], [.195, .62], [.6, .7], [.9, 1], [.955, .74], [.99, 1.15]]) { const X = x * g.w, z = 46 * k; c.fillStyle = '#7C5A48'; c.fillRect(X - 4 * k, base - z * 1.5, 8 * k, z * 1.5); for (const [a, b, r, f] of [[-.45, 1.55, .55, '#4BA586'], [.45, 1.6, .5, '#4BA586'], [0, 2.05, .68, '#5DB997']]) { c.fillStyle = f; c.beginPath(); c.arc(X + a * z, base - b * z, r * z, 0, TAU); c.fill(); } }
      c.fillStyle = '#57B28F'; c.fillRect(0, base - 6, g.w, 16); c.fillStyle = '#0E5560'; c.fillRect(0, base + 8, g.w, g.h);
      const top = yb - deep - (nar ? 18 : 26);
      Props.rect(c, x0 - 18, top - 10, wide + 32, yb - top + 24, [0, 0, 12, 12], '#DCE9E8');
      c.save(); c.beginPath(); c.roundRect(x0 - 8, top - 12, wide + 12, yb - top + 15, [0, 0, 8, 8]); c.clip(); c.fillStyle = '#CDEDEA'; c.fillRect(0, top - 12, g.w, 30); gr = c.createLinearGradient(0, top, 0, yb); gr.addColorStop(0, '#38A7A6'); gr.addColorStop(1, '#0D5662'); c.fillStyle = gr; c.fillRect(0, top + 4, g.w, yb); c.restore();
      c.strokeStyle = LINE; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x0 - 8, top - 10); c.lineTo(x0 - 8, yb - 5); c.quadraticCurveTo(x0 - 8, yb + 3, x0, yb + 3); c.lineTo(x0 + wide - 4, yb + 3); c.quadraticCurveTo(x0 + wide + 4, yb + 3, x0 + wide + 4, yb - 5); c.lineTo(x0 + wide + 4, top - 10); c.stroke();
    };
    /* 100 kg 상자. day 는 며칠째에 나갈 묶음인지 */
    const crate = (c, x, y, s, day, wet) => {
      Props.rect(c, x, y, s, s, s * .16, wet ? '#A7E3E6' : day === 1 ? '#F5748E' : day % 2 ? '#FFB3C0' : '#FFD9E0', LINE, s > 30 ? 2 : 1.4);
      if (s > 16) { c.strokeStyle = '#0B2F3533'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x + s * .12, y + s * .26); c.lineTo(x + s * .88, y + s * .26); c.stroke(); Art.text(c, day, x + s / 2, y + s * .6, { size: s > 30 ? 17 : 13, col: PAL.ink, w: 700 }); }
    };
    const truck = (c, x, y, m, n) => {
      const w = m * 8 + 8, r = m * .72, fl = y - r * 1.5;
      for (let i = 0; i < n; i++) crate(c, x + 4 + (i % 8) * m, fl - (Math.floor(i / 8) + 1) * m, m, 1);
      Props.rect(c, x + w + 3, fl - m * 3.5, m * 3.1, m * 3.5 + r * .7, [m * .5, m * 1.1, 4, 4], '#2AA5A5'); Props.rect(c, x + w + 3 + m * .75, fl - m * 2.9, m * 1.9, m * 1.55, [3, m * .7, 3, 3], '#D9F3F5', LINE, 2); Art.mono(c, x + w + 3 + m * 1.62, fl - m * 2.05, m * 1.5, { mood: 'boss', tail: false });
      Props.rect(c, x - 2, fl, w + 5, r * .7, 3, '#0F6B76');
      for (const k of [1.2, 3, 9.7]) { c.beginPath(); c.arc(x + k * m, y - r, r, 0, TAU); c.fillStyle = '#26343A'; c.fill(); c.strokeStyle = LINE; c.lineWidth = 2; c.stroke(); c.beginPath(); c.arc(x + k * m, y - r, r * .4, 0, TAU); c.fillStyle = '#DCE9E8'; c.fill(); }
      return fl;
    };
    const yardDraw = g => {
      if (!yard) yardOf(g); const { c, dt } = g, { s, q, m, nar, low, row } = Y, n = boxes(), e = leaks(), per = n + e, at = i => [Y.x0 + (i % row) * q, Y.yb - (Math.floor(i / row) + 1) * q];
      c.drawImage(yard, 0, 0, g.w, g.h);
      let A = 0, B = 0, D = 0; if (ship) { ship.t += g.calm ? 9 : dt; A = clamp(ship.t / .8, 0, 1); B = clamp((ship.t - .85) / .75, 0, 1); D = clamp((ship.t - 1.65) / .5, 0, 1); if (D >= 1) { ship = null; A = B = D = 0; } }
      const off = B && !D ? ease(B) ** 1.6 * (g.w - Y.tx + 30) : D ? (1 - ease(D)) * (g.w - Y.tx + 30) : 0, fl = truck(c, Y.tx + off, Y.road, m, B && !D ? n : 0);
      for (let i = 59; i >= 0; i--) {
        const day = Math.floor(i / per) + 1, wet = i % per >= n; let [x, y] = at(i), z = s;
        if (B) { const f = i + per; if (f < 60) { const [a, b] = at(f); x = lerp(a, x, ease(B)); y = lerp(b, y, ease(B)); } else y = lerp(-s - (i % row) * 9, y, ease(clamp(B * 1.5 - (i % row) * .04, 0, 1))); }
        else if (A && i < per) {
          const k = ease(clamp(A * 1.7 - i / per * .7, 0, 1)), a = i < n ? [Y.tx + 4 + (i % 8) * m, fl - (Math.floor(i / 8) + 1) * m] : [g.w + 10, Y.yb - q * 6.4]; x = lerp(x, a[0], k); y = lerp(y, a[1], k) - Math.sin(k * Math.PI) * s * 1.2; z = i < n ? lerp(s, m, k) : s * .8;
        }
        if (x < g.w) crate(c, x, y, z, day, wet);
      }
      if (B) Art.text(c, `새로 자란 ${per}상자`, Y.x0 + q * (nar ? row / 2 : 7.6), low ? Y.yb - q * 4 - 22 : nar ? 84 : Y.yb - q * 6 - 44, { bg: '#fff', size: 14 });
      const T = srt(), big = `${nf(T, 1)}일치`;
      if (!nar) Art.mono(c, Y.x0 / 2 - 8, Y.road - 44, 78, { mood: 'boss', t: g.calm ? 1 : g.t, a: -.05 });
      if (nar) { Art.text(c, `${big}`, 96, Y.road - (low ? 34 : 40), { size: low ? 27 : 32, disp: 1, w: 400, col: PAL.ink }); Art.text(c, `재고 60 ÷ 하루 ${per}`, 96, Y.road - (low ? 9 : 12), { size: 14, col: PAL.ink }); }
      else { const x = Y.x0 / 2 - 8, y = Y.yb - q * 3.6; Art.text(c, '재고 60상자', x, y - 46, { size: 17, col: PAL.ink }); Art.text(c, `하루 ${per}상자`, x, y - 18, { size: 17, col: PAL.ink }); Art.text(c, big, x, y + 26, { size: Math.min(40, (Y.x0 - 34) / 3.8), disp: 1, w: 400, col: PAL.ink }); Art.text(c, '한 상자 100 kg', Y.tx + m * 5.6 + off, Y.road - m * 4.6 - 22, { bg: '#fff', size: 14 }); if (e) Art.text(c, `강으로 새는 ${e}상자`, Y.x1 + 38, Y.yb - q * 6.1, { bg: '#fff', size: 14, align: 'left' }); }
    };

    /* ---- 시계 ---- */
    Stage(sc.stagebox, g => {
      const k = g.w + 'x' + g.h; if (k !== size) { size = k; build(g); for (const m of [...drops, ...monos]) if (m.at === 'move') m.at = m.next; if (step === 4 && !rec) put(); }
      if (view === 'box') return yardDraw(g);
      if (redo > 0 && (redo -= g.dt) <= 0) put();
      chemoStep(pool, [KIN], open ? { S0: 320, hrt: .3, srt: 6 } : { S0: 320, hrt: hrt(), srt: hrt() }, Math.min(.2, open ? g.dt * 5 : redo > 0 || (trip.on && trip.wait > 0) ? 0 : g.dt * (trip.on ? rate() : 1.4)));
      pool.X[0] = Math.max(.4, pool.X[0]);                       // 하수에 섞여 들어오는 아주 적은 모노. 유량을 되돌리면 다시 자란다
      if (trip.on && redo <= 0) {                                  // 조작을 바꾼 뒤 다시 넣기 전까지는 지난 여행의 기록을 멈춘다
        if (trip.wait > 0) trip.wait -= g.dt; else { const d = g.dt * rate(); trip.t += d; trip.hw += d / hrt(); trip.hm += d / srt(); }
        const a = left(drops, trip.hw), b = left(monos, trip.hm), l = rec.W[rec.W.length - 1];
        if (trip.t - l[0] > .06) { rec.W.push([trip.t, a]); rec.M.push([trip.t, b]); }
        cT.set(trip.t < 1 ? `${nf(trip.t * 24)}시간 뒤` : `${nf(trip.t, 1)}일 뒤`); cW.set(`${a}개`); cM.set(`${b}마리`);
        if ((drawn += g.dt) > .12) { drawn = 0; plot(); if (!open) sync(); }
        if (!step) story(a, b);
        if (trip.t >= 20 || (open && trip.t > 2 && !a && !b)) { trip.on = false; plot(); }
      }
      plant(g);
    }, { label: '물방울과 모노가 폭기조와 침전지를 도는 처리장 단면' });
    const plot = () => {
      const H = hrt(), T = srt(), same = Math.abs(H - T) < .01, p = [];
      /* 평균에 닿으면 곡선 위에 표시하고, 이름은 늘 비어 있는 오른쪽 위에 적는다 */
      for (const [v, kind, name, y] of [[H, 'A', '물', 91], [T, 'X', '모노', 65]]) if (trip.t >= v) p.push({ x: v, y: 37, kind, hollow: true }, { x: 10.4, y, kind, hollow: true, pos: 'r', label: `${name} 평균 ${stay(v)}` });
      chart.live({ series: [...(old ? [{ data: old.W, kind: 'A', o: .25 }, { data: old.M, kind: 'X', o: .3 }] : []), { data: rec.W, kind: 'A' }, { data: rec.M, kind: 'X', dash: same ? '7 7' : null }], points: p });
    };
    const story = (a, b) => {
      const k = trip.t >= 6.6 ? 4 : trip.t >= 1.6 ? 3 : trip.t >= .3 ? 2 : 1; if (k === seen) return; seen = k;
      tale.innerHTML = wj(['', '물과 모노가 함께 섞여 있어요.', '7.2시간이 지났어요. 물방울은 벌써 37개만 남았어요.', '물은 거의 다 강으로 나갔어요. 모노는 침전지에서 가라앉아 반송관으로 되돌아와요.', '6일이 지나자 모노도 37마리가 남았어요. 완전히 섞이는 조에서는 37%가 남는 이때가 <b>평균 체류시간</b>이에요. 오래 남는 모노가 평균을 늘려서 절반이 나간 때보다 늦어요. 물은 HRT(수리학적 체류시간) 7.2시간, 모노는 SRT(고형물 체류시간, θ<sub>c</sub>) 6.0일이에요.'][k]);
      if (k === 4) { bGo.textContent = '폐기량을 바꿔 보기'; bGo.hidden = false; const at = tale.getBoundingClientRect(); if (at.bottom > 0 && at.top < innerHeight) ShowTo(tale, bGo); }
    };
    pr.root.hidden = true; if (step) next(); sync();
  };

  /* SRT 눈금자. 물(HRT)과 모노(SRT)의 자리를 같은 로그 눈금 위에 놓는다 */
  const Ruler = () => {
    const pct = v => 100 * Math.log(clamp(v, .1, 40) / .1) / Math.log(400), R = [[3, 6, '표준 활성슬러지 3~6일'], [5, 15, '호기성 활성슬러지 5~15일'], [20, 40, '장기포기 20~40일']];
    const rows = R.map(([a, b, t]) => el('div', { class: 'rg' }, el('span', { text: t, style: { right: 101.5 - pct(a) + '%' } }), el('i', { style: { left: pct(a) + '%', width: pct(b) - pct(a) + '%' } })));
    const pins = ['W', 'X'].map(k => el('div', { class: 'pin ' + k }, el('b')));
    const root = el('div', { class: 'p4-ruler' }, rows, el('div', { class: 'ax' }, [.1, .3, 1, 3, 10, 40].map(v => el('span', { text: v + '일', style: { left: pct(v) + '%' } }))), pins);
    return { root, set(h, s) { pins.forEach((p, i) => { p.style.left = pct([h, s][i]) + '%'; p.firstChild.textContent = i ? `모노 ${nf(s, 1)}일` : `물 ${nf(h * 24, 1)}시간`; }); rows.forEach((r, i) => r.classList.toggle('on', s >= R[i][0] - .05 && s <= R[i][1] + .05)); } };
  };

  /* ----------------------------------------------------------
     4-2 러닝머신 위의 모노
     벨트 = 1/SRT(하루에 버려지는 몫), 발 = μ − b(하루에 자라는 몫). d(ln X)/dt = 발 − 벨트 이므로
     벨트 위의 자리를 ln X 로 잡으면, 발이 빠르면 앞으로 가고 벨트가 빠르면 뒤로 밀리는 것이 식 그대로다.
     화면의 빠르기는 벨트와 발에 같은 함수(제곱근)를 써서, 두 값이 같을 때 디딘 발이 벨트에 붙어 간다.
     ---------------------------------------------------------- */
  const BASE = CSTR.X(6, { Q: 10000, V, S0: 320 });
  const HEAP = [4, 5, 6, 7, 8, 9, 8, 7, 6, 5, 4, 3, 2, 1];          // 밥그릇에 쌓이는 먹이의 줄 폭
  const pace = v => 300 * Math.sqrt(Math.max(0, v));
  /* 달리는 모노. y 는 벨트 면, ph 는 걸음(1 이 한 바퀴) */
  const runner = (c, x, y, L, ph, o = {}) => {
    const s = L * .28, hip = y - L * .36, up = Math.abs(Math.sin(ph * TAU)) * L * .035, sk = SKIN[o.mood === 'starve' ? 'thin' : 'mono'];
    const leg = (p, far) => {
      p -= Math.floor(p); const st = p < .5, fx = x + (st ? lerp(s, -s, p * 2) : lerp(-s, s, ease(p * 2 - 1))), fy = y - L * .055 - (st ? 0 : Math.sin((p - .5) * TAU) * L * .15), hx = x + (far ? .05 : -.03) * L;
      c.lineCap = 'round'; for (const [w, col] of [[.115, sk.ln], [.07, far ? sk.lo : sk.b]]) { c.strokeStyle = col; c.lineWidth = L * w; c.beginPath(); c.moveTo(hx, hip - L * .06); c.quadraticCurveTo((hx + fx) / 2 + L * .1, (hip + fy) / 2, fx, fy - L * .03); c.stroke(); }
      c.save(); c.translate(fx, fy); c.rotate(st ? 0 : .5 * Math.sin((p - .5) * TAU)); Props.rect(c, -L * .075, -L * .045, L * .2, L * .1, [L * .03, L * .06, L * .02, L * .02], far ? '#CFE0DF' : '#fff', LINE, Math.max(1.2, L * .02)); c.fillStyle = '#2AA5A5'; c.fillRect(-L * .06, L * .022, L * .17, L * .026); c.restore();
    };
    c.save(); if (o.alpha != null) c.globalAlpha *= o.alpha; leg(ph + .5, true); leg(ph, false); c.restore();
    Art.mono(c, x, hip - L * .17 - up, L, { a: -.05, ...o });
  };

  const tread = (root, id) => {
    const b = KIN.b, HRT = .3, mix = () => ({ Q: 10000, V, S0 });
    let S0 = 320, T = 6, step = Been(id) ? 4 : 0, day = 0, calmDown = true, told = '', hold = false, idle = 0;   // calmDown 제자리를 찾았는가, hold 20일째에 멈춰 두었는가
    const st = { S: CSTR.S(6), X: [BASE] }, foot = () => monod(st.S) - b;
    /* 이 벨트 빠르기에서 자리 잡을 S 와 X. 들어오는 먹이가 가득해도 못 따라가면 워시아웃 */
    const goal = () => { const S = CSTR.S(T); return S < S0 ? { S, X: CSTR.X(T, mix()) } : { S: S0, X: 0, out: true }; };

    /* 밸브나 COD를 바꾸면 그때부터 날짜와 기록을 새로 센다 */
    const begin = () => { calmDown = hold = false; day = idle = 0; rec.length = 0; rec.push([0, st.S]); };

    /* ---- 조작부 ---- */
    const cS = Chip('S', '남은 먹이 S', 'mg/L'), cX = Chip('X', '모노 X', 'mg/L'), cD = Chip('N', ''); { const n = $('span', cS.root); n.innerHTML = n.innerHTML.replace('남은 ', '<i class="more">남은 </i>'); }
    const todo = el('p', { class: 'p4-todo' }), fb = Fb();
    const chart = Chart({ title: 'Monod 곡선과 벨트가 만나는 점', h: 194, x: { min: 0, max: 6, label: '남은 먹이 S (mg/L)', short: 'S' }, y: { min: 0, max: 1.5, label: '비성장률 μ (d⁻¹)' }, tip: false });
    const line = Eqn(''), tidy = v => (v >= 10 ? Math.round(v) : v >= 1 ? Math.round(v * 10) / 10 : Math.round(v * 100) / 100), days = v => nf(v, v >= 10 ? 0 : v >= 1 ? 1 : 2);
    const sT = Slider({ label: '벨트 조절', sym: 'SRT', kind: 'X', unit: '일', min: .2, max: 30, step: .01, scale: 'log', value: T, fmt: v => days(tidy(v)) }, v => { T = tidy(v); begin(); fb.off(); sync(); });
    const nudge = d => sT.set(clamp(tidy(T) + d * (T + d * .01 >= 10 ? 1 : T + d * .01 >= 1 ? .1 : .02), .2, 30));
    const bC = Btn('', () => { S0 = S0 === 320 ? 640 : 320; begin(); told = ''; if (step > 1) fb.off(); sync(); });
    const bR = Btn('모노 다시 올리기', () => { S0 = 320; Object.assign(st, { S: CSTR.S(6), X: [BASE] }); sT.set(6); calmDown = true; if (step === 3) step = 4; sync(); ShowTo(todo, gear); });
    const gear = el('div', { class: 'p4-col' }, el('div', { class: 'p4-srt' }, el('button', { type: 'button', class: 'btn', 'aria-label': 'SRT 조금 줄이기', text: '−', onclick: () => nudge(-1) }), sT, el('button', { type: 'button', class: 'btn', 'aria-label': 'SRT 조금 늘리기', text: '+', onclick: () => nudge(1) })), el('div', { class: 'p4-loose', html: '<i>3일 미만은 플록이 잘 안 뭉쳐요</i>' }));
    const pr = Predict(id, {
      q: 'SRT는 6일 그대로 두고, 들어오는 COD를 320에서 640 mg/L로 두 배 올리고 3주를 기다리면, 물에 남는 먹이 S는 어떻게 될까요?',
      opts: [
        { t: '두 배가 된다', why: 'S는 2.4까지 뛰었다가 처음의 1.1로 돌아왔어요. 먹이가 두 배로 들어오면 모노도 두 배가 되어 그만큼 더 먹어요.' },
        { t: '조금 높아진다', why: '잠깐 높아졌다가 처음의 1.1로 돌아왔어요. 벨트가 그대로니 발의 빠르기도, 그 빠르기를 내는 S도 처음과 같아요.' },
        { t: '처음과 같아진다', ok: true, why: '벨트가 그대로니 발의 빠르기도, 그 빠르기를 내는 S도 그대로예요. 달리는 모노만 1,594에서 3,187 mg/L로 두 배가 됐어요.' },
      ], start() { step = 1; lead.hidden = true; sync(); }, see: () => [todo, bC],
    }, [gear, fb, el('div', { class: 'row' }, bC, bR), chart, line]);
    const lead = el('div', { class: 'p4-col' }, el('h2', { text: '제자리에서 달리는 모노' }), el('p', { class: 'lead', html: '벨트는 하루에 버려지는 몫(1/SRT), 발은 하루에 자라는 몫(μ\u00a0−\u00a0b)이에요. 두 빠르기가 같으면 모노 수가 그대로예요. 이때를 정상상태라고 해요.' }));

    /* ---- 아래쪽 ---- */
    const born = Split('태어나는 모노', [['X', ''], ['Z', '']]), note = el('p', { class: 'note' }), gone = Split('줄어드는 모노', [['N', '스스로 줄어요 (b)'], ['W', '버려져요 (1/SRT)']]);
    const say = Say('hungry', ''), eq = EqCard('SRT가 정하는 두 값', ['축적 = 유입 − 유출 + 순 성장', '0 = 0 − Q_w·X_r + (μ − b)·V·X', '', '']);
    const TODO = ['', '들어오는 COD를 두 배로 올리고 20일을 지켜보세요.', 'S를 2 mg/L 아래로 지키면서 벨트를 가장 빠르게 돌려 보세요. SRT를 줄이면 벨트가 빨라져요.', '이제 벨트를 끝까지 빠르게 돌려 보세요.', '마음대로 바꿔 보세요. 아래에 모노의 착각이 있어요.'];
    const ZOOM = [[6, 1.5], [30, 4.1], [120, 5.2]]; let xmax = 0, ymid = 0;
    const sync = () => {
      const G = goal(), need = 1 / T + b, [x, y] = (!G.out && ZOOM.find(z => G.S * 1.35 < z[0])) || [S0 * 1.06, 5.6];
      if (x !== xmax) { xmax = x; ymid = y * .16; chart.set({ x: { max: x }, y: { max: y }, series: [{ name: 'Monod 곡선 μ', kind: 'X', ...(x > 99 ? { at: x * .45, dy: 26 } : { at: x * .985, anchor: 'end', dy: -13 }), data: Array.from({ length: 121 }, (_, i) => x * (i / 120) ** 1.6).map(v => [v, monod(v)]) }] }); }
      line.set(G.out ? `b + {1 | SRT} = [N:0.10] + [X:${nf(1 / T, 2)}] = [N:${nf(need, 2)} d⁻¹] > μ(S_0) = [R:${nf(monod(S0), 2)} d⁻¹]` : `정상상태에서 μ = b + {1 | SRT} = [N:0.10] + [X:${nf(1 / T, 2)}] = [R:${nf(need, 2)} d⁻¹]`);
      todo.innerHTML = wj(TODO[step]); todo.hidden = !step; sc.below.hidden = !step;
      bC.innerHTML = S0 === 320 ? '들어오는 COD 두 배 (640 mg/L)' : '들어오는 COD를 320으로'; bC.className = 'btn' + (step === 1 && S0 === 320 ? ' go' : ''); bC.hidden = step === 1 && S0 === 640 || !!G.out; bR.hidden = !G.out;
      gear.hidden = step < 2; gear.classList.toggle('p4-hot', step === 2 || step === 3);
      const lost = 1000 * need, k = G.out ? 1000 * monod(S0) : lost; born.set([k, lost - k], [`${nf(k)}마리`]); gone.set([100, 1000 / T], [lost < 500 ? '100마리' : '', `${nf(1000 / T)}마리`]);
      note.textContent = G.out ? `먹이가 가득해도 하루에 ${nf(k)}마리까지만 태어나요. 줄어드는 ${nf(lost)}마리를 채우지 못해서 모노가 사라져요.` : '성장곡선의 꼭대기에서는 태어나는 100마리와 스스로 줄어드는 100마리가 같았어요. 폭기조에서는 버려지는 몫까지 더해서 같아져요.';
      eq.set(null, null, G.out ? `b + {1 | SRT} = [N:0.10] + {1 | [X:${days(T)}]} = [N:${nf(need, 2)} d⁻¹] > μ(S_0) = [R:${nf(monod(S0), 2)} d⁻¹]` : `μ = b + {1 | SRT} = [N:0.10] + {1 | [X:${days(T)}]} = [R:${nf(need, 3)} d⁻¹]`, G.out ? `SRT_{min} = {1 | μ(S_0) − b} = {1 | [X:${nf(monod(S0), 2)}] − [N:0.10]} = [R:${nf(1 / (monod(S0) - b), 2)} d]` : `S = {K_s(1 + b·SRT) | SRT(Y·k − b) − 1} = {[N:20](1 + [N:0.1]×[X:${days(T)}]) | [X:${days(T)}]([N:5.0] − [N:0.1]) − 1} = [S:${nf(G.S, G.S < 10 ? 2 : 0)} mg/L]`);
      eq.note(wj(G.out ? '이보다 짧은 SRT에서는 모노가 모두 씻겨 나가고 S가 S₀까지 올라가요.' : '첫 줄은 모노의 물질수지예요. 정상상태라 축적이 0이고, V·X로 나누면 μ − b = 1/SRT가 돼요. 들어오는 농도 S₀는 S를 구하는 식에 자리가 없고, 모노 수 X를 바꿔요. 내생호흡계수 b는 기사에서 kd로 적어요.'));
      say.set(G.out ? 'wow' : G.S < .41 ? 'starve' : 'hungry', G.out ? '먹이가 넘쳐도 이 벨트는 따라갈 수가 없어요.' : T >= 12 ? '벨트가 느려서 천천히 달려도 돼요. 먹이를 거의 다 먹어 물은 맑지만 나는 늘 배가 고파요.' : T >= 3 ? `남은 먹이가 ${nf(G.S, 1)}\u00a0mg/L뿐이라 배가 고파요. 그래도 벨트만큼은 달릴 수 있어요.` : `벨트가 빨라서 먹이가 ${nf(G.S, G.S < 10 ? 1 : 0)}\u00a0mg/L는 남아 있어야 따라갈 수 있어요. 남은 먹이는 유출수로 나가요.`);
    };
    /* 제자리를 찾았을 때의 판정 */
    const judge = () => { const was = step; rule(); if (was > 1 && step > was) $('.pred', pr.root).hidden = true; if (!fb.root.hidden) ShowTo(was === 2 && step === 3 ? todo : gear, bR.hidden ? fb : bR); };
    const rule = () => {
      const G = goal();
      if (G.out) { if (step === 3) { step = 4; sync(); } fb.tip(`<b>모노가 모두 씻겨 나갔어요(워시아웃).</b> 먹이가 ${S0} mg/L로 가득해도 μ는 ${nf(monod(S0), 1)} d⁻¹까지예요. 이 벨트를 따라가려면 ${nf(1 / T + b, 1)} d⁻¹이 필요해요.`); }
      else if (step === 2) {
        if (T > 6) fb.tip('SRT를 늘리면 벨트가 느려져요. 이번에는 SRT를 줄여 보세요.');
        else if (G.S >= 2) fb.no(`SRT ${days(T)}일이면 S가 ${nf(G.S, G.S < 10 ? 2 : 0)} mg/L로 2를 넘어요. 벨트를 조금 늦춰 보세요.`);
        else if (T > 2.95) { if (T < 6) fb.tip(`S가 ${nf(G.S, 2)} mg/L예요. 아직 여유가 있으니 벨트를 조금 더 빠르게 돌려 보세요.`); }
        else { step = 3; fb.ok('<b>맞았어요. SRT 2.9일, S 1.95 mg/L예요.</b> 2.8일이면 S가 2.01 mg/L라서 2를 넘어요. 벨트가 빠를수록 모노가 남기는 먹이가 많아져요. 다만 3일보다 짧으면 플록이 잘 안 뭉쳐서, 실제 처리장은 이렇게까지 돌리지 않아요.'); sync(); }
      }
    };

    const sc = Scene(root, {
      h: 388, chips: [cS, cX, cD], panel: [lead, todo, pr],
      below: [el('div', { class: 'cols' }, el('div', { class: 'stack' }, say, el('div', { class: 'card p4-led' }, el('h3', { text: '모노 1,000마리의 하루' }), born, gone, note), eq),
        el('div', { class: 'stack' }, Fix(id, {
          say: '모노 수가 그대로니까 나는 안 크고 있는 거네.',
          opts: [
            { t: '맞아요. 정상상태에서는 성장이 멈춰요.', why: '성장이 멈추면 벨트에 밀려 날마다 수가 줄어요. 수가 그대로라면 달리고 있다는 뜻이에요.' },
            { t: '크고 있어요. 자란 만큼 버려져서 모노 수가 그대로인 거예요.', ok: true, why: 'SRT 6일이면 하루에 17%씩 자라고 17%씩 버려져요.' },
            { t: '먹이를 더 넣어 주면 그때부터 커요.', why: '먹이를 두 배로 넣기 전에도 날마다 17%씩 자라고 있었어요. 먹이를 늘리면 모노 수가 늘어요.' },
          ],
          key: '정상상태에도 모노는 자라요. 자란 만큼 버리니까 1/SRT = μ − b예요.', sub: '완전히 섞이는 조가 정상상태일 때 S는 SRT가 정해요. S₀가 바꾸는 것은 모노 수예요.',
        }),
        More('성장곡선의 어느 순간일까요', '<p>플라스크에서 여섯 시간 만에 지나가 버린 감쇠증식기를, 폐기 밸브는 날마다 같은 자리에 붙잡아 둬요.</p><p><a href="#growth-1">성장곡선 다시 보기</a></p>'),
        More('유출수 COD가 실제로는 더 높은 까닭', '<p>여기의 S는 모노가 먹을 수 있는데 남긴 것만이에요. 실제 유출수 COD에는 분해되지 않는 COD와 떠내려간 플록이 더해져요.</p>'),
        More('비유는 여기까지', '<p>모노가 정말 달리는 것은 아니에요. 벨트 위의 자리는 모노 수(로그)이고, 발이 벨트보다 빠르면 앞으로 가요. 한 마리가 모노 400 mg/L쯤이에요. 여기 X는 MLVSS라서, 모노 처리장의 MLVSS 1,600 mg/L는 이 1,594를 반올림한 값이에요. MLSS로는 2,000 mg/L예요.</p><p>SRT가 3일보다 짧으면 플록이 잘 뭉치지 않아서, 실제 처리장은 이 식만 보고 벨트를 빠르게 돌리지 않아요.</p>'))), Drill('s-eff', 'srt-kin', 'px', 'kd')],
    });

    sc.wrap.classList.add('p4-run');

    /* ---- 무대 ---- */
    let K = null, im = null, size = '', off = 0, cad = 0, tq = 0, cool = 0, news = 0, ymax = 3, sNow = st.S; const rec = [], pack = [], fall = [], R = Rng(7);
    /* 맨 앞 모노의 자리 = ln X. 모노가 늘면 앞으로 가고 무리는 그 뒤로 길어진다 */
    const place = X => K.x0 + K.L * .5 + clamp(Math.log(Math.max(X, 1) / 60) / Math.log(8000 / 60), -.15, 1) * (K.x1 - K.x0 - K.L * .95);
    const layout = g => {
      const W = sc.free(g), H = g.h, low = H < 500, L = low ? clamp(W * .13, 46, 78) : clamp(Math.min(W * .14, H * .17), 84, 150), bh = L * .3, by = H * (low ? .655 : .69), dh = bh + (low ? 58 : 82), fy = by + dh + (low ? 12 : 26), top = low ? 62 : 66, wh = low ? H * .22 : H * .3;
      K = { W, H, low, L, by, bh, dh, fy, top, wh, x0: low ? Math.max(64, W * .1) : 118, x1: W - (low ? 76 : 142), win: [low ? 12 : 30, top, W * .5 - (low ? 12 : 30), wh], mon: [W * .5 + (low ? 8 : 20), top, W * .5 - (low ? 20 : 50), wh] };
      im = document.createElement('canvas'); im.width = g.w * g.dpr; im.height = H * g.dpr; const c = im.getContext('2d'); c.scale(g.dpr, g.dpr);
      let gr = c.createLinearGradient(0, 0, 0, fy); gr.addColorStop(0, '#E4F6F2'); gr.addColorStop(1, '#C3E6E2'); c.fillStyle = gr; c.fillRect(0, 0, g.w, H);
      c.fillStyle = '#A9D6D0'; c.fillRect(0, fy - (low ? 8 : 14), g.w, low ? 8 : 14); c.fillStyle = '#93C6C0'; c.fillRect(0, fy, g.w, H);
      const [wx, wy, ww, h] = K.win; Props.rect(c, wx - 6, wy - 6, ww + 12, h + 12, 16, '#fff'); c.save(); c.beginPath(); c.roundRect(wx, wy, ww, h, 11); c.clip(); gr = c.createLinearGradient(0, wy, 0, wy + h); gr.addColorStop(0, '#38A7A6'); gr.addColorStop(1, '#0D5662'); c.fillStyle = gr; c.fillRect(wx, wy, ww, h); c.restore();
      Props.rect(c, ...K.mon, 14, '#0B2F35');
      const { x0, x1 } = K, px = x1 + (low ? 34 : 62), pipe = [[g.w + 20, wy + h + (low ? 24 : 40)], [px, wy + h + (low ? 24 : 40)], [px, Math.max(wy + h + (low ? 34 : 52), by - L * (low ? 1.45 : 1.15))]]; K.bowl = [px, by - L * .5, low ? 27 : 48]; K.pour = pipe[2];
      c.fillStyle = LINE; for (const x of [x0 + 26, x1 - 26]) c.fillRect(x - 12, by + dh - 4, 24, fy - by - dh + 6);
      Props.pipe(c, [[x1 - 4, by + dh * .5], [px, by + dh * .3], [px, K.bowl[1] + K.bowl[2] * .6]], low ? 7 : 11, '#DCE9E8'); Props.pipe(c, pipe, low ? 15 : 24, '#6E7F63');
      c.fillStyle = '#083C4722'; c.beginPath(); c.ellipse((x0 + x1) / 2, fy + (low ? 5 : 8), (x1 - x0) * .56, low ? 5 : 9, 0, 0, TAU); c.fill();
      Props.rect(c, x0 - 12, by + 6, x1 - x0 + 24, dh - 6, 16, '#0F6B76'); Props.rect(c, x0 - 16, by - 4, x1 - x0 + 32, K.bh + 8, 10, '#26343A');
      const bx = K.bin = [low ? 4 : 18, by + dh * .5, x0 - (low ? 22 : 42), fy - by - dh * .5 + (low ? 10 : 18)]; Props.rect(c, ...bx, [2, 2, 8, 8], '#0B4752');
    };
    const ground = g => {
      const { c, dt } = g, t = g.calm ? 1 : g.t, { L, by, low, x0, x1, W } = K, move = foot(), belt = 1 / T, vb = pace(belt) * L / 96, vf = pace(move) * L / 96, cx = place(st.X[0]);
      c.drawImage(im, 0, 0, g.w, g.h);
      /* 창 너머 폭기조 */
      const [wx, wy, ww, wh] = K.win, z = low ? 13 : 19, at = (i, o) => [wx + 12 + seq(i + o, .7549) * (ww - 24) + Math.sin(t * .6 + i) * 5, wy + 12 + seq(i + o, .5698) * (wh - 24) + Math.cos(t * .5 + i * 2) * 4], f = st.S / (KIN.Ks + st.S);
      c.save(); c.beginPath(); c.roundRect(wx, wy, ww, wh, 11); c.clip();
      for (let i = 0; i < 16; i++) Art.bubble(c, wx + seq(i, .618) * ww, wy + wh - ((seq(i, .37) + t * (.12 + i % 3 * .04)) % 1) * wh, 2 + i % 3, .7);
      for (let i = 0, n = st.X[0] / BASE * (low ? 16 : 26); i < n; i++) Art.crowd(c, ...at(i, 0), z, { a: i % 3 ? .15 : Math.PI - .15, mood: seq(i, .618) < f ? 'chew' : 'hungry', alpha: Math.min(1, n - i) });
      for (let i = 0, n = clamp(st.S * 1.3, 1, 90); i < n; i++) Art.food(c, ...at(i, 400), low ? 2.6 : 3.8, i, .95);
      c.restore(); Art.text(c, '폭기조', wx + ww / 2, wy + (low ? 13 : 18), { bg: '#fff', size: low ? 13 : 14 });
      monitor(c);
      /* 벨트 */
      const bh = K.bh; off = (off + vb * (g.calm ? 0 : dt)) % (L * .42); c.save(); c.beginPath(); c.roundRect(x0 - 13, by - 1, x1 - x0 + 26, bh + 2, 7); c.clip(); c.strokeStyle = '#5B747B'; c.lineWidth = low ? 4 : 7; for (let x = x1 + 30 - off; x > x0 - 40; x -= L * .42) { c.beginPath(); c.moveTo(x, by - 2); c.lineTo(x - bh * .7, by + bh + 2); c.stroke(); } c.restore();
      gauge(c, belt, move);
      /* 달리는 모노 무리: X 400 mg/L 이 한 마리 */
      const want = st.X[0] < 30 ? 0 : clamp(Math.round(st.X[0] / 400), 1, 16), mood = move < belt - .06 && T < 6 ? 'work' : null; cool -= dt; tq += dt * (calmDown ? .3 : 0);
      const lose = () => { const m = pack.shift(); if (m && !g.calm) fall.push({ ...m, v: 0, a: 0 }); }, grow = now => { const p = pack[Math.min(pack.length - 1, 1)]; pack.unshift({ x: p && !now ? p.x : null, y: 0, k: p && !now ? 0 : 1, o: R(), q: R() }); };
      if (!pack.length && want && !fall.length) while (pack.length < want) grow(true);
      if (cool <= 0) { if (pack.length > want) { lose(); cool = clamp(.5 - belt * .12, .07, .5); } else if (pack.length < want) { grow(); cool = .45; } else if (tq > 1 && pack.length > 1) { tq = 0; lose(); grow(); cool = .5; if (fall.length) fall[fall.length - 1].tag = 1; news = 1.7; } }
      cad += g.calm ? 0 : vf * dt / (L * 1.12);
      const n = pack.length, odd = n % 2, tail = Math.ceil(n / 2) - (n > 1 ? .46 : 1), sp = Math.min(L * 1.08, Math.max(L * .3, cx - x0 - L * .3) / Math.max(.5, tail));
      /* 뒤에 선 모노를 나중에 그려서, 무리가 빽빽해도 얼굴이 보인다 */
      pack.forEach((m, i) => { const col = Math.floor((i + odd) / 2), row = (i + odd) % 2, x = Math.max(x0 + L * .3, cx - (Math.ceil(n / 2) - 1 - col) * sp - (n > 1 && row ? sp * .54 : 0)); m.x = m.x == null || g.calm ? x : lerp(m.x, x, Math.min(1, dt * 5)); m.y = row ? L * .03 : bh - L * .02; m.k = Math.min(1, m.k + dt * 1.8); });
      for (const back of [true, false]) for (const m of [...pack].reverse()) if ((m.y < L * .1) === back) runner(c, m.x, by + m.y, L * (back ? .88 : 1) * (.6 + .4 * ease(m.k)), cad + m.o, { t: g.t + m.o * 9, mood: st.S < .41 ? 'starve' : mood || (m.q < f ? (f > .8 ? 'full' : 'chew') : 'hungry') });
      /* 벨트에 밀려난 모노는 폐기통으로. 통 옆으로는 보이지 않게 자른다 */
      const [ax, ay, aw, ah] = K.bin, rim = ay + ah * .2; c.save(); c.beginPath(); c.rect(0, 0, g.w, rim + 1); c.rect(ax, rim, aw, ah * .8); c.clip();
      for (let i = fall.length - 1; i >= 0; i--) {
        const m = fall[i]; if (m.x > x0 - L * .2) { m.x -= Math.max(vb, L * 1.6) * 1.5 * dt; m.a -= dt * 2; } else { m.v += dt * 900; m.y += m.v * dt; m.x += (ax + aw / 2 - m.x) * Math.min(1, dt * 7); m.a = Math.max(-1.45, m.a - dt * 6); }
        if (by + m.y > rim + L) fall.splice(i, 1); else Art.mono(c, m.x, by - L * .32 + m.y, L * .86, { mood: 'wow', a: m.a, t: g.t });
      }
      c.restore();
      Props.rect(c, ax, rim, aw, ah * .8, [2, 2, 8, 8], '#DCE9E8'); Art.text(c, '폐기', ax + aw / 2, ay + ah * .62, { size: low ? 13 : 16, col: PAL.ink });
      /* 밥그릇 = 물에 남은 먹이 S, 관에서 떨어지는 먹이 = 들어오는 COD */
      const [ox, oy, r] = K.bowl, u = low ? 3.4 : 5.6, full = Math.round(clamp(1.9 * st.S ** .8, 1, 75)), drops = S0 / 80;
      for (let i = 0; i < drops; i++) { const k = (t * 1.5 + i / drops) % 1; Art.food(c, ox + (seq(i, .7) - .5) * r * .5, lerp(K.pour[1], oy + r * .3, k * k), u, i + t * 2); } if (n) for (let i = 0; i < drops * .75; i++) { const q = t * .9 + i / (drops * .75), k = q % 1, m = pack[(i * 3 + Math.floor(q)) % n], tx = m.x + L * .4, ty = by - L * .45 + m.y; Art.food(c, lerp(ox - r * .5, tx, k), lerp(oy, ty, k) - Math.sin(k * Math.PI) * L * .5, u * (1 - k * .35), i + t); }
      const cup = () => { c.beginPath(); c.moveTo(ox - r, oy - r * .1); c.bezierCurveTo(ox - r * .95, oy + r * .95, ox + r * .95, oy + r * .95, ox + r, oy - r * .1); };
      cup(); c.closePath(); c.fillStyle = '#ffffffb0'; c.fill();
      for (let i = 0, row = 0; i < full && row < HEAP.length; row++) { const wide = Math.min(HEAP[row], full - i); for (let k = 0; k < wide; k++, i++) Art.food(c, ox + (k - (wide - 1) / 2) * u * 1.85, oy + r * .5 - row * u * 1.5, u * 1.05, i * 1.7); }
      cup(); c.strokeStyle = LINE; c.lineWidth = low ? 2.5 : 3; c.stroke(); Props.rect(c, ox - r - 5, oy - r * .1 - 4, r * 2 + 10, low ? 6 : 8, 4, '#fff', LINE, 2); c.strokeStyle = '#ffffffd0'; c.lineWidth = low ? 2 : 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(ox - r * .72, oy + r * .22); c.quadraticCurveTo(ox - r * .58, oy + r * .45, ox - r * .36, oy + r * .54); c.stroke();
      Art.text(c, `S ${nf(sNow, sNow < 10 ? (step === 2 || step === 3 ? 2 : 1) : 0)}${low ? '' : ' mg/L'}`, ox, oy + r * .62 + (low ? 15 : 24), { bg: '#FFE3A3', size: low ? 13 : 16, w: 700 });
      Art.text(c, `하수 COD ${S0} mg/L`, W - 14, K.top + K.wh + (low ? 24 : 40), { bg: '#fff', size: low ? 13 : 14, align: 'right' });
      const ly = by - L * .9 - (low ? 9 : 18), tag = (s, x, y, bg) => Art.text(c, s, x, y, { bg, size: low ? 13 : 15, w: 600 });
      const d = move - belt, even = Math.abs(d) < Math.max(.004, belt * .03);
      if (n) {
        const s = even ? '제자리' : d > 0 ? '앞으로 나아가요' : '뒤로 밀려요', lx = clamp(cx - tail * sp / 2, x0 + 40, x1 - 60);
        Art.text(c, s, lx, ly, { bg: d > 0 && !even ? '#FFD9E0' : '#fff', size: low ? 14 : 16, w: 700 });
        if ((news -= dt) > 0 && even) tag('새로 자랐어요', lx - (low ? 88 : 98), ly, '#FFD9E0');
        if (fall.some(m => m.tag && m.x < x0 + L)) tag('버려져요', Math.max(ax + aw / 2, low ? 40 : 52), low ? ly - 27 : ly, '#fff');
      }
      else Art.text(c, goal().out ? '모두 씻겨 나갔어요' : even ? `모노가 ${nf(st.X[0])} mg/L만 남았어요` : d > 0 ? '다시 자라고 있어요' : '거의 다 씻겨 나갔어요', W < 440 ? Math.min((x0 + x1) / 2, W - 240) : (x0 + x1) / 2, by - L * .6, { bg: '#fff', size: low ? 15 : 18, w: 700 });
    };
    /* 러닝머신 옆면: 벨트와 발의 빠르기를 같은 자로 잰 두 화살표 */
    const gauge = (c, belt, move) => {
      const { x0, x1, by, bh, dh, low } = K, xc = (x0 + x1) / 2, y0 = by + bh + 4, y = y0 + (low ? 40 : 54), ty = y0 + (low ? 17 : 23), slim = x1 - x0 < 244, len = v => Math.sqrt(Math.max(0, v) / 5) * ((x1 - x0) / 2 - (slim ? 44 : 14)), z = low ? 13 : 17, w = low ? 4.5 : 7;
      /* 좁으면 '벨트'와 '발'을 화살표 줄의 양 끝으로 내린다 */
      Art.text(c, `${slim ? '' : '벨트 '}1/SRT ${nf(belt, 2)} d⁻¹`, xc - (low ? 10 : 18), ty, { size: z, align: 'right' }); Art.text(c, `${slim ? '' : '발 '}μ − b ${nf(move, 2)} d⁻¹`, xc + (low ? 10 : 18), ty, { size: z, align: 'left', col: '#FFC4CF' });
      if (slim) { Art.text(c, '벨트', x0 - 2, y, { size: z, align: 'left' }); Art.text(c, '발', x1 + 2, y, { size: z, align: 'right', col: '#FFC4CF' }); }
      Art.arrow(c, xc - 5, y, xc - 5 - Math.max(20, len(belt)), y, { w }); if (move > .001) Art.arrow(c, xc + 5, y, xc + 5 + Math.max(20, len(move)), y, { w, col: '#FF8DA3' });
      c.strokeStyle = '#ffffff90'; c.lineWidth = 2; c.beginPath(); c.moveTo(xc, y0 + 8); c.lineTo(xc, by + dh - 8); c.stroke();
    };
    /* 벽 모니터: 밸브나 COD를 바꾼 뒤의 S */
    const monitor = c => {
      const { low } = K, [x, y, w, h] = K.mon, x0 = x + (low ? 36 : 44), x1 = x + w - 12, y0 = y + h - (low ? 19 : 28), y1 = y + (low ? 26 : 42), span = Math.max(20, rec.length ? rec[rec.length - 1][0] : 0);
      const top = Math.max(3, ...rec.map(r => r[1])) * 1.12; ymax = lerp(ymax, top, .2); const X = d => lerp(x0, x1, d / span), Yy = s => lerp(y0, y1, clamp(s / ymax, 0, 1)), o = { size: 13, col: '#BFE3E0', w: 500 };
      Art.text(c, low ? 'S (mg/L)' : '남은 먹이 S (mg/L)', x + 12, y + (low ? 13 : 21), { size: low ? 13 : 15, align: 'left' });
      c.strokeStyle = '#ffffff40'; c.lineWidth = 1; c.beginPath(); c.moveTo(x0, y1); c.lineTo(x0, y0); c.lineTo(x1, y0); c.stroke();
      const tick = [1, 2, 5, 10, 20, 50, 100, 200].find(k => ymax / k < (low ? 3 : 4.5)) || 500; for (let s = Yy(0) - Yy(tick) < 14 ? tick : 0; s <= ymax * .98; s += tick) Art.text(c, nf(s), x0 - 6, Yy(s), { ...o, align: 'right' });
      const step = [10, 20, 50, 100].find(k => span / k <= (low ? 3 : 6)) || 200; for (let d = 0; d <= span; d += step) Art.text(c, `${nf(d)}일`, clamp(X(d), x0 + 4, x1 - 10), y0 + (low ? 10 : 14), o);
      c.setLineDash([5, 5]); c.strokeStyle = '#FFE3A3'; c.beginPath(); c.moveTo(x0, Yy(goal().S)); c.lineTo(x1, Yy(goal().S)); c.stroke(); c.setLineDash([]);
      c.strokeStyle = '#FFC233'; c.lineWidth = low ? 2.5 : 3.5; c.lineJoin = 'round'; c.beginPath(); rec.forEach(([d, s], i) => (i ? c.lineTo(X(d), Yy(s)) : c.moveTo(X(d), Yy(s)))); if (rec.length < 2) { c.moveTo(x0, Yy(st.S)); c.lineTo(x1, Yy(st.S)); } c.stroke();
      const e = rec.length < 2 ? [span, st.S] : rec[rec.length - 1]; c.beginPath(); c.arc(X(e[0]), Yy(e[1]), low ? 4 : 6, 0, TAU); c.fillStyle = '#FFC233'; c.fill();
    };

    /* ---- 시계 ---- */
    let shown = 9;
    Stage(sc.stagebox, g => {
      const k = [sc.free(g), g.w, g.h].join(); if (k !== size) { size = k; layout(g); }
      const G = goal(), watch = step === 1 && S0 === 640, far = G.out ? st.X[0] > 1 : Math.abs(Math.log(st.X[0] / G.X)), d = watch ? g.dt * 1.4 : !hold && far > .001 ? g.dt * clamp(T * .6, .5, 2.2) * (1 + day * (T < 1 ? .4 : .1)) : 0;
      if (d) {
        chemoStep(st, [KIN], { S0, hrt: HRT, srt: T }, d); day += d; if (rec.length < 2 || day - rec[rec.length - 1][0] > .08) rec.push([day, st.S]);
        if (watch) { const m = day < 1.6 ? '먹이가 두 배로 쏟아져 S가 2.4까지 뛰었어요. 발이 벨트보다 빨라져서 모노가 앞으로 나아가요.' : day < 7 ? '모노가 늘어나 먹이를 더 먹어요. S가 내려오면서 발도 느려져요.' : '발이 벨트의 빠르기로 돌아오고 있어요.'; if (m !== told) { told = m; fb.tip(m); } if (day >= 20) { step = 2; calmDown = hold = true; fb.off(); pr.reveal(); if (pr.pick == null) fb.tip('S는 2.4까지 뛰었다가 처음의 1.1로 돌아왔어요. 벨트가 그대로니 발의 빠르기도, 그 빠르기를 내는 S도 그대로예요. 달리는 모노만 두 배가 됐어요.'); sync(); ShowTo(todo, gear); } }
        else if (!calmDown && (idle += g.dt) > .9 && (G.out ? st.X[0] < 20 : far < .012)) { calmDown = true; judge(); }
      }
      if ((shown += g.dt) > .1) {
        shown = 0; sNow = st.S; cS.set(nf(st.S, st.S < 10 ? (step === 2 || step === 3 ? 2 : 1) : 0)); cX.set(nf(st.X[0])); cD.set(`${nf(day)}일째`); cD.root.hidden = rec.length < 2;
        const need = 1 / T + b; chart.live({ refs: [{ y: need, label: `1/SRT + b = ${nf(need, 2)}`, left: !G.out && G.S > xmax * (xmax > 99 ? .28 : .38) }, ...(G.out ? [] : [{ x: G.S, label: `S ${nf(G.S, G.S < 10 ? (step === 2 || step === 3 ? 2 : 1) : 0)}`, low: need > ymid }])], points: [...(G.out ? [] : [{ x: G.S, y: need, kind: 'N', r: 6, hollow: true }]), { x: Math.min(st.S, xmax), y: monod(Math.min(st.S, xmax)), kind: 'X', r: 5.5 }] });
      }
      ground(g);
    }, { label: '러닝머신 위에서 벨트와 같은 빠르기로 달리는 모노들' });
    if (step) lead.hidden = true; sync();
  };

  Course.add({
    id: 'plant', nav: '활성슬러지', title: '처리장 소장 되기', topic: '설계와 운전', q: '물은 일곱 시간, 모노는 며칠을 머물러야 할까요?', lec: '강의 7강, 7-2강',
    scenes: [
      { t: '물과 모노의 다른 여행', d: 'HRT와 SRT', mount: journey },
      { t: '러닝머신 위의 모노', d: '정상상태와 유출 농도', mount: tread },
    ],
  });
}
