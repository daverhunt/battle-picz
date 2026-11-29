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
    Object.assign(overlay.style, {position:'absolute',inset:'0',zIndex:'9999',display:'grid',
      placeItems:'center',background:'rgba(4,12,44,.84)',padding:'22px'});
    overlay.innerHTML = '<div style="width:100%;max-width:340px;border:2px solid #ff9b26;border-radius:20px;background:#103a83;color:white;padding:26px 20px;text-align:center;box-shadow:0 18px 60px #0008">' +
      '<div style="font-size:44px">🏆</div><h2 style="margin:10px 0">Round 1 complete!</h2>' +
      '<p style="line-height:1.5">Now challenge a friend to beat your score.</p>' +
      '<button data-invite-share style="width:100%;padding:15px;border:0;border-radius:12px;background:#ff9419;color:#192047;font-weight:900;font-size:17px">SHARE CHALLENGE</button>' +
      '<button data-invite-copy style="width:100%;margin-top:10px;padding:12px;border:1px solid #a4cfff;border-radius:12px;background:transparent;color:white;font-weight:700">COPY LINK</button>' +
      '<button data-invite-later style="margin-top:14px;padding:9px;border:0;background:transparent;color:#c9dcff">NOT NOW</button></div>';
    const dismiss = () => {overlay.remove(); onClose?.();};
    overlay.querySelector('[data-invite-share]').onclick = () => shareChallenge(backend.buildShareUrl(code));
    overlay.querySelector('[data-invite-copy]').onclick = async () => {
      const url = backend.buildShareUrl(code);
      try {await navigator.clipboard.writeText(url); overlay.querySelector('[data-invite-copy]').textContent='✓ LINK COPIED';}
      catch {window.prompt('Copy invite link:',url);}
    };
    overlay.querySelector('[data-invite-later]').onclick = dismiss;
    game.appendChild(overlay);
    return true;
  };
  return shareChallenge;
};
