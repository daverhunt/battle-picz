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
            <button class="welcome-auth welcome-google" type="button" data-provider="google">
              <span class="welcome-auth-icon welcome-google-icon" aria-hidden="true">G</span>
              <strong>CONTINUE WITH GOOGLE</strong>
              <span></span>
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
        if (provider === 'google' && configured) {
          setWelcomeBusy(true,button);
          setWelcomeStatus('');
          try {
            location.assign(await backend.beginOAuth('google'));
          } catch (error) {
            setWelcomeBusy(false);
            setWelcomeStatus(error?.message || 'Could not start Google sign-in.', true);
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
