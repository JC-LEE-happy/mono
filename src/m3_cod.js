/* ============================================================
   m3_cod.js  단원 3. 먹은 COD의 행방
     3-1 105 ℃와 550 ℃ : 여과지를 말리고 태우며 TSS, VSS, FSS 를 잰다
     3-2 산소로 태우기  : 원자를 짝지어 이론적 산소요구량을 구한다
   ============================================================ */
{
  const ramp = (x, a, b) => clamp((x - a) / (b - a), 0, 1);
  /* 숫자와 단위가 줄 끝에서 갈라지지 않게 붙인다. 글이 든 객체를 통째로 넣어도 된다 */
  const keep = o => (typeof o === 'string' ? o.replace(/(\d) (?=(?:mg|g|mL|L|℃)(?![A-Za-z]))/g, '$1\u00A0') : Array.isArray(o) ? o.map(keep) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, keep(v)])) : o);
  const GLASS = '#F4FCFB';

  /* ---------------- 두 장면이 함께 쓰는 실험실 ---------------- */

  /* 벽과 실험대. desk 는 실험대 윗면의 y */
  const drawRoom = (g, desk) => {
    const { c, w, h } = g, tile = 58;
    const wall = c.createLinearGradient(0, 0, 0, desk); wall.addColorStop(0, '#DDF4F0'); wall.addColorStop(1, '#BCE2DE');
    c.fillStyle = wall; c.fillRect(0, 0, w, desk);
    c.strokeStyle = '#ffffff66'; c.lineWidth = 2; c.beginPath();
    for (let y = desk - tile; y > 0; y -= tile) { c.moveTo(0, y); c.lineTo(w, y); }
    for (let x = tile / 2; x < w; x += tile) { c.moveTo(x, 0); c.lineTo(x, desk); }
    c.stroke();
    c.fillStyle = '#2B8388'; c.fillRect(0, desk, w, h - desk);
    if (h - desk > 60) for (let x = 14; x < w; x += 214) { Props.rect(c, x, desk + 54, 200, h - desk, 10, '#3A979A', LINE, 2); Props.rect(c, x + 84, desk + 70, 32, 7, 3.5, '#DCE9E8', LINE, 2); }
    Props.rect(c, -8, desk, w + 16, 13, 4, '#F7FCFB');
  };
  /* (x, y)를 원점으로 s 배 해서 그린다. 선 굵기는 화면에서 2.5px 로 유지된다 */
  const scaled = (c, x, y, s, draw) => { c.save(); c.translate(x, y); c.scale(s, s); c.lineJoin = c.lineCap = 'round'; draw(c, 2.5 / s); c.restore(); };
  /* 산소통. (x, y)는 바닥 가운데 */
  const drawTank = (c, x, y, w, h, lw) => {
    Props.rect(c, x - w * .14, y - h - w * .3, w * .28, w * .42, 3, '#C9D6D6', LINE, lw);
    Props.rect(c, x - w / 2, y - h, w, h, [w * .5, w * .5, w * .16, w * .16], '#5AA2F5', LINE, lw);
    c.fillStyle = '#ffffff70'; c.beginPath(); c.roundRect(x - w * .32, y - h * .8, w * .13, h * .56, w * .06); c.fill();
  };
  /* 불꽃. 원점은 아래쪽 가운데, L 은 크기 */
  const flame = (c, L, t) => { for (const [col, k] of [['#FF7A2E', 1], ['#FFD34E', .58]]) { c.fillStyle = col; c.beginPath(); c.moveTo(0, -L * .72 * k * (1 + .12 * Math.sin(t * 17))); c.bezierCurveTo(L * .4 * k, -L * .2, L * .34 * k, L * .3, 0, L * .3); c.bezierCurveTo(-L * .34 * k, L * .3, -L * .4 * k, -L * .2, 0, -L * .72 * k); c.fill(); } };

  /* 휴대폰에서는 조작부의 내용이 바뀌면 그 첫머리가 붙박이 무대 뒤로 숨을 수 있다. 무대 바로 아래로 되돌린다 */
  const uncover = sc => {
    const y = sc.panel.getBoundingClientRect().top - Cover(sc.panel.firstElementChild);
    if (!Wide() && y < 0) scrollBy({ top: y, behavior: Calm() ? 'instant' : 'smooth' });
  };
  /* 거꾸로 화면 아래로 밀려난 것은 보일 만큼만 올린다 */
  const bringUp = node => Show(node);

  /* ============================================================
     3-1 105 ℃와 550 ℃
     ============================================================ */
  /* 여과지의 무게(g)와 시료 부피(L) */
  const EMPTY = 1.28, DRIED = 1.38, BURNT = 1.3, VOLUME = .05;
  const SOLID = (DRIED - EMPTY) * 1000, ASH = (BURNT - EMPTY) * 1000, VOLATILE = SOLID - ASH;   // mg: 100, 20, 80
  const toConc = mg => mg / VOLUME;                                                              // mg → mg/L

  /* 실험 기구. 원점은 실험대 윗면의 가운데, 위가 음수, 키는 약 240
     back 은 여과지 뒤에, front 는 여과지 앞에 그린다. spot 은 여과지가 놓이는 자리, x 는 실험대 위의 위치
     v = {fil 거르기 0~1, door 문 0~1, heat 달궈진 정도 0~1, read 저울 눈금, o2 산소 mg, t} */
  const flaskPath = c => { c.beginPath(); c.moveTo(-15, -108); c.lineTo(-15, -88); c.lineTo(-52, -17); c.quadraticCurveTo(-58, 0, -42, 0); c.lineTo(42, 0); c.quadraticCurveTo(58, 0, 52, -17); c.lineTo(15, -88); c.lineTo(15, -108); c.closePath(); };
  const door = (c, lw, x, y, w, h, open, paint) => { c.save(); c.translate(x, y); c.scale(1 - open * .86, 1); paint(w, h, lw); c.restore(); };
  const TOOLS = {
    filter: {
      name: '여과 장치', x: 66, spot: [0, -128],
      back(c, lw, v) {
        const got = ramp(v.fil, .3, 1);
        c.lineWidth = 11; c.strokeStyle = LINE; c.beginPath(); c.moveTo(14, -97); c.bezierCurveTo(52, -99, 46, -52, 70, -30); c.stroke(); c.strokeStyle = '#8FC3C0'; c.lineWidth = 11 - lw * 2; c.stroke();
        Props.rect(c, 60, -42, 54, 40, 9, '#3E8A90', LINE, lw); c.fillStyle = '#fff'; c.beginPath(); c.arc(98, -22, 9, 0, TAU); c.fill(); c.lineWidth = lw * .8; c.strokeStyle = LINE; c.stroke();
        const n = -2.3 + 2.6 * (v.fil > 0 && v.fil < 1 ? 1 : 0); c.beginPath(); c.moveTo(98, -22); c.lineTo(98 + Math.sin(n) * 6, -22 - Math.cos(n) * 6); c.stroke();
        flaskPath(c); c.fillStyle = GLASS; c.fill(); c.save(); c.clip(); c.fillStyle = '#A4DAE3'; c.fillRect(-60, -50 * got, 120, 60); c.fillStyle = '#ffffff90'; if (got > 0) c.fillRect(-60, -50 * got, 120, 2.5);
        if (v.fil > .3 && v.fil < 1) { c.fillStyle = '#A4DAE3'; for (let i = 0; i < 3; i++) { const k = (v.t * 2.2 + i / 3) % 1; c.beginPath(); c.arc(0, lerp(-104, -50 * got, k), 3.2, 0, TAU); c.fill(); } }
        c.restore(); flaskPath(c); c.lineWidth = lw; c.strokeStyle = LINE; c.stroke();
        c.strokeStyle = '#ffffffc0'; c.lineWidth = 4; c.beginPath(); c.moveTo(-34, -40); c.lineTo(-19, -72); c.stroke();
        c.beginPath(); c.moveTo(-15, -108); c.lineTo(-30, -124); c.lineTo(30, -124); c.lineTo(15, -108); c.closePath(); c.fillStyle = '#DCE9E8'; c.fill(); c.strokeStyle = LINE; c.lineWidth = lw; c.stroke();
      },
      front(c, lw, v) {
        /* 깔때기 속 시료: 부을 때 차오르고 걸러지며 내려간다 */
        const cup = 58 * (v.fil < .3 ? ramp(v.fil, .12, .3) : 1 - ramp(v.fil, .3, .95));
        c.fillStyle = '#F4FCFB99'; c.fillRect(-29, -204, 58, 72);
        if (cup > .5) { c.fillStyle = '#B98A6BDD'; c.fillRect(-29, -132 - cup, 58, cup); c.fillStyle = '#8C5F48'; for (let i = 0; i < 9; i++) { const y = -136 - ((i * 23.7 + v.t * 9) % 58); if (y > -132 - cup + 4) { c.beginPath(); c.arc(-22 + (i * 17.3) % 46, y, 2.6, 0, TAU); c.fill(); } } }
        c.strokeStyle = LINE; c.lineWidth = lw; c.beginPath(); c.moveTo(-30, -205); c.lineTo(-30, -132); c.lineTo(30, -132); c.lineTo(30, -205); c.stroke();
        Props.rect(c, -35, -210, 70, 8, 4, GLASS, LINE, lw); c.fillStyle = '#ffffffb0'; c.fillRect(-22, -194, 5, 52);
        for (const s of [-1, 1]) Props.rect(c, s * 34 - 6, -140, 12, 24, 4, '#8FA5A8', LINE, lw);
        /* 시료 비커: 평소에는 펌프 위에 있다가 들려서 기운다 */
        const up = ramp(v.fil, 0, .1) - ramp(v.fil, .34, .46), tilt = ramp(v.fil, .08, .14) * (1 - ramp(v.fil, .3, .36)), left = 1 - ramp(v.fil, .12, .3);
        if (tilt > .8 && left > 0) { c.fillStyle = '#B98A6B'; c.fillRect(14, -214, 6, 82 - cup); }
        c.save(); c.translate(lerp(87, 44, ease(up)), lerp(-65, -218, ease(up))); c.rotate(-1.75 * ease(tilt));
        c.beginPath(); c.roundRect(-20, -23, 40, 46, [2, 2, 8, 8]); c.fillStyle = GLASS; c.fill(); c.save(); c.clip(); c.fillStyle = '#B98A6B'; c.fillRect(-20 - 20 * tilt, 23 - 32 * left, 80, 60); c.restore(); c.strokeStyle = LINE; c.lineWidth = lw; c.stroke();
        c.lineWidth = lw * .8; c.beginPath(); c.moveTo(20, -8); c.lineTo(11, -8); c.moveTo(20, 4); c.lineTo(13, 4); c.stroke(); c.restore();
      },
    },
    oven: {
      name: '건조기', x: 282, spot: [0, -62],
      back(c, lw, v) {
        c.fillStyle = LINE; for (const x of [-70, 48]) c.fillRect(x, -9, 22, 9);
        Props.rect(c, -90, -196, 180, 189, 15, '#F7FCFB', LINE, lw);
        Props.rect(c, -78, -186, 88, 30, 8, PAL.ink, null); Art.text(c, '105 ℃', -34, -171, { size: 21, w: 700, col: v.heat > .05 ? '#FFC233' : '#8FB9B7' });
        for (const x of [36, 64]) { c.beginPath(); c.arc(x, -171, 10, 0, TAU); c.fillStyle = '#DCE9E8'; c.fill(); c.lineWidth = lw; c.strokeStyle = LINE; c.stroke(); c.beginPath(); c.moveTo(x, -171); c.lineTo(x + 6 * Math.sin(v.heat * 2.4 - .6), -171 - 6 * Math.cos(v.heat * 2.4 - .6)); c.stroke(); }
        Props.rect(c, -76, -148, 152, 128, 9, '#1C5A64', LINE, lw);
        if (v.heat > 0) { const q = c.createLinearGradient(0, -22, 0, -148); q.addColorStop(0, '#FFB03AE6'); q.addColorStop(1, '#FF7A3A22'); c.save(); c.globalAlpha *= v.heat; c.fillStyle = q; c.beginPath(); c.roundRect(-75, -147, 150, 126, 8); c.fill(); c.restore(); }
        c.strokeStyle = '#9DB6B8'; c.lineWidth = 4; c.beginPath(); for (const y of [-100, -52]) { c.moveTo(-72, y); c.lineTo(72, y); } c.stroke();
        c.strokeStyle = v.heat > .1 ? '#FF8A3A' : '#567E84'; c.lineWidth = 5; c.beginPath(); c.moveTo(-62, -31); for (let i = 1; i <= 12; i++) c.lineTo(-62 + i * 10.3, i % 2 ? -37 : -27); c.stroke();
      },
      front(c, lw, v) {
        door(c, lw, -76, -148, 152, 128, v.door, (w, h) => { Props.rect(c, 0, 0, w, h, 9, '#ffffff24', LINE, lw); c.lineWidth = 9; c.strokeStyle = '#F7FCFB'; c.beginPath(); c.roundRect(6, 6, w - 12, h - 12, 7); c.stroke(); c.lineWidth = lw * .8; c.strokeStyle = LINE; c.beginPath(); c.roundRect(11, 11, w - 22, h - 22, 5); c.stroke(); c.strokeStyle = '#ffffff70'; c.lineWidth = 6; c.beginPath(); c.moveTo(26, h - 28); c.lineTo(58, 26); c.stroke(); Props.rect(c, w - 12, h / 2 - 20, 9, 40, 4, '#8FA5A8', LINE, lw); });
        if (v.heat > .2 && v.wet > .02) for (let i = 0; i < 6; i++) { const k = (v.t * .55 + i / 6) % 1; c.save(); c.globalAlpha = v.heat * Math.sin(k * Math.PI) * .85; c.fillStyle = '#fff'; c.beginPath(); c.arc(58 + Math.sin(k * 6 + i) * 9, -200 - k * 40, 6 + k * 9, 0, TAU); c.fill(); c.restore(); }
      },
    },
    scale: {
      name: '저울', x: 470, spot: [0, -78],
      back(c, lw) {
        Props.rect(c, -72, -198, 144, 152, [12, 12, 0, 0], '#FFFFFF8C', LINE, lw);
        Props.rect(c, -7, -68, 14, 24, 2, '#8FA5A8', LINE, lw); c.beginPath(); c.ellipse(0, -70, 48, 8.5, 0, 0, TAU); c.fillStyle = '#DCE9E8'; c.fill(); c.strokeStyle = LINE; c.lineWidth = lw; c.stroke();
      },
      front(c, lw, v) {
        c.strokeStyle = '#ffffffd0'; c.lineWidth = 6; c.beginPath(); c.moveTo(-56, -110); c.lineTo(-38, -180); c.moveTo(-40, -112); c.lineTo(-28, -160); c.stroke();
        c.strokeStyle = LINE; c.lineWidth = lw * .7; c.beginPath(); c.moveTo(36, -196); c.lineTo(36, -48); c.stroke();
        Props.rect(c, -78, -205, 156, 11, 5, '#DCE9E8', LINE, lw);
        c.beginPath(); c.moveTo(-72, -50); c.lineTo(72, -50); c.lineTo(88, -8); c.quadraticCurveTo(90, 0, 82, 0); c.lineTo(-82, 0); c.quadraticCurveTo(-90, 0, -88, -8); c.closePath(); c.fillStyle = '#F7FCFB'; c.fill(); c.lineWidth = lw; c.stroke();
        Props.rect(c, -62, -42, 124, 32, 8, PAL.ink, null); Art.text(c, v.read.toFixed(4) + ' g', 0, -26, { size: 22, w: 700, col: '#A8F0DA' });
      },
    },
    furnace: {
      name: '전기로', x: 652, spot: [-30, -72],
      back(c, lw, v) {
        /* 산소통에서 전기로로 이어지는 관 */
        c.lineWidth = 9; c.strokeStyle = LINE; c.beginPath(); c.moveTo(102, -176); c.lineTo(76, -176); c.lineTo(76, -122); c.lineTo(52, -122); c.stroke(); c.strokeStyle = '#8EC1FF'; c.lineWidth = 9 - lw * 2; c.stroke();
        c.fillStyle = LINE; for (const x of [-80, 30]) c.fillRect(x, -9, 24, 9);
        Props.rect(c, -26, -232, 24, 40, 3, '#7F9599', LINE, lw);
        const q = c.createLinearGradient(-92, 0, 60, 0); q.addColorStop(0, '#C6D3D4'); q.addColorStop(1, '#93A9AC'); Props.rect(c, -92, -202, 152, 195, 11, q, LINE, lw);
        Props.rect(c, -78, -193, 88, 30, 8, PAL.ink, null); Art.text(c, '550 ℃', -34, -178, { size: 21, w: 700, col: v.heat > .05 ? '#FF8A4A' : '#8FB9B7' });
        c.strokeStyle = '#5B767C'; c.lineWidth = 4; c.beginPath(); for (let i = 0; i < 4; i++) { c.moveTo(34, -178 + i * 12); c.lineTo(48, -178 + i * 12); } c.stroke();
        Props.rect(c, -78, -154, 96, 128, 8, '#2A1A17', LINE, lw);
        if (v.heat > 0) { const z = c.createRadialGradient(-30, -78, 8, -30, -84, 74); z.addColorStop(0, '#FFE58A'); z.addColorStop(.45, '#FF9A2E'); z.addColorStop(1, '#D63F1E'); c.save(); c.globalAlpha *= v.heat; c.fillStyle = z; c.beginPath(); c.roundRect(-77, -153, 94, 126, 7); c.fill(); c.restore(); }
        c.fillStyle = '#8D7B70'; c.fillRect(-66, -62, 72, 7);
        drawTank(c, 104, -2, 44, 150, lw); Art.text(c, 'O₂', 106, -62, { size: 21, w: 700 });
        /* 산소 계량기 */
        c.beginPath(); c.arc(104, -182, 25, 0, TAU); c.fillStyle = '#fff'; c.fill(); c.lineWidth = lw; c.strokeStyle = LINE; c.stroke();
        c.strokeStyle = PAL.O; c.lineWidth = 5; c.beginPath(); c.arc(104, -182, 17, Math.PI * .75, Math.PI * (.75 + 1.5 * clamp(v.o2 / 120, 0.001, 1))); c.stroke();
        const n = Math.PI * (.75 + 1.5 * clamp(v.o2 / 120, 0, 1)); c.strokeStyle = LINE; c.lineWidth = 3.5; c.beginPath(); c.moveTo(104, -182); c.lineTo(104 + Math.cos(n) * 14, -182 + Math.sin(n) * 14); c.stroke();
      },
      front(c, lw, v) {
        door(c, lw, -78, -154, 96, 128, v.door, (w, h) => {
          c.beginPath(); c.roundRect(0, 0, w, h, 8); c.roundRect(22, 34, w - 44, h - 72, 8); c.fillStyle = '#A9BBBD'; c.fill('evenodd'); c.lineWidth = lw; c.strokeStyle = LINE; c.stroke();
          c.fillStyle = v.heat > .05 ? '#FFB03A33' : '#0B2F3566'; c.beginPath(); c.roundRect(22, 34, w - 44, h - 72, 8); c.fill(); Props.rect(c, w - 14, h / 2 - 18, 9, 36, 4, '#5B767C', LINE, lw);
        });
        if (v.o2 > 0 && v.o2 < CODX * VOLATILE) for (let i = 0; i < 3; i++) { const k = (v.t * .7 + i / 3) % 1; Art.co2(c, -14 + Math.sin(k * 5 + i) * 10, -236 - k * 40, 6, k * 3, Math.sin(k * Math.PI)); }
      },
    },
  };

  /* 여과지(옆모습)와 그 위의 고형물. cake 'none' | 'wet' | 'dry' | 'ash' */
  const drawPaper = (c, x, y, s, cake, burnt = 0) => scaled(c, x, y, s, (c, lw) => {
    c.beginPath(); c.ellipse(0, 0, 31, 6.5, 0, 0, TAU); c.fillStyle = '#FFFFFF'; c.fill(); c.lineWidth = lw * .8; c.strokeStyle = LINE; c.stroke();
    if (cake === 'none') return;
    const rx = lerp(23, 13, burnt), ry = lerp(8, 3.5, burnt), col = { wet: ['#8C5442', '#B9785C'], dry: ['#9A5B48', '#CF9279'], ash: ['#8E8683', '#C9C2BE'] }[burnt > .85 ? 'ash' : cake];
    c.beginPath(); c.ellipse(0, -1, rx, ry, 0, Math.PI, 0); c.quadraticCurveTo(0, 5, -rx, -1); c.fillStyle = col[0]; c.fill();
    c.fillStyle = col[1]; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(-rx * .7 + i * rx * .28, -2.5 - (i % 2) * ry * .3, rx * .15, 0, TAU); c.fill(); }
  });
  const drawTweezers = (c, x, y, s) => scaled(c, x + 27 * s, y, s, (c, lw) => { for (const [col, w] of [[LINE, 9], ['#C6D3D4', 9 - lw * 2]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(0, -3); c.quadraticCurveTo(30, -26, 82, -36); c.moveTo(0, 4); c.quadraticCurveTo(40, -4, 82, -36); c.stroke(); } });

  /* ------------------------------------------------------------
     여과지 확대 화면. 높이가 곧 무게다: 고형물 100 mg 을 쌓인 높이 pile 로 그린다
     st = {sample 거르기 전의 시료 0~1, fil 거르기, wet 물, dry 마름, burn 탄 정도 0~1,
           marks 무게선, focus 비출 구간, tags 붙은 이름, names 구성물 이름표를 붙일지}
     ------------------------------------------------------------ */
  const Magnifier = () => {
    const R = Rng(20), KINDS = ['live', 'live', 'dead', 'live', 'sand', 'husk', 'live', 'stubborn', 'dead', 'live', 'sand', 'live', 'husk', 'live', 'stubborn', 'dead', 'live', 'sand'];
    let bits = [], drops = [], cols = 0;
    /* 가로 cols 칸, 세로 rows 줄로 흩뜨려 쌓는다. u 0~1 가로, v 0(바닥)~1 */
    const seed = (n, rows) => {
      if (n === cols) return; cols = n; let grain = 0;
      bits = Array.from({ length: n * rows }, (_, i) => { const kind = KINDS[(i * 7) % KINDS.length], row = i % rows, col = Math.floor(i / rows); return { kind, u: (col + .5 + (row % 2 ? .28 : -.18) + R.range(-.1, .1)) / n, v: (row + .5) / rows + R.range(-.04, .04), a: R.range(-.5, .5) + (R() < .4 ? Math.PI : 0), die: .06 + .8 * R(), late: R(), p: R() * 9, grain: kind === 'sand' ? grain++ : -1 }; });
      const total = grain; bits.forEach(b => { if (b.grain >= 0) { b.u1 = (b.grain + .5) / total; b.v1 = .055 + (b.grain % 2) * .07; } });
      drops = Array.from({ length: 34 }, () => ({ u: R(), v: R(), s: R.range(.6, 1.1), r: R.range(2, 3.4) }));
    };
    const shapes = {
      live: (c, L, b, dry, t) => Art.crowd(c, 0, 0, L, { mood: dry > .5 ? 'starve' : b.p % 1 < .5 ? 'happy' : 'hungry', a: b.a + (dry > .5 ? 0 : Math.sin(t * 2 + b.p) * .12) }),
      dead: (c, L, b) => Art.crowd(c, 0, 0, L * .95, { mood: 'dead', a: b.a }),
      /* 껍질 조각: 반쪽만 남은 세포벽 */
      husk: (c, L, b) => { c.rotate(b.a); c.beginPath(); c.arc(0, 0, L * .3, .5, Math.PI * 1.35); c.lineTo(-L * .02, -L * .12); c.lineTo(L * .06, L * .02); c.closePath(); c.fillStyle = '#EBC6CC'; c.fill(); c.strokeStyle = '#7D4A57'; c.lineWidth = Math.max(1.2, L * .045); c.stroke(); },
      /* 잘 분해되지 않는 유기물: 섬유 조각 */
      stubborn: (c, L, b) => { c.rotate(b.a); c.lineCap = 'round'; for (const [col, w] of [['#4A3A1C', .25], ['#A68A4E', .17]]) { c.strokeStyle = col; c.lineWidth = L * w; c.beginPath(); c.moveTo(-L * .4, L * .1); c.quadraticCurveTo(-L * .05, -L * .3, L * .4, L * .06); c.stroke(); } },
      sand: (c, L, b) => { c.rotate(b.a); c.beginPath(); for (let i = 0; i < 6; i++) { const r = L * (.25 + .07 * ((i * 5 + Math.floor(b.p)) % 3)); c.lineTo(Math.cos(i * TAU / 6) * r, Math.sin(i * TAU / 6) * r * .82); } c.closePath(); c.fillStyle = '#A9B3B5'; c.fill(); c.strokeStyle = '#4C5C61'; c.lineWidth = Math.max(1.2, L * .045); c.stroke(); c.fillStyle = '#ffffff70'; c.beginPath(); c.arc(-L * .08, -L * .08, L * .06, 0, TAU); c.fill(); },
    };
    /* 녹아 있는 고형물: 작은 마름모 */
    const dissolved = (c, x, y, r) => { c.save(); c.translate(x, y); c.rotate(.78); c.fillStyle = '#fff'; c.strokeStyle = '#2A7F8F'; c.lineWidth = 1.4; c.beginPath(); c.rect(-r, -r, r * 2, r * 2); c.fill(); c.stroke(); c.restore(); };
    /* 거르기 전의 시료: 덩어리와 녹은 것이 물에 함께 떠다닌다 */
    const drawSample = (c, { x, y, w, h }, L, t) => {
      const q = c.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, '#A9E0DC'); q.addColorStop(1, '#6CC3C1'); c.fillStyle = q; c.fillRect(x, y, w, h);
      for (const d of drops) dissolved(c, x + w * ((d.u + t * .012 * d.s) % 1), y + h * d.v + Math.sin(t + d.u * 20) * 4, d.r);
      for (const b of bits) { const k = (b.u * 1.1 + t * .008 * (.4 + b.late)) % 1.1; c.save(); c.translate(x + w * (k - .05), y + h * (.12 + .8 * ((b.v + b.late * .16) % 1)) + Math.sin(t * .8 + b.p) * 6); shapes[b.kind](c, L, b, 0, t); c.restore(); }
    };
    /* 태우기 직전, 여과지에 무엇이 섞여 있는지 이름을 붙인다. 이음선이 엇갈리지 않게 왼쪽부터 늘어놓는다 */
    const KIND = [['live', '살아 있던 모노', '산 모노'], ['dead', '죽은 모노'], ['husk', '껍질 조각'], ['stubborn', '난분해 조각'], ['sand', '모래']];
    const drawNames = (c, x0, x1, y, at, big) => {
      const near = (k, u) => bits.filter(b => b.kind === k && b.v > .5).sort((p, q) => Math.abs(p.u - u) - Math.abs(q.u - u))[0];
      const list = KIND.map(([k, long, short], i) => ({ s: big ? long : short || long, b: near(k, (i + .5) / KIND.length) })).filter(q => q.b).sort((p, q) => p.b.u - q.b.u);
      c.font = `600 13px ${FONT}`; const width = list.map(q => c.measureText(q.s).width + 18), room = x1 - x0 - width.reduce((a, b) => a + b, 0), gap = Math.min(44, room / (list.length - 1));
      let X = x0 + (room - gap * (list.length - 1)) / 2;
      list.forEach((q, i) => { Art.tag(c, q.s, X + width[i] / 2, y, ...at(q.b), { size: 13, line: LINE }); X += width[i] + gap; });
    };
    return (g, box, st, big) => {
      const { c } = g, t = g.calm ? 1 : g.t, { x, y, w, h } = box, floor = y + h - (big ? 48 : 30), pile = (floor - y) * (big ? .66 : .6), left = x + (big ? 74 : 34), right = x + w - (big ? 172 : 84), pw = right - left;
      const rows = big ? 4 : 3, L = pile / rows * 1.2; seed(Math.max(6, Math.round(pw / (L * .98))), rows);
      const yOf = mg => floor - pile * mg / SOLID, xOf = u => left + u * pw;
      Props.rect(c, x, y, w, h, 18, '#EAF7F4', LINE, 3);
      c.save(); c.beginPath(); c.roundRect(x + 1.5, y + 1.5, w - 3, h - 3, 17); c.clip();
      /* 물: 부을 때 차오르고, 걸러지고, 마른다 */
      const level = st.fil < 1 ? (st.fil < .3 ? ramp(st.fil, .1, .3) * 1.42 : lerp(1.42, 1.07, ramp(st.fil, .3, .95))) : 1.07 * st.wet;
      if (level > .01) { const ly = floor - pile * level; c.fillStyle = '#5CC3C299'; c.beginPath(); c.moveTo(x, floor); for (let i = 0; i <= 24; i++) c.lineTo(x + w * i / 24, ly + Math.sin(i * .9 + t * 2) * 2.5); c.lineTo(x + w, floor); c.fill(); c.fillStyle = '#ffffffa0'; c.beginPath(); for (let i = 0; i <= 24; i++) c.lineTo(x + w * i / 24, ly + Math.sin(i * .9 + t * 2) * 2.5); for (let i = 24; i >= 0; i--) c.lineTo(x + w * i / 24, ly + 4 + Math.sin(i * .9 + t * 2) * 2.5); c.fill(); }
      /* 여과지: 유리섬유 그물 */
      const mesh = big ? 22 : 14; c.fillStyle = '#F7FCFB'; c.fillRect(x, floor, w, mesh); c.strokeStyle = '#A9C4C3'; c.lineWidth = 1.6; c.beginPath(); for (let i = 0; i < w / 9; i++) { const X = x + i * 9 + (i * 7) % 5; c.moveTo(X, floor + 1); c.lineTo(X + ((i * 13) % 22) - 11, floor + mesh - 1); } c.stroke(); c.strokeStyle = LINE; c.lineWidth = 2; c.beginPath(); c.moveTo(x, floor); c.lineTo(x + w, floor); c.moveTo(x, floor + mesh); c.lineTo(x + w, floor + mesh); c.stroke();
      /* 거르는 동안: 물방울과 녹은 것은 그물을 지나간다 */
      const flow = ramp(st.fil, .24, .36) * (1 - ramp(st.fil, .86, .98));
      if (flow > 0) for (const d of drops) { const k = (d.v + g.t * .42 * d.s) % 1, Y = lerp(floor - pile * 1.2, y + h + 8, k); c.save(); c.globalAlpha = flow; dissolved(c, xOf(d.u * 1.2 - .1), Y, d.r); c.restore(); }
      /* 다 타면 사라진 것의 자리가 흐리게 남고, 바닥에는 재가 쌓인다 */
      if (st.burn >= 1) for (const b of bits) if (b.kind !== 'sand') { c.save(); c.globalAlpha = .13; c.translate(xOf(b.u), yOf(b.v * SOLID)); shapes[b.kind](c, L, b, 1, 1); c.restore(); }
      if (st.burn > .1) { const a = ramp(st.burn, .1, 1); c.save(); c.globalAlpha *= a; c.fillStyle = '#C9C2BE'; c.beginPath(); c.moveTo(left - 8, floor); for (let i = 0; i <= 30; i++) c.lineTo(lerp(left - 8, right + 8, i / 30), yOf(ASH * a) + 3 + Math.sin(i * 2.1) * 2.5 + (i === 0 || i === 30 ? pile * .17 : 0)); c.lineTo(right + 8, floor); c.fill(); c.strokeStyle = '#8E8683'; c.lineWidth = 1.6; c.stroke(); c.restore(); }
      if (st.fil > .12) for (const b of bits) {
        const fall = ease(ramp(st.fil, .14 + b.late * .3, .5 + b.late * .42)), stay = b.kind === 'sand', gone = stay ? 0 : ramp(st.burn, b.die, b.die + .1);
        const u = stay ? lerp(b.u, b.u1, ease(st.burn)) : b.u, v = stay ? lerp(b.v, b.v1, ease(st.burn)) : b.v * (1 - .5 * st.burn);
        const px = xOf(u) + (st.wet > .5 ? Math.sin(t * .9 + b.p) * 2.5 : 0), py = lerp(floor - pile * (1.15 + b.late * .4), yOf(v * SOLID), fall);
        if (gone >= 1) continue;
        c.save(); c.translate(px, py); const k = 1 - gone * .85; c.scale(k, k); c.save(); if (gone > 0) c.globalAlpha = 1 - gone * .6; shapes[b.kind](c, L, b, st.dry, t); c.restore();
        if (gone > 0) flame(c, L * (.7 + gone * .7), t + b.p); c.restore();
        if (gone > .3) Art.co2(c, px + Math.sin(b.p * 3) * 14, py - (gone - .3) * pile * .9, big ? 6.5 : 4.5, b.p, 1 - gone);
      }
      /* 타는 동안 산소가 들어온다 */
      if (st.burn > 0 && st.burn < 1) for (let i = 0; i < 7; i++) { const k = (t * .8 + i / 7) % 1; Art.o2(c, lerp(x + w - 10, xOf((i * .37) % 1), k), lerp(y + 26, yOf(60 * (1 - st.burn) + 16), k), big ? 7 : 5, i + k * 4, Math.sin(k * Math.PI)); }
      if (st.wet > .02 && st.dry > 0 && st.wet < 1) for (let i = 0; i < 12; i++) { const k = (t * .7 + i / 12) % 1; c.fillStyle = '#ffffff'; c.globalAlpha = Math.sin(k * Math.PI) * .9; c.beginPath(); c.arc(xOf((i * .618) % 1) + Math.sin(k * 7 + i) * 6, lerp(floor - pile * level, y + 6, k), (big ? 7 : 4.5) * (1 - k * .4), 0, TAU); c.fill(); c.globalAlpha = 1; }
      if (st.sample > 0) { c.save(); c.globalAlpha = st.sample; drawSample(c, box, L, t); c.restore(); }
      c.restore();
      if (st.sample > .5 || flow > .5) { const X = x + (big ? 14 : 8), Y = y + h - (big ? 25 : 26) - (st.sample > .5 ? 7 : 0); Props.rect(c, X, Y, 108, 22, 11, '#fff', null); dissolved(c, X + 14, Y + 11, 4); Art.text(c, '물에 녹은 것', X + 26, Y + 11, { size: 13, col: PAL.ink, align: 'left' }); }
      /* 무게선: 저울로 잰 값을 높이에 적는다 */
      for (const m of st.marks) { const Y = yOf(m.mg); c.strokeStyle = '#3C5A62'; c.lineWidth = 1.6; c.setLineDash([6, 4]); c.beginPath(); c.moveTo(left - 10, Y); c.lineTo(right + 12, Y); c.stroke(); c.setLineDash([]); Art.text(c, big ? `${m.name} ${m.read.toFixed(4)} g` : `${m.read.toFixed(4)} g`, right + 18, m.mg ? Y : floor + mesh / 2 + 1, { size: big ? 14 : 13, col: PAL.ink, align: 'left', w: 700, bg: m.mg ? '#EAF7F4E0' : '#F7FCFB' }); }
      /* 고른 두 무게 사이를 비춘다 */
      if (st.focus) { const { lo, hi, col, text } = st.focus, y0 = yOf(hi), y1 = yOf(lo); c.fillStyle = col + '30'; c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); c.roundRect(left - 8, y0, pw + 16, y1 - y0, 8); c.fill(); c.stroke(); Art.text(c, text, (left + right) / 2, (y0 + y1) / 2, { size: big ? 18 : 14, w: 700, bg: '#fff' }); }
      for (const q of st.tags) { const y0 = yOf(q.hi), y1 = yOf(q.lo); if (q.side) { const X = left - (big ? 20 : 14); c.strokeStyle = LINE; c.lineWidth = 2.5; c.beginPath(); c.moveTo(X + 7, y0 + 1); c.lineTo(X, y0 + 1); c.lineTo(X, y1 - 1); c.lineTo(X + 7, y1 - 1); c.stroke(); } Art.text(c, q.text, q.side ? x + (big ? 24 : 16) : (left + right) / 2, q.side ? y0 - (big ? 18 : 15) : (y0 + y1) / 2, { size: big ? 16 : 13, w: 700, bg: q.bg, col: q.col, align: q.side ? 'left' : 'center' }); }
      if (st.names) drawNames(c, x + 10, x + w - 10, y + (big ? 28 : 18), b => [xOf(b.u), yOf(b.v * SOLID) - L * .2], big);
      else if (!st.tags.length && !st.focus) Art.text(c, st.sample > .5 ? '폭기조에서 떠 온 물' : '여과지 확대', x + (big ? 24 : 16), y + (big ? 24 : 18), { size: 13, bg: '#fff', align: 'left' });
    };
  };

  const solids = (root, id) => {
    /* 순서마다: 버튼 글, 하는 동안의 버튼 글, 시작하기 전에 하는 말 */
    const STEP = [
      { btn: '빈 여과지 재기', ing: '재는 중이에요', tip: '먼저 아무것도 없는 여과지의 무게를 재요.' },
      { btn: '시료 50 mL 거르기', ing: '거르는 중이에요', tip: '이제 폭기조에서 떠 온 물을 걸러요.' },
      { btn: '105 ℃에서 말리기', ing: '말리는 중이에요', tip: '덩어리는 걸리고, 녹은 것은 물과 함께 여과지를 지나갔어요. 물기를 말려야 무게를 잴 수 있어요.' },
      { btn: '550 ℃에서 태우기(강열)', ing: '태우는 중이에요', tip: '물만 날아갔어요. 저울은 산 모노와 죽은 모노를 구별하지 못해요.' },
      { tip: `80 mg이 타는 동안 산소 계량기가 ${nf(CODX * VOLATILE, 1)} mg까지 올라갔어요. 타서 사라진 80 mg이 모두 세포라고 보면, 세포 1 mg에 산소 ${CODX} mg이 든 셈이에요.` },
    ];
    const NOTE = [['빈 여과지', EMPTY], ['105 ℃ 건조 뒤', DRIED], ['550 ℃ 강열 뒤', BURNT]];
    /* 세 이름과 그 이름이 되는 두 무게의 차이 */
    const NAME = {
      TSS: { lo: 0, hi: SOLID, pair: '105 ℃ 뒤 − 빈 여과지', what: '여과지에 걸린 것 전부', col: PAL.ink, hint: 'TSS의 T는 전부(total)라는 뜻이에요.' },
      VSS: { lo: ASH, hi: SOLID, pair: '105 ℃ 뒤 − 550 ℃ 뒤', what: '타서 사라진 몫', col: PAL.X, hint: 'VSS의 V는 날아간다(volatile)는 뜻이에요.' },
      FSS: { lo: 0, hi: ASH, pair: '550 ℃ 뒤 − 빈 여과지', what: '타고 남은 재', col: PAL.N, hint: 'FSS의 F는 그대로 남는다(fixed)는 뜻이에요.' },
    }, ORDER = ['TSS', 'VSS', 'FSS'];

    let step, job, seen, asked, focus, target;      // target: 지금 누를 기구가 무대에서 차지한 자리
    const v = {};                                   // 그림의 상태
    const say = Say('think', ''), eq = EqCard('무게에서 농도까지', ['농도 = 무게 차이 ÷ 시료 부피', '', '', ''], '50 mL의 20배가 1 L라서, mg에 20을 곱한 것과 같아요.');
    const go = Btn('', () => next(), 'go'), again = Btn('처음부터 다시', () => { reset(); uncover(sc); }), bar = el('div', { class: 'row' }, go, again), tip = el('p', { class: 'c3-tip', 'aria-live': 'polite' });
    const cells = NOTE.map(() => el('b')), note = el('div', { class: 'c3-note' }, el('h3', { text: '실험 노트' }), NOTE.map(([t], i) => el('div', {}, el('span', { text: t }), cells[i])));
    const fb = Fb(), quizQ = el('p', { class: 'c3-q' }), PICKS = ['VSS', 'FSS', 'TSS'], picks = PICKS.map(k => Btn('', () => pick(k))), quiz = el('div', { class: 'c3-quiz' }, quizQ, picks);
    const pr = Predict(id, keep({
      q: '여과지에 걸린 고형물을 550 ℃에서 태워요. 다 타고 나서 여과지에 남아 있는 것은?',
      opts: [
        { t: 'VSS(휘발성 부유고형물)', why: 'VSS는 550 ℃에서 날아간 쪽이에요. 여과지에는 타지 않는 재, 곧 FSS가 남아요.' },
        { t: '재, 곧 FSS(잔류성 부유고형물)', ok: true, why: '유기물은 타서 날아가고 타지 않는 무기물만 재로 남아요.' },
        { t: '물에 녹아 있던 고형물', why: '녹은 것은 거를 때 이미 여과지를 지나갔어요. 남은 것은 재, 곧 FSS예요.' },
      ],
    }), [bar, tip, quiz, fb, note]);
    const sc = Scene(root, {
      h: 388, panel: [el('h2', { text: '사라진 무게를 찾아보세요' }), pr],
      below: [el('div', { class: 'cols' }, el('div', { class: 'stack' }, say, eq,
        More('식에는 어느 X를 넣을까', '<p>Y, μ, b가 나오는 식에는 VSS(MLVSS)를 넣어요. F/M비, SVI, 반송비에는 보통 MLSS를 써요. 문제에서 어느 쪽인지 먼저 확인해요.</p><p>SRT는 분자와 분모를 같은 것으로 재면 어느 쪽을 써도 값이 같아요.</p>')),
        Fix(id, keep({
          say: '550 ℃에서 사라진 건 모두 살아 있던 모노야.',
          opts: [
            { t: '맞는 말이에요. 죽은 모노는 타지 않고 재로 남아요.', why: '죽은 모노의 몸도 유기물이라 함께 타요. 재로 남는 것은 모래 같은 무기물이에요.' },
            { t: '죽은 세포와 잘 분해되지 않는 유기물도 함께 사라져요.', ok: true, why: '그래서 VSS는 산 모노의 양을 어림잡는 값이에요. MLVSS 가운데 산 모노의 몫을 활성 분율이라고 해요. SRT가 길수록 죽은 세포의 잔해가 쌓여 작아져요.' },
            { t: '사라진 것은 여과지에 남아 있던 물이에요.', why: '물은 105 ℃에서 이미 다 날아갔어요. 550 ℃에서 사라진 것은 유기물이에요.' },
          ],
          key: 'VSS는 550 ℃에서 사라진 무게예요. 산 모노만 재는 것은 아니에요.',
        }))), nameTable(), Drill('vss', 'inert')],
    });

    /* ---- 진행 ---- */
    /* 동작 하나는 [걸리는 시간, k 0~1 을 받는 함수] 의 줄이다 */
    const run = list => { job = { list, i: 0, t: 0 }; sync(); };
    const slow = s => (Calm() ? s * .3 : s);
    const carry = to => { const from = v.at; return [Calm() ? .02 : .95, k => { v.at = k < 1 ? from : to; v.to = to; v.move = k < 1 ? k : 0; }]; };
    const weigh = (g, i) => [1, k => { v.read = k < 1 ? g * (1 - (1 - k) ** 3) + Math.sin(k * 40) * .0009 * (1 - k) : g; if (k >= 1 && !seen.includes(i)) seen.push(i); }];
    const lift = [.02, () => { v.read = 0; }];
    const ACT = [
      () => [carry('scale'), weigh(EMPTY, 0)],
      () => [lift, carry('filter'), [slow(4.2), k => { v.fil = k; v.wet = k > .1 ? 1 : 0; }]],
      () => [carry('oven'), [slow(2.8), k => { v.heat = Math.min(1, k * 5) * (1 - ramp(k, .93, 1)); v.wet = 1 - ramp(k, .12, .9); v.dry = ramp(k, .3, .9); }], carry('scale'), weigh(DRIED, 1)],
      () => [lift, carry('furnace'), [slow(4.6), k => { v.heat = Math.min(1, k * 5) * (1 - ramp(k, .95, 1)); v.burn = ramp(k, .08, .95); v.o2 = CODX * VOLATILE * v.burn; }], carry('scale'), weigh(BURNT, 2)],
    ];
    const next = () => { if (!job && step < 4 && pr.open) run(ACT[step]()); };
    const arrive = () => { step++; if (step === 4) pr.reveal(); sync(); if (step === 4) uncover(sc); };
    const reset = () => { step = 0; job = null; seen = []; asked = 0; focus = null; Object.assign(v, { at: 'air', to: 'air', move: 0, fil: 0, wet: 0, dry: 0, burn: 0, heat: 0, o2: 0, read: 0 }); fb.off(); sync(); };
    /* 이름 붙이기 */
    const pick = k => {
      const want = ORDER[asked], q = NAME[k], mg = q.hi - q.lo; focus = k;
      if (k !== want) fb.no(`이 ${nf(mg)} mg은 ${isIt(q.what)}. ${NAME[want].hint}`);
      else {
        asked++; const done = asked === 3; focus = null;
        fb.ok(`<b>${k} = ${nf(mg)} mg ÷ 0.05 L = ${nf(toConc(mg))} mg/L</b>` + (done ? '<br>TSS와 VSS는 모노 처리장의 MLSS 2,000과 MLVSS 1,600이에요.' : `<br>${isIt(q.what)}.`));
      }
      sync(); bringUp(fb.root);
    };
    const line = (k, a, b) => `${k} = {[N:${a.toFixed(4)}] − [N:${b.toFixed(4)}] g | [N:50] mL} = {[${k === 'VSS' ? 'X' : 'N'}:${nf((a - b) * 1000)}] mg | [N:0.05] L} = [R:${nf(toConc((a - b) * 1000))} mg/L]`;
    const sync = () => {
      const end = step === 4;
      go.hidden = end; go.disabled = !!job; go.textContent = end ? '' : STEP[step][job ? 'ing' : 'btn'];
      again.hidden = step === 0; bar.style.order = end ? 9 : ''; tip.textContent = job ? '' : keep(STEP[step].tip);
      cells.forEach((b, i) => { b.textContent = seen.includes(i) ? NOTE[i][1].toFixed(4) + ' g' : ''; });
      quiz.hidden = !end; quizQ.innerHTML = asked < 3 ? `<b>${ORDER[asked]}</b>는 어느 두 무게의 차이일까요?` : '세 이름이 모두 제자리를 찾았어요.';
      picks.forEach((b, i) => { const k = PICKS[i], got = ORDER.indexOf(k) < asked; b.disabled = got; b.classList.toggle('got', got); b.innerHTML = got ? `<b>${k}</b><span>${NAME[k].pair}</span><b>${nf(NAME[k].hi - NAME[k].lo)} mg</b>` : NAME[k].pair; });
      note.hidden = asked === 3;
      eq.set(null, asked > 0 ? line('TSS', DRIED, EMPTY) : '', asked > 1 ? line('VSS', DRIED, BURNT) : '', asked > 2 ? line('FSS', BURNT, EMPTY) : '');
      if (step < 4) say.set('think', '기둥처럼 쌓인 높이가 무게예요. 높이가 언제 줄어드는지 지켜봐 주세요.');
      else say.set('wow', '왜 하필 1.42일까요? 다음 장면에서 산소를 하나씩 세어 봐요.');
    };

    /* ---- 무대 ---- */
    const zoom = Magnifier(), doors = { oven: 0, furnace: 0 }; let cam = null, sample = 1, from = null;
    const onTarget = (x, y) => target && Math.abs(x - target.x) < target.w && y > target.y;
    const START = { x: 470, spot: [92, -218] };           // 집게가 여과지를 들고 기다리는 자리
    const stage = Stage(sc.stagebox, g => {
      if (g.h < 130) return;
      const { c, dt } = g, W = sc.free(g), H = g.h, big = W >= 600 && H > 480, desk = H - (big ? 96 : 29);
      const box = big ? { x: 32, y: 24, w: W - 58, h: desk * .49 } : { x: 8, y: 8, w: W - 16, h: H * .44 };
      const s = Math.min((desk - box.y - box.h - 8) / 252, big ? Math.max(W / 812, .8) : 1.05), full = 796 * s, gap = Math.max(0, (W - full) / 5), over = Math.max(0, full - W);
      if (job) { const a = job.list[job.i]; job.t += dt; const k = clamp(job.t / a[0], 0, 1); a[1](k); if (k >= 1) { job.t = 0; if (++job.i >= job.list.length) { job = null; arrive(); } } }

      const heading = v.move ? v.to : v.at, camTo = over * { air: .35, filter: 0, oven: .3, scale: step < 2 ? 0 : 1, furnace: 1 }[heading];
      cam = cam == null || Math.abs(cam - camTo) < .5 || g.calm ? camTo : cam + (camTo - cam) * Math.min(1, dt * 5);
      const keys = Object.keys(TOOLS), xOf = k => { const i = k === 'air' ? 2 : keys.indexOf(k); return (k === 'air' ? START.x : TOOLS[k].x) * s + gap * (i + 1) - cam; };
      const spotOf = k => { const q = k === 'air' ? START.spot : TOOLS[k].spot; return [xOf(k) + q[0] * s, desk + q[1] * s]; };
      const [ax, ay] = spotOf(v.at), [bx, by] = spotOf(v.to), k = ease(v.move), px = lerp(ax, bx, k), py = lerp(ay, by, k) - Math.sin(k * Math.PI) * 46 * s, held = v.move > 0 || v.at === 'air';
      for (const d of ['oven', 'furnace']) { const want = v.move && (v.at === d ? v.move < .7 : v.to === d && v.move > .25) ? 1 : 0; doors[d] += (want - doors[d]) * Math.min(1, dt * 9); }

      const fresh = step === 0 && !job; sample = g.calm ? +fresh : clamp(sample + (fresh ? 1 : -1) * dt * 3, 0, 1);

      drawRoom(g, desk);
      const goal = !job && step < 4 && pr.open ? ['scale', 'filter', 'oven', 'furnace'][step] : null, pulse = g.calm ? .7 : .5 + .5 * Math.sin(g.t * 4), cake = v.fil < .5 ? 'none' : v.dry > .5 ? 'dry' : 'wet';
      for (const n of keys) {
        const T = TOOLS[n], X = xOf(n), view = { ...v, t: g.calm ? .3 : g.t, heat: v.at === n ? v.heat : 0, door: doors[n] };
        if (n === goal) { const r = 150 * s, q = c.createRadialGradient(X, desk - 110 * s, r * .3, X, desk - 110 * s, r * 1.15); q.addColorStop(0, `rgba(255,194,51,${.75 * pulse + .2})`); q.addColorStop(1, 'rgba(255,194,51,0)'); c.fillStyle = q; c.fillRect(X - r * 1.2, desk - 280 * s, r * 2.4, 280 * s); }
        scaled(c, X, desk, s, (c, lw) => T.back(c, lw, view));
        if (!held && v.at === n) drawPaper(c, px, py, s, cake, v.burn);
        scaled(c, X, desk, s, (c, lw) => T.front(c, lw, view));
        if (X > -70 * s && X < W + 50 * s) Art.text(c, T.name, clamp(X, 38, W - 30), desk + (big ? 30 : 15), { size: big ? 15 : 13, w: 700, bg: n === goal ? '#FFC233' : big ? '#fff' : '#ffffffe8' });
      }
      if (v.o2 > 0) Art.text(c, `산소 ${nf(v.o2, 1)} mg`, clamp(xOf('furnace') + 96 * s, 60, W - (big ? 74 : 62)), desk - 222 * s, { size: big ? 16 : 13, w: 700, bg: '#fff', col: PAL.O });
      target = goal && { x: xOf(goal), y: desk - 260 * s, w: 96 * s };
      /* 확대 화면으로 이어지는 빛줄기. 처음에는 시료 비커에서, 그다음에는 여과지에서 나온다 */
      const [lx, ly, lw] = sample > .5 ? [xOf('filter') + 87 * s, desk - 86 * s, 18 * s] : [px, py, 26 * s];
      c.fillStyle = '#ffffff55'; c.beginPath(); c.moveTo(lx - lw, ly); c.lineTo(lx + lw, ly); c.lineTo(clamp(lx + 90, 60, box.x + box.w - 20), box.y + box.h); c.lineTo(clamp(lx - 90, box.x + 20, W - 60), box.y + box.h); c.fill();
      if (held) { drawTweezers(c, px, py, s); drawPaper(c, px, py, s, cake, v.burn); }
      const tags = ORDER.slice(0, asked).map(k => ({ ...NAME[k], side: k === 'TSS', text: asked === 3 ? `${k} ${nf(toConc(NAME[k].hi - NAME[k].lo))} mg/L` : `${k} ${nf(NAME[k].hi - NAME[k].lo)} mg`, bg: k === 'VSS' ? PAL.X : k === 'FSS' ? '#5B767C' : PAL.ink, col: '#fff' }));
      zoom(g, box, { ...v, sample, marks: seen.map(i => ({ name: ['빈 여과지', '105 ℃ 뒤', '550 ℃ 뒤'][i], read: NOTE[i][1], mg: (NOTE[i][1] - EMPTY) * 1000 })), names: step === 3 && !job, tags, focus: focus && { ...NAME[focus], text: `${nf(NAME[focus].hi - NAME[focus].lo)} mg` } }, big);
    }, {
      label: '여과 장치, 건조기, 저울, 전기로가 놓인 실험대와 여과지를 크게 비춘 화면',
      move(x, y) { stage.cv.style.cursor = onTarget(x, y) ? 'pointer' : ''; },
      down(x, y) { from = [x, y]; },
      up(x, y, e) { if (e.type === 'pointerup' && Math.hypot(x - from[0], y - from[1]) < 12 && onTarget(x, y)) next(); },
    });
    reset();
  };

  /* ------------------------------------------------------------
     고형물 이름표 3×3. 칸을 누르면 이름이 채워지고, 다음에는 숫자 퍼즐이 된다
     가로줄과 세로줄 모두 앞의 두 칸을 더하면 셋째 칸이다
     ------------------------------------------------------------ */
  const nameTable = () => {
    const NAMES = ['VSS', 'VDS', 'VS', 'FSS', 'FDS', 'FS', 'TSS', 'TDS', 'TS'], LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8]];
    const KOR = ['휘발성 부유고형물. 걸리고, 타서 사라져요.', '휘발성 용존고형물. 녹아서 지나가고, 말려서 태우면 사라져요.', '휘발성 고형물. TVS라고도 써요.', '잔류성 부유고형물. 걸리고, 재로 남아요.', '잔류성 용존고형물. 녹아서 지나가고, 재로 남아요.', '잔류성 고형물. TFS라고도 써요.', '총 부유고형물. 여과지에 걸린 것 전부예요.', '총 용존고형물. 여과지를 지나간 것 전부예요.', '총 고형물. 거르지 않고 말렸을 때 남는 것 전부예요.'];
    const R = Rng(); let mode = 'name', open = new Set(), val = [], given = [], goal = -1, best = 0, moves = 0;
    /* 알려진 칸들로 i 번째 칸을 구하는 식. 못 구하면 null */
    const solve = (i, known) => { for (const L of LINES) if (L.includes(i)) { const [a, b, s] = L, o = L.filter(x => x !== i); if (o.every(x => known.has(x))) return i === s ? [a, '+', b] : [s, '−', o.find(x => x !== s)]; } return null; };
    const steps = (from, to) => { let F = [from]; for (let n = 1; n < 6; n++) { const N = []; for (const S of F) for (let i = 0; i < 9; i++) if (!S.has(i) && solve(i, S)) { if (i === to) return n; N.push(new Set([...S, i])); } F = N.slice(0, 400); } return 99; };
    const cells = NAMES.map((n, i) => el('button', { type: 'button', class: 'c3-cell' + (i % 3 === 2 || i > 5 ? ' sum' : ''), onclick: () => tap(i) }));
    const msg = el('p', { class: 'c3-msg', 'aria-live': 'polite' }), go = Btn('', () => puzzle(), 'go'), names = Btn('이름표로 돌아가기', () => { mode = 'name'; open = new Set(NAMES.keys()); draw('칸을 누르면 이름의 뜻이 다시 나와요.'); });
    const head = t => { const [a, b] = t.split('|'); return el('div', { class: 'c3-h' }, a, el('b', { text: b })); };
    const root = el('section', { class: 'card c3-names' }, el('div', { class: 'c3-grid', role: 'group', 'aria-label': '고형물 이름표' }, el('div'), head('여과지에 걸림|SS'), head('물에 녹음|DS'), head('합|S'),
      ['태우면 사라짐|V', '재로 남음|F', '합|T'].map((t, r) => [head(t), cells.slice(r * 3, r * 3 + 3)])),
      el('div', { class: 'c3-side' }, el('h3', { text: '아홉 이름은 두 부분으로 만들어져요' }), msg, el('div', { class: 'row' }, go, names)));
    const draw = html => {
      cells.forEach((b, i) => { const on = open.has(i), num = mode === 'num'; b.innerHTML = num ? `<small>${NAMES[i]}</small>${on ? nf(val[i]) : i === goal ? '?' : ''}` : on ? NAMES[i] : ''; b.className = 'c3-cell' + (i % 3 === 2 || i > 5 ? ' sum' : '') + (num && i === goal ? ' goal' : '') + (num && given.includes(i) ? ' given' : '') + (on ? ' on' : ''); b.setAttribute('aria-label', NAMES[i] + (num && on ? ' ' + nf(val[i]) : '')); });
      go.hidden = mode === 'name' && open.size < 9 && !root.dataset.seen; go.innerHTML = mode === 'name' ? '숫자 퍼즐 풀기' : '새 숫자로 다시'; go.className = 'btn' + (mode === 'name' || open.has(goal) ? ' go' : ''); names.hidden = mode === 'name'; msg.innerHTML = wj(html);
    };
    const puzzle = () => {
      root.dataset.seen = 1; mode = 'num'; moves = 0;
      const a = R.num(80, 400, 5), b = R.num(60, 400, 5), c = R.num(20, 150, 5), d = R.num(100, 450, 5); val = [a, b, a + b, c, d, c + d, a + c, b + d, a + b + c + d];
      do { const mix = R.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8]); given = mix.slice(0, 4); goal = R.pick([0, 1, 3, 4]); best = given.includes(goal) ? 0 : steps(new Set(given), goal); } while (best !== 3);
      open = new Set(given); draw(`<b>${NAMES[goal]}</b>는 몇 mg/L일까요? 빈칸을 눌러 하나씩 채워 가세요. 같은 줄에서 두 칸을 알면 나머지 한 칸이 나와요.`);
    };
    const tap = i => {
      if (mode === 'name') { open.add(i); draw(`<b>${NAMES[i]}</b> ${KOR[i]}` + (open.size === 9 ? '<br>이제 숫자를 넣어 볼까요?' : '')); return; }
      if (open.has(i)) return;
      const f = solve(i, open); if (!f) { draw(`${NAMES[i]}는 아직 못 구해요. 같은 줄에서 두 칸을 알아야 해요.`); return; }
      open.add(i); moves++; const [p, op, q] = f, calc = `${NAMES[i]} = ${NAMES[p]} ${op} ${NAMES[q]} = ${nf(val[p])} ${op} ${nf(val[q])} = <b>${nf(val[i])} mg/L</b>`;
      draw(i === goal ? `${calc}<br>${moves <= best ? '가장 짧은 길로 찾았어요.' : `찾았어요. ${best}번 만에 가는 길도 있어요.`}` : calc);
    };
    draw('앞부분은 태웠을 때, 뒷부분은 걸렀을 때 정해져요. 빈칸을 눌러 이름을 채워 보세요.');
    return { root };
  };

  /* ============================================================
     3-2 산소로 태우기
     ============================================================ */
  /* 화학식의 아래첨자 숫자는 글꼴에 없는 것이 있어서 작은 숫자로 바꿔 쓴다 */
  const digits = s => [...s].map(d => '₀₁₂₃₄₅₆₇₈₉'.indexOf(d)).join('');
  const chem = s => s.replace(/[₀-₉]+/g, d => `<sub class="c3-sub">${digits(d)}</sub>`);
  const drawChem = (c, s, x, y, size, bg) => {
    const parts = s.split(/([₀-₉]+)/).filter(Boolean).map(p => (/[₀-₉]/.test(p) ? { t: digits(p), z: size * .72, dy: size * .24 } : { t: p, z: size, dy: 0 }));
    parts.forEach(p => { c.font = `700 ${p.z}px ${FONT}`; p.w = c.measureText(p.t).width; });
    const w = parts.reduce((a, p) => a + p.w, 0); let X = x - w / 2; Props.rect(c, X - size * .8, y - size, w + size * 1.6, size * 2, size, bg, null);
    parts.forEach(p => { Art.text(c, p.t, X, y + p.dy, { size: p.z, w: 700, align: 'left', col: PAL.ink }); X += p.w; });
  };

  /* 분자를 원자와 결합으로 적는다. 탄소 반지름을 17로 본 자, 방향은 도(0 오른쪽, 90 아래) */
  const RAD = { C: 17, O: 16, N: 17, H: 11 };
  const molecule = draw => {
    const atoms = [], bonds = [], rad = d => d * Math.PI / 180;
    const at = (k, x, y) => atoms.push({ k, x, y }) - 1;
    const tie = (i, j, order = 1) => bonds.push([i, j, order]);
    const put = (k, i, deg, len, order) => { const j = at(k, atoms[i].x + Math.cos(rad(deg)) * len, atoms[i].y + Math.sin(rad(deg)) * len); tie(i, j, order); return j; };
    draw({
      at, tie, put,
      oh: (i, deg, turn = 0) => put('H', put('O', i, deg, 46), deg + turn, 31),
      hs: (i, ...degs) => degs.forEach(d => put('H', i, d, 34)),
      ring: (kinds, from, order = () => 1) => { const R = [...kinds].map((k, i) => at(k, Math.cos(rad(from + i * 60)) * 52, Math.sin(rad(from + i * 60)) * 52)); R.forEach((a, i) => tie(a, R[(i + 1) % 6], order(i))); return R; },
    });
    const mid = q => (Math.min(...atoms.map(a => a[q])) + Math.max(...atoms.map(a => a[q]))) / 2, mx = mid('x'), my = mid('y');
    atoms.forEach(a => { a.x -= mx; a.y -= my; });
    const all = { C: 0, H: 0, O: 0, N: 0 }; atoms.forEach(a => all[a.k]++);
    return { atoms, bonds, all, R: Math.max(...atoms.map(a => Math.hypot(a.x, a.y) + RAD[a.k])) };
  };
  /* 태울 물질. 산소를 적게 쓰는 것부터 늘어놓는다. count 는 무대에 올리는 분자 수(없으면 1) */
  const SUBS = [
    { k: 'gly', name: '글리신', fx: 'C₂H₅O₂N', count: 2, say: '글리신은 질소가 수소 3개를 데리고 암모니아로 떠나요. 태울 것이 적어서 1 g당 산소가 가장 적게 들어요.',
      mol: molecule(({ at, put, oh, hs }) => [-1, 1].forEach(s => { const n = at('N', -62, s * 62), a = put('C', n, 0, 52), b = put('C', a, 0, 52); hs(n, 180 - s * 10, s * 100); hs(a, s * 65, s * 115); put('O', b, s * 62, 46, 2); oh(b, -s * 28, s * 30); })) },
    { k: 'glc', name: '포도당', fx: 'C₆H₁₂O₆', say: '포도당은 탄소 1개에 O₂가 꼭 1개씩 들어요.',
      mol: molecule(({ put, oh, hs, ring }) => { const R = ring('CCCCCO', 0); [0, 60, 120, 180].forEach((d, i) => { oh(R[i], d - 24, -34); hs(R[i], d + 38); }); hs(R[4], 205); const c = put('C', R[4], 262, 50); hs(c, 175, 235); oh(c, 312, -30); }) },
    { k: 'ace', name: '아세트산', fx: 'C₂H₄O₂', say: '아세트산 3개를 더하면 포도당과 원자 수가 같아요. 그래서 1 g당 산소도 같아요.',
      mol: molecule(({ at, put, oh, hs }) => { const a = at('C', 0, 0), b = put('C', a, 0, 54); hs(a, 180, 95, 265); put('O', b, 300, 48, 2); oh(b, 55, -40); }) },
    { k: 'cel', name: '세포', fx: 'C₅H₇O₂N', say: '내 몸 1 g을 다 태우려면 산소가 1.42 g 들어요. 포도당보다 산소를 적게 품고 있거든요.',
      mol: molecule(({ put, hs, ring }) => { const R = ring('NCCCCC', -90); hs(R[0], -90); put('O', R[1], -30, 46, 2); put('O', R[5], 210, 46, 2); hs(R[2], 5, 60); hs(R[3], 62, 118); hs(R[4], 120, 175); }) },
    { k: 'eth', name: '에탄올', fx: 'C₂H₆O', say: '에탄올은 수소가 많고 산소가 적어요. 탄소 1개에 O₂가 1.5개씩 들어요.',
      mol: molecule(({ at, put, oh, hs }) => { const a = at('C', 0, 0), b = put('C', a, -24, 54); hs(a, 180, 100, 255); hs(b, 245, 300); oh(b, 28, -45); }) },
    { k: 'phe', name: '페놀', fx: 'C₆H₆O', say: '페놀은 무게의 77%가 탄소예요. 그래서 1 g당 산소가 가장 많이 들어요.',
      mol: molecule(({ oh, hs, ring }) => { const R = ring('CCCCCC', -90, i => (i % 2 ? 1 : 2)); oh(R[0], -90, 55); R.slice(1).forEach((a, i) => hs(a, -30 + i * 60)); }) },
  ];
  /* 필요한 산소는 그린 원자를 세어 thod() 로 구한다. end[0] 암모니아까지, end[1] 질산까지 */
  SUBS.forEach(s => { s.end = [thod(s.mol.all), thod(s.mol.all, true)]; });

  /* 생성물 모양: 원자마다 [x, y, 크기]. 첫째가 가운데 원자 */
  const SHAPE = {
    co2: [[0, 0, 1], [-1.35, 0, .9], [1.35, 0, .9]],
    h2o: [[0, 0, 1], [-.9, .62, .64], [.9, .62, .64]],
    nh3: [[0, 0, 1.05], [-.95, .5, .64], [.95, .5, .64], [0, -1.02, .64]],
    hno3: [[0, 0, 1], [-1.3, .45, .9], [1.3, .45, .9], [0, -1.3, .9], [.75, -1.85, .6]],
    o2: [[-.8, 0, .95], [.8, 0, .95]],
  };
  const JAR = { co2: 0, h2o: 1, nh3: 2, hno3: 2 };

  /* 산소를 하나 넣을 때마다 어느 원자가 어디로 가는지 미리 정한다.
     steps[n] = n번째 O₂를 넣을 때 움직일 것 [{i 원자 번호, to 갈 곳, by 짝을 만나는 곳}]
     분자의 원자 뒤에 O₂의 원자들이 번호를 이어받는다 */
  const makePlan = (S, nit) => {
    const { atoms, bonds, all } = S.mol, M = atoms.length, goal = S.end[0].n, end = S.end[+nit].n, left = new Set(atoms.keys()), made = { co2: 0, h2o: 0, nh3: 0, hno3: 0 }, steps = [[]];
    const tied = (i, j) => bonds.some(([a, b]) => (a === i && b === j) || (a === j && b === i));
    const gap = (i, j) => Math.hypot(atoms[i].x - atoms[j].x, atoms[i].y - atoms[j].y) - (tied(i, j) ? 99 : 0);
    const of = k => [...left].filter(i => atoms[i].k === k), pull = list => { list.forEach(i => left.delete(i)); return list; };
    const near = (k, by, n = 1) => pull(of(k).sort((a, b) => gap(by, a) - gap(by, b)).slice(0, n));
    const handles = o => of('H').filter(h => tied(o, h)).length;
    /* 분자가 가진 산소는 수소가 달린 것부터 물이 된다 */
    const ownO = by => pull(of('O').sort((a, b) => handles(b) - handles(a) || gap(by, a) - gap(by, b)).slice(0, 1))[0];
    const form = (step, shape, parts, by) => { const slot = made[shape]++; parts.forEach((i, p) => step.push({ i, by: typeof by === 'number' ? { i: by, home: 1 } : by, to: { shape, slot, p } })); };
    /* 질소는 수소 셋을 데리고 암모니아가 된다 */
    const ammonia = pull(of('N')).map(i => [i, ...near('H', i, 3)]);
    const carbons = pull(of('C')).sort((a, b) => Math.hypot(atoms[b].x, atoms[b].y) - Math.hypot(atoms[a].x, atoms[a].y));
    let c = 0, w = 0;
    for (let n = 1; n <= end + 2; n++) {
      const step = [], fresh = [M + 2 * n - 2, M + 2 * n - 1];
      if (n <= goal) {
        const O = 2 * n + Math.round(all.O * n / goal), c1 = Math.min(all.C, Math.floor((O - w) / 2)), w1 = O - 2 * c1;   // 이번까지 쓸 산소, CO₂, H₂O
        let by = carbons[Math.min(c, all.C - 1)];
        for (; c < c1; c++) { by = carbons[c]; form(step, 'co2', [by, fresh.shift() ?? near('O', by)[0], fresh.shift() ?? near('O', by)[0]], by); }
        for (; w < w1; w++) { const o = fresh.shift() ?? ownO(by), h = o < M ? near('H', o, 2) : near('H', by); if (h.length < 2) h.push(...near('H', h[0])); form(step, 'h2o', [o, ...h], o < M ? o : h[0]); }
        if (n === goal) ammonia.forEach((g, j) => (nit ? g.forEach((i, p) => step.push({ i, to: { shape: 'nh3', hold: j, p } })) : form(step, 'nh3', g, g[0])));
      } else if (n <= end) {
        const j = (n - goal - 1) >> 1, [N, h1, h2, h3] = ammonia[j];
        if ((n - goal) % 2) fresh.forEach((i, p) => step.push({ i, to: { shape: 'o2', wait: j, p } }));
        else { const by = { i: N, shape: 'nh3', hold: j, p: 0 }; form(step, 'hno3', [N, fresh[0], fresh[1], fresh[0] - 2, h1], by); form(step, 'h2o', [fresh[0] - 1, h2, h3], by); }
      } else fresh.forEach((i, p) => step.push({ i, to: { shape: 'o2', free: n - end - 1, p } }));
      steps.push(step);
    }
    /* 산소를 n개 넣었을 때 모든 원자의 자리. 질산까지 태울 산소도 미리 산소통에 둔다 */
    const at = n => { const to = Array.from({ length: M + 2 * (S.end[all.N ? 1 : 0].n + 2) }, (_, i) => (i < M ? { home: 1 } : { tank: 1 })); for (let s = 1; s <= n; s++) for (const m of steps[s]) to[m.i] = m.to; return to; };
    return { steps, at, end };
  };

  /* 분젠 버너. (x, y)는 바닥 가운데, h 는 키 */
  const drawBurner = (c, x, y, h) => scaled(c, x, y, h / 100, (c, lw) => {
    c.beginPath(); c.moveTo(-8, -24); c.bezierCurveTo(-58, -24, -44, -5, -96, -5); c.strokeStyle = LINE; c.lineWidth = 6 + lw * 1.7; c.stroke(); c.strokeStyle = '#D9896A'; c.lineWidth = 6; c.stroke();
    Props.rect(c, -36, -13, 72, 13, [8, 8, 3, 3], '#5B767C', LINE, lw); Props.rect(c, -8, -90, 16, 78, 2, '#C6D3D4', LINE, lw);
    Props.rect(c, -13, -46, 26, 15, 4, '#8FA5A8', LINE, lw); c.fillStyle = LINE; c.beginPath(); c.arc(0, -38.5, 3.4, 0, TAU); c.fill();
    Props.rect(c, -11, -98, 22, 10, 3, '#8FA5A8', LINE, lw);
  });
  /* 속이 찬 O₂는 이미 쓴 산소(f 1), 테두리만 있는 O₂는 태우면 들 산소(f 0) */
  const drawPair = (c, x, y, r, f, dash) => {
    for (const s of [-.8, .8]) { c.beginPath(); c.arc(x + s * r, y, r, 0, TAU); if (!dash) { c.fillStyle = '#ffffffd0'; c.fill(); } c.strokeStyle = dash ? '#0F6B76' : PAL.O; c.lineWidth = dash ? 1.5 : 2.5; c.setLineDash(dash ? [3, 4] : []); c.stroke(); c.setLineDash([]); }
    if (f > .02) Art.o2(c, x, y, r, 0, f);
  };

  /* 숨 방울 속에 O₂ n개를 몇 줄로 나눠 담는다. at 은 O₂마다의 자리, R 은 방울의 세로 반지름(원자 반지름의 몇 배) */
  const BUBBLE = 1.35;                                      // 방울의 가로 ÷ 세로
  const pack = n => {
    const rows = Math.max(1, Math.round(Math.sqrt(n / 1.15))), size = Array(rows).fill(Math.floor(n / rows)), order = size.map((_, i) => i).sort((a, b) => Math.abs(a - (rows - 1) / 2) - Math.abs(b - (rows - 1) / 2));
    for (let i = 0; i < n % rows; i++) size[order[i]]++;
    const at = size.flatMap((m, i) => Array.from({ length: m }, (_, k) => [(k - (m - 1) / 2) * 4.1, (i - (rows - 1) / 2) * 2.8]));
    return { at, R: .7 + Math.max(...size.map((m, i) => Math.hypot(Math.max(0, m * 2.05 - .2) / BUBBLE, Math.abs(i - (rows - 1) / 2) * 2.8 + 1))) };
  };

  const burn = (root, id) => {
    const sub = k => SUBS.find(s => s.k === k), GLC = sub('glc'), CEL = sub('cel');
    /* 마무리 퍼즐: 포도당 3개를 태울 O₂ 18개 가운데 새 세포 2개의 몫이 10개다 */
    const ALL = 3 * GLC.end[0].n, KEEP = 2 * CEL.end[0].n, USED = ALL - KEEP;
    let S, nit, n, plan, to, cur, mv, sparks, born;       // 물질, 질소까지인지, 넣은 O₂, 원자마다 갈 곳, 지금 자리, 움직임
    let mode = 'burn', cheer = false, breath = ALL, G, hop = 0, turn = 0, spin = 0, heat = 0, tap = null;
    const got = {}, pairs = [];                            // got: 구한 값 {cel: [1.42, 1.98]}, pairs: 퍼즐의 O₂ 18개
    const end = () => S.end[+nit], full = () => n === plan.end, both = () => got.glc && got.cel;
    const todo = () => (Been(id) || both() ? null : got.glc ? CEL : GLC);     // 퍼즐을 열기 전에 태워야 할 물질

    /* ---- 조작부 ---- */
    const title = el('h2'), count = el('output', { class: 'c3-count' }), minus = Btn('빼기', () => setN(n - 1)), plus = Btn('O₂ 넣기', () => setN(n + 1));
    const dyes = el('div', { class: 'c3-dyes', 'aria-hidden': true }, Object.entries({ C: '탄소', H: '수소', O: '산소', N: '질소' }).map(([k, t]) => el('span', {}, el('i', { class: k, text: k }), t)));
    const tip = el('p'), res = Eqn(), toNit = el('button', { type: 'button', class: 'c3-switch', role: 'switch', onclick: () => setNit(!nit) }, el('i'), '질소까지 태우기');
    const bars = SUBS.map(s => { const val = el('b'), lo = el('i'), hi = el('i', { class: 'hi' }); return { s, val, lo, hi, root: el('button', { type: 'button', class: 'c3-bar', onclick: () => { load(s); uncover(sc); } }, val, el('span', { class: 'tr' }, hi, lo), el('span', { text: s.name })) }; });
    const row = el('div', { class: 'c3-bars' }, bars, el('p', { text: '포도당과 세포를 다 태우면 네 물질이 더 열려요.' }));
    const pale = el('p', { text: '연한 부분은 암모니아를 질산까지 태울 때 더 드는 몫이에요.' });
    let ripe = 0;                                          // 새로 나온 단추는 0.7초 뒤부터 받는다
    const next = Btn('', () => { if (performance.now() < ripe) return; const s = todo(); if (s) { load(s); uncover(sc); } else setMode('share'); });
    const steps = el('div', { class: 'c3-step' }, minus, count, plus), burnBox = el('div', { class: 'c3-box' }, steps, dyes, el('div', { class: 'c3-info', role: 'status' }, tip, res), next, toNit,
      el('div', { class: 'c3-chart' }, el('p', { text: '물질 1 g을 다 태우는 산소(g)' }), row, pale));
    const lung = Slider({ label: '모노가 밥을 태우며 쓴 O₂', kind: 'O', unit: '개', min: 0, max: ALL, step: 1, value: ALL, ends: ['0', String(ALL)] }, v => { breath = v; sync(); });
    const tip2 = el('p'), split = Split('', [['O', '밥 태운 산소'], ['X', '새 세포를 태울 산소']]), rx = el('p', { class: 'c3-rx', html: chem(`3C₆H₁₂O₆ + ${USED}O₂ + 2NH₃ → 2C₅H₇O₂N + 8CO₂ + 14H₂O`) });
    const shareBox = el('div', { class: 'c3-box' }, el('p', { class: 'lead', text: `포도당 3개를 다 태우려면 O₂가 ${ALL}개 들어요. 모노는 그 포도당으로 새 세포 2개도 만들었어요. 새 세포를 태울 산소를 빈자리에 채워 보세요.` }),
      el('p', { class: 'c3-hint', text: '그림의 빈자리를 눌러도 채워져요.' }), lung, el('div', { class: 'c3-info', role: 'status' }, tip2), split, rx, Btn('다른 물질 태워 보기', () => setMode('burn')));
    const pr = Predict(id, keep({
      q: '포도당 1 g과 세포 1 g을 각각 끝까지 태워요. 산소가 더 드는 쪽은?',
      opts: [
        { t: '포도당', why: '세포가 1.42 g, 포도당이 1.07 g이에요. 포도당은 이미 산소를 많이 품고 있어요.' },
        { t: '세포', ok: true, why: '세포는 1.42 g, 포도당은 1.07 g이에요.' },
        { t: '둘이 같다', why: '세포가 1.42 g, 포도당이 1.07 g이에요. 품고 있는 산소의 양이 달라요.' },
      ],
    }), [burnBox, shareBox]);
    const say = Say('happy', ''), eq = EqCard('왜 이만큼 들까', ['', '', ''], ' ');
    const sc = Scene(root, {
      h: 388, panel: [title, pr],
      below: [el('div', { class: 'cols' }, el('div', { class: 'stack' }, say, eq,
        More('질소는 어디까지 태울까', '<p>COD 시험은 암모니아를 태우지 않아요. 세포의 1.42도 그 규칙에서 나온 값이에요. 질산까지 태우면 1.98이 돼요.</p><p>문제에서는 마지막 생성물이 NH₃인지 HNO₃인지 먼저 봐요.</p>'),
        More('이 그림이 실제와 다른 점', chem('<p>C₅H₇O₂N은 세포의 평균 조성이에요. 세포 속에 이런 분자가 따로 있는 것은 아니에요.</p><p>산소가 모자랄 때 원자가 여기처럼 차례대로 타지도 않아요. 개수를 세기 쉽게 그렸어요.</p>'))),
        Fix(id, keep({
          say: '세포 1 g을 만드는 데 산소를 1.42 g이나 썼구나.',
          opts: [
            { t: '맞는 말이에요. 세포를 만드는 동안 이미 쓴 산소예요.', why: '이미 쓴 산소는 따로 있어요. 1.42는 다 만들어진 세포를 태울 때 들 산소예요.' },
            { t: '쓴 산소가 아니에요. 그 세포를 다 태운다면 들 산소예요.', ok: true, why: '아직 쓰지 않았으니, COD를 셈할 때는 몸에 남은 몫에 넣어요.' },
            { t: '세포 1 g 속에 산소가 1.42 g 들어 있다는 뜻이에요.', why: '세포 1 g 속의 산소는 0.28 g이에요. 1.42는 밖에서 더 넣어야 할 산소예요.' },
          ],
          key: '세포의 1.42는 이미 쓴 산소가 아니라, 태우면 들 산소예요.',
        }))), Drill('thod', 'cell-cod', 'thod-n', 'cod-toc', 'o2-mol', 'thod-back')],
    });

    /* ---- 진행 ---- */
    const load = s => { S = s; nit = false; n = 0; plan = makePlan(S, nit); to = plan.at(0); cur = []; mv = []; sparks = []; born = Calm() ? 1 : 0; sync(); };
    const setMode = m => { mode = m; pr.root.classList.toggle('c3-puzzle', m === 'share'); if (m === 'share') { cheer = false; breath = ALL; lung.set(ALL, true); pairs.length = 0; sync(); } else load(sub(['eth', 'phe', 'ace', 'gly'].find(k => !got[k]) || S.k)); uncover(sc); };
    /* 원자 i 를 보낸다. by 가 있으면 그곳에서 짝을 만난 뒤에 간다 */
    const launch = (i, dest, by = null, wait = 0) => { to[i] = dest; mv[i] = Calm() ? null : { from: cur[i], by, t: -wait }; };
    const settle = want => want.forEach((dest, i) => { if (JSON.stringify(dest) !== JSON.stringify(to[i])) launch(i, dest); });
    const setN = k => {
      k = clamp(k, 0, plan.end + 2); if (k === n) return;
      if (k > n) {
        let wait = 0, last = null;
        for (const m of plan.steps[k]) { const pack = m.to.slot != null ? m.to.shape + ':' + m.to.slot : null; if (pack && pack !== last) { if (last) wait += .14; if (!Calm()) sparks.push({ by: m.by, t: -wait - .4 }); last = pack; } launch(m.i, m.to, pack && m.by, wait); }
        hop = 1; turn++;
      } else settle(plan.at(k));
      n = k; check();
    };
    const setNit = v => { nit = v; plan = makePlan(S, nit); n = Math.min(n, nit ? n : plan.end); settle(plan.at(n)); check(); if (v) ShowTo(steps, toNit); };
    /* 딱 맞게 태웠으면 값을 적어 둔다. 두 물질을 다 태운 순간 예측의 답이 나온다 */
    const check = () => {
      const before = both(); if (full() && next.hidden) ripe = performance.now() + 700; if (full()) (got[S.k] = got[S.k] || [])[+nit] = end().g;
      const first = both() && !before; if (first) pr.reveal();
      sync(); if (first && pr.pick != null) uncover(sc); else if (full()) ShowTo(steps, next);
    };
    const sync = () => {
      const burning = mode === 'burn'; burnBox.hidden = !burning; shareBox.hidden = burning;
      title.textContent = burning ? '산소를 넣어 다 태워 보세요' : '포도당 세 개는 어디로 갔을까요';
      eq.root.firstChild.textContent = burning ? '왜 이만큼 들까' : '산소로 센 포도당 세 개';
      (burning ? syncBurn : syncShare)();
    };
    /* 태우는 동안 하는 말 */
    const tellBurn = () => {
      if (n > plan.end) return `O₂ ${n - plan.end}개는 짝이 없어요. 넘친 만큼 빼 보세요.`;
      if (full()) return nit ? `질산까지 태우면 O₂ ${n}개예요. COD 시험은 암모니아를 태우지 않아서 ${nf(S.end[0].g, 2)}를 써요.` : `O₂ ${n}개에 딱 맞았어요.` + (S.mol.all.N ? ' 질소는 암모니아로 남았어요.' : '');
      if (n === 0) return S === GLC ? 'O₂를 하나씩 넣어 보세요. 탄소와 수소가 산소를 만나 떠나요.' : S.count ? '글리신은 두 분자로 시작해요. O₂ 몇 개면 다 탈까요?' : `${S.name}${S === CEL ? '는' : '은'} O₂ 몇 개면 다 탈까요?`;
      const rest = k => to.filter((d, i) => d.home && S.mol.atoms[i].k === k).length, wait = [['탄소', rest('C')], ['수소', rest('H')]].filter(q => q[1]).map(q => `${q[0]} ${q[1]}개`).join(', ');
      if (wait) return `${wait}가 아직 짝을 기다려요.`;
      return to.some(d => d.wait != null) ? 'O₂가 1개 더 있으면 암모니아가 질산이 돼요.' : '암모니아 1개가 질산이 되려면 O₂가 2개 들어요.';
    };
    const syncBurn = () => {
      const E = end(), done = full(), left = todo(), { C, H, O, N } = S.mol.all;
      count.innerHTML = `O₂ <b>${n}</b>개`; minus.disabled = n === 0; plus.disabled = n >= plan.end + 2;
      plus.className = 'btn' + (n < plan.end ? ' go' : ''); minus.className = 'btn' + (n > plan.end ? ' go' : '');
      tip.textContent = tellBurn();
      res.root.hidden = !done; res.set(done ? `ThOD = {[O:${n}] × 32 | ${S.count ? S.count + ' × ' : ''}[N:${E.M / (S.count || 1)}]} = [R:${nf(E.g, 2)} g O₂/g]` : '');
      toNit.hidden = !N || !(got[S.k] || nit); toNit.setAttribute('aria-checked', nit);
      /* 막대: 암모니아까지는 진하게, 질산까지 더 드는 몫은 연하게 */
      row.classList.toggle('two', !!left);
      bars.forEach(b => {
        const [nh3, hno3] = got[b.s.k] || [], on = b.s === S, top = hno3 != null && (nh3 == null || (on && nit)) ? hno3 : nh3;
        b.root.hidden = !!left && b.s !== GLC && b.s !== CEL; b.root.setAttribute('aria-pressed', on); b.val.textContent = top == null ? '?' : nf(top, 2);
        b.lo.style.height = 100 * (nh3 || 0) / 2.5 + '%'; b.hi.style.height = 100 * (hno3 ? hno3 - (nh3 || 0) : 0) / 2.5 + '%';
      });
      pale.hidden = !Object.values(got).some(q => q[1] != null);
      next.hidden = !!left && !got[S.k]; next.textContent = left ? `${left.name}도 태워 보기` : '마무리 퍼즐: 포도당 세 개'; next.className = 'btn' + (done ? ' go' : '');

      say.set(S === CEL && done ? 'wow' : 'happy', !done ? '이렇게 다 태울 때 드는 산소가 그 물질의 COD예요. 원자마다 짝을 세면 외우지 않아도 돼요.' : nit ? `질산까지 태우면 1 g에 산소가 ${nf(E.g, 2)} g 들어요. 암모니아에서 멈추면 ${nf(S.end[0].g, 2)} g이에요.` : keep(S.say));
      const [sign, k] = nit ? ['+', 5] : ['−', 3];
      eq.set(`[O:O₂ 개수] = 탄소 + {수소 | 4} − {산소 | 2}${N ? ` ${sign} {${k} × 질소 | 4}` : ''}`,
        done ? `[N:${C}] + {[N:${H}] | 4} − {[N:${O}] | 2}${N ? ` ${sign} {${k} × [N:${N}] | 4}` : ''} = [O:${n}]` : '',
        done && !nit ? `COD/TOC = {[O:${n}] × 32 | [N:${C}] × 12} = [R:${nf(n * 32 / C / 12, 2)}]` : '');
      eq.note(done && nit ? `O₂ ${n}개 가운데 ${2 * N}개는 암모니아를 질산으로 바꾸는 데 들었어요.` : done ? `탄소 1개에 O₂가 ${nf(n / C, n / C * 10 % 1 ? 2 : 1)}개씩 들었어요. 같은 탄소라도 수소가 많고 산소가 적으면 더 들어요.` : '물질이 이미 품고 있던 산소는 빼요.');
    };
    const syncShare = () => {
      const win = breath === USED, short = breath - USED, body = nf(100 * KEEP / ALL) + '%';
      tip2.textContent = win ? `모노가 밥을 태우며 쓴 산소는 ${USED}개예요. 새 세포 2개를 태우려면 ${KEEP}개가 더 들어요.` : breath === ALL ? '슬라이더를 왼쪽으로 옮기면 산소가 새 세포로 가요.' : short > 0 ? `새 세포를 태울 산소가 ${short}개 모자라요.` : `자리가 없는 산소가 ${-short}개예요. 새 세포를 태우는 데는 ${KEEP}개면 돼요. 남는 것은 밥 태운 산소로 돌려주세요.`;
      if (win && !cheer) { cheer = true; after(600, () => (mode === 'share' && breath === USED ? ShowTo(lung, rx) : cheer = false)); }
      split.root.hidden = rx.hidden = !win; split.set([USED, KEEP], [nf(100 * USED / ALL) + '%', body]);

      say.set('happy', win ? '먹은 것의 절반 넘게 내 몸이 됐어요.' : '먹은 포도당이 전부 타지는 않았어요. 일부는 새 세포가 됐어요.');
      eq.set('포도당을 다 태울 산소 = 밥 태운 산소 + 새 세포를 태울 산소', short < 0 ? '' : `[O:${ALL}] = [O:${breath}] + [X:${ALL - breath}]`, win ? `몸의 몫 = {[X:${KEEP}] | [O:${ALL}]} = [R:${body}]` : '');
      eq.note(win ? `이 반응식에서는 ${body}가 몸이 돼요. 다음 장면의 모노는 57%예요.` : '산소의 수로 세면 먹은 것이 어디로 갔는지 보여요.');
    };

    /* ---- 무대: 태우기 ---- */
    const place = (i, d) => {
      if (d.home) { const a = S.mol.atoms[i]; return [G.x + a.x * G.k * born, G.y + a.y * G.k * born, RAD[a.k] * G.k * born]; }
      if (d.tank) return [...G.nozzle, G.r * .5];
      const [dx, dy, s] = SHAPE[d.shape][d.p]; let r = G.r, x = G.x, y = G.y;
      if (d.slot != null) { const J = G.jars[JAR[d.shape]]; r = G.rj; x = J.x + J.w * (d.slot % G.cols + .5) / G.cols; y = J.y + G.lid + (J.h - G.lid) * (Math.floor(d.slot / G.cols) + .5) / G.rows + (d.shape === 'hno3' ? r * .5 : 0); }
      else if (d.free != null) x += (d.free ? 1 : -1) * G.R * .4 * (n - plan.end > 1 ? 1 : 0), y += Math.sin(G.t * 2 + d.free * 2) * 5;
      else { x += ((d.hold ?? d.wait) - (S.mol.all.N - 1) / 2) * G.R * .95; y += d.wait != null ? r * 2.4 : -r * .8; }
      return [x + dx * r, y + dy * r, s * r];
    };
    const IN = .4, STAY = .14, OUT = .5;                   // 짝을 만나러 가는 시간, 머무는 시간, 칸으로 가는 시간
    const drawBurn = (g, W, desk, big) => {
      const { c, dt } = g, t = g.calm ? 0 : g.t, nar = W < 600, jarN = S.mol.all.N ? 3 : 2, ord = 'HOCN';
      /* 자리 */
      const jw = big ? 214 : nar ? 96 : 150, jx = W - jw - (big ? 22 : 9), jg = big ? 24 : 12, jh = Math.min(big ? 172 : 104, (desk - (big ? 40 : 18) - jg * (jarN - 1)) / jarN), jy = (desk - jh * jarN - jg * (jarN - 1)) / 2;
      const tw = big ? 88 : nar ? 36 : 54, tx = big ? 96 : nar ? 28 : 52, th = big ? 264 : nar ? 148 : 176, neck = desk - th - tw * .1;
      const x0 = tx + tw / 2 + (big ? 36 : 14), x1 = jx - (big ? 28 : 8), top = big ? 22 : 8, R = Math.min((x1 - x0) / 2, (desk - top - (big ? 150 : 96)) / 2), k = Math.min(big ? 1.6 : 1.1, (R - 10) / S.mol.R);
      G = { x: (x0 + x1) / 2, y: top + R, R, k, r: RAD.C * Math.min(k, big ? 1.35 : .85), t, cols: nar ? 2 : 3, rows: nar ? 3 : 2, lid: big ? 36 : 24, jars: Array.from({ length: 3 }, (_, i) => ({ x: jx, y: jy + i * (jh + jg), w: jw, h: jh })) };
      G.nozzle = [G.x - R + 6, G.y]; G.rj = Math.min(jw / G.cols / 5.6, (jh - G.lid) / G.rows / 3); tap = { x: tx, w: tw * .9, y: desk - th - tw };
      const { x, y } = G, bottom = y + R;
      born = Math.min(1, born + dt * 3.2); hop = Math.max(0, hop - dt * 2.4); spin += (turn - spin) * (g.calm ? 1 : Math.min(1, dt * 8));

      /* 산소통과 관, 밸브를 돌리는 모노 */
      Props.pipe(c, [[tx, neck], [x0 - (big ? 16 : 6), neck], [x0 - (big ? 16 : 6), y], [x - R + 2, y]], big ? 13 : 8, '#8EC1FF');
      drawTank(c, tx, desk - 1, tw, th, 2.5); Art.text(c, 'O₂', tx + tw * .06, desk - th * .42, { size: big ? 30 : 17, w: 700 });
      Props.valve(c, tx, neck, big ? 14 : 8, spin);
      Art.mono(c, tx + (big ? 4 : 2), neck - (big ? 44 : 24) - Math.abs(Math.sin(hop * Math.PI)) * (big ? 14 : 8), big ? 92 : nar ? 46 : 58, { mood: n > plan.end ? 'wow' : full() ? 'full' : hop > .1 ? 'work' : 'happy', hat: true, t, look: [.7, -.1] });

      /* 삼발이, 버너, 불꽃 */
      c.strokeStyle = LINE; c.lineWidth = big ? 7 : 5; c.lineCap = 'round'; c.beginPath(); for (const s of [-1, 1]) { c.moveTo(x + s * R * .46, y + R * .9); c.lineTo(x + s * R * .62, desk - 2); } c.stroke();
      const room = desk - bottom, bh = room * .56, fh = room * .42; drawBurner(c, x, desk, bh);
      heat = sparks.some(s => s.t > 0) ? 1 : Math.max(0, heat - dt * 1.6);
      c.save(); c.translate(x, desk - bh - fh * .22); flame(c, fh * (full() ? .5 : .85 + heat * .5), t + 1); c.restore();

      /* 유리 연소실 */
      const glass = c.createRadialGradient(x - R * .3, y - R * .4, R * .1, x, y, R); glass.addColorStop(0, '#ECFBF8'); glass.addColorStop(1, '#9FD8D4');
      c.beginPath(); c.arc(x, y, R, 0, TAU); c.fillStyle = glass; c.fill(); c.save(); c.clip();
      const alive = to.filter(d => d.home).length / S.mol.atoms.length;
      if (S === CEL) Art.mono(c, x + R * .08, y, R * 1.5, { mood: 'sleep', fat: 1.5, alpha: .3 * alive * born, t });
      if (S === GLC) Art.food(c, x, y, R * .84, 0, .28 * alive * born);
      const warm = c.createRadialGradient(x, bottom, 0, x, bottom, R * 1.1); warm.addColorStop(0, `rgba(255,154,46,${.35 + heat * .35})`); warm.addColorStop(1, 'rgba(255,154,46,0)'); c.fillStyle = warm; c.fillRect(x - R, y - R, R * 2, R * 2); c.restore();
      Props.rect(c, x - R * .52, y + R * .87, R * 1.04, big ? 10 : 7, 4, '#8FA5A8');
      c.beginPath(); c.arc(x, y, R, 0, TAU); c.strokeStyle = LINE; c.lineWidth = 3; c.stroke();
      c.strokeStyle = '#ffffffd0'; c.lineWidth = R * .045; c.beginPath(); c.arc(x, y, R * .9, 3.6, 4.15); c.stroke(); c.beginPath(); c.arc(x, y, R * .9, 4.3, 4.38); c.stroke();

      /* 생성물 칸 */
      const names = [['CO₂', '이산화탄소'], ['H₂O', '물'], nit ? ['HNO₃', '질산'] : ['NH₃', '암모니아']];
      G.jars.slice(0, jarN).forEach((J, i) => {
        Props.rect(c, J.x - (big ? 12 : 5), J.y + J.h, J.w + (big ? 24 : 10), big ? 11 : 6, 3, '#F7FCFB', LINE, 2);
        Props.rect(c, J.x, J.y, J.w, J.h, [8, 8, 14, 14], '#ffffffa6', LINE, 2.5);
        const got = to.filter((d, a) => d.slot != null && JAR[d.shape] === i && d.p === 0 && !mv[a]).length, m = Art.text(c, names[i][0], J.x + (big ? 14 : 8), J.y + G.lid / 2 + 1, { size: big ? 19 : 14, w: 700, col: PAL.ink, align: 'left' });
        if (big) Art.text(c, names[i][1], J.x + 22 + m, J.y + G.lid / 2 + 2, { size: 14, col: PAL.N, align: 'left', w: 500 });
        Art.text(c, `${got}`, J.x + J.w - (big ? 14 : 9), J.y + G.lid / 2 + 1, { size: big ? 24 : 16, w: 700, col: got ? PAL.ink : '#8FA5A8', align: 'right' });
      });

      /* 원자: 남아 있는 결합, 멈춘 원자, 움직이는 원자 순서로 그린다 */
      const home = i => to[i].home && !mv[i];
      to.forEach((d, i) => {
        const goal = place(i, d), m = mv[i]; cur[i] = goal; if (!m) return; m.t += dt;
        if (m.by == null) { const a = ease(m.t / .55); cur[i] = m.from.map((q, j) => lerp(q, goal[j], a)); if (a >= 1) mv[i] = null; return; }
        const [bx, by] = place(m.by.i, m.by), [dx, dy, s] = SHAPE[d.shape][d.p], meet = [bx + dx * G.r, by + dy * G.r, s * G.r], a = ease(m.t / IN), b = ease((m.t - IN - STAY) / OUT);
        cur[i] = m.from.map((q, j) => lerp(lerp(q, meet[j], a), goal[j], b)); cur[i][1] -= Math.sin(b * Math.PI) * R * .12; if (b >= 1) mv[i] = null;
      });
      c.lineCap = 'butt';
      for (const [i, j, order] of S.mol.bonds) if (home(i) && home(j)) {
        const [ax, ay] = cur[i], [bx, by] = cur[j], L = Math.hypot(bx - ax, by - ay) || 1, ox = -(by - ay) / L * 6.5 * k, oy = (bx - ax) / L * 6.5 * k;
        for (const q of order > 1 ? [-1, 1] : [0]) for (const [col, w] of [['#26434A', (order > 1 ? 7 : 9) * k + 1.5], ['#B9CACB', (order > 1 ? 7 : 9) * k - 2.5]]) { c.strokeStyle = col; c.lineWidth = Math.max(1, w); c.beginPath(); c.moveTo(ax + ox * q, ay + oy * q); c.lineTo(bx + ox * q, by + oy * q); c.stroke(); }
      }
      sparks = sparks.filter(s => (s.t += dt) < .34);
      for (const s of sparks) if (s.t > 0) { const [sx, sy] = place(s.by.i, s.by); c.save(); c.translate(sx, sy + G.r * .3); flame(c, G.r * 5 * Math.sin(s.t / .34 * Math.PI), t); c.restore(); }
      const kind = i => (i < S.mol.atoms.length ? S.mol.atoms[i].k : 'O'), list = to.map((d, i) => i).filter(i => !(to[i].tank && !mv[i])).sort((a, b) => !!mv[a] - !!mv[b] || ord.indexOf(kind(a)) - ord.indexOf(kind(b)));
      for (const i of list) { const [ax, ay, r] = cur[i], d = to[i]; if (r > 1) Art.atom(c, ax, ay, r, kind(i), r >= 12 && (!d.shape || d.p === 0 || d.shape === 'o2')); }

      /* 결과와 이름표 */
      const still = !mv.some(Boolean);
      if (full() && still) { Art.text(c, '다 탔어요', x, y - (big ? Math.max(R * .1, 19) : 17), { size: big ? 42 : 24, disp: true, col: PAL.ink, w: 400 }); Art.text(c, `O₂ ${n}개`, x, y + (big ? Math.max(R * .16, 27) : 14), { size: big ? 24 : 16, w: 700, bg: '#fff', col: PAL.O }); }
      if (n > plan.end && still) Art.text(c, '짝이 없는 산소', x, y - G.r * 2.6, { size: big ? 17 : 13, bg: '#fff' });
      if (nit && still) for (let i = 0; i < S.mol.all.N; i++) if (to.some(d => d.hold === i)) Art.text(c, 'NH₃', x + (i - (S.mol.all.N - 1) / 2) * R * .95, y - G.r * 3.6, { size: big ? 16 : 13, w: 700, bg: '#fff' });
      const ly = desk + (big ? 32 : 14), z = big ? 15 : 13, bg = big ? '#fff' : '#ffffffe8';
      if (big) Art.text(c, '산소통', tx, ly, { size: z, w: 700, bg });
      drawChem(c, `${S.name} ${S.fx}${S.count ? ' × ' + S.count : ''}`, x, ly, big ? 17 : 13, bg);
      if (big) Art.text(c, '타고 나온 것', jx + jw / 2, ly, { size: z, w: 700, bg });
    };

    /* ---- 무대: 포도당 세 개 ---- */
    let air = pack(ALL).R;                                 // 숨 방울의 크기
    const drawShare = (g, W, desk, big) => {
      const { c, dt } = g, t = g.calm ? 0 : g.t, x = big ? 24 : 8, y = big ? 26 : 8, w = W - x * 2, h = desk - y, wide = W >= 600, win = breath === USED, mid = x + w * .48;
      /* 물이 든 수조 */
      const q = c.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, '#CDEFEB'); q.addColorStop(1, '#5DBBBB'); Props.rect(c, x, y, w, h, [8, 8, 0, 0], q, LINE, 3);
      c.save(); c.beginPath(); c.rect(x + 2, y + 2, w - 4, h - 3); c.clip(); c.fillStyle = '#ffffff90'; c.fillRect(x, y + (big ? 14 : 7), w, 3);
      for (let i = 0; i < 9; i++) { const k = (t * .05 * (1 + i % 3) + i * .37) % 1; Art.bubble(c, x + w * ((i * .291) % 1), y + h * (1 - k), (big ? 7 : 4) * (.6 + i % 3 * .3), .8); }

      /* 왼쪽: 포도당 3개를 먹은 모노와 숨 방울. 방울 크기는 숨으로 쓴 산소의 수를 따른다 */
      const L = big ? 150 : wide ? 84 : 66, mx = x + L * 1.02, my = y + h - L * (big ? .48 : .5), r = Math.min(big ? 16.5 : wide ? 10 : 8.2, ((mid - x) / 2 - 6) / BUBBLE / pack(ALL).R), bx = (x + mid) / 2 + (big ? 6 : 2), by = y + (my - L * .4 - y) / 2 + (big ? 14 : 8);
      const bag = pack(breath); air += (bag.R - air) * (g.calm || !dt ? 1 : Math.min(1, dt * 6));
      const Ry = r * air, Rx = Ry * BUBBLE, mouth = [mx + L * .3, my - L * .3];
      for (const [k, z] of [[.3, .5], [.62, .85], [.98, 1.3]]) Art.bubble(c, lerp(mouth[0], bx, k * .5), lerp(mouth[1], by + Ry, k), r * z, 1);
      c.beginPath(); c.ellipse(bx, by, Rx, Ry, 0, 0, TAU); c.fillStyle = '#ffffff8c'; c.fill(); c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.stroke(); c.beginPath(); c.ellipse(bx, by, Rx * .9, Ry * .88, 0, 3.7, 4.3); c.lineCap = 'round'; c.lineWidth = r * .3; c.stroke();
      Art.mono(c, mx, my, L, { mood: win ? 'full' : 'chew', t, tail: true });
      for (let i = 0; i < 3; i++) Art.food(c, mx + L * .72 + i * (big ? 42 : 19), my + L * .06 + Math.sin(t * 2 + i) * 3, big ? 18 : 8.5, i * .4);

      /* 오른쪽: 새 세포 둘. 몸 둘레의 빈자리가 그 세포를 태울 산소의 자리다 */
      const X = (mid + x + w) / 2 + (big ? 4 : 2), cellH = (h - (big ? 60 : 34)) / 2, baby = big ? 138 : wide ? 76 : 56, rx = big ? 142 : wide ? 112 : 68, ry = big ? 98 : wide ? 52 : 50;
      const yOf = b => y + (big ? 26 : 12) + cellH * (b + .5) + ry * .42, socket = j => { const a = lerp(-3.02, -.12, j % 5 / 4); return [X + Math.cos(a) * rx, yOf(Math.floor(j / 5)) + Math.sin(a) * ry]; };
      for (let b = 0; b < 2; b++) {
        const have = clamp(ALL - breath - b * 5, 0, 5), Y = yOf(b);
        if (have === 5) { const z = c.createRadialGradient(0, 0, 4, 0, 0, rx * 1.25); z.addColorStop(0, '#FF8DA3AA'); z.addColorStop(1, '#FF8DA300'); c.save(); c.translate(X, Y - ry * .35); c.scale(1, ry / rx * 1.15); c.fillStyle = z; c.fillRect(-rx * 1.3, -rx * 1.3, rx * 2.6, rx * 2.6); c.restore(); }
        Art.mono(c, X, Y, baby, { mood: have === 5 ? 'full' : 'happy', t: t + b * 2, look: [.2, -.5] });
        for (let i = 0; i < 5; i++) drawPair(c, ...socket(b * 5 + i), r * .95, 0, true);
      }
      c.restore();

      /* O₂ 18개: 바깥쪽부터 새 세포로 간다. 자리가 다 차면 바닥에 남는다 */
      for (let i = 0; i < ALL; i++) {
        const j = ALL - 1 - i, own = i < breath, [px, py] = own ? [bx + bag.at[i][0] * r, by + bag.at[i][1] * r] : j < KEEP ? socket(j) : [mid + (x + w - mid) * (j - KEEP + .5) / USED, y + h - r * 1.3], p = pairs[i] || (pairs[i] = { x: px, y: py, f: 1, r }), z = own ? r : j < KEEP ? r * .95 : r * .72, s = g.calm || !dt ? 1 : 1 - Math.exp(-dt * 7);
        p.x += (px - p.x) * s; p.y += (py - p.y) * s; p.f += (+own - p.f) * s; p.r += (z - p.r) * s; if (held?.i === i) { p.x = held.x; p.y = held.y; } else drawPair(c, p.x, p.y, p.r, p.f);
      }
      if (held) { const p = pairs[held.i]; drawPair(c, p.x, p.y, p.r * 1.25, p.f); }
      Art.text(c, win ? `밥 태운 산소 ${nf(100 * breath / ALL)}%` : `밥 태운 산소 ${breath}개`, bx, y + (big ? 34 : 19), { size: big ? 18 : 13, w: 700, bg: win ? PAL.O : '#fff', col: win ? '#fff' : PAL.O });
      Art.text(c, win ? `몸 ${KEEP}개, ${nf(100 * KEEP / ALL)}%` : `새 세포를 태울 산소 ${Math.min(KEEP, ALL - breath)}개`, X, y + (big ? 34 : 19), { size: big ? 18 : 13, w: 700, bg: win ? PAL.X : '#fff', col: win ? '#fff' : PAL.X });
      const ly = desk + (big ? 32 : 14), o = { size: big ? 15 : 13, w: 700, bg: big ? '#fff' : '#ffffffe8' }; Art.text(c, '포도당 3개를 먹은 모노', bx, ly, o); Art.text(c, '모노가 만든 새 세포', X, ly, o);
      G = { mid, seats: Array.from({ length: KEEP }, (_, j) => socket(j)), r }; tap = null;
    };

    /* 끌고 있는 O₂. 방울에서 집으면 다음에 나갈 O₂와 자리를 바꿔서, 잡은 것이 그대로 새 세포로 간다 */
    let held = null;
    const near = (x, y, list, far) => list.reduce((b, [a, d], i) => { const q = Math.hypot(a - x, d - y); return q < b[1] ? [i, q] : b; }, [-1, far])[0];
    const grabPair = (x, y) => {
      const i = near(x, y, pairs.map(p => [p.x, p.y]), G.r * 2.6 + 8); if (i < 0) return null;
      const own = i < breath, k = own ? breath - 1 : breath; if (i !== k) [pairs[i], pairs[k]] = [pairs[k], pairs[i]];
      return { i: k, own, x: pairs[k].x, y: pairs[k].y };
    };
    const seat = (x, y) => { const j = near(x, y, G.seats, G.r * 3 + 8), filled = ALL - breath; if (x < G.mid) return -1; if (j >= 0) return j < filled ? 1 : -1; return filled < KEEP ? -1 : 1; };
    let from = null; const onTank = (x, y) => tap && Math.abs(x - tap.x) < tap.w && y > tap.y;
    const stage = Stage(sc.stagebox, g => {
      if (g.h < 130) return;
      const W = sc.free(g), big = W >= 600 && g.h > 480, desk = g.h - (big ? 96 : 27);
      drawRoom(g, desk); (mode === 'burn' ? drawBurn : drawShare)(g, W, desk, big);
    }, {
      label: '산소통, 유리 연소실 속의 분자, 타고 나온 물질을 모으는 칸이 있는 실험대',
      move(x, y) { if (held) { held.x = x; held.y = y; } stage.cv.style.cursor = held ? 'grabbing' : pr.open && (mode === 'share' || onTank(x, y)) ? 'pointer' : ''; },
      grab: 'x',
      down(x, y) { from = [x, y]; held = mode === 'share' && pr.open ? grabPair(x, y) : null; },
      up(x, y, e) {
        const h = held, moved = Math.hypot(x - from[0], y - from[1]) > 12; held = null;
        if (!pr.open || e.type !== 'pointerup') return;
        if (mode === 'share') { if (!moved) lung.set(breath + seat(x, y)); else if (h && h.own === (x > G.mid)) lung.set(breath + (h.own ? -1 : 1)); }
        else if (!moved && onTank(x, y)) setN(n + 1);
      },
    });
    load(GLC);
  };

  Course.add({
    id: 'cod', nav: 'COD 수지', title: '먹은 COD의 행방', topic: '양론과 산소 요구량', q: '100을 먹으면 몸이 되는 것은 얼마, 태우는 것은 얼마일까요?', lec: '강의 2강, 5강',
    scenes: [
      { t: '105 ℃와 550 ℃', d: 'TSS, VSS, FSS', mount: solids },
      { t: '산소로 태우기', d: '이론적 산소요구량', mount: burn },
    ],
  });
}
