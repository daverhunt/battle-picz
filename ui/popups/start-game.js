window.PicRivalsInitStartGame = function ({panel, backend, isBusy, setBusy, showError, matchUrl}) {
  const startGameMenu = panel.querySelector('.start-game-menu');
  const closeStartGameMenu = () => {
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

  panel.querySelector('.matches-new').onclick = async () => {
    if (isBusy()) return;
    setBusy(true, 'Creating your challenge…');
    try {
      const challenge = await backend.createChallenge({ version: 1 });
      sessionStorage.setItem('battle-picz.pending-share-url', challenge.share_url);
      sessionStorage.setItem('battle-picz.pending-share-code', challenge.invite_code);
      const match = await backend.getMatch(challenge.match_id);
      location.assign(matchUrl({ id: challenge.match_id, match }));
    } catch (error) {
      showError(error);
    } finally {
      setBusy(false);
    }
  };

  panel.querySelector('.matches-random').onclick = async () => {
    if (isBusy()) return;
    setBusy(true, 'Finding a random opponent…');
    try {
      const result = await backend.findRandomChallenge();
      const match = await backend.getMatch(result.match_id);
      location.assign(matchUrl({id:result.match_id, match}));
    } catch (error) {
      showError(error);
    } finally {setBusy(false);}
  };

  panel.querySelector('.matches-code').onclick = async () => {
    const code = window.prompt('Enter the six-character challenge code:');
    if (code == null) return;
    startGameMenu.hidden = true;
    setBusy(true, 'Joining challenge…');
    try {
      const match = await backend.joinChallenge(code);
      location.assign(matchUrl({ id: match.id, match }));
    } catch (error) {
      showError(error);
      setBusy(false);
    }
  };
};
