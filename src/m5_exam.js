/* ============================================================
   m5_exam.js  단원 5. 기사 문제 연습장
   5-1 징검다리 열 문제: 숫자가 매번 바뀌는 문제를 섞어 푼다. 맞힐수록 강이 맑아진다
   5-2 식 지도: 식이 처리장의 어디를 재는지 그림에서 찾고, 문제를 보고 식을 고르는 연습을 한다
   ============================================================ */
{
  const TOPIC = { monod: 'Monod 식', growth: '성장곡선', cod: '양론과 산소', plant: '활성슬러지' };
  const MIX = { monod: 1, growth: 1, cod: 3, plant: 5 };             // 열 문제의 구성
  const freq = id => PROB_FREQ[id] || 0, OFTEN = 6;
  const last3 = id => Prob.rec(id)[3] || '';
  const weak = id => last3(id).includes('0') && !last3(id).endsWith('11');   // 틀린 적이 있고 아직 두 번 이어 맞히지 못한 유형
  /* 자주 나온 유형일수록 잘 뽑히게 n개를 겹치지 않게 고른다 */
  const sample = (r, types, n) => {
    const pool = types.map(t => [t.id, freq(t.id) + 1.5]), out = [];
    while (out.length < n && pool.length) { let x = r() * pool.reduce((s, p) => s + p[1], 0), i = 0; while (i < pool.length - 1 && (x -= pool[i][1]) > 0) i++; out.push(pool.splice(i, 1)[0][0]); }
    return out;
  };
  const tenSet = () => { const r = Rng(); return r.shuffle(Object.entries(MIX).flatMap(([t, n]) => sample(r, Prob.types.filter(x => x.topic === t), n))); };

  /* ---------- 5-1 징검다리 열 문제 ---------- */
  const stones = (root, id) => {
    /* 풀던 것 {name, q:[유형], i, res:[1/0]}. 열 문제는 'ten', 나머지는 'set'에 적어서 약한 유형을 풀고 와도 열 문제가 이어진다 */
    const load = k => { const s = Store.get(k, null); return s && s.q?.every(q => Prob.get(q)) ? s : null; }, TEN = '열 문제';
    let ses = load('ten');
    const cN = Chip('N', '푼 문제'), cK = Chip('O', '맞힌 문제');
    const box = el('div', { class: 'ex-box' }), side = el('div', { class: 'stack' });
    const mode = Seg([['ten', '열 문제'], ['weak', '약한 유형'], ['pick', '골라 풀기']], 'ten', v => ({ ten: home, weak: weakHome, pick: list })[v](), '푸는 방법');
    const sc = Scene(root, { side: false, h: 178, hd: 214, chips: [cN, cK], panel: [mode, el('div', { class: 'ex-cols' }, box, side)], below: [] });
    sc.below.remove();
    const count = () => { cN.set(ses ? `${ses.res.length} / ${ses.q.length}` : '0'); cK.set(ses ? ses.res.filter(Boolean).length : 0); cN.root.hidden = cK.root.hidden = !ses; };
    const keep = () => { Store.set(ses.name === TEN ? 'ten' : 'set', ses); count(); };
    /* 풀다 만 약한 유형이나 골라 풀기 */
    const rest = () => { const s = load('set'); return s && s.i < s.q.length && s.res.length ? Btn(`풀던 ${s.name} 이어서 풀기 (${s.i + 1}번부터)`, () => { ses = s; hop = 0; count(); ask(); top(); }) : null; };
    const begin = (q, name) => { ses = { name, q, i: 0, res: [] }; hop = 0; keep(); ask(); };
    const top = () => (Wide() ? FromTop(box) : Show(box));

    /* 문제 하나 */
    const ask = () => {
      if (ses.i >= ses.q.length) return result();
      const k = ses.q[ses.i], T = Prob.get(k); let done = ses.res.length > ses.i;
      const card = ProbCard(k, {
        title: false, next: ses.i + 1 < ses.q.length ? '다음 문제' : '결과 보기',
        done(ok) { if (done) return; done = true; ses.res.push(ok ? 1 : 0); hop = 1; keep(); tally(); },
        onNext() { ses.i++; keep(); ask(); top(); },
      });
      box.replaceChildren(el('div', { class: 'card' }, el('div', { class: 'ex-head' }, el('h2', { text: `${ses.i + 1}번` }), el('span', { class: 'ex-tag', text: TOPIC[T.topic] }), freq(k) >= OFTEN && el('span', { class: 'ex-tag hot', text: '자주 나오는 유형' }), el('span', { class: 'ex-name', text: T.name })), card.root));
    };
    /* 시작 화면과 결과 */
    const home = () => {
      ses = load('ten'); hop = 0; count();
      if (ses && ses.i < ses.q.length) return ask();
      if (ses && ses.res.length) return result();
      box.replaceChildren(el('div', { class: 'card' }, el('h2', { text: '징검다리 열 개를 건너요' }), el('p', { class: 'lead', html: '한 문제를 맞힐 때마다 강이 맑아져요. 기출 비율과 비슷하게 활성슬러지 5문제, 양론 3문제, Monod 식과 성장곡선 1문제씩을 섞었어요. 지난 기출 50회를 세어 보면 이 범위에서 한 회에 다섯 문제쯤 나왔어요. 숫자는 풀 때마다 바뀌고, 틀리면 그 답이 나온 까닭을 알려 줘요.' }), el('div', { class: 'row' }, Btn('열 문제 시작', () => { begin(tenSet(), TEN); top(); }, 'go'))));
    };
    const result = () => {
      const n = ses.q.length, k = ses.res.filter(Boolean).length, wrong = [...new Set(ses.q.filter((_, i) => !ses.res[i]))], ten = ses.name === TEN;
      if (ten && k >= 6) Stars.give(id);
      box.replaceChildren(el('div', { class: 'card' }, el('h2', { text: `${n}문제 가운데 ${k}문제를 맞혔어요` }),
        el('p', { class: 'lead', text: ten ? (k > 6 ? '기사 필기의 합격선인 평균 60점을 넘었어요.' : k === 6 ? '기사 필기의 합격선인 평균 60점에 닿았어요.' : '기사 필기의 합격선은 평균 60점이에요. 틀린 유형부터 다시 풀어 봐요.') : wrong.length ? '틀린 유형은 숫자를 바꿔 다시 나와요.' : '모두 맞혔어요.' }),
        el('ul', { class: 'ex-res' }, ses.q.map((q, i) => { const T = Prob.get(q); return el('li', { class: ses.res[i] ? 'o' : 'x' }, el('b', { text: ses.res[i] ? '맞음' : '틀림' }), el('span', { text: T.name }), !ses.res[i] && T.see && el('a', { href: '#' + T.see, text: '그림 보기' })); })),
        el('div', { class: 'row' }, wrong.length > 0 && Btn(`틀린 ${wrong.length}유형 다시 풀기`, () => { begin(wrong, '틀린 유형'); top(); }, 'go'), Btn('새로 열 문제', () => { mode.set('ten'); begin(tenSet(), TEN); top(); }, wrong.length ? '' : 'go'))));
    };
    /* 약한 유형 */
    const weakHome = () => {
      const W = Prob.types.filter(t => weak(t.id)).map(t => t.id), fresh = Prob.types.filter(t => !Prob.rec(t.id)[0] && freq(t.id) >= OFTEN);
      box.replaceChildren(el('div', { class: 'card' }, el('h2', { text: W.length ? `다시 볼 유형이 ${W.length}개 있어요` : '다시 볼 유형이 없어요' }),
        el('p', { class: 'lead', text: W.length ? '한 번이라도 틀린 유형이에요. 숫자를 바꿔 두 번 이어 맞히면 이 목록에서 빠져요.' : fresh.length ? '틀린 유형이 생기면 여기에 모여요. 지금은 기출에 자주 나왔는데 아직 안 풀어 본 유형을 풀어 봐요.' : '틀린 유형이 생기면 여기에 모여요.' }),
        W.length > 0 && el('p', { class: 'note', text: W.map(k => Prob.get(k).name).join(', ') }),
        el('div', { class: 'row' }, W.length ? Btn('약한 유형 풀기', () => { begin(Rng().shuffle(W).slice(0, 10), '약한 유형'); top(); }, 'go') : fresh.length ? Btn('자주 나오는 새 유형 풀기', () => { begin(sample(Rng(), fresh, 10), '새 유형'); top(); }, 'go') : null, rest())));
    };
    /* 골라 풀기 */
    const list = () => {
      box.replaceChildren(el('div', { class: 'card' }, el('h2', { text: '유형을 골라 세 문제씩' }), rest(), ...Object.entries(TOPIC).map(([t, name], j) => {
        const L = Prob.types.filter(x => x.topic === t).sort((a, b) => freq(b.id) - freq(a.id));
        return el('details', { class: 'more', open: j === 0 }, el('summary', { text: `${name} ${L.length}개` }), el('div', {}, el('div', { class: 'ex-list' }, L.map(x => el('button', { type: 'button', onclick() { begin([x.id, x.id, x.id], '한 유형'); top(); } }, el('span', { text: x.name }), freq(x.id) >= OFTEN && el('small', { text: '잦음' }), el('i', { class: 'ex-dots', role: 'img', 'aria-label': last3(x.id) ? `최근 ${[...last3(x.id)].map(v => (+v ? '맞음' : '틀림')).join(', ')}` : '아직 안 풂' }, [0, 1, 2].map(i => { const v = last3(x.id)[i]; return el('u', { class: v == null ? '' : +v ? 'o' : 'x' }); })))))));
      })));
    };

    /* 옆 칸: 유형별 기록과 시험장에서 쓰는 확인 */
    const strip = el('div', { class: 'ex-map' });
    const tally = () => strip.replaceChildren(...Object.entries(TOPIC).map(([t, name]) => {
      const L = Prob.types.filter(x => x.topic === t), S = L.map(x => Prob.rec(x.id)[2]), o = S.filter(v => v === 1).length, tried = S.filter(v => v != null).length;
      return el('div', {}, el('span', { text: name }), el('div', { class: 'ex-sq', role: 'img', 'aria-label': `${name} 유형 ${L.length}개 가운데 ${tried}개를 풀었고 ${o}개를 마지막에 맞혔어요` }, S.map(v => el('i', { class: v == null ? '' : v ? 'o' : 'x' }))));
    }));
    const TIPS = [
      ['묻는 단위부터 봐요', 'd⁻¹이면 μ나 kd, h면 HRT, d면 SRT, kg/d면 슬러지나 산소, %면 반송비예요. 단위만 봐도 쓸 식이 두셋으로 줄어요.'],
      ['유량 × 농도는 1,000으로 나눠요', 'm³/d × mg/L는 g/d예요. 1,000으로 나누면 kg/d가 돼요.'],
      ['말이 안 되는 보기를 지워요', 'μ는 μmax보다 클 수 없어요. Yobs는 Y보다 작고, MLVSS는 MLSS보다 작고, 반송슬러지는 폭기조보다 진해요.'],
      ['MLSS인지 MLVSS인지 봐요', 'Y와 kd가 있는 식에는 MLVSS를, F/M과 SVI와 반송비에는 보통 MLSS를 넣어요. 문제에 적혀 있으면 문제를 따라요.'],
      ['%를 그대로 넣지 않아요', 'SV30 25%는 250 mL/L이고, 슬러지 1%는 10,000 mg/L예요.'],
      ['성장 식은 ln이에요', 'log로 계산하면 2.303으로 나눈 값이 나와요. 그 값도 보기에 들어 있을 때가 많아요.'],
    ];
    add(side, el('div', { class: 'ex-rec' }, el('h3', { text: '유형별 마지막 결과' }), strip, el('p', { class: 'note ex-key' }, el('i', { class: 'o' }), '맞음', el('i', { class: 'x' }), '틀림', el('i', {}), '아직')), el('div', { class: 'ex-tips' }, el('h3', { text: '시험장에서 쓰는 확인' }), TIPS.map(([t, h]) => More(t, `<p>${h}</p>`))));

    /* 무대: 강을 건너는 모노 */
    let hop = 0, from = ses ? Math.max(0, ses.res.length - 1) : 0, x0 = 0, clear = 0;
    const mix = (a, b, k) => { const p = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), A = p(a), B = p(b); return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], k))).join(',')})`; };
    const fishes = Array.from({ length: 6 }, (_, i) => ({ p: i * .37 % 1, v: .03 + i * .006, y: .3 + (i * .618 % 1) * .55, d: i % 2 ? -1 : 1 }));
    Stage(sc.stagebox, g => {
      const { c, w, h } = g, t = g.calm ? 1 : g.t, n = ses ? ses.q.length : 10, ok = ses ? ses.res.filter(Boolean).length : 0, goal = ses?.res.length ? ok / n : 0;
      clear += (goal - clear) * Math.min(1, g.dt * 2.2);
      const wy = h * .56, bank = Math.max(34, w * .055), X = i => lerp(bank + w * .05, w - bank - w * .05, n > 1 ? i / (n - 1) : .5), rx = Math.min(w / n * (w < 620 ? .43 : .36), 46), flat = w < 620 ? .56 : .36, Y = i => wy + 13 + (i % 2) * (w < 620 ? 17 : 9);
      let gr = c.createLinearGradient(0, 0, 0, wy); gr.addColorStop(0, '#8FD8D6'); gr.addColorStop(1, '#E3F6F0'); c.fillStyle = gr; c.fillRect(0, 0, w, wy + 2);
      for (const [y, a, f, k] of [[wy - h * .2, 10, '#A9DFCF', 1], [wy - h * .09, 7, '#83CDB8', 1.8]]) { c.fillStyle = f; c.beginPath(); c.moveTo(0, wy + 2); for (let x = 0; x <= w + 8; x += 8) c.lineTo(x, y + Math.sin(x * .006 * k + k) * a + Math.sin(x * .017 + k * 3) * a * .4); c.lineTo(w, wy + 2); c.fill(); }
      gr = c.createLinearGradient(0, wy, 0, h); gr.addColorStop(0, mix('#B3A46B', '#6FD0D6', clear)); gr.addColorStop(1, mix('#6B6238', '#137286', clear)); c.fillStyle = gr; c.fillRect(0, wy, w, h - wy);
      c.save(); c.globalAlpha = .75 * (1 - clear); c.fillStyle = '#7C7144'; for (let i = 0; i < 40; i++) { c.beginPath(); c.arc((i * 97.3 + t * 9) % w, wy + 10 + (i * 37.7) % (h - wy - 12), 1.6 + i % 3, 0, TAU); c.fill(); } c.restore();
      fishes.slice(0, Math.round(ok / n * 6)).forEach((f, i) => { const k = (f.p + t * f.v) % 1, x = f.d > 0 ? lerp(-30, w + 30, k) : lerp(w + 30, -30, k), y = wy + 34 + (h - wy - 46) * f.y + Math.sin(t * 1.4 + i) * 3, s = 10 + i % 3 * 2; c.save(); c.translate(x, y); c.scale(f.d, 1); c.fillStyle = '#F7FCFB'; c.strokeStyle = LINE; c.lineWidth = 2; c.beginPath(); c.moveTo(-s * .8, 0); c.lineTo(-s * 1.5, -s * .5); c.lineTo(-s * 1.5, s * .5); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.ellipse(0, 0, s, s * .55, 0, 0, TAU); c.fill(); c.stroke(); c.fillStyle = LINE; c.beginPath(); c.arc(s * .5, -s * .1, 1.6, 0, TAU); c.fill(); c.restore(); });
      for (const s of [0, 1]) { c.fillStyle = '#57B28F'; c.strokeStyle = LINE; c.lineWidth = 2.5; c.beginPath(); const e = s ? w : 0, d = s ? -1 : 1; c.moveTo(e - d * 4, wy - 12); c.lineTo(e + d * bank * .8, wy - 12); c.quadraticCurveTo(e + d * bank * 1.25, wy - 8, e + d * bank * 1.1, wy + 18); c.lineTo(e + d * bank * .8, h + 4); c.lineTo(e - d * 4, h + 4); c.closePath(); c.fill(); c.stroke(); }
      for (let i = 0; i < n; i++) {
        const v = ses?.res[i], x = X(i), y = Y(i); c.fillStyle = '#00000022'; c.beginPath(); c.ellipse(x, y + rx * .3, rx * 1.12, rx * .4, 0, 0, TAU); c.fill();
        c.fillStyle = '#A9BFC1'; c.strokeStyle = LINE; c.lineWidth = 2.5; c.beginPath(); c.roundRect(x - rx, y - rx * .22, rx * 2, rx * .62, rx * .3); c.fill(); c.stroke();
        c.fillStyle = v == null ? '#EDF5F4' : v ? '#9FE0C5' : '#F8C4B4'; c.beginPath(); c.ellipse(x, y - rx * .16, rx, rx * flat, 0, 0, TAU); c.fill(); c.stroke();
        Art.text(c, v == null ? String(i + 1) : v ? '○' : '×', x, y - rx * .15, { size: clamp(rx * .46, 13, 18), w: 700, col: PAL.ink });
      }
      /* 모노는 방금 푼 돌 위에 선다. 아직이면 왼쪽 둑 */
      const at = ses?.res.length ? ses.res.length - 1 : -1, L = clamp(rx * 1.35, 34, 62), px = i => (i < 0 ? Math.max(L * .62, bank * .55) : X(i)), py = i => (i < 0 ? wy - 12 : Y(i) - rx * .22) - L * .34;
      if (hop > 0) { hop = Math.max(0, hop - g.dt * 1.8); if (g.calm) hop = 0; } else from = at;
      const k = ease(1 - hop), a = hop > 0 ? at - 1 : at, mx = lerp(px(a), px(at), k), my = lerp(py(a), py(at), k) - Math.sin(k * Math.PI) * h * .22;
      Art.mono(c, mx, my, L, { mood: at < 0 ? 'happy' : ses.res[at] ? 'full' : 'think', t: g.t, a: hop > 0 ? -.2 * Math.cos(k * Math.PI) : 0 });
    }, { label: '징검다리를 건너는 모노. 맞힌 문제가 많을수록 강물이 맑아지고 물고기가 돌아온다.' });

    const onKey = e => { const i = '1234'.indexOf(e.key); if (i < 0 || e.target.closest?.('input,textarea,dialog')) return; const b = $$('.opt', box)[i]; if (b && !b.disabled) b.click(); };
    addEventListener('keydown', onKey); Bin.add(() => removeEventListener('keydown', onKey));
    count(); tally(); home();
  };

  /* ---------- 5-2 식 지도 ----------
     tag 는 그림 위 자리와 이름표, kd 는 이름표의 색 종류. ids 는 이 식으로 푸는 문제 유형 */
  const B = Batch(), t1 = 20, t2 = 28, X1 = B.at('X', t1), X2 = B.at('X', t2);
  const EQ = [
    { k: 'hrt', t: 'HRT', u: 'h', g: 0, w: '물이 머무는 시간 = 폭기조 부피 ÷ 유량', s: 'HRT = {V | Q}', n: '{[N:3,000 m³] | [N:10,000 m³/d]} × [N:24] = [R:7.2 h]', tag: { V: 'V 3,000 m³', Q: 'Q 10,000 m³/d' }, bad: '반송유량은 Q에 더하지 않아요. h로 물으면 24를 곱해요.', ids: ['hrt'], see: 'plant-1' },
    { k: 'srt', t: 'SRT', u: 'd', g: 0, w: '모노가 머무는 시간 = 가진 모노 ÷ 하루에 버리는 모노', s: 'SRT = {V·X | Q_w·X_r + Q_e·X_e}', n: '{[X:3,000 × 2,000] | [X:125 × 8,000]} = [R:6.0 d]', tag: { V: 'V 3,000 m³', X: 'X 2,000 mg/L', W: 'Qw 125 m³/d', Xr: 'Xr 8,000 mg/L' }, bad: '유출수 SS를 무시한다는 말이 없으면 Qe·Xe도 넣어요. 여기서는 유출수 SS를 0으로 보았어요.', ids: ['srt', 'srt-xe', 'v-srt'], skip: ['v-srt'], see: 'plant-1' },
    { k: 'qw', t: '폐기량 Qw', u: 'm³/d', g: 0, w: '하루에 버릴 부피 = 가진 모노 ÷ (SRT × 버리는 농도)', s: 'Q_w = {V·X | SRT·X_r}', n: '{[X:3,000 × 2,000] | [N:6] × [X:8,000]} = [R:125 m³/d]', tag: { V: 'V 3,000 m³', X: 'X 2,000 mg/L', W: 'Qw', Xr: 'Xr 8,000 mg/L' }, bad: '폭기조에서 바로 버리면 Xr 자리에 X를 넣어요. 그러면 Qw = V/SRT가 돼요.', ids: ['qw'], see: 'plant-1' },
    { k: 'fm', t: 'F/M', u: 'd⁻¹', g: 1, w: '하루에 준 BOD ÷ 가진 모노', s: 'F/M = {Q·S_0 | V·X}', n: '{[S:10,000 × 200] | [X:3,000 × 2,000]} = [R:0.33 d⁻¹]', tag: { Q: 'Q 10,000 m³/d', S0: 'S₀ BOD 200 mg/L', V: 'V 3,000 m³', X: 'X 2,000 mg/L' }, bad: '없앤 BOD가 아니라 들어온 BOD를 넣어요. X는 보통 MLSS예요.', ids: ['fm', 'fm-v', 'fm-x'], see: 'plant-3' },
    { k: 'vl', t: '용적부하', u: 'kg/m³·d', g: 1, w: '하루에 준 BOD ÷ 폭기조 부피', s: 'L_v = {Q·S_0 | V}', n: '{[S:10,000 × 200 ÷ 1,000] | [N:3,000]} = [R:0.67 kg/m³·d]', tag: { Q: 'Q 10,000 m³/d', S0: 'S₀ BOD 200 mg/L', V: 'V 3,000 m³' }, bad: 'g을 kg으로 바꾸는 1,000을 빠뜨리기 쉬워요.', ids: ['vload', 'vload-v'], see: 'plant-3' },
    { k: 'svi', t: 'SVI', u: 'mL/g', g: 2, w: '슬러지 1 g의 부피 = 30분 침강 부피 ÷ MLSS', s: 'SVI = {SV_{30} × 1,000 | X}', n: '{[N:250 mL/L] × 1,000 | [X:2,000 mg/L]} = [R:125 mL/g]', tag: { SV: 'SV30 250 mL/L', X: 'X 2,000 mg/L' }, bad: 'SV30이 25%로 주어지면 250 mL/L로 바꿔 넣어요.', ids: ['svi', 'sv-back'], see: 'plant-4' },
    { k: 'r', t: '반송비 R', u: '%', g: 2, w: '폭기조 농도 ÷ (반송슬러지 농도 − 폭기조 농도)', s: 'R = {X | X_r − X}', n: '{[X:2,000] | [X:8,000] − [X:2,000]} = [R:33%]', tag: { X: 'X 2,000 mg/L', Xr: 'Xr 8,000 mg/L', R: 'Qr = R × Q' }, bad: 'Xr을 안 주면 10⁶ ÷ SVI로 구해요. SV30만 주면 SV ÷ (100 − SV)예요.', ids: ['r-xr', 'r-svi', 'r-sv', 'x-from-r'], skip: ['r-sv'], see: 'plant-5' },
    { k: 'mu', t: 'μ (Monod)', u: 'd⁻¹', g: 3, w: '크는 속도 = 최고 속도 × 먹이 충분도', s: 'μ = μ_{max} × {S | K_s + S}', n: '[N:5.0] × {[S:1.13] | [N:20] + [S:1.13]} = [R:0.27 d⁻¹]', tag: { S: 'S 1.1 mg/L', X: '모노의 속도 μ' }, bad: 'μ는 μmax보다 클 수 없어요. 그런 보기는 먼저 지워요.', ids: ['mu', 'mu-word', 'ratio', 's-need', 'ks-find'], see: 'monod-1' },
    { k: 'se', t: '유출 S', u: 'mg/L', g: 3, w: '남는 먹이는 SRT가 정해요', s: 'S = {K_s(1 + k_d·θ_c) | θ_c(Y·k − k_d) − 1}', n: '{[N:20] × (1 + [N:0.1] × [N:6]) | [N:6] × ([N:5.0] − [N:0.1]) − 1} = [R:1.1 mg/L]', tag: { S: 'S 1.1 mg/L', Se: '유출 S도 1.1', W: 'θc = 6 d' }, bad: '식에 S₀가 없어요. 유입 농도는 함정으로 주어질 때가 많아요.', ids: ['s-eff'], see: 'plant-2' },
    { k: 'yo', t: 'Yobs', u: 'g/g', g: 4, w: '남은 몸의 수율 = 수율 ÷ (1 + 스스로 태운 몫)', s: 'Y_{obs} = {Y | 1 + k_d·θ_c}', n: '{[X:0.40] | 1 + [N:0.1] × [N:6]} = [R:0.25]', tag: { X: 'Y 0.40, kd 0.1 d⁻¹', W: 'θc = 6 d' }, bad: 'Yobs는 언제나 Y보다 작아요.', ids: ['yobs-srt'], see: 'cod-5' },
    { k: 'px', t: '슬러지 발생량', u: 'kg/d', g: 4, w: '하루에 새로 남는 몸 = 관측수율 × 먹은 COD', s: 'P_x = Y_{obs}·Q(S_0 − S)', n: '[X:0.25] × [S:10,000 × 320 ÷ 1,000] = [R:800 kg VSS/d]', tag: { Q: 'Q 10,000 m³/d', S0: 'S₀ COD 320 mg/L', W: 'Px 800 kg VSS/d' }, bad: 'MLSS로 물으면 VSS 비율로 나눠요. 800 ÷ 0.8 = 1,000 kg/d예요. 모노네 하수는 BOD로 200, COD로 320 mg/L예요.', ids: ['px', 'px-cod', 'px-ss'], skip: ['px', 'px-ss'], see: 'cod-5' },
    { k: 'o2', t: '산소요구량', u: 'kg/d', g: 4, w: '쓴 산소 = 먹은 COD − 몸이 된 COD', s: 'O_2 = Q(S_0 − S) − 1.42·P_x', n: '[S:3,200] − 1.42 × [X:800] = [O:2,064 kg/d]', tag: { Q: 'Q 10,000 m³/d', S0: 'S₀ COD 320 mg/L', O: '산소 2,064 kg/d', W: 'Px 800 kg VSS/d' }, bad: '1.42를 곱한 다음에 빼요. BOD₅로 주어지면 먼저 0.68로 나눠 최종 BOD로 바꿔요. 모노네 하수는 BOD로 200, COD로 320 mg/L예요.', ids: ['o2-day', 'o2-bod', 'o2-per'], skip: ['o2-per'], see: 'cod-4' },
    { k: 'th', t: 'ThOD', u: 'g/g', g: 4, lab: 'burn', w: '태우는 산소 = 산소 분자 수 × 32 ÷ 분자량', s: 'ThOD = {32 × 산소 분자 수 | 분자량}', n: '{32 × [O:6] | [S:180]} = [R:1.07 g O₂/g 포도당]', bad: '질소가 NH₃로 남는지 HNO₃까지 가는지 문제에서 확인해요.', ids: ['thod', 'thod-n', 'cell-cod'], see: 'cod-2' },
    { k: 'ln', t: 'μ (두 시각)', u: 'h⁻¹', g: 3, lab: 'flask', w: '크는 속도 = ln(나중 ÷ 처음) ÷ 걸린 시간', s: 'μ = {ln(X_2/X_1) | t_2 − t_1}', n: `{ln([X:${nf(X2, 1)}]/[X:${nf(X1, 1)}]) | [N:${t2}] − [N:${t1}]} = [R:${nf(Math.log(X2 / X1) / (t2 - t1), 3)} h⁻¹]`, bad: '상용로그로 계산하면 2.303으로 나눈 값이 나와요.', ids: ['mu-ln', 'xt', 't-need'], see: 'growth-4' },
    { k: 'td', t: '배가시간', u: 'h', g: 3, lab: 'flask', w: '두 배가 되는 시간 = 0.693 ÷ 크는 속도', s: 't_d = {ln2 | μ}', n: `{[N:0.693] | [N:${nf(Math.log(X2 / X1) / (t2 - t1), 3)} h⁻¹]} = [R:${nf(Math.LN2 / (Math.log(X2 / X1) / (t2 - t1)), 1)} h]`, bad: 'μ의 단위가 d⁻¹이면 답도 d로 나와요.', ids: ['td', 'td-n'], skip: ['td-n'], see: 'growth-4' },
  ];
  const GROUP = ['시간', '부하', '침전과 반송', '성장과 유출', '양론'], UNIT = ['h', 'd', 'd⁻¹', 'h⁻¹', 'mg/L', 'm³/d', 'kg/d', 'kg/m³·d', '%', 'mL/g', 'g/g'];
  /* 함께 답이 될 수 있어서 틀린 보기로 내지 않는 식 */
  const TWIN = { ln: ['mu', 'td'], td: ['ln', 'mu'], mu: ['ln', 'se'], se: ['mu'], srt: ['qw', 'px', 'yo'], qw: ['srt'], px: ['yo', 'srt'], yo: ['px', 'srt'], o2: ['px', 'yo'], fm: ['vl'], vl: ['fm'] }, inUnit = (e, u) => e.u === u || (e.k === 'mu' && u === 'h⁻¹');

  const atlas = (root, id) => {
    let cur = EQ[0], pop = 0, unit = null, quiz = null, won = 0;
    const eq = EqCard(null, ['', '', ''], ''), warn = el('p', { class: 'ex-warn' }), more = el('a', { class: 'btn', text: '그림으로 배우기' }), tri = el('div', { hidden: true });
    const chips = EQ.map(e => el('button', { type: 'button', class: 'ex-eq', onclick: () => show(e, true) }, e.t));
    const units = el('div', { class: 'ex-units' }, UNIT.map(u => el('button', { type: 'button', 'aria-pressed': 'false', text: u, onclick() { unit = unit === u ? null : u; paint(); const f = EQ.filter(e => inUnit(e, unit)); if (f.length && !f.includes(cur)) show(f[0], true); } })));
    const paint = () => { chips.forEach((b, i) => { b.setAttribute('aria-pressed', String(EQ[i] === cur)); b.classList.toggle('dim', !!unit && !inUnit(EQ[i], unit)); }); $$('button', units).forEach(b => b.setAttribute('aria-pressed', String(b.textContent === unit))); };
    const show = (e, hit) => { cur = e; pop = 0; eq.set(e.w, e.s, '= ' + e.n); warn.innerHTML = wj('<b>실수하기 쉬운 곳</b> ' + e.bad); more.href = '#' + e.see; tri.hidden = true; tri.replaceChildren(); paint(); if (hit) Show(eq); };
    const groups = el('div', { class: 'ex-gs' }, GROUP.map((name, i) => el('div', { class: 'ex-g' }, el('span', { text: name }), chips.filter((_, j) => EQ[j].g === i))));
    /* 문제를 읽고 식 고르기: 다섯 번 맞히면 별 */
    const game = el('div', { class: 'card' });
    const turn = () => {
      const r = Rng(), e = r.pick(EQ.filter(x => x !== quiz)), P = Prob.make(r.pick(e.ids.filter(x => !e.skip?.includes(x))), (r() * 1e9) >>> 0), face = x => `<span class="eqn ex-mini">${eqHTML(x.s)}</span>`; quiz = e;
      const near = r.shuffle(EQ.filter(x => x !== e && !TWIN[e.k]?.includes(x.k))).slice(0, 3);
      const dots = el('div', { class: 'ex-dots big', role: 'img', 'aria-label': `다섯 문제 가운데 ${won}문제` }, [0, 1, 2, 3, 4].map(i => el('u', { class: i < won ? 'o' : '' })));
      const nx = Btn('다음 문제', () => { turn(); FromTop(game); }, 'go'); nx.hidden = true;
      const ask = Ask({ q: P.stem, opts: r.shuffle([{ t: face(e), ok: true, why: `<b>${e.t}</b> 식이에요. ${e.w}.` }, ...near.map(x => ({ t: face(x), why: `${x.t} 식이에요. ${x.w}. 문제가 무엇을 주고 무엇을 묻는지 다시 읽어 봐요.` }))]), done(first) { if (first) won = Math.min(5, won + 1); $$('u', dots).forEach((n, i) => { n.className = i < won ? 'o' : ''; }); show(e); nx.hidden = false; if (won === 5) { Stars.give(id); } after(60, () => ShowTo($('.fb', game), nx)); } });
      game.replaceChildren(el('div', { class: 'ex-head' }, el('h2', { text: '이 문제는 어느 식에서 시작할까요?' }), dots), el('p', { class: 'note', text: won < 5 ? '계산은 하지 않아요. 첫 번에 맞힌 문제가 다섯이 되면 별을 받아요.' : '별을 받았어요. 더 풀어도 돼요.' }), ask.root, el('div', { class: 'row' }, nx));
    };
    const sc = Scene(root, {
      side: false, h: 290, hd: 'clamp(270px, calc(100vh - 360px), 380px)',
      panel: [el('div', { class: 'ex-atlas' }, el('div', { class: 'stack a' }, eq, warn), el('div', { class: 'stack b' }, el('h2', { text: '식은 그림의 어디를 재고 있을까요?' }), el('div', { class: 'ex-find' }, el('span', { text: '묻는 단위로 찾기' }), units), groups), el('div', { class: 'stack c' }, el('div', { class: 'row' }, Btn('이 식으로 한 문제', () => { const k = Rng().pick(cur.ids.filter(x => !cur.skip?.includes(x))); tri.hidden = false; tri.replaceChildren(el('div', { class: 'card' }, ProbCard(k, { hideSee: true }).root)); Show(tri, 'start'); }), more), tri))],
      below: [game],
    });
    sc.wrap.classList.add('stick');

    /* 무대: 고른 식이 쓰는 자리에 이름표가 선다 */
    let P = null, im = null, key = '';
    const seeds = Array.from({ length: 26 }, (_, i) => ({ u: (i * .7549 + .3) % 1, v: (i * .5698 + .1) % 1, p: i * 1.7 }));
    const COL = { V: PAL.N, Q: PAL.N, S0: PAL.S, S: PAL.S, Se: PAL.S, X: PAL.X, Xr: PAL.X, W: PAL.X, R: PAL.X, O: PAL.O, SV: PAL.X };
    const pin = (c, x, y, s, col, k, w) => {
      c.save(); c.font = `600 ${P.nar ? 13 : 16}px ${FONT}`; const tw = c.measureText(s).width + (P.nar ? 30 : 36), th = P.nar ? 26 : 32; x = clamp(x, tw / 2 + 6, w - tw / 2 - 6); c.translate(x, y); c.scale(k, k);
      c.shadowColor = '#04262e55'; c.shadowBlur = 10; c.shadowOffsetY = 3; c.fillStyle = '#fff'; c.beginPath(); c.roundRect(-tw / 2, -th / 2, tw, th, th / 2); c.fill(); c.shadowColor = 'transparent';
      c.fillStyle = col; c.beginPath(); c.arc(-tw / 2 + (P.nar ? 13 : 16), 0, P.nar ? 5 : 6, 0, TAU); c.fill(); c.fillStyle = PAL.ink; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(s, -tw / 2 + (P.nar ? 22 : 28), 1); c.restore();
    };
    Stage(sc.stagebox, g => {
      const { c, w, h } = g, t = g.calm ? 1 : g.t; pop += g.dt;
      const up = i => { const k = clamp((pop - i * .12) / .28, 0, 1); return g.calm ? 1 : k < 1 ? ease(k) * (1 + .18 * Math.sin(k * Math.PI)) : 1; };
      if (key !== w + 'x' + h) { key = w + 'x' + h; P = Props.plant(w, h); im = P.still(g); }
      if (cur.lab) {
        let gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#D9F3EC'); gr.addColorStop(1, '#CDEDEA'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = '#B4DDD8'; c.fillRect(0, h * .82, w, h);
        if (cur.lab === 'flask') {
          const fh = h * .7, xs = [w * .28, w * .72], ts = [t1, t2]; xs.forEach((x, i) => { const F = Props.flask(x, h * .86, fh, .55), n = Math.round(B.at('X', ts[i])); F.glass(c, t); F.clip(c, () => { for (let j = 0; j < n; j++) { const [a, b] = F.at(((j * .755 + .5) % 1) * 1.8 - .9, .08 + ((j * .57 + .3) % 1) * .88); Art.crowd(c, a + Math.sin(t + j) * 2, b, fh * .1, { a: j * 1.3, mood: 'chew' }); } }); F.shine(c); pin(c, x, h * .1, `${['t₁', 't₂'][i]} ${ts[i]} h,  ${['X₁', 'X₂'][i]} ${nf(B.at('X', ts[i]), 1)} mg/L`, PAL.X, up(i), w); });
          Art.arrow(c, w * .43, h * .52, w * .57, h * .52, { w: 7, col: PAL.ink });
        } else {
          const R = Math.min(w * .1, h * .2), cx = w * .27, cy = h * .47, a = R * .3; for (let i = 0; i < 6; i++) { const q = i / 6 * TAU - Math.PI / 2, x = cx + Math.cos(q) * R, y = cy + Math.sin(q) * R; for (const s of [-1, 1]) Art.atom(c, x + Math.cos(q + s * .55) * a * 1.7, y + Math.sin(q + s * .55) * a * 1.7, a * .62, 'H'); if (i < 6) Art.atom(c, x + Math.cos(q) * a * 1.95, y + Math.sin(q) * a * 1.95, a * .85, 'O'); } for (let i = 0; i < 6; i++) { const q = i / 6 * TAU - Math.PI / 2; Art.atom(c, cx + Math.cos(q) * R, cy + Math.sin(q) * R, a, 'C'); }
          for (let i = 0; i < 6; i++) Art.o2(c, w * .62 + (i % 3) * R * 1.15, cy - R * .5 + Math.floor(i / 3) * R, R * .3, .3 + Math.sin(t + i) * .12); Art.text(c, '+', w * .46, cy, { size: 34, w: 700, col: PAL.ink });
          pin(c, w * .27, h * .92, '포도당 분자 1개, 분자량 180', PAL.S, up(0), w); pin(c, w * .73, h * .92, '산소 분자 6개', PAL.O, up(1), w);
        }
        return;
      }
      c.drawImage(im, 0, 0, w, h); const { tank: T, clar: C, u, pipes, nar } = P, G = cur.tag, on = k => k in G;
      P.clipTank(c, () => { P.surface(c, t); }); P.bubbles(g, on('O') ? 1 : .5); P.fan(c, t);
      for (let i = 0; i < 4; i++) { const [x, y] = Props.along(pipes.in, (t * .1 + i / 4) % 1); Art.food(c, x, y, 6 * u, t + i); }
      seeds.slice(0, nar ? 13 : 26).forEach((s, i) => { const [x, y] = P.inTank(s.u, s.v); Art.crowd(c, x + Math.sin(t * .6 + s.p) * 6, y + Math.cos(t * .7 + s.p) * 4, (nar ? 24 : 32) * u, { a: s.p, mood: i % 3 ? 'happy' : 'chew' }); });
      P.blanket(c, .3, t); P.rake(c, t);
      for (let i = 0; i < 12; i++) { const [x, y] = Props.along(pipes.re, (t * .04 + i / 12) % 1); Art.floc(c, x, y, 5 * u, i % 4 + 1); }
      for (let i = 0; i < 3; i++) { const [x, y] = Props.along(pipes.wa, (t * .08 + i / 3) % 1); Art.floc(c, x, y, 5 * u, i + 1); }
      Art.drop(c, ...Props.along(pipes.ef, (t * .15) % 1), 7 * u);
      /* 식이 재는 곳을 밝힌다 */
      const glow = (x, y, ww, hh, r, col) => { c.save(); c.strokeStyle = '#fff'; c.lineWidth = 8; c.globalAlpha = .55 + .25 * Math.sin(t * 4); c.beginPath(); c.roundRect(x, y, ww, hh, r); c.stroke(); c.globalAlpha = 1; c.strokeStyle = col; c.lineWidth = 3.5; c.setLineDash([10, 7]); c.lineDashOffset = -t * 20; c.stroke(); c.restore(); };
      const ln = (pts, col) => { c.save(); c.lineJoin = 'round'; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.strokeStyle = '#fff'; c.lineWidth = 8; c.globalAlpha = .8; c.stroke(); c.globalAlpha = 1; c.strokeStyle = col; c.lineWidth = 4; c.setLineDash([12, 8]); c.lineDashOffset = -t * 34; c.stroke(); c.restore(); };
      if (on('V')) glow(T.x0 + 5, T.sf + 4, T.w - 10, T.y1 - T.sf - 10, 10, '#0B2F35');
      if (on('Q')) ln(pipes.in, '#0B2F35'); if (on('R')) ln(pipes.re, PAL.X); if (on('W')) ln(pipes.wa, PAL.X); if (on('Se')) ln(pipes.ef, PAL.S);
      if (on('SV')) { const x = T.x0 + T.w * .5, y = T.y1 - 22 * u, z = Math.min(T.h * .62, 210); Props.rect(c, x - 74 * u, y - z - 64 * u, 148 * u, z + 82 * u, 16, '#F7FCFB'); Props.cylinder(c, { x: x + 10 * u, y: y - 8, w: 50 * u, h: z, bed: .25, t, marks: false }); }
      const px = { V: [T.x0 + T.w * (nar ? .5 : .24), T.sf + (nar ? 24 : 34) * u], Q: [nar ? 60 : T.x0 * .55, P.gy - (nar ? 54 : 78) * u], S0: [nar ? 60 : T.x0 * .55, P.gy - (nar ? 18 : 38) * u], X: [T.x0 + T.w * (on('SV') ? (nar ? .5 : .82) : nar ? .5 : .6), on('SV') && nar ? T.y1 - 14 : T.sf + T.h * .52], S: [T.x0 + T.w * (nar ? .5 : .3), T.sf + T.h * .22], Se: [w - 70, P.gy - (nar ? 24 : 34) * u], Xr: [C.x, C.y1 - (nar ? 20 : 34) * u], W: [w - 60, P.reY - (nar ? 26 : 34) * u], R: [T.x0 + T.w * .5, P.reY - (nar ? 22 : 30) * u], O: [T.x0 + T.w * (nar ? .5 : .62), T.y1 - (nar ? 32 : 50) * u], SV: [T.x0 + T.w * .5, T.sf + T.h * (nar ? .12 : .1)] };
      Object.entries(G).forEach(([k, s], i) => { const [x, y] = px[k]; pin(c, x, y, s, COL[k], up(i), w); });
    }, { label: '처리장 단면 위에 고른 식이 쓰는 값의 자리가 표시된 그림' });
    show(cur); turn();
  };

  Course.add({
    id: 'exam', nav: '기사 문제', title: '기사 문제 연습장', topic: '계산 문제', q: '숫자가 바뀌어도 풀 수 있을까요?', lec: '수질환경기사 필기에 나오는 유형 71개예요. 네 단원의 그림과 이어져 있어요.',
    scenes: [
      { t: '징검다리 열 문제', d: '숫자가 매번 바뀌는 문제', core: true, mount: stones },
      { t: '식 지도', d: '식이 재는 자리와 단위', mount: atlas },
    ],
  });
}
