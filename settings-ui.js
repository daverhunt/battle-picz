(function () {
  const game = document.getElementById('game');
  const backend = window.battlePiczBackend;
  const prefs = window.battlePiczPreferences;
  const settingsButton = document.querySelector('.matches-settings');
  if (!game || !backend || !prefs || !settingsButton) return;

  const config = window.BATTLE_PICZ_SUPABASE || {};
  const providerLabels = {apple:'Apple', google:'Google', email:'Email', facebook:'Facebook', twitter:'X'};
  const screen = document.createElement('section');
  screen.className = 'settings-screen';
  screen.hidden = true;
  screen.setAttribute('role', 'dialog');
  screen.setAttribute('aria-modal', 'true');
  screen.setAttribute('aria-label', 'Settings');
  screen.innerHTML = `
    <header class="settings-header">
      <button class="settings-back" type="button" aria-label="Back to matches">‹</button>
      <span class="snap-screen-brand"><img src="/assets/images/pic-rivals-wordmark-final.webp" alt="Pic Rivals"></span>
    </header>
    <div class="settings-scroll">
      <h2 class="settings-title">Settings</h2>
      <h3 class="settings-section-title">Profile</h3>
      <section class="settings-card">
        <div class="settings-profile">
          <div class="settings-avatar" aria-hidden="true"><span class="player-initials">P</span></div>
          <div><h3 class="settings-player-name">Player</h3><p class="settings-account-status">Guest account · this device</p></div>
        </div>
        <div class="settings-stats">
          <div><strong data-stat="coins">—</strong><span>Coins</span></div>
          <div><strong data-stat="xp">—</strong><span>XP</span></div>
          <div><strong data-stat="wins">—</strong><span>Wins</span></div>
        </div>
        <button class="settings-row settings-edit-name" type="button">
          <span class="settings-row-icon">✎</span><span><strong>Player name</strong><small>Change the name friends see</small></span><span class="settings-chevron">›</span>
        </button>
      </section>

      <h3 class="settings-section-title settings-account-linking">Secure your progress</h3>
      <section class="settings-card settings-account-linking">
        <div class="settings-link-status">Guest games stay with this browser. Link a sign-in later to keep games, coins and XP when you change device.</div>
        <div class="settings-link-buttons">
          <button type="button" data-provider="apple">Apple</button>
          <button type="button" data-provider="google">Google</button>
          <button type="button" data-provider="email">Email</button>
          ${['facebook', 'twitter'].filter(provider => config.authProviders?.[provider]).map(provider =>
            `<button type="button" data-provider="${provider}">${providerLabels[provider]}</button>`).join('')}
        </div>
        <button type="button" class="settings-google-signin">Sign in to existing Google account</button>
        <div class="settings-link-status">Already played with Google? Sign in to restore that player. Linking above adds Google to this guest; it does not merge accounts.</div>
        <div class="settings-link-status settings-provider-status" role="status" aria-live="polite">Account linking will activate when the chosen Supabase providers are configured.</div>
      </section>

      <h3 class="settings-section-title">Game</h3>
      <section class="settings-card">
        <div class="settings-row">
          <span class="settings-row-icon">♪</span><span><strong>Sound effects</strong><small>Master preference for game audio</small></span>
          <button class="settings-switch settings-sound" type="button" role="switch" aria-label="Sound effects"></button>
        </div>
        <div class="settings-row">
          <span class="settings-row-icon">≡</span><span><strong>Round scores</strong><small>How score cards open by default</small></span>
          <div class="settings-segment" aria-label="Round score display"><button type="button" data-detail="false">Summary</button><button type="button" data-detail="true">Detailed</button></div>
        </div>
        <div class="settings-row">
          <span class="settings-row-icon">♢</span><span><strong>Turn alerts</strong><small class="settings-notification-copy">Turn, result and nudge alerts</small></span>
          <button class="settings-switch settings-notifications" type="button" role="switch" aria-label="Turn alerts"></button>
        </div>
      </section>
      <button type="button" class="settings-row settings-test-push">Send test alert</button>
      <button type="button" class="settings-logout">↪ LOG OUT</button>
      <p class="settings-logout-status" role="status" aria-live="polite"></p>
      <p><a href="/privacy.html">Privacy Policy</a></p>
      <button type="button" class="settings-logout settings-delete-account">Delete account</button>
      <p class="settings-delete-status" role="status" aria-live="polite"></p>
      <p class="settings-version">PIC RIVALS · TEST BUILD</p>
    </div>
    <div class="settings-modal" hidden>
      <form class="settings-modal-card">
        <h3>Change player name</h3><p>This is what your friends will see.</p>
        <input name="display-name" minlength="2" maxlength="24" autocomplete="nickname" required>
        <div class="settings-modal-actions"><button class="settings-cancel-name" type="button">Cancel</button><button class="settings-save-name" type="submit">Save name</button></div>
        <div class="settings-modal-status" role="status" aria-live="polite"></div>
      </form>
    </div>
    <div class="settings-modal settings-email-modal" hidden>
      <form class="settings-modal-card settings-email-link-form">
        <h3>Secure with email</h3><p>We’ll send a verification link. Your current games, coins and XP stay with this player.</p>
        <input name="email" type="email" maxlength="254" autocomplete="email" placeholder="you@example.com" required>
        <div class="settings-modal-actions"><button class="settings-cancel-email" type="button">Cancel</button><button class="settings-save-name" type="submit">Send link</button></div>
        <div class="settings-modal-status settings-email-status" role="status" aria-live="polite"></div>
      </form>
    </div>`;
  game.append(screen);

  const soundSwitch = screen.querySelector('.settings-sound');
  const notificationsSwitch = screen.querySelector('.settings-notifications');
  const modal = screen.querySelector('.settings-modal');
  const nameInput = modal.querySelector('input');
  const modalStatus = modal.querySelector('.settings-modal-status');
  const emailModal = screen.querySelector('.settings-email-modal');
  const emailInput = emailModal.querySelector('input');
  const emailStatus = emailModal.querySelector('.settings-email-status');
  let profile = null;

  function setSwitch(button, value) {
    button.setAttribute('aria-checked', String(Boolean(value)));
  }

  function notificationAvailable() {
    return Boolean(window.BattlePiczPush?.available());
  }

  function renderPreferences() {
    setSwitch(soundSwitch, prefs.soundEnabled);
    const detailed = prefs.roundDetail;
    screen.querySelectorAll('[data-detail]').forEach(button => {
      button.classList.toggle('active', button.dataset.detail === String(detailed));
    });
    setSwitch(notificationsSwitch, window.BattlePiczPush?.enabled);
    notificationsSwitch.disabled = false;
    screen.querySelector('.settings-notification-copy').textContent = window.BattlePiczPush?.status() || 'Loading alerts…';

  }

  function renderProfile() {
    if (!profile) return;
    const displayName = profile.display_name || 'Player';
    screen.querySelector('.settings-player-name').textContent = displayName;
    const avatar = screen.querySelector('.settings-avatar');
    avatar.querySelector('.player-initials').textContent = window.picRivalsPlayerInitials(displayName);
    screen.querySelector('[data-stat="coins"]').textContent = Number(profile.coins || 0).toLocaleString();
    screen.querySelector('[data-stat="xp"]').textContent = Number(profile.xp || 0).toLocaleString();
    screen.querySelector('[data-stat="wins"]').textContent = Number(profile.games_won || 0).toLocaleString();
    const session = backend.readSession();
    const user = session?.user || {};
    const providers = (user.identities || []).map(identity => identity.provider);
    const emailLinked = providers.includes('email') || Boolean(user.email_confirmed_at);
    const linked = emailLinked || providers.some(provider => provider !== 'anonymous');
    screen.querySelector('.settings-account-status').textContent = linked ? 'Linked account · progress secured' : 'Guest account · this device';
    screen.querySelectorAll('[data-provider]').forEach(button => {
      const connected = providers.includes(button.dataset.provider) ||
        (button.dataset.provider === 'email' && emailLinked);
      button.classList.toggle('connected', connected);
      button.textContent = `${providerLabels[button.dataset.provider]}${connected ? ' ✓' : ''}`;
      button.disabled = connected;
    });
    const avatarUrl = user.user_metadata?.avatar_url || user.user_metadata?.picture || '';
    const previousPhoto = avatar.querySelector('img');
    if (previousPhoto?.getAttribute('src') === avatarUrl) return;
    previousPhoto?.remove();
    if (avatarUrl && /^https?:\/\//i.test(avatarUrl)) {
      const image = document.createElement('img');
      image.alt = '';
      image.addEventListener('error', () => image.remove(), { once: true });
      image.src = avatarUrl;
      avatar.append(image);
    }
  }

  async function openSettings(button) {
    if (button?.dataset.pending) return;
    renderPreferences();
    const status = screen.querySelector('.settings-account-status');
    const finish = window.PicRivalsInlineWait.begin(button);
    try {
      profile = await backend.getProfile();
      renderProfile();
    } catch (error) {
      status.textContent = error?.message || 'Could not load profile';
    } finally { finish(); screen.hidden = false; }
  }

  const logoutButton = screen.querySelector('.settings-logout:not(.settings-delete-account)');
  logoutButton.onclick = async () => {
    const session = backend.readSession();
    const user = session?.user || {};
    const providers = (user.identities || []).map(identity => identity.provider);
    const linked = Boolean(user.email_confirmed_at) || providers.some(provider => provider !== 'anonymous');
    const message = linked
      ? 'Log out of Pic Rivals on this device? Your account, matches, coins and XP will be saved. Sign in again to restore them.'
      : 'Log out of your guest player? Guest progress may be inaccessible afterwards unless you linked a sign-in. Continue anyway?';
    if (!window.confirm(message)) return;
    logoutButton.disabled = true;
    const status = screen.querySelector('.settings-logout-status');
    status.textContent = '';
    const finish = window.PicRivalsInlineWait.begin(logoutButton);
    try {
      // Unregister this device's alerts for the outgoing account, if possible.
      if (window.BattlePiczPush?.enabled) {
        try { await window.BattlePiczPush.disable(); }
        catch (error) { console.warn('Could not remove push subscription before logout', error); }
      }
      await backend.signOut();
      // Display the welcome/login screen instead of silently creating a guest.
      localStorage.removeItem('battle-picz.onboarding-complete');
      sessionStorage.removeItem('battle-picz.pending-share-url');
      sessionStorage.removeItem('battle-picz.pending-share-code');
      location.replace(new URL('/', location.origin).toString());
    } catch (error) {
      status.textContent = error?.message || 'Could not log out. Please try again.';
      logoutButton.disabled = false;
    } finally { finish(); }
  };

  const deleteButton = screen.querySelector('.settings-delete-account');
  deleteButton.onclick = async () => {
    if (deleteButton.disabled || logoutButton.disabled) return;
    if (!window.confirm('Permanently delete your Pic Rivals account? Your profile, coins, unlocks and shared battles will be removed. This cannot be undone.')) return;
    const status = screen.querySelector('.settings-delete-status');
    deleteButton.disabled = true;
    logoutButton.disabled = true;
    status.textContent = '';
    try {
      await window.PicRivalsInlineWait.run(deleteButton, () => backend.deleteMyAccount());
      localStorage.removeItem('battle-picz.onboarding-complete');
      sessionStorage.removeItem('battle-picz.pending-share-url');
      sessionStorage.removeItem('battle-picz.pending-share-code');
      location.replace(new URL('/', location.origin).toString());
    } catch (error) {
      status.textContent = error?.message || 'Could not confirm account deletion. Please try again.';
      deleteButton.disabled = false;
      logoutButton.disabled = false;
    }
  };

  settingsButton.onclick = event => openSettings(event.currentTarget);
  screen.querySelector('.settings-back').onclick = () => { screen.hidden = true; };
  soundSwitch.onclick = () => {
    prefs.soundEnabled = !prefs.soundEnabled;
    renderPreferences();
    window.dispatchEvent(new CustomEvent('battle-picz:settings-changed', { detail: { soundEnabled: prefs.soundEnabled } }));
  };
  screen.querySelectorAll('[data-detail]').forEach(button => {
    button.onclick = () => {
      prefs.roundDetail = button.dataset.detail === 'true';
      renderPreferences();
    };
  });
  window.addEventListener('battle-picz:push-changed', renderPreferences);
  notificationsSwitch.onclick = async () => {
    if (notificationsSwitch.dataset.pending) return;
    try {
      await window.PicRivalsInlineWait.run(notificationsSwitch, () => window.BattlePiczPush.enabled
        ? window.BattlePiczPush.disable() : window.BattlePiczPush.enable());
      renderPreferences();
    } catch (error) { screen.querySelector('.settings-notification-copy').textContent = error.message; }
  };
  screen.querySelector('.settings-test-push').onclick = async event => {
    const button = event.currentTarget;
    if (button.dataset.pending) return;
    try {
      await window.PicRivalsInlineWait.run(button, () => window.BattlePiczPush.test());
      screen.querySelector('.settings-notification-copy').textContent = 'Test queued. Allow up to a minute for delivery.';
    } catch (error) { screen.querySelector('.settings-notification-copy').textContent = error.message; }
  };
  screen.querySelector('.settings-edit-name').onclick = () => {
    nameInput.value = profile?.display_name || '';
    modalStatus.textContent = '';
    modal.hidden = false;
    nameInput.focus({ preventScroll: true });
    nameInput.select();
  };
  screen.querySelector('.settings-cancel-name').onclick = () => { modal.hidden = true; };
  screen.querySelector('.settings-cancel-email').onclick = () => { emailModal.hidden = true; };
  modal.querySelector('form').onsubmit = async event => {
    event.preventDefault();
    const button = event.currentTarget.querySelector('[type=submit]');
    if (button.dataset.pending) return;
    modalStatus.textContent = '';
    try {
      const updated = await window.PicRivalsInlineWait.run(button, () => backend.updateDisplayName(nameInput.value));
      profile = { ...profile, ...updated };
      renderProfile();
      modal.hidden = true;
      window.dispatchEvent(new CustomEvent('battle-picz:profile-updated', { detail: updated }));
    } catch (error) {
      modalStatus.textContent = error?.message || 'Could not save your name';
    }
  };
  screen.querySelector('.settings-google-signin').onclick = async () => {
    const status = screen.querySelector('.settings-provider-status');
    status.textContent = 'Opening Google sign-in…';
    try {
      await window.PicRivalsInlineWait.run(screen.querySelector('.settings-google-signin'), () => backend.openOAuth('google'));
    } catch (error) {
      status.textContent = error.message || 'Could not open Google. Please retry.';
    }
  };
  screen.querySelectorAll('[data-provider]').forEach(button => {
    button.onclick = async () => {
      const provider = button.dataset.provider;
      const label = providerLabels[provider];
      const configured = config.authProviders?.[provider] === true;
      if (provider === 'email' && configured) {
        emailStatus.textContent = '';
        emailInput.value = '';
        emailInput.disabled = false;
        emailModal.hidden = false;
        emailInput.focus({ preventScroll: true });
        return;
      }
      if (configured && provider !== 'email') {
        const status = screen.querySelector('.settings-provider-status');
        status.textContent = `Opening ${label}…`;
        try {
          await window.PicRivalsInlineWait.run(button, () => backend.openOAuth(provider, { link: true }));
        } catch (error) {
          status.textContent = error?.message || `Could not start ${label} linking.`;
        }
        return;
      }
      screen.querySelector('.settings-provider-status').textContent = configured
        ? `${label} linking is not available in this test build yet.`
        : `${label} needs enabling in Supabase before account linking can go live.`;
    };
  });

  emailModal.querySelector('form').onsubmit = async event => {
    event.preventDefault();
    const button = event.currentTarget.querySelector('[type=submit]');
    if (button.dataset.pending || emailInput.disabled) return;
    emailStatus.textContent = '';
    try {
      await window.PicRivalsInlineWait.run(button, () => backend.linkEmailIdentity(emailInput.value));
      emailStatus.textContent = 'Email sent. Open the link on this device to finish securing your player.';
      emailInput.disabled = true;
    } catch (error) {
      emailStatus.textContent = error?.message || 'Could not send the verification email.';
    }
  };

  window.addEventListener('battle-picz:auth-linked', async event => {
    if (!event.detail?.error) return;
    await openSettings();
    const status = screen.querySelector('.settings-provider-status');
    status.textContent = event.detail.error;
  });
})();
