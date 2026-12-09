      const ROUND_BOOST_COSTS = Object.freeze({ bomb: 250, remove: 125, reveal: 125 });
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
          button.disabled = powerUpBusy || count < 1;
          button.classList.toggle("empty", count < 1);
          button.setAttribute(
            "aria-label",
            type + " power-up, " + count + " remaining, costs " + ROUND_BOOST_COSTS[type] + " points",
          );
        });
      }
      async function loadRoundBoosts() {
        try {
          const allowance = MATCH_ID
            ? await window.battlePiczBackend.getRoundBoosts(MATCH_ID, roundNo)
            : ROUND_BOOSTS;
          powerUps = normalisePowerUps(allowance);
          roundBoostPenalties = allowance?.penalties || [0, 0, 0];
        } catch (error) {
          if (window.picRivalsReturnFromRemovedMatch?.(error)) throw error;
          throw new Error("Could not load round boosts. Please try again.", {cause:error});
        }
        renderPowerUps();
      }
      async function consumePowerUp(type, effect) {
        if (intro || ended || powerUpBusy || powerUps[type] < 1) return;
        const picture = qi;
        const waitStarted = performance.now();
        powerUpBusy = true;
        const button = document.querySelector('[data-power="' + type + '"]');
        const finish = MATCH_ID ? window.PicRivalsInlineWait.begin(button) : () => {};
        renderPowerUps();
        try {
          if (MATCH_ID) {
            const requestId = crypto.randomUUID();
            const spend = () => window.battlePiczBackend.useRoundBoost(MATCH_ID, roundNo, picture, type, requestId);
            const allowance = await spend().catch(error => {
              if (isRoundConnectionError(error)) return spend();
              throw error;
            });
            powerUps = normalisePowerUps(allowance);
            roundBoostPenalties = allowance.penalties;
          } else {
            powerUps[type]--;
            roundBoostPenalties[picture] += ROUND_BOOST_COSTS[type];
          }
          powerUpBusy = false;
          if (qi === picture && !intro && !ended) {
            start += performance.now() - waitStarted;
            window.battlePiczSound?.play(type);
            $("msg").textContent = "BOOST USED · −" + ROUND_BOOST_COSTS[type] + " POINTS";
            effect();
            saveProgress();
          }
        } catch (error) {
          $("msg").textContent = error.message || "BOOST FAILED";
          try { if (MATCH_ID) await loadRoundBoosts(); } catch { /* Keep the last confirmed allowance. */ }
          if (qi === picture && !intro && !ended) start += performance.now() - waitStarted;
        } finally {
          finish();
          powerUpBusy = false;
          renderPowerUps();
        }
      }
      document.querySelector("[data-power=bomb]").onclick = () => {
        if (intro || ended || powerUpBusy || powerUps.bomb < 1) return;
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
        if (intro || ended || powerUpBusy || powerUps.remove < 1) return;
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
        if (intro || ended || powerUpBusy || powerUps.reveal < 1) return;
        let need = [...answerLetters()].find((ch, i) => !picked[i] || picked[i].l !== ch),
          b = [...document.querySelectorAll(".letter")].find(
            (x) =>
              x.textContent === need &&
              !x.classList.contains("used") &&
              x.style.visibility !== "hidden",
          );
        if (b) consumePowerUp("reveal", () => b.click());
      };
