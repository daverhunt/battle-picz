      function normalisePowerUps(value) {
        return {
          bomb: Math.max(0, Number(value?.bomb) || 0),
          remove: Math.max(0, Number(value?.remove) || 0),
          reveal: Math.max(0, Number(value?.reveal) || 0),
        };
      }
      function renderPowerUps() {
        document.querySelectorAll("[data-power]").forEach((button) => {
          let type = button.dataset.power,
            count = powerUps[type] || 0;
          button.querySelector("b").textContent = count;
          button.disabled = powerUpBusy;
          button.classList.toggle("empty", count < 1);
          button.setAttribute(
            "aria-label",
            type + " power-up, " + count + " remaining" + (count < 1 ? ", open shop" : ""),
          );
        });
      }
      function readOfflinePowerUps() {
        try {
          return normalisePowerUps(
            JSON.parse(localStorage.getItem(POWER_UP_STORAGE)) ||
              POWER_UP_DEFAULTS,
          );
        } catch {
          return { ...POWER_UP_DEFAULTS };
        }
      }
      async function loadPowerUps() {
        try {
          powerUps =
            MATCH_ID && window.battlePiczBackend
              ? normalisePowerUps(await window.battlePiczBackend.getPowerUps())
              : readOfflinePowerUps();
        } catch (error) {
          powerUps = { bomb: 0, remove: 0, reveal: 0 };
          $("msg").textContent = "POWER-UPS UNAVAILABLE";
        }
        renderPowerUps();
      }
      async function consumePowerUp(type, effect) {
        if (intro || ended || powerUpBusy || powerUps[type] < 1) return;
        const online = MATCH_ID && window.battlePiczBackend;
        const finish = online
          ? window.PicRivalsInlineWait.begin(document.querySelector('[data-power="' + type + '"]'))
          : () => {};
        let waitStarted = performance.now();
        powerUpBusy = true;
        renderPowerUps();
        try {
          if (online)
            powerUps = normalisePowerUps(
              await window.battlePiczBackend.consumePowerUp(type),
            );
          else {
            powerUps[type]--;
            localStorage.setItem(POWER_UP_STORAGE, JSON.stringify(powerUps));
          }
          if (!intro && !ended) start += performance.now() - waitStarted;
          window.battlePiczSound?.play(type);
          effect();
          saveProgress();
        } catch (error) {
          if (!intro && !ended) start += performance.now() - waitStarted;
          $("msg").textContent = error.message || "POWER-UP FAILED";
          await loadPowerUps();
        } finally {
          finish();
          powerUpBusy = false;
          renderPowerUps();
        }
      }
      document.querySelector("[data-power=bomb]").onclick = () => {
        if (powerUpNeedsShop("bomb")) return;
        let tiles = [...document.querySelectorAll(".tile:not(.open)")];
        for (let i = tiles.length - 1; i > 0; i--) {
          let j = Math.floor(Math.random() * (i + 1));
          [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
        }
        tiles = tiles.slice(0, 5);
        if (tiles.length)
          consumePowerUp("bomb", () => {
            if (intro || ended) return;
            tiles.forEach(tile => {
              if (tile.classList.contains("open")) return;
              tile.classList.add("open"); rev++; freeBombReveals++;
            });
            renderRevealAllowance();
          });
      };
      document.querySelector("[data-power=remove]").onclick = () => {
        if (powerUpNeedsShop("remove")) return;
        let letters = [...document.querySelectorAll(".letter")]
          .filter(
            (x) =>
              x.style.visibility !== "hidden" &&
              !x.classList.contains("used") &&
              !q().a.includes(x.textContent),
          )
          .slice(0, 3);
        if (letters.length)
          consumePowerUp("remove", () =>
            letters.forEach((x) => (x.style.visibility = "hidden")),
          );
      };
      document.querySelector("[data-power=reveal]").onclick = () => {
        if (powerUpNeedsShop("reveal")) return;
        let need = [...answerLetters()].find((ch, i) => !picked[i] || picked[i].l !== ch),
          b = [...document.querySelectorAll(".letter")].find(
            (x) =>
              x.textContent === need &&
              !x.classList.contains("used") &&
              x.style.visibility !== "hidden",
          );
        if (b) consumePowerUp("reveal", () => b.click());
      };
