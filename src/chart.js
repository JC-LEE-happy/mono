/* ============================================================
   chart.js  그래프(SVG). 세로축은 언제나 하나.
   const ch = Chart({
     x:{min,max,label:'기질 농도 S (mg/L)',ticks:[..]}, y:{min,max,label:'μ (d⁻¹)', log:false}, h:260,
     bands:[{x0,x1,label,fill}], refs:[{x|y:값, label}],
     series:[{name,kind:'S'|'X'|'O'|'N'|'#색', data:[[x,y],...], dash:true, area:true, at:x위치(이름표)}],
     points:[{x,y,kind,label,r, pos:'t'|'b'|'l'|'r'}], tip:true, scrub:x=>{},
     strips:[[{x0,x1,label,short,on}], ...] })   그림 위의 구간 띠. 한 줄이 배열 하나, on 이면 짙게
   ch.set({...})  바뀐 부분만 넣으면 전체를 다시 그린다
   ch.live({series, points, refs, bands})  자주 바뀌는 층만 다시 그린다(애니메이션용)
   ============================================================ */
const KIND = { S: '#E08900', X: '#E5486B', O: '#2F7DE1', N: '#5B767C', A: '#0F6B76', V: '#7A5AB4' };
const kcol = k => KIND[k] || k || KIND.N;
function Chart(o) {
  const root = el('figure', { class: 'chart' }), tip = el('div', { class: 'tip' });
  const box = el('div', { tabindex: o.tip === false && !o.scrub ? null : 0, role: 'img', 'aria-label': o.title || (o.y.label + ' 그래프') }); root.append(box, tip);
  const cfg = { h: 260, bands: [], refs: [], series: [], points: [], strips: [], ...o }; let lv = {}, W = 0, H = 0, m = {}, svgL, hov = null;
  const X = v => { const a = cfg.x; return m.l + (W - m.l - m.r) * (v - a.min) / (a.max - a.min); };
  const Y = v => { const a = cfg.y; const k = a.log ? Math.log(Math.max(v, a.min) / a.min) / Math.log(a.max / a.min) : (v - a.min) / (a.max - a.min); return H - m.b - (H - m.t - m.b) * k; };
  const ticks = (a, n) => {
    if (a.ticks) return a.ticks;
    if (a.log) { const r = []; for (let e = Math.ceil(Math.log10(a.min) - 1e-9); 10 ** e <= a.max * 1.0001; e++) r.push(10 ** e); return r; }
    const raw = (a.max - a.min) / n, p = 10 ** Math.floor(Math.log10(raw)), s = [1, 2, 2.5, 5, 10].map(k => k * p).find(k => k >= raw), r = []; for (let v = Math.ceil(a.min / s) * s; v <= a.max + s * 1e-6; v += s) r.push(+v.toFixed(10)); return r;
  };
  const tf = a => a.fmt || (v => { const s = Math.abs(v); return nf(v, s >= 10 || v === 0 || Number.isInteger(v) ? 0 : Number.isInteger(+(v * 10).toFixed(6)) ? 1 : 2); });
  const lab = s => eqHTML ? s : s;
  const txt = (x, y, s, a = {}) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" ${Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(' ')}>${esc(s)}</text>`;
  const path = d => { let s = '', pen = false; for (const [x, y] of d) { if (y == null || !isFinite(y)) { pen = false; continue; } s += (pen ? 'L' : 'M') + X(x).toFixed(1) + ' ' + Y(y).toFixed(1); pen = true; } return s; };
  const layer = p => {
    let s = '';
    for (const b of p.bands || []) { const x0 = X(Math.max(b.x0, cfg.x.min)), x1 = X(Math.min(b.x1, cfg.x.max)); if (x1 <= x0) continue; s += `<rect x="${x0}" y="${m.t}" width="${Math.max(0, x1 - x0 - (b.gap ?? 2))}" height="${H - m.t - m.b}" fill="${b.fill || '#EFF7F4'}"/>`; if (b.label && x1 - x0 > b.label.length * 11) s += txt((x0 + x1) / 2, m.t + 16, b.label, { 'text-anchor': 'middle', 'font-weight': 600 }); }
    return s;
  };
  /* 구간 띠: 그림 바로 위에 줄마다 놓는다. 좁으면 short, 그래도 안 들어가면 글자를 뺀다 */
  const strip = rows => (rows || []).map((row, j) => { const y = m.t - 27 * (rows.length - j) + 1; return row.map(b => { const x0 = X(Math.max(b.x0, cfg.x.min)), x1 = X(Math.min(b.x1, cfg.x.max)); if (x1 - x0 < 3) return ''; const w = x1 - x0 - 2, fit = t => t && t.length * 12 <= w + 1, t = [b.label, b.short].find(fit); return `<rect x="${x0.toFixed(1)}" y="${y}" width="${w.toFixed(1)}" height="23" rx="6" fill="${b.on ? '#0B2F35' : j % 2 ? '#EAF0F0' : '#DCEBE8'}"/>` + (t ? txt((x0 + x1) / 2 - 1, y + 16, t, { 'text-anchor': 'middle', 'font-weight': 600, ...(b.on ? { style: 'fill:#fff' } : {}) }) : ''); }).join(''); }).join('');
  const marks = p => {
    let s = '';
    for (const r of p.refs || []) { const c = 'stroke="#3C5A62" stroke-width="1.5" stroke-dasharray="6 4"'; if (r.y != null) { s += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(r.y)}" y2="${Y(r.y)}" ${c}/>`; if (r.label) s += txt(r.left ? m.l + 6 : W - m.r - 2, Y(r.y) - 7, r.label, { 'text-anchor': r.left ? 'start' : 'end', 'font-weight': 600 }); } else { const x = X(r.x), rt = x > W * .62; s += `<line x1="${x}" x2="${x}" y1="${m.t}" y2="${H - m.b}" ${c}/>`; if (r.label) s += txt(x + (rt ? -6 : 6), r.low ? H - m.b - 9 : m.t + 13, r.label, { 'text-anchor': rt ? 'end' : 'start', 'font-weight': 600 }); } }
    for (const q of p.series || []) { if (!q.data?.length) continue; const c = kcol(q.kind), d = path(q.data); if (q.area) { const f = q.data.filter(k => k[1] != null); s += `<path d="${d}L${X(f[f.length - 1][0]).toFixed(1)} ${H - m.b}L${X(f[0][0]).toFixed(1)} ${H - m.b}Z" fill="${c}" opacity=".12"/>`; } s += `<path d="${d}" fill="none" stroke="${c}" stroke-width="${q.w || 2.5}" stroke-linejoin="round" stroke-linecap="round"${q.dash ? ` stroke-dasharray="${q.dash === true ? '2 6' : q.dash}"` : ''}${q.o ? ` opacity="${q.o}"` : ''}/>`; }
    for (const q of p.series || []) if (q.name && q.data?.length && q.at !== false) { const f = q.data.filter(k => k[1] != null), e = q.at != null ? f.reduce((a, b) => (Math.abs(b[0] - q.at) < Math.abs(a[0] - q.at) ? b : a)) : f[f.length - 1]; if (!e) continue; const x = X(e[0]), rt = q.anchor ? q.anchor === 'end' : x > W - m.r - 60; s += txt(x + (rt ? -2 : 6), clamp(Y(e[1]) + (q.dy ?? -9), m.t + 10, H - m.b - 5), q.name, { class: 'nm', 'text-anchor': rt ? 'end' : 'start', 'paint-order': 'stroke', stroke: '#fff', 'stroke-width': 4, 'stroke-linejoin': 'round' }); }
    for (const q of p.points || []) { if (q.y == null || !isFinite(q.y)) continue; const x = X(q.x), y = Y(q.y), r = q.r || 5.5; s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r + 2}" fill="#fff"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${q.hollow ? '#fff' : kcol(q.kind)}"${q.hollow ? ` stroke="${kcol(q.kind)}" stroke-width="2.5"` : ''}/>`; if (q.label) { const pz = q.pos || (y < m.t + 26 ? 'b' : 't'), rt = x > W - m.r - q.label.length * 5; s += txt(pz === 'l' ? x - r - 7 : pz === 'r' ? x + r + 7 : x, pz === 'l' || pz === 'r' ? y + 5 : pz === 't' ? y - r - 8 : y + r + 18, q.label, { class: 'nm', 'text-anchor': pz === 'l' || (rt && pz !== 'r') ? 'end' : pz === 'r' || x < m.l + 30 ? 'start' : 'middle', 'paint-order': 'stroke', stroke: '#fff', 'stroke-width': 4, 'stroke-linejoin': 'round' }); } }
    return s;
  };
  const draw = () => {
    W = root.clientWidth; if (!W) return; H = cfg.h;
    const ty = ticks(cfg.y, 4).filter(v => v >= cfg.y.min - 1e-9 && v <= cfg.y.max * 1.000001), fy = tf(cfg.y);
    m = { l: Math.max(30, Math.max(...ty.map(v => fy(v).length)) * 8 + 12), r: cfg.mr ?? 14, t: (cfg.y.label ? 32 : 12) + (cfg.strips?.length || 0) * 27, b: cfg.x.label ? 46 : 26 };
    const tx = ticks(cfg.x, W < 420 ? 4 : 6), fx = tf(cfg.x); let s = '';
    s += layer(cfg) + strip(cfg.strips);
    for (const v of ty) s += `<line class="gr" x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}"/>` + txt(m.l - 8, Y(v) + 4.5, fy(v), { 'text-anchor': 'end' });
    s += `<line class="ax" x1="${m.l}" x2="${W - m.r}" y1="${H - m.b}" y2="${H - m.b}"/>`;
    for (const v of tx) s += txt(X(v), H - m.b + 18, fx(v), { 'text-anchor': 'middle' });
    if (cfg.y.label) s += txt(0, 14, cfg.y.label, { 'font-weight': 600 });
    if (cfg.x.label) s += txt(W - m.r, H - 6, cfg.x.label, { 'text-anchor': 'end', 'font-weight': 600 });
    box.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><g>${s}</g><g>${marks(cfg)}</g><g></g><line class="ch" stroke="#0B2F35" stroke-width="1" y1="${m.t}" y2="${H - m.b}" opacity="0"/></svg>`;
    svgL = box.firstChild.children[2]; drawLive();
  };
  const drawLive = () => { if (svgL) svgL.innerHTML = layer(lv) + marks(lv); };
  const inv = px => cfg.x.min + (cfg.x.max - cfg.x.min) * clamp((px - m.l) / (W - m.l - m.r), 0, 1);
  const all = () => [...cfg.series, ...(lv.series || [])].filter(q => q.data?.length > 1 && q.tip !== false);
  const show = x => {
    const ss = all(); const ln = $('.ch', box); if (!ss.length || !ln) return;
    const near = d => d.reduce((a, b) => (Math.abs(b[0] - x) < Math.abs(a[0] - x) ? b : a)); const x0 = near(ss[0].data)[0]; hov = x0;
    ln.setAttribute('x1', X(x0)); ln.setAttribute('x2', X(x0)); ln.setAttribute('opacity', .5);
    const fx = cfg.x.tip || tf(cfg.x), fy = cfg.y.tip || (v => af(v)); tip.replaceChildren(el('div', { text: (cfg.x.short || cfg.x.label || '') + ' ' + fx(x0) }));
    let top = H; for (const q of ss) { const e = near(q.data); if (e[1] == null || Math.abs(e[0] - x0) > (cfg.x.max - cfg.x.min) / 20) continue; top = Math.min(top, Y(e[1])); tip.append(el('div', {}, el('span', { style: { '--c': kcol(q.kind) } }), el('b', { text: fy(e[1]) }), ' ' + (q.name || q.tn || ''))); }
    tip.style.left = clamp(X(x0), 76, W - 76) + 'px'; tip.style.top = Math.max(44, top - 14) + 'px'; tip.style.opacity = 1;
  };
  const hide = () => { tip.style.opacity = 0; $('.ch', box)?.setAttribute('opacity', 0); };
  if (o.tip !== false || o.scrub) {
    let dn = false, off = 0; const px = e => e.clientX - box.getBoundingClientRect().left;
    if (o.scrub) { box.style.touchAction = 'pan-y'; box.style.cursor = 'ew-resize'; box.addEventListener('pointerdown', e => { dn = true; box.setPointerCapture(e.pointerId); o.scrub(inv(px(e))); }); box.addEventListener('pointerup', () => { dn = false; }); }
    box.addEventListener('pointermove', e => { if (dn) o.scrub(inv(px(e))); if (o.tip !== false) show(inv(px(e))); });
    const leave = e => { clearTimeout(off); if (e.pointerType && e.pointerType !== 'mouse') off = setTimeout(hide, 2600); else hide(); };
    if (o.tip !== false) box.addEventListener('pointerdown', e => { clearTimeout(off); show(inv(px(e))); });
    box.addEventListener('pointerleave', leave); box.addEventListener('pointercancel', leave); box.addEventListener('blur', hide);
    box.addEventListener('keydown', e => { const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!k) return; e.preventDefault(); const st = (cfg.x.max - cfg.x.min) / 60; const v = clamp((hov ?? cfg.x.min) + k * st, cfg.x.min, cfg.x.max); hov = v; if (o.tip !== false) show(v); hov = v; o.scrub?.(v); });
  }
  const ro = new ResizeObserver(() => { if (root.clientWidth !== W) draw(); }); ro.observe(root); Bin.add(() => ro.disconnect());
  return { root, X, Y, draw, set(p) { Object.assign(cfg, p, p.x && { x: { ...cfg.x, ...p.x } }, p.y && { y: { ...cfg.y, ...p.y } }); draw(); }, live(p) { lv = p; drawLive(); }, get cfg() { return cfg; } };
}
