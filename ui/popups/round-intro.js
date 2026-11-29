      let introTimers = [];
      function runIntro() {
        introTimers.forEach(clearTimeout);
        introTimers = [];
        intro = true;
        const layer = $("intro");
        layer.replaceChildren();
        const label = document.createElement("div");
        label.className = "intro-label";
        label.textContent = "Round " + roundNo + " · " + q().cat.replaceAll("_", " ");
        const countdown = document.createElement("div");
        countdown.className = "intro-countdown";
        countdown.setAttribute("role", "status");
        countdown.setAttribute("aria-live", "polite");
        countdown.textContent = "3";
        window.battlePiczSound?.play("tick");
        layer.append(label, countdown);
        layer.classList.add("show");
        [2, 1].forEach((value, index) => {
          introTimers.push(setTimeout(() => { countdown.textContent = String(value); window.battlePiczSound?.play("tick"); }, (index + 1) * 1000));
        });
        introTimers.push(setTimeout(() => {
          layer.classList.remove("show");
          window.battlePiczSound?.play("start");
          intro = false;
          start = performance.now();
          saveProgress();
        }, 3000));
      }
