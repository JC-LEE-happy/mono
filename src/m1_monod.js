/* ============================================================
   m1_monod.js  단원 1. 모노의 식사 (Monod 식)
   모노의 성질은 모든 단원에서 같다: μmax 5.0 /d, Ks 20 mg/L, k 12.5 g COD/g VSS·d, Y 0.40, b 0.10 /d
   ============================================================ */
{
  /* ----------------------------------------------------------
     1-1 입이 바쁜 모노
     먼저 학생이 모노가 되어 8초씩 세 판을 먹어 보고(직접 먹기), 그다음 스무 마리를 세어 본다(세어 보기).
     모노는 한 알을 씹는 동안(CHEW초) 다른 먹이를 못 먹는다. 기다리는 시간은 먹이가 드물수록 길다(평균 CHEW·Ks/S).
     그래서 씹는 중인 비율이 저절로 S/(Ks+S)가 된다. 식을 넣어 그린 것이 아니다.
     ---------------------------------------------------------- */
  const mouths = (root, id) => {
    const CHEW = 1.15, R = Rng(), TRY = [5, 20, 80], SEC = 8;
    let S = 20, mode = Been(id) ? 'crowd' : 'ready';      // ready 판 시작 전 · play 먹는 중 · crowd 세어 보기
    const cS = Chip('S', 'S', 'mg/L'), cN = Chip('X', '먹는 중'), cE = Chip('S', '먹은 먹이');

    /* ---- 직접 먹기 ---- */
    let k = 0, me = null;                                       // k 몇째 판, me 지금 판의 기록
    const rows = TRY.map(s => { const sp = Split(null, [['X', '씹은 시간'], ['N', '찾아다닌 시간']]), n = el('b', { text: '' }); sp.set([0, 1], ['', '']); return { sp, n, root: el('div', { class: 'eat', hidden: true }, el('div', { class: 'et' }, el('span', { text: `먹이 ${s} mg/L` }), n), sp) }; });
    const play = Btn('1판 시작', () => start(), 'go play'), tale = el('p', { class: 'lead', text: '모노를 끌어 먹이에 닿게 하세요. 한 알을 씹는 동안에는 제자리에 머물러야 해요. 8초씩 세 판이에요.' });
    const eat = el('div', { class: 'rest' }, el('h2', { text: '모노가 되어 먹어 보세요' }), tale, el('div', { class: 'row' }, play, Btn('건너뛰기', () => crowd())), ...rows.map(r => r.root));
    const start = () => { if (k >= TRY.length) return crowd(); S = TRY[k]; me = { t: 0, n: 0, busy: 0, chew: 0 }; mode = 'play'; play.disabled = true; play.textContent = '먹는 중'; cv.classList.add('grab'); cS.set(nf(S)); cE.set('0알'); };
    const end = () => {
      const r = rows[k], f = me.busy / SEC; r.root.hidden = false; r.n.textContent = `${me.n}알`; r.sp.set([f, 1 - f], [nf(f * 100) + '%', nf(100 - f * 100) + '%']); r.got = me.n;
      k++; mode = 'ready'; cv.classList.remove('grab'); play.disabled = false; play.textContent = k < TRY.length ? `${k + 1}판 시작` : '여러 모노를 세어 보기';
      if (k < TRY.length) { S = TRY[k]; cS.set(nf(S)); tale.textContent = k === 1 ? '이번에는 먹이가 네 배예요.' : '먹이가 또 네 배예요. 얼마나 더 먹을 수 있을까요?'; }
      else { const q = rows[2].got / Math.max(1, rows[0].got); tale.innerHTML = !rows[2].got ? wj((rows.some(r => r.got) ? '셋째 판에서는' : '세 판 모두') + ' 한 알도 못 먹었어요. 모노를 끌어 먹이에 닿게 하면 먹을 수 있어요. 다음 화면의 <b>직접 먹어 보기</b>로 다시 해 볼 수 있어요.') : wj((!rows[0].got ? `첫 판에서는 한 알도 못 먹었고, 먹이가 <b>16배</b>인 셋째 판에서는 <b>${rows[2].got}알</b>을 먹었어요. ` : q > 1 ? `첫 판보다 먹이는 <b>16배</b>였는데 먹은 것은 <b>${nf(q, Number.isInteger(q) ? 0 : 1)}배</b>예요. ` : '먹이가 16배여도 먹은 양은 16배가 되지 않아요. ') + '먹이가 많아지면 찾아다니는 시간은 줄지만, 씹는 시간은 줄일 수 없어요.'); }
      after(60, () => ShowTo(tale, r.root));
    };

    /* ---- 세어 보기 ---- */
    let meas = null, wait = 0, open = false, told = false; const rec = [];
    const say = Say('hungry', ''), eq = EqCard('지금 이 순간의 식', ['크는 속도 = 최고 속도 × 먹이 충분도', '', ''], '기호를 누르면 뜻이 나와요.');
    const curve = Array.from({ length: 101 }, (_, i) => [i * 2, monod(i * 2)]);
    const chart = Chart({ title: '내가 잰 성장 속도', x: { min: 0, max: 200, label: '기질 농도 S (mg/L)', short: 'S' }, y: { min: 0, max: 6, label: '비성장률 μ (d⁻¹)' }, h: 172, tip: true });
    const day = Split('모노 한 마리의 시간표', [['X', '씹는 시간'], ['N', '기다리는 시간']]), prog = el('p', { class: 'note' });
    const sl = Slider({ label: '기질(먹이) 농도', sym: 'S', kind: 'S', unit: 'mg/L', min: 1, max: 200, step: 1, value: S, scale: 'log', ends: ['먹이가 드물어요', '먹이가 넘쳐요'] }, v => { S = v; fresh(); });
    const keys = el('div', { class: 'row' }, Btn('절반', () => sl.set(Math.max(1, Math.round(S / 2)))), Btn('두 배', () => sl.set(Math.min(200, S * 2))), Btn('직접 먹어 보기', () => again()));
    const pr = Predict(id, {
      q: '먹이가 20 mg/L일 때 모노의 절반이 씹는 중이에요. 먹이를 40 mg/L로 두 배 늘리면 어떻게 될까요?',
      opts: [
        { t: '모두가 씹는다', why: '40 mg/L에서도 셋 중 하나는 입이 비어 있어요. 이미 바쁜 입은 더 바빠질 수 없어서 늘어나는 몫이 작아져요.' },
        { t: '셋 중 둘쯤 씹는다', ok: true, why: '40 mg/L에서는 40/(20 + 40) = 67%가 씹어요. 먹이를 두 배로 줘도 속도는 1.33배예요.' },
        { t: '그대로 절반이 씹는다', why: '한 알을 만날 때까지 기다리는 시간이 절반으로 줄어서, 씹는 비율은 67%까지 올라가요.' },
      ], start: () => fresh(),
    }, [prog, sl, keys, day, chart]);
    const count = el('div', { class: 'rest', hidden: true }, el('h2', { text: '씹는 모노를 세어 보세요' }), pr);
    const look = () => { const c = mode === 'crowd'; eat.hidden = c; count.hidden = !c; cN.root.hidden = !c; cE.root.hidden = c; sc.below.hidden = !c; };
    const crowd = () => { mode = 'crowd'; look(); cv.classList.remove('grab'); sl.set(20); sc.wrap.scrollIntoView({ block: 'nearest' }); };
    const again = () => { k = 0; mode = 'ready'; meas = null; rows.forEach(r => { r.root.hidden = true; }); S = TRY[0]; cS.set(nf(S)); cE.set('0알'); tale.textContent = '한 알을 씹는 동안에는 제자리에 머물러야 해요. 8초씩 세 판이에요.'; play.textContent = '1판 시작'; play.disabled = false; look(); };

    const sc = Scene(root, {
      h: 330, chips: [cS, cN, cE], panel: [eat, count],
      below: [el('div', { class: 'cols' }, el('div', { class: 'stack' }, say, eq,
        More('비유는 여기까지', '<p>세균에게 입은 없어요. 세포막의 운반 단백질과 효소가 입 노릇을 해요.</p><p>Monod 식은 실험 결과에 맞춘 경험식이고, 바쁜 입은 그 모양을 떠올리게 하는 그림이에요.</p><p>여기서는 모노가 먹은 만큼 먹이를 바로 채워 줘서 S가 줄지 않아요. 채워 주지 않으면 어떻게 되는지는 성장곡선 단원에서 봐요.</p>')),
        Fix(id, {
          say: 'Ks가 절반이니까, 먹이를 Ks의 두 배로 주면 입이 꽉 차겠지?',
          opts: [
            { t: '맞는 말이에요. Ks의 두 배면 100%예요.', why: 'Ks의 두 배인 40 mg/L에서는 67%예요. 슬라이더로 확인해 보세요.' },
            { t: '노는 입이 적어질수록 늘어나는 몫도 작아져요. 두 배로는 67%예요.', ok: true, why: '95%를 채우려면 Ks의 19배인 380 mg/L가 필요해요.' },
            { t: 'Ks는 먹이가 가득 찬 농도라서, Ks만 돼도 꽉 차요.', why: 'Ks는 꽉 찬 농도가 아니라 절반이 바쁜 농도예요. 그래서 반속도상수, 반포화농도라고 불러요.' },
          ],
          key: '먹이를 더 줘도 더 빨리는 못 먹는 때가 와요. 입 절반이 바쁜 농도가 Ks예요.', sub: '기사 문제에서는 비성장률 μ를 비증식속도, 비증식계수, 비증가율이라고도 써요. 모두 같은 μ예요.',
        })), Drill('mu', 'ks-find', 'monod-odd')],
    });

    const had = () => rec.some(r => Math.abs(r[0] - S) < Math.max(.6, S * .04));
    /* 아무 때나 들여다보면 긴 것이 더 자주 걸린다. 그 치우침대로 뽑는다 */
    const seen = (a, b) => { for (;;) { const v = R.range(a, b); if (R() * b <= v) return v; } }, bite = () => CHEW * R.range(.6, 1.4);
    /* 농도를 바꾸면 다시 고르게 섞고, 잠시 뒤부터 200마리를 2.6초 동안 센다 */
    const fresh = () => { meas = null; wait = .5; const f = S / (KIN.Ks + S); for (const m of M.slice(n)) { const b = R() < f; m.eat = b ? R() * CHEW * seen(.6, 1.4) : 0; m.need = seen(.45, 1.55); m.got = b ? 0 : R() * m.need; } for (const m of M.slice(0, n)) if (m.eat <= 0) { m.got = 0; m.need = Math.max(R.range(.45, 1.55) * R(), R() * S / KIN.Ks); } sync(); };
    const sync = () => {
      const f = S / (KIN.Ks + S), m = KIN.mu * f; cS.set(nf(S)); day.set([f, 1 - f], [nf(f * 100) + '%', nf(100 - f * 100) + '%']);
      eq.set(null, `μ = μ_{max} × {S | K_s + S} = [N:5.0] × {[S:${nf(S)}] | [N:20] + [S:${nf(S)}]} = [R:${nf(m, 2)} d⁻¹]`, `먹이 충분도 = {S | K_s + S} = [S:${nf(f * 100)}%]`);
      if (S < 8) say.set('hungry', '먹이가 드물어서 거의 기다리기만 해요. S가 Ks보다 훨씬 작을수록, 먹이를 두 배로 줄 때 성장도 두 배에 가까워져요. 이쪽 끝을 <b>1차 반응</b>이라고 해요.');
      else if (S < 15) say.set('hungry', '입을 벌리고 기다리는 시간이 씹는 시간보다 길어요.');
      else if (S <= 26) say.set('happy', '절반쯤이 씹는 중이에요. 딱 절반이 되는 농도가 <b>Ks = 20 mg/L</b>예요.');
      else if (S < 100) say.set('chew', '이제 절반 넘게 입이 차 있어요. 먹이를 더 줘도 빨라지는 폭이 점점 줄어요.');
      else say.set('full', '열에 여덟아홉은 입이 차 있어요. 먹이를 더 넣어도 씹는 속도보다 빨리 먹을 수는 없어요. 이쪽 끝을 <b>0차 반응</b>이라고 해요.');
      const need = 4 - rec.length;
      prog.textContent = open ? '점들이 한 곡선 위에 놓였어요. 이 곡선이 Monod 식이에요.' : need === 4 ? '농도를 바꾸고 3초만 기다리면 점이 찍혀요. 점의 높이는 씹는 비율 × 최고 속도 5.0 d⁻¹이에요. 넷을 모으면 숨은 곡선이 나타나요.' : need > 0 ? `${need}개 더 모으면 숨은 곡선이 나타나요. 농도를 바꾸고 3초만 기다리세요.` : rec.some(r => r[0] <= 5) ? '100 mg/L 이상도 재 보세요.' : '5 mg/L 이하도 재 보세요.';
      chart.set({ points: rec.map(([x, y]) => ({ x, y, kind: 'X', r: 5 })), series: open ? [{ name: 'Monod 곡선', kind: 'X', data: curve, at: 150, dy: 22 }] : [], refs: open ? [{ y: 5, label: 'μmax 5.0', left: false }, { x: 20, label: 'Ks 20', low: true }] : [] });
      chart.live({ points: open ? [{ x: S, y: m, kind: 'N', r: 6, hollow: true }] : [] });
    };
    const stamp = () => {
      rec.push([S, KIN.mu * meas.sum / meas.t]); meas = null; if (S >= 36 && pr.pick != null && !told) { told = true; pr.reveal(); if (!Wide()) Show(pr, 'start'); }
      if (!open && rec.length >= 4 && rec.some(r => r[0] <= 5) && rec.some(r => r[0] >= 100)) { open = true; prog.className = 'fb ok'; chart.root.before(prog); after(80, () => ShowTo(prog, chart)); }
      sync();
    };

    /* ---- 무대 ---- */
    let M = [], F = [], W = 0, H = 0, n = 20, aim = null;    // M 앞의 n마리만 그리고, 나머지는 셀 때만 쓴다
    const hero = { x: 0, y: 0, a: 0 };
    const seat = g => {
      W = sc.free(g); H = g.h; n = g.w < 700 ? 12 : 20; const cols = Math.max(3, Math.round(Math.sqrt(n * W / H * .82))), rw = Math.ceil(n / cols), L = clamp(Math.min(W / cols * .5, (H - 60) / rw * .78), 40, 84);
      M = Array.from({ length: n + 200 }, (_, i) => { const r = Math.floor(i / cols), q = r === rw - 1 ? n - cols * (rw - 1) : cols, o = M[i] || { eat: R() < .5 ? R() * CHEW : 0, need: R.range(.45, 1.55), got: R() * .5, p: R() * 9, a: R.range(-.25, .25) }; return Object.assign(o, { x: W * ((i % cols) + .5 + (r % 2 ? .16 : -.1)) / q, y: 58 + (H - 70) * (r + .5) / rw + R.range(-6, 6), L, d: i % 3 === 1 ? -1 : 1 }); });
      F.forEach(drop); hero.x = W / 2; hero.y = H * .55; aim = null;
    };
    const drop = f => {
      const solo = mode !== 'crowd', y0 = solo && !Wide() ? 66 : 12, put = () => { f.x = 12 + R() * (W - 24); f.y = y0 + R() * (H - y0 - 14); }; put();
      if (solo && S < 10) for (let i = 0; i < 30 && !(d => d > 90 && d < 230)(Math.hypot(f.x - hero.x, f.y - hero.y)); i++) put();
      return Object.assign(f, { vx: R.range(-9, 9), vy: R.range(-6, 6), a: R() * 6, to: null, u: 0, o: 0 });
    };
    const ring = (c, x, y, k) => { c.beginPath(); c.arc(x, y, 21, 0, TAU); c.fillStyle = '#fff'; c.fill(); c.beginPath(); c.moveTo(x, y); c.arc(x, y, 16, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(k, 0, 1)); c.fillStyle = PAL.X; c.fill(); };
    const st = Stage(sc.stagebox, g => {
      if (W !== sc.free(g) || H !== g.h) { seat(g); if (mode === 'crowd') fresh(); }
      const { c, dt } = g, t = g.calm ? 1 : g.t, solo = mode !== 'crowd'; Art.water(g);
      const want = Math.max(1, Math.round(S * (solo ? .25 : clamp(W * H / 520000, .28, 1.05))));
      while (F.filter(f => !f.to).length < want) F.push(drop({}));
      for (let i = F.length - 1, x = F.filter(f => !f.to).length - want; i >= 0 && x > 0; i--) if (!F[i].to) { F.splice(i, 1); x--; }
      let busy = 0, all = 0;
      if (!solo) M.forEach((m, i) => {
        if (m.eat > 0) { m.eat -= dt; if (m.eat <= 0) { m.got = 0; m.need = R.range(.45, 1.55); } }
        else { m.got += dt * S / KIN.Ks / CHEW; if (m.got >= m.need) { m.eat = bite(); if (i < n) { let b = null, bd = 1e9; for (const f of F) if (!f.to) { const d = (f.x - m.x) ** 2 + (f.y - m.y) ** 2; if (d < bd) { bd = d; b = f; } } if (b) Object.assign(b, { to: m, sx: b.x, sy: b.y, u: 0 }); } } }
        if (m.eat > 0) i < n ? busy++ : all++;
      });
      for (const f of F) {
        if (f.to) { f.u += dt / .26; const m = f.to, q = ease(Math.min(1, f.u)); f.x = lerp(f.sx, m.x + m.d * m.L * .3, q); f.y = lerp(f.sy, m.y + m.L * .1, q); if (f.u >= 1) drop(f); }
        else { f.o = Math.min(1, f.o + dt * 3); if (!g.calm) { f.x += f.vx * dt; f.y += f.vy * dt; } if (f.x < 4 || f.x > W - 4) f.vx *= -1; if (f.y < 8 || f.y > H - 6) f.vy *= -1; f.x = clamp(f.x, 4, W - 4); f.y = clamp(f.y, 8, H - 6); }
        Art.food(c, f.x, f.y, solo ? 10 : f.to ? 7.5 : 6.5, f.a + t * .3, f.to ? 1 : f.o * .92);
      }
      if (solo) {
        const L = clamp(W * .16, 72, 118), v = Math.min(W, 900) * .15;
        if (mode === 'play') {
          if (aim && me.chew <= 0) { const dx = aim[0] - hero.x, dy = aim[1] - hero.y, d = Math.hypot(dx, dy), s = Math.min(d, v * dt); if (d > 2) { hero.x = clamp(hero.x + dx / d * s, L * .4, W - L * .4); hero.y = clamp(hero.y + dy / d * s, L * .3, H - L * .4); hero.a = Math.atan2(dy, dx); } }
          const near = F.find(f => !f.to && f.o > .5 && Math.hypot(f.x - hero.x, f.y - hero.y) < L * .46);
          if (me.chew > 0) { me.chew -= dt; me.busy += dt; } else if (near) { drop(near); me.n++; me.chew = CHEW; cE.set(`${me.n}알`); }
          me.t += dt; if (me.t >= SEC) end();
        }
        const chewing = mode === 'play' && me.chew > 0;
        Art.mono(c, hero.x, hero.y, L, { mood: chewing ? 'chew' : mode === 'play' ? 'hungry' : k ? 'full' : 'happy', a: hero.a, t: g.t });
        if (chewing) { ring(c, hero.x, hero.y - L * .62, me.chew / CHEW); Art.text(c, '씹는 중', hero.x, hero.y + L * .62, { bg: '#fff', size: 14 }); }
        if (mode === 'ready' && !k) Art.text(c, '시작을 누르고 모노를 끌어 보세요', hero.x, hero.y + L * .72, { bg: '#fff', size: 15 });
        if (mode === 'play') { Art.text(c, `남은 시간 ${Math.ceil(SEC - me.t)}초`, W / 2, H - 24, { bg: '#fff', size: 15 }); }
        return;
      }
      for (const m of M.slice(0, n)) Art.mono(c, m.x + Math.sin(t * .7 + m.p) * 5, m.y + Math.sin(t * 1.1 + m.p) * 4, m.L, { mood: m.eat > 0 ? 'chew' : 'hungry', a: m.d > 0 ? m.a : Math.PI - m.a, t: g.t + m.p });
      cN.set(`${busy} / ${n}마리`);
      if (!pr.open) return;
      if (wait > 0) { wait -= dt; if (wait <= 0 && !had()) meas = { t: 0, sum: 0 }; }
      else if (meas) { meas.t += dt; meas.sum += dt * all / 200; const ry = Wide() ? 36 : 82; ring(c, W / 2 - 30, ry, meas.t / 2.6); Art.text(c, '세는 중', W / 2, ry, { align: 'left', size: 15, bg: '#fff' }); if (meas.t >= 2.6) stamp(); }
    }, { label: '물속에서 먹이를 기다리거나 씹고 있는 모노들', down: (x, y) => { aim = [x, y]; }, move: (x, y) => { if (mode === 'play') aim = [x, y]; } });
    const cv = $('canvas.stage', sc.stagebox);
    const onKey = e => { const d = { ArrowLeft: [-70, 0], ArrowRight: [70, 0], ArrowUp: [0, -70], ArrowDown: [0, 70] }[e.key]; if (mode !== 'play' || !d) return; e.preventDefault(); aim = [clamp((aim || [hero.x])[0] + d[0], 20, W - 20), clamp((aim || [0, hero.y])[1] + d[1], 20, H - 20)]; };
    addEventListener('keydown', onKey); Bin.add(() => removeEventListener('keydown', onKey));
    look(); cE.set('0알'); sync();
    if (mode !== 'crowd') { S = TRY[0]; cS.set(nf(S)); }
  };

  Course.add({
    id: 'monod', nav: 'Monod', title: '모노의 식사', topic: 'Monod 식', q: '먹이를 두 배 주면 두 배로 빨리 클까요?', lec: '강의 6강, Monod 과제',
    scenes: [
      { t: '입이 바쁜 모노', d: '먹이 농도와 성장 속도', core: true, mount: mouths },
    ],
  });
}
