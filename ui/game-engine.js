      const QUESTION_BANKS = window.BATTLE_PICZ_QUESTIONS;
      let qs = [];
      const SEARCH_PARAMS = new URLSearchParams(location.search);
      const LIVE_ROUND_MS = 120000;
      let MATCH_ID = SEARCH_PARAMS.get("matchId"),
        // Live matches share their timer and score validation with production.
        ROUND_MS = MATCH_ID ? LIVE_ROUND_MS : 30000,
        MATCH_SEED =
          SEARCH_PARAMS.get("match") ||
          (crypto.randomUUID
            ? crypto.randomUUID()
            : Date.now() + "-" + Math.random());
      const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
        DIFFICULTIES = {
          easy: {
            label: "EASY",
            size: 7,
            reveals: 7,
            pictureSize: 140,
            offset: 0,
          },
          medium: {
            label: "MEDIUM",
            size: 9,
            reveals: 9,
            pictureSize: 170,
            offset: 8,
          },
          hard: {
            label: "HARD",
            size: 11,
            reveals: 11,
            pictureSize: 200,
            offset: 14,
          },
        },
        ROUND_BOOSTS = { bomb: 1, remove: 3, reveal: 2 };
      let qi = 0,
        picked = [],
        letterPool = [],
        rev = 0,
        freeBombReveals = 0,
        tries = 3,
        my = 0,
        opp = 0,
        start = 0,
        ghost = false,
        ended = false,
        intro = true,
        streak = 0,
        roundNo = 1,
        chooserIndex = 0,
        roundCategory = "",
        difficultyKey = "easy",
        difficulty = DIFFICULTIES.easy,
        roundResults = [],
        currentResult = null,
        onlineContext = null,
        hiddenAt = 0,
        powerUps = { bomb: 0, remove: 0, reveal: 0 },
        roundBoostPenalties = [0, 0, 0],
        powerUpBusy = false;
      if (MATCH_ID)
        document.getElementById("categoryChooser").classList.add("hidden");
      const $ = (x) => document.getElementById(x),
        q = () => ({ ...qs[qi], cat: roundCategory });
      function full() {
        document
          .querySelectorAll(".tile:not(.open)")
          .forEach((x, i) =>
            setTimeout(() => x.classList.add("open"), (i * 17) % 100),
          );
      }
      function flashAnswer(ok) {
        let a = $("answer"),
          c = ok ? "flash-good" : "flash-bad";
        a.classList.remove("flash-good", "flash-bad");
        void a.offsetWidth;
        a.classList.add(c);
        setTimeout(() => a.classList.remove(c), ok ? 500 : 250);
      }
      function showFeedback(ok) {
        let f = $("feedback");
        f.textContent = ok
          ? streak === 3
            ? "PICTURE PERFECT!"
            : ["YOU GOT IT!", "GREAT!", "CORRECT!", "YOU ROCK!", "AWESOME!"][
                qi % 5
              ]
          : ["OOPS!", "WRONG!", "UNLUCKY!", "TOO HARD!"][qi % 4];
        f.classList.remove("pop");
        void f.offsetWidth;
        f.classList.add("pop");
      }
      function showRetry() {
        let r = $("retry");
        r.textContent = "TRY AGAIN";
        r.classList.remove("show");
        void r.offsetWidth;
        r.classList.add("show");
      }
      function countScore(id, from, to) {
        let el = $(id),
          startAt = performance.now();
        function tick(now) {
          let p = Math.min(1, (now - startAt) / 500),
            v = Math.round(from + (to - from) * p);
          el.textContent = v.toLocaleString();
          if (p < 1) requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
      }
      function timeBonusFor(elapsed) {
        return Math.round(1750 * Math.max(0, 1 - elapsed / ROUND_MS));
      }
      function revealBonusFor(used, target) {
        return Math.round(2000 * Math.exp(-used / (target * 1.5)));
      }
      function renderRevealAllowance() {
        const left = Math.max(0, difficulty.reveals - (rev - freeBombReveals));
        $("reveals").textContent = left;
        $("reveals").setAttribute("aria-label", `${left} reveals left. Use a power-up or guess when none remain.`);
        if (!left) $("msg").textContent = "NO REVEALS LEFT · GUESS, USE A POWER-UP OR SKIP";
      }
      let powerHintTimer;
      function highlightPowerUps() {
        const powers = document.querySelector(".powers");
        clearTimeout(powerHintTimer);
        powers.classList.remove("reveal-limit-hint");
        void powers.offsetWidth;
        powers.classList.add("reveal-limit-hint");
        powerHintTimer = setTimeout(() => powers.classList.remove("reveal-limit-hint"), 1800);
        $("msg").textContent = "NO REVEALS LEFT · GUESS, USE A POWER-UP OR SKIP";
      }
      function formatSeconds(ms) {
        return (Math.max(0, Math.min(ROUND_MS, ms)) / 1000).toFixed(1) + "s";
      }
      // Spaces and punctuation are word separators, never letter tiles.
      const answerLetters = () => String(q().a || "").toUpperCase().replace(/[^A-Z]/g, "");
      function ans(reveal = false) {
        $("answer").innerHTML = "";
        let letterIndex = 0;
        for (const character of String(q().a || "")) {
          let s = document.createElement("div");
          s.className = "slot";
          if (!/[A-Z]/i.test(character)) {
            s.classList.add("answer-gap");
            s.setAttribute("aria-hidden", "true");
          } else {
            const i = letterIndex++;
            s.textContent = reveal ? character.toUpperCase() : (picked[i]?.l || "");
            if (!reveal && picked[i]) {
              s.setAttribute("role", "button");
              s.tabIndex = 0;
              s.setAttribute("aria-label", "Remove letter " + (i + 1));
              s.onclick = () => {
                if (intro || ended || powerUpBusy) return;
                const [removed] = picked.splice(i, 1);
                removed?.b.classList.remove("used");
                ans();
                saveProgress();
              };
              s.onkeydown = event => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault(); s.click();
                }
              };
            }
          }
          $("answer").appendChild(s);
        }
      }
      function progressSnapshot() {
        if (!MATCH_ID || !roundCategory || !qs.length) return null;
        let completed = Math.max(qi, roundResults.length),
          advanced = completed > qi;
        return {
          category: roundCategory,
          difficultyKey,
          questionIndex: completed,
          letterPool: advanced ? [] : [...letterPool],
          openedTiles: advanced
            ? []
            : [...document.querySelectorAll(".tile")].flatMap((tile, index) =>
                tile.classList.contains("open") ? [index] : [],
              ),
          hiddenLetterIndexes: advanced
            ? []
            : [...document.querySelectorAll(".letter")].flatMap(
                (letter, index) =>
                  letter.style.visibility === "hidden" ? [index] : [],
              ),
          pickedIndexes: advanced
            ? []
            : picked.map((item) => Number(item.b.dataset.poolIndex)),
          revealsUsed: advanced ? 0 : rev,
          freeBombReveals: advanced ? 0 : freeBombReveals,
          tries: advanced ? 3 : tries,
          myScore: my,
          opponentScore: opp,
          streak,
          ghost: advanced ? false : ghost,
          roundResults,
          currentResult: advanced ? null : currentResult,
          elapsedMs:
            advanced ? 0 : pauseStarted !== null ? Math.max(0, pauseStarted - start) : intro ? (picturePendingElapsed ?? 0) : Math.max(0, performance.now() - start),
        };
      }
      function saveProgress() {
        let state = progressSnapshot();
        if (state)
          window.BattlePiczProgress?.save(
            localStorage,
            MATCH_ID,
            roundNo,
            state,
          );
      }
      function loadProgress(key) {
        if (!MATCH_ID) return null;
        let state = window.BattlePiczProgress?.load(
          localStorage,
          MATCH_ID,
          roundNo,
        );
        return state &&
          state.category === roundCategory &&
          state.difficultyKey === key
          ? state
          : null;
      }
      function clearProgress() {
        if (MATCH_ID)
          window.BattlePiczProgress?.clear(localStorage, MATCH_ID, roundNo);
      }
      function grid() {
        let g = $("grid"),
          size = difficulty.size;
        g.innerHTML = "";
        g.style.gridTemplateColumns = `repeat(${size},1fr)`;
        g.style.gridTemplateRows = `repeat(${size},1fr)`;
        for (let i = 0; i < size * size; i++) {
          let b = document.createElement("button");
          b.className = "tile";
          let x = (i % size) + 1,
            y = Math.floor(i / size) + 1,
            key = x < 8 && y < 8 ? "" + x + y : "base";
          b.style.backgroundImage = `url(${TILE_ASSETS[key] || TILE_ASSETS.base})`;
          b.setAttribute("aria-label", `Reveal tile ${i + 1}`);
          b.onclick = () => {
            if (intro || ended || powerUpBusy || b.classList.contains("open")) return;
            if (rev - freeBombReveals >= difficulty.reveals) {
              highlightPowerUps();
              return;
            }
            b.classList.add("open");
            window.battlePiczSound?.play("tile");
            rev++;
            renderRevealAllowance();
            saveProgress();
          };
          g.appendChild(b);
        }
      }
      function seedNumber(s) {
        let h = 2166136261;
        for (let i = 0; i < s.length; i++) {
          h ^= s.charCodeAt(i);
          h = Math.imul(h, 16777619);
        }
        return h >>> 0;
      }
      function seededRandom(seed) {
        return () => {
          seed |= 0;
          seed = (seed + 0x6d2b79f5) | 0;
          let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
          t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
      }
      function makePool() {
        let rand = seededRandom(
            seedNumber(MATCH_SEED + "|" + qi + "|" + q().a),
          ),
          a = [...answerLetters()];
        while (a.length < 16)
          a.push(ALPHABET[Math.floor(rand() * ALPHABET.length)]);
        for (let i = a.length - 1; i > 0; i--) {
          let j = Math.floor(rand() * (i + 1));
          [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
      }
      function letters() {
        $("letters").innerHTML = "";
        letterPool.forEach((l, i) => {
          let b = document.createElement("button");
          b.className = "letter";
          b.dataset.poolIndex = i;
          b.textContent = l;
          b.onclick = () => pick(l, b);
          $("letters").appendChild(b);
        });
        let d = document.createElement("button");
        d.className = "ctrl del";
        d.setAttribute("aria-label", "Delete last letter");
        d.onclick = del;
        d.title = "Delete last letter; hold to clear answer";
        let clearHold;
        d.onpointerdown = () => { clearHold = setTimeout(() => { if (!intro && !ended) clearLetters(); }, 600); };
        d.onpointerup = d.onpointerleave = d.onpointercancel = () => clearTimeout(clearHold);
        $("letters").appendChild(d);
        let s = document.createElement("button");
        s.className = "ctrl skip";
        s.setAttribute("aria-label", "Pass picture");
        s.onclick = () => {
          if (!intro && !ended && !powerUpBusy) { window.battlePiczSound?.play("skip"); finish(false, true); }
        };
        $("letters").appendChild(s);
      }

      function pick(l, b) {
        if (
          intro ||
          ended ||
          powerUpBusy ||
          b.classList.contains("used") ||
          picked.length >= answerLetters().length
        )
          return;
        if (rev < 1) {
          $("msg").textContent = "REVEAL AT LEAST ONE TILE FIRST";
          $("reveals").classList.remove("empty");
          void $("reveals").offsetWidth;
          $("reveals").classList.add("empty");
          return;
        }
        window.battlePiczSound?.play("letter");
        b.classList.add("used");
        setTimeout(() => {
          if (ended || intro) return;
          picked.push({ l, b });
          ans();
          saveProgress();
          if (picked.length === answerLetters().length) {
            let g = picked.map((x) => x.l).join("");
            if (g === answerLetters()) {
              let t = performance.now() - start,
                revealBonus = revealBonusFor(rev - freeBombReveals, difficulty.reveals),
                timeBonus = timeBonusFor(t),
                answerBonus = 500 + tries * 250,
                penalty = roundBoostPenalties[qi] || 0,
                sc = Math.max(0, answerBonus + revealBonus + timeBonus - penalty),
                old = my;
              my += sc;
              currentResult = {
                answer: q().a,
                pic: q().pic,
                correct: true,
                myScore: sc,
                myBreak: {
                  answer: answerBonus,
                  time: timeBonus,
                  elapsed: t,
                  tiles: rev,
                  reveals: revealBonus,
                  penalty,
                },
              };
              streak++;
              saveProgress();
              countScore("myscore", old, my);
              $("msg").textContent = "CORRECT! +" + sc.toLocaleString();
              window.battlePiczSound?.play("correct");
              flashAnswer(true);
              showFeedback(true);
              ended = true;
              full();
              setTimeout(() => finish(true, false, 1500), 1500);
            } else {
              tries--;
              streak = 0;
              saveProgress();
              window.battlePiczSound?.play("wrong");
              flashAnswer(false);
              if (tries) {
                $("msg").textContent = "WRONG · " + tries + " TRIES LEFT";
                showRetry();
                // Keep the guess available for correction.
              } else {
                revealMissedAnswer();
                showFeedback(false);
                ended = true;
                full();
                setTimeout(() => finish(false, false, 1500), 1500);
              }
            }
          }
        }, 75);
      }

      function del() {
        if (intro || ended || powerUpBusy) return;
        let x = picked.pop();
        if (x) { x.b.classList.remove("used"); window.battlePiczSound?.play("delete"); }
        ans();
        saveProgress();
      }
      function clearLetters() {
        if (intro || ended || powerUpBusy) return;
        if (picked.length) window.battlePiczSound?.play("delete");
        picked.forEach((x) => x.b.classList.remove("used"));
        picked = [];
        ans();
        saveProgress();
      }
      function award() {
        if (!ghost) {
          ghost = true;
          if (!q().gs) return;
          let old = opp;
          opp += q().gs;
          countScore("opscore", old, opp);
          document.querySelector(".header").classList.remove("opponent-flash");
          void document.querySelector(".header").offsetWidth;
          document.querySelector(".header").classList.add("opponent-flash");
        }
      }

      function showPictureIndicator(dot, pictureIndex, question, correct) {
        const number = pictureIndex + 1;
        const answer = question.a || question.answer;
        dot.querySelector("span").textContent = String(number);
        dot.setAttribute("aria-label", `Picture ${number}${answer ? ", " + answer : ""}: ${correct ? "correct" : "not solved"}`);
      }

      function revealMissedAnswer() {
        $("msg").textContent = "";
        ans(true);
        // Rebuild the used-key state from the answer, including repeated letters.
        const remaining = [...answerLetters()];
        for (const key of $("letters").querySelectorAll(".letter")) {
          const index = remaining.indexOf(key.textContent.toUpperCase());
          key.classList.toggle("used", index !== -1);
          if (index !== -1) remaining.splice(index, 1);
        }
      }
      async function rippleFlip() {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
            !Element.prototype.animate || document.hidden) return;
        // Cover the outgoing picture before swapping images. Never expose the next answer.
        const size = difficulty.size, centre = (size - 1) / 2;
        const animations = Array.from($("grid").children, (tile, i) => {
          tile.classList.remove("open");
          const distance = Math.hypot(i % size - centre, Math.floor(i / size) - centre);
          return tile.animate([
            {opacity: 0, transform: "perspective(220px) rotateY(95deg)"},
            {opacity: 1, transform: "scale(1.05)", offset: 0.78},
            {opacity: 1, transform: "none"}
          ], {duration: 340, delay: distance * 77, fill: "backwards", easing: "cubic-bezier(.25,.65,.3,1)"});
        });
        await Promise.allSettled(animations.map(animation => animation.finished));
      }

      function finish(ok, pass, feedbackMs = 0) {
        award();
        if (!currentResult)
          currentResult = {
            answer: q().a,
            pic: q().pic,
            correct: false,
            myScore: 0,
            myBreak: {
              answer: 0,
              time: 0,
              elapsed: performance.now() - start,
              tiles: rev,
              reveals: 0,
            },
          };
        let oppBase = Math.min(1250, q().gs),
          oppReveal = Math.min(Math.round(q().gs * 0.25), q().gs - oppBase),
          oppTime = q().gs - oppBase - oppReveal;
        currentResult.oppScore = q().gs;
        currentResult.oppBreak = {
          answer: oppBase,
          time: oppTime,
          elapsed: q().gt,
          tiles: difficulty.reveals,
          reveals: oppReveal,
        };
        roundResults.push(currentResult);
        ended = true;
        saveProgress();
        full();
        let dot = document.querySelectorAll(".qt")[qi];
        dot.classList.remove("active");
        dot.classList.add("done", ok ? "correct" : "wrong");
        dot.removeAttribute("aria-current");
        showPictureIndicator(dot, qi, q(), ok);
        if (pass) streak = 0;
        if (!ok && !feedbackMs) revealMissedAnswer();
        const version = pictureLoadVersion;
        setTimeout(
          async () => {
            if (version !== pictureLoadVersion) return;
            if (qi + 1 < qs.length) {
              try { await rippleFlip(); } catch { /* Fall back to an instant change. */ }
              if (version !== pictureLoadVersion) return;
              qi++;
              startQ();
            } else {
              qi++;
              endRound();
            }
          },
          // Include time already spent showing guess feedback. Timeouts and passes enter directly.
          2000 - feedbackMs,
        );
      }
      let roundPictures = [];
      function prepareQuestions(key) {
        // Existing deals retain their original limit for both players and replays.
        ROUND_MS = !MATCH_ID || onlineContext?.roundConfig?.picture_ms === 30000
          ? 30000 : LIVE_ROUND_MS;
        difficultyKey = key;
        difficulty = DIFFICULTIES[key];
        let bank = (QUESTION_BANKS[roundCategory] || []).map((x) => ({
            ...x,
            cat: roundCategory,
          })),
          rand = seededRandom(
            seedNumber(
              MATCH_SEED +
                "|questions|" +
                roundNo +
                "|" +
                roundCategory +
                "|" +
                key,
            ),
          );
        // Server-dealt rounds are immutable: changing catalogue contents must not
        // change the three pictures already assigned to an existing match.
        // Local/new fallback rounds choose distinct answers before image variants.
        // Unmigrated historical online rounds retain their old seeded deal.
        qs = onlineContext?.roundConfig?.questions?.length === 3
          ? onlineContext.roundConfig.questions.map(item => ({...item, cat: roundCategory}))
          : MATCH_ID
            ? (() => {
                for (let i = bank.length - 1; i > 0; i--) {
                  const j = Math.floor(rand() * (i + 1));
                  [bank[i], bank[j]] = [bank[j], bank[i]];
                }
                return bank.slice(0, 3);
              })()
            : window.BattlePiczBackend.selectDistinctQuestions(bank, 3, rand);
        if (qs.length !== 3) throw new Error("This category is not ready yet");
        if (MATCH_ID) {
          let answers = onlineContext?.opponentTurn?.answers || [];
          qs.forEach((item, index) => {
            let saved = answers.find(
              (answer) => Number(answer.question_index) === index,
            );
            item.gt = saved ? Number(saved.elapsed_ms) : ROUND_MS + 1;
            item.gs = saved ? Number(saved.score) : 0;
          });
        }
        // Start all downloads together; keep each image and its readiness promise.
        roundPictures = window.BattlePiczImages.preloadRound(qs);
      }
      function multiplayerRoundPayload() {
        // Supabase validates the base scores and deducts the recorded costs itself.
        const baseScore = result => result.myBreak.answer + result.myBreak.time + result.myBreak.reveals;
        return {
          roundNo,
          score: roundResults.reduce(
            (total, result) => total + baseScore(result),
            0,
          ),
          answers: roundResults.map((result, index) => ({
            question_index: index,
            answer: result.answer,
            correct: result.correct,
            score: baseScore(result),
            elapsed_ms: Math.round(result.myBreak.elapsed),
            tiles_used: result.myBreak.tiles,
            breakdown: {
              answer: result.myBreak.answer,
              time: result.myBreak.time,
              reveals: result.myBreak.reveals,
            },
          })),
          ghostTimeline: roundResults
            .map((result, index) => ({
              question_index: index,
              elapsed_ms: Math.round(result.myBreak.elapsed),
              score: baseScore(result),
            }))
            .filter((event) => event.score > 0),
        };
      }
      function returnToLobby() {
        if (window.PicRivalsPractice) return window.PicRivalsPractice.openLobby();
        let url = new URL(location.href);
        url.searchParams.delete("challenge");
        url.searchParams.delete("match");
        url.searchParams.delete("matchId");
        url.searchParams.delete("screen");
        url.searchParams.delete("round");
        location.replace(url);
      }
      function endRound() {
        $("cat").textContent = "ROUND " + roundNo + " COMPLETE";
        $("msg").textContent = "ROUND SCORES";
        intro = true;
        ended = true;
        saveProgress();
        if (!MATCH_ID || !window.battlePiczSaveRound) {
          showRoundSummary();
          return;
        }
        const save = window.PicRivalsInlineWait.block($("game"), "Saving round…");
        window.battlePiczSaveRound(multiplayerRoundPayload(), save.setMessage).then((context) => {
          save.close();
          clearProgress();
          onlineContext = context;
          if (window.BattlePiczBackend.isRoundComparisonReady(context)) {
            window.showBattlePiczMatchResult(context);
            return;
          }
          if (roundNo === 1 && window.showPicRivalsInvitePopup?.(
            { ...context, currentRound: 1 }, returnToLobby
          )) return;
          returnToLobby();
        }, (error) => {
          if (error.code === "OPPONENT_ACCOUNT_DELETED") {
            clearProgress();
            save.close();
            if (window.picRivalsReturnFromRemovedMatch?.(error)) return;
          }
          save.showError(error.message || "Could not save the round.", returnToLobby);
        });
      }
      function beginNextRound() {
        clearProgress();
        roundNo++;
        chooserIndex = 1 - chooserIndex;
        showCategoryChooser();
      }
      async function positionPicture() {
        let r = seededRandom(
            seedNumber(
              MATCH_SEED +
                "|picture|" +
                roundNo +
                "|" +
                roundCategory +
                "|" +
                difficultyKey +
                "|" +
                qi +
                "|" +
                q().a,
            ),
          ),
          spread = difficulty.offset,
          x = Math.round((r() * 2 - 1) * spread),
          y = Math.round((r() * 2 - 1) * spread),
          p = $("picture"),
          img = $("pictureImage");
        p.style.setProperty(
          "--picture-scale",
          { easy: 1, medium: 1.08, hard: 1.15 }[difficultyKey],
        );
        p.style.setProperty("--picture-x", x + "px");
        p.style.setProperty("--picture-y", y + "px");
        p.classList.remove("fallback");
        $("pictureSubject").textContent = q().pic;
        img.alt = "Hidden picture";
        img.style.visibility = "hidden";
        const entry = roundPictures[qi];
        const version = pictureLoadVersion;
        const ready = await window.BattlePiczImages.ensurePicture(entry, {
          signal: pictureLoadController.signal,
          onStatus(status) {
            if (version !== pictureLoadVersion) return;
            const message = status === "offline"
              ? "Connection lost — reconnecting…" : "Picture unavailable — retrying…";
            window.picRivalsPictureLoading?.(message);
          },
        });
        if (!ready || version !== pictureLoadVersion) return false;
        {
          // Reuse the downloaded, decoded image rather than starting another load.
          entry.image.id = "pictureImage";
          entry.image.alt = "Hidden picture";
          entry.image.style.visibility = "";
          img.replaceWith(entry.image);
        }
        return true;
      }

      let pictureLoadVersion = 0;
      let pictureLoadController = null, picturePendingElapsed = null;
      async function startQ(saved) {
        const loadVersion = ++pictureLoadVersion;
        pictureLoadController?.abort();
        pictureLoadController = new AbortController();
        picturePendingElapsed = Math.max(0, Number(saved?.elapsedMs) || 0);
        clearTimeout(powerHintTimer);
        document.querySelector(".powers").classList.remove("reveal-limit-hint");
        document.querySelector(".board").classList.remove("slide-out", "slide-in");
        intro = true;
        picked = [];
        currentResult = saved?.currentResult || null;
        letterPool =
          Array.isArray(saved?.letterPool) && saved.letterPool.length
            ? saved.letterPool
            : makePool();
        rev = Number(saved?.revealsUsed) || 0;
        freeBombReveals = Math.min(rev, Math.max(0, Number(saved?.freeBombReveals) || 0));
        tries = Math.max(0, Number(saved?.tries ?? 3));
        ghost = Boolean(saved?.ghost);
        ended = false;
        start = performance.now() - Math.max(0, Number(saved?.elapsedMs) || 0);
        renderRevealAllowance();
        $("reveals").classList.remove("empty");
        const categoryId = q().cat;
        const categoryName = window.BattlePiczCategories?.catalogue.find(([id]) => id === categoryId)?.[1]
          || String(categoryId).replaceAll("_", " ");
        $("cat").textContent = categoryName;
        const pictureReady = positionPicture();
        $("msg").textContent = saved
          ? "GAME RESTORED"
          : "";
        $("pictureSeconds").textContent = String(Math.ceil(ROUND_MS / 1000));
        $("versusTimer").style.setProperty("--burst-remaining", "100");
        document.querySelectorAll(".qt").forEach((x, i) => {
          x.className = "qt";
          x.removeAttribute("aria-current");
          if (i < roundResults.length) {
            let result = roundResults[i];
            x.classList.add("done", result.correct ? "correct" : "wrong");
            showPictureIndicator(x, i, qs[i] || result, result.correct);
          } else {
            x.classList.toggle("active", i === qi);
            x.querySelector("span").textContent = String(i + 1);
            x.setAttribute("aria-label", `Picture ${i + 1}${i === qi ? ": current" : ": upcoming"}`);
            if (i === qi) x.setAttribute("aria-current", "step");
          }
        });
        grid();
        (saved?.openedTiles || []).forEach((index) =>
          document.querySelectorAll(".tile")[index]?.classList.add("open"),
        );
        letters();
        (saved?.hiddenLetterIndexes || []).forEach((index) => {
          let b = document.querySelectorAll(".letter")[index];
          if (b) b.style.visibility = "hidden";
        });
        (saved?.pickedIndexes || []).forEach((index) => {
          let b = document.querySelectorAll(".letter")[index];
          if (b && !b.classList.contains("used")) {
            b.classList.add("used");
            picked.push({ l: b.textContent, b });
          }
        });
        ans();
        $("msg").textContent = "";
        window.picRivalsPictureLoading?.("Loading picture…");
        const ready = await pictureReady;
        if (ready === false || loadVersion !== pictureLoadVersion) return;
        // Allow the decoded image and grid to paint before starting the timer.
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        if (loadVersion !== pictureLoadVersion) return;
        picturePendingElapsed = null;
        window.picRivalsRevealMatchScreen?.();
        $("msg").textContent = "";
        start = performance.now() - Math.max(0, Number(saved?.elapsedMs) || 0);
        if (saved) {
          intro = false;
          saveProgress();
        } else if (qi === 0) runIntro(categoryName);
        else {
          intro = false;
          start = performance.now();
          saveProgress();
        }
      }
