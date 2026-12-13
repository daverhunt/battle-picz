window.PicRivalsAnalytics = function (backend) {
  const submitted = new Set();

  function track(event, dimension = '') {
    const session = backend.readSession();
    if (!session?.user?.id || !session.access_token) return;
    const key = [session.user.id,new Date().toISOString().slice(0,10),event,dimension].join(':');
    if (submitted.has(key)) return;
    submitted.add(key);
    // Reporting never creates or refreshes an account and never retries a write.
    void Promise.resolve().then(() => backend.fetch(backend.url + '/rest/v1/rpc/record_pic_rivals_client_metric', {
      method:'POST',
      signal:AbortSignal.timeout(6000),
      headers:{
        apikey:backend.publishableKey,
        Authorization:'Bearer ' + session.access_token,
        'Content-Type':'application/json'
      },
      body:JSON.stringify({p_event:event,p_dimension:dimension})
    })).catch(() => {});
  }

  window.addEventListener('error',() => track('app_error','script'));
  window.addEventListener('unhandledrejection',() => track('app_error','promise'));
  window.addEventListener('pic-rivals:advertising',event => {
    const {operation,format} = event.detail || {};
    if (['request','impression','failure'].includes(operation) &&
        ['rewarded','interstitial','banner'].includes(format)) track('ad_' + operation,format);
  });
  document.addEventListener('visibilitychange',() => { if (!document.hidden) track('activity'); });
  return track;
};
