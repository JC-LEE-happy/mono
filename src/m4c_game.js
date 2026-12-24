/* ============================================================
   m4c_game.js  4-6 모노 처리장 30일 (운전 게임)
     1. 규칙   화면을 모르는 순수 함수. 일정, 하루 진행, 되감기, 채점, 까닭 찾기
     2. 글     사건 카드, 전화, 현미경의 문장
     3. 그림   처리장과 동네, 강, 현미경 속
     4. 부품   머리줄, 계기, 손잡이
     5. 진행   부품과 규칙을 잇는다
   규칙은 장면의 rules 로 내보낸다. 자동 검사가 화면 없이 30일을 돌려 볼 때 쓴다.
   ============================================================ */
{
  /* ------------------------------------------------------------
     1. 규칙
     ------------------------------------------------------------ */
  const DAYS = 30, STEPS = 100, LIMIT = 10;                    // 하루는 100걸음. BOD와 SS가 모두 10 mg/L 이하면 좋은 날
  const KNOBS = {
    Qw: { name: '폐기', unit: 'm³/d', reply: '1~2주', min: 0, max: 400, step: 25 },
    Qr: { name: '반송', unit: 'm³/d', reply: '하루', min: 2000, max: 12000, step: 500 },
    A: { name: '바람', unit: '%', reply: '몇 시간', min: 20, max: 100, step: 5 },
  };
  const ramp = (x, a, b) => clamp((x - a) / (b - a), 0, 1);
  const mean = (rows, f) => rows.reduce((s, x) => s + f(x), 0) / (rows.length || 1);

  /* d일째의 바깥 사정. 두 번째 판(round 2)은 6~7일이 송풍기 고장이고, pick 은 그때 고른 대책(rent 빌리기, store 저류, hold 버티기) */
  const outside = (d, round = 1, pick = 'hold') => {
    const o = { Q: 10000, BOD: 200, cap: 100, lock: false, rent: 0 }, first = d === 6 || d === 7;
    if (first && round === 1) o.BOD = 380;
    if (first && round === 2) { o.cap = pick === 'rent' ? 60 : 25; o.rent = pick === 'rent' ? 50 : 0; if (pick === 'store') o.Q = 5000; }
    if (round === 2 && pick === 'store' && d >= 8 && d <= 11) o.Q = 12500;
    if (d >= 11 && d <= 13) o.lock = true;
    if (d === 16 || d === 17) { o.Q = 25000; o.BOD = 85; }
    if (d >= 22) o.BOD = 80;
    return o;
  };

  /* 한 판. log 는 하루 기록, trace 는 하루 열 번 잰 계기, saves[d] 는 d일째 0시의 저장본 */
  const zero = () => ({ bod: 0, ss: 0, cost: 0, air: 0, food: 0, young: 0, left: 0, over: 0, bulk: 0, pin: 0, small: 0, Qw: 0, Qr: 0, A: 0, DOlow: 99, hTop: 0 });
  const snap = R => ({ plant: R.P.save(), knob: { ...R.knob } });
  const newRun = (round = 1) => {
    const P = PlantSim(), R = { round, P, day: 1, step: 0, pick: null, knob: { Qw: P.Qw, Qr: P.Qr, A: P.A }, log: [], trace: [], saves: [], sum: zero() };
    R.saves[1] = snap(R);
    return R;
  };
  /* 한 걸음(0.01일). 하루가 끝나면 그날의 기록을 돌려준다 */
  const tick = R => {
    const { P, knob, sum } = R, o = outside(R.day, R.round, R.pick);
    Object.assign(P, { Q: o.Q, BOD: o.BOD, cap: o.cap, Qw: o.lock ? 0 : knob.Qw, Qr: knob.Qr, A: knob.A });
    P.step(1 / STEPS); R.step++;
    sum.bod += P.bod() / STEPS; sum.ss += P.Xe / STEPS; sum.cost += (P.cost() + o.rent) / STEPS;
    for (const k in P.why) sum[k] += P.why[k] / STEPS;
    for (const k in P.dirt) sum[k] += P.dirt[k] / STEPS;
    sum.Qw += P.Qw / STEPS; sum.Qr += P.Qr / STEPS; sum.A += P.A / STEPS;
    sum.DOlow = Math.min(sum.DOlow, P.DO); sum.hTop = Math.max(sum.hTop, P.h);
    const now = { FM: P.FM, srt: P.srt, DO: P.DO, SVI: P.SVI, h: P.h, X: P.X, pf: P.pf };
    if (R.step % 10 === 0) R.trace.push({ t: R.day - 1 + R.step / STEPS, ...now, ...P.why });
    if (R.step < STEPS) return null;
    const rec = { d: R.day, ok: sum.bod <= LIMIT && sum.ss <= LIMIT, ...sum, ...now };
    R.log.push(rec); R.day++; R.step = 0; R.sum = zero(); R.saves[R.day] = snap(R);
    return rec;
  };
  /* day일째 0시로 돌아간 새 판. 그 전날까지의 기록은 물려받는다 */
  const rewind = (R, day) => {
    const z = R.saves[day], N = newRun(R.round);
    N.P.load(z.plant);
    return Object.assign(N, { day, knob: { ...z.knob }, pick: day > 6 ? R.pick : null, log: R.log.slice(0, day - 1), trace: R.trace.filter(q => q.t < day - 1 + 1e-6), saves: R.saves.slice(0, day + 1) });
  };

  /* 채점. 운영비가 115를 넘으면 한 단계 내려가고, 97 이하로 28일을 지키면 도장을 받는다 */
  const GRADES = ['모노들이 이사 갔어요', '수습 소장', '믿음직한 소장', '베테랑 소장'];
  const grade = log => {
    const good = log.filter(x => x.ok).length, cost = mean(log, x => x.cost), rank = [15, 22, 28].filter(n => good >= n).length, docked = rank > 0 && cost > 115;
    const i = rank - docked;
    return { good, cost, docked, i, name: GRADES[i], thrifty: good >= 28 && cost <= 97 };
  };

  /* 나쁜 날이 이어진 묶음들 */
  const badSpans = log => log.reduce((out, x) => {
    const last = out[out.length - 1];
    if (!x.ok) last?.b === x.d - 1 ? (last.b = x.d) : out.push({ a: x.d, b: x.d });
    return out;
  }, []);
  const EVENT_DAYS = [6, 11, 16, 22];
  const COUNT = ['', '하루', '이틀', '사흘', '나흘', '닷새', '엿새', '이레', '여드레', '아흐레', '열흘'];
  const nDays = n => COUNT[n] || n + '일';
  /* 기록 그대로 from일째부터 to일째까지 다시 돌린다. turn 은 그날의 기록을 보고 바꿀 손잡이를 돌려준다 */
  const replay = (R, from, to, turn, pick = R.pick) => {
    const N = newRun(R.round); N.P.load(R.saves[from].plant); Object.assign(N, { day: from, pick });
    while (N.day <= to) { if (!N.step) { const x = R.log[N.day - 1]; N.knob = { Qw: x.Qw, Qr: x.Qr, A: x.A ?? 50, ...turn?.(x) }; } tick(N); }
    return N.log;
  };
  /* 손잡이 하나만 다르게 돌렸다면. 바람은 모자라거나 남은 날에만 고친다 */
  const LEVERS = {
    airUp: [70, 90].map(v => x => ({ A: x.DOlow < 1.6 ? Math.max(x.A, v) : x.A })), airDown: [25, 35, 50].map(v => x => ({ A: x.DO > 3 ? Math.min(x.A, v) : x.A })),
    retUp: [6000, 9000].map(v => x => ({ Qr: Math.max(x.Qr, v) })), retDown: [3000].map(v => x => ({ Qr: Math.min(x.Qr, v) })),
    wasteUp: [200, 275].map(v => x => ({ Qw: Math.max(x.Qw, v) })), wasteDown: [0, 75].map(v => x => ({ Qw: Math.min(x.Qw, v) })),
  };
  /* 같은 만큼 듣는 손잡이가 여럿이면 물을 더럽힌 것과 가까운 쪽을 앞에 둔다 */
  const NEAR = { over: ['blower', 'retUp', 'airUp', 'wasteUp', 'wasteDown'], bulk: ['blower', 'airUp', 'retUp', 'wasteDown'], pin: ['airDown', 'wasteUp', 'retDown'], small: ['wasteDown', 'retUp', 'airUp'], left: ['blower', 'airUp', 'retUp', 'wasteDown'] };
  /* 한 묶음의 까닭. 가까운 사건의 첫날, 이틀 전, 앞선 사건의 차례로, 손잡이 하나로 나쁜 날이 절반 넘게 줄어드는 날을 찾는다.
     main 물을 더럽힌 것, key 고쳤어야 할 손잡이, from 되감을 날, gain 손잡이마다 줄어드는 날 수 */
  const cause = (R, s) => {
    const memo = R.causes ||= {}, id = s.a + '-' + s.b; if (memo[id]) return memo[id];
    const n = s.b - s.a + 1, part = R.log.slice(s.a - 1, s.b), bad = log => log.filter(x => x.d >= s.a && !x.ok).length;
    const main = ['over', 'left', 'bulk', 'pin', 'small'].reduce((p, q) => (mean(part, x => x[q]) > mean(part, x => x[p]) ? q : p));
    const past = EVENT_DAYS.filter(d => d <= s.a), starts = [...new Set([...past.slice(-1), Math.max(1, s.a - 2), ...past.slice(0, -1).reverse(), 1])]; let best = null;
    for (const from of starts) {
      const gain = {}; for (const k in LEVERS) gain[k] = n - Math.min(...LEVERS[k].map(f => bad(replay(R, from, s.b, f))));
      if (R.round === 2 && from <= 6 && s.a >= 6 && R.pick !== 'rent') gain.blower = n - bad(replay(R, from, s.b, null, 'rent'));
      const top = Math.max(...Object.values(gain)), key = [...NEAR[main], ...Object.keys(gain)].find(k => gain[k] >= Math.max(1, .8 * top));
      if (!best || top >= best.top + Math.max(1, n * .15)) best = { main, from, key, gain, top };
      if (best.top > n / 2) break;
    }
    return (memo[id] = best);
  };
  /* 까닭을 한두 문장으로. 첫 문장은 먼저 어긋난 것, 둘째 문장은 함께 어긋난 손잡이와 겹친 사건 */
  const story = (R, s) => {
    const { a, b } = s, c = cause(R, s), { main, from, gain, top } = c, log = R.log, part = log.slice(a - 1, b), seen = log.slice(Math.max(1, Math.min(from, a - 3)) - 1, b), n = nDays(b - a + 1), avg = k => mean(part, x => x[k]);
    const low = k => Math.min(...seen.map(x => x[k])), high = k => Math.max(...seen.map(x => x[k])), over = part.filter(x => x.hTop > 2).length;
    /* 바람이 모자라 사상균이 늘고, 그래서 층이 넘친 때는 바람을 먼저 말한다 */
    const dry = seen.find(x => x.DOlow < 1.2)?.d, air = R.round === 2 && dry >= 6 && dry <= 7 && gain.blower ? 'blower' : 'airUp', key = main === 'over' && c.key === 'retUp' && dry <= a + 1 && gain[air] >= .3 * top ? air : main === 'pin' && !NEAR.pin.includes(c.key) && high('DO') > 4 ? (seen.some(x => (x.d < 11 || x.d > 13) && x.srt > 15 && x.Qw < 100) ? 'both' : 'airDown') : c.key || (dry && (R.round === 2 && dry >= 6 && dry <= 7 ? 'blower' : 'airUp'));
    const dip = dry || seen.reduce((p, q) => (q.DOlow < p.DOlow ? q : p)).d, DO = nf(Math.min(...log.slice(dip - 1, dip + 2).map(x => x.DOlow)), 1), when = dip === 1 ? '첫날부터' : dip + '일째', thin = main !== 'over' && main !== 'pin' ? ', 폭기조에는 모노가 모자라' : '';
    const root = {
      blower: `${when} 송풍기가 고장 나 DO가 ${DO} mg/L까지 떨어졌고,`, airUp: `${when} 바람이 모자라 DO가 ${DO} mg/L까지 떨어졌고,`,
      airDown: `${a >= 22 ? '연휴에 먹이가 줄었는데 바람이 많아' : '먹이에 비해 바람이 많아'} DO가 ${nf(high('DO'), 1)} mg/L까지 올랐고,`,
      both: `${a >= 22 ? '연휴에 먹이가 줄었는데 ' : ''}바람이 많고 버리는 양도 적어`,
      retUp: (a === 16 || a === 17 ? '비로 유량이 2.5배가 되자 모노가 침전지로 떠밀렸고' : `${a >= 11 && a <= 15 ? '탈수기가 고장 난 동안 ' : ''}반송이 ${avg('Qr') < 3000 ? '적어' : '모자라'} 모노가 침전지에 쌓였고`) + (thin || ','),
      retDown: `반송이 많아 모노가 폭기조에 몰렸고, F/M이 ${nf(low('FM'), 2)} d⁻¹까지 떨어진 탓에`,
      wasteUp: main !== 'over' ? `버리는 양이 적어 SRT가 ${high('srt') > 30 ? '30일 넘게' : nf(high('srt')) + '일까지'} 늘었고,` : a === 16 || a === 17 ? '버린 양이 적어 모노가 많던 때 비가 와서 침전지로 떠밀렸고,' : '버리는 양이 적어 남는 모노가 침전지에 쌓였고,',
      wasteDown: `버리는 양이 많아 SRT가 ${nf(low('srt'), 1)}일까지 짧아졌고,`,
    }[key] || '';
    const end = {
      over: ['blower', 'airUp', 'wasteDown'].includes(key) ? `사상균이 늘어 ${nDays(over)} 동안 침전지 층이 넘쳤어요.` : `층이 ${nf(high('hTop'), 1)} m까지 올라 ${nDays(over)} 동안 넘쳤어요.`,
      left: `먹이가 남은 물이 ${n} 동안 나갔어요.`, bulk: `사상균 때문에 가라앉지 않은 플록이 ${n} 동안 흘러 나갔어요.`, pin: `부서진 플록이 ${n} 동안 흘러 나갔어요.`, small: `뭉치지 못한 어린 모노가 ${n} 동안 흘러 나갔어요.`,
    }[main];
    const also = main !== 'over' ? [] : [key !== 'wasteUp' && avg('Qw') < 75 && gain.wasteUp > top / 3 && '폐기', key !== 'retUp' && gain.retUp > top / 3 && '반송'].filter(Boolean);
    const late = main !== 'over' ? [] : [a < 11 && b >= 11 && '탈수기 고장', a < 16 && b >= 16 && '비'].filter(Boolean), more = late.join('과 ') + '까지 겹쳤어요.', both = also.join('와 ') + (also.slice(-1)[0] === '폐기' ? '가' : '이');
    return `${root} ${end}`.trim() + (late.length ? ` ${also.length ? both + ' 모자라 ' : ''}층이 내려가기 전에 ${more}` : also.length && over > 5 ? ` ${also.join('와 ')}도 모자라 층이 좀처럼 내려가지 않았어요.` : '');
  };
  /* 가장 길게 나빴던 묶음. 결과를 처음 펼칠 때 이 묶음의 까닭을 말한다 */
  const worstSpan = log => badSpans(log).sort((p, q) => q.b - q.a - (p.b - p.a) || p.a - q.a)[0];
  /* 현미경의 답: 최근 사흘 동안 SVI를 가장 크게 흔든 까닭. 그 일이 이미 끝났으면 끝날 무렵의 사흘을 본다 */
  const lensOf = R => {
    const T = R.trace, all = q => q.air + q.food + q.young, pin = R.P.SVI < 100; let end = T.length;
    if (!pin) while (end > 0 && all(T[end - 1]) < 15) end--;
    const win = T.slice(Math.max(0, (end || T.length) - 30), end || T.length), span = k => [Math.min(...win.map(q => q[k])), Math.max(...win.map(q => q[k]))];
    const push = { air: mean(win, q => q.air), food: mean(win, q => q.food), young: mean(win, q => q.young) };
    return { pin, key: pin ? 'over' : Object.keys(push).sort((p, q) => push[q] - push[p])[0], push, DO: span('DO'), FM: span('FM'), srt: span('srt') };
  };

  /* 결과 화면 해설에 쓰는 세 가지 실험. 손잡이 하나만 바꾸고 나머지는 그대로 둔다 */
  const days = (P, n) => { for (let i = 0; i < Math.round(n * STEPS); i++) P.step(1 / STEPS); return P; };
  const trial = (plant, knob, n, read, every = .25) => { const P = PlantSim(); P.load(plant); Object.assign(P, knob); const out = [[0, read(P)]]; for (let t = every; t <= n + 1e-6; t += every) out.push([t, read(days(P, every))]); return out; };
  const experiments = () => {
    const calm = days(PlantSim(), 10).save(), shock = air => { const P = days(PlantSim(), 5); P.BOD = 380; P.A = air; days(P, 2); P.BOD = 200; P.A = 50; return days(P, 1).save(); };
    const full = shock(80), ill = shock(50), share = rows => { const a = rows[0][1], b = rows[rows.length - 1][1]; return rows.map(([t, v]) => [t, 100 * (v - a) / (b - a)]); };
    /* 효과가 나는 속도: 마지막에 바뀔 몫 가운데 지금까지 바뀐 % */
    const reply = { A: share(trial(calm, { A: 70 }, 14, P => P.DO)), Qr: share(trial(full, { Qr: 8000 }, 14, P => P.h)), Qw: share(trial(calm, { Qw: 250 }, 14, P => P.X)) };
    /* SVI가 나빠진 뒤 폐기를 그대로 둔 것과 끝까지 올린 것 */
    const waste = [125, 400].map(Qw => ({ Qw, SVI: trial(ill, { Qw }, 7, P => P.SVI), FM: trial(ill, { Qw }, 7, P => P.FM) }));
    /* 반송을 늘린 하루: 폭기조와 침전지의 모노(톤) */
    const V = PLANT.V / 1e6, ton = P => [P.X * V, P.Mc / 1000], move = [3500, 8000].map(Qr => { const rows = trial(full, { Qr }, 1, ton, 1); return { Qr, was: rows[0][1], now: rows[1][1] }; });
    return { reply, waste, move };
  };

  /* ------------------------------------------------------------
     2. 글
     카드  t 제목, fact 내일 일어날 일, q 물음, opts 보기, hint 손잡이를 고칠 때 떠올릴 말, icon 작은 그림
     ------------------------------------------------------------ */
  const CARDS = {
    spice: {
      day: 5, icon: 'jar', t: '김치 공장 세척수', fact: '내일부터 이틀 동안 유입 BOD가 200에서 380 mg/L로 올라요.', q: '가장 먼저 움직일 계기는 무엇일까요?',
      opts: [
        { t: 'F/M과 DO', ok: true, why: '먹이가 늘면 모노가 산소를 더 써요. F/M은 올라가고 DO는 몇 시간 안에 떨어져요.' },
        { t: 'SRT', why: 'SRT는 하루에 버리는 양이 정해요. 먹이가 늘어도 이틀 사이에는 거의 그대로예요.' },
        { t: 'SVI', why: 'SVI는 하루이틀 늦게 따라와요. 그보다 먼저 흔들리는 계기가 있어요.' },
      ],
      hint: '몇 시간 안에 효과가 나는 손잡이를 미리 돌려 두세요.',
    },
    blower: {
      day: 5, icon: 'fan', t: '송풍기 고장', fact: '내일부터 이틀 동안 바람이 25%까지만 나와요.', q: '어떻게 버틸까요?',
      opts: [
        { t: '송풍기 빌리기', sub: '바람 60%까지, 하루 운영비 +50', pick: 'rent', why: '바람이 60%까지 나와요. 돈은 들지만 모노는 평소처럼 숨을 쉬어요.' },
        { t: '유입을 절반 저류하기', sub: '이틀은 5,000 m³/d, 뒤의 나흘은 12,500 m³/d', pick: 'store', why: '먹이가 절반이라 산소도 덜 들어요. 모아 둔 물은 8일째부터 나흘에 나눠 받아요.' },
        { t: '그대로 버티기', sub: '돈은 들지 않아요', pick: 'hold', why: '이틀 동안 DO가 바닥이에요. 먹이가 남은 물이 나갈 거예요.' },
      ],
      hint: pick => (pick === 'rent' ? '바람이 60%까지 나와요. DO를 보면서 이틀을 버텨요.' : '이틀은 바람이 25%에서 막혀요. DO와 방류수가 어떻게 되는지 보세요.'),
    },
    lock: {
      day: 10, icon: 'drum', t: '탈수기 고장', fact: '내일부터 사흘 동안 슬러지를 버릴 수 없어요. 폐기 손잡이도 잠겨요.', q: '반송을 그대로 두면 남는 모노는 어디에 쌓일까요?',
      opts: [
        { t: '침전지 바닥', ok: true, why: '침전지에서 돌려보내는 양은 반송이 정해요. 남는 모노는 바닥에 쌓여 층이 높아져요.' },
        { t: '폭기조', why: '폭기조의 모노는 물을 따라 침전지로 넘어가요. 그다음에 멈추는 곳이 있어요.' },
        { t: '강', why: '층이 2 m보다 낮으면 강으로는 거의 나가지 않아요. 그 전에 쌓이는 곳이 있어요.' },
      ],
      hint: '반송을 늘리면 폭기조로 옮겨 둘 수 있어요. 옮긴 모노도 숨을 쉬니 DO를 함께 보세요.',
    },
    rain: {
      day: 15, icon: 'cloud', t: '비 소식', fact: '내일부터 이틀 동안 유량이 10,000에서 25,000 m³/d로 늘고, BOD는 85 mg/L로 묽어져요.', q: '가장 조심할 곳은 어디일까요?',
      opts: [
        { t: '침전지 슬러지층', ok: true, why: '물살이 세지면 폭기조의 모노가 침전지로 떠밀려 가요. 층이 2 m를 넘으면 강으로 넘쳐요.' },
        { t: '폭기조 DO', why: '하루 먹이는 2,000에서 2,125 kg으로 조금 늘 뿐이에요. DO는 크게 흔들리지 않아요.' },
        { t: '굶는 모노', why: '묽어진 만큼 물이 많아요. 하루 먹이는 2,125 kg으로 평소와 비슷해요.' },
      ],
      hint: '침전지로 떠밀려 온 모노를 바로 되돌려 보낼 손잡이를 돌려 두세요.',
    },
  };
  const CALLS = {
    rise: {
      day: 9, icon: 'phone', t: '침전지에서 온 전화', said: '침전지에서 슬러지 덩어리가 떠올라요. 거품에 기체가 섞였어요.', q: '무슨 일일까요?',
      opts: [
        { t: '질산이 질소 기체로 바뀌었어요', ok: true, why: '침전지에 오래 머물면 산소가 떨어지고, 질산이 질소 기체로 바뀌며(탈질) 슬러지를 띄워요. 반송을 늘려 오래 두지 않으면 가라앉아요.' },
        { t: '사상균이 늘었어요', why: '사상균은 층을 부풀려요. 기체가 섞인 덩어리를 띄우지는 않아요.' },
        { t: '독성 물질이 들어왔어요', why: '독성 물질이 오면 모노가 죽어 물이 흐려져요. 기체라는 말을 다시 보세요.' },
      ],
    },
    foam: {
      day: 20, icon: 'phone', t: '폭기조에서 온 전화', said: '폭기조에 갈색 거품이 끈끈하게 덮였어요. 어제 식당가에서 기름이 많이 들어왔대요.', q: '거품을 만든 것은 무엇일까요?',
      opts: [
        { t: '노카르디아(Nocardia)', ok: true, why: '기름을 좋아하고 천천히 자라는 균이에요. 기름을 막고, 폐기를 늘려 SRT를 줄이면 밀려나요.' },
        { t: '세제', why: '세제 거품은 희고 가벼워요. 갈색이고 끈끈하다는 말을 다시 보세요.' },
        { t: '어린 슬러지', why: '어린 슬러지의 거품도 희어요. 기름을 좋아하는 균을 떠올려 보세요.' },
      ],
    },
  };
  const LENS_OPTS = { air: '바람 부족', food: '먹이 과다', young: '어린 슬러지', over: '바람 과다·굶김' };
  /* 현미경에서 맞혔을 때: 지금 상태(p)에서 고칠 손잡이 */
  const LENS_FIX = {
    air: p => p.DO < 2 && p.A >= p.cap && p.cap < 100 ? '산소가 모자라면 사상균이 플록 만드는 균을 이겨요. 지금은 송풍기가 이만큼밖에 못 보내요. 고치고 나면 바람을 올려 DO를 2 mg/L 위로 돌려놓아요.' : p.DO < 2 ? '산소가 모자라면 사상균이 플록 만드는 균을 이겨요. 바람을 올려 DO를 2 mg/L 위로 돌려놓아요.' : `산소가 모자라던 때 사상균이 늘었어요. DO는 이미 ${nf(p.DO, 1)} mg/L로 돌아왔어요. ${p.h > 1.2 ? '이제 반송을 늘려 침전지 층을 낮춰요.' : '바람을 지키면 SVI는 며칠에 걸쳐 내려와요.'}`,
    food: p => p.h > 1.2 ? '모노가 침전지에 몰려 폭기조의 먹이가 남았어요. 반송을 늘려 모노를 불러와요.' : '모노에 비해 먹이가 많았어요. 폐기를 줄여 모노를 지키고 바람을 함께 올려요.',
    young: p => (p.Qw > 150 ? '버리는 양이 많아 SRT가 짧아졌어요. 폐기를 줄여요. 모노 수가 돌아오는 데는 1~2주가 걸려요.' : '모노가 침전지에 몰리거나 떠내려가서 SRT가 짧아졌어요. 반송을 늘려 모노를 불러와요.'),
    over: p => p.doav > 3.6 ? '먹이에 비해 바람이 세서 플록이 부서졌어요. 바람을 줄여요.' : '먹이가 모자란 채 오래 머물러 플록이 부서졌어요. 폐기를 늘려 모노 수를 먹이에 맞춰요.',
  };
  /* 틀렸을 때: 사흘 기록에서 반대 증거를 짚어 준다 */
  const lensNo = (k, z) => {
    if (k === 'over') return '플록이 부서진 모습은 아니에요. 보라색 실이 플록 사이로 뻗어 있어요.';
    if (!z.pin && z.push[k] > 8) return '그 탓도 있어요. 하지만 더 크게 흔든 까닭이 있어요.';
    const less = ' 그 탓은 작았어요. 더 크게 흔든 까닭이 있어요.';
    return {
      air: z.DO[0] < 2 ? `DO가 ${nf(z.DO[0], 1)} mg/L까지 떨어졌지만${less}` : `DO는 ${nf(z.DO[0], 1)} mg/L 아래로 내려가지 않았어요.`,
      food: z.FM[1] > .4 ? `F/M이 ${nf(z.FM[1], 2)} d⁻¹까지 올랐지만${less}` : `F/M은 가장 높을 때도 ${nf(z.FM[1], 2)} d⁻¹였어요.`,
      young: z.srt[0] < 3 ? `SRT가 ${nf(z.srt[0], 1)}일까지 짧아졌지만${less}` : `SRT는 ${nf(z.srt[0], 1)}일보다 짧지 않았어요.`,
    }[k];
  };
  /* 플록이 잘게 부서진 상태. 계기, 현미경, 모노의 말이 같은 때에 알린다 */
  const Pinned = p => p.pf > .6;
  /* 모노가 먼저 말을 거는 때. 앞에 있는 것이 더 급하다 */
  const WATCH = [
    { k: 'air', on: p => p.DO < 1, mood: 'wow', t: p => (p.A >= p.cap ? '숨이 차요. 지금은 송풍기가 이만큼밖에 못 보내요.' : '숨이 차요. 바람을 더 보내 주세요.') },
    { k: 'over', on: p => p.h > 2, mood: 'wow', t: '침전지 층이 2 m를 넘었어요. 슬러지가 강으로 넘쳐요.' },
    { k: 'bulk', on: p => p.SVI > 180, mood: 'think', t: '슬러지가 부풀어 잘 가라앉지 않아요. 벌킹(슬러지 팽화)이에요. 현미경으로 까닭을 찾아봐요.' },
    { k: 'pin', on: p => Pinned(p), mood: 'think', t: '플록이 잘게 부서졌어요. 현미경으로 들여다봐요.' },
    { k: 'young', on: p => p.srt < 2.6 && p.Qw > 150, mood: 'hungry', t: '자라기도 전에 버려지고 있어요. 폐기를 줄여 주세요.' },
    { k: 'away', on: p => p.srt < 2.6 && p.h > 1, mood: 'hungry', t: '모노가 침전지에 몰려 폭기조가 비었어요. 반송을 늘려 불러와 주세요.' },
    { k: 'sway', on: p => p.pf > .3 && p.doav > 3.6, mood: 'wow', t: '바람이 남아서 플록이 흔들려요.' },
  ];
  const REPLY = {
    Qw: '폐기를 바꾸면 SRT 바늘은 하루 만에 움직여요. 모노 수가 따라오는 데는 1~2주가 걸려요.',
    Qr: '반송은 침전지의 모노를 폭기조로 옮겨요. 하루면 효과가 보여요.',
    A: '바람은 몇 시간이면 효과가 나요. DO 바늘을 보세요.',
  };
  /* 되감은 날에 건네는 말 */
  const AGAIN = {
    6: '내일부터 이틀 동안 BOD가 380 mg/L예요. 이번에는 어느 손잡이를 돌려 볼까요?',
    11: '내일부터 사흘 동안 폐기가 잠겨요. 쌓일 모노를 어디에 둘지 정해 주세요.',
    16: '내일부터 이틀 동안 비가 와요. 침전지로 떠밀려 온 모노를 어떻게 되돌려 보낼까요?',
    22: '내일부터 연휴라 먹이가 줄어요. 바람을 어떻게 할까요?',
  };

  /* ------------------------------------------------------------
     3. 그림
     ------------------------------------------------------------ */
  const seq = (i, k) => (Math.abs(i) * k + .37) % 1;             // 고르게 흩어진 0~1
  const rgb = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
  const mix = (a, b, k) => { const x = rgb(a), y = rgb(b); return `rgb(${x.map((n, i) => Math.round(lerp(n, y[i], clamp(k, 0, 1)))).join()})`; };
  const dot = (c, x, y, r) => { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.fill(); };
  const ink = (c, w = 2, col = LINE) => { c.strokeStyle = col; c.lineWidth = w; c.lineJoin = c.lineCap = 'round'; c.stroke(); };
  /* 관 속의 알갱이. ran 은 지금까지 흐른 거리, share 는 빽빽한 정도 0~1. 빠르기나 양이 바뀌어도 알갱이가 튀지 않는다 */
  const flow = (pts, gap, ran, share, draw) => {
    let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    for (let s = ran % gap, i = Math.floor(ran / gap); s < len; s += gap, i--) if (seq(i, .618) < share) draw(...Props.along(pts, s / len), i);
  };
  const cloud = (c, x, y, z, col) => { c.fillStyle = col; for (const [a, b, r] of [[-.9, .12, .46], [-.3, -.18, .68], [.45, -.04, .56], [1, .16, .4]]) dot(c, x + a * z, y + b * z, r * z); c.beginPath(); c.roundRect(x - 1.3 * z, y + .12 * z, 2.65 * z, .46 * z, .23 * z); c.fill(); };
  const fish = (c, x, y, z, wag, left) => {
    c.save(); c.translate(x, y); if (!left) c.scale(-1, 1);
    c.beginPath(); c.moveTo(z * .7, 0); c.lineTo(z * 1.4, z * (-.44 + wag * .16)); c.lineTo(z * 1.25, z * wag * .1); c.lineTo(z * 1.4, z * (.44 + wag * .16)); c.closePath(); c.fillStyle = '#CFE3E0'; c.fill(); ink(c, 1.8);
    c.beginPath(); c.ellipse(0, 0, z, z * .48, 0, 0, TAU); c.fillStyle = '#F7FCFB'; c.fill(); ink(c, 1.8);
    c.beginPath(); c.arc(-z * .5, 0, z * .42, -.75, .75); ink(c, 1.4); c.fillStyle = LINE; dot(c, -z * .62, -z * .1, Math.max(1.3, z * .11)); c.restore();
  };
  const duck = (c, x, y, z, baby) => {
    c.save(); c.translate(x, y); c.fillStyle = baby ? '#FFE28F' : '#fff';
    c.beginPath(); c.moveTo(-z * .95, -z * .12); c.bezierCurveTo(-z * .7, -z * .5, z * .3, -z * .6, z * 1.2, -z * .72); c.bezierCurveTo(z * 1.1, z * .1, z * .6, z * .42, -z * .1, z * .42); c.bezierCurveTo(-z * .7, z * .42, -z, z * .2, -z * .95, -z * .12); c.fill(); ink(c, 1.8);
    c.beginPath(); c.moveTo(-z * 1.08, -z * .82); c.lineTo(-z * 1.62, -z * .66); c.lineTo(-z * 1.04, -z * .54); c.closePath(); c.fillStyle = '#F0A03C'; c.fill(); ink(c, 1.4);
    c.fillStyle = baby ? '#FFE28F' : '#fff'; c.beginPath(); c.arc(-z * .72, -z * .74, z * .42, 0, TAU); c.fill(); ink(c, 1.8); c.fillStyle = LINE; dot(c, -z * .86, -z * .82, Math.max(1.2, z * .09)); c.restore();
  };
  /* 언덕 위의 김치 공장과 식당가. busy 는 일하는 정도 0~1. 연휴에는 불이 꺼지고 연기가 멎는다 */
  const town = (c, x, y, z, busy, spice, t) => {
    c.save(); c.translate(x, y); c.scale(z, z); const lit = mix('#3E5A61', '#FFD25E', busy), box = (x, y, w, h, f, r = 1.5) => Props.rect(c, x, y, w, h, r, f, LINE, 1.8);
    for (let i = 0; i < 4; i++) { const q = (t * .2 + i / 4) % 1; c.globalAlpha = busy * (1 - q) * .85; c.fillStyle = mix('#FFFFFF', '#F0A58F', spice); dot(c, -13 + q * 14, -60 - q * 22, 3.5 + q * 7); } c.globalAlpha = 1;
    box(-18, -56, 10, 32, '#C9785A'); c.beginPath(); for (let i = 0; i < 3; i++) { c.moveTo(-68 + i * 20, -28); c.lineTo(-68 + i * 20, -42); c.lineTo(-48 + i * 20, -28); c.closePath(); } c.fillStyle = '#3F8F8B'; c.fill(); ink(c, 1.8);
    box(-68, -28, 62, 30, '#F3F7F2'); for (const i of [0, 1]) box(-62 + i * 14, -19, 9, 9, lit);
    c.beginPath(); c.ellipse(-20, -11, 8.5, 9.5, 0, 0, TAU); c.fillStyle = mix('#A65A3D', '#D8432B', spice); c.fill(); ink(c, 1.8); box(-26, -23, 12, 4, '#7C3F2A', 2);
    box(4, -20, 26, 22, '#FBF3E2'); c.beginPath(); c.moveTo(1, -20); c.lineTo(33, -20); c.lineTo(29, -29); c.lineTo(5, -29); c.closePath(); c.fillStyle = '#D9694F'; c.fill(); ink(c, 1.8); box(8, -14, 8, 9, lit); box(19, -14, 7, 16, '#8C6A52');
    box(38, -24, 24, 26, '#E4F1EE'); c.beginPath(); c.moveTo(34, -24); c.lineTo(50, -37); c.lineTo(66, -24); c.closePath(); c.fillStyle = '#4C8FA0'; c.fill(); ink(c, 1.8); box(43, -17, 6, 7, lit); box(52, -17, 6, 7, lit);
    c.restore();
  };
  /* 미리 그려 두는 플록. bulk 는 사상균이 뻗어 나온 플록 */
  const flocArt = (seed, bulk) => {
    const cv = el('canvas', { width: 240, height: 240 }), c = cv.getContext('2d'), R = Rng(seed * 31 + 7); c.scale(2, 2);
    const hair = n => { for (let i = 0; i < n; i++) { const a = R() * TAU, len = R.range(38, 55), p = R() * 9; Art.filament(c, Array.from({ length: 13 }, (_, j) => { const q = (j / 6 - 1) * len, w = Math.sin(j * .7 + p) * 4; return [60 + Math.cos(a) * q - Math.sin(a) * w, 60 + Math.sin(a) * q + Math.cos(a) * w]; }), 3); } };
    if (bulk) hair(4); Art.floc(c, 60, 60, 25, seed, { tone: bulk ? 'young' : 'good' }); if (bulk) hair(2);
    return cv;
  };
  /* 카드에 곁들이는 작은 그림 */
  const icon = kind => {
    const cv = el('canvas', { width: 144, height: 120, 'aria-hidden': 'true' }), c = cv.getContext('2d'); c.scale(2, 2);
    const oops = (x, y) => { c.fillStyle = '#D8432B'; dot(c, x, y, 10); ink(c, 2, '#fff'); c.fillStyle = '#fff'; c.beginPath(); c.roundRect(x - 1.6, y - 5.5, 3.2, 6.5, 1.5); c.fill(); dot(c, x, y + 4.4, 1.8); };
    if (kind === 'jar') { c.beginPath(); c.moveTo(18, 18); c.bezierCurveTo(4, 26, 8, 54, 22, 56); c.lineTo(50, 56); c.bezierCurveTo(64, 54, 68, 26, 54, 18); c.closePath(); c.fillStyle = '#A65A3D'; c.fill(); ink(c, 2.5); Props.rect(c, 15, 11, 42, 9, 4, '#7C3F2A'); c.fillStyle = '#D8432B'; for (const [x, y, r] of [[24, 9, 5], [35, 6, 7], [47, 9, 5]]) dot(c, x, y, r); Art.text(c, '김치', 36, 38, { size: 16, w: 700 }); }
    if (kind === 'cloud') { cloud(c, 34, 24, 20, '#8FA6AE'); c.beginPath(); for (let i = 0; i < 5; i++) { c.moveTo(16 + i * 11, 40 + i % 2 * 4); c.lineTo(12 + i * 11, 52 + i % 2 * 4); } ink(c, 3, '#4FA9BC'); }
    if (kind === 'fan') { c.fillStyle = '#fff'; dot(c, 34, 32, 25); ink(c, 3); for (let i = 0; i < 3; i++) { c.save(); c.translate(34, 32); c.rotate(i * TAU / 3 - .5); c.beginPath(); c.ellipse(11, 0, 11, 5.5, 0, 0, TAU); c.fillStyle = '#2F7DE1'; c.fill(); c.restore(); } c.fillStyle = LINE; dot(c, 34, 32, 4); oops(58, 14); }
    if (kind === 'drum') { Props.rect(c, 6, 12, 54, 42, 8, '#F7FCFB'); c.fillStyle = '#0B4752'; dot(c, 33, 33, 15); ink(c, 2.5); c.save(); c.translate(33, 33); for (let i = 0; i < 3; i++) { c.rotate(TAU / 3); c.beginPath(); c.moveTo(0, 0); c.lineTo(13, 0); ink(c, 5, '#C98A72'); } c.restore(); oops(60, 13); }
    if (kind === 'phone') { c.save(); c.translate(36, 32); c.rotate(-.5); Props.rect(c, -24, -9, 48, 13, 6, '#0F6B76'); Props.rect(c, -26, -6, 16, 19, 6, '#0F6B76'); Props.rect(c, 10, -6, 16, 19, 6, '#0F6B76'); c.restore(); c.beginPath(); c.arc(58, 12, 7, -1.9, .5); c.moveTo(68, 14); c.arc(56, 14, 12, 0, -1.8, true); ink(c, 3, '#E08900'); }
    return cv;
  };

  /* 처리장 그림. paint(g, st) 를 매 프레임 부른다
     st = {plant 시뮬레이션, out 그날의 바깥 사정, knob 손잡이, clock 하루의 시각 0~1, call 'rise'|'foam', lens 'bulk'|'pin', streak 이어진 좋은 날, end 등급 0~3, rent 빌린 송풍기} */
  const Yard = free => {
    let P = null, im = null, S = null, size = '', art = null, lensKind = 'bulk', endGrade = 0;
    const v = {}, spot = {};                                                                   // v 화면의 값(실제 값을 부드럽게 따라간다), spot 이름표의 오른쪽 끝
    const ran = { in: 0, tr: 0, re: 0, wa: 0, ef: 0, fan: 0, drum: 0, mix: 0 };                // 흐른 거리와 돈 각도
    const fx = { rise: 0, foam: 0, lens: 0, fish: 1, duck: 0, end: 0 }, hot = { bed: 0, mlss: 0 };

    const build = g => {
      const w = free(g), nar = w * .975 < 620, low = nar && g.h < 232, river = low ? 30 : Math.round(clamp(g.h * .13, nar ? 42 : 58, nar ? 64 : 90)), h = g.h - river;
      P = Props.plant(nar ? Math.min(619, (w - 34) / .96) : w * .975, h, { full: g.w, top: low ? 44 : nar ? clamp(g.h * .21, 72, 106) : clamp(g.h * .2, 76, 132) });
      const { u, clar: C, pipes: p, reY } = P, d = 20 * u, wall = 9 * u + 3, ex = C.x + C.r + wall + d * .5 + 5;
      /* 탈수기는 침전지 고깔 옆 땅속에, 방류관은 오른쪽 끝에서 강으로 */
      const bh = nar ? 34 : 60 * u, by = reY - (nar ? 13 : 24 * u) - bh, bx = C.x + lerp(C.r, 15 * u, ramp(by, C.ys, C.y1)) + wall + 5, bw = Math.max(24, ex - d * .5 - 8 - bx);
      p.ef = [p.ef[0], [ex, p.ef[0][1]], [ex, h + 8]]; p.wa = [[C.x, reY], [bx + bw / 2, reY], [bx + bw / 2, by + bh - 4]];
      S = { w, h, low, ex, d, wall, box: { x: bx, y: by, w: bw, h: bh }, sky: P.gy };
      im = P.still(g); art = art || [1, 2, 3, 4].map(i => [flocArt(i), flocArt(i + 4, true)]);
    };
    const bedY = h => lerp(P.clar.y1, P.clar.sf, .05 + h / 3.5 * .84);
    const half = y => { const C = P.clar; return y < C.ys ? C.r : lerp(C.r, 15 * P.u, ramp(y, C.ys, C.y1)); };
    const hill = x => P.gy - 24 * P.u + Math.sin(x * .006 + 2) * 13 * P.u + Math.sin(x * .017) * 5 * P.u;

    const follow = (st, dt, calm) => {
      const { plant: p, out: o, knob } = st, A = Math.min(knob.A, o.cap);
      const to = { X: p.X, h: p.h, SVI: p.SVI, pf: p.pf, DO: p.DO, FM: p.FM, S: p.S, sway: p.doav, Q: o.Q, BOD: o.BOD, Qw: o.lock ? 0 : knob.Qw, Qr: knob.Qr, A, lock: +o.lock, foul: ramp(Math.max(p.bod(), p.Xe), 5, 24), rain: +(o.Q > 2e4), rest: +(o.BOD < 81), spice: +(o.BOD > 300) };
      for (const k in to) v[k] = v[k] == null ? to[k] : lerp(v[k], to[k], Math.min(1, dt * 5));
      if (st.lens) lensKind = st.lens; if (st.end != null) endGrade = st.end;
      const want = { rise: st.call === 'rise', foam: st.call === 'foam', lens: !!st.lens, fish: v.foul < .3, duck: st.streak >= 5 && v.foul < .3, end: st.end != null }, rate = { rise: .9, foam: .8, lens: 3, fish: .6, duck: .5, end: 1 };
      for (const k in want) fx[k] = clamp(fx[k] + (want[k] ? 1 : -1) * rate[k] * dt, 0, 1);
      for (const k in hot) hot[k] = Math.max(0, hot[k] - dt);
      if (calm) return;
      const u = P.u, Q = v.Q / 1e4;
      ran.in += dt * 34 * u * Q; ran.tr += dt * 30 * u * (Q + v.Qr / 1e4); ran.ef += dt * 36 * u * Q; ran.re += dt * 90 * u * v.Qr / 5000; ran.wa += dt * 60 * u * v.Qw / 200;
      ran.fan += dt * v.A / 12; ran.drum += dt * v.Qw / 60; ran.mix += dt * (.5 + v.A / 60);
    };

    const sky = (g, st) => {
      const { c } = g, { u, gy, nar } = P, W = g.w, t = g.calm ? 1 : g.t, k = st.clock;
      c.save(); c.beginPath(); c.moveTo(0, 0); c.lineTo(W, 0); for (let x = W; x > -12; x -= 12) c.lineTo(x, hill(x)); c.closePath(); c.clip();
      if (!nar) { const [x] = P.fanAt, a = 27 * u; c.beginPath(); c.rect(0, 0, W, gy); [[-a - 1, gy], [-a - 1, gy - 48 * u], [-a - 6, gy - 48 * u], [0, gy - 66 * u], [a + 6, gy - 48 * u], [a + 1, gy - 48 * u], [a + 1, gy]].forEach(([dx, y], i) => c[i ? 'lineTo' : 'moveTo'](x + dx, y)); c.closePath(); c.clip('evenodd'); }
      const x = lerp(.02, .98, k) * S.w, y = gy * (.92 - Math.sin(k * Math.PI) * .62), r = nar ? 12 : 19 * u, dusk = Math.max(ramp(k, .72, 1), 1 - ramp(k, 0, .1)) * .34;
      c.fillStyle = `rgba(255,148,84,${dusk})`; c.fillRect(0, 0, W, gy); c.fillStyle = `rgba(72,98,108,${.5 * v.rain})`; c.fillRect(0, 0, W, gy);
      c.globalAlpha = 1 - v.rain; c.fillStyle = '#FFE9A840'; dot(c, x, y, r * 1.7); c.fillStyle = '#FFD25E'; dot(c, x, y, r); c.globalAlpha = 1;
      for (let i = 0; i < (nar ? 3 : 5); i++) cloud(c, ((seq(i, .618) * (W + 160) + t * (5 + i)) % (W + 160)) - 80, gy * (.2 + i % 3 * .13), (nar ? 13 : 24 * u) * (1 + v.rain * .7 + i % 2 * .25), mix('#FFFFFF', '#7F979F', v.rain));
      c.restore();
      const z = S.low ? .56 : nar ? .74 : 1.12 * u, tx = lerp(P.tank.x0, P.tank.x1, nar ? .56 : .55); town(c, tx, hill(tx) + 5 * u, z, 1 - v.rest, v.spice, t);
    };

    const inflow = g => {
      const { c } = g, { u, pipes: p, tank: T } = P, y = p.in[0][1], w = 25 * u, x1 = T.x0 - S.wall - 1;
      let col = mix('#6E7F63', '#A9482F', v.spice); if (v.rain > .01) col = mix('#6E7F63', '#9CC1BC', v.rain); if (v.rest > .01) col = mix('#6E7F63', '#8FB3A6', v.rest);
      c.fillStyle = col; c.fillRect(0, y - w / 2 + 1, x1, w - 2); c.fillStyle = '#ffffff30'; c.fillRect(0, y - w * .3, x1, w * .14);
      c.save(); c.beginPath(); c.rect(0, y - w / 2, x1, w); c.clip(); flow(p.in, 7 * u, ran.in, clamp(v.BOD / 420, .16, 1), (a, b, i) => Art.food(c, a, b + (seq(i, .37) - .5) * 15 * u, 4.4 * u, i)); c.restore();
    };

    const mood = i => { const q = seq(i, .53); return v.DO < 1 ? (q < .75 ? 'wow' : 'hungry') : v.FM < .13 ? (q < .5 ? 'starve' : 'hungry') : q < clamp(v.FM * 1.4, .1, .85) ? 'chew' : v.FM < .2 ? 'hungry' : 'happy'; };
    const tank = g => {
      const { c } = g, { u, nar, tank: T } = P, m = ran.mix, t = g.calm ? 1 : g.t, inY = P.pipes.in[0][1], load = v.Q * v.BOD / 2e6, n = v.X / (nar ? 140 : 90), bulk = ramp(v.SVI, 140, 215);
      const swim = i => { const s = (5 + v.A * .11) * u, [x, y] = P.inTank(seq(i, .7549), seq(i, .5698)); return [x + Math.sin(m * (.5 + i % 5 * .12) + i * 2) * s, y + Math.cos(m * (.42 + i % 4 * .13) + i) * s * .8]; };
      P.clipTank(c, () => {
        if (v.DO < 1.2) { c.globalAlpha = .45 * (1 - v.DO / 1.2); c.fillStyle = '#071E24'; c.fillRect(T.x0, T.sf, T.w, T.h); c.globalAlpha = 1; }
        P.surface(c, t); P.bubbles(g, clamp(v.A / 100, .1, 1));
        const r = (nar ? 74 : 124 * u) * clamp(.55 + load * .45, .6, 1.45), gr = c.createRadialGradient(T.x0, inY, 0, T.x0, inY, r), hue = v.spice > .5 ? '216,84,43' : v.rain > .5 ? '190,226,224' : '255,194,51';
        gr.addColorStop(0, `rgba(${hue},.78)`); gr.addColorStop(.4, `rgba(${hue},.3)`); gr.addColorStop(1, `rgba(${hue},0)`); c.fillStyle = gr; c.fillRect(T.x0, inY - r, r, r * 2);
        for (let i = 0; i < n * .62; i++) {
          const [x, y] = swim(i + 60), z = (nar ? 30 : 52 * u) * (.8 + i % 3 * .2) * (1 - .5 * v.pf) * (1 + bulk * .25), a = Math.min(1, n * .62 - i), [plain, hairy] = art[i % 4];
          if (bulk < 1) { c.globalAlpha = a * .8 * (1 - bulk); c.drawImage(plain, x - z, y - z, z * 2, z * 2); } if (bulk > 0) { c.globalAlpha = a * bulk; c.drawImage(hairy, x - z, y - z, z * 2, z * 2); }
        }
        c.globalAlpha = .85; c.fillStyle = '#C9A08E'; for (let i = 0; i < v.pf * (nar ? 60 : 130); i++) dot(c, ...swim(i * 3 + 200), (1.2 + i % 3 * .6) * (nar ? 1 : 1.4 * u)); c.globalAlpha = 1;
        for (let i = 0; i < 11 * load; i++) { const k = (seq(i, .618) + ran.in / (150 * u)) % 1, a = (seq(i, .41) - .5) * 2.4; Art.food(c, T.x0 + Math.cos(a) * k * r, inY + Math.sin(a) * k * r, 4.6 * u * (1 - k * .6), i + t, (1 - k) ** 1.2); }
        for (let i = 0; i < clamp(v.S * 1.5, 1, nar ? 34 : 60); i++) Art.food(c, ...swim(i + 400), 3.6 * u + .6, i, .95);
        for (let i = 0; i < v.DO * (nar ? 4 : 8); i++) Art.o2(c, ...swim(i + 700), nar ? 2.3 : 3.1 * u, i, Math.min(1, v.DO * (nar ? 4 : 8) - i) * .9);
        const L = nar ? 25 : 37 * u, sway = ramp(v.sway, 3.4, 4.6);
        for (let i = 0; i < n; i++) Art.crowd(c, ...swim(i), L, { mood: mood(i), a: (i % 3 === 1 ? Math.PI - .14 : .1) + Math.sin(m * 3 + i) * sway * .7, alpha: Math.min(1, n - i) });
        if (fx.foam > .01) {
          const k = ease(fx.foam), z = nar ? 9 : 15 * u, N = Math.ceil(T.w / (z * .8));
          for (const row of [1, 0]) for (let i = 0; i < N; i++) { const x = T.x0 + (i + .5) * T.w / N + Math.sin(t * .8 + i) * 1.5, r = z * (.7 + seq(i + row * 40, .618) * .55) * k; c.fillStyle = row ? '#8E6236' : '#B98C55'; dot(c, x, T.sf + 3 + row * z * .7 - k * z * .3, r); c.fillStyle = '#E3C393'; if (!row) dot(c, x - r * .3, T.sf - k * z * .3 - r * .15, r * .28); }
          for (let i = 0; i < (nar ? 3 : 5); i++) Art.crowd(c, lerp(T.x0, T.x1, (i + .7) / (nar ? 3.4 : 5.4)), T.sf + z * .6, L * .95 * k, { skin: 'nocar', mood: 'happy', a: i % 2 ? .1 : Math.PI - .1, alpha: k });
        }
      });
    };

    const clarifier = g => {
      const { c } = g, { u, nar, clar: C } = P, t = g.calm ? 1 : g.t, y = bedY(v.h), top = bedY(2), over = v.h > 2, L = nar ? 18 : 27 * u;
      P.clipClar(c, () => { c.globalAlpha = v.foul * .55; c.fillStyle = '#A5855A'; c.fillRect(C.x - C.r, C.sf, C.r * 2, C.y1); c.globalAlpha = 1; c.fillStyle = '#8A6242'; for (let i = 0; i < v.foul * 26; i++) dot(c, C.x + (seq(i, .618) * 2 - 1) * C.r, lerp(y, C.sf + 5, (seq(i, .37) + (g.calm ? 0 : g.t * .09)) % 1), (1.4 + i % 3 * .7) * (nar ? 1 : 1.4 * u)); });
      P.blanket(c, .05 + v.h / 3.5 * .84, t, v.pf > .45 ? 'old' : v.SVI > 165 ? 'young' : 'good'); P.rake(c, t);
      const w = half(y);
      P.clipClar(c, () => {
        const hair = ramp(v.SVI, 150, 230); if (hair > 0) { c.globalAlpha = hair; for (let i = 0; i < 6; i++) Art.filament(c, Array.from({ length: 7 }, (_, j) => [C.x + (seq(i, .618) * 2 - 1) * w * .8 + (j - 3) * 5 * u, y + 5 * u - Math.abs(j - 3) * -2 * u - Math.sin(t + i * 2 + j) * 2.4 * u - 9 * u * seq(i, .3)]), 3 * u + .5); c.globalAlpha = 1; }
        const n = nar ? 3 : 4; for (let i = 0; i < n; i++) Art.crowd(c, C.x + ((i + .5) / n * 2 - 1) * w * .78, y - L * .1 + Math.sin(t * .6 + i) * 1.2, Math.min(L, w * 1.7 / n), { mood: 'sleep', a: i % 2 ? .12 : Math.PI - .1 });
        if (over) { c.beginPath(); for (let x = -w; x <= w; x += 6) c.lineTo(C.x + x, y + Math.sin(x * .09 + t * 2) * 3); ink(c, 3.5, '#E2543C'); }
        /* 9일 전화: 기체를 머금고 떠오르는 덩어리 */
        if (fx.rise > .01) for (let i = 0; i < (nar ? 5 : 7); i++) { const k = ease(fx.rise * 1.7 - i * .1), x = C.x + (seq(i, .618) * 2 - 1) * C.r * .74, yy = lerp(y, C.sf + 9 * u, k) + (g.calm ? 0 : Math.sin(t * 1.6 + i) * 2.4), z = (nar ? 9 : 15 * u) * (.8 + i % 3 * .16); Art.floc(c, x, yy, z, i + 3, { tone: 'old' }); for (let j = 0; j < 4; j++) Art.bubble(c, x + Math.cos(j * 1.9 + i) * z * .9, yy + Math.sin(j * 1.9 + i) * z * .6, z * .3, k); }
      });
      const hw = half(top) - 2; c.save(); c.setLineDash([6, 5]); c.beginPath(); c.moveTo(C.x - hw, top); c.lineTo(C.x + hw, top); ink(c, 2, over ? '#FFD0C4' : '#ffffffcc'); c.restore();
    };

    const pipework = (g, st) => {
      const { c } = g, { u, nar, pipes: p } = P, mud = r => (x, y, i) => dot(c, x, y + (seq(i, .37) - .5) * 9 * u, r * u * (1 + seq(i, .7) * .5)), { box } = S;
      c.fillStyle = '#E2AE97'; flow(p.tr, 7 * u, ran.tr, clamp(v.X / 3600, .15, 1), mud(2.3)); flow(p.re, 8 * u, ran.re, clamp(v.Qr / 7000, .25, 1), mud(2.5)); if (v.Qw > 6) flow(p.wa, 8 * u, ran.wa, clamp(v.Qw / 260, .25, 1), mud(2.3));
      const water = () => { c.beginPath(); p.ef.forEach(q => c.lineTo(...q)); }; c.save(); water(); ink(c, S.d - 1, mix('#7CCBE0', '#94793F', v.foul)); c.restore();
      c.fillStyle = '#ffffffa8'; flow(p.ef, 11 * u, ran.ef, .55, (x, y, i) => dot(c, x + (seq(i, .37) - .5) * 7 * u, y + (seq(i, .7) - .5) * 7 * u, 1.5 * u + .4)); if (v.foul > .12) { c.fillStyle = '#6E4A2E'; flow(p.ef, 9 * u, ran.ef, v.foul, (x, y, i) => dot(c, x + (seq(i, .7) - .5) * 9 * u, y + (seq(i, .37) - .5) * 9 * u, 2.6 * u)); }
      Props.valve(c, ...P.valve.re, 11 * u, v.Qr / 12000); Props.valve(c, P.clar.x + P.clar.r * (nar ? .42 : .5), P.reY, 11 * u, v.Qw / 400, v.lock > .5 ? '#E2543C' : '#FFC233');
      /* 탈수기 */
      Props.rect(c, box.x, box.y, box.w, box.h, 6 * u, mix('#F7FCFB', '#C3D2D2', v.lock)); const cx = box.x + box.w / 2, cy = box.y + box.h * .52, r = Math.min(box.w, box.h) * .33; c.fillStyle = '#0B4752'; dot(c, cx, cy, r); ink(c, 2);
      c.save(); c.translate(cx, cy); c.rotate(ran.drum); for (let i = 0; i < 3; i++) { c.rotate(TAU / 3); c.beginPath(); c.moveTo(0, 0); c.lineTo(r * .74, 0); ink(c, r * .3, '#C98A72'); } c.restore();
      /* 송풍기 */
      const spin = (x, y, r, a) => { c.fillStyle = '#fff'; dot(c, x, y, r * 1.22); ink(c, 2); c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = '#2F7DE1'; for (let i = 0; i < 3; i++) { c.rotate(TAU / 3); c.beginPath(); c.ellipse(r * .5, 0, r * .48, r * .24, 0, 0, TAU); c.fill(); } c.restore(); };
      const by = P.gy - 18 * u; if (nar) spin(P.tank.x0 + 13, by - 2, 9, ran.fan); else P.fan(c, ran.fan / 5);
      if (st.rent) { const x = P.tank.x0 + (nar ? 46 : 70 * u), z = nar ? 9 : 14 * u; Props.rect(c, x - z * 1.6, by - z * 1.7, z * 3.2, z * 3, 5, '#FFC233'); spin(x, by - z * .2, z * .85, ran.fan * 1.2); }
    };

    const river = (g, st) => {
      const { c } = g, y = S.h, h = g.h - y, t = g.calm ? 1 : g.t, W = g.w, nar = P.nar, z = S.low ? 7 : nar ? 9 : 15 * P.u, gr = c.createLinearGradient(0, y, 0, g.h);
      gr.addColorStop(0, mix('#7FD0DC', '#BBA878', v.foul)); gr.addColorStop(1, mix('#2F8CA3', '#75653F', v.foul)); c.fillStyle = gr; c.fillRect(0, y, W, h);
      c.save(); c.beginPath(); c.rect(0, y, W, h); c.clip(); c.translate(S.ex, y); c.scale(3.2, 1); const p = c.createRadialGradient(0, 0, 0, 0, 0, h * 1.1), hue = v.foul > .12 ? '96,62,34' : '220,246,248'; p.addColorStop(0, `rgba(${hue},${.35 + v.foul * .5})`); p.addColorStop(1, `rgba(${hue},0)`); c.fillStyle = p; dot(c, 0, 0, h * 1.1); c.restore();
      c.beginPath(); c.moveTo(0, y + 3); for (let x = 0; x <= W; x += 8) c.lineTo(x, y + 2 + Math.sin(x * .05 + t * 1.6) * 1.8); ink(c, 3, '#ffffff88');
      c.beginPath(); for (let i = 0; i < W / 58; i++) { const x = W + 30 - ((seq(i, .618) * (W + 60) + t * 16) % (W + 60)), yy = y + h * (.36 + seq(i, .37) * .5); c.moveTo(x, yy); c.quadraticCurveTo(x + 7, yy - 4, x + 14, yy); } ink(c, 1.8, '#ffffff5c');
      const room = S.w - (nar ? 252 : 296), away = 1 - ease(fx.fish);
      for (let i = 0; i < (nar ? 2 : 3); i++) { const q = t * (.32 + i * .07) + i * 2.1, x = room * (.24 + .3 * i) + Math.sin(q) * room * .15 - away * room * 1.1, left = Math.cos(q) < 0 || away > .02; if (x > -z * 2) fish(c, x, y + h * (.5 + i % 2 * .24) + Math.sin(t * 1.3 + i) * 2, z * (1 - i * .14), Math.sin(t * (away > .02 ? 14 : 6) + i), left); }
      for (let i = 0; i < Math.min(nar ? 3 : 4, Math.floor(st.streak / 5)); i++) duck(c, room * .5 + (nar ? 22 : 40 * P.u) * i + (i ? 6 : 0) - (1 - ease(fx.duck)) * room, y + 1 + Math.sin(t * 1.5 + i * .8) * 1.5, (i ? .58 : 1) * (nar ? 10 : 16 * P.u), i > 0);
    };

    const rain = g => {
      const { c } = g, t = g.calm ? 1 : g.t; c.save(); c.globalAlpha = v.rain * .85; c.beginPath();
      for (let i = 0; i < g.w / 7; i++) { const k = (seq(i, .618) + t * (1.2 + i % 3 * .25)) % 1, x = seq(i, .367) * (g.w + 40) - k * 26, y = k * P.gy; c.moveTo(x, y); c.lineTo(x - 4, y + 12); } ink(c, 1.8, '#E4F5F9'); c.restore();
    };

    /* 마지막 날: 점검관. 등급이 가장 낮으면 이삿짐 차가 떠난다 */
    const ending = g => {
      const { c } = g, { u, nar, clar: C } = P, t = g.calm ? 1 : g.t, k = ease(fx.end), L = nar ? 40 : 62 * u, y = C.y0 - 8 * u - L * .34;
      c.save(); c.globalAlpha = k; Art.mono(c, C.x + L * .1, y + (1 - k) * -20, L, { mood: endGrade > 1 ? 'happy' : 'think', hat: true, t, a: Math.PI, tail: false });
      c.save(); c.translate(C.x - L * .62, y + L * .06); c.rotate(-.16); Props.rect(c, -L * .15, -L * .2, L * .3, L * .4, 3, '#fff', LINE, 2); c.beginPath(); for (let i = 0; i < 3; i++) { c.moveTo(-L * .08, L * (-.08 + i * .1)); c.lineTo(L * .08, L * (-.08 + i * .1)); } ink(c, 1.6, endGrade > 1 ? '#0C7A57' : '#AE2F1C'); c.restore();
      if (!endGrade) { const z = nar ? .6 : .95 * u, x = lerp(P.tank.x1 + 60, -100, g.calm ? .35 : (t * .05) % 1); c.translate(x, hill(x) + 9 * u); c.scale(z, z); Props.rect(c, 0, -44, 74, 40, 3, '#F7FCFB'); Art.text(c, '이사', 37, -23, { size: 17, col: PAL.ink, w: 700 }); Props.rect(c, -26, -32, 28, 28, [9, 2, 2, 2], '#2AA5A5'); Props.rect(c, -21, -27, 13, 11, 3, '#D9F3F5', LINE, 2); for (const i of [0, 1, 2]) Art.crowd(c, 14 + i * 23, -52, 24, { mood: 'starve', a: i % 2 ? .1 : Math.PI - .1 }); c.fillStyle = LINE; for (const q of [-12, 18, 58]) dot(c, q, -3, 8); c.fillStyle = '#D5E2E1'; for (const q of [-12, 18, 58]) dot(c, q, -3, 3.4); }
      c.restore();
    };

    const labels = (g, st) => {
      const { c } = g, { u, nar, tank: T, clar: C } = P, o = st.out, p = st.plant, size = nar ? 13 : 14;
      const tag = (s, x, y, tone, align) => Art.text(c, s, x, y, { size, align, w: tone ? 700 : 600, bg: { warm: '#FFE3A3', bad: '#FFD9CF' }[tone] || '#fff', col: tone === 'bad' ? '#7B1F10' : PAL.ink });
      tag(`방류수 BOD ${nf(p.bod(), 1)} · SS ${nf(p.Xe, 1)} mg/L`, S.ex - S.d * .5 - (nar ? 14 : 20), S.h + (g.h - S.h) * .56, p.bod() > LIMIT || p.Xe > LIMIT ? 'bad' : '', 'right');
      if (nar && st.end != null) return;                       // 결과 화면의 작은 무대에는 방류수만 적는다
      const low = (x, y) => (st.say && x < st.say.x + 6 ? Math.max(y, st.say.y + 15) : y);     // 말풍선에 가리는 이름표는 그 아래로
      const x = T.x0 + (nar ? 15 : 20); let y = low(x, T.sf + (nar ? 15 : 18));
      tag(`유입 BOD ${o.BOD} mg/L`, x, y, o.BOD > 200 ? 'warm' : '', 'left'); if (o.Q !== 10000) tag(`유량 ${nf(o.Q)} m³/d`, x, y += 27, 'warm', 'left');
      const mx = (T.x0 + T.x1) / 2, my = Math.max(T.y1 - (nar ? 27 : 40 * u), y + 26), mw = tag(`MLSS ${nf(Math.round(v.X / 10) * 10)} mg/L`, mx, my, hot.mlss ? 'warm' : '');
      const by = low(C.x - 36, Math.max(C.sf + 15, bedY(v.h) - (nar ? 23 : 36 * u))), bw = tag(`층 ${nf(v.h, 1)} m`, C.x, by, v.h > 2 ? 'bad' : hot.bed ? 'warm' : ''), top = bedY(2);
      spot.mlss = [mx + mw / 2 + 14, my]; spot.bed = [C.x + bw / 2 + 14, by];
      if (Math.abs(top - 10 - by) > 20 || half(top) - 34 > bw / 2 + 8) Art.text(c, '2 m', C.x - half(top) + 6, top - 10, { size: 13, align: 'left' });
      tag(`반송비 ${nf(100 * st.knob.Qr / o.Q)}%`, P.valve.re[0] + (nar ? 24 : 32 * u), P.reY, '', 'left');
      if (v.lock > .5) tag('고장', S.box.x + S.box.w / 2, S.box.y - 11, 'bad');
      if (o.cap < 100) tag(o.cap === 25 ? '송풍기 고장' : '빌린 송풍기', nar ? T.x0 + 62 : P.fanAt[0] + 78 * u, P.gy - (nar ? 34 : 60 * u), o.cap === 25 ? 'bad' : 'warm', 'left');
    };

    /* 돋보기: 사상균이 플록을 벌려 놓은 모습, 또는 잘게 부서진 플록 */
    const magnifier = g => {
      const { c } = g, k = ease(fx.lens), t = g.calm ? 1 : g.t, r = Math.min(g.h * .42, S.w * .37) * (.6 + .4 * k), x = S.w * .43, y = g.h * .49;
      c.save(); c.globalAlpha = k; c.fillStyle = '#04262E99'; c.fillRect(0, 0, g.w, g.h);
      c.save(); c.translate(x, y); c.rotate(.75); Props.rect(c, r * .98, -r * .1, r * .62, r * .2, r * .08, '#0F6B76'); c.restore();
      c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = lensKind === 'pin' ? '#D5DCD3' : '#C9ECEF'; c.fill(); c.clip();
      const line = (n, len, w) => { const R = Rng(n * 37 + 5), a = R() * TAU, x0 = x + R.range(-.4, .4) * r, y0 = y + R.range(-.35, .35) * r, p = R() * 9; Art.filament(c, Array.from({ length: 15 }, (_, i) => { const q = (i / 14 - .5) * len * r * k, b = Math.sin(i * .55 + p + t * .5) * r * .06; return [x0 + Math.cos(a) * q - Math.sin(a) * b, y0 + Math.sin(a) * q + Math.cos(a) * b]; }), w); };
      if (lensKind === 'pin') for (let i = 0; i < 40; i++) { const q = r * .97 * Math.sqrt((i + .5) / 40), a = i * 2.4 + t * .03; Art.floc(c, x + Math.cos(a) * q, y + Math.sin(a) * q, r * (.04 + (i * 7 % 5) * .013), i + 1, { tone: 'old' }); }
      else { for (let i = 0; i < 6; i++) line(i + 20, 2.1, r * .055); [[-.42, -.3, .25], [.4, .02, .28], [-.1, .48, .24]].forEach(([a, b, z], i) => Art.floc(c, x + a * r, y + b * r, z * r, i + 6)); for (let i = 0; i < 4; i++) line(i + 31, 1.8, r * .055); }
      c.restore(); c.beginPath(); c.arc(x, y, r, 0, TAU); ink(c, Math.max(7, r * .07)); c.beginPath(); c.arc(x, y, r, 0, TAU); ink(c, Math.max(3, r * .03), '#FFC233');
      c.fillStyle = '#ffffff55'; c.beginPath(); c.ellipse(x - r * .5, y - r * .6, r * .2, r * .08, -.7, 0, TAU); c.fill(); c.restore();
    };

    return {
      paint(g, st) {
        const key = [free(g), g.w, g.h, g.dpr].join(); if (key !== size) { size = key; build(g); }
        follow(st, g.dt, g.calm); g.c.drawImage(im, 0, 0, g.w, S.h);
        sky(g, st); inflow(g); tank(g); clarifier(g); river(g, st); pipework(g, st); if (v.rain > .02) rain(g); if (fx.end > .01) ending(g); labels(g, st); if (fx.lens > .01) magnifier(g);
      },
      /* 손잡이의 답이 나타나는 자리를 잠깐 밝히고 그 좌표를 준다 */
      light: k => { hot[k] = 1.6; return spot[k]; },
    };
  };

  /* ------------------------------------------------------------
     4. 부품
     ------------------------------------------------------------ */
  /* 그날의 사건 이름. 달력과 그래프가 함께 쓴다 */
  const markOf = (d, round) => (d === 6 || d === 7 ? (round === 2 ? '송풍기' : '김치') : d >= 11 && d <= 13 ? '고장' : d === 16 || d === 17 ? '비' : d === 9 || d === 20 ? '전화' : d >= 22 ? '연휴' : '');
  const was = w => w + ((w.charCodeAt(w.length - 1) - 0xAC00) % 28 ? '이었어요' : '였어요');

  /* 머리줄: 날짜, 30칸 띠, 좋은 날, 운영비 */
  const Bar = () => {
    const day = el('h2', { class: 'p4c-day' }), good = el('b'), cost = el('b'), cells = Array.from({ length: DAYS }, () => el('i')), strip = el('div', { class: 'p4c-strip', role: 'img' }, cells);
    return {
      root: el('div', { class: 'p4c-bar' }, day, strip, el('p', { class: 'p4c-num' }, '좋은 날 ', good), el('p', { class: 'p4c-num' }, '운영비 ', cost)),
      /* 지난번 판(ghost)의 나쁜 날은 칸 아래 회색 줄로 남는다 */
      set(R, title, ghost) {
        const G = grade(R.log); day.textContent = title; good.textContent = G.good + '일'; cost.textContent = R.log.length ? nf(G.cost) : '100';
        strip.setAttribute('aria-label', `30일 가운데 ${R.log.length}일이 지났고 좋은 날은 ${G.good}일이에요.`);
        cells.forEach((n, i) => { const x = R.log[i], d = i + 1; n.className = [x ? (x.ok ? 'good' : 'bad') : d === R.day ? 'now' : '', [6, 9, 11, 16, 20].includes(d) && d <= R.day && 'ev', ghost && ghost.log[i] && !ghost.log[i].ok && 'old'].filter(Boolean).join(' '); });
      },
      part(R) { cells[R.day - 1]?.style.setProperty('--p', R.step + '%'); },
    };
  };

  /* 계기. 회색 바늘은 하루 전 값. ok 는 적정 범위, edge 를 넘으면 빨간색 */
  const GAUGES = {
    FM: { t: 'F/M', u: 'd⁻¹', d: 2, max: .8, ok: [.2, .4], edge: [.13, .5], word: ['굶주려요', '적어요', '알맞아요', '많아요', '넘쳐요'] },
    srt: { t: 'SRT', u: '일', d: 1, max: 16, ok: [3, 10], edge: [2.5, 16], word: ['너무 짧아요', '짧아요', '알맞아요', '길어요', '너무 길어요'] },
    DO: { t: 'DO', u: 'mg/L', d: 1, max: 6, ok: [2, 3], edge: [1.2, 4], word: ['숨이 차요', '모자라요', '알맞아요', '많아요', '넘쳐요'] },
    SVI: { t: 'SVI', u: 'mL/g', d: 0, max: 300, ok: [50, 150], edge: [50, 200], word: ['핀플록 의심', '', '알맞아요', '나빠져요', '벌킹 의심'] },
  };
  const Gauge = k => {
    const o = GAUGES[k], turn = v => 180 * clamp(v / o.max, 0, 1) - 90, at = a => { const r = (a - 90) * Math.PI / 180; return `${(40 + 30 * Math.cos(r)).toFixed(2)} ${(37 + 30 * Math.sin(r)).toFixed(2)}`; }, arc = (a, b) => `M${at(a)}A30 30 0 0 1 ${at(b)}`;
    const val = el('b'), word = el('span', { class: 'st' }), root = el('div', { class: 'p4c-gauge' }, el('span', { class: 'nm', text: o.t }), val, el('div', { class: 'face', html: `<svg viewBox="0 0 80 43" aria-hidden="true"><path class="tr" d="${arc(-90, 90)}"/><path class="gd" d="${arc(turn(o.ok[0]), turn(o.ok[1]))}"/><path class="was" d="M40 37V14"/><path class="now" d="M40 37V9"/><circle cx="40" cy="37" r="4.500"/></svg>` }), word);
    const needle = $('.now', root), shade = $('.was', root); let last = '';
    return {
      root, set(v, old, say, far) {
        const r = +v.toFixed(o.d), s = far || r < o.edge[0] ? 0 : r < o.ok[0] ? 1 : r <= o.ok[1] ? 2 : r <= o.edge[1] ? 3 : 4, a = Math.round(turn(v)), b = Math.round(turn(old)), text = k === 'srt' && v > 30 ? '30+' : nf(v, o.d), tell = say || (k === 'SVI' && s === 3 && v < old ? '나아져요' : o.word[s]), key = [a, b, text, tell].join();
        if (key === last) return; last = key;
        needle.style.transform = `rotate(${a}deg)`; shade.style.transform = `rotate(${b}deg)`; val.innerHTML = `${text}<small>${o.u}</small>`; word.textContent = tell;
        root.classList.toggle('mid', s === 1 || s === 3); root.classList.toggle('far', s === 0 || s === 4);
      },
    };
  };

  /* 손잡이. −/+ 버튼과 슬라이더가 같은 값을 움직인다 */
  const Knob = (k, on) => {
    const o = KNOBS[k], reply = el('span', { class: 're' }), sl = Slider({ label: o.name, unit: o.unit, min: o.min, max: o.max, step: o.step, value: o.min }, v => on(k, v));
    const btn = s => el('button', { type: 'button', class: 'p4c-step ' + (s < 0 ? 'less' : 'more'), 'aria-label': `${o.name} ${nf(o.step)} ${o.unit} ${s < 0 ? '줄이기' : '늘리기'}`, html: `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M4 10h12${s > 0 ? 'M10 4v12' : ''}"/></svg>`, onclick: () => sl.set(sl.value + s * o.step) }), less = btn(-1), more = btn(1);
    let state = '';
    return {
      root: el('div', { class: 'p4c-knob ' + k }, sl, reply, less, more),
      /* note 가 있으면 잠근 까닭이다 */
      show(v, note, cap) {
        const key = [v, note, cap].join(); if (key === state) return; state = key;
        sl.set(v, true); sl.lock(!!note); less.disabled = !!note || v <= o.min; more.disabled = !!note || v >= o.max; this.root.classList.toggle('shut', !!note);
        reply.textContent = note || (cap < 100 ? `한계 ${cap}%` : '효과까지 ' + o.reply);
      },
    };
  };

  /* ------------------------------------------------------------
     5. 진행
     mode  intro 인수인계 / run 시간이 간다 / hold 멈추고 손잡이를 고친다 / card 판이 떠 있다 / end 결과
     ------------------------------------------------------------ */
  const game = (root, id) => {
    let R = newRun(), ghost = null, mode = 'intro', fast = false, left = 0, call = null, lens = null, quiet = 0, streak = 0, endGrade = null, sel = 0, told = {}, wired = 0, cover = null;
    const asked = new Set(), done = () => Store.get('plant30', false);      // asked: 이미 답한 카드와 전화. 되감은 판에서는 다시 묻지 않는다

    const bar = Bar(), gauges = Object.fromEntries(Object.keys(GAUGES).map(k => [k, Gauge(k)])), knobs = Object.fromEntries(Object.keys(KNOBS).map(k => [k, Knob(k, (k, v) => turn(k, v))]));
    const bPlay = Btn('멈춤', () => to(mode === 'run' ? 'hold' : 'run'), 'play'), bFast = Btn('2배속', () => { fast = !fast; bFast.setAttribute('aria-pressed', fast); }), bLens = Btn('현미경', () => look()), bAgain = Twice('처음부터', () => start(R.round), () => R.day > 1);
    bFast.setAttribute('aria-pressed', false); bLens.disabled = true; bLens.classList.add('p4c-lens');
    const core = el('div', { class: 'p4c-core' }, el('div', { class: 'p4c-gauges' }, Object.values(gauges)), el('div', { class: 'p4c-knobs' }, Object.values(knobs)), el('div', { class: 'p4c-btns' }, bPlay, bFast, bAgain, bLens));
    const sheet = el('section', { class: 'p4c-sheet', 'aria-label': '알림' }), result = el('div', { class: 'p4c-end' }), note = el('div', { class: 'p4c-note' }), records = el('div', { class: 'stack' }), lessons = el('div', { class: 'stack' }), wires = el('div', { class: 'p4c-wires', 'aria-hidden': 'true' }), bubble = Say('boss', '');
    bubble.root.classList.add('p4c-say');

    const sc = Scene(root, { side: true, panel: [note, core, sheet, result], below: [records, lessons, Drill('op-odd', 'bulk-odd', 'waste-once')] });
    sc.wrap.classList.add('p4c-game'); sc.wrap.prepend(bar.root); sc.wrap.append(wires); sc.hud.append(bubble.root); records.hidden = true;
    const yard = Yard(sc.free);

    /* ---- 모노의 한마디. sec 초가 지나면 물러난다 ---- */
    const tell = (mood, text, sec = 6) => { bubble.set(mood, text); bubble.root.classList.add('on'); quiet = sec; cover = 0; };
    const hush = () => { bubble.root.classList.remove('on'); quiet = 0; cover = null; };
    const covered = () => { if (cover !== 0) return cover; const a = $('p', bubble.root).getBoundingClientRect(), b = sc.stagebox.getBoundingClientRect(); return (cover = { x: a.right - b.left, y: a.bottom - b.top + 8 }); };
    const watch = () => {
      if (quiet > 2) return;
      const w = WATCH.find(x => x.on(R.P) && !(told[x.k] > R.day - 5)); if (w) { told[w.k] = R.day; tell(w.mood, typeof w.t === 'function' ? w.t(R.P) : w.t); }
    };

    /* ---- 손잡이에서 그 손잡이가 바꾸는 계기로 이어지는 빛 ---- */
    const REACH = { Qw: ['srt', 'FM'], Qr: ['bed', 'mlss'], A: ['DO'] };
    const wire = k => {
      wired = 1.6; const wide = Wide(), at = n => { const r = n.getBoundingClientRect(), b = sc.wrap.getBoundingClientRect(); return { x: r.left - b.left, y: r.top - b.top, w: r.width, h: r.height }; };
      /* 넓은 화면은 슬라이더의 단추에서, 휴대폰은 이름 앞의 색 점에서 시작한다 */
      const n = $('input', knobs[k].root), r = at(n), box = at(knobs[k].root), stage = at(sc.stagebox), x0 = wide ? r.x + 14 + (n.value - n.min) / (n.max - n.min) * (r.w - 28) : box.x + 13, y0 = wide ? r.y + r.h / 2 - 12 : box.y + 13;
      const curves = REACH[k].map(t => {
        if (gauges[t]) { const g = at(gauges[t].root), x = g.x + g.w / 2, y = g.y + g.h; return [x0, (y0 + y) / 2, x, (y0 + y) / 2, x, y]; }
        const [sx, sy] = yard.light(t), x = stage.x + sx, y = stage.y + sy; return wide ? [x0 - 60, y0 - 70, x + 140, y, x, y] : [x0, y0 - 110, x + 60, y, x, y];
      });
      wires.className = 'p4c-wires on ' + k; wires.innerHTML = `<svg width="100%" height="100%">${curves.map(p => `<path d="M${x0} ${y0}C${p.join(' ')}"/><circle cx="${p[4]}" cy="${p[5]}" r="5"/>`).join('')}</svg>`;
      for (const g in gauges) gauges[g].root.classList.toggle('lit', REACH[k].includes(g));
    };
    const unwire = () => { wires.classList.remove('on'); for (const g in gauges) gauges[g].root.classList.remove('lit'); };
    const turn = (k, v) => {
      R.knob[k] = v; if (mode !== 'run' && mode !== 'hold') return;
      const { cap } = outside(R.day, R.round, R.pick); keepSoon();
      wire(k); if (!told['turn' + k] && quiet < 4) { told['turn' + k] = 1; tell('boss', k === 'A' && v >= cap && cap < 100 ? `지금 송풍기는 바람을 ${cap}%까지만 보내요.` : REPLY[k]); }
    };

    /* ---- 화면 상태 ---- */
    const eve = () => R.step === 0 && R.day > 1;                               // 하루가 끝난 저녁. R.day 는 이미 내일이다
    const to = m => {
      mode = m; left = 0;
      for (const k of ['intro', 'run', 'hold', 'card', 'end']) sc.wrap.classList.toggle('is-' + k, k === m);
      note.hidden = m !== 'intro'; core.hidden = m === 'intro' || m === 'end'; sheet.hidden = m !== 'card'; result.hidden = m !== 'end'; core.inert = m === 'card';
      if (m === 'run') hush();
      bPlay.textContent = m === 'run' ? '멈춤' : eve() ? `${R.day}일째 시작` : '계속'; bPlay.className = 'btn play ' + (m === 'run' ? 'dark' : 'go'); bPlay.disabled = m === 'card';
      bFast.hidden = m !== 'run'; bAgain.hidden = m === 'run'; bAgain.calm();
      paintBar();
    };
    const paintBar = () => bar.set(R, mode === 'end' ? '30일 끝' : mode !== 'run' && eve() ? `${R.day - 1}일째 저녁` : `${Math.min(R.day, DAYS)}일째`, ghost);
    /* 휴대폰에서는 게임 화면이 창 전체를 쓰도록, 넓은 화면에서는 아래쪽 단추까지 보이도록 맞춘다 */
    const settle = () => {
      const b = sc.wrap.getBoundingClientRect(), bar = $('.top'), head = bar && getComputedStyle(bar).position === 'sticky' ? bar.offsetHeight : 0;
      if (!Wide() || b.bottom > innerHeight) sc.wrap.scrollIntoView({ block: Wide() ? 'end' : 'start', behavior: 'instant' });
      else if (b.top < head) scrollBy({ top: -Math.min(head - b.top, innerHeight - b.bottom), behavior: 'instant' });
    };
    /* 카드나 전화를 닫고 처리장으로 돌아온다. 자판으로 하던 사람의 초점도 잃지 않는다 */
    const home = m => { to(m); settle(); bPlay.focus({ preventScroll: true }); };
    /* 하던 운영은 저녁마다 브라우저에 남긴다. 전화를 받거나 뒤로 갔다 와도 그날부터 이어진다 */
    const KEEP = 'plant30run', cardOf = d => Object.keys(CARDS).find(k => CARDS[k].day === d && k !== (R.round === 2 ? 'spice' : 'blower'));
    const keep = () => Store.set(KEEP, JSON.parse(JSON.stringify({ day: R.day, round: R.round, pick: R.pick, log: R.log, trace: R.trace, saves: R.saves, knob: R.knob, ghost, asked: [...asked] }, (k, v) => (typeof v === 'number' ? +v.toPrecision(7) : v))));
    let later = 0; const keepSoon = () => { clearTimeout(later); if (R.day > 1) later = setTimeout(() => { if (mode !== 'end' && R.day > 1) keep(); }, 400); };   // 손잡이를 끄는 동안은 기다렸다가 한 번만 쓴다
    const kept = () => { const z = Store.get(KEEP, null); return z && z.day > 1 && z.day <= DAYS + 1 && z.saves?.[z.day]?.plant && z.log?.length === z.day - 1 && Array.isArray(z.trace) && Array.isArray(z.asked) ? z : null; };
    const resume = z => {
      R = rewind(z, z.day); R.pick = z.pick; Object.assign(R.knob, z.knob); ghost = z.ghost || null; asked.clear(); z.asked.forEach(k => asked.add(k)); told = {}; endGrade = null; streak = 0; for (const x of R.log) streak = x.ok ? streak + 1 : 0;
      if (z.day > DAYS) return finish();                                       // 끝낸 판이면 결과를 다시 펼친다
      const k = cardOf(z.day - 1); if (k && (!asked.has(k) || (k === 'blower' && !R.pick))) openCard(k); else { to('hold'); tell('boss', `${z.day - 1}일째 저녁이에요. 여기서부터 이어서 해요.`, 99); }
      settle();
    };
    const start = (round = 1) => { clearTimeout(later); R = newRun(round); Store.set(KEEP, null); ghost = null; asked.clear(); told = {}; streak = 0; endGrade = null; to('run'); settle(); tell('boss', '손잡이를 돌려 보세요.<br>회색 바늘은 하루 전 값이에요.', 8); };

    /* ---- 판: 물음과 보기. 맞히면 까닭과 다음 버튼이 나오고, 틀리면 까닭을 듣고 다시 고른다 ---- */
    const open = (o, { ask = true, go, next, extra, grid }) => {
      const why = el('p', { class: 'p4c-why no', role: 'status' }), title = el('h2', { text: o.t, tabindex: -1 }); why.hidden = true;
      const answer = x => { const b = Btn(go, next, 'go play'); body.replaceChildren(el('p', { class: 'p4c-why ok', role: 'status', html: `<b>${x.t}</b> ${wj(x.why)}` }), b); b.focus({ preventScroll: true }); ShowTo(body.firstChild, b); };
      const opts = ask ? (grid || o.opts.some(x => x.pick) ? o.opts : Rng().shuffle(o.opts)).map(x => { const b = Btn(`<span>${x.t}${x.sub ? `<small>${x.sub}</small>` : ''}</span>`, () => { if (x.ok || x.pick) { if (x.pick) R.pick = x.pick; answer(x); } else { b.disabled = true; b.classList.add('no'); why.innerHTML = wj(x.why); why.hidden = false; why.scrollIntoView({ block: 'nearest' }); } }); return b; }) : [];
      const body = el('div', { class: 'p4c-ask' }, extra, o.fact && el('p', { html: wj(o.fact + (ask ? ` <b>${o.q}</b>` : '')) }), o.said && el('p', { html: `<b>${o.q}</b>` }), ask ? el('div', { class: 'p4c-opts' + (grid ? ' two' : '') }, opts) : Btn(go, next, 'go play'), why);
      sheet.replaceChildren(el('div', { class: 'p4c-head' }, title, o.icon && icon(o.icon)), body); to('card'); hush(); title.focus({ preventScroll: true });
    };
    const still = e => { if (e.key === ' ' && mode === 'card' && !e.target.closest?.('button,a,input,summary,dialog')) e.preventDefault(); };
    addEventListener('keydown', still); Bin.add(() => removeEventListener('keydown', still));
    let wide = innerWidth, turning = 0; const turned = () => { if (Math.abs(innerWidth - wide) < 80) return; wide = innerWidth; clearTimeout(turning); turning = setTimeout(() => { if (mode !== 'intro' && mode !== 'end') settle(); }, 350); };
    addEventListener('resize', turned); Bin.add(() => { removeEventListener('resize', turned); clearTimeout(turning); });
    const openCard = k => {
      const o = CARDS[k], ask = k === 'blower' || !asked.has(k); asked.add(k);
      open(o, { ask, go: k === 'blower' ? '이틀을 보내러 가기' : '손잡이 고치러 가기', next: () => { home('hold'); tell('boss', typeof o.hint === 'function' ? o.hint(R.pick) : o.hint, 99); } });
    };
    const openCall = k => { const o = CALLS[k]; asked.add(k); call = k; open(o, { go: '돌아가기', extra: Say('wow', o.said), next: () => { call = null; home('run'); } }); };
    const look = () => {
      const z = lensOf(R), num = (v, d) => (v > 30 ? '30+' : nf(v, d)), row = (n, [a, b], d, u) => el('span', {}, n + ' ', el('b', { text: num(a, d) === num(b, d) ? num(a, d) : `${num(a, d)}~${num(b, d)}` }), u); lens = z.pin ? 'pin' : 'bulk';
      open({ t: z.pin ? '플록이 부서졌어요' : '실이 플록을 벌려 놓았어요', q: '왜 이렇게 됐을까요?', fact: '최근 사흘의 기록에서 가장 큰 까닭을 찾아보세요.', opts: Object.keys(LENS_OPTS).map(k => ({ t: LENS_OPTS[k], ok: k === z.key, why: k === z.key ? LENS_FIX[k](R.P) : lensNo(k, z) })) },
        { grid: true, go: '손잡이 고치러 가기', extra: el('div', { class: 'p4c-log' }, row('DO', z.DO, 1, ' mg/L'), row('F/M', z.FM, 2, ' d⁻¹'), row('SRT', z.srt, 1, '일')), next: () => { lens = null; home('hold'); tell('boss', '까닭을 알았으니 손잡이를 고쳐 주세요.', 99); } });
    };

    /* ---- 하루하루 ---- */
    const advance = dt => {
      left += dt * STEPS / (fast ? 2 : 4);                                     // 하루 4초, 2배속이면 2초
      while (left >= 1 && mode === 'run') {
        left--; const rec = tick(R);
        if (rec) evening(rec); else if (R.step === 45) { const k = Object.keys(CALLS).find(k => CALLS[k].day === R.day && !asked.has(k)); if (k) openCall(k); }
      }
    };
    const evening = rec => {
      const before = R.log[rec.d - 2]; streak = rec.ok ? streak + 1 : 0; paintBar();
      if (rec.ok && before && !before.ok) { const s = badSpans(R.log).pop(), tail = s.a <= 7 && s.b < 11 ? s.b - 7 : 0; tell('happy', tail > 0 ? `다시 맑아졌어요. 사건은 이틀, 뒷정리는 ${was(nDays(tail))}.` : '다시 맑아졌어요.'); }
      else if (rec.ok && streak === 10) tell('happy', '열흘째 맑아요. 강에 오리 식구가 늘었어요.');
      if (rec.d === DAYS) return finish();
      if (rec.d === 21) tell('boss', '오늘부터 연휴예요. 식당과 공장이 쉬어요. 계기를 지켜봐 주세요.', 8);
      keep(); const k = cardOf(rec.d); if (k) openCard(k);
    };
    /* 되감기: 지난번 기록은 회색으로 남기고 day일째 전날 저녁에서 다시 시작한다 */
    const back = day => {
      ghost = { log: R.log, trace: R.trace }; R = rewind(R, day); endGrade = null; told = {}; streak = 0; for (const x of R.log) streak = x.ok ? streak + 1 : 0;
      if (R.round === 2 && day === 6) openCard('blower'); else { to('hold'); tell('boss', (R.round === 1 || day > 6) && AGAIN[day] || '여기서부터 다시 해 봐요. 손잡이를 고치고 시작하세요.', 99); }
      keep(); settle();
    };

    /* ---- 결과: 날을 누르면 그날의 방류수와 까닭을 보여 주고, 그날로 되감을 수 있다 ---- */
    const finish = () => {
      const G = grade(R.log), first = ghost && grade(ghost.log), spans = badSpans(R.log), perfect = G.good === DAYS; endGrade = G.i; clearTimeout(later); Store.set('plant30', true); keep(); if (G.good >= 22) Stars.give(id);
      const bBack = Btn('', () => back(sel), perfect ? '' : 'go'), other = Btn(R.round === 1 ? '두 번째 판' : '첫 번째 판', () => start(3 - R.round), perfect ? 'go' : ''), pick = el('p', { class: 'p4c-pick' }), why = Say('think', '');
      const cells = R.log.map(x => { const m = markOf(x.d, R.round); return el('button', { type: 'button', class: (x.ok ? 'good' : 'bad') + (ghost?.log[x.d - 1]?.ok === false ? ' old' : ''), 'aria-label': `${x.d}일째, ${x.ok ? '좋은 날' : '나쁜 날'}${m && ', ' + m}`, onclick: () => { choose(x.d); Show(Wide() ? why : pick); } },
        el('span', { text: x.d }), el('i', { html: `<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="${x.ok ? 'M2 6.500l3 3 5-6' : 'M2.500 2.500l7 7M9.500 2.500l-7 7'}"/></svg>` }), el('small', { text: m === '송풍기' ? '바람' : m })); });
      /* d 는 까닭을 볼 날, back 은 되감을 날. 처음에는 나쁜 날의 까닭과 그 뿌리가 된 날을 함께 권한다 */
      const choose = (d, from = d) => {
        const x = R.log[d - 1], s = spans.find(s => d >= s.a && d <= s.b); sel = from; cells.forEach((n, i) => n.setAttribute('aria-pressed', i + 1 === d));
        bBack.textContent = d ? `${from}일째로 되감기` : '날을 골라 되감기'; bBack.disabled = pick.hidden = !d; if (d) pick.innerHTML = wj(`<b>${d}일째</b> 방류수 BOD ${nf(x.bod, 1)}, SS ${nf(x.ss, 1)} mg/L`);
        why.set(s ? 'think' : 'happy', wj(s ? story(R, s) + (from < d ? ` ${from}일째로 돌아가서 막아 보세요.` : '') : d ? '맑은 물을 보낸 날이에요.' : R.round === 1 ? '30일 내내 맑은 물을 보냈어요. 두 번째 판에서는 송풍기가 말썽이에요.' : '송풍기가 멈춰도 강은 내내 맑았어요.'));
      };
      result.replaceChildren(); add(result,
        el('div', { class: 'p4c-grade' }, el('p', { text: '점검관의 판정' }), el('h2', { text: G.name }), G.thrifty && el('span', { class: 'p4c-stamp', text: '알뜰 운영' })),
        el('p', { class: 'p4c-sum', html: `좋은 날 <b>${G.good}일</b> <span>운영비 <b>${nf(G.cost)}</b> (평소 100)</span>` }), G.docked && el('p', { class: 'note', text: '운영비가 115를 넘어 한 단계 내려갔어요.' }),
        pick, why, el('p', { class: 'note', text: '날을 누르면 그날의 까닭을 볼 수 있고, 그날로 되감을 수 있어요.' }),
        el('div', { class: 'p4c-cal', role: 'group', 'aria-label': '30일 달력' }, cells), first && el('p', { class: 'note', text: `밑줄은 지난번에 나빴던 날이에요. 좋은 날이 ${first.good}일에서 ${G.good}일이 됐어요.` }),
        el('div', { class: 'p4c-btns' }, perfect ? [other, bBack] : [bBack, other], Twice('처음부터', () => start(R.round))));
      const worst = worstSpan(R.log); choose(worst?.a || 0, worst && cause(R, worst).from); hush(); to('end'); keepRecords(); settle();
    };

    /* ---- 결과 아래: 30일 그래프 넷 ---- */
    const LINES = [['FM', 'F/M (d⁻¹)', 'S', 1.2], ['srt', 'SRT (일)', 'X', 30], ['DO', 'DO (mg/L)', 'O', 8], ['SVI', 'SVI (mL/g)', '#9A5B48', 300]], EVENTS = [[4.9, 7.1, '', '#FFF1CF'], [10, 13, '고장', '#E6EEEE'], [15, 17, '비', '#DCEFF1'], [21, 30, '연휴', '#EFF7F4']];
    const shade = el('p', { class: 'note', text: '회색 선은 지난번 기록이에요.' }); let charts = null;
    const keepRecords = () => {
      const x = { min: 0, max: DAYS, ticks: [.5, 5.5, 10.5, 15.5, 20.5, 25.5, 29.5], fmt: v => v + .5, tip: v => Math.ceil(v) + '일째', label: '날 (일째)', short: '' }, bands = EVENTS.map(([x0, x1, t, fill]) => ({ x0, x1, label: t || markOf(6, R.round), fill }));
      const line = (T, k, max) => T.map(q => [q.t, Math.min(max, q[k])]);
      if (!charts) { charts = LINES.map(([k, t, , max]) => { const [lo, hi] = GAUGES[k].ok; return Chart({ title: `${t} 30일 기록`, h: 190, x, y: { min: 0, max, label: t }, refs: [{ y: lo }, { y: hi, label: '적정', left: true }] }); }); add(records, el('h2', { text: '30일의 기록' }), shade, el('div', { class: 'cols' }, charts)); }
      LINES.forEach(([k, , kind, max], i) => charts[i].set({ bands, series: [ghost && { name: '지난번', at: false, kind: '#8FA5A9', w: 2, data: line(ghost.trace, k, max) }, { name: '이번', at: false, kind, data: line(R.trace, k, max) }].filter(Boolean) }));
      records.hidden = false; shade.hidden = !ghost; teach();
    };
    /* ---- 해설 카드 셋. 한 번 끝낸 뒤로는 늘 보인다 ---- */
    const teach = () => {
      if (lessons.childNodes.length) return;
      const E = experiments(), end = r => r[r.length - 1][1], [keep, dump] = E.waste, [slow, quick] = E.move;
      const bars = [['처음', slow.was], ['반송 3,500 하루 뒤', slow.now], ['반송 8,000 하루 뒤', quick.now]].map(([t, v]) => { const q = v.map(x => +x.toFixed(1)), b = Split(`${t}, 합계 ${nf(q[0] + q[1], 1)}톤`, [['X', '폭기조'], ['N', '침전지']]); b.set(q, q.map(x => nf(x, 1) + '톤')); return b; });
      const card = (t, body, s) => el('div', { class: 'card' }, el('h3', { text: t }), body, el('p', { html: wj(s) }));
      add(lessons, el('h2', { text: '손잡이 셋의 성격' }), el('div', { class: 'cols3' },
        card('효과가 나는 속도가 달라요', Chart({ title: '손잡이를 돌린 뒤 바뀐 정도', h: 210, x: { min: 0, max: 14, ticks: [0, 1, 7, 14], label: '돌린 뒤 (일)', short: '일' }, y: { min: 0, max: 125, ticks: [0, 50, 100], label: '바뀐 정도 (%)' }, series: [{ name: '폐기(MLSS)', kind: '#9A5B48', data: E.reply.Qw, at: 5, dy: 24 }, { name: '반송(층)', kind: 'X', data: E.reply.Qr, at: .75, dy: 22 }, { name: '바람(DO)', kind: 'O', data: E.reply.A, at: .75, dy: -9 }] }), '바람은 그날, 반송은 하루, 폐기는 1~2주가 지나야 효과가 다 나타나요. 그래서 급할 때는 바람이에요.'),
        card('SVI가 나쁠 때 폐기를 끝까지 올리면', Chart({ title: '폐기량에 따른 SVI', h: 210, x: { min: 0, max: 7, ticks: [0, 2, 4, 6], label: '올린 뒤 (일)', short: '일' }, y: { min: 100, max: 250, ticks: [100, 150, 200, 250], label: 'SVI (mL/g)' }, series: [{ name: '폐기 125', kind: '#9A5B48', data: keep.SVI, at: 5, dy: 22 }, { name: '폐기 400', kind: '#E2543C', data: dump.SVI, at: 5, dy: -12 }] }), `모노가 줄어 F/M이 ${nf(end(dump.FM), 2)} d⁻¹까지 다시 올라요. 고장이나 비가 없을 때 이레 뒤 SVI는 ${nf(end(dump.SVI))}, 그대로 둔 쪽은 ${nf(end(keep.SVI))} mL/g이에요.`),
        card('반송은 자리만 옮겨요', bars, '침전지의 모노가 폭기조로 옮겨 갔을 뿐, 합계는 거의 그대로예요. 식구 수는 폐기가 정해요.')),
        Key('급하면 바람, 며칠이면 반송, 몇 주면 폐기. 증상보다 원인을 먼저 봐요.'),
        More('게임과 실제의 다른 점', '<p>게임용 단순 모형으로 계산했어요. 수온, 질산화, 하루 안의 유량 변화는 넣지 않았어요. 좋은 날의 기준 BOD 10, SS 10 mg/L도 게임 기준이에요. 실제 방류수 수질기준은 시설 규모와 지역에 따라 달라요.</p><p>계기의 적정 범위는 표준 활성슬러지법에서 흔히 쓰는 값이에요. 현장에서는 처리장마다 알맞은 자리를 찾아 써요.</p>'));
    };

    /* ---- 매 프레임 ---- */
    const live = () => {
      const p = R.P, day = outside(Math.min(R.day, DAYS), R.round, R.pick), old = R.trace[Math.max(0, R.trace.length - 10)] || p;
      for (const k in gauges) gauges[k].set(p[k], old[k], k === 'srt' && day.lock ? '폐기 멈춤' : '', k === 'SVI' && Pinned(p));
      knobs.Qw.show(day.lock ? 0 : R.knob.Qw, day.lock ? '탈수기 고장' : ''); knobs.Qr.show(R.knob.Qr, ''); knobs.A.show(R.knob.A, '', day.cap);
      const sick = p.SVI > 180 || Pinned(p); if (bLens.disabled === sick) { bLens.disabled = !sick; }
      bar.part(R);
    };
    const shown = () => {
      /* 저녁에는 오늘의 물이 흐르고, 고장은 알게 된 때부터 보인다 */
      const now = outside(clamp(eve() ? R.day - 1 : R.day, 1, DAYS), R.round, R.pick); if (!eve() || R.day > DAYS) return now;
      const next = outside(R.day, R.round, R.pick); return { ...now, lock: next.lock, cap: R.round === 2 && R.day === 6 && !R.pick ? 25 : next.cap };
    };
    Stage(sc.stagebox, g => {
      const read = $('#dic').hasAttribute('open');                             // 용어 사전을 읽는 동안에는 시간이 멈춘다
      if (mode === 'run' && !read) { advance(g.dt); if (mode === 'run') watch(); }
      if (mode === 'run' || mode === 'hold' || mode === 'card') live();
      if (mode === 'run' && !read && quiet > 0 && (quiet -= g.dt) <= 0) hush();
      if (wired > 0 && (wired -= g.dt) <= 0) unwire();
      const out = shown();
      yard.paint(g, { plant: R.P, out, knob: R.knob, clock: mode === 'intro' ? .3 : mode === 'end' ? .5 : eve() ? .93 : R.step / STEPS, call, lens, streak, end: endGrade, rent: out.cap === 60, say: covered() });
    }, { label: '모노 처리장 단면. 왼쪽 폭기조에서 모노가 일하고, 오른쪽 침전지에서 가라앉은 모노는 반송관으로 돌아가거나 탈수기로 버려져요. 맑은 물은 아래 강으로 흘러요.' });

    /* ---- 전임 소장의 쪽지 ---- */
    const old = kept(), half = () => !!old && old.day <= DAYS;                  // half: 하던 판이 남아 있다
    const row = (a, b, c) => el('tr', {}, el('th', { scope: 'row', html: a }), el('td', { text: b }), el('td', { html: c }));
    add(note, el('h2', { text: '전임 소장의 쪽지' }), el('p', { html: wj('30일 동안 강을 맑게 지켜 주세요. 방류수 BOD와 SS가 모두 <b>10 mg/L</b> 이하면 좋은 날이에요.') }),
      el('table', {}, el('thead', {}, el('tr', {}, ['손잡이', '효과까지', '지킬 범위'].map(t => el('th', { scope: 'col', text: t })))), el('tbody', {},
        row('폐기', '1~2주', 'SRT <b>3~10일</b>, F/M <b>0.2~0.4 d⁻¹</b>'), row('반송', '하루', '침전지 층 <b>2 m</b> 아래'), row('바람<small>송풍량</small>', '몇 시간', 'DO <b>2~3 mg/L</b>'))),
      el('p', { html: wj('SVI(<b>50~150 mL/g</b>)에는 손잡이가 없어요. 위의 셋이 어긋나면 하루이틀 늦게 따라와요.') }),
      el('div', { class: 'p4c-btns' }, old ? [Btn(old.day > DAYS ? '지난 결과 보기' : `${old.day}일째부터 이어서`, () => resume(old), 'go play'), Twice('처음부터', () => start(1), half)] : Btn('30일 시작', () => start(1), 'go play'), done() && Twice('두 번째 판', () => start(2), half)), el('p', { class: 'note', html: 'F/M은 모노 1 kg이 하루에 받는 먹이, SVI는 슬러지 1 g이 가라앉아 차지하는 부피예요. 처음 보는 말이면 <a href="#plant-3">밥상 차리기</a>와 <a href="#plant-4">30분 가라앉히기</a>부터 해 보세요.' }), el('p', { class: 'note', text: '운영비는 평소 하루를 100으로 본 값이에요. 30일 평균이 115를 넘으면 판정이 한 단계 내려가요. 게임용 단순 모형이고, 10 mg/L도 게임 기준이에요.' }));
    to('intro'); if (done()) teach();
  };

  Course.add({
    id: 'plant', nav: '활성슬러지', title: '처리장 소장 되기', topic: '설계와 운전', q: '물은 일곱 시간, 모노는 며칠을 머물러야 할까요?', lec: '강의 7강, 7-2강',
    scenes: [{ t: '모노 처리장 30일', d: '운전 게임', mount: game, rules: { DAYS, STEPS, KNOBS, outside, newRun, tick, rewind, grade, badSpans, worstSpan, cause, story, lensOf, experiments } }],
  });
}
