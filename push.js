(function () {
  let registration, subscribed = false, busy = false;
  let registeredSubscription;
  const available = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const ios = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const backend = () => window.battlePiczBackend;
  function changed() { window.dispatchEvent(new CustomEvent('battle-picz:push-changed')); }
  function status() {
    if (ios() && !installed()) return 'Open from your Home Screen to enable alerts';
    if (!available()) return 'Push alerts are not supported in this browser';
    if (Notification.permission === 'denied') return 'Notifications blocked. Allow them in device Settings';
    return subscribed ? 'Turn, result and nudge alerts are on' : 'Tap to enable turn, result and nudge alerts';
  }
  async function ready() {
    if (!available()) throw new Error(status());
    registration ||= await navigator.serviceWorker.register('/sw.js');
    return navigator.serviceWorker.ready;
  }
  async function save(subscription) {
    const userId = backend()?.readSession()?.user?.id;
    if (!userId) throw new Error('Sign in before enabling alerts');
    const data = subscription.toJSON();
    const key = JSON.stringify([userId, data]);
    if (key !== registeredSubscription) {
      await backend().rpc('register_web_push', { p_subscription: data });
      registeredSubscription = key;
    }
    subscribed = true;
    window.battlePiczPreferences.notificationsEnabled = true;
    changed();
  }
  async function enable() {
    if (busy) return;
    if (!available() || (ios() && !installed())) throw new Error(status());
    busy = true;
    try {
      // Must be called directly from a tap for iOS permission prompting.
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') throw new Error(status());
      const reg = await ready();
      const existing = await reg.pushManager.getSubscription();
      if (existing) { await save(existing); return; }
      const key = await backend().rpc('web_push_public_key');
      const bytes = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes });
      await save(sub);
    } finally { busy = false; changed(); }
  }
  async function disable() {
    const reg = await ready();
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      // A server error must not leave the old player's subscription on this device.
      const [remote, local] = await Promise.allSettled([
        backend().rpc('unregister_web_push', { p_endpoint: sub.endpoint }),
        sub.unsubscribe()
      ]);
      if (local.status === 'rejected' || local.value === false) {
        throw new Error('Could not turn off alerts on this device. Please retry.');
      }
      if (remote.status === 'rejected') console.warn('Local push subscription removed; server cleanup pending');
    }
    registeredSubscription = undefined;
    subscribed = false;
    window.battlePiczPreferences.notificationsEnabled = false;
    changed();
  }
  async function sync() {
    if (!available() || !backend()?.readSession()?.user?.id) return;
    const reg = await ready();
    const sub = await reg.pushManager.getSubscription();
    subscribed = false;
    if (sub && Notification.permission === 'granted') await save(sub);
    changed();
  }
  window.BattlePiczPush = { available, status, enable, disable, sync, get enabled() { return subscribed; },
    async test() { if (!subscribed) throw new Error('Enable alerts first'); await backend().rpc('test_web_push'); }
  };
  let routing = false;
  async function recoverNotificationTap() {
    if (routing || !('caches' in window)) return;
    routing = true;
    try {
      const cache = await caches.open('battle-picz-notification-navigation');
      const response = await cache.match('/__notification-target');
      if (!response) return;
      const target = await response.json();
      await cache.delete('/__notification-target');
      if (!Number.isFinite(target.at) || Date.now() - target.at > 120000 || target.at > Date.now()) return;
      const url = new URL(target.url, location.origin);
      if (url.origin !== location.origin || url.pathname !== '/') return;
      // The new page's normal bootstrap handles a URL already at its destination.
      if (location.href !== url.href) location.replace(url.href);
    } catch { /* A damaged/expired destination must never prevent normal startup. */ }
    finally { routing = false; }
  }
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').then(reg => reg.update()).catch(() => {});
    navigator.serviceWorker.addEventListener?.('message', event => {
      if (event.data?.type === 'battle-picz:notification-tap') recoverNotificationTap();
    });
  }
  window.addEventListener('pageshow', recoverNotificationTap);
  window.addEventListener('focus', recoverNotificationTap);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') recoverNotificationTap();
  });
  recoverNotificationTap();
  window.addEventListener('focus', () => sync().catch(() => {}));
  window.addEventListener('battle-picz:profile-updated', () => sync().catch(() => {}));
  sync().catch(() => {});
})();
