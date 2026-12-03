      let pauseStarted = null;
      const pauseDialog = document.createElement("dialog");
      pauseDialog.className = "pause-dialog";
      pauseDialog.setAttribute("aria-labelledby", "pauseTitle");
      pauseDialog.innerHTML = `<h2 id="pauseTitle">Paused</h2><div class="pause-menu"><button data-pause="resume">Resume</button><button data-pause="lobby">Lobby</button><button data-pause="shop">Shop</button><button data-pause="help">How to Play</button><button data-pause="sound" role="switch" aria-checked="true">Sound: On</button></div><div class="pause-detail" hidden></div><button data-pause="back" hidden>Back</button>`;
      document.getElementById("game").append(pauseDialog);
      function resumePausedGame() {
        if (shopBusy) return;
        shopVersion++;
        if (lobbyShopOpen) {
          lobbyShopOpen = false;
          pauseDialog.close();
          return;
        }
        if (pauseStarted === null) return;
        start += performance.now() - pauseStarted;
        pauseStarted = null;
        intro = false;
        pauseDialog.close();
        window.battlePiczSound?.setPaused(false);
        saveProgress();
      }
      function showPauseMenu() {
        shopVersion++;
        const sound = pauseDialog.querySelector('[data-pause="sound"]');
        const on = window.battlePiczPreferences?.soundEnabled !== false;
        sound.textContent = "Sound: " + (on ? "On" : "Off");
        sound.setAttribute("aria-checked", String(on));
        pauseDialog.querySelector(".pause-menu").hidden = false;
        pauseDialog.querySelector(".pause-detail").classList.remove("power-up-shop");
        pauseDialog.querySelector(".pause-detail").hidden = true;
        pauseDialog.querySelector('[data-pause="back"]').hidden = true;
        pauseDialog.querySelector("h2").textContent = "Paused";
      }
      document.querySelector(".pause").onclick = () => {
        if (intro || ended || pauseStarted !== null) return;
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
        if (shopBusy) return;
        const action = event.target.closest("[data-pause]")?.dataset.pause;
        if (action === "resume") resumePausedGame();
        else if (action === "lobby") {
          try {
            saveProgress();
            returnToLobby();
          } catch (error) {
            // Stay paused if local storage cannot preserve the current round.
            pauseDialog.querySelector("h2").textContent = "Could not save progress. Try again.";
          }
        }
        else if (action === "back") { if (lobbyShopOpen) resumePausedGame(); else showPauseMenu(); }
        else if (action === "sound") {
          const prefs = window.battlePiczPreferences;
          prefs.soundEnabled = !prefs.soundEnabled;
          window.dispatchEvent(new CustomEvent("battle-picz:settings-changed"));
          showPauseMenu();
        }
        else if (action === "shop") showPowerUpShop();
        else if (action === "help") {
          pauseDialog.querySelector(".pause-menu").hidden = true;
          const detail = pauseDialog.querySelector(".pause-detail");
          detail.classList.remove("power-up-shop");
          detail.hidden = false;
          pauseDialog.querySelector('[data-pause="back"]').hidden = false;
          pauseDialog.querySelector("h2").textContent = action === "shop" ? "Power-ups" : "How to Play";
          detail.textContent = "Tap tiles to uncover the picture, then use the letters to spell the answer. Your free reveal allowance is 7 on Easy, 9 on Medium and 11 on Hard. You cannot tap more tiles once the allowance runs out. Use a power-up, guess or skip. Fewer reveals earn a larger bonus. Scatter Bomb reveals up to five covered tiles without using the allowance. Faster answers earn more points. Bomb uncovers tiles, Remove clears spare letters, and Reveal supplies a letter. Pass skips the picture. Each round has three pictures.";
        }
      });
