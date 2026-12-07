window.PicRivalsInitBuyCoins = function ({backend, panel}) {
  // Apple / Google native billing will be enabled only when an authenticated
  // store bridge and server-verified fulfilment are available. No web checkout.
  const coinPacks = [
    {id:'picrivals_coins_100',coins:100},
    {id:'picrivals_coins_500',coins:500},
    {id:'picrivals_coins_1200',coins:1200}
  ];
  const coinDialog = document.createElement('dialog');
  coinDialog.className = 'picrivals-coin-dialog';
  coinDialog.setAttribute('aria-label','Buy coins');
  coinDialog.innerHTML = '<h2>Buy coins</h2><button class="snap-dialog-close" type="button" aria-label="Close buy coins">×</button><p class="coin-purchase-intro">Top up your coins to unlock more power-ups.</p><div class="coin-purchase-options"></div><p class="coin-purchase-message" role="status"></p><button class="coin-purchase-close" type="button">Close</button>';
  document.getElementById('game').append(coinDialog);
  for (const close of coinDialog.querySelectorAll('.coin-purchase-close, .snap-dialog-close')) close.onclick = () => coinDialog.close();
  if (window.BATTLE_PICZ_SUPABASE?.nativeAuthScheme && !window.PicRivalsNativeIAP) {
    panel.querySelector('.matches-add-coins').hidden = true;
    return;
  }
  panel.querySelector('.matches-add-coins').onclick = async event => {
    const opener = event.currentTarget;
    if (opener.dataset.pending) return;
    const list = coinDialog.querySelector('.coin-purchase-options');
    const status = coinDialog.querySelector('.coin-purchase-message');
    const bridge = window.PicRivalsNativeIAP;
    const available = Boolean(bridge && typeof bridge.purchase === 'function' && typeof bridge.getProducts === 'function');
    list.replaceChildren();
    status.textContent = available ? '' : 'Coin purchases will be available in the iOS and Android apps. No payments are being taken here.';
    if (!available) {
      coinDialog.showModal();
      for (const pack of coinPacks) {
        const row = document.createElement('div');
        row.className = 'coin-purchase-pack';
        row.textContent = pack.coins.toLocaleString() + ' coins';
        const unavailable = document.createElement('span');
        unavailable.textContent = 'Coming soon';
        row.append(unavailable);
        list.append(row);
      }
      return;
    }
    const finish = window.PicRivalsInlineWait.begin(opener);
    try {
      const products = await bridge.getProducts(coinPacks.map(pack => pack.id));
      coinDialog.showModal();
      const byId = new Map((Array.isArray(products) ? products : []).map(item=>[item.id,item]));
      let listed = 0;
      for (const pack of coinPacks) {
        const product = byId.get(pack.id);
        if (!product || !product.localizedPrice) continue;
        listed++;
        const button = document.createElement('button');
        button.className = 'coin-purchase-pack';
        button.textContent = pack.coins.toLocaleString() + ' coins · ' + product.localizedPrice;
        button.onclick = async () => {
          list.querySelectorAll('button').forEach(x=>x.disabled=true);
          status.textContent = 'Complete your purchase in the store…';
          const finishPurchase = window.PicRivalsInlineWait.begin(button);
          try {
            // Bridge must complete receipt validation and server-side crediting.
            // This web UI never grants currency from a client purchase response.
            await bridge.purchase(pack.id);
            const profile = await backend.getProfile();
            window.dispatchEvent(new CustomEvent('battle-picz:balance',{detail:profile.coins}));
            status.textContent = 'Purchase processed. Check your updated balance.';
          } catch(error) {
            status.textContent = 'Purchase was cancelled or could not be verified. No coins were granted by this screen.';
          } finally {
            finishPurchase();
            list.querySelectorAll('button').forEach(x=>x.disabled=false);
          }
        };
        list.append(button);
      }
      status.textContent = listed ? 'Prices are supplied by your app store.' : 'Coin packs are not yet configured in your app store.';
    } catch(error) {
      status.textContent = 'Unable to load purchases. Please try again later.';
      if (!coinDialog.open) coinDialog.showModal();
    } finally { finish(); }
  };
};
