(() => {
  const SHOW_DELAY_MS = window.PicRivalsInlineWait?.DELAY_MS ?? 500;
  const BOOT_DELAY_MS = SHOW_DELAY_MS;
  const loading = document.getElementById('matchLoading');
  const status = document.getElementById('matchLoadingStatus');
  const game = document.getElementById('game');
  let pending = null, bootTimer = null;
  let active = false;

  function finishBootstrap() {
    if (bootTimer !== null) clearTimeout(bootTimer);
    bootTimer = null;
    game?.classList.remove('match-booting','match-booting-slow');
  }

  function showAfterDelay(message) {
    // A small board-local status is exclusively for actual picture downloads.
    finishBootstrap();
    if (status) status.textContent = message;
    if (!loading) return;
    active = true;
    if (pending !== null || !loading.hidden) return;
    pending = setTimeout(() => {
      pending = null;
      if (!active) return;
      loading.hidden = false;
      loading.style.display = 'flex';
    }, SHOW_DELAY_MS);
  }

  window.picRivalsRevealMatchScreen = () => {
    finishBootstrap();
    active = false;
    if (pending !== null) clearTimeout(pending);
    pending = null;
    if (loading) {
      loading.hidden = true;
      loading.style.display = 'none';
    }
  };

  window.picRivalsPictureLoading = showAfterDelay;
  const isMatch = new URLSearchParams(location.search).has('matchId');
  if (isMatch && game) {
    // Keep the category layout as a neutral shell while resolving the match.
    // A slow connection gets inline feedback instead of a separate full-screen splash.
    game.classList.add('match-booting');
    bootTimer = setTimeout(() => {
      bootTimer = null;
      game.classList.add('match-booting-slow');
      const label = document.querySelector?.('#matchBootStatus [data-boot-message]');
      if (label && typeof navigator !== 'undefined' && navigator.onLine === false) label.textContent = 'No signal — reconnecting…';
    }, BOOT_DELAY_MS);
  }

})();
