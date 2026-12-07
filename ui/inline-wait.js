(function (root) {
  'use strict';
  const DELAY_MS = 500;
  const active = new WeakMap();
  function begin(element, {status=false, show, hide}={}) {
    if (!element) return () => {};
    active.get(element)?.();
    let finished = false;
    if (!status) {
      element.dataset.pending = 'true';
      element.setAttribute('aria-busy','true');
    }
    const timer = setTimeout(() => {
      if (finished) return;
      element.dataset.waiting = 'true';
      show?.();
    },DELAY_MS);
    const finish = () => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      delete element.dataset.pending;
      delete element.dataset.waiting;
      if (!status) element.setAttribute('aria-busy','false');
      hide?.();
      if (active.get(element) === finish) active.delete(element);
    };
    active.set(element,finish);
    return finish;
  }
  async function run(element, task, options) {
    const finish = begin(element,options);
    try { return await task(); }
    finally { finish(); }
  }
  function navigate(element, action) {
    const finish = begin(element);
    // Full document navigation takes over; restore the control if the page is
    // restored from history or if assigning the URL throws synchronously.
    const cleanup = () => { finish(); root.removeEventListener('pageshow',cleanup); };
    root.addEventListener('pageshow',cleanup);
    try { action(); } catch(error) { cleanup(); throw error; }
  }
  function block(container, message) {
    const dialog = document.createElement('dialog');
    dialog.className = 'pic-network-dialog';
    dialog.setAttribute('aria-label', 'Saving round');
    dialog.innerHTML = '<span class="inline-load-spinner" aria-hidden="true"></span><p role="status"></p>';
    const status = dialog.querySelector('p');
    const setMessage = (value) => { status.textContent = value; };
    setMessage(message);
    dialog.addEventListener('cancel', event => event.preventDefault());
    container.append(dialog);
    dialog.showModal();
    return {
      setMessage,
      close() { dialog.close(); dialog.remove(); },
      showError(message, returnToLobby) {
        dialog.setAttribute('aria-label', 'Round save failed');
        dialog.querySelector('.inline-load-spinner').remove();
        setMessage(message);
        const back = document.createElement('button');
        back.type = 'button';
        back.textContent = 'Back to lobby';
        back.onclick = returnToLobby;
        dialog.append(back);
        back.focus();
      }
    };
  }
  root.PicRivalsInlineWait = Object.freeze({DELAY_MS,begin,run,navigate,block});
})(window);
