(() => {
  const backend = window.BATTLE_PICZ_SUPABASE;
  if (!backend?.url || !backend.publishableKey || new URLSearchParams(location.search).has('practice')) return;
  const platform = window.Capacitor?.getPlatform?.() || 'web';
  const ads = window.FlatWorldAdvertising.create({
    title:'pic-rivals', platform, storage:localStorage,
    // A native adapter must be registered before this script loads.
    provider:window.PicRivalsAdProvider,
    hasConsent:() => window.PicRivalsAdConsent?.canShowTestAds() === true,
    safeToShow:() => !document.hidden && !document.querySelector('dialog[open]') &&
      Boolean(document.querySelector('#roundSummary.show')),
    async fetchConfig(title,pPlatform) {
      const response = await fetch(backend.url + '/rest/v1/rpc/studio_ad_config', {
        method:'POST',
        signal:AbortSignal.timeout(6000),
        headers:{apikey:backend.publishableKey,'Content-Type':'application/json'},
        body:JSON.stringify({p_title:title,p_platform:pPlatform})
      });
      if (!response.ok) return null;
      return response.json();
    },
    emit:(operation,format) => window.dispatchEvent(new CustomEvent('pic-rivals:advertising',{
      detail:{operation,format}
    }))
  });
  const refresh = () => { if (!document.hidden) void ads.refresh(); };
  refresh();
  setInterval(refresh,5*60*1000);
  document.addEventListener('visibilitychange',refresh);
  window.PicRivalsAds = ads;
})();
