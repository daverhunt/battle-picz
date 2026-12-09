      // Existing server-configured rounds keep their saved difficulty.
      const LAUNCH_GRID_DIFFICULTY = "easy";
      let categoryStarting = false;
      function showCategoryChooser() {
        intro = true;
        ended = true;
        $("roundSummary").classList.remove("show");
        $("resultActions").classList.remove("show");
        $("chooserTitle").textContent = "CHOOSE CATEGORY";
        $("chooserPlayer").textContent = MATCH_ID
          ? "You choose Round " + roundNo
          : (chooserIndex === 0 ? "Dave" : "Carly S") +
            " chooses Round " +
            roundNo;
        $("categoryOptions").style.display = "grid";
        $("categoryOptions").inert = false;
        $("categoryChooser").classList.remove("hidden");
        window.picRivalsRevealMatchScreen?.();
        return window.BattlePiczCategories.render($("categoryOptions"), chooseCategory);
      }
      async function chooseCategory(cat) {
        if (categoryStarting) return;
        categoryStarting = true;
        roundCategory = cat;
        $("categoryOptions").inert = true;
        try {
          await chooseDifficulty(LAUNCH_GRID_DIFFICULTY);
        } catch (error) {
          $("chooserPlayer").textContent = error.message || "Could not start round. Try again.";
        } finally {
          categoryStarting = false;
          $("categoryOptions").inert = false;
        }
      }
      function waitForRoundConnection(ms) {
        return new Promise(resolve => {
          let timer;
          const done = () => {
            clearTimeout(timer);
            window.removeEventListener("online", done);
            resolve();
          };
          timer = setTimeout(done,ms);
          window.addEventListener("online",done,{once:true});
        });
      }
      function isRoundConnectionError(error) {
        return error?.name === "TypeError" || error?.name === "AbortError" ||
          error?.status === 408 || error?.status === 429 || error?.status >= 500 ||
          (typeof navigator !== "undefined" && navigator.onLine === false);
      }
      async function saveCategoryRound(key) {
        let delay = 1000;
        for (;;) {
          if (typeof navigator !== "undefined" && navigator.onLine === false) {
            await waitForRoundConnection(15000);
            continue;
          }
          try {
            return await window.battlePiczBackend.setRoundConfig(MATCH_ID,roundNo,roundCategory,key);
          } catch (error) {
            if (!isRoundConnectionError(error)) throw error;
            await waitForRoundConnection(delay);
            delay = Math.min(15000,delay*2);
          }
        }
      }
      async function chooseDifficulty(key) {
        if (
          MATCH_ID &&
          onlineContext?.canChoose &&
          !onlineContext.roundConfig
        ) {
          try {
            onlineContext.roundConfig = await saveCategoryRound(key);
            if (onlineContext.roundConfig?.category) roundCategory = onlineContext.roundConfig.category;
          } catch (error) {
            if (await window.battlePiczBackend.hasRemovedMatchNotice?.(MATCH_ID).catch(() => false) &&
                window.picRivalsReturnFromRemovedMatch?.({code:"OPPONENT_ACCOUNT_DELETED"})) return;
            $("chooserPlayer").textContent = error.message;
            return;
          }
        }
        // A retried save may return an already-created round. Respect its grid.
        key = onlineContext?.roundConfig?.difficulty || key;
        await loadRoundBoosts();
        prepareQuestions(key);
        let saved = loadProgress(key);
        if (saved) {
          qi = Math.max(
            0,
            Math.min(qs.length, Number(saved.questionIndex) || 0),
          );
          streak = Number(saved.streak) || 0;
          my = Number(saved.myScore) || 0;
          opp = Number(saved.opponentScore) || 0;
          roundResults = Array.isArray(saved.roundResults)
            ? saved.roundResults
            : [];
        } else {
          qi = 0;
          streak = 0;
          roundResults = [];
          my = 0;
          opp = 0;
          document.querySelectorAll(".qt").forEach((x, i) => {
            x.className = "qt";
            x.style.background = "";
            x.querySelector("span").textContent = String(i + 1);
            x.removeAttribute("aria-current");
            x.setAttribute("aria-label", `Picture ${i + 1}${i === qi ? ": current" : ": upcoming"}`);
          });
        }
        // Render the restored or freshly reset totals before the intro begins.
        // Otherwise a new round briefly shows the previous round's score.
        $("myscore").textContent = my.toLocaleString();
        $("opscore").textContent = opp.toLocaleString();
        $("categoryChooser").classList.add("hidden");
        if (qi >= qs.length) {
          endRound();
          return;
        }
        startQ(saved);
      }
      document
        .querySelectorAll("[data-cat]")
        .forEach((b) => (b.onclick = () => chooseCategory(b.dataset.cat)));
