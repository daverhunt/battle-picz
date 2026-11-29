(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BattlePiczImages = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function startAttempt(entry) {
    const image = new entry.ImageClass();
    image.fetchPriority = entry.priority;
    image.decoding = 'async';
    entry.image = image;
    entry.status = 'pending';
    let settled = false;
    entry.ready = new Promise(resolve => {
      const finish = success => {
        if (settled) return;
        settled = true;
        image.onload = image.onerror = null;
        if (entry.image === image) entry.status = success ? 'ready' : 'failed';
        resolve(success);
      };
      entry.cancelAttempt = () => {
        finish(false);
        // Cancel a stalled download without invalidating a successfully decoded image.
        image.removeAttribute?.('src');
      };
      image.onerror = () => finish(false);
      image.onload = async () => {
        try {
          if (image.decode) await image.decode();
          finish(image.naturalWidth > 0);
        } catch { finish(false); }
      };
      image.src = entry.url;
      if (image.complete && image.naturalWidth > 0 && image.onload) image.onload();
    });
  }
  function preloadRound(questions, ImageClass = Image) {
    return questions.map((question, index) => {
      const entry = {url:question.image, ImageClass, priority:index === 0 ? 'high' : 'low'};
      startAttempt(entry);
      return entry;
    });
  }
  async function waitForPicture(entry, timeoutMs = 15000) {
    entry.priority = entry.image.fetchPriority = 'high';
    let timer;
    try {
      return await Promise.race([entry.ready, new Promise(resolve => {
        timer = setTimeout(() => resolve(false), timeoutMs);
      })]);
    } finally { clearTimeout(timer); }
  }
  // Wake early on connectivity changes, but still poll when the device reports
  // online despite being unable to reach the image host.
  function waitToRetry(ms, signal, events = globalThis) {
    return new Promise(resolve => {
      let timer;
      const done = () => {
        clearTimeout(timer);
        events.removeEventListener?.('online',done);
        signal?.removeEventListener('abort',done);
        resolve();
      };
      timer = setTimeout(done,ms);
      events.addEventListener?.('online',done,{once:true});
      signal?.addEventListener('abort',done,{once:true});
      if (signal?.aborted) done();
    });
  }
  async function ensurePicture(entry, options = {}) {
    const {signal, timeoutMs=15000, retryBaseMs=1000, retryMaxMs=15000,
      isOnline=()=>globalThis.navigator?.onLine !== false,
      sleep=(ms)=>waitToRetry(ms,signal), onStatus=()=>{}} = options;
    let failures=0;
    for (;;) {
      if (signal?.aborted) return false;
      if (entry.status === 'ready') return true;
      if (entry.status === 'pending') {
        const ready=await waitForPicture(entry,timeoutMs);
        if (signal?.aborted) return false;
        if (ready) return true;
        if (entry.status === 'pending') entry.cancelAttempt();
      }
      onStatus(isOnline() ? 'retrying' : 'offline');
      await sleep(Math.min(retryMaxMs,retryBaseMs*2**Math.min(failures++,10)));
      if (signal?.aborted) return false;
      while (!isOnline()) {
        onStatus('offline');
        await sleep(retryMaxMs);
        if (signal?.aborted) return false;
      }
      onStatus('retrying');
      startAttempt(entry);
    }
  }
  return { preloadRound, waitForPicture, ensurePicture };
});
