window.PicRivalsInitStartGame = function ({panel, backend, isBusy, setBusy, showError, openMatch}) {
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
  let pendingChallenge, pendingRandom;
  panel.querySelector('.matches-new').onclick = async event => {
    if (isBusy()) return;
    errorStatus.textContent='';
    setBusy(true, 'Creating your challenge…',event.currentTarget);
    try {
      const challenge = pendingChallenge ||= await backend.createChallenge({ version: 1 });
      sessionStorage.setItem('battle-picz.pending-share-url', challenge.share_url);
      sessionStorage.setItem('battle-picz.pending-share-code', challenge.invite_code);
      await openMatch({ id: challenge.match_id });
      pendingChallenge = undefined;
      startGameMenu.hidden = true;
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
      const result = pendingRandom ||= await backend.findRandomChallenge();
      await openMatch({ id: result.match_id });
      pendingRandom = undefined;
      startGameMenu.hidden = true;
    } catch (error) {
      showStartError(error);
    } finally {setBusy(false);}
  };

  const codeButton = panel.querySelector('.matches-code');
  const joinDialog = document.createElement('dialog');
  joinDialog.className = 'snap-join-dialog';
  joinDialog.setAttribute('aria-labelledby', 'join-code-title');
  joinDialog.innerHTML = `
    <h2 id="join-code-title">Enter code</h2>
    <button class="snap-dialog-close" type="button" aria-label="Close enter code">×</button>
    <form>
      <label for="join-code-input">Challenge code</label>
      <input id="join-code-input" name="code" required maxlength="6" autocapitalize="characters" autocomplete="off" spellcheck="false">
      <button data-join-submit type="submit">JOIN &amp; PLAY</button>
      <p role="status" hidden></p>
    </form>`;
  panel.append(joinDialog);
  const codeInput = joinDialog.querySelector('input');
  const submit = joinDialog.querySelector('[data-join-submit]');
  const joinStatus = joinDialog.querySelector('[role=status]');
  codeButton.onclick = () => {
    if (isBusy()) return;
    codeInput.value = '';
    joinStatus.hidden = true;
    startGameMenu.hidden = true;
    joinDialog.returnValue = "";
    joinDialog.showModal();
    codeInput.focus();
  };
  joinDialog.querySelector('.snap-dialog-close').onclick = () => {
    if (!isBusy()) joinDialog.close();
  };
  joinDialog.addEventListener('close', () => {
    if (joinDialog.returnValue === 'joined') return;
    startGameMenu.hidden = false;
    codeButton.focus({ preventScroll: true });
  });
  joinDialog.addEventListener('cancel', event => {
    if (isBusy()) event.preventDefault();
  });
  joinDialog.querySelector('form').onsubmit = async event => {
    event.preventDefault();
    const code = codeInput.value.trim();
    if (isBusy() || !code) return;
    joinStatus.hidden = true;
    setBusy(true, 'Joining challenge…', submit);
    try {
      const match = await backend.joinChallenge(code);
      await openMatch({ id: match.id });
      joinDialog.close('joined');
    } catch (error) {
      joinStatus.textContent = error?.message || 'Connection lost. Please try again.';
      joinStatus.hidden = false;
    } finally { setBusy(false); }
  };
};
