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
        $("difficultyOptions").classList.add("hidden");
        $("categoryChooser").classList.remove("hidden");
        window.picRivalsRevealMatchScreen?.();
        window.BattlePiczCategories.render($("categoryOptions"), chooseCategory);
      }
      function chooseCategory(cat) {
        roundCategory = cat;
        $("chooserTitle").textContent = "CHOOSE DIFFICULTY";
        $("chooserPlayer").textContent = cat + " · Round " + roundNo;
        $("categoryOptions").style.display = "none";
        $("difficultyOptions").classList.remove("hidden");
      }
      async function chooseDifficulty(key) {
        if (
          MATCH_ID &&
          onlineContext?.canChoose &&
          !onlineContext.roundConfig
        ) {
          $("chooserPlayer").textContent = "SAVING ROUND…";
          try {
            onlineContext.roundConfig =
              await window.battlePiczBackend.setRoundConfig(
                MATCH_ID,
                roundNo,
                roundCategory,
                key,
              );
          } catch (error) {
            $("chooserPlayer").textContent = error.message;
            return;
          }
        }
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
            x.querySelector("span").textContent = i === qi ? String(Math.ceil(ROUND_MS / 1000)) : String(i + 1);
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
      document
        .querySelectorAll("[data-difficulty]")
        .forEach(
          (b) => (b.onclick = () => chooseDifficulty(b.dataset.difficulty)),
        );
