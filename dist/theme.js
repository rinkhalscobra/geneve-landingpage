'use strict';
(() => {
 const root = document.documentElement;
 const media = window.matchMedia('(prefers-color-scheme: dark)');
 const key = 'geneve-color-theme';
 const valid = value => ['light', 'dark', 'system'].includes(value);
 const read = () => { try { const saved = localStorage.getItem(key); return valid(saved) ? saved : 'system'; } catch { return 'system'; } };
 let preference = read();
 let picker, toggle, menu, options = [];
 function apply() {
  const resolved = preference === 'system' ? (media.matches ? 'dark' : 'light') : preference;
  root.dataset.theme = resolved;
  root.dataset.themePreference = preference;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', resolved === 'dark' ? '#070d16' : '#f7faff');
  if (toggle) toggle.setAttribute('aria-label', `Color theme: ${preference === 'system' ? `System (${resolved})` : preference[0].toUpperCase()+preference.slice(1)}`);
  options.forEach(option => { const selected = option.dataset.themeChoice === preference; option.setAttribute('aria-checked', String(selected)); option.tabIndex = selected ? 0 : -1; });
 }
 apply();
 media.addEventListener('change', () => { if (preference === 'system') apply(); });
 window.addEventListener('storage', event => { if (event.key === key || event.key === null) { preference = read(); apply(); } });
 document.addEventListener('DOMContentLoaded', () => {
  picker = document.querySelector('.theme-picker'); toggle = document.querySelector('.theme-toggle'); menu = document.querySelector('#theme-menu'); options = [...document.querySelectorAll('[data-theme-choice]')];
  if (!picker || !toggle || !menu) return;
  function close(restoreFocus = false) { menu.hidden = true; toggle.setAttribute('aria-expanded', 'false'); if (restoreFocus) toggle.focus({preventScroll:true}); }
  function open() { menu.hidden = false; toggle.setAttribute('aria-expanded', 'true'); (options.find(option => option.dataset.themeChoice === preference) || options[0]).focus(); }
  toggle.addEventListener('click', () => menu.hidden ? open() : close(true));
  toggle.addEventListener('keydown', event => { if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); open(); } });
  options.forEach((option, index) => {
   option.addEventListener('click', () => { preference = option.dataset.themeChoice; try { localStorage.setItem(key, preference); } catch { /* The choice still works for this page when storage is disabled. */ } apply(); close(true); });
   option.addEventListener('keydown', event => {
    let next;
    if (event.key === 'ArrowDown') next = (index + 1) % options.length;
    if (event.key === 'ArrowUp') next = (index + options.length - 1) % options.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = options.length - 1;
    if (next !== undefined) { event.preventDefault(); options[next].focus(); }
   });
  });
  picker.addEventListener('keydown', event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(true); } });
  document.addEventListener('pointerdown', event => { if (!picker.contains(event.target)) close(); });
  picker.addEventListener('focusout', event => { if (!picker.contains(event.relatedTarget)) close(); });
  apply();
 }, {once:true});
})();
