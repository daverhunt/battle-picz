      function roundAction(context) {
        return window.BattlePiczBackend.nextRoundAction(context, roundNo);
      }
      function configureResultActions(
        context = window.BATTLE_PICZ_NEXT_CONTEXT,
      ) {
        let action = roundAction(context),
          next = $("nextRound"),
          lobby = $("lobbyButton"),
          actions = $("resultActions"),
          showNext = !MATCH_ID || action.available;
        next.hidden = !showNext;
        next.disabled = false;
        next.textContent = MATCH_ID
          ? "PLAY ROUND " + action.roundNo
          : "PLAY AGAIN";
        const share = $("shareChallenge");
        const inviteCode = MATCH_ID && !context?.opponent && context?.match?.invite_code;
        share.hidden = !inviteCode;
        share.onclick = inviteCode ? () => window.sharePicRivalsChallenge(inviteCode) : null;
        lobby.hidden = false;
        actions.style.gridTemplateColumns = inviteCode || showNext ? "1fr 1fr" : "1fr";
        actions.classList.add("show");
        actions.style.visibility = "visible";
      }
      function scoreCard(score, brk, correct, side, index) {
        return (
          '<button class="score-card ' +
          (correct ? "correct" : "wrong") +
          '" data-score="' +
          side +
          "-" +
          index +
          '"><span class="summary-score">' +
          (correct ? "✓ " : "✕ ") +
          score.toLocaleString() +
          '</span><span class="score-detail">ANSWER +' +
          brk.answer.toLocaleString() +
          "<br>TIME " +
          formatSeconds(brk.elapsed) +
          " · +" +
          brk.time.toLocaleString() +
          "<br>TILES " +
          brk.tiles +
          " · +" +
          brk.reveals.toLocaleString() +
          (brk.penalty ? "<br>BOOSTS −" + brk.penalty.toLocaleString() : "") +
          "</span></button>"
        );
      }

      function showRoundSummary() {
        let mine = roundResults.reduce((n, r) => n + r.myScore, 0),
          theirs = roundResults.reduce((n, r) => n + r.oppScore, 0);
        $("roundSummaryTitle").textContent = "ROUND " + roundNo + " SCORES";
        $("roundMyTotal").textContent = mine.toLocaleString();
        $("roundOppTotal").textContent = theirs.toLocaleString();
        $("roundRows").innerHTML = roundResults
          .map(
            (r, i) =>
              '<div class="summary-row" style="animation-delay:' +
              i * 300 +
              'ms">' +
              scoreCard(r.myScore, r.myBreak, r.correct, "me", i) +
              '<div class="summary-picture"><b><img src="' +
              r.image +
              '" alt=""></b><span>' +
              r.answer +
              "</span></div>" +
              scoreCard(r.oppScore, r.oppBreak, r.oppScore > 0, "opp", i) +
              "</div>",
          )
          .join("");
        document.querySelectorAll(".score-card").forEach((b) => {
          b.classList.toggle("detail", Boolean(window.battlePiczPreferences?.roundDetail));
          b.onclick = () => b.classList.toggle("detail");
        });
        $("coinReward").classList.remove("show");
        $("coinReward").style.visibility = "hidden";
        $("resultActions").classList.remove("show");
        $("resultActions").style.visibility = "hidden";
        $("roundSummary").classList.add("show");
        if (!MATCH_ID || onlineContext?.opponentTurn)
          setTimeout(showFinalResult, roundResults.length * 300 + 650);
      }

      function showFinalResult() {
        let mine = roundResults.reduce((n, r) => n + r.myScore, 0),
          theirs = roundResults.reduce((n, r) => n + r.oppScore, 0),
          result = mine === theirs ? "draw" : mine > theirs ? "won" : "lost",
          title =
            result === "draw"
              ? "DRAW!"
              : result === "won"
                ? "YOU WIN!"
                : "YOU LOSE!",
          coins = result === "draw" ? 2 : result === "won" ? 3 : 1;
        window.battlePiczSound?.play(result);
        showCoinReward(coins, title);
        if (onlineContext?.match?.status === "complete") {
          void window.PicRivalsAds?.completedGame(onlineContext.match.id);
        }
      }
      function storedBreak(answer) {
        let breakdown = answer?.breakdown || {};
        return {
          answer: Number(breakdown.answer || 0),
          time: Number(breakdown.time || 0),
          elapsed: Number(answer?.elapsed_ms || ROUND_MS),
          tiles: Number(answer?.tiles_used || 0),
          reveals: Number(breakdown.reveals || 0),
          penalty: Number(breakdown.boost_penalty || 0),
        };
      }
      window.showBattlePiczMatchResult = (context) => {
        // Historical completed matches may have missing/archived per-turn details.
        // Never dereference a missing opponentTurn (or invent zero scores).
        if (!context?.roundConfig || !context?.ownTurn || !context?.opponentTurn) {
          window.alert("Detailed round results are unavailable for this completed match. Your match record is still saved.");
          returnToLobby();
          return;
        }
        onlineContext = context;
        roundNo = context.roundNo || context.currentRound;
        clearProgress();
        roundCategory = context.roundConfig.category;
        prepareQuestions(context.roundConfig.difficulty);
        let mine = context.ownTurn.answers || [],
          theirs = context.opponentTurn.answers || [];
        roundResults = qs.map((question, index) => {
          let own = mine.find(
              (answer) => Number(answer.question_index) === index,
            ),
            other = theirs.find(
              (answer) => Number(answer.question_index) === index,
            );
          return {
            answer: question.a,
            pic: question.pic,
            image: question.image,
            correct: Boolean(own?.correct),
            myScore: Number(own?.score || 0),
            myBreak: storedBreak(own),
            oppScore: Number(other?.score || 0),
            oppBreak: storedBreak(other),
          };
        });
        my = Number(context.ownTurn.score || 0);
        opp = Number(context.opponentTurn.score || 0);
        $("myscore").textContent = my.toLocaleString();
        $("opscore").textContent = opp.toLocaleString();
        $("categoryChooser").classList.add("hidden");
        $("cat").textContent =
          context.match.status === "complete"
            ? "MATCH COMPLETE"
            : "ROUND " + roundNo + " COMPLETE";
        $("msg").textContent =
          context.match.status === "complete"
            ? context.myRoundsWon + " – " + context.theirRoundsWon + " ROUNDS"
            : "ROUND SCORES";
        localStorage.setItem(
          "battle-picz.seen-round." + MATCH_ID,
          String(Math.max(roundNo, Number(localStorage.getItem("battle-picz.seen-round." + MATCH_ID) || 0))),
        );
        intro = true;
        ended = true;
        showRoundSummary();
        window.picRivalsRevealMatchScreen?.();
      };
      let resultActions = $("resultActions"),
        roundSummary = $("roundSummary"),
        coinReward = $("coinReward"),
        seeResult = $("seeResult");
      roundSummary.insertBefore(coinReward, seeResult);
      roundSummary.appendChild(resultActions);
      seeResult.remove();
      Object.assign(resultActions.style, {
        position: "static",
        left: "auto",
        bottom: "auto",
        width: "100%",
        marginTop: "5px",
        display: "grid",
        visibility: "hidden",
      });
      Object.assign(coinReward.style, {
        position: "static",
        inset: "auto",
        width: "100%",
        padding: "2px 0 0",
        background: "none",
        boxShadow: "none",
        borderRadius: "0",
        display: "flex",
        visibility: "hidden",
      });
      Object.assign($("resultTitle").style, {
        margin: "0",
        color: "#173d52",
        fontSize: "19px",
        textShadow: "none",
      });
      Object.assign($("coinEarned").style, {
        marginBottom: "0",
        color: "#e57800",
        fontSize: "18px",
        textShadow: "0 1px #fff",
      });
      Object.assign($("coinRow").style, { minHeight: "28px", gap: "5px" });
      async function playNextRound() {
        if (!MATCH_ID) return beginNextRound();
        let button = $("nextRound");
        if (button.disabled) return;
        button.disabled = true;
        const finish = window.PicRivalsInlineWait.begin(button);
        try {
          let next = await window.battlePiczBackend.getMatchContext(MATCH_ID),
            action = roundAction(next);
          window.BATTLE_PICZ_NEXT_CONTEXT = next;
          if (!action.available) {
            configureResultActions(next);
            return;
          }
          $("roundSummary").classList.remove("show");
          $("resultActions").classList.remove("show");
          onlineContext = next;
          window.BATTLE_PICZ_MATCH = next;
          window.startBattlePicz(next);
        } catch (error) {
          if (window.picRivalsReturnFromRemovedMatch?.(error)) return;
          button.disabled = false;
          button.textContent = "TRY AGAIN";
          $("msg").textContent = error.message || "COULD NOT START NEXT ROUND";
        } finally { finish(); }
      }
      $("nextRound").onclick = playNextRound;
      $("lobbyButton").onclick = event => window.PicRivalsInlineWait.navigate(event.currentTarget,returnToLobby);
