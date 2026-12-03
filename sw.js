/* Network-first public app shell. Never cache authenticated requests or API data. */
const SHELL_CACHE = 'pic-rivals-public-shell-20261203-1';
const SHELL = [
  "/",
  "/multiplayer.css",
  "/settings.css",
  "/game.css?v=screen-refactor-1",
  "/categories.css?v=inline-wait-2",
  "/ui/inline-wait.css?v=1",
  "/playroom.css?v=stable-shop-1",
  "/ui/inline-wait.js?v=2",
  "/ui/screens/match-loading.js?v=offline-start-1",
  "/questions.js",
  "/category-pictures.js",
  "/categories.js?v=inline-wait-2",
  "/supabase-config.js",
  "/multiplayer.js",
  "/game-state.js",
  "/image-preloader.js?v=connection-recovery-1",
  "/ui/game-assets.js?v=screen-refactor-1",
  "/ui/game-engine.js?v=offline-lobby-1",
  "/ui/popups/coin-reward.js?v=screen-refactor-1",
  "/ui/popups/pause-menu.js?v=offline-lobby-1",
  "/ui/popups/power-up-shop.js?v=stable-shop-1",
  "/ui/popups/round-intro.js?v=screen-refactor-1",
  "/ui/power-ups.js?v=screen-refactor-1",
  "/ui/screens/category-screen.js?v=inline-wait-1",
  "/ui/screens/round-results-screen.js?v=offline-lobby-1",
  "/ui/game-bootstrap.js?v=screen-refactor-1",
  "/preferences.js",
  "/sounds.js",
  "/rewards.js",
  "/ui/screens/welcome-screen.js?v=inline-wait-2",
  "/ui/popups/buy-coins.js?v=inline-wait-2",
  "/ui/popups/alerts-prompt.js?v=screen-refactor-1",
  "/ui/popups/invite-friend.js?v=screen-refactor-1",
  "/ui/popups/start-game.js?v=inline-wait-2",
  "/multiplayer-ui.js?v=offline-start-1",
  "/push.js",
  "/settings-ui.js?v=inline-wait-2",
  "/manifest.webmanifest?v=user-uploaded-final-5",
  "/assets/app-icon-192.png?v=user-uploaded-final-5",
  "/assets/images/pic-rivals-wordmark-final.webp",
  "/assets/fonts/nunito-extra-bold.ttf",
  "/assets/ui/cream-playroom.svg",
  "/assets/ui/playroom-sprites.png"
];
const SHELL_SET = new Set(SHELL);
self.addEventListener('install', event => {
  event.waitUntil((async()=>{
    const cache=await caches.open(SHELL_CACHE);
    await cache.addAll(SHELL.map(path=>new Request(path,{cache:'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => event.waitUntil((async()=>{
  await self.clients.claim();
  // Keep at most the previous release for a still-open older client.
  const old=(await caches.keys()).filter(k=>k.startsWith('pic-rivals-public-shell-')&&k!==SHELL_CACHE);
  for(const key of old.slice(0,-1))await caches.delete(key);
})()));
async function fetchPublic(request,key) {
  const cache=await caches.open(SHELL_CACHE);
  const fallback=await cache.match(key);
  if (fallback && self.navigator.onLine === false) return fallback;
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),4000);
  try {
    const response=await fetch(request,{signal:controller.signal});
    if(response.ok || !fallback)return response;
    return fallback;
  } catch(error) {
    if(fallback)return fallback;
    throw error;
  } finally {clearTimeout(timer);}
}
self.addEventListener('fetch', event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin)return;
  if(request.mode==='navigate' && (url.pathname==='/'||url.pathname==='/index.html')){
    event.respondWith(fetchPublic(request,'/'));
    return;
  }
  const key=url.pathname+url.search;
  if(SHELL_SET.has(key)&&key!=='/'&&!request.headers.has('authorization')){
    event.respondWith(fetchPublic(request,key));
  }
});
self.addEventListener('push', event => {
  let data = {};
  try { data = event.data?.json() || {}; } catch {}
  event.waitUntil(self.registration.showNotification((data.title || 'Pic Rivals').replace(/battle[\s_-]*picz/gi, 'Pic Rivals'), {
    body: (data.body || 'Open Pic Rivals to see your latest battles.').replace(/battle[\s_-]*picz/gi, 'Pic Rivals'),
    icon: '/assets/app-icon-512.png?v=user-uploaded-final-5', badge: '/assets/app-icon-192.png?v=user-uploaded-final-5',
    tag: data.tag || 'pic-rivals', data: { url: data.url || '/' }
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  let url;
  try { url = new URL(event.notification.data?.url || '/', self.location.origin); }
  catch { url = new URL('/', self.location.origin); }
  // Keep older push links on the installation that received them.
  if (['https://battle-picz-game.vercel.app', 'https://pic-rivals.vercel.app'].includes(url.origin)) {
    url = new URL(self.location.origin + url.pathname + url.search + url.hash);
  }
  if (url.origin !== self.location.origin) url = new URL('/', self.location.origin);
  event.waitUntil((async () => {
    // Preserve the tap across iOS Home Screen launches that ignore openWindow's URL.
    // Only a deliberate tap writes this; receiving an alert never redirects play.
    try {
      const cache = await caches.open('battle-picz-notification-navigation');
      await cache.put('/__notification-target', new Response(JSON.stringify({url: url.href, at: Date.now()})));
    } catch { /* Normal navigation still works without Cache Storage. */ }
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const client = windows.find(w => new URL(w.url).origin === self.location.origin);
    if (client) {
      // A notification tap explicitly requests navigation, even when the URL is
      // unchanged: the app may currently be displaying its lobby or old results.
      try {
        const navigated = await client.navigate(url.href);
        if (navigated) {
          await navigated.focus();
          navigated.postMessage?.({type: 'battle-picz:notification-tap'});
          return;
        }
      } catch { /* Fall back to a new app window if the old one closed. */ }
    }
    const opened = await self.clients.openWindow(url.href);
    opened?.postMessage?.({type: 'battle-picz:notification-tap'});
  })());
});
