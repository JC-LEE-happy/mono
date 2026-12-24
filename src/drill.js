/* ============================================================
   drill.js  문제 엔진과 문제 카드
   유형은 problems.js 에서 Prob.add({...}) 로 넣는다.
     id    영문 이름            topic  'monod' | 'growth' | 'cod' | 'plant'
     name  유형 이름            see    관련 장면 주소('monod-1')
     make(r) 난수 r 로 숫자를 뽑아 문제 하나를 돌려준다.
       계산형 { stem, ans, d:소수 자리, unit, wrong:[[값, '왜 틀렸는지'], ...], steps:[['설명', '식'], ...], tip }
       개념형 { stem, opts:[{t, ok, why}, ...], steps, tip }
   ============================================================ */
/* 문제에서 쓰는 숫자 표시 */
const fitD = (v, d, e = .012) => { let n = d; while (n < d + 2 && Math.abs(+v.toFixed(n) - v) > e * Math.abs(v)) n++; return n; };   // 반올림하면 1.2 % 넘게 달라질 때만 한 자리 더
const nfx = (v, d) => nf(v, fitD(v, d));                                                                                    // 답과 보기: 0.40, 0.225
const pr = (v, n = 5) => +(+v).toPrecision(n);
const sg = (v, n = 5) => { const x = pr(v, n); return nf(x, (String(x).split('.')[1] || '').length); };          // 중간값: 따라 계산해도 답이 맞게 다섯 자리까지
const eul = n => (/[013678]$/.test(String(n)) ? '을' : '를');                                                               // 숫자 뒤의 을/를

const Prob = {
  types: [],
  add(...t) { this.types.push(...t); },
  get(id) { return this.types.find(t => t.id === id); },
  /* 같은 (id, seed) 이면 언제나 같은 문제가 나온다.
     보기 넷이 서로 8 % 넘게 떨어지고 진단용 오답이 모두 살아 있는 숫자가 나올 때까지 다시 뽑는다(최대 60번, 없으면 그중 가장 나은 것) */
  make(id, seed) {
    const T = this.get(id); let best = null;
    for (let k = 0; k < 60; k++) { const P = this.draw(T, seed, k); if (P.fit >= 1) return P; if (!best || P.fit > best.fit) best = P; }
    return best;
  },
  draw(T, seed, k) {
    const r = Rng(seed + k * 104729), q = T.make(r), d = q.d ?? 2, base = { id: T.id, seed, topic: T.topic, name: T.name, see: T.see, ...q, d };
    if (q.opts) return { ...base, fit: 1, opts: r.shuffle(q.opts.map(o => ({ ...o, why: o.ok ? '' : o.why }))) };
    /* 실수를 짚어 주는 오답에서 고른다. 정답이 늘 가운데 번호에 오지 않게, 정답보다 작은 오답을 몇 개 둘지 먼저 정한다 */
    const soft = w => /다시 확인해/.test(w[1]), all = (q.wrong || []).filter(w => isFinite(w[0]) && w[0] > 0), far = (x, y) => Math.abs(x - y) / Math.max(Math.abs(x), Math.abs(y));
    const hard = r.shuffle(all.filter(w => !soft(w))), lo = hard.filter(w => w[0] < q.ans), hi = hard.filter(w => w[0] >= q.ans), nlo = clamp(Math.floor(r() * 4), Math.max(0, 3 - hi.length), lo.length);
    const opts = [{ v: q.ans, ok: true }], push = (v, why) => { if (opts.length >= 4 || opts.some(o => far(o.v, v) < .05)) return 0; opts.push({ v, why }); return 1; };
    let kept = 0; for (const [v, why] of [...lo.slice(0, nlo), ...hi.slice(0, 3 - nlo), ...lo.slice(nlo), ...hi.slice(3 - nlo), ...all.filter(soft)]) kept += push(v, why);
    for (const m of r.shuffle([.5, 2, 1.5, .75, 1.25, .6, 3])) push(q.ans * m, '계산 과정을 한 단계씩 다시 확인해 보세요.');
    /* 네 보기의 소수 자리를 맞춘다. 정답보다 아주 작은 값과 1,000이 넘는 값만 따로 정한다 */
    const near = o => o.v > q.ans / 30 && o.v < 1000, D = Math.max(d, ...opts.filter(near).map(o => fitD(o.v, d, o.ok ? .012 : .03))), num = o => nf(o.v, near(o) ? D : fitD(o.v, d, .03));
    opts.forEach(o => { o.t = num(o) + (q.unit ? (/^[%가-힣]/.test(q.unit) ? '' : ' ') + q.unit : ''); });
    const steps = q.steps.map(x => [...x]), last = [...steps].reverse().find(x => /\[R:/.test(x[1] || ''));
    if (last) { const j = last[1].lastIndexOf('[R:'); last[1] = last[1].slice(0, j) + last[1].slice(j).replace(/^\[R:[^\]]*/, '[R:' + opts[0].t); }
    opts.sort((x, y) => x.v - y.v);
    const gap = Math.min(...opts.slice(1).map((o, i) => far(o.v, opts[i].v))), need = Math.min(3, all.length);
    if (r() > .6) opts.reverse();                                // 보기는 작은 값부터, 가끔은 큰 값부터
    /* 정답과 자릿수만 다른 보기는 흔한 실수라서 남기되, 늘 짝으로 보이지는 않게 셋 중 하나꼴로만 */
    const twin = opts.some(o => !o.ok && Math.abs(Math.log10(o.v / q.ans) - Math.round(Math.log10(o.v / q.ans))) < .003) && r() > .33;
    return { ...base, steps, opts, fit: kept >= need && gap >= .08 ? (twin ? .95 : 1) : .5 * Math.min(1, kept / (need || 1)) + .4 * Math.min(1, gap / .08) };
  },
  /* 기록: {유형: [푼 수, 맞힌 수, 마지막 결과(1/0), 최근 세 번('101')]} */
  log(id, ok) { const a = Store.get('prob', {}), [n, k, , h = ''] = a[id] || [0, 0], v = ok ? 1 : 0; Store.set('prob', { ...a, [id]: [n + 1, k + v, v, (h + v).slice(-3)] }); },
  rec(id) { return Store.get('prob', {})[id] || [0, 0, null]; },
};

/* 풀이 단계 목록 */
const Steps = list => el('ol', { class: 'steps' }, (list || []).map(([t, e]) => el('li', {}, el('div', { style: { display: 'grid', gap: '4px' } }, t && el('p', { html: wj(t) }), e && Eqn(e)))));

/* 문제 카드. ProbCard('monod-mu', {done(맞음){}, next:'다음 문제', onNext(){}, title:false}) */
function ProbCard(id, o = {}) {
  const root = el('article', { class: 'prob' });
  let P, shown = 0, over = false, born = 0;
  const load = seed => {
    const face = q => q && q.stem + q.opts.find(x => x.ok).t, old = face(P); let n = 0;              // 방금 푼 것과 같은 문제가 바로 또 나오지 않게
    do P = Prob.make(id, seed ?? (Math.random() * 1e9) >>> 0); while (seed == null && face(P) === old && ++n < 12); shown = 0; over = false; born = performance.now();
    const fb = Fb(), sol = el('div', {}), hint = Btn('한 단계 힌트', () => { shown++; draw(); });
    const draw = () => { sol.replaceChildren(shown ? Steps(over ? P.steps : P.steps.slice(0, shown)).valueOf() : ''); hint.hidden = over || shown >= P.steps.length - 1 || P.steps.length < 2; };
    const bs = P.opts.map((x, i) => el('button', { type: 'button', class: 'opt', onclick() { pick(i); } }, el('i', { text: i + 1 }), el('span', { html: wj(x.t) })));
    const foot = el('div', { class: 'row' }, hint);
    const pick = i => {
      if (over || performance.now() - born < 350) return; over = true; const x = P.opts[i], ok = !!x.ok;
      bs.forEach((b, j) => { b.disabled = true; if (P.opts[j].ok) b.classList.add('ok'); }); if (!ok) bs[i].classList.add('no');
      fb[ok ? 'ok' : 'no'](ok ? '<b>정답이에요.</b> ' + (P.tip || '') : `<b>${P.ans == null || /다시 확인해/.test(x.why || '') ? '아쉬워요.' : '이 답이 나온 까닭:'}</b> ${x.why || '한 단계씩 다시 따라가 볼까요?'}`);
      shown = P.steps.length; draw(); hint.remove();
      add(foot, o.onNext && Btn(o.next || '다음 문제', o.onNext, 'go'), Btn('숫자 바꿔 다시', () => { load(); FromTop(root); }, o.onNext ? '' : 'go'), P.see && !o.hideSee && el('a', { class: 'btn', href: '#' + P.see, text: '그림으로 다시 보기' }));
      Show(fb); Prob.log(id, ok); o.done?.(ok, P);
    };
    draw();
    root.replaceChildren(); add(root, o.title !== false && el('h3', { text: P.name }), el('p', { class: 'stem', html: wj(P.stem) }), el('div', { class: 'opts' }, bs), fb, sol, foot);
  };
  load(o.seed);
  return { root, load, get P() { return P; } };
}
