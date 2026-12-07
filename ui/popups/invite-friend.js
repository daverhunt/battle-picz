window.PicRivalsInitInviteFriend = function ({backend, game}) {
  async function shareChallenge(url) {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Pic Rivals', text: 'Can you beat my score on Pic Rivals?', url });
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      window.alert('Invite link copied. Paste it into a chat to challenge your friend.');
    } catch {
      window.prompt('Copy your Pic Rivals invite link:', url);
    }
  }
  window.sharePicRivalsChallenge = code => shareChallenge(backend.buildShareUrl(code));
  // Show once after the challenger's first completed round; sharing requires a user tap.
  window.showPicRivalsInvitePopup = (context, onClose) => {
    const match = context?.match || {};
    const code = match.invite_code || sessionStorage.getItem('battle-picz.pending-share-code');
    if (match.mode !== 'challenge' || match.status !== 'waiting' ||
        !code || context?.opponent || context?.currentRound !== 1) return false;
    const key = 'pic-rivals.share-prompt.' + match.id;
    if (sessionStorage.getItem(key)) return false;
    sessionStorage.setItem(key, 'shown');
    const overlay = document.createElement('div');
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Invite your friend');
    overlay.className = 'snap-invite-overlay';
    overlay.innerHTML = `
      <section class="snap-invite-card">
        <h2>Round 1 complete!</h2>
        <button data-invite-close class="snap-dialog-close" type="button" aria-label="Close invite">×</button>
        <p>Now challenge a friend to beat your score.</p>
        <button data-invite-share type="button">Share challenge</button>
        <button data-invite-copy type="button">Copy link</button>
        <button data-invite-later type="button">Not now</button>
      </section>`;
    const dismiss = () => {overlay.remove(); onClose?.();};
    overlay.querySelector('[data-invite-share]').onclick = () => shareChallenge(backend.buildShareUrl(code));
    overlay.querySelector('[data-invite-copy]').onclick = async () => {
      const url = backend.buildShareUrl(code);
      try {await navigator.clipboard.writeText(url); overlay.querySelector('[data-invite-copy]').textContent='✓ LINK COPIED';}
      catch {window.prompt('Copy invite link:',url);}
    };
    overlay.querySelector('[data-invite-later]').onclick = dismiss;
    overlay.querySelector('[data-invite-close]').onclick = dismiss;
    game.appendChild(overlay);
    return true;
  };
  return shareChallenge;
};
