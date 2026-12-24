/* ============================================================
   boot.js  시작: 단원 메뉴, 사전 버튼, 주소에 맞는 화면 열기
   ============================================================ */
{
  $('.top').style.display = '';                                                 // 스크립트가 돌지 않는 미리보기에서는 머리줄을 숨겨 둔다
  $('#nav').append(...Course.mods.map(m => el('a', { href: '#' + m.id, text: m.nav })));
  { const n = $('#nav'), f = () => n.classList.toggle('more-r', n.scrollLeft + n.clientWidth < n.scrollWidth - 12); n.addEventListener('scroll', f, { passive: true }); addEventListener('resize', f); document.fonts?.ready.then(f); setTimeout(f, 400); f(); }
  $('#goHome').addEventListener('click', () => { if (location.hash) location.hash = ''; else route(); });
  Art.mono($('#goHome canvas').getContext('2d'), 54, 32, 58, { t: .5, a: -.05 });
  $('#openDic').addEventListener('click', () => Dict.open());
  document.addEventListener('touchstart', () => {}, { passive: true });          // 아이폰 사파리는 이 줄이 있어야 누르는 동안의 모양(:active)을 보여 준다

  const ranges = () => $$('#main input[type=range]');
  const boot = data => {
    addEventListener('hashchange', route);
    route();
    /* 새 버전으로 다시 열렸을 때 보던 조작값을 되돌린다 */
    if (data?.v && data.hash === location.hash) ranges().forEach((n, i) => {
      if (data.v[i] != null && n.value !== data.v[i]) { n.value = data.v[i]; n.dispatchEvent(new Event('input', { bubbles: true })); }
    });
  };
  const hot = window.claude?.hot;
  hot?.snapshot?.(() => ({ hash: location.hash, v: ranges().map(n => n.value) }));
  hot?.ready ? hot.ready(boot) : boot(hot?.data ?? {});
  window.monoReady = true;                                                     // index.html 끝의 안내가 이 값을 본다
}
