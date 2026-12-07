window.PicRivalsCreateAlertsPrompt = function ({backend, game}) {
  const ALERT_PROMPT_PREFIX = 'pic-rivals.alerts-onboarding.';
  let alertsPromptOpen = false;

  function offerAlertsAfterLogin() {
    const push = window.BattlePiczPush;
    const userId = backend.readSession()?.user?.id;
    if (!userId || !push || alertsPromptOpen || !push.available() ||
        !('Notification' in window) || Notification.permission !== 'default' ||
        push.enabled) return;
    const key = ALERT_PROMPT_PREFIX + userId;
    const requiresInstall = /iPad|iPhone|iPod/.test(navigator.userAgent) &&
      !((window.matchMedia?.('(display-mode: standalone)').matches) || navigator.standalone === true);
    const previousPrompt = localStorage.getItem(key);
    if (previousPrompt === 'seen' || (previousPrompt === 'needs-install' && requiresInstall)) return;
    // An install hint on Safari should not suppress the real opt-in after installation.
    localStorage.setItem(key, requiresInstall ? 'needs-install' : 'seen');
    alertsPromptOpen = true;
    const dialog = document.createElement('div');
    dialog.className = 'pic-alert-intro';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-labelledby', 'pic-alert-intro-title');
    dialog.innerHTML = `
      <section class="pic-alert-intro-card">
        <button class="snap-dialog-close" type="button" aria-label="Close turn alerts">×</button>
        <h2 id="pic-alert-intro-title">Never miss your turn!</h2>
        <p>Enable alerts to get updates when a friend plays, when it's your turn and when a result is ready.</p>
        ${requiresInstall ? '<p class="pic-alert-install-note">On iPhone, first add Pic Rivals to your Home Screen using Safari’s Share menu, then open it from there to enable notifications.</p>' : ''}
        <p class="pic-alert-intro-status" role="status" aria-live="polite" hidden></p>
        <button class="pic-alert-intro-allow" type="button">${requiresInstall ? 'GOT IT' : 'OK, ENABLE ALERTS'}</button>
        <button class="pic-alert-intro-later" type="button">NOT NOW</button>
      </section>`;
    const done = () => { dialog.remove(); alertsPromptOpen = false; };
    dialog.querySelector('.pic-alert-intro-later').onclick = done;
    dialog.querySelector('.snap-dialog-close').onclick = done;
    dialog.querySelector('.pic-alert-intro-allow').onclick = () => {
      if (requiresInstall) { done(); return; }
      const allow = dialog.querySelector('.pic-alert-intro-allow');
      // The permission request must start synchronously from this tap on iOS.
      if (allow.disabled) return;
      const result = window.PicRivalsInlineWait.run(allow, () => push.enable());
      allow.disabled = true;
      const status = dialog.querySelector('.pic-alert-intro-status');
      Promise.resolve(result).then(done).catch(error => {
        status.hidden = false;
        status.textContent = error?.message || push.status();
        allow.disabled = false;
        if (Notification.permission === 'denied') allow.hidden = true;
      });
    };
    game.appendChild(dialog);
  }
  return offerAlertsAfterLogin;
};
