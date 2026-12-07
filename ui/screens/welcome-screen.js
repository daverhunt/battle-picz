window.PicRivalsCreateWelcomeScreen = function ({config, backend, game, trigger, ONBOARDING_KEY, providerNames, startApplication}) {
  function showWelcomeScreen(initialError = '') {
    window.picRivalsRevealMatchScreen?.();
    trigger.hidden = true;
    const welcome = document.createElement('section');
    welcome.className = 'welcome-screen';
    welcome.setAttribute('role', 'dialog');
    welcome.setAttribute('aria-modal', 'true');
    welcome.setAttribute('aria-label', 'Choose how to play Pic Rivals');
    welcome.innerHTML = `
      <header class="welcome-hero">
        <h1 class="welcome-brand pic-brand-wordmark" aria-label="Pic Rivals"><img class="pic-brand-final-image" src="/assets/images/pic-rivals-wordmark-final.webp" alt="" aria-hidden="true" /></h1>
        <p>Reveal it. Name it. Beat your friends.</p>
        <div class="welcome-picture-mark" aria-hidden="true">
          <i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>
        </div>
      </header>
      <main class="welcome-card">
        <section class="welcome-options">
          <h2>Reveal. Guess. Win.</h2>
          <p>Picture battles with friends</p>
          <div class="welcome-auth-buttons">
            <button class="welcome-auth welcome-guest" type="button" data-auth="guest">
              <span class="welcome-auth-icon" aria-hidden="true">▶</span>
              <strong>PLAY AS GUEST</strong>
              <small>FASTEST</small>
            </button>
            <button class="welcome-auth welcome-apple" type="button" data-provider="apple">
              <span class="welcome-auth-icon" aria-hidden="true"><svg viewBox="0 0 32 32" focusable="false"><path d="M21.2 16.7c0-3.1 2.5-4.6 2.6-4.7-1.4-2.1-3.7-2.4-4.5-2.4-1.9-.2-3.7 1.1-4.7 1.1-1 0-2.6-1.1-4.2-1.1-2.1 0-4.1 1.2-5.2 3.1-2.2 3.9-.6 9.6 1.6 12.8 1.1 1.5 2.3 3.2 4 3.1 1.6-.1 2.2-1 4.2-1s2.5 1 4.2 1c1.7 0 2.8-1.5 3.9-3.1 1.2-1.8 1.7-3.5 1.8-3.6-.1 0-3.6-1.4-3.6-5.8zM18.1 7.6c.9-1.1 1.5-2.7 1.3-4.2-1.3.1-2.9.9-3.8 2-.8 1-1.6 2.6-1.4 4.1 1.5.1 3-.8 3.9-1.9z"/></svg></span>
              <strong>CONTINUE WITH APPLE</strong>
              <span></span>
            </button>
            <button class="welcome-auth welcome-google" type="button" data-provider="google">
              <span class="welcome-auth-icon welcome-google-icon" aria-hidden="true">G</span>
              <strong>CONTINUE WITH GOOGLE</strong>
              <span></span>
            </button>
            <button class="welcome-auth welcome-more" type="button" aria-expanded="false">
              <span class="welcome-auth-icon" aria-hidden="true">＋</span>
              <strong>MORE SIGN-IN OPTIONS</strong>
              <span aria-hidden="true">⌄</span>
            </button>
          </div>
          <div class="welcome-extra-options" hidden>
            <button class="welcome-auth welcome-facebook" type="button" data-provider="facebook">
              <span class="welcome-auth-icon" aria-hidden="true">f</span>
              <strong>CONTINUE WITH FACEBOOK</strong><span></span>
            </button>
            <button class="welcome-auth welcome-x" type="button" data-provider="twitter">
              <span class="welcome-auth-icon" aria-hidden="true">X</span>
              <strong>CONTINUE WITH X</strong><span></span>
            </button>
            <button class="welcome-auth welcome-email" type="button" data-provider="email">
              <span class="welcome-auth-icon" aria-hidden="true">@</span>
              <strong>CONTINUE WITH EMAIL</strong><span></span>
            </button>
          </div>
          <p class="welcome-device-note">Guest progress stays on this device. You can link an account later to keep your games, coins and XP.</p>
          <p class="welcome-legal">Read the <a href="/privacy.html">Privacy Policy</a>.</p>
        </section>
        <section class="welcome-name-step" hidden>
          <button class="welcome-name-back" type="button">‹ BACK</button>
          <div class="welcome-player-icon" aria-hidden="true"><span></span></div>
          <h2>YOUR PLAYER NAME</h2>
          <p>This is what your friends will see.</p>
          <form class="welcome-name-form">
            <label for="welcome-player-name">Player name</label>
            <input id="welcome-player-name" name="player-name" type="text" minlength="2" maxlength="24" autocomplete="nickname" placeholder="e.g. Dave" required>
            <small>2–24 characters. You can change it later.</small>
            <button class="welcome-start" type="submit">START PLAYING</button>
          </form>
        </section>
        <section class="welcome-email-step" hidden>
          <button class="welcome-email-back" type="button">‹ BACK</button>
          <div class="welcome-player-icon" aria-hidden="true"><span></span></div>
          <h2>SIGN IN WITH EMAIL</h2>
          <p>We’ll email you a secure sign-in link.</p>
          <form class="welcome-email-form">
            <label for="welcome-player-email">Email address</label>
            <input id="welcome-player-email" name="player-email" type="email" maxlength="254" autocomplete="email" placeholder="you@example.com" required>
            <small>New here? This creates your account. Returning players: use your existing account’s email.</small>
            <button class="welcome-start" type="submit">EMAIL MY SIGN-IN LINK</button>
          </form>
        </section>
        <div class="welcome-status" role="status" aria-live="polite"></div>
      </main>`;
    game.append(welcome);

    const options = welcome.querySelector('.welcome-options');
    const nameStep = welcome.querySelector('.welcome-name-step');
    const emailStep = welcome.querySelector('.welcome-email-step');
    const nameInput = welcome.querySelector('#welcome-player-name');
    const emailInput = welcome.querySelector('#welcome-player-email');
    const nameForm = welcome.querySelector('.welcome-name-form');
    const emailForm = welcome.querySelector('.welcome-email-form');
    const status = welcome.querySelector('.welcome-status');
    const moreButton = welcome.querySelector('.welcome-more');
    const extraOptions = welcome.querySelector('.welcome-extra-options');
    const authButtons = [...welcome.querySelectorAll('button')];

    let finishWelcome = () => {};
    function setWelcomeBusy(value, button) {
      finishWelcome();
      if(value) finishWelcome = window.PicRivalsInlineWait.begin(button || status,{status:!button});
      welcome.classList.toggle('is-busy', value);
      authButtons.forEach(button => { button.disabled = value; });
      nameInput.disabled = value;
      emailInput.disabled = value;
    }

    function setWelcomeStatus(message, isError = false) {
      status.textContent = message || '';
      status.classList.toggle('error', isError);
    }

    moreButton.onclick = () => {
      const expanded = moreButton.getAttribute('aria-expanded') === 'true';
      moreButton.setAttribute('aria-expanded', String(!expanded));
      extraOptions.hidden = expanded;
      moreButton.querySelector('strong').textContent = expanded
        ? 'MORE SIGN-IN OPTIONS' : 'FEWER SIGN-IN OPTIONS';
      moreButton.lastElementChild.textContent = expanded ? '⌄' : '⌃';
      setWelcomeStatus('');
    };

    welcome.querySelector('[data-auth="guest"]').onclick = () => {
      options.hidden = true;
      nameStep.hidden = false;
      setWelcomeStatus('');
      nameInput.focus({ preventScroll: true });
      backend.getProfile().then(profile => {
        const currentName = profile?.display_name || '';
        if (currentName && !/^Player\b/i.test(currentName) && !nameInput.value) {
          nameInput.value = currentName;
          nameInput.select();
        }
      }).catch(() => {});
    };

    welcome.querySelector('.welcome-name-back').onclick = () => {
      nameStep.hidden = true;
      options.hidden = false;
      setWelcomeStatus('');
    };

    welcome.querySelector('.welcome-email-back').onclick = () => {
      emailStep.hidden = true;
      options.hidden = false;
      setWelcomeStatus('');
    };

    if (config.nativeAuthScheme) {
      for (const button of welcome.querySelectorAll('[data-provider]')) {
        button.hidden = config.authProviders?.[button.dataset.provider] !== true;
      }
      moreButton.hidden = !extraOptions.querySelector('[data-provider]:not([hidden])');
    }
    welcome.querySelectorAll('[data-provider]').forEach(button => {
      button.onclick = async () => {
        const provider = button.dataset.provider;
        const label = providerNames[provider] || 'This option';
        const configured = config.authProviders?.[provider] === true;
        if (provider === 'email' && configured) {
          options.hidden = true;
          emailStep.hidden = false;
          setWelcomeStatus('');
          emailInput.focus({ preventScroll: true });
          return;
        }
        if (configured && provider !== 'email') {
          setWelcomeBusy(true,button);
          setWelcomeStatus('');
          try {
            await backend.openOAuth(provider);
            if (backend.nativeAuthScheme) setWelcomeBusy(false);
          } catch (error) {
            setWelcomeBusy(false);
            setWelcomeStatus(error?.message || `Could not start ${label} sign-in.`, true);
          }
          return;
        }
        setWelcomeStatus(configured
          ? `${label} is configured, but is not available in this test build yet.`
          : `${label} sign-in is ready to connect once its Supabase provider is configured. Play as Guest to test the game now.`
        );
      };
    });

    emailForm.onsubmit = async event => {
      event.preventDefault();
      setWelcomeBusy(true,emailForm.querySelector('button[type="submit"]'));
      setWelcomeStatus('');
      try {
        await backend.sendEmailSignIn(emailInput.value);
        setWelcomeBusy(false);
        setWelcomeStatus('Email sent. Open the link on this device to restore your player.');
      } catch (error) {
        setWelcomeBusy(false);
        setWelcomeStatus(error?.message || 'Could not send the sign-in email.', true);
      }
    };

    nameForm.onsubmit = async event => {
      event.preventDefault();
      const displayName = window.BattlePiczBackend.normaliseDisplayName(nameInput.value);
      if (!displayName) {
        setWelcomeStatus('Choose a player name between 2 and 24 characters.', true);
        nameInput.focus();
        return;
      }
      setWelcomeBusy(true,nameForm.querySelector('button[type="submit"]'));
      setWelcomeStatus('');
      try {
        await backend.updateDisplayName(displayName);
        localStorage.setItem(ONBOARDING_KEY, 'guest');
        setWelcomeBusy(false);
        welcome.remove();
        startApplication();
      } catch (error) {
        setWelcomeBusy(false);
        setWelcomeStatus(error?.message || 'Could not create your guest player. Try again.', true);
      }
    };

    if (initialError) setWelcomeStatus(initialError, true);
  }
  return showWelcomeScreen;
};
