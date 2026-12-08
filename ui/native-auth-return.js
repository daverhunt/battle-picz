window.PicRivalsListenForNativeAuth = async function (backend) {
  const scheme = backend.nativeAuthScheme;
  const app = window.Capacitor?.Plugins?.App;
  if (!scheme || !app) return false;

  function receive({url} = {}) {
    if (!url) return false;
    let callback;
    try { callback = new URL(url); } catch { return false; }
    const pending = backend.readPendingAuth();
    if (callback.protocol !== scheme + ':' || callback.host !== 'auth' ||
        !pending?.state || callback.pathname !== '/' + pending.state) return false;
    const data = new URLSearchParams({
      native_state: pending.state,
      native_code: callback.searchParams.get('code') || '',
      native_error: callback.searchParams.get('error_description') || callback.searchParams.get('error') || ''
    });
    if (location.hash.slice(1) === data.toString()) return false;
    window.Capacitor.Plugins.Browser?.close().catch(() => {});
    history.replaceState(null, '', '/#' + data);
    location.reload();
    return true;
  }

  await app.addListener('appUrlOpen', receive);
  return receive(await app.getLaunchUrl());
};
