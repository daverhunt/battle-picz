      function showCoinReward(amount, title) {
        $("resultTitle").textContent = title;
        let reward = $("coinReward"),
          row = $("coinRow"),
          label = $("coinEarned");
        row.innerHTML = "";
        label.textContent = "COINS +0";
        reward.style.visibility = "visible";
        reward.classList.remove("show");
        void reward.offsetWidth;
        reward.classList.add("show");
        window.picRivalsCelebrateCoins?.(reward, amount);
        for (let i = 1; i <= amount; i++)
          setTimeout(
            () => {
              let coin = document.createElement("img");
              coin.src = COIN_ASSET;
              coin.alt = "";
              Object.assign(coin.style, { width: "32px", height: "32px" });
              row.appendChild(coin);
              label.textContent = "COINS +" + i;
            },
            400 + (i - 1) * 150,
          );
        setTimeout(
          () => configureResultActions(),
          400 + (amount - 1) * 150 + 700,
        );
      }
