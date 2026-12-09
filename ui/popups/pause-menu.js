      let pauseStarted = null;
      const pauseDialog = document.createElement("dialog");
      pauseDialog.className = "pause-dialog";
      pauseDialog.setAttribute("aria-labelledby", "pauseTitle");
      pauseDialog.innerHTML = `<h2 id="pauseTitle">Paused</h2><button type="button" class="snap-dialog-close" data-pause="dismiss" aria-label="Close pause menu">×</button><div class="pause-menu"><button data-pause="resume">Resume</button><button data-pause="lobby">Lobby</button><button data-pause="help">How to Play</button><button data-pause="sound" role="switch" aria-checked="true">Sound: On</button></div><div class="pause-detail" hidden></div><button data-pause="back" hidden>Back</button>`;
      document.getElementById("game").append(pauseDialog);
      function resumePausedGame() {
        if (pauseStarted === null) return;
        start += performance.now() - pauseStarted;
        pauseStarted = null;
        intro = false;
        pauseDialog.close();
        window.battlePiczSound?.setPaused(false);
        saveProgress();
      }
      function showPauseMenu() {
        const sound = pauseDialog.querySelector('[data-pause="sound"]');
        const on = window.battlePiczPreferences?.soundEnabled !== false;
        sound.textContent = "Sound: " + (on ? "On" : "Off");
        sound.setAttribute("aria-checked", String(on));
        pauseDialog.querySelector(".pause-menu").hidden = false;
        pauseDialog.querySelector(".pause-detail").hidden = true;
        pauseDialog.querySelector('[data-pause="back"]').hidden = true;
        pauseDialog.querySelector("h2").textContent = "Paused";
      }
      document.querySelector(".pause").onclick = () => {
        if (intro || ended || powerUpBusy || pauseStarted !== null) return;
        pauseStarted = performance.now();
        window.battlePiczSound?.setPaused(true);
        intro = true;
        saveProgress();
        showPauseMenu();
        pauseDialog.showModal();
      };
      pauseDialog.addEventListener("cancel", event => { event.preventDefault(); resumePausedGame(); });
      pauseDialog.addEventListener("click", event => {
        if (event.target === pauseDialog) {
          const bounds = pauseDialog.getBoundingClientRect();
          if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) resumePausedGame();
          return;
        }
        const action = event.target.closest("[data-pause]")?.dataset.pause;
        if (action === "resume" || action === "dismiss") resumePausedGame();
        else if (action === "lobby") { saveProgress(); window.PicRivalsInlineWait.navigate(event.target.closest("[data-pause]"), returnToLobby); }
        else if (action === "back") { showPauseMenu(); }
        else if (action === "sound") {
          const prefs = window.battlePiczPreferences;
          prefs.soundEnabled = !prefs.soundEnabled;
          window.dispatchEvent(new CustomEvent("battle-picz:settings-changed"));
          showPauseMenu();
        }
        else if (action === "help") {
          pauseDialog.querySelector(".pause-menu").hidden = true;
          const detail = pauseDialog.querySelector(".pause-detail");
          detail.hidden = false;
          pauseDialog.querySelector('[data-pause="back"]').hidden = false;
          pauseDialog.querySelector("h2").textContent = "How to Play";
          detail.innerHTML = `
            <p>Tap tiles to uncover the picture, then spell the answer. You get 7 tile reveals on Easy, 9 on Medium and 11 on Hard.</p>
            <h3>Scoring</h3>
            <p>A correct guess earns 1,250 points on the first try, 1,000 on the second or 750 on the third. Faster answers earn up to 1,750 bonus points. Using fewer tile reveals earns up to 2,000 more.</p>
            <h3>Round boosts</h3>
            <p>Each player gets 1 Bomb, 3 Removes and 2 Reveals across the three pictures. <span aria-hidden="true">💣</span> Bomb uncovers up to five tiles without spending reveals. <span aria-hidden="true">❌</span> Remove hides up to three spare letters. <span aria-hidden="true">💡</span> Reveal supplies a letter.</p>
            <p>Bomb deducts 250 points; Remove and Reveal deduct 125 points each from that picture’s score. Skips, time-outs and unsolved pictures earn zero. The three picture scores add up to your round score.</p>`;
        }
      });
