/* ============================================================
   core.js  공통 도구: DOM, 숫자, 난수, 저장, 무대(캔버스),
            살아있는 식, 슬라이더, 말풍선, 판정, 별, 화면 이동
   ============================================================ */

/* ---------- DOM ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
/* el('div', {class:'card', onclick:fn, html:'...', style:{'--c':'red'}}, 자식, 자식...) */
const el = (tag, at, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(at || {})) {
    if (v == null || v === false) continue;
    if (k === 'html') n.innerHTML = v;
    else if (k === 'text') n.textContent = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') for (const [a, b] of Object.entries(v)) a.startsWith('--') ? n.style.setProperty(a, b) : (n.style[a] = b);
    else n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...kids.flat(9).filter(x => x != null && x !== false).map(x => x.root || x));
  return n;
};
/* add(부모, 자식...) : el 이 만든 노드와 {root} 부품을 함께 넣는다 */
const add = (p, ...kids) => { (p.root || p).append(...kids.flat(9).filter(x => x != null && x !== false).map(x => x.root || x)); return p; };
/* 기호 뒤의 조사와 숫자 뒤의 단위가 다음 줄로 떨어지지 않게 붙인다(태그 안은 건드리지 않는다) */
const wj = s => String(s).split(/(<[^>]*>)/).map((t, i) => (i % 2 ? t : t.replace(/([%℃°)\]])(?=[가-힣])/g, '$1\u2060').replace(/(\d) (?=(?:mg|kg|g|mL|L|m³|m|h|d|min|mol|℃)(?![A-Za-z]))/g, '$1\u00A0').replace(/μ − b/g, 'μ\u00A0−\u00A0b').replace(/\bln X/g, 'ln\u00A0X').replace(/\br_(su|[a-zA-Z])\b/g, '<i>r</i><sub>$1</sub>'))).join('');
const esc = s => String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

/* 2022년 이전 브라우저(사파리 15.3 이하 등)에는 at 과 roundRect 가 없다 */
for (const T of [Array, String]) if (!T.prototype.at) Object.defineProperty(T.prototype, 'at', { writable: true, configurable: true, value(i) { i = Math.trunc(i) || 0; return this[i < 0 ? i + this.length : i]; } });
if (typeof CanvasRenderingContext2D === 'function' && !CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r = 0) {
  const [a, b = a, c = a, d = b] = Array.isArray(r) ? r : [r], m = Math.min(Math.abs(w), Math.abs(h)) / 2, k = v => Math.min(v, m);
  this.moveTo(x + k(a), y); this.arcTo(x + w, y, x + w, y + h, k(b)); this.arcTo(x + w, y + h, x, y + h, k(c)); this.arcTo(x, y + h, x, y, k(d)); this.arcTo(x, y, x + w, y, k(a)); this.closePath();
};

/* ---------- 숫자 ---------- */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = k => (k = clamp(k, 0, 1), k * k * (3 - 2 * k));
const TAU = Math.PI * 2;
/* nf(1234.5, 1) = "1,234.5" */
const nf = (v, d = 0) => {
  if (!isFinite(v)) return '-';
  const p = 10 ** d, r = Math.round((Math.abs(v) + 1e-9) * p) / p * (v < 0 ? -1 : 1);
  return (r === 0 ? 0 : r).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }).replace('-', '−');
};
/* 크기에 맞춰 자릿수를 고른다 */
const af = v => { const a = Math.abs(v); return nf(v, a >= 100 || a === 0 ? 0 : a >= 10 ? 1 : a >= 0.1 ? 2 : 3); };

/* ---------- 난수(씨앗 고정 가능) ---------- */
const Rng = (seed = (Math.random() * 2 ** 32) >>> 0) => {
  let s = seed >>> 0;
  const f = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.seed = seed;
  f.pick = a => a[Math.floor(f() * a.length)];
  f.num = (a, b, step = 1) => { const n = Math.round((b - a) / step), v = a + Math.floor(f() * (n + 1)) * step; return +v.toFixed(6); };
  f.shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  f.range = (a, b) => a + (b - a) * f();
  return f;
};

/* ---------- 저장(브라우저에만, 실패해도 동작) ---------- */
const Store = (() => {
  const K = 'mono-plant', mem = {};
  const load = s => { if (s == null) return; const now = JSON.parse(s); for (const k of Object.keys(mem)) if (!(k in now)) delete mem[k]; Object.assign(mem, now); };
  const sync = () => { try { load(localStorage.getItem(K)); } catch (e) { /* 저장소를 못 쓰면 기억하지 않는다 */ } };
  const save = () => { try { localStorage.setItem(K, JSON.stringify(mem)); } catch (e) { /* 무시 */ } };
  /* 탭을 두 개 열어 두면 나중에 적는 쪽이 다른 탭의 별을 지운다. 다른 탭이 적을 때와 적기 직전에 다시 읽는다 */
  addEventListener('storage', e => { if (e.key === K) try { load(e.newValue); } catch (x) { /* 무시 */ } });
  sync();
  return {
    sync,
    get: (k, d) => (k in mem ? mem[k] : d),
    set: (k, v) => { sync(); mem[k] = v; save(); },
    clear: () => { for (const k of Object.keys(mem)) delete mem[k]; save(); },
  };
})();

/* ---------- 화면을 떠날 때 정리할 일 ---------- */
const Bin = { list: [], add(f) { this.list.push(f); return f; }, empty() { const l = this.list; this.list = []; for (const f of l) try { f(); } catch (e) { console.error(e); } } };
const calmQ = matchMedia('(prefers-reduced-motion: reduce)');
/* 조작부를 무대 오른쪽에 띄우는 넓은 화면인가. style.css 의 기준과 같다 */
const wideQ = matchMedia('(min-width:900px) and (min-height:520px)');
const Wide = () => wideQ.matches;
const Calm = () => calmQ.matches;
/* 마우스로 그래프를 끌 때 바깥 글자가 선택되지 않게 한다. 사파리에서는 선택을 따라 화면까지 굴러간다 */
document.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.target.closest?.('.chart,.p4b-map')) e.preventDefault(); });
/* 화면을 떠나면 자동으로 멈추는 타이머 */
const after = (ms, f) => { const i = setTimeout(f, ms); Bin.add(() => clearTimeout(i)); return i; };

/* ============================================================
   무대: 캔버스 한 장
   const st = Stage(sc.stagebox, g => {...}, {label:'설명', down(x,y){}, move(x,y,눌림){}, up(x,y){}, grab:true})
   grab:'x' 는 좌우로만 끄는 무대. 손가락이 옆으로 6px 움직이거나 톡 누를 때 비로소 down 을 부른다(세로로 밀면 화면이 넘어간다)
   g = {c: 2D 컨텍스트, w, h, t: 흐른 시간(s), dt, calm: 움직임 줄이기}
   ============================================================ */
function Stage(box, draw, o = {}) {
  const cv = el('canvas', { class: 'stage' + (o.grab ? ' grab' : ''), role: 'img', 'aria-label': o.label || '애니메이션 무대' });
  box.prepend(cv);
  const c = cv.getContext('2d');
  const g = { c, w: 0, h: 0, t: 0, dt: 0, calm: Calm(), cv };
  let raf = 0, last = 0, vis = true, dead = false, ratio = 0;
  const paint = dt => {
    if (g.w < 40 || g.h < 40) return;                           // 크기가 아직 잡히지 않았을 때
    g.dt = dt; g.t += dt; g.calm = Calm();
    c.setTransform(g.dpr, 0, 0, g.dpr, 0, 0);
    c.globalAlpha = 1;
    draw(g);
  };
  const tick = now => {
    raf = 0;
    if (dead || !vis || document.hidden) { last = 0; return; }
    if ((window.devicePixelRatio || 1) !== ratio) return size();       // 화면 배율이 다른 모니터로 창을 옮겼을 때
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
    last = now;
    for (let i = 0; i < (window.__speed || 1); i++) paint(dt); // __speed: 자동 검사에서 시간을 빨리 돌릴 때만 쓴다
    raf = requestAnimationFrame(tick);
  };
  const wake = () => { if (!raf && !dead) { last = 0; raf = requestAnimationFrame(tick); } };
  const size = () => {
    const r = cv.getBoundingClientRect(); ratio = window.devicePixelRatio || 1;
    if (!r.width || !r.height) return wake();
    g.dpr = Math.min(2, ratio);
    g.w = r.width; g.h = r.height;
    cv.width = Math.round(g.w * g.dpr); cv.height = Math.round(g.h * g.dpr);
    o.size?.(g);
    paint(0); wake();
  };
  const ro = new ResizeObserver(size); ro.observe(cv);
  const io = new IntersectionObserver(es => { vis = es[es.length - 1].isIntersecting; if (vis) wake(); }); io.observe(cv);
  document.addEventListener('visibilitychange', wake);
  /* 글꼴이 늦게 오면 미리 그려 둔 그림 속 글자도 새 글꼴로 다시 그린다. 저장해 둔 그림은 dpr 이 달라지면 새로 만든다 */
  const fresh = () => { g.dpr += 1e-4; };
  document.fonts?.addEventListener?.('loadingdone', fresh);
  const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * g.w / r.width, (e.clientY - r.top) * g.h / r.height]; };
  if (o.grab === 'x') cv.style.touchAction = 'pan-y';
  let held = false, wait = null;                                // wait: 아직 옆으로 끄는지 모르는 손가락이 처음 닿은 자리
  const start = e => { wait = null; held = true; o.down(...pos(e), e); };
  if (o.down) cv.addEventListener('pointerdown', e => { try { if (o.grab) cv.setPointerCapture(e.pointerId); } catch (x) { /* 무시 */ } if (o.grab === 'x' && e.pointerType === 'touch') wait = e; else start(e); });
  const up = e => { if (wait && e.type === 'pointerup') start(wait); wait = null; if (held) { held = false; o.up?.(...pos(e), e); } };
  if (o.move) cv.addEventListener('pointermove', e => { if (wait) { if (Math.abs(e.clientX - wait.clientX) < 6) return; start(wait); } if (held && !e.buttons) up(e); o.move(...pos(e), held, e); });   // 무대 밖에서 손을 뗐을 때
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  const st = { cv, g, redraw: () => paint(0), destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', wake); document.fonts?.removeEventListener?.('loadingdone', fresh); cv.width = cv.height = 0; } };   // 폭을 0으로 만들어야 아이폰이 캔버스 메모리를 바로 돌려받는다
  Bin.add(st.destroy);
  return st;
}

/* ============================================================
   살아있는 식
   Eqn('μ = μ_{max} × {S | K_s + S} = [N:5.0] × {[S:20] | [N:20] + [S:20]} = [R:2.50 d⁻¹]')
   {분자 | 분모}, _{아래첨자}, ^{위첨자}, [색:숫자]  색 = S X O N R(결과)
   글자 하나는 기울임, 두 글자 이상(HRT, SVI, ln)은 바로 세움. 한글은 본문 글꼴.
   ============================================================ */
/* 숫자 바로 뒤에 오는 단위(mg/L, g VSS/m³·d, h⁻¹ ...) */
const UNIT_RE = /^(?:(?:mg|kg|mL|m³|cm³|g|L|d|h|min|mol|m)(?: (?:VSS|COD|BOD|SS|MLSS|MLVSS|O₂|NH₃|N|P))?(?:⁻¹)?(?:[/·](?:mg|kg|mL|m³|g|L|d|h|mol)(?: (?:VSS|COD|BOD|SS|MLSS|MLVSS))?)*)(?![A-Za-z_^\u0370-\u03FF])/;
/* 화학식(C_6H_{12}O_6, CO_2, O_2, C_aH_bO_c)은 변수가 아니라서 기울이지 않는다 */
const CHEM_RE = /^(?:\d+(?:\.\d+)?)?(?:(?:[CHONP](?:_(?:\d|\{\d+\}|[a-c]))?){2,}|O_2)(?![A-Za-z0-9])/;
const eqHTML = (src, all = src) => {
  const kor = /[가-힣]/.test(all) && !/[{\[_^]/.test(all);       // 말로 된 식
  let i = 0;
  const grp = () => { // _ 나 ^ 다음의 한 글자 또는 {...}
    if (src[i] === '{') { const j = src.indexOf('}', i), s = src.slice(i + 1, j); i = j + 1; return s; }
    return src[i++];
  };
  const run = stop => {
    let out = '';
    while (i < src.length) {
      const ch = src[i];
      if (stop.includes(ch)) break;
      if (ch === '{') {
        i++; const a = run('|'); i++; const b = run('}'); i++;
        out += `<span class="fr"><span>${a.trim()}</span><span>${b.trim()}</span></span>`;
      } else if (ch === '[') {
        const j = src.indexOf(']', i), [, k, v] = /^([A-Z]):(.*)$/s.exec(src.slice(i + 1, j)) || [0, 'N', src.slice(i + 1, j)];
        i = j + 1; out += `<span class="n ${k}">${esc(v)}</span>`;
      } else if (kor && /^(?:[0-9A-Za-z]|\([가-힣])/.test(src.slice(i))) {
        let w = ''; while (i < src.length && (/[가-힣0-9A-Za-z³⁻¹₀-₉·/(), ]/.test(src[i]) || /^\.\d/.test(src.slice(i)))) w += src[i++];
        out += `<span class="ko">${esc(w.trim())}</span>${/ $/.test(w) ? ' ' : ''}`;
      } else if (/[a-zA-Z]/.test(ch) && /[\]0-9}]\s?$/.test(src.slice(0, i)) && UNIT_RE.test(src.slice(i))) {
        const u = UNIT_RE.exec(src.slice(i))[0]; i += u.length; out += `<span class="ko">${esc(u)}</span>`;
      } else if (CHEM_RE.test(src.slice(i))) {
        const u = CHEM_RE.exec(src.slice(i))[0]; i += u.length; out += `<span class="ch">${u.replace(/_(?:\{(\d+)\}|(.))/g, (_, a, b) => (/[a-c]/.test(b || '') ? `<sub><i>${b}</i></sub>` : `<sub>${a || b}</sub>`))}</span>`;
      } else if (/^\d[\d,.]*\^/.test(src.slice(i))) {               // 10^{6} 처럼 지수가 붙은 숫자
        let w = ''; while (src[i] !== '^') w += src[i++]; i++; out += `<span class="ch">${w}<sup>${esc(grp())}</sup></span>`;
      } else if (/[A-Za-z\u0370-\u03FF]/.test(ch)) {
        let w = ''; while (i < src.length && /[A-Za-z\u0370-\u03FF]/.test(src[i]) && !(w === 'μ' && src[i] === 'X')) w += src[i++];
        if (/^[abc]$/.test(w) && /C_aH_b/.test(all)) { out += `<i>${w}</i>`; continue; }          // 원자 수
        let sub = '', sup = '';
        while (src[i] === '_' || src[i] === '^') { const k = src[i++], v = grp(); if (k === '_') sub += v; else sup += v; }
        const it = w.length === 1 || /^[Δμθα][A-Za-z]?$/.test(w);
        const key = w + (sub ? '_' + sub : '');
        const ks = /[가-힣]/.test(sub);
        out += `<span class="sym" data-s="${esc(key)}">${it ? `<i>${w}</i>` : `<span class="up">${w}</span>`}${sub ? `<sub${ks ? ' class="ko"' : ''}>${esc(sub)}</sub>` : ''}${sup ? `<sup>${esc(sup)}</sup>` : ''}</span>`;
      } else if (/[가-힣]/.test(ch)) {
        const more = kor ? /[가-힣0-9A-Za-z³⁻¹₀-₉·/(), ]/ : /[가-힣0-9·, ]/; let w = ''; while (i < src.length && (more.test(src[i]) || (kor && /^\.\d/.test(src.slice(i))))) w += src[i++];
        out += `<span class="ko">${esc(w.trim())}</span>${/ $/.test(w) ? ' ' : ''}`;
      } else if (ch === '^' || ch === '_') { i++; const v = grp(); out += ch === '^' ? `<sup>${esc(v)}</sup>` : `<sub>${esc(v)}</sub>`; }
      else if (ch === '*') { out += '×'; i++; }
      else { out += esc(ch); i++; }
    }
    return out;
  };
  return run('').replace(/ {2,}/g, ' ');
};
function Eqn(src = '', o = {}) {
  const root = el('div', { class: 'eqn' + (o.class ? ' ' + o.class : '') });
  let cur = null;
  const set = s => { if (s !== cur) { cur = s; root.innerHTML = s.replace(/ (?=[=→≈])/g, ' \n').split('\n').map(x => `<span class="grp">${eqCut(x).map(q => `<span class="un">${eqHTML(q, x)}</span>`).join('')}</span>`).join(''); } };
  set(src);
  return { root, set };
}
/* 괄호와 분수 밖에 있는 연산 기호 앞에서 나눈다. 식이 칸보다 넓을 때 여기서 줄이 바뀐다 */
const eqCut = x => { const out = ['']; let deep = 0; for (let i = 0; i < x.length; i++) { const ch = x[i]; if ('([{'.includes(ch)) deep++; else if (')]}'.includes(ch)) deep--; if (!deep && '×÷+−'.includes(ch) && x[i - 1] === ' ' && x[i + 1] === ' ' && out[out.length - 1].replace(/[=→≈\s]/g, '')) out.push(''); out[out.length - 1] += ch; } return out; };
/* 제목 붙은 식 카드: EqCard('지금 이 순간의 식', ['식1', '식2']) */
function EqCard(title, lines = [], note) {
  const eqs = lines.map(l => Eqn(l));
  const nt = el('p', { class: 'note', html: wj(note || '') }); nt.hidden = !note;
  const root = el('div', { class: 'eqcard' }, title && el('h3', { text: title }), eqs, nt);
  return { root, set: (...ls) => ls.forEach((l, i) => l != null && eqs[i]?.set(l)), note: s => { s = wj(s || ''); if (s !== nt.src) nt.innerHTML = nt.src = s; nt.hidden = !s; } };
}

/* ============================================================
   조작부
   ============================================================ */
/* Slider({label:'기질 농도', sym:'S', kind:'S', unit:'mg/L', min:0, max:200, step:1, value:20, d:0, ends:['굶음','배부름'], scale:'log'}, v => {}) */
let slN = 0;
function Slider(o, on) {
  const id = o.id || 'sl' + ++slN, log = o.scale === 'log';
  const N = 400, toPos = v => (log ? Math.round(N * Math.log(v / o.min) / Math.log(o.max / o.min)) : v);
  const snap = v => +(Math.round(v / o.step) * o.step).toFixed(6);
  const toVal = p => (log ? clamp(snap(o.min * (o.max / o.min) ** (p / N)), o.min, o.max) : +p);
  const fmt = o.fmt || (v => nf(v, o.d ?? (o.step < 0.1 ? 2 : o.step < 1 ? 1 : 0)));
  const input = el('input', { type: 'range', id, tabindex: 0, min: log ? 0 : o.min, max: log ? N : o.max, step: log ? 1 : o.step });
  const out = el('output', { for: id });
  const root = el('div', { class: 'sl ' + (o.kind || '') },
    el('div', { class: 'sl-t' }, el('label', { for: id, html: esc(o.label) + (o.sym ? ' ' + eqHTML(o.sym) : '') }), out),
    input, o.ends && el('div', { class: 'ends' }, el('span', { text: o.ends[0] }), el('span', { text: o.ends[1] })));
  const api = {
    root, input, value: o.value,
    show() {
      const p = toPos(api.value); input.value = p;
      input.style.setProperty('--p', 100 * (p - input.min) / (input.max - input.min) + '%');
      out.innerHTML = esc(fmt(api.value)) + (o.unit ? `<small>${esc(o.unit)}</small>` : '');
      input.setAttribute('aria-valuetext', fmt(api.value) + ' ' + (o.unit || ''));
    },
    set(v, quiet) { api.value = clamp(v, o.min, o.max); api.show(); if (!quiet) on?.(api.value); },
    lock(b) { input.disabled = !!b; },
  };
  input.addEventListener('input', () => { api.value = toVal(input.value); api.show(); on?.(api.value); });
  /* 휴대폰: 화면을 넘기려고 슬라이더 위를 세로로 쓸면 손이 닿는 순간 값이 바뀐다. 화면이 넘어가기 시작하면(pointercancel) 되돌린다 */
  let was = null;
  input.addEventListener('pointerdown', e => { was = e.pointerType === 'mouse' ? null : api.value; });
  input.addEventListener('pointerup', () => { was = null; });
  input.addEventListener('pointercancel', () => { if (was != null && was !== api.value) api.set(was); was = null; });
  /* 로그 눈금에서는 한 칸이 step 보다 작으면 값이 제자리로 되돌아온다. 그때는 step 만큼 옮긴다 */
  if (log) input.addEventListener('keydown', e => {
    const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 20, PageDown: -20 }[e.key]; if (!d) return;
    e.preventDefault();
    const v = toVal(clamp(+input.value + d, 0, N)); api.set((v - api.value) * d > 0 ? v : api.value + Math.sign(d) * o.step);
  });
  api.show();
  return api;
}
/* Btn('이름', fn, 'go' | 'dark' | '') */
const Btn = (t, fn, kind = '') => el('button', { type: 'button', class: ('btn ' + kind).trim(), onclick: fn, html: t });
/* Twice('이름', 지우기, 지울 것이 있나) 지우는 버튼. 지울 것이 있으면 한 번 더 눌러야 하고, 손이 떨려 두 번 눌린 것은 받지 않는다 */
const Twice = (text, go, must = () => true) => {
  let at = 0, id = 0; const b = Btn(text, () => { const now = performance.now(); if (must() && !at) { at = now; b.textContent = '지울까요?'; b.classList.add('sure'); id = after(4000, b.calm); } else if (!at || now - at > 500) { b.calm(); go(); } });
  b.calm = () => { clearTimeout(id); at = 0; b.textContent = text; b.classList.remove('sure'); }; return b;
};
/* Seg([['a','글'],['b','글']], 'a', v => {}, '묶음 설명') */
function Seg(items, val, on, label) {
  const bs = items.map(([v, t]) => el('button', { type: 'button', 'aria-pressed': String(v === val), html: t, onclick: () => { api.set(v); on?.(v); } }));
  const api = { root: el('div', { class: 'seg', role: 'group', 'aria-label': label }, bs), value: val, set(v) { api.value = v; items.forEach(([k], i) => bs[i].setAttribute('aria-pressed', String(k === v))); } };
  return api;
}
/* Meter({label, unit, min, max, lo, hi, d, low:'낮을 때 문구', high:'높을 때 문구', good:'적정'}).set(v) */
function Meter(o) {
  const pct = v => 100 * clamp((v - o.min) / (o.max - o.min), 0, 1);
  const val = el('b'), pin = el('div', { class: 'pin' }), st = el('div', { class: 'st' });
  const root = el('div', { class: 'meter' }, el('div', { class: 'mt' }, el('span', { html: o.label }), val),
    el('div', { class: 'bar' }, el('div', { class: 'good', style: { left: pct(o.lo) + '%', width: pct(o.hi) - pct(o.lo) + '%' } }), pin), st);
  return {
    root, set(v) {
      const s = v < o.lo ? -1 : v > o.hi ? 1 : 0;
      val.innerHTML = nf(v, o.d ?? 2) + (o.unit ? ` <small>${esc(o.unit)}</small>` : '');
      pin.style.left = pct(v) + '%';
      root.classList.toggle('in', !s); root.classList.toggle('out', !!s);
      st.textContent = s < 0 ? (o.low || '낮아요') : s > 0 ? (o.high || '높아요') : (o.good || '적정 범위') + ` (${o.lo}~${o.hi})`;
      return s;
    },
  };
}
/* 말풍선: const s = Say('happy', '글'); s.set('hungry', '글') */
function Say(mood = 'happy', text = '') {
  const cv = el('canvas', { width: 156, height: 116, 'aria-hidden': 'true' }), p = el('p', { 'aria-live': 'polite' });
  const api = {
    root: el('div', { class: 'say' }, cv, p),
    set(m, t) {
      if (t != null) { t = wj(t); if (t !== api.txt) { api.txt = t; p.innerHTML = t; } }
      if (m && m !== api.mood) { api.mood = m; const c = cv.getContext('2d'); c.setTransform(2, 0, 0, 2, 0, 0); c.clearRect(0, 0, 78, 58); Art.mono(c, 42, 32, 60, { mood: m, t: 0.4, a: -0.06 }); }
    },
  };
  api.set(mood, text);
  return api;
}
const Key = (t, sub) => el('div', { class: 'key' }, el('span', { html: wj(t) }), sub && el('small', { html: wj(sub) }));
/* 판정 상자: const f = Fb(); f.ok('맞아요'); f.no('다시'); f.tip('힌트'); f.off() */
function Fb() {
  const root = el('div', { class: 'fb', role: 'status' }); root.hidden = true;
  const s = k => t => { root.className = 'fb ' + k; root.innerHTML = wj(t); root.hidden = false; };
  return { root, ok: s('ok'), no: s('no'), tip: s('tip'), off() { root.hidden = true; } };
}
/* 숫자 칩(무대 위): Chip('S', 'S', 'mg/L').set('20') */
function Chip(kind, name, unit = '') {
  const b = el('b');
  const root = el('div', { class: 'chip ' + kind }, el('span', { html: eqHTML(name) }), b, unit && el('small', { text: unit }));
  return { root, set(v) { if (b.textContent !== String(v)) b.textContent = v; } };
}
/* 예측 질문: Ask({q, opts:[{t, ok, why}], done(맞음, 번호)}) 고르면 바로 이유를 보여 준다 */
function Ask(o) {
  const fb = Fb(); let n = 0;
  const bs = o.opts.map((x, i) => el('button', { type: 'button', class: 'opt', onclick() {
    n++; bs.forEach((b, j) => { if (x.ok || o.once) { b.disabled = true; if (o.opts[j].ok) b.classList.add('ok'); } });
    if (!x.ok) bs[i].classList.add('no'), bs[i].disabled = true;
    fb[x.ok ? 'ok' : 'no'](x.why || (x.ok ? '맞아요.' : '다시 생각해 볼까요?')); Show(fb);
    if (x.ok || o.once) o.done?.(!!x.ok && n === 1, i);
  } }, el('i', { text: i + 1 }), el('span', { html: wj(x.t) })));
  const root = el('div', { class: 'prob' }, el('p', { class: 'stem', html: wj(o.q) }), el('div', { class: 'opts' }, bs), fb);
  return { root };
}

/* ---------- 장면 뼈대 ----------
   const sc = Scene(root, {side:true, h:320, hd:560, panel:[...], below:[...], chips:[...]})
   side:true  넓은 화면에서 조작부가 무대 오른쪽 위에 뜬다
   side:false 조작부가 무대 아래에 놓인다                              */
function Scene(root, o = {}) {
  const chips = el('div', { class: 'chips' }, o.chips || []);
  const hud = el('div', { class: 'hud' }, chips);
  const stagebox = el('div', { class: 'stagebox', style: { '--hm': o.h ? o.h + 'px' : null, '--hd': o.hd ? (typeof o.hd === 'number' ? o.hd + 'px' : o.hd) : null } }, hud);
  const panel = el('div', { class: 'panel' }, o.panel || []);
  const below = el('div', { class: 'below' }, o.below || []);
  const wrap = el('section', { class: 'scene ' + (o.side === false ? 'wide' : 'side'), style: o.hd ? { '--hd': typeof o.hd === 'number' ? o.hd + 'px' : o.hd } : null }, stagebox, panel);
  root.append(wrap, below);
  /* 눕힌 휴대폰에서는 머리 부분이 화면의 3분의 1이고, 낮은 노트북 창에서는 무대의 아래쪽이 창 밖에 있다. 처음 만지면 그림이 다 보이게 한 번만 올린다 */
  const rise = () => { if (!Wide() && getComputedStyle(wrap).display !== 'grid') return; wrap.removeEventListener('click', rise); after(420, () => { const b = wrap.getBoundingClientRect(), y = !Wide() ? b.top : b.height <= innerHeight ? b.bottom - innerHeight : 0; if (y > 6) scrollBy({ top: y, behavior: Calm() ? 'instant' : 'smooth' }); }); };
  wrap.addEventListener('click', rise);
  /* 넓은 화면의 조작부는 안에서 따로 굴러간다. 손으로 만지는 기기에는 굴림 막대가 보이지 않아서, 아래에 더 있으면 화살표로 알린다 */
  if (o.side !== false && window.ResizeObserver) {
    const lower = el('button', { type: 'button', class: 'lower', hidden: true, tabindex: '-1', 'aria-label': '조작부 아래쪽 보기', onclick: () => panel.scrollBy({ top: panel.clientHeight * .7, behavior: Calm() ? 'auto' : 'smooth' }) });
    const look = () => { lower.hidden = !Wide() || panel.scrollHeight - panel.scrollTop - panel.clientHeight < 28; if (!lower.hidden) { lower.style.top = panel.offsetTop + panel.offsetHeight + 'px'; lower.style.left = panel.offsetLeft + panel.offsetWidth / 2 + 'px'; } };
    wrap.append(lower); panel.addEventListener('scroll', look, { passive: true });
    const ro = new ResizeObserver(look); for (const n of [panel, ...panel.children]) ro.observe(n); Bin.add(() => ro.disconnect());
  }
  /* 무대에서 조작부에 가리지 않는 폭 */
  const free = g => (o.side !== false && Wide() ? Math.max(320, g.w - panel.offsetWidth - Math.max(20, innerWidth * 0.02) - 8) : g.w);
  return { wrap, stagebox, hud, chips, panel, below, free };
}

/* 세로로 든 휴대폰에서는 무대가 화면 위에 붙어 있다. 조작부 안의 n 이 그 뒤에 숨을 수 있는 높이. 무대가 옆에 있으면 0 */
const Cover = n => { n = n.root || n; const s = !Wide() && n.closest('.panel')?.parentNode.querySelector('.stagebox'); if (!s || getComputedStyle(s).position !== 'sticky') return 0; const r = s.getBoundingClientRect(); return n.getBoundingClientRect().left < r.right - 4 ? r.height : 0; };
/* 새로 나온 것이 화면 밖이거나 붙은 무대 뒤에 있으면 보일 만큼만 굴린다. 넓은 화면의 낮은 창에서는 조작부의 아래쪽이 창 밖에 있어서 조작부와 창을 함께 굴려야 한다 */
const Show = (n, block = 'nearest') => {
  if (Opening) return; n = n.root || n; if (Wide()) return n.scrollIntoView({ block, behavior: Calm() ? 'auto' : 'smooth' });
  const r = n.getBoundingClientRect(), top = Cover(n) + 10, low = innerHeight - 14; if (!r.height) return;
  const by = block === 'start' || r.top < top || r.height > low - top ? r.top - top : block === 'center' ? (r.top + r.bottom - top - low) / 2 : Math.max(0, r.bottom - low);
  if (Math.abs(by) > 1) scrollBy({ top: by, behavior: Calm() ? 'instant' : 'smooth' });
};

/* 받침에 맞춰 '이에요'와 '예요'를 붙인다 */
const isIt = s => s + ((s.charCodeAt(s.length - 1) - 0xAC00) % 28 ? '이에요' : '예요');

/* 내용이 새것으로 바뀌었을 때 첫 줄이 화면 위로 잘려 있으면 첫 줄부터 보인다 */
const FromTop = n => { n = n.root || n; if (n.getBoundingClientRect().top < (Wide() ? 60 : Cover(n) + 8)) Show(n, 'start'); };

/* 글 a 와 그다음에 만질 b 를 함께 보인다. 둘이 다 들어가지 않으면 a 의 첫 줄이 먼저다 */
const ShowTo = (a, b) => {
  if (Opening) return; a = a.root || a; b = b.root || b; const r = a.getBoundingClientRect(), q = b.getBoundingClientRect(); if (!r.height || !q.height) return Show(r.height ? a : b);
  const end = Math.max(r.bottom, q.bottom), p = Wide() && a.closest('.scene.side .panel')?.getBoundingClientRect();
  if (Wide()) { const top = Math.max(60, p ? p.top : 0); return Show(r.top < top || end - r.top > Math.min(innerHeight, p ? p.bottom : innerHeight) - top - 20 ? a : b); }
  const top = Cover(a) + 10, by = r.top < top ? r.top - top : clamp(end + 14 - innerHeight, 0, r.top - top);
  if (Math.abs(by) > 1) scrollBy({ top: by, behavior: Calm() ? 'instant' : 'smooth' });
};
/* 조작부에서 지금 누르거나 움직일 것. 색이 든 큰 단추(go)가 있으면 그것이 먼저다 */
const Hand = box => { const on = $$('button, input', box).filter(n => n.offsetParent && !n.disabled && !n.closest('.eqn, .skip')), n = on.find(n => n.matches('.go')) || on[0]; return n && (n.closest('.sl') || n); };

/* ---------- 별(장면 완료 표시) ---------- */
const Stars = {
  has: id => !!Store.get('stars', {})[id],
  count: mod => Object.keys(Store.get('stars', {})).filter(k => !mod || k.startsWith(mod + '-')).length,
  give(id) {
    Store.sync(); if (this.has(id)) return;
    Store.set('stars', { ...Store.get('stars', {}), [id]: 1 });
    const a = $(`.tabs a[href="#${id}"]`);
    if (a && !$('.star', a)) { a.append(starEl()); centerNow(); }
    Toast('이 장면을 통과했어요. 별을 하나 받았어요.');
  },
};
/* 이미 해 본 장면인가. '예측 질문부터 다시 하기'를 누르면 별은 두고 처음 온 것처럼 시작한다 */
const Been = id => Stars.has(id) && Predict.again !== id;
const starEl = () => el('span', { class: 'star', role: 'img', 'aria-label': '통과', html: '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M10 1.2l2.7 5.6 6.1.8-4.5 4.2 1.2 6.1L10 14.9 4.5 17.900l1.200-6.100L1.200 7.600l6.100-.8z"/></svg>' });
let toastT = 0;
function Toast(t) {
  let n = $('.toast'); if (!n) { n = el('div', { class: 'toast', role: 'status' }); document.body.append(n); }
  n.textContent = t; n.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => n.classList.remove('on'), 2600);
}

/* ============================================================
   단원과 화면 이동
   Course.add({id:'monod', title, q, lec, scenes:[{t:'탭 이름', d:'한 줄 설명', mount(root, id){}}]})
   주소는 #monod-1 처럼 영문과 숫자만 쓴다.
   ============================================================ */
const Course = {
  /* 같은 id 로 다시 부르면 장면이 뒤에 이어진다(한 단원을 여러 파일로 나눌 때) */
  mods: [], add(m) { const o = this.mods.find(x => x.id === m.id); if (o) o.scenes.push(...m.scenes); else this.mods.push(m); },
  at(hash) {
    const [a, b] = hash.replace(/^#/, '').split('-');
    const m = this.mods.find(x => x.id === a); if (!m) return null;
    const i = clamp((parseInt(b, 10) || 1) - 1, 0, m.scenes.length - 1);
    return { m, i, id: `${m.id}-${i + 1}` };
  },
  flat() { return this.mods.flatMap(m => m.scenes.map((s, i) => ({ m, s, i, id: `${m.id}-${i + 1}` }))); },
};
let Cur = null, Opening = false;
/* 좁은 화면에서 지금 보는 메뉴를 가운데로. 글꼴이 늦게 오면 폭이 달라지므로 올 때마다 다시 맞춘다. 손으로 민 줄은 그대로 둔다 */
const center = a => { const p = a.parentNode, x = a.getBoundingClientRect(), y = p.getBoundingClientRect(); p.scrollLeft += x.left + x.width / 2 - y.left - y.width / 2; };
let led = []; document.addEventListener('pointerdown', e => { const n = e.target.closest?.('.tabs, .top nav'); if (n) led.push(n); }, true);
const centerNow = () => $$('.top nav a[aria-current], .tabs a[aria-current]').forEach(a => led.includes(a.parentNode) || center(a));
document.fonts?.ready.then(centerNow); document.fonts?.addEventListener?.('loadingdone', centerNow);
const setHead = h => document.documentElement.style.setProperty('--head', Math.round(h.offsetTop + h.offsetHeight) + 'px');
const headSize = window.ResizeObserver && new ResizeObserver(([e]) => setHead(e.target));
function route() {
  headSize?.disconnect(); Bin.empty(); closeSym(); Dict.close();
  const main = $('#main'), at = Course.at(location.hash);
  main.replaceChildren(); Cur = at;
  $$('.top nav a').forEach(a => { const on = at && a.getAttribute('href') === '#' + at.m.id; on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  scrollTo({ top: 0, behavior: 'instant' });
  if (!at) { document.title = '모노의 하수처리장'; Home(main); return; }
  const { m, i, id } = at, s = m.scenes[i];
  document.title = `${s.t} - 모노의 하수처리장`; Store.set('last', id); if (Predict.again !== id) Predict.again = null;
  const tabs = el('nav', { class: 'tabs scroll', 'aria-label': m.title + ' 장면' }, m.scenes.map((x, j) => {
    const k = `${m.id}-${j + 1}`;
    return el('a', { href: '#' + k, 'aria-current': j === i ? 'page' : null }, x.t, Stars.has(k) && starEl());
  }));
  const head = el('header', { class: 'mhead' }, el('h1', { text: m.title }), el('p', { class: 'q', text: m.q }), tabs); main.append(head); setHead(head); headSize?.observe(head);
  const root = el('div', { class: 'sroot', id: 'scene' }); main.append(root);
  led = []; centerNow();
  Opening = true; try { s.mount(root, id); } catch (e) { console.error(e); root.append(el('p', { class: 'panel', text: '이 장면을 여는 중에 문제가 생겼어요. 새로고침해 주세요.' })); } Opening = false;
  const all = Course.flat(), at0 = all.findIndex(x => x.id === id), pv = all[at0 - 1], nx = all[at0 + 1];
  /* 첫 화면의 여섯 장면 길을 걷는 학생에게는 길의 다음 장면도 알려 준다. 바로 다음 장면과 같으면 적지 않는다 */
  const way = typeof CORE === 'undefined' ? -1 : CORE.indexOf(id), on = way >= 0 && CORE[way + 1] && CORE[way + 1] !== nx?.id && Course.at(CORE[way + 1]);
  main.append(el('footer', { class: 'foot' },
    pv ? el('a', { class: 'btn', href: '#' + pv.id, text: '이전: ' + pv.s.t }) : el('a', { class: 'btn', href: '#', text: '처리장 지도' }),
    on && el('a', { class: 'btn', href: '#' + on.id, text: `여섯 장면 가운데 다음: ${on.m.scenes[on.i].t}` }),
    nx ? el('a', { class: 'btn go', href: '#' + nx.id, text: '다음: ' + nx.s.t }) : el('a', { class: 'btn go', href: '#', text: '처리장 지도로' })));
}

/* ---------- 식의 기호를 누르면 뜻이 뜬다 ---------- */
let symBox = null;
function closeSym() { symBox?.remove(); symBox = null; }
document.addEventListener('click', e => {
  let s = e.target.closest?.('.sym'); if (s?.closest('button, a, summary')) s = null; closeSym();
  if (!s) return;
  e.preventDefault();                                                           // 슬라이더 이름 속의 기호이면 label 이 click 을 한 번 더 만들어 풀이가 바로 닫힌다
  const d = Dict.find(s.dataset.s); if (!d) return;
  symBox = el('div', { class: 'sympop', role: 'status' }, el('b', { html: eqHTML(d.s) + ' ' + esc(d.n) }), el('span', { class: 'u', text: d.u }), el('p', { html: wj(d.m) }), d.x && el('p', { class: 'note', text: '기사에서는 ' + d.x }));
  document.body.append(symBox);
  const r = s.getBoundingClientRect(), w = symBox.offsetWidth, h = symBox.offsetHeight;
  symBox.style.left = clamp(r.left + r.width / 2 - w / 2, 10, innerWidth - w - 10) + 'px';
  if (r.bottom + h + 16 < innerHeight || r.top - h - 8 > 6) return symBox.style.top = (r.bottom + h + 16 < innerHeight ? r.bottom + 8 : r.top - h - 8) + 'px';
  symBox.style.left = (r.right + w + 20 < innerWidth ? r.right + 12 : Math.max(8, r.left - w - 12)) + 'px'; symBox.style.top = clamp((r.top + r.bottom - h) / 2, 8, Math.max(8, innerHeight - h - 8)) + 'px';
});
addEventListener('scroll', closeSym, { passive: true });
/* 아이폰 사파리는 누를 수 없는 곳을 건드리면 click 을 보내지 않는다. 뜻 상자는 손이 닿는 순간 닫는다 */
document.addEventListener('pointerdown', e => { if (symBox && !e.target.closest?.('.sym')) closeSym(); });

/* ============================================================
   장면 진행: 예측 → 관찰 → 고치기
   ============================================================ */
/* 예측. 답을 고르기 전에는 조작부(body)를 가려 둔다. 별을 받은 장면이거나 '건너뛰기'를 누르면 바로 열린다.
   const pr = Predict(id, {q:'질문', opts:[{t, ok, why}], start(번호){}}, [조작부 부품들]);
   pr.reveal()  관찰 조건이 채워졌을 때 부르면 예측이 맞았는지 이유와 함께 알려 준다(한 번만) */
function Predict(id, o, body) {
  const ask = el('div', { class: 'pred' }), rest = el('div', { class: 'rest' }, body); let pick = null, done = false;
  const open = i => {
    pick = i; rest.hidden = false; ask.className = 'pred mine';
    if (i == null) ask.hidden = true; else ask.replaceChildren(el('p', { html: '<b>내 예측</b> ' + wj(o.opts[i].t) }));
    o.start?.(i);
    /* 휴대폰: 질문이 한 줄로 짧아지면서 자리가 바뀐다. 읽을 글과 다음에 만질 것이 무대와 함께 보이게 맞춘다. 장면이 따로 정한 짝(see)이 있으면 그것을 쓴다 */
    if (!Wide()) { const [a, b] = o.see?.() || [root, Hand(rest)]; b ? ShowTo(a, b) : FromTop(a); }
  };
  const root = el('div', { class: 'predict' }, ask, rest);
  if (Been(id)) ask.replaceChildren(el('button', { type: 'button', class: 'skip', text: '예측 질문부터 다시 하기', onclick: () => { Predict.again = id; route(); } }));
  else {
    rest.hidden = true;
    ask.append(el('p', { class: 'stem', html: wj(o.q) }), ...o.opts.map((x, i) => el('button', { type: 'button', class: 'btn', onclick: () => open(i), html: wj(x.t) })), el('button', { type: 'button', class: 'skip', onclick: () => open(null), text: '예측은 건너뛰고 바로 해 보기' }));
  }
  return {
    root, get pick() { return pick; }, get open() { return !rest.hidden; },
    reveal() { if (done || pick == null) return; done = true; const x = o.opts[pick]; ask.className = 'pred ' + (x.ok ? 'hit' : 'miss'); ask.replaceChildren(el('p', { html: `<b>${x.ok ? '예측이 맞았어요.' : '예측과 달랐어요.'}</b> ` + wj(x.why || '') })); },
  };
}
/* 모노의 착각. 틀린 말을 맞는 말로 고치면 별과 '기억할 한 줄'을 준다.
   Fix(id, {say:'모노의 틀린 말', opts:[{t, ok, why}], key:'기억할 한 줄', sub:'작은 보충'}) */
function Fix(id, o) {
  const key = Key(o.key, o.sub); key.hidden = !Been(id);
  const ask = Ask({ q: '모노의 말을 맞게 고쳐 주세요.', opts: o.opts, done() { key.hidden = false; Predict.again = null; Stars.give(id); Show(key); } });
  return { root: el('div', { class: 'fix' }, el('div', { class: 'card' }, el('h3', { text: '모노의 착각' }), Say('think', o.say), ask), key) };
}
/* 분모 배지: 이 숫자가 무엇 1개에 대한 값인지. Per('g') Per('m3') Per('cod') Per('plant') */
const PER = { g: ['미생물 1 g당', 'X'], m3: ['1 m³당', 'N'], cod: ['COD 1 g당', 'S'], plant: ['처리장 전체, 하루', 'A'] };
const Per = k => el('span', { class: 'per ' + PER[k][1], text: PER[k][0] });
/* 장면 끝의 기사 문제: Drill('mu', 'ratio') 를 넣으면 문제 카드 하나에서 유형이 번갈아 나온다 */
function Drill(...ids) {
  const box = el('div', {}); let i = 0;
  const show = () => box.replaceChildren(ProbCard(ids[i++ % ids.length], { hideSee: true, onNext: () => more(), next: ids.length > 1 ? '다른 유형' : '다음 문제' }).root);
  const more = () => { show(); FromTop(box); };
  show();
  return { root: el('section', { class: 'card drill' }, el('h3', { text: '기사 문제로 풀어 보기' }), box) };
}
/* 접어 두는 보충 설명: More('비유는 여기까지', '본문 html') */
const More = (t, html) => el('details', { class: 'more' }, el('summary', { text: t }), el('div', { html: wj(html) }));

/* 한 줄을 몫대로 나눈 막대
     const b = Split('모노 한 마리의 시간표', [['X', '씹는 시간'], ['N', '기다리는 시간']]);
     b.set([.5, .5], ['50%', '50%'])      몫과 글자. 종류는 S X O N Ol(옅은 파랑) */
const Split = (title, parts) => {
  const seg = parts.map(([k, t]) => el('div', { class: 'sg ' + k }, el('b'), el('span', { text: t })));
  const root = el('div', { class: 'split' }, title && el('div', { class: 'st', text: title }), el('div', { class: 'sb' }, seg));
  return { root, seg, set(v, txt = []) { const s = v.reduce((a, b) => a + b, 0) || 1; seg.forEach((g, i) => { g.style.flexGrow = Math.max(v[i] / s, 1e-4); g.firstChild.textContent = txt[i] ?? ''; g.classList.toggle('thin', v[i] / s < .3); g.classList.toggle('nil', v[i] / s < .004); }); } };
};

/* 강의실에서: 글자를 입력하는 곳이 아니면 스페이스가 재생/멈춤 버튼(class "play")을 누른다 */
document.addEventListener('keydown', e => { if (e.key !== ' ' || e.target.closest?.('button,a,select,textarea,summary,dialog,input:not([type=range])')) return; const seen = $$('.play').filter(x => { const q = x.getBoundingClientRect(); return x.offsetParent && q.bottom > 0 && q.top < innerHeight; }); if (seen.length) { e.preventDefault(); seen.find(x => !x.disabled)?.click(); } });
/* 자판으로 누른 보기가 틀려서 꺼지면 초점이 사라지고 다음 탭이 엉뚱한 데로 간다. 같은 묶음에 남은 보기로 옮긴다 */
document.addEventListener('click', e => {
  const b = e.target.closest?.('button'); if (!b) return;
  if (e.detail) { if (document.activeElement === b && $$('.play').some(x => x.offsetParent)) b.blur(); return; }      // 마우스로 누른 단추에 초점이 남으면 다음 스페이스가 그 단추를 또 누른다
  if (!b.disabled || !b.isConnected) return;
  const all = $$('button', b.parentElement), i = all.indexOf(b); [...all.slice(i + 1), ...all.slice(0, i)].find(x => !x.disabled && x.offsetParent)?.focus({ preventScroll: true });
});
