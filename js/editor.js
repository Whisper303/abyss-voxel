// Temporary independent code windows. Input is neither executed nor stored.
(() => {
  const layer = document.querySelector('#editor-layer');
  const template = document.querySelector('#code-template');
  const editors = new Set();
  let nextId = 1;
  let topLayer = 1;
  const clamp = (value, min, max) => Math.max(min, Math.min(value, Math.max(min, max)));

  function place(panel, left, top) {
    const bounds = layer.getBoundingClientRect();
    panel.style.left = clamp(left, 8, bounds.width - panel.offsetWidth - 8) + 'px';
    panel.style.top = clamp(top, 8, bounds.height - panel.offsetHeight - 8) + 'px';
  }
  function front(panel) {
    editors.forEach(editor => editor.classList.toggle('active-window', editor === panel));
    panel.style.zIndex = ++topLayer;
  }
  function createEditor(focus = true) {
    const id = nextId++;
    const panel = template.content.firstElementChild.cloneNode(true);
    const input = panel.querySelector('.code-input');
    const numbers = panel.querySelector('.line-numbers pre');
    const count = panel.querySelector('.code-count');
    const handle = panel.querySelector('.window-handle');
    const title = panel.querySelector('.code-title');
    const help = panel.querySelector('.code-help');
    const close = panel.querySelector('.close-editor');
    panel.dataset.editorId = id;
    title.id = `code-title-${id}`;
    title.textContent = `代码练习 ${id}`;
    panel.setAttribute('aria-labelledby', title.id);
    panel.querySelector('.code-filename').textContent = `练习-${id}.js`;
    input.id = `code-input-${id}`;
    input.setAttribute('aria-label', `代码练习 ${id} 输入框`);
    help.id = `code-help-${id}`;
    input.setAttribute('aria-describedby', help.id);
    handle.setAttribute('aria-label', `移动代码练习 ${id}`);
    close.setAttribute('aria-label', `关闭代码练习 ${id}`);
    panel.querySelector('.code-run').setAttribute('aria-label', `运行代码练习 ${id}`);
    panel.querySelector('.code-step').setAttribute('aria-label', `单步运行代码练习 ${id}`);
    layer.append(panel);
    const size = layer.getBoundingClientRect();
    const stagger = (editors.size % 6) * 30;
    const mobile = size.width <= 700;
    place(panel, mobile ? 20 + stagger : size.width - panel.offsetWidth - 38 - stagger,
      mobile ? size.height - panel.offsetHeight - 94 - stagger : 143 + stagger);
    editors.add(panel);
    front(panel);

    let previousLineCount = 0;
    function update() {
      const lineCount = input.value.split('\n').length;
      if (lineCount !== previousLineCount) {
        numbers.textContent = Array.from({length:lineCount}, (_,index) => index+1).join('\n');
        previousLineCount = lineCount;
      }
      count.value = Array.from(input.value).length + ' 字符';
      numbers.style.transform = `translateY(${-input.scrollTop}px)`;
    }
    input.addEventListener('input', update);
    input.addEventListener('scroll', () => { numbers.style.transform = `translateY(${-input.scrollTop}px)`; });
    input.addEventListener('keydown', event => {
      if (event.key === 'Tab' && !event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey && !event.isComposing) {
        event.preventDefault();
        input.setRangeText('  ', input.selectionStart, input.selectionEnd, 'end');
        update();
      }
    });
    panel.addEventListener('pointerdown', () => front(panel));
    panel.addEventListener('focusin', () => front(panel));

    // Only the title is a drag handle; editing text never moves the window.
    let drag = null;
    handle.addEventListener('pointerdown', event => {
      if (event.button !== 0 || drag) return;
      event.preventDefault();
      handle.focus({preventScroll:true});
      drag = {id:event.pointerId, x:event.clientX, y:event.clientY, left:panel.offsetLeft, top:panel.offsetTop};
      handle.setPointerCapture(event.pointerId);
      panel.classList.add('dragging-window');
    });
    handle.addEventListener('pointermove', event => {
      if (!drag || drag.id !== event.pointerId) return;
      place(panel, drag.left + event.clientX - drag.x, drag.top + event.clientY - drag.y);
    });
    function stopDrag() { drag = null; panel.classList.remove('dragging-window'); }
    handle.addEventListener('pointerup', stopDrag);
    handle.addEventListener('pointercancel', stopDrag);
    handle.addEventListener('lostpointercapture', stopDrag);
    handle.addEventListener('keydown', event => {
      const delta = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];
      if (!delta) return;
      event.preventDefault(); event.stopPropagation();
      const step = event.shiftKey ? 40 : 10;
      place(panel, panel.offsetLeft + delta[0]*step, panel.offsetTop + delta[1]*step);
    });
    close.addEventListener('click', () => {
      editors.delete(panel); panel.remove();
      const remaining = [...editors].sort((a,b) => Number(b.style.zIndex)-Number(a.style.zIndex))[0];
      if (remaining) { front(remaining); remaining.querySelector('.window-handle').focus(); }
      else document.querySelector('#new-editor').focus();
    });
    update();
    if (focus) input.focus({preventScroll:true});
  }
  document.querySelector('#new-editor').addEventListener('click', () => createEditor());
  window.addEventListener('resize', () => editors.forEach(panel => place(panel, panel.offsetLeft, panel.offsetTop)));
  // The course hub is the first view. Learners open a scratch editor when needed.
})();
