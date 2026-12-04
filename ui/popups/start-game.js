window.PicRivalsInitStartGame = function ({panel, backend, isBusy, setBusy, showError, matchUrl}) {
  const startGameMenu = panel.querySelector('.start-game-menu');
  const closeStartGameMenu = () => {
    if (isBusy()) return;
    startGameMenu.hidden = true;
    panel.querySelector('.matches-start').focus({ preventScroll: true });
  };
  panel.querySelector('.matches-start').onclick = () => {
    if (isBusy()) return;
    startGameMenu.hidden = false;
    startGameMenu.querySelector('.matches-new').focus({ preventScroll: true });
  };
  startGameMenu.querySelector('.start-game-close').onclick = closeStartGameMenu;
  startGameMenu.addEventListener('click', event => {
    if (event.target === startGameMenu) closeStartGameMenu();
  });
  startGameMenu.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeStartGameMenu();
  });

  const errorStatus = document.createElement('p');
  errorStatus.setAttribute('role','status');
  startGameMenu.querySelector('.start-game-card').append(errorStatus);
  function showStartError(error) { errorStatus.textContent=error?.message || 'Connection lost. Please try again.'; showError(error); }
  panel.querySelector('.matches-new').onclick = async event => {
    if (isBusy()) return;
    errorStatus.textContent='';
    setBusy(true, 'Creating your challenge…',event.currentTarget);
    try {
      const challenge = await backend.createChallenge({ version: 1 });
      sessionStorage.setItem('battle-picz.pending-share-url', challenge.share_url);
      sessionStorage.setItem('battle-picz.pending-share-code', challenge.invite_code);
      const match = await backend.getMatch(challenge.match_id);
      location.assign(matchUrl({ id: challenge.match_id, match }));
    } catch (error) {
      showStartError(error);
    } finally {
      setBusy(false);
    }
  };

  panel.querySelector('.matches-random').onclick = async event => {
    if (isBusy()) return;
    errorStatus.textContent='';
    setBusy(true, 'Finding a random opponent…',event.currentTarget);
    try {
      const result = await backend.findRandomChallenge();
      const match = await backend.getMatch(result.match_id);
      location.assign(matchUrl({id:result.match_id, match}));
    } catch (error) {
      showStartError(error);
    } finally {setBusy(false);}
  };

  panel.querySelector('.matches-code').onclick = async event => {
    if (isBusy()) return;
    const code = window.prompt('Enter the six-character challenge code:');
    if (code == null) return;
    errorStatus.textContent='';
    setBusy(true, 'Joining challenge…',event.currentTarget);
    try {
      const match = await backend.joinChallenge(code);
      location.assign(matchUrl({ id: match.id, match }));
    } catch (error) {
      showStartError(error);
    } finally { setBusy(false); }
  };
};
