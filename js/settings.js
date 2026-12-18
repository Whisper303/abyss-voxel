// Menu visibility and focus only. Menu actions are placeholders for later work.
(() => {
  const toggle = document.querySelector('#settings');
  const menu = document.querySelector('#settings-menu');
  const items = [...menu.querySelectorAll('[role="menuitem"]')];
  function setOpen(open, focusFirst = false) {
    menu.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (open && focusFirst) items[0].focus();
  }
  toggle.addEventListener('click', () => setOpen(menu.hidden));
  toggle.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault(); setOpen(true);
      items[event.key === 'ArrowDown' ? 0 : items.length - 1].focus();
    }
  });
  menu.addEventListener('keydown', event => {
    const index = items.indexOf(document.activeElement);
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      items[(index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus();
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault(); items[event.key === 'Home' ? 0 : items.length - 1].focus();
    }
  });
  document.addEventListener('pointerdown', event => {
    if (!toggle.contains(event.target) && !menu.contains(event.target)) setOpen(false);
  });
  document.addEventListener('focusin', event => {
    if (!toggle.contains(event.target) && !menu.contains(event.target)) setOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !menu.hidden) {
      event.preventDefault(); setOpen(false); toggle.focus();
    }
  });
})();
