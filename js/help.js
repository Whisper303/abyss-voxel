/* Help popover beside Settings. The first look at the main interface opens it
 * once; after closing, the same content lives behind the top-right Help button. */
(() => {
  'use strict';

  const panel = document.querySelector('#help-panel');
  const toggle = document.querySelector('#help');
  const close = document.querySelector('#help-close');
  if (!panel || !toggle || !close) return;

  function setOpen(open, focus = false) {
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (open && focus) close.focus({preventScroll: true});
  }

  toggle.addEventListener('click', () => setOpen(panel.hidden, true));
  close.addEventListener('click', () => {
    setOpen(false);
    toggle.focus({preventScroll: true});
  });
  document.addEventListener('pointerdown', (event) => {
    if (panel.hidden) return;
    if (!toggle.contains(event.target) && !panel.contains(event.target)) setOpen(false);
  });
  document.addEventListener('focusin', (event) => {
    if (panel.hidden) return;
    if (!toggle.contains(event.target) && !panel.contains(event.target)) setOpen(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !panel.hidden) {
      event.preventDefault();
      setOpen(false);
      toggle.focus({preventScroll: true});
    }
  }, true);

  // Teacher/demo shortcuts (?lab=...) open straight into a trial; do not bury
  // that view under the onboarding card. Normal entry shows it every load.
  const lab = new URLSearchParams(location.search).get('lab');
  if (!lab) {
    window.addEventListener('load', () => {
      setTimeout(() => {
        if (panel.hidden) setOpen(true, true);
      }, 1000);
    });
  }
})();
