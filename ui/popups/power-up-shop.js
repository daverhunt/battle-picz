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
        detail.classList.add("power-up-shop");
        detail.replaceChildren();
        const balance = document.createElement("p");
        balance.className = "shop-balance";
        balance.textContent = "— coins";
        detail.append(balance);
        const rows = new Map();
        const status = document.createElement("p");
        status.className = "shop-status inline-wait-status";
        status.setAttribute("role", "status");
        let profile = null;
        const current = () => version === shopVersion && pauseDialog.open;
        function updateButtons() {
          for (const [type, view] of rows) {
            view.buy.disabled = shopBusy || !profile || Number(profile.coins) < shopItems[type][1];
          }
        }
        function updateProfile(value, message, fromPurchase = false) {
          if (!current()) return;
          profile = value;
          powerUps = normalisePowerUps(fromPurchase ? value : {bomb: value.power_bomb, remove: value.power_remove, reveal: value.power_reveal});
          renderPowerUps();
          if (lobbyShopOpen) window.dispatchEvent(new CustomEvent("battle-picz:balance", {detail: value.coins}));
          balance.textContent = `${value.coins} coins` + (lobbyShopOpen ? "" : " · game paused");
          for (const [type, view] of rows) {
            view.label.textContent = `${shopItems[type][0]} · ${powerUps[type]} left`;
            view.row.classList.toggle("selected", selected === type);
          }
          status.textContent = message || (Number(value.coins) < Math.min(...Object.values(shopItems).map(item => item[1])) ? "Earn more coins by playing battles." : "Choose a power-up to buy with coins.");
          updateButtons();
        }
        async function buyPowerUp(type, buy) {
          if (shopBusy || !current() || !profile || Number(profile.coins) < shopItems[type][1]) return;
          shopBusy = true;
          updateButtons();
          status.textContent = "";
          const finishPurchase = window.PicRivalsInlineWait.begin(buy);
          try {
            const result = await window.battlePiczBackend.purchasePowerUp(type);
            selected = type;
            updateProfile(result, lobbyShopOpen ? `${shopItems[type][0]} added.` : `${shopItems[type][0]} added. Tap Back, then Resume to use it.`, true);
          } catch (error) {
            // Never retry a write with an uncertain outcome. Reconcile the server balance.
            try {
              const refreshed = await window.battlePiczBackend.getProfile();
              updateProfile(refreshed, "Purchase could not be confirmed. Check your updated balance and inventory.");
            } catch {
              profile = null;
              if (current()) status.textContent = "Connection lost. Reopen the shop to check your balance before buying again.";
            }
          } finally {
            finishPurchase();
            shopBusy = false;
            if (current()) updateButtons();
          }
        }
        for (const [type, [name, price]] of Object.entries(shopItems)) {
          const row = document.createElement("div");
          row.className = "shop-item" + (selected === type ? " selected" : "");
          const label = document.createElement("p");
          label.textContent = `${name} · — left`;
          const buy = document.createElement("button");
          buy.type = "button";
          buy.textContent = `Buy 1 · ${price} coins`;
          buy.disabled = true;
          buy.onclick = () => buyPowerUp(type, buy);
          rows.set(type, {row,label,buy});
          row.append(label, buy);
          detail.append(row);
        }
        detail.append(status);
        const finish = window.PicRivalsInlineWait.begin(status,{status:true,show:()=>{if(current())status.textContent="Loading coins…";}});
        try {
          if ((!MATCH_ID && !lobbyShopOpen) || !window.battlePiczBackend) throw new Error("The coin shop is available in online games.");
          const value = purchase || await window.battlePiczBackend.getProfile();
          updateProfile(value, notice, Boolean(purchase));
        } catch (error) {
          if (current()) status.textContent = error.message || "Shop unavailable. Please try again.";
        } finally { finish(); }
      }
