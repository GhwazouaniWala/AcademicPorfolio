// Phones: the header has a menu (the section links) (the light switch stays the pull cord).

const $ = id => document.getElementById(id);

export function initMenu() {
  const head = document.querySelector('header'), b = $('menu'), nav = $('nav');
  const open = v => { head.classList.toggle('open', v); b.setAttribute('aria-expanded', String(v)); };
  b.addEventListener('click', () => open(!head.classList.contains('open')));
  nav.addEventListener('click', e => { if (e.target.closest('a')) open(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && head.classList.contains('open')) { open(false); b.focus(); } });
  document.addEventListener('pointerdown', e => { if (!head.contains(e.target)) open(false); });

  matchMedia('(max-width:820px)').addEventListener('change', e => { if (!e.matches) open(false); });
}
