(function () {
  const practice = window.PicRivalsPractice;
  const config = practice ? {} : (window.BATTLE_PICZ_SUPABASE || {});
  if (!window.BattlePiczBackend) return;
  const backend = new window.BattlePiczBackend(config);
  window.battlePiczBackend = backend;
  if (!backend.configured && !practice?.showLobby) return;

  const track = practice ? () => {} : window.PicRivalsAnalytics(backend);
  const game = document.getElementById('game');
  const ONBOARDING_KEY = 'battle-picz.onboarding-complete';
  const providerNames = {
    apple: 'Apple',
    google: 'Google',
    facebook: 'Facebook',
    twitter: 'X',
    email: 'Email'
  };
  let applicationStarted = false;
  const trigger = document.createElement('button');
  trigger.className = 'match-button';
  trigger.innerHTML = '<span class="match-button-dot"></span> Matches';
  trigger.setAttribute('aria-haspopup', 'dialog');

  const panel = document.createElement('section');
  panel.className = 'match-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-label', 'Your matches');
  panel.innerHTML = `
    <header class="matches-header pic-screen-header" aria-label="Pic Rivals">
      <div class="pic-header-brand"><span class="pic-brand-wordmark" aria-label="Pic Rivals"><img class="pic-brand-final-image" src="/assets/images/pic-rivals-wordmark-final.webp" alt="" aria-hidden="true" /></span></div>
      <div class="pic-header-actions">
        <div class="matches-balance pic-header-wallet"><span class="gold-coin" aria-hidden="true"></span><span class="matches-coins-value">0 COINS</span><button class="matches-add-coins pic-header-add" type="button" aria-label="Buy more coins" title="Buy coins">+</button></div>
        <button class="matches-settings pic-header-button" type="button" aria-label="Settings" title="Settings">⚙</button>
      </div>
      <h2 class="pic-visually-hidden">Your Battles</h2>
    </header>
    <section class="weekly-strip" aria-label="This week's tournament record">
      <div><span>THIS WEEK</span><strong class="weekly-record">0 WINS · 0 LOSSES</strong></div>
      <div><span>ENDS IN</span><strong class="weekly-countdown">—</strong></div>
      <button class="matches-test-week">TEST: END WEEK</button>
    </section>
    <div class="invite-banner" hidden>
      <strong>You’ve been challenged!</strong><span class="invite-banner-code"></span>
      <button class="invite-join">JOIN & PLAY</button>
    </div>
    <nav class="matches-tabs" aria-label="Match filters">
      <button data-tab="your-turn" class="active">My Turn <b>0</b></button>
      <button data-tab="waiting">Their Turn <b>0</b></button>
      <button data-tab="completed">Completed <b>0</b></button>
    </nav>
    <div class="matches-state" role="status" hidden></div>
    <div class="matches-pull" role="status" aria-live="polite"></div>
    <div class="matches-list" tabindex="0" aria-label="Games. Pull down and release to refresh, or press R." aria-keyshortcuts="R"></div>
    <footer class="matches-footer">
      <button class="matches-start" type="button" aria-haspopup="dialog" aria-controls="start-game-menu">▶ START GAME</button>
    </footer>
    <div id="start-game-menu" class="start-game-menu" hidden>
      <section class="start-game-card" role="dialog" aria-modal="true" aria-labelledby="start-game-title">
        <button class="start-game-close" type="button" aria-label="Close">×</button>
        <h2 id="start-game-title">Start a game</h2>
        <p>Who are you playing?</p>
        <div class="start-game-options">
          <button class="matches-new" type="button"><span aria-hidden="true">👥</span><span><strong>Challenge a friend</strong><small>Invite someone with a link</small></span><b aria-hidden="true">›</b></button>
          <button class="matches-random" type="button"><span aria-hidden="true">🎲</span><span><strong>Random opponent</strong><small>Find someone new to play</small></span><b aria-hidden="true">›</b></button>
          <button class="matches-code" type="button"><span aria-hidden="true">⌗</span><span><strong>Enter code</strong><small>Join a friend's challenge</small></span><b aria-hidden="true">›</b></button>
        </div>
      </section>
    </div>
    <div class="weekly-summary" hidden>
      <section class="weekly-summary-card" role="dialog" aria-modal="true" aria-labelledby="weekly-summary-title">
        <span class="weekly-cup">🏆</span>
        <p class="weekly-kicker">WEEK COMPLETE</p>
        <h2 id="weekly-summary-title">Weekly tournament results</h2>
        <button class="snap-dialog-close" type="button" aria-label="Close weekly results">×</button>
        <div class="weekly-result-grid">
          <div><strong data-weekly="wins">0</strong><span>Battles won</span></div>
          <div><strong data-weekly="losses">0</strong><span>Battles lost</span></div>
          <div><strong data-weekly="draws">0</strong><span>Draws</span></div>
        </div>
        <dl class="weekly-details">
          <div><dt>Completed battles</dt><dd data-weekly="matches">0</dd></div>
          <div data-weekly-expired hidden><dt>Challenges expired before an opponent joined</dt><dd data-weekly="expired">0</dd></div>
          <div><dt><span class="player-placeholder" aria-hidden="true"></span>Opponents played</dt><dd data-weekly="opponents">0</dd></div>
          <div><dt>Rounds played</dt><dd data-weekly="rounds">0</dd></div>
        </dl>
        <div class="weekly-coins">🪙 <strong data-weekly="coins">+0 COINS</strong><small>10 for your first visit each week + 5 per battle won</small></div>
        <button class="weekly-continue">START NEW WEEK!</button>
        <small class="weekly-preview-note" hidden>Test preview only — no coins awarded and the real week is unchanged.</small>
      </section>
    </div>`;
  game.append(trigger, panel);
  // Category/difficulty setup is a focused flow: no floating Matches shortcut.
  const categoryChooser = document.getElementById('categoryChooser');
  function syncCategoryNavigation() {
    if (!categoryChooser) return;
    if (!categoryChooser.classList.contains('hidden')) {
      trigger.hidden = true;
    } else if (applicationStarted && !panel.classList.contains('show')) {
      trigger.hidden = false;
    }
  }
  if (categoryChooser) {
    new MutationObserver(syncCategoryNavigation).observe(categoryChooser, {
      attributes: true, attributeFilter: ['class']
    });
    syncCategoryNavigation();
  }

  const showWelcomeScreen = window.PicRivalsCreateWelcomeScreen({config, backend, game, trigger, ONBOARDING_KEY, providerNames, startApplication});

  const list = panel.querySelector('.matches-list');
  list.addEventListener('error', event => {
    const image = event.target;
    if (image.matches?.('.match-card-avatar img')) image.remove();
  }, true);
  const state = panel.querySelector('.matches-state');
  const tabs = [...panel.querySelectorAll('.matches-tabs button')];
  const pullStatus = panel.querySelector('.matches-pull');
  const inviteBanner = panel.querySelector('.invite-banner');
  const inviteCodeLabel = panel.querySelector('.invite-banner-code');
  const joinButton = panel.querySelector('.invite-join');
  // Category chooser uses the exact same controls/behaviour as the lobby.
  // Keep one shared shop implementation and one native-IAP modal.
  document.querySelector('.category-add-coins')?.addEventListener('click', () => panel.querySelector('.matches-add-coins')?.click());
  window.PicRivalsInitBuyCoins({backend, panel});

  const weeklyRecord = panel.querySelector('.weekly-record');
  const weeklyCountdown = panel.querySelector('.weekly-countdown');
  const weeklySummary = panel.querySelector('.weekly-summary');
  const weeklyPreviewNote = panel.querySelector('.weekly-preview-note');
  const balanceLabel = panel.querySelector('.matches-balance');
  let activeTab = 'your-turn';
  let matches = [];
  let currentWeek = null;
  let previousWeek = null;
  let shownSummaryKey = '';
  let matchContext = null;
  let busy = false;

  function escapeHtml(value) {
    const element = document.createElement('span');
    element.textContent = String(value ?? '');
    return element.innerHTML;
  }

  function relativeTime(timestamp) {
    const seconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
    if (seconds < 60) return 'just now';
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    const days = Math.floor(seconds / 86400);
    return `${days}d ago`;
  }

  function matchUrl(item) {
    const url = new URL(location.href);
    url.searchParams.delete('challenge');
    url.searchParams.set('match', item.match.seed);
    url.searchParams.set('matchId', item.id);
    return url.toString();
  }

  function shareUrl(item) {
    return backend.buildShareUrl(item.match.invite_code);
  }

  function opponentName(item) {
    return item.opponent?.profiles?.display_name || (item.match.status === 'waiting' ? 'Waiting for player' : 'Opponent');
  }

  function opponentAvatar(item) {
    const profile = item.opponent?.profiles || {};
    const value = profile.avatar_url || profile.picture || '';
    if (!value) return '';
    try {
      const url = new URL(value, location.origin);
      return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
    } catch {
      return '';
    }
  }

  function exposeUnreadRoundResult(item) {
    const seenRound = Number(localStorage.getItem(`battle-picz.seen-round.${item.id}`) || 0);
    const resultRound = window.BattlePiczBackend.unreadCompletedRound(item, seenRound);
    if (!resultRound) return item;
    return {
      ...item,
      bucket: 'your-turn',
      action: 'result',
      currentRound: resultRound,
      resultRound,
      roundConfig: item.match.game_config?.rounds?.[String(resultRound)] || item.roundConfig
    };
  }

  function cardStatus(item) {
    if (item.bucket === 'completed') return item.result.toUpperCase();
    if (item.resultRound) return 'RESULTS READY';
    if (item.action === 'result') return 'RESULTS READY';
    if (item.hasActiveReceivedNudge) return 'THEY NUDGED YOU · YOUR TURN';
    if (item.action === 'accept') return 'NEW CHALLENGE';
    if (item.action === 'choose') return `CHOOSE ROUND ${item.currentRound}`;
    if (item.action === 'play') return 'READY TO PLAY';
    if (!item.opponent) return 'AWAITING FRIEND';
    return 'WAITING FOR THEIR TURN';
  }

  function primaryLabel(item) {
    if (item.bucket === 'completed') return 'REMATCH';
    if (item.action === 'accept') return 'ACCEPT';
    if (item.action === 'choose') return 'CHOOSE';
    if (item.action === 'play') return 'PLAY';
    if (item.action === 'result') return 'RESULT';
    return 'WAITING';
  }

  function renderCard(item) {
    const categoryKey = item.roundConfig?.category?.trim();
    const category = categoryKey
      ? window.BattlePiczCategories.catalogue.find(([id, name]) =>
          id === categoryKey.toUpperCase() || name.toLowerCase() === categoryKey.toLowerCase()
        )?.[1] || (categoryKey === categoryKey.toUpperCase() ? categoryKey.toLowerCase() : categoryKey)
      : 'Challenge';
    const avatar = opponentAvatar(item);
    const ageAt = item.lastPlayedAt || Date.parse(item.match.created_at);
    const agePrefix = item.lastPlayedAt ? '' : 'Created ';
    const age = ageAt ? new Date(ageAt) : null;
    const initials = window.picRivalsPlayerInitials(item.opponent ? opponentName(item) : "");
    const resultClass = item.bucket === 'completed' && !item.resultRound ? ` result-${item.result}` : '';
    const inviteAction = !item.opponent && item.match.invite_code
      ? `<button class="match-card-link" data-action="share" data-id="${item.id}">SHARE INVITE</button>` : '';
    // Completed matches have one clear primary action: REMATCH.
    const nudgeAction = item.bucket === 'waiting' && item.canNudge
      ? `<button class="match-card-link nudge-link" data-action="nudge" data-id="${item.id}">🔔 NUDGE</button>` : '';
    return `<article class="match-card${resultClass}">
      <div class="match-card-avatar" aria-hidden="true"><span class="player-initials">${escapeHtml(initials)}</span>${avatar ? `<img src="${escapeHtml(avatar)}" alt="">` : ''}</div>
      <div class="match-card-main">
        <div class="match-card-details">
          <div class="match-card-top"><strong>${escapeHtml(opponentName(item))}</strong></div>
          <div class="match-card-meta">Round ${item.currentRound} · ${escapeHtml(category)}</div>
          <div class="match-card-timing">
            ${age ? `<time class="match-card-age" data-age-prefix="${agePrefix}" datetime="${age.toISOString()}">${agePrefix}${relativeTime(ageAt)}</time>` : ''}
            ${inviteAction}${nudgeAction}
            <div class="match-card-status">${cardStatus(item)}</div>
          </div>
        </div>
        <div class="match-card-scoreboard">
          ${item.resultRound ? '<div class="match-card-score">Open Results to see the score</div>' : `<div class="match-card-score"><span>You <b>${item.myRoundsWon}</b></span><span class="match-card-score-separator" aria-hidden="true">–</span><span>Them <b>${item.theirRoundsWon}</b></span></div>`}
        </div>
      </div>
      <button class="match-card-primary" data-action="${item.bucket === 'completed' ? 'rematch' : item.action}" data-id="${item.id}" ${item.action === 'waiting' ? 'disabled' : ''}>${primaryLabel(item)}</button>
    </article>`;
  }

  let endedMatches = [];
  function renderEndedMatch({matchId, opponentName}) {
    return `<article class="match-card match-card-removed">
      <div class="match-card-avatar" aria-hidden="true"><span class="player-initials">?</span></div>
      <div class="match-card-details">
        <div class="match-card-top"><strong>${escapeHtml(opponentName || 'Opponent')}</strong></div>
        <p>Your opponent deleted their account.</p>
      </div>
      <button type="button" class="match-card-primary" data-action="remove-ended" data-id="${escapeHtml(matchId)}">Remove</button>
    </article>`;
  }

  function emptyMessage(tab) {
    if (tab === 'your-turn') return ['You’re all caught up', 'Start a new battle or check games waiting on friends.'];
    if (tab === 'waiting') return ['Nobody’s keeping you waiting', 'Battles you’ve played or invited friends to will appear here.'];
    return ['No completed battles yet', 'Battles finish when the UTC tournament week ends.'];
  }

  function render() {
    const keys = ['your-turn', 'waiting', 'completed'];
    const counts = Object.fromEntries(keys.map(key => [key, matches.filter(item => item.bucket === key).length]));
    counts['your-turn'] += endedMatches.length;
    tabs.forEach(tab => {
      tab.classList.toggle('active', tab.dataset.tab === activeTab);
      tab.querySelector('b').textContent = counts[tab.dataset.tab];
    });
    const visible = matches.filter(item => item.bucket === activeTab);
    state.hidden = true;
    const ended = activeTab === 'your-turn' ? endedMatches : [];
    if (!visible.length && !ended.length) {
      const [title, copy] = emptyMessage(activeTab);
      list.innerHTML = `<div class="matches-empty"><span>⚔</span><strong>${title}</strong><p>${copy}</p></div>`;
      return;
    }
    list.innerHTML = ended.map(renderEndedMatch).join('') + visible.map(renderCard).join('');
  }

  if (practice?.showLobby) {
    matches = practice.fixtures();
    currentWeek = { ...window.BattlePiczBackend.utcWeekWindow(), wins: 2, losses: 1, draws: 0 };
    balanceLabel.querySelector('.matches-coins-value').textContent = '503 COINS';
    panel.classList.add('show', 'practice-lobby');
    trigger.hidden = true;
    game.classList.remove('hidden');
    for (const control of panel.querySelectorAll('.pic-header-actions button')) control.disabled = true;
    const note = document.createElement('p');
    note.className = 'practice-lobby-note';
    note.textContent = 'Practice preview · sample battles and scores';
    list.before(note);
    tabs.forEach(tab => tab.addEventListener('click', () => {
      activeTab = tab.dataset.tab;
      render();
    }));
    list.addEventListener('click', event => {
      if (event.target.closest('.match-card-primary:not(:disabled)')) practice.openCategories();
    });
    const start = panel.querySelector('.matches-start');
    start.removeAttribute('aria-haspopup');
    start.removeAttribute('aria-controls');
    start.textContent = '▶ START PRACTICE';
    start.onclick = practice.openCategories;
    render();
    renderWeeklyRecord();
    window.picRivalsRevealMatchScreen?.();
    return;
  }

  function updateCountdown() {
    if (!currentWeek) return;
    const remaining = Math.max(0, currentWeek.end - Date.now());
    const days = Math.floor(remaining / 86400000);
    const hours = Math.floor((remaining % 86400000) / 3600000);
    const minutes = Math.floor((remaining % 3600000) / 60000);
    weeklyCountdown.textContent = `${days}D ${String(hours).padStart(2, '0')}H ${String(minutes).padStart(2, '0')}M · UTC`;
  }

  function renderWeeklyRecord() {
    if (!currentWeek) return;
    const drawText = currentWeek.draws ? ` · ${currentWeek.draws} ${currentWeek.draws === 1 ? 'DRAW' : 'DRAWS'}` : '';
    weeklyRecord.textContent = `${currentWeek.wins} ${currentWeek.wins === 1 ? 'WIN' : 'WINS'} · ${currentWeek.losses} ${currentWeek.losses === 1 ? 'LOSS' : 'LOSSES'}${drawText}`;
    updateCountdown();
  }

  function showWeeklySummary(summary, isPreview = false) {
    shownSummaryKey = isPreview ? '' : summary.playerId + '.' + summary.key;
    panel.querySelector('[data-weekly-expired]').hidden = !summary.expired;
    panel.querySelector('[data-weekly="expired"]').textContent = summary.expired || 0;
    panel.querySelector('[data-weekly="wins"]').textContent = summary.wins;
    panel.querySelector('[data-weekly="losses"]').textContent = summary.losses;
    panel.querySelector('[data-weekly="draws"]').textContent = summary.draws;
    panel.querySelector('[data-weekly="matches"]').textContent = summary.matchesPlayed;
    panel.querySelector('[data-weekly="opponents"]').textContent = summary.opponentsPlayed;
    panel.querySelector('[data-weekly="rounds"]').textContent = summary.roundsPlayed;
    panel.querySelector('[data-weekly="coins"]').textContent = `+${summary.coins} COINS`;
    weeklyPreviewNote.hidden = !isPreview;
    weeklySummary.hidden = false;
    window.picRivalsAnimateWeeklyResults(weeklySummary, summary.coins, { sound: !isPreview });
  }

  async function maybeShowPreviousWeek() {
    const summary = previousWeek;
    if (!summary || (!summary.matchesPlayed && !summary.expired && !summary.coins) || !weeklySummary.hidden) return;
    const key = `battle-picz.week-summary.${summary.playerId}.${summary.key}`;
    // Preserve acknowledgements already stored on this device, and sync them to the server.
    if (localStorage.getItem(key)) {
      backend.acknowledgeWeeklySummary(summary.key).catch(error =>
        console.warn('Could not sync weekly summary acknowledgement', error));
      return;
    }
    try {
      if (await backend.hasAcknowledgedWeeklySummary(summary.key)) {
        localStorage.setItem(key, 'shown');
        return;
      }
      if (previousWeek?.key === summary.key && weeklySummary.hidden) showWeeklySummary(summary);
    } catch (error) {
      // Don't repeatedly interrupt the player if the server is unreachable.
      console.warn('Weekly summary status unavailable', error);
    }
  }

  const offerAlertsAfterLogin = window.PicRivalsCreateAlertsPrompt({backend, game});

  function notifyAboutNudges() { /* Background push handles delivery. */ }

  let finishBusy = () => {};
  let refreshOnOpen = false;
  function setBusy(value, message, button) {
    finishBusy();
    busy = value;
    panel.classList.toggle('is-busy', value);
    list.setAttribute('aria-busy', String(value));
    if (!value) {
      if (refreshOnOpen) {
        refreshOnOpen = false;
        void loadMatches();
      }
      return;
    }
    if (button) {
      finishBusy = window.PicRivalsInlineWait.begin(button);
      return;
    }
    finishBusy = window.PicRivalsInlineWait.begin(state,{
      status:true,
      show:()=>{state.hidden=false;state.className='matches-state inline-wait-status';state.textContent=message || 'Refreshing battles…';},
      hide:()=>{if(state.className==='matches-state inline-wait-status')state.hidden=true;}
    });
  }

  function showError(error) {
    state.hidden = false;
    state.className = 'matches-state error';
    state.textContent = (error?.message || 'Connection lost. Your player has been kept.') + ' Pull down and release to retry, or use Settings to sign in.';
  }

  window.picRivalsReturnFromRemovedMatch = error => {
    if (error?.code !== 'OPPONENT_ACCOUNT_DELETED') return false;
    returnToLobby();
    return true;
  };

  async function loadMatches(message = 'Loading battles…') {
    if (busy) return;
    setBusy(true, message);
    try {
      const [dashboard, ended] = await Promise.all([
        backend.getWeeklyDashboard(),
        backend.getRemovedMatchNotices().catch(() => endedMatches)
      ]);
      endedMatches = ended;
      matches = dashboard.matches.map(exposeUnreadRoundResult);
      currentWeek = dashboard.current;
      previousWeek = dashboard.previous;
      balanceLabel.querySelector('.matches-coins-value').textContent = `${Number(dashboard.profile?.coins || 0).toLocaleString()} COINS`;
      render();
      renderWeeklyRecord();
      notifyAboutNudges();
      maybeShowPreviousWeek();
    } catch (error) {
      showError(error);
    } finally {
      setBusy(false);
    }
  }

  function open(tab) {
    if (tab) activeTab = tab;
    panel.classList.add('show');
    window.picRivalsRevealMatchScreen?.();
    trigger.hidden = true;
    if (busy) refreshOnOpen = true;
    else loadMatches();
  }

  function close() {
    panel.classList.remove('show');
    trigger.hidden = false;
  }

  const shareChallenge = window.PicRivalsInitInviteFriend({backend, game});


  trigger.onclick = () => open();
  // Only claim a downward gesture that began at the top of the games list.
  let pullStart = null;
  let pullDistance = 0;
  const pullThreshold = 65;
  function resetPull() {
    pullStart = null;
    pullDistance = 0;
    panel.style.removeProperty('--pull-distance');
    panel.style.removeProperty('--pull-rotation');
    panel.classList.remove('is-pulling', 'is-pull-refreshing');
    pullStatus.textContent = '';
  }
  async function refreshGames() {
    if (busy) return;
    pullStart = null;
    pullDistance = 0;
    panel.classList.remove('is-pulling');
    panel.classList.add('is-pull-refreshing');
    panel.style.setProperty('--pull-distance', '46px');
    pullStatus.textContent = 'Refreshing games…';
    try { await loadMatches(''); } finally { resetPull(); }
  }
  list.addEventListener('touchstart', event => {
    if (busy) return;
    resetPull();
    if (!busy && list.scrollTop <= 0 && event.touches.length === 1) {
      pullStart = { x: event.touches[0].clientX, y: event.touches[0].clientY };
    }
  }, { passive: true });
  list.addEventListener('touchmove', event => {
    if (!pullStart) return;
    if (event.touches.length !== 1) { resetPull(); return; }
    const dx = event.touches[0].clientX - pullStart.x;
    const dy = event.touches[0].clientY - pullStart.y;
    if (dy < 0 || Math.abs(dx) > Math.max(12, dy)) { resetPull(); return; }
    if (dy <= 8) return;
    if (event.cancelable) event.preventDefault();
    panel.classList.add('is-pulling');
    pullDistance = Math.min(dy, 110);
    panel.style.setProperty('--pull-rotation', `${pullDistance * 3}deg`);
    panel.style.setProperty('--pull-distance', `${Math.min(pullDistance * .55, 50)}px`);
    pullStatus.textContent = pullDistance >= pullThreshold ? 'Release to refresh' : 'Pull down to refresh';
  }, { passive: false });
  list.addEventListener('touchend', () => {
    const shouldRefresh = pullDistance >= pullThreshold;
    if (busy) return;
    if (shouldRefresh) void refreshGames();
    else resetPull();
  });
  list.addEventListener('touchcancel', () => { if (!busy) resetPull(); });
  list.addEventListener('keydown', event => {
    if (event.target === list && event.key.toLowerCase() === 'r' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      void refreshGames();
    }
  });
  window.addEventListener('battle-picz:profile-updated', () => loadMatches('Updating your profile…'));
  window.addEventListener('battle-picz:balance', event => {
    balanceLabel.querySelector('.matches-coins-value').textContent = `${Number(event.detail).toLocaleString()} COINS`;
  });
  window.addEventListener('battle-picz:settings-changed', event => {
    if (event.detail?.notificationsEnabled) notifyAboutNudges();
  });
  tabs.forEach(tab => tab.onclick = () => { activeTab = tab.dataset.tab; render(); });
  setInterval(() => {
    updateCountdown();
    for (const time of list.querySelectorAll('.match-card-age')) {
      time.textContent = `${time.dataset.agePrefix}${relativeTime(Date.parse(time.dateTime))}`;
    }
  }, 30_000);

  panel.querySelector('.matches-test-week').onclick = () => {
    if (!currentWeek) return;
    showWeeklySummary(currentWeek, true);
  };
  const continueWeek = panel.querySelector('.weekly-continue');
  const closeWeek = weeklySummary.querySelector('.snap-dialog-close');
  async function dismissWeek(event) {
    if (weeklySummary.querySelector('[data-pending="true"]')) return;
    const acknowledged = shownSummaryKey;
    shownSummaryKey = '';
    if (acknowledged) {
      const key = `battle-picz.week-summary.${acknowledged}`;
      localStorage.setItem(key, 'shown');
      try {
        await window.PicRivalsInlineWait.run(event.currentTarget, () =>
          backend.acknowledgeWeeklySummary(acknowledged.slice(-10)));
      } catch (error) {
        console.warn('Will retry syncing weekly summary acknowledgement', error);
      }
    }
    weeklySummary.hidden = true;
  }
  closeWeek.onclick = continueWeek.onclick = dismissWeek;

  window.PicRivalsInitStartGame({panel, backend, isBusy: () => busy, setBusy, showError, openMatch});

  list.onclick = async event => {
    const button = event.target.closest('button[data-action]');
    if (!button || busy) return;
    if (button.dataset.action === 'remove-ended') {
      const matchId = button.dataset.id;
      setBusy(true, undefined, button);
      try {
        await backend.removeEndedMatch(matchId);
        // Fetch the next ended match when removing one from a full page.
        if (endedMatches.length === 20) refreshOnOpen = true;
        endedMatches = endedMatches.filter(item => item.matchId !== matchId);
        render();
      } catch (error) {
        showError(error);
      } finally {
        setBusy(false);
      }
      return;
    }
    const item = matches.find(candidate => candidate.id === button.dataset.id);
    if (!item) return;
    const action = button.dataset.action;
    if (action === 'share') return shareChallenge(shareUrl(item));

    setBusy(true, undefined, button);
    try {
      if (['play', 'choose', 'result'].includes(action)) return await openMatch(item, item.resultRound);
      if (action === 'accept') {
        await backend.acceptMatch(item.id);
        return await openMatch(item);
      }
      if (action === 'nudge') {
        await backend.sendNudge(item.id);
        matches = (await backend.getMatchesDashboard()).map(exposeUnreadRoundResult);
        activeTab = 'waiting';
        render();
        state.hidden = false;
        state.className = 'matches-state success';
        state.textContent = 'Nudge sent. You can nudge them again in 6 hours.';
      }
      if (action === 'rematch') {
        const rematch = await backend.createRematch(item.id);
        return await openMatch({ id: rematch.match_id });
      }
    } catch (error) {
      if (error?.code !== 'OPPONENT_ACCOUNT_DELETED' &&
          await backend.hasRemovedMatchNotice(item.id).catch(() => false)) {
        error = {code:'OPPONENT_ACCOUNT_DELETED'};
      }
      if (!window.picRivalsReturnFromRemovedMatch(error)) showError(error);
    } finally {
      setBusy(false);
    }
  };

  let inviteCode = backend.inviteCodeFromLocation();
  function prepareInvite() {
    panel.classList.add('show');
    trigger.hidden = true;
    inviteBanner.hidden = false;
    inviteCodeLabel.textContent = 'Accept to play your round.';
    joinButton.onclick = async () => {
      if (busy) return;
      setBusy(true, 'Joining challenge…',joinButton);
      try {
        const match = await backend.joinChallenge(inviteCode);
        await openMatch({ id: match.id });
        inviteBanner.hidden = true;
      } catch (error) {
        showError(error);
      } finally { setBusy(false); }
    };
    loadMatches();
  }

  async function openMatch(item, requestedRound) {
    await backend.finalizeWeeklyTournaments();
    const context = await backend.getMatchContext(item.id);
    const url = new URL(matchUrl({ id: item.id, match: context.match }));
    url.searchParams.delete('screen');
    url.searchParams.delete('round');
    if (requestedRound) {
      url.searchParams.set('screen', 'results');
      url.searchParams.set('round', requestedRound);
    }
    history.pushState(history.state, '', url);
    window.addEventListener('popstate', () => location.reload(), { once: true });
    MATCH_ID = item.id;
    MATCH_SEED = context.match.seed;
    ROUND_MS = LIVE_ROUND_MS;
    await showMatch(context, url.searchParams);
  }

  async function initialiseMatch() {
    const params = new URLSearchParams(location.search);
    const matchId = params.get('matchId');
    if (!matchId) return open();
    panel.classList.add('show');
    setBusy(true, 'Connecting…');
    try {
      await backend.finalizeWeeklyTournaments();
      await showMatch(await backend.getMatchContext(matchId), params);
    } catch (error) {
      if (!window.picRivalsReturnFromRemovedMatch(error)) showError(error);
    } finally {
      setBusy(false);
    }
  }

  async function showMatch(context, notificationParams) {
    matchContext = context;
    const matchId = context.match.id || MATCH_ID;
    window.BATTLE_PICZ_MATCH = matchContext;
    const ownNameValue = matchContext.me?.profiles?.display_name || 'YOU';
    const opponentNameValue = matchContext.opponent?.profiles?.display_name || 'OPPONENT';
    const ownLabel = document.querySelector('.pname.me');
    const opponentLabel = document.querySelector('.pname.opp');
    if (ownLabel) { ownLabel.textContent = ownNameValue; ownLabel.title = ownNameValue; ownLabel.setAttribute("aria-label", ownNameValue); }
    if (opponentLabel) { opponentLabel.textContent = opponentNameValue; opponentLabel.title = opponentNameValue; opponentLabel.setAttribute("aria-label", opponentNameValue); }
    const summaryOwnLabel = document.querySelector('.summary-players > span:first-child');
    const summaryOpponentLabel = document.querySelector('.summary-players > span:last-child');
    if (summaryOwnLabel) summaryOwnLabel.textContent = ownNameValue;
    if (summaryOpponentLabel) summaryOpponentLabel.textContent = opponentNameValue;
    const seenRoundKey = `battle-picz.seen-round.${matchId}`;
    const lastCompletedRound = matchContext.roundResults.length;
    const lastSeenRound = Number(localStorage.getItem(seenRoundKey) || 0);
    const requestedRound = Number(notificationParams.get('round'));
    if (notificationParams.get('screen') === 'results' &&
        Number.isSafeInteger(requestedRound) && requestedRound > 0 &&
        requestedRound <= lastCompletedRound) {
      const resultContext = backend.contextForRound(matchContext, requestedRound);
      if (resultContext.ownTurn && resultContext.opponentTurn) {
        window.BATTLE_PICZ_MATCH = resultContext;
        window.BATTLE_PICZ_NEXT_CONTEXT = matchContext;
        close();
        window.showBattlePiczMatchResult?.(resultContext);
        return;
      }
    }
    // A turn notification targets the currently playable round. If it is stale,
    // use the normal results/waiting flow rather than replaying a submitted turn.
    if (notificationParams.get('screen') === 'game' &&
        ((matchContext.canChoose && !matchContext.roundConfig) || matchContext.canPlay)) {
      await window.startBattlePicz?.(matchContext);
      close();
    } else if (lastCompletedRound > lastSeenRound) {
      const nextContext = matchContext;
      const resultContext = backend.contextForRound(matchContext, lastCompletedRound);
      window.BATTLE_PICZ_MATCH = resultContext;
      window.BATTLE_PICZ_NEXT_CONTEXT = nextContext;
      close();
      window.showBattlePiczMatchResult?.(resultContext);
    } else if (matchContext.match.status === 'complete') {
      window.BATTLE_PICZ_MATCH = matchContext;
      close();
      window.showBattlePiczMatchResult?.(matchContext);
    } else if (matchContext.ownTurn) {
      window.BattlePiczProgress?.clear(localStorage, matchId, matchContext.currentRound || 1);
      if (matchContext.opponentTurn) {
        close();
        window.showBattlePiczMatchResult?.(matchContext);
      } else {
        open('waiting');
        state.hidden = false;
        state.className = 'matches-state success';
        state.textContent = matchContext.opponent
          ? 'Round saved. Your friend’s turn now.'
          : 'Round saved. Send the invite link and wait for your friend.';
      }
    } else if ((matchContext.canChoose && !matchContext.roundConfig) || matchContext.canPlay) {
      await window.startBattlePicz?.(matchContext);
      close();
    } else {
      open('waiting');
    }
  }

  window.battlePiczSaveRound = async (payload, setMessage) => {
    if (!matchContext) throw new Error('Match is not ready');
    const nextContext = await window.picRivalsPersistRound(backend, matchContext.match.id, payload, setMessage);
    const resultContext = backend.contextForRound(nextContext, payload.roundNo);
    matchContext = nextContext;
    window.BATTLE_PICZ_NEXT_CONTEXT = nextContext;
    window.BATTLE_PICZ_MATCH = nextContext;
    return resultContext;
  };

  let checkingRemovedMatch = false;
  document.addEventListener('visibilitychange', async () => {
    const matchId = matchContext?.match?.id;
    if (document.hidden || !matchId || panel.classList.contains('show') || checkingRemovedMatch) return;
    checkingRemovedMatch = true;
    try {
      if (await backend.hasRemovedMatchNotice(matchId) && matchContext?.match?.id === matchId) {
        window.picRivalsReturnFromRemovedMatch({code:'OPPONENT_ACCOUNT_DELETED'});
      }
    } catch {
      // Connection recovery remains with the next game action.
    } finally {
      checkingRemovedMatch = false;
    }
  });

  function startApplication() {
    if (applicationStarted) return;
    applicationStarted = true;
    track('activity');
    if (inviteCode) prepareInvite();
    else initialiseMatch();
    setTimeout(offerAlertsAfterLogin, 600);
  }

  window.addEventListener('battle-picz:auth-linked', event => {
    if (!event.detail?.error) setTimeout(offerAlertsAfterLogin, 300);
  });

  async function bootstrap() {
    // Auth may fall back to the original production domain. Return the fragment
    // to the branded app before consuming it or starting a guest session here.
    const callback = new URLSearchParams((location.hash || '').slice(1));
    const isAuthReturn = ['access_token', 'error', 'error_description'].some(key => callback.has(key));
    if (location.origin === 'https://battle-picz-game.vercel.app' && isAuthReturn) {
      const pending = backend.readPendingAuth();
      if (!pending || Date.now() - pending.startedAt > 60 * 60 * 1000) {
        location.replace('https://pic-rivals.vercel.app/' + location.search + location.hash);
        return;
      }
    }
    let authResult = null;
    let authError = null;
    try {
      const pendingInvite = backend.readPendingAuth?.()?.inviteCode;
      authResult = await backend.completeAuthRedirect();
      if (authResult?.user && !inviteCode) inviteCode = pendingInvite;
      if (authResult?.user) {
        localStorage.setItem(ONBOARDING_KEY, 'linked');
        track('auth_return', ['google','email'].includes(authResult.provider) ? authResult.provider : 'account');
      }
    } catch (error) {
      authError = error;
      track('auth_failure','account');
    }
    const onboarded = Boolean(localStorage.getItem(ONBOARDING_KEY));
    if (!authResult?.user && (onboarded || backend.readSession())) {
      const state = await backend.checkSavedPlayer();
      if (state === 'retry') {
        window.picRivalsRevealMatchScreen?.();
        const dialog = document.createElement('dialog');
        const message = document.createElement('p');
        message.textContent = 'Couldn’t check your player. Your saved game is still on this device.';
        const retry = document.createElement('button');
        retry.textContent = 'Try again';
        retry.onclick = () => location.reload();
        dialog.oncancel = event => event.preventDefault();
        dialog.append(message, retry);
        document.body.append(dialog);
        dialog.showModal();
        return;
      }
      if (state === 'welcome') {
        localStorage.removeItem(ONBOARDING_KEY);
        showWelcomeScreen(authError?.message || '');
        return;
      }
    }
    if (onboarded) startApplication();
    else showWelcomeScreen(authError?.message || '');
    if (onboarded && (authResult || authError)) {
      setTimeout(() => window.dispatchEvent(new CustomEvent('battle-picz:auth-linked', {
        detail: authError
          ? { error: authError.message || 'Could not complete sign-in.' }
          : { provider: authResult.provider, linked: authResult.linked, user: authResult.user }
      })), 0);
    }
  }

  bootstrap();
})();
