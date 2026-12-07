(() => {
  const SHOW_DELAY_MS = window.PicRivalsInlineWait?.DELAY_MS ?? 500;
  const loading = document.getElementById('matchLoading');
  const status = document.getElementById('matchLoadingStatus');
  let pending = null;
  let active = false;

  function showAfterDelay(message) {
    // A small board-local status is exclusively for actual picture downloads.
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
    active = false;
    if (pending !== null) clearTimeout(pending);
    pending = null;
    if (loading) {
      loading.hidden = true;
      loading.style.display = 'none';
    }
  };

  window.picRivalsPictureLoading = showAfterDelay;
})();
