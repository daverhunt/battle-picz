(function () {
  const catalogue = [
    ['ANIMALS','Animals',0],['FOOD','Food & Drink',0],['OBJECTS','Everyday Objects',0],['TRANSPORT','Transport',0],
    ['SPORT','Sport',20],['LANDMARKS','Famous Landmarks',20],['TOOLS','Tools & DIY',20],
    ['NATURE','Nature',20],['TECHNOLOGY','Technology',20],['FLAGS','Flags',20]
  ];
  const releaseCategories = new Set(catalogue.map(([id]) => id));
  // Subject recognition only. The launch grid is 7×7 for all new rounds.
  const difficultyByCategory = Object.freeze({
    ANIMALS:'Easy', FOOD:'Easy', OBJECTS:'Easy', TRANSPORT:'Easy',
    CLOTHING:'Easy', JOBS:'Easy', TECHNOLOGY:'Medium', SPORT:'Medium',
    NATURE:'Medium', MUSIC:'Medium', TOOLS:'Medium', LANDMARKS:'Hard',
    FLAGS:'Hard', SPACE:'Hard', PLANTS:'Hard'
  });
  const difficultyOrder = { Easy: 0, Medium: 1, Hard: 2 };
  let rendering = 0;
  async function selectCard(button, badge, categoryId, onChoose) {
    if (!onChoose || button.dataset.pending === 'true') return;
    await window.PicRivalsInlineWait.run(button,()=>onChoose(categoryId));
  }
  async function render(container, onChoose) {
    const version = ++rendering;
    container.replaceChildren();
    const status = document.createElement('p'); status.className = 'category-status inline-wait-status';status.textContent='Loading categories…';status.hidden=true;container.append(status);
    const finishLoading=window.PicRivalsInlineWait.begin(status,{status:true,show:()=>{if(version===rendering&&status.isConnected)status.hidden=false;}});
    const backend = window.battlePiczBackend;
    const signedIn = Boolean(backend?.readSession()?.user?.id);
    try {
      const data = signedIn ? await backend.rpc('list_categories') : {coins:0,categories:catalogue.map(([id,name,price])=>({id,name,price,owned:price===0,pictureCount:window.BATTLE_PICZ_QUESTIONS[id]?.length || 0}))};
      // Keep unfinished starter packs out of both the chooser and Random,
      // including while a server release or cached response is catching up.
      const categories = data.categories.filter(category => releaseCategories.has(category.id));
      if (version !== rendering || !container.isConnected) return;
      container.replaceChildren(status);
      const topCoins=document.getElementById('categoryTopCoins');
      if (topCoins) topCoins.textContent=`${Number(data.coins).toLocaleString()} COINS`;
      // Keep this area for real errors only; the coin balance is already in the header.
      status.hidden=true;
      // Random is a quick-play choice, not a category to buy or persist.
      // Resolve to a real, owned, playable category before starting a round,
      // so the server stores the actual category and both opponents get the same images.
      if (typeof onChoose === 'function') {
        const eligible = categories.filter(category => category.owned && category.pictureCount >= 3);
        if (eligible.length) {
          const random = document.createElement('button');
          random.type = 'button';
          random.className = 'category-card category-random';
          random.dataset.category = 'RANDOM';
          random.setAttribute('aria-label', 'Play a random unlocked category');
          const label = document.createElement('strong');
          label.textContent = 'Random';
          const badge = document.createElement('span');
          badge.className = 'category-card-badge';
          badge.setAttribute('aria-hidden', 'true');
          badge.textContent = '🎲 RANDOM CATEGORY';
          random.append(label, badge);
          random.onclick = () => {
            const values = new Uint32Array(1);
            const index = window.crypto?.getRandomValues
              ? (window.crypto.getRandomValues(values), values[0] % eligible.length)
              : Math.floor(Math.random() * eligible.length);
            return selectCard(random,badge,eligible[index].id,onChoose);
          };
          container.append(random);
        }
      }
      for (const category of [...categories].sort((a,b) => (difficultyOrder[difficultyByCategory[a.id]] ?? 3) - (difficultyOrder[difficultyByCategory[b.id]] ?? 3) || a.name.localeCompare(b.name))) {
        const ready = category.pictureCount >= 3;
        const button = document.createElement('button');button.type='button';button.className='category-card' + (category.owned ? '' : ' is-locked');
        const content=document.createElement('span');content.className='category-card-content';
        const label=document.createElement('strong');label.textContent=category.name;
        const difficulty=difficultyByCategory[category.id];
        content.append(label);
        if(difficulty){
          const detail=document.createElement('small');
          detail.className='category-difficulty category-difficulty-'+difficulty.toLowerCase();
          detail.textContent=difficulty;
          content.append(detail);
        }
        const badge=document.createElement('span');badge.className='category-card-badge';
        if (!ready) badge.textContent='SOON';
        else if (category.owned) badge.textContent='PLAY';
        else {
          badge.textContent=`🔒 ${category.price} `;
          const coin=document.createElement('span');coin.className='gold-coin';coin.setAttribute('aria-hidden','true');
          badge.append(coin);
        }
        badge.setAttribute('aria-hidden', 'true');
        const actionLabel = !ready ? `${category.name}, coming soon` : category.owned ? `Play ${category.name}` : `Unlock ${category.name} for ${category.price} coins`;
        button.setAttribute('aria-label', actionLabel + (difficulty ? ', '+difficulty+' category' : ''));
        button.append(content,badge);button.disabled=!ready;
        button.dataset.category=category.id;
        button.onclick=async()=>{
          if(category.owned){ return selectCard(button,badge,category.id,onChoose); }
          if(!signedIn){status.hidden=false;status.textContent='Sign in to earn coins and unlock categories.';return;}
          if(data.coins<category.price){status.hidden=false;status.textContent=`You need ${category.price-data.coins} more coins to unlock ${category.name}.`;return;}
          if(!window.confirm(`Permanently unlock ${category.name} for ${category.price} coins? Your opponent can play it for free.`))return;
          button.disabled=true;
          const finish=window.PicRivalsInlineWait.begin(button);
          try {
            const result = await backend.rpc('purchase_category',{p_category:category.id});
            await render(container,onChoose);
            window.dispatchEvent(new CustomEvent('battle-picz:balance',{detail:result.coins}));
          } catch(error){status.hidden=false;status.textContent=error.message||'Could not unlock. Try again.';button.disabled=false;} finally { finish(); }
        };
        container.append(button);
      }
    } catch(error){status.hidden=false;status.textContent=error.message||'Could not load categories.';const retry=document.createElement('button');retry.textContent='Retry';retry.onclick=()=>render(container,onChoose);container.append(retry);}
    finally { finishLoading(); }
  }
  function openShop() {
    let panel=document.getElementById('categoryShop');
    if(!panel){
      panel=document.createElement('section');panel.id='categoryShop';panel.className='category-shop';panel.setAttribute('role','dialog');panel.setAttribute('aria-label','Category shop');panel.setAttribute('aria-modal','true');
      const back=document.createElement('button');back.textContent='‹ Back';back.className='category-shop-back';back.onclick=()=>{panel.hidden=true;};
      const title=document.createElement('h2');title.textContent='CATEGORIES';
      const note=document.createElement('p');note.textContent='Only the chooser needs to own a category. Your opponent plays free.';
      const grid=document.createElement('div');grid.className='category-options';panel.append(back,title,note,grid);document.getElementById('game').append(panel);
    }
    panel.hidden=false;render(panel.querySelector('.category-options'));
  }
  window.BattlePiczCategories={catalogue,difficultyByCategory,render,openShop};
})();
