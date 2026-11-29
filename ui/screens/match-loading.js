(() => {
  const SHOW_DELAY_MS = 500;
  const loading = document.getElementById('matchLoading');
  const status = document.getElementById('matchLoadingStatus');
  let pending = null;
  let active = false;

  function showAfterDelay(message) {
    if (status) status.textContent = message;
    if (!loading) return;
    active = true;
    // Repeated status updates must not postpone the original deadline.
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
  const isMatch = new URLSearchParams(location.search).has('matchId');
  if (isMatch) showAfterDelay('Loading your battle…');

  window.addEventListener('DOMContentLoaded', () => {
    const back = document.getElementById('matchLoadingBack');
    if (isMatch && back) {
      back.hidden = false;
      back.onclick = () => {
        if (typeof saveProgress === 'function') saveProgress();
        if (typeof returnToLobby === 'function') returnToLobby();
      };
    }
  }, {once:true});
})();
