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
  function withDeadline(task, ms=12000) {
    let timer;
    return Promise.race([
      Promise.resolve().then(task),
      new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Connection timed out. Please try again.')),ms);})
    ]).finally(()=>clearTimeout(timer));
  }
  function waitForOnline(ms=12000) {
    if (root.navigator?.onLine !== false) return Promise.resolve();
    return new Promise((resolve,reject)=>{
      let timer;
      const cleanup=()=>{clearTimeout(timer);root.removeEventListener('online',connected);};
      const connected=()=>{cleanup();resolve();};
      timer=setTimeout(()=>{cleanup();reject(new Error('No connection. Please try again when you have signal.'));},ms);
      root.addEventListener('online',connected,{once:true});
      if(root.navigator?.onLine!==false)connected();
    });
  }
  root.PicRivalsInlineWait = Object.freeze({DELAY_MS,begin,run,navigate,withDeadline,waitForOnline});
})(window);
