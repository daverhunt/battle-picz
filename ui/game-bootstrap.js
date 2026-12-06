      document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
          hiddenAt = performance.now();
          saveProgress();
        } else if (hiddenAt) {
          if (!ended && !intro) start += performance.now() - hiddenAt;
          hiddenAt = 0;
          saveProgress();
        }
      });
      window.addEventListener("pagehide", saveProgress);
      setInterval(() => {
        if (qi >= qs.length || ended || intro || document.hidden) return;
        let elapsed = performance.now() - start,
          remain = Math.max(0, 1 - elapsed / ROUND_MS),
          dot = document.querySelectorAll(".qt")[qi];
        dot.style.background = `conic-gradient(#ffdb73 ${remain * 360}deg,#8fb0d7 0)`;
        dot.querySelector("span").textContent = String(Math.ceil(Math.max(0, ROUND_MS - elapsed) / 1000));
        const secondsLeft = Math.ceil(Math.max(0, ROUND_MS - elapsed) / 1000);
        if (secondsLeft > 0 && secondsLeft <= 5) window.battlePiczSound?.play("warning");
        if (!ghost && elapsed >= q().gt) {
          award();
          if (q().gs) {
            window.battlePiczSound?.play("ghost-score");
            $("msg").textContent = "OPPONENT SCORED " + q().gs.toLocaleString();
          }
        }
        if (elapsed >= ROUND_MS) {
          $("msg").textContent = "TIME UP · " + q().a;
          finish(false, false);
        }
      }, 50);
      window.startBattlePicz = async (context) => {
        onlineContext = context;
        roundNo = context?.currentRound || 1;
        chooserIndex = (roundNo - 1) % 2;
        const inventory = context?.me?.profiles;
        if (inventory?.power_bomb != null) {
          powerUps = normalisePowerUps({bomb: inventory.power_bomb, remove: inventory.power_remove, reveal: inventory.power_reveal});
          renderPowerUps();
        } else await loadPowerUps();
        if (context?.canPlay && context?.roundConfig) {
          roundCategory = context.roundConfig.category;
          chooseDifficulty(context.roundConfig.difficulty);
        } else if (context?.canChoose && !context?.roundConfig)
          showCategoryChooser();
      };
      if (!MATCH_ID) {
        window.addEventListener("DOMContentLoaded", () => {
          if (!window.battlePiczBackend?.configured && !window.PicRivalsPractice?.showLobby) loadPowerUps().finally(showCategoryChooser);
        }, {once: true});
      }
