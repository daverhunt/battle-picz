      const shopItems = { bomb: ["Scatter Bomb", 9], remove: ["Remove Letter", 3], reveal: ["Reveal Letter", 6] };
      let shopBusy = false, shopVersion = 0, lobbyShopOpen = false;
      window.openPicRivalsShop = () => {
        if (pauseDialog.open) return;
        lobbyShopOpen = true;
        pauseDialog.showModal();
        showPowerUpShop();
      };
      function powerUpNeedsShop(type) {
        if (intro || ended || powerUpBusy) return true;
        if (powerUps[type] > 0) return false;
        document.querySelector(".pause").click();
        showPowerUpShop(type);
        return true;
      }
      async function showPowerUpShop(selected, notice = "", purchase = null) {
        const version = ++shopVersion;
        pauseDialog.querySelector(".pause-menu").hidden = true;
        pauseDialog.querySelector('[data-pause="back"]').hidden = false;
        pauseDialog.querySelector("h2").textContent = "Power-up shop";
        const detail = pauseDialog.querySelector(".pause-detail");
        detail.hidden = false;
        detail.textContent = "";
        detail.classList.add("inline-wait-status");
        const finish = window.PicRivalsInlineWait.begin(detail,{status:true,show:()=>{detail.textContent="Loading coins…";}});
        try {
          if ((!MATCH_ID && !lobbyShopOpen) || !window.battlePiczBackend) throw new Error("The coin shop is available in online games.");
          const profile = purchase || await window.battlePiczBackend.getProfile();
          if (version !== shopVersion || !pauseDialog.open) return;
          powerUps = normalisePowerUps(purchase || {bomb: profile.power_bomb, remove: profile.power_remove, reveal: profile.power_reveal});
          renderPowerUps();
          detail.replaceChildren();
          if (lobbyShopOpen) window.dispatchEvent(new CustomEvent("battle-picz:balance", {detail: profile.coins}));
          const balance = document.createElement("p");
          balance.className = "shop-balance";
          balance.textContent = `${profile.coins} coins` + (lobbyShopOpen ? "" : " · game paused");
          detail.append(balance);
          const items = document.createElement("div");
          items.className = "shop-items";
          detail.append(items);
          for (const [type, [name, price]] of Object.entries(shopItems)) {
            const row = document.createElement("div");
            row.className = "shop-item shop-item-" + type + (selected === type ? " selected" : "");
            const label = document.createElement("p");
            const title = document.createElement("strong");
            title.textContent = name;
            const quantity = document.createElement("small");
            quantity.textContent = `${powerUps[type]} left`;
            label.append(title, quantity);
            const buy = document.createElement("button");
            buy.textContent = `Buy · ${price}`;
            buy.setAttribute("aria-label", `Buy one ${name} for ${price} coins`);
            buy.disabled = Number(profile.coins) < price;
            buy.onclick = async () => {
              if (shopBusy) return;
              shopBusy = true;
              detail.querySelectorAll("button").forEach(button => button.disabled = true);
              status.textContent = "";
              const finishPurchase=window.PicRivalsInlineWait.begin(buy);
              try {
                const result = await window.battlePiczBackend.purchasePowerUp(type);
                await showPowerUpShop(type, lobbyShopOpen ? `${name} added.` : `${name} added. Tap Back, then Resume to use it.`, result);
              } catch (error) {
                await showPowerUpShop(type, "Purchase could not be confirmed. Check your updated balance and inventory before buying again.");
              } finally { finishPurchase(); shopBusy = false; }
            };
            row.append(label, buy);
            items.append(row);
          }
          const status = document.createElement("p");
          status.setAttribute("role", "status");
          status.textContent = notice || (Number(profile.coins) < Math.min(...Object.values(shopItems).map(item => item[1])) ? "Earn more coins by playing battles." : "Choose a power-up to buy with coins.");
          detail.append(status);
        } catch (error) {
          if (version === shopVersion) detail.textContent = error.message || "Shop unavailable. Please try again.";
        } finally { finish(); }
      }
