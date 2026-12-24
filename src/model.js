/* ============================================================
   model.js  계산만 하는 순수 함수(화면과 무관). 따로 떼어 검산할 수 있다.
   ============================================================ */

/* 모노의 성질: 모든 단원 공통
   mu 최대 비성장률 d⁻¹ · Ks 반속도상수 mg COD/L · k 최대 비기질이용률 g COD/g VSS·d · Y 수율 g VSS/g COD · b 내생호흡계수 d⁻¹ */
const KIN = { mu: 5, Ks: 20, k: 12.5, Y: 0.4, b: 0.1 };
const CODX = 1.42;                    // 세포 1 g VSS 의 COD (160/113 = 1.416, 강의는 1.42)
/* Monod 식. monod(S) = μmax·S/(Ks+S) */
const monod = (S, mu = KIN.mu, Ks = KIN.Ks) => (S <= 0 ? 0 : mu * S / (Ks + S));

/* ------------------------------------------------------------
   회분식 성장(단원 2). 시간 h, 농도 mg/L(S는 COD, X는 VSS)
     dq/dt = μmax·q               적응 변수. 적응도 α = q/(1+q)
     dX/dt = α·μmax·S/(Ks+S)·X − b·X
     dS/dt = −α·μmax·S/(Ks+S)·X/Y
   μmax 는 온도 1 ℃에 1.07배, b 는 1.04배.
   씨앗이 많을수록 지체기가 짧아지는 것(q0 ∝ √X0)은 경향만 넣은 경험식이다.
   ------------------------------------------------------------ */
const BATCH = { X0: 2, S0: 100, T: 20, adapted: false, tend: 120 };
function Batch(o = {}) {
  const c = { ...BATCH, ...o }, mu = KIN.mu / 24 * 1.07 ** (c.T - 20), b = KIN.b / 24 * 1.04 ** (c.T - 20), dt = 0.05;
  let q = c.q0 ?? (c.adapted ? 10 : Math.min(1, Math.max(0.01, 0.05 * Math.sqrt(c.X0 / 2)))), X = c.X0, S = c.S0;
  const q0 = q, n = Math.round(c.tend / dt), R = { t: [], X: [], S: [], a: [], d: [], O: [] };
  const f = (X, S, q) => { const g = q / (1 + q) * mu * S / (KIN.Ks + S) * X; return [g - b * X, -g / KIN.Y, mu * q]; };
  for (let i = 0; i <= n; i++) {
    const k1 = f(X, S, q);
    R.t.push(i * dt); R.X.push(X); R.S.push(S); R.a.push(q / (1 + q)); R.d.push(k1[0]); R.O.push(c.S0 + CODX * c.X0 - S - CODX * X);
    const k2 = f(X + dt / 2 * k1[0], Math.max(S + dt / 2 * k1[1], 0), q + dt / 2 * k1[2]), k3 = f(X + dt / 2 * k2[0], Math.max(S + dt / 2 * k2[1], 0), q + dt / 2 * k2[2]), k4 = f(X + dt * k3[0], Math.max(S + dt * k3[1], 0), q + dt * k3[2]);
    X += dt / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]); S = Math.max(S + dt / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]), 0); q = Math.min(q + dt / 6 * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]), 1e9);
  }
  /* 단계 경계: 계산된 배열에서 뽑으므로 어떤 조건에서도 그림과 어긋나지 않는다 */
  const top = a => a.reduce((m, v, i) => (v > a[m] ? i : m), 0), iF = top(R.d), iM = top(R.X), Xm = R.X[iM];
  let iE = iM; while (iE <= n && R.X[iE] > 0.95 * Xm) iE++;
  const net = R.d.map((d, i) => d / R.X[i]), iU = top(net);
  const m = {
    lag: Math.log(1 + 1 / q0) / mu,             // 지체기 끝: 적응도 1/2
    fast: R.t[iF], Sfast: R.S[iF], Xfast: R.X[iF], // 탱크 전체가 가장 빨리 느는 때 = 대수증식기 끝
    flat: R.t[R.X.findIndex(x => x >= .95 * Xm)], // 지수성장기 끝: X 가 최댓값의 95 %에 닿은 때. fast 부터 여기까지가 느려진 끝자락이다
    peak: R.t[iM], Xmax: Xm, Speak: R.S[iM],    // X 최대: 성장 = 내생호흡
    stat: iE <= n ? R.t[iE] : null,             // 정체기 끝: 최댓값의 95 %로 준 때
    one: R.t[iU], munet: net[iU], td: Math.LN2 / net[iU], // 한 마리가 가장 빨리 크는 때
  };
  const at = (k, t) => { const z = Math.max(0, Math.min(n, t / dt)), i = Math.floor(z), a = R[k][i]; return i >= n ? a : a + (R[k][i + 1] - a) * (z - i); };
  /* 그래프용으로 솎은 점 [[t, 값], ...] */
  const line = (k, step = 0.5, g = v => v) => { const L = [], s = Math.round(step / dt); for (let i = 0; i <= n; i += s) L.push([R.t[i], g(R[k][i])]); return L; };
  return { ...R, c, mu, b, m, at, line, state: t => ({ t, X: at('X', t), S: at('S', t), a: at('a', t), d: at('d', t), O: at('O', t), mu: at('a', t) * mu * at('S', t) / (KIN.Ks + at('S', t)) }) };
}
/* 단계 이름: [강의 4단계, 국내 그림의 이름] */
const phaseOf = (t, m) => (t < m.lag ? ['지체기', '지체기'] : [t < m.flat ? '지수성장기' : m.stat == null || t < m.stat ? '정체기' : '사멸기', t < m.fast ? '대수증식기' : t < m.peak ? '감쇠증식기' : '내생호흡기']);

/* 그래프 위에 얹을 단계 띠 두 줄: 윗줄 강의 이름, 아랫줄 국내 그림의 이름. Chart 의 strips 에 넣는다. t 를 주면 지금 단계가 짙어진다 */
const phaseStrips = (m, tend, t = -1) => {
  const e = m.stat ?? tend, cut = L => L.map(([x0, x1, label, short]) => ({ x0, x1: Math.min(x1, tend), label, short, on: t >= x0 && t < x1 })).filter(b => b.x1 > b.x0);
  return [cut([[0, m.lag, '지체기'], [m.lag, m.flat, '지수성장기', '지수'], [m.flat, e, '정체기'], [e, Infinity, '사멸기']]), cut([[0, m.lag, '지체기'], [m.lag, m.fast, '대수증식기', '대수'], [m.fast, m.peak, '감쇠증식기', '감쇠'], [m.peak, Infinity, '내생호흡기', '내생']])];
};

/* ------------------------------------------------------------
   정상상태 활성슬러지(단원 3-5, 4)
   ------------------------------------------------------------ */
const CSTR = {
  /* 유출 기질 농도 S = Ks(1 + b·SRT) / (SRT(Yk − b) − 1). 씻겨 나가는 조건이면 Infinity */
  S(srt, k = KIN) { const d = srt * (k.mu - k.b) - 1; return d <= 0 ? Infinity : k.Ks * (1 + k.b * srt) / d; },
  /* 관측수율 Yobs = Y/(1 + b·SRT) */
  Yobs: (srt, k = KIN) => k.Y / (1 + k.b * srt),
  /* 활성 미생물 농도 MLVSS (g/m³) */
  X(srt, { Q, V, S0 }, k = KIN) { const S = Math.min(CSTR.S(srt, k), S0); return srt / (V / Q) * k.Y * (S0 - S) / (1 + k.b * srt); },
};

/* 물질의 이론적 산소요구량. thod({C:6,H:12,O:6}) → {n: 산소 mol, M: 분자량, g: g O₂/g} · nit 이면 질소를 질산까지 산화 */
function thod(f, nit = false) {
  const { C = 0, H = 0, O = 0, N = 0 } = f, n = C + H / 4 - O / 2 + (nit ? 5 : -3) * N / 4, M = C * 12 + H + O * 16 + N * 14;
  return { n, M, g: 32 * n / M, co2: C, h2o: nit ? (H - N) / 2 : (H - 3 * N) / 2, nh3: nit ? 0 : N, hno3: nit ? N : 0 };
}

/* ------------------------------------------------------------
   연속 공정의 시간 변화(단원 1-2 경쟁, 단원 4 붙잡아 두기). 시간 d
   느린 것(미생물)만 적분하고 빠른 것(기질)은 매 걸음 수지식을 푼다. 그래서 무엇을 섞어도 발산하지 않는다.
   st = {S, X:[균마다 g VSS/m³]}   sp = [{mu, Ks, Y, b}, ...]   e = {S0, hrt, srt}
   ------------------------------------------------------------ */
function chemoS(X, sp, e) {
  let lo = 0, hi = e.S0;
  for (let i = 0; i < 44; i++) { const S = (lo + hi) / 2; let eat = 0; sp.forEach((p, j) => { eat += monod(S, p.mu, p.Ks) * X[j] / p.Y; }); (e.S0 - S) / e.hrt > eat ? lo = S : hi = S; }
  return (lo + hi) / 2;
}
function chemoStep(st, sp, e, dt) {
  const n = Math.max(1, Math.ceil(dt / 0.02)), h = dt / n;
  const f = X => { const S = chemoS(X, sp, e); return X.map((x, j) => (monod(S, sp[j].mu, sp[j].Ks) - sp[j].b - 1 / e.srt) * x); };
  for (let i = 0; i < n; i++) { const a = f(st.X), b = f(st.X.map((x, j) => Math.max(x + h / 2 * a[j], 1e-6))); st.X = st.X.map((x, j) => Math.max(x + h * b[j], 1e-6)); }
  st.S = chemoS(st.X, sp, e);
  return st;
}

/* 30분 침전 실험. 실린더 높이를 1로 볼 때 t분 뒤 슬러지 경계면의 높이. 30분에 정확히 SV30 이 된다
   침강속도는 SVI 와 농도로 구한다(Daigger 1995, m/h) */
const zoneV = (X, svi) => 6.495 * Math.exp(-(0.1646 + 0.001586 * svi) * X / 1000);
const sv30 = (X, svi) => Math.min(0.98, X * svi / 1e6);       // X mg/L, svi mL/g → 부피 비율
function settle(t, X, svi) {
  const f = sv30(X, svi), tau = clamp((1 - f) * 0.35 / (zoneV(X, svi) / 60), 2.5, 14), g = x => 1 - Math.exp(-((x / tau) ** 1.25));
  return 1 - (1 - f) * g(t) / g(30);
}

/* ------------------------------------------------------------
   처리장 운전 모형 (4-6 '30일 운전'이 쓴다. 게임용 단순 모형)
   물질수지(기질, 활성 미생물, 비활성 고형물, 침전지 슬러지)와 산소수지는 이론식 그대로,
   SVI 와 핀플록이 나빠지는 폭과 속도만 게임에 맞게 정한 값이다.
     const P = PlantSim();  P.Qw P.Qr P.A 를 바꾸고  P.step(0.01)  을 하루에 100번 부른다.
     손잡이  Qw 폐기 m³/d, Qr 반송 m³/d, A 바람 %
     바깥 조건  Q 유량, BOD 유입 mg/L, cap 바람 한계 %
     결과  X MLSS, srt, FM, DO, SVI, Xr, h 침전지 슬러지층 m, S 남은 COD, Xe 유출 SS, pf 핀플록 0~1, R 반송비
   ------------------------------------------------------------ */
const PLANT = { V: 3000, Q: 10000, BOD: 200, Qw: 125, Qr: 3500, A: 50, X: 2000, SVI: 125, Xin: 0, ac: 600, hc: 3.5, kl: 7.97, cs: 9, xe0: 4, px: 12, svi0: 123, f0: .5, f1: .75 };
const PlantSim = (o = {}) => {
  const C = { ...PLANT, ...o }, ramp = (x, a, b) => clamp((x - a) / (b - a), 0, 1), fd = .1, Ko = .2, b = KIN.b, Y = KIN.Y, r = .8;
  const s = { C, Q: C.Q, BOD: C.BOD, cap: 100, Qw: C.Qw, Qr: C.Qr, A: C.A, Xa: C.Xa ?? C.X * r * .97, Mc: C.Mc ?? 600, SVI: C.SVI, SVIf: C.SVI, srt: 6, doav: 2.1, pf: 0, h: .4, Xe: C.xe0, DO: 2, S: 1.1 };
  s.Xi = C.Xi ?? C.X - s.Xa / r; s.X = s.Xa / r + s.Xi; s.FM = s.Q * s.BOD / (C.V * s.X); s.R = s.Qr / s.Q; s.Xr = 1e6 / s.SVI;
  const sOf = d => { const S0 = s.BOD * 1.6, c = C.V * KIN.k * s.Xa * d / (Ko + d), B = s.Q * KIN.Ks + c - s.Q * S0; return (-B + Math.sqrt(B * B + 4 * s.Q * s.Q * S0 * KIN.Ks)) / (2 * s.Q); };
  s.step = dt => {
    const S0 = s.BOD * 1.6, A = Math.min(s.A, s.cap) / 100, X = s.Xa / r + s.Xi; let lo = 0, hi = C.cs, our = 0;
    for (let i = 0; i < 30; i++) { const d = (lo + hi) / 2; our = (1 - CODX * Y) * s.Q * (S0 - sOf(d)) / C.V + CODX * b * (1 - fd) * s.Xa * d / (Ko + d); if (C.kl * A * 24 * (C.cs - d) > our) lo = d; else hi = d; }
    s.DO = (lo + hi) / 2; s.S = sOf(s.DO); s.O2 = our * C.V / 1000;
    /* 침전지: 들어온 고형물 = 바닥으로 나간 것(wd) + 물에 섞여 나간 것(esc) + 쌓인 것 */
    const rg = Y * s.Q * (S0 - s.S) / C.V, Xm = 1e6 / s.SVI, Qu = s.Qr + s.Qw, inn = (s.Q + s.Qr) * X / 1000;
    s.h = Math.min(C.hc, s.Mc / (C.ac * Xm / 1000 * .55));
    /* 물을 더럽힌 몫(mg/L): 남은 먹이, 넘친 층, 벌킹, 부서진 플록, 어린 슬러지 */
    const w0 = s.dirt = { left: s.S / 1.6, over: 18 * Math.max(0, s.h - 2), bulk: 5 * ramp(s.SVI, 180, 260), pin: C.px * ramp(s.pf, .55, .85), small: 14 * ramp(-s.srt, -2.5, -1.3) };
    s.Xe = Math.min(60, C.xe0 + w0.over + w0.bulk + w0.pin + w0.small);
    const esc = (s.Q - s.Qw) * s.Xe / 1000, wd = Math.min(Qu * Xm / 1000, Math.max(0, inn - esc) + s.Mc / .15); s.Xr = wd * 1000 / Qu;
    const out = s.Qw * s.Xr / 1000 + esc;
    s.srt = 1 / (1 / s.srt + dt * (out / (C.V * X / 1000) - 1 / s.srt)); s.doav += dt * (s.DO - s.doav) / 1.5;
    s.Mc = Math.max(0, s.Mc + dt * (inn - wd - esc));
    const fr = s.Xa / X, dX = (s.Qr * s.Xr - (s.Q + s.Qr) * X) / C.V;
    s.Xa = Math.max(20, s.Xa + dt * (dX * fr + rg - b * s.Xa)); s.Xi = Math.max(5, s.Xi + dt * (dX * (1 - fr / r) + s.Q / C.V * C.Xin + fd * b * s.Xa));
    s.X = s.Xa / r + s.Xi; s.FM = s.Q * s.BOD / (C.V * s.X); s.R = s.Qr / s.Q;
    /* 나빠지는 까닭 셋: 바람 부족, 먹이 과다, 어린 슬러지 → 사상균 벌킹. 바람 과다나 오래 굶김 → 핀플록 */
    const w = s.why = { air: 130 * ramp(-s.DO, -1.2, -.4), food: 110 * ramp(s.FM, C.f0, C.f1), young: 90 * ramp(-s.srt, -3.2, -1.8) }, t = C.svi0 + w.air + w.food + w.young;
    s.old = Math.max(ramp(s.srt, 10, 16) * ramp(-s.FM, -.2, -.13), ramp(s.doav, 3.6, 4.8));
    s.SVIf += dt * (t - s.SVIf) / (t > s.SVIf ? 2.5 : 3); s.pf += dt * (s.old - s.pf) / 3; s.SVI = s.SVIf * (1 - .75 * s.pf);
    return s;
  };
  /* 되감기용: const z = P.save(); ... P.load(z) */
  s.save = () => Object.fromEntries(Object.entries(s).filter(([, v]) => typeof v === 'number')); s.load = z => Object.assign(s, z);
  /* 방류 BOD(녹은 것 + 떠내려간 플록)와 하루 운영비 지수(평소 약 100) */
  s.bod = () => s.S / 1.6 + .5 * s.Xe; s.cost = () => 40 * Math.min(s.A, s.cap) / 50 + 40 * (s.Qw * s.Xr / 1000) / (C.waste ?? 1000) + 5 * s.Qr / C.Qr + 15;
  return s;
};
