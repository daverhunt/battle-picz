'use strict';
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json','.webmanifest':'application/manifest+json'};
const server = http.createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    const file = path.resolve(root,'.' + (pathname === '/' ? '/index.html' : pathname));
    if (!file.startsWith(root + path.sep)) {res.writeHead(403).end();return;}
    const bytes = await fs.readFile(file);
    res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'}).end(bytes);
  } catch {res.writeHead(404).end();}
});

async function run() {
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  const url = 'http://127.0.0.1:' + server.address().port + '/';
  const browser = await chromium.launch({
    headless:true,
    executablePath:process.env.PIC_RIVALS_BROWSER_PATH || undefined,
    args:process.env.PIC_RIVALS_BROWSER_PATH ? ['--no-sandbox','--disable-dev-shm-usage'] : []
  });
  try {
    for (const width of [375, 320]) {
      const context = await browser.newContext({viewport:{width,height:812},isMobile:true,hasTouch:true,deviceScaleFactor:2,serviceWorkers:'block'});
      const page = await context.newPage();
      const errors=[];
      page.on('pageerror',error=>errors.push(error.message));
      await page.goto(url,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>typeof window.BattlePiczCategories?.render==='function',{timeout:15000});
      // Fast loading must not produce a visible overlay, even one frame.
      const loadingFlash = await page.evaluate(async()=>{
        const overlay=document.getElementById('matchLoading');
        let visible=false;
        const watcher=new MutationObserver(()=>{if(!overlay.hidden) visible=true;});
        watcher.observe(overlay,{attributes:true,attributeFilter:['hidden','style']});
        window.picRivalsPictureLoading('Loading picture…');
        await new Promise(r=>setTimeout(r,50));
        window.picRivalsRevealMatchScreen();
        await new Promise(r=>setTimeout(r,600));
        watcher.disconnect();
        return visible || !overlay.hidden;
      });
      assert.equal(loadingFlash,false,'fast loads must not flash the overlay');
      const result = await page.evaluate(async()=>{
        const chooser=document.getElementById('categoryChooser');
        const options=document.getElementById('categoryOptions');
        const game=document.getElementById('game');
        let chosen;
        const old=window.battlePiczBackend;
        window.battlePiczBackend={
          readSession:()=>({user:{id:'test-player'}}),
          rpc:async name=>{
            if(name!=='list_categories') throw Error('Unexpected test RPC: '+name);
            return {coins:20,categories:[
              {id:'FOOD',name:'Food',price:0,owned:true,pictureCount:100},
              {id:'NATURE',name:'Nature',price:20,owned:false,pictureCount:2},
              {id:'FLAGS',name:'Flags',price:20,owned:false,pictureCount:100},
              {id:'TECHNOLOGY',name:'Technology',price:20,owned:false,pictureCount:80},
              {id:'TOOLS',name:'Tools & DIY',price:20,owned:false,pictureCount:97},
              {id:'MUSIC',name:'Musical Instruments',price:20,owned:true,pictureCount:8}
            ]};
          }
        };
        try {
          game?.classList.remove('hidden');
          chooser.classList.remove('hidden');
          await window.BattlePiczCategories.render(options,id=>{chosen=id;});
          const food=options.querySelector('[data-category="FOOD"]');
          const soon=options.querySelector('[data-category="NATURE"]');
          food?.click();
          return {
            title:document.title,
            inside:chooser.contains(document.getElementById('chooserTitle'))&&chooser.contains(options),
            coinWallet:!!chooser.querySelector('#categoryTopCoins'),
            noShopOrSettings:!chooser.querySelector('.pic-header-button'),
            random:!!options.querySelector('[data-category="RANDOM"]'),
            foodPlayable:!!food&&!food.disabled,
            soonDisabled:!!soon&&soon.disabled,
            toolsReady:options.querySelector('[data-category="TOOLS"]')?.getAttribute("aria-label")==="Unlock Tools & DIY for 20 coins, Medium category",
            unfinishedHidden:!options.querySelector('[data-category="MUSIC"]'),
            flagsReady:!!options.querySelector('[data-category="FLAGS"]:not(:disabled)') && options.querySelector('[data-category="FLAGS"] .category-difficulty-hard')?.textContent==='Hard',
            labelsCorrect:food?.querySelector('.category-difficulty-easy')?.textContent==='Easy' && options.querySelector('[data-category="TECHNOLOGY"] .category-difficulty-medium')?.textContent==='Medium',
            noGridChooser:!document.querySelector('[data-difficulty]'),
            chosen, horizontalOverflow:document.documentElement.scrollWidth>innerWidth+1,
            wordmarks:[...document.querySelectorAll('img.pic-brand-final-image')].every(img=>img.complete&&img.naturalWidth>0)
          };
        } finally {window.battlePiczBackend=old;}
      });
      assert.equal(result.title,'Pic Rivals');
      assert.equal(result.inside,true,'category content must remain nested in the chooser');
      assert.equal(result.coinWallet,true);
      assert.equal(result.noShopOrSettings,true);
      assert.equal(result.random,true);
      assert.equal(result.foodPlayable,true);
      assert.equal(result.soonDisabled,true);
      assert.equal(result.toolsReady,true);
      assert.equal(result.unfinishedHidden,true);
      assert.equal(result.flagsReady,true,'Flags appears as an available Hard category');
      assert.equal(result.labelsCorrect,true,'recognition labels are displayed correctly');
      assert.equal(result.noGridChooser,true,'launch flow has no grid chooser');
      assert.equal(result.chosen,'FOOD');
      assert.equal(result.horizontalOverflow,false,'no horizontal overflow on mobile');
      assert.equal(result.wordmarks,true,'wordmark assets must load');
      assert.deepEqual(errors,[],'page should not throw JavaScript errors');
      console.log('Browser smoke passed at '+width+'px',JSON.stringify(result));
      // Exercise the actual extracted category and gameplay handlers without
      // writing to the live backend or requiring a real player account.
      const offline = await context.newPage();
      const gameplayErrors = [];
      offline.on('pageerror', error => gameplayErrors.push(error.message));
      await offline.route('**/supabase-config.js', route => route.fulfill({
        contentType:'text/javascript', body:'window.BATTLE_PICZ_SUPABASE = {};'
      }));
      await offline.goto(url, {waitUntil:'domcontentloaded'});
      await offline.locator('#categoryOptions [data-category="FOOD"]').waitFor({state:'visible'});
      // Lose mobile connectivity after loading the app, before the pictures.
      // Routes block the picture requests themselves, not app scripts.
      let blockPictures=true, failedPictures=0;
      await offline.route('**/assets/images/**', route => {
        if (blockPictures && route.request().resourceType()==='image') {
          failedPictures++; return route.abort('internetdisconnected');
        }
        return route.continue();
      });
      await offline.locator('#categoryOptions [data-category="FOOD"]').click();
      await offline.waitForFunction(()=>document.getElementById('matchLoadingStatus').textContent.includes('retrying'),null,{timeout:10000});
      assert.ok(failedPictures>=1);
      await offline.locator('#matchLoading').waitFor({state:'visible'});
      assert.equal(await offline.locator('#matchLoading').evaluate(el=>el.parentElement.classList.contains('board')),true,'picture feedback stays inside the board');
      assert.equal(await offline.locator('#matchLoading .inline-load-spinner').isVisible(),true);
      const frozen=await offline.locator('.qt.active span').textContent();
      await offline.waitForTimeout(1200);
      assert.equal(await offline.locator('.qt.active span').textContent(),frozen,'timer stays paused during signal loss');
      assert.equal(await offline.evaluate(()=>intro),true);
      blockPictures=false;
      await offline.waitForFunction(()=>document.querySelectorAll('#grid .tile').length===49);
      await offline.waitForFunction(()=>!document.getElementById('intro').classList.contains('show') && intro === false && !ended, null, {timeout:20000});
      assert.equal(await offline.locator('#matchLoading').isVisible(),false,'recovery hides loading overlay');
      assert.equal(await offline.locator('#myscore').textContent(),'0');
      assert.equal(await offline.locator('#reveals').textContent(),'7');
      await offline.locator('#grid .tile:not(.open)').first().click();
      assert.equal(await offline.locator('#grid .tile.open').count(),1);
      assert.equal(await offline.locator('#reveals').textContent(),'6');
      await offline.locator('.pause').click();
      await offline.locator('.pause-dialog[open]').waitFor({state:'visible'});
      await offline.locator('[data-pause="resume"]').click();
      assert.equal(await offline.locator('.pause-dialog').evaluate(dialog=>dialog.open),false);
      assert.deepEqual(gameplayErrors,[],'real offline gameplay should not throw');
      console.log('Gameplay smoke passed at '+width+'px');
      // Use the actual approved Tools bank and real game handler. Only ownership
      // is mocked, so the smoke never charges coins or writes a live match.
      const toolsPage=await context.newPage();
      const toolsErrors=[];
      toolsPage.on('pageerror',error=>toolsErrors.push(error.message));
      await toolsPage.route('**/supabase-config.js',route=>route.fulfill({
        contentType:'text/javascript',body:'window.BATTLE_PICZ_SUPABASE = {};'
      }));
      await toolsPage.goto(url,{waitUntil:'domcontentloaded'});
      await toolsPage.locator('#categoryOptions [data-category="TOOLS"]').waitFor({state:'visible'});
      assert.match(await toolsPage.locator('[data-category="TOOLS"]').getAttribute('aria-label'),/20 coins/);
      assert.equal(await toolsPage.locator('#categoryOptions .category-card:not(.category-random)').count(),10);
      await toolsPage.evaluate(async()=>{
        window.battlePiczBackend={
          readSession:()=>({user:{id:'tools-test-player'}}),
          rpc:async()=>({coins:20,categories:[{id:'TOOLS',name:'Tools & DIY',price:20,owned:true,pictureCount:97}]})
        };
        await window.BattlePiczCategories.render(document.getElementById('categoryOptions'),chooseCategory);
      });
      await toolsPage.locator('#categoryOptions [data-category="TOOLS"]').click();
      await toolsPage.waitForFunction(()=>document.querySelectorAll('#grid .tile').length===49 && intro===false && !ended,null,{timeout:20000});
      const toolsResult=await toolsPage.evaluate(()=>({
        count:window.BATTLE_PICZ_QUESTIONS.TOOLS.length,
        category:roundCategory,
        distinct:new Set(qs.map(item=>item.a)).size,
        approved:qs.every(item=>item.image.startsWith('assets/images/categories/tools/ai-approved/')),
        decoded:document.getElementById('pictureImage').complete && document.getElementById('pictureImage').naturalWidth===384,
        overflow:document.documentElement.scrollWidth>innerWidth+1
      }));
      assert.deepEqual(toolsResult,{count:100,category:'TOOLS',distinct:3,approved:true,decoded:true,overflow:false});
      await toolsPage.locator('#grid .tile:not(.open)').first().click();
      assert.equal(await toolsPage.locator('#grid .tile.open').count(),1);
      assert.deepEqual(toolsErrors,[]);
      console.log('Tools gameplay passed at '+width+'px',JSON.stringify(toolsResult));
      await toolsPage.close();
      // Reproduce the real Start Game -> Challenge a Friend -> category navigation
      // with a deliberately slow match lookup, and no production backend writes.
      const startPage=await context.newPage();
      const startErrors=[];
      startPage.on('pageerror', e=>startErrors.push(e.message));
      await startPage.addInitScript(()=>{
        localStorage.setItem('battle-picz.onboarding-complete','linked');
        localStorage.setItem('pic-rivals.test-start','1');
        window.__overlayFlashed=false;
        const observer=new MutationObserver(()=>{
          const overlay=document.getElementById('matchLoading');
          if(overlay&&!overlay.hidden)window.__overlayFlashed=true;
        });
        observer.observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','style']});
      });
      await startPage.route('**/supabase-config.js',r=>r.fulfill({
        contentType:'text/javascript',body:"window.BATTLE_PICZ_SUPABASE={url:'https://mock.invalid',publishableKey:'test'};"
      }));
      await startPage.route('https://mock.invalid/**',r=>r.abort());
      await startPage.route('**/multiplayer.js',async r=>{
        const original=await fs.readFile(path.join(root,'multiplayer.js'),'utf8');
        const stub=`
          (() => {
            const proto=window.BattlePiczBackend.prototype;
            Object.assign(proto,{
              readSession:()=>({user:{id:'test-player'}}),
              completeAuthRedirect:async()=>null,
              getWeeklyDashboard:async()=>({matches:[],profile:{coins:503},current:null,previous:null}),
              finalizeWeeklyTournaments:async()=>{},
              createChallenge:async()=>{await new Promise(r=>setTimeout(r,1100));return {match_id:'test-match',invite_code:'ABCDEF',share_url:location.origin+'/?challenge=ABCDEF'};},
              getMatch:async()=>({id:'test-match',seed:'test-seed',status:'waiting'}),
              getMatchContext:async()=>{
                await new Promise(r=>setTimeout(r,1300));
                return {match:{id:'test-match',status:'waiting'},me:{user_id:'test-player',profiles:{display_name:'Test',power_bomb:5,power_remove:5,power_reveal:5}},opponent:null,roundResults:[],currentRound:1,canChoose:true,canPlay:false,roundConfig:null};
              },
              rpc:async name=>name==='list_categories'?{coins:503,categories:[{id:'FOOD',name:'Food',price:0,owned:true,pictureCount:100}]}:null
            });
          })();`;
        await r.fulfill({contentType:'text/javascript',body:original+'\n'+stub});
      });
      await startPage.goto(url,{waitUntil:'domcontentloaded'});
      // Stable shop: use real UI with mock server, never debit a real player.
      await startPage.evaluate(()=>{
        const b=window.battlePiczBackend;
        window.__shopProfile={coins:503,power_bomb:5,power_remove:5,power_reveal:5};
        window.__shopPurchases=0;
        b.getProfile=async()=>({...window.__shopProfile});
        b.purchasePowerUp=async type=>{
          window.__shopPurchases++;
          await new Promise((resolve,reject)=>{window.__finishPurchase=resolve;window.__failPurchase=reject;});
          window.__shopProfile.coins-=9;
          window.__shopProfile.power_bomb++;
          return {coins:window.__shopProfile.coins,bomb:window.__shopProfile.power_bomb,remove:5,reveal:5};
        };
      });
      await startPage.locator('.matches-shop').click();
      const shop=startPage.locator('.pause-dialog');
      const buy=shop.locator('.shop-item button').first();
      await buy.waitFor({state:'visible'});
      await startPage.waitForFunction(()=>document.querySelector('.shop-balance')?.textContent==='503 coins');
      const dimensions=()=>shop.evaluate(el=>{
        const rect=e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(v=>Math.round(v*100)/100);};
        return [rect(el),...Array.from(el.querySelectorAll('.shop-item,.shop-item button,[data-pause="back"]'),rect)];
      });
      const before=await dimensions();
      await buy.click();
      await startPage.waitForFunction(()=>document.querySelector('.shop-item button')?.dataset.waiting==='true');
      assert.deepEqual(await dimensions(),before,'shop must not resize while buying');
      await startPage.evaluate(()=>window.__finishPurchase());
      await startPage.waitForFunction(()=>document.querySelector('.shop-balance')?.textContent==='494 coins');
      await buy.waitFor({state:'visible'});
      assert.deepEqual(await dimensions(),before,'shop must not resize after purchase');
      assert.match(await shop.locator('.shop-item p').first().textContent(),/6 left/);
      await buy.click();
      await startPage.waitForFunction(()=>document.querySelector('.shop-item button')?.dataset.waiting==='true');
      await startPage.evaluate(()=>window.__failPurchase(new Error('offline')));
      await startPage.waitForFunction(()=>document.querySelector('.shop-status')?.textContent.includes('could not be confirmed'));
      assert.deepEqual(await dimensions(),before,'shop must not resize on failed purchase');
      assert.equal(await startPage.evaluate(()=>window.__shopPurchases),2,'failed purchase must not be retried');
      await shop.locator('[data-pause="back"]').click();
      await startPage.locator('.matches-start').click();
      await startPage.locator('.matches-new').click();
      assert.equal(await startPage.locator('.matches-new').getAttribute('data-pending'),'true');
      assert.equal(await startPage.locator('.matches-new').getAttribute('data-waiting'),null);
      await startPage.waitForFunction(()=>document.querySelector('.matches-new')?.dataset.waiting==='true');
      assert.equal(await startPage.locator('.start-game-menu').isVisible(),true);
      await startPage.waitForURL(/matchId=test-match/);
      await startPage.locator('#matchBootStatus').waitFor({state:'visible'});
      assert.equal(await startPage.locator('#matchLoading').isVisible(),false,'slow category entry must not display picture overlay');
      await startPage.locator('#categoryOptions [data-category="FOOD"]').waitFor({state:'visible'});
      assert.equal(await startPage.evaluate(()=>window.__overlayFlashed),false,'Start Game to categories must never flash the full-screen overlay');
      assert.equal(await startPage.locator('#matchBootStatus').isVisible(),false);
      assert.equal(await startPage.locator('#categoryTopCoins').textContent(),'503 COINS');
      await startPage.evaluate(()=>{
        window.__roundAttempts=0;
        window.battlePiczBackend.setRoundConfig=async()=>{
          window.__roundAttempts++;
          await new Promise(r=>setTimeout(r,800));
          throw new TypeError('Failed to fetch');
        };
      });
      const selected=startPage.locator('#categoryOptions [data-category="FOOD"]');
      await selected.click();
      assert.equal(await selected.getAttribute('data-pending'),'true');
      assert.equal(await selected.getAttribute('data-waiting'),null);
      await startPage.waitForFunction(()=>document.querySelector('[data-category="FOOD"]')?.dataset.waiting==='true');
      assert.equal(await startPage.locator('#categoryChooser').isVisible(),true);
      assert.equal(await startPage.locator('#matchLoading').isVisible(),false);
      await startPage.waitForFunction(()=>window.__roundAttempts>=2);
      assert.equal(await selected.getAttribute('data-pending'),'true');
      // Recover the pending category selection; then reproduce leaving a
      // genuinely paused online match with connectivity entirely disabled.
      await startPage.evaluate(()=>{
        window.battlePiczBackend.setRoundConfig=async()=>({
          category:'FOOD',difficulty:'easy',
          questions:window.BATTLE_PICZ_QUESTIONS.FOOD.slice(0,3)
        });
      });
      await startPage.waitForFunction(()=>!intro && !ended && document.querySelectorAll('#grid .tile').length===49,null,{timeout:25000});
      await startPage.locator('#grid .tile:not(.open)').first().click();
      await startPage.locator('.pause').click();
      const progressKey='battle-picz.progress.test-match.1';
      const saved=await startPage.evaluate(key=>JSON.parse(localStorage.getItem(key)),progressKey);
      assert.ok(saved?.state?.openedTiles?.length===1,'paused progress saved before returning to lobby');
      await startPage.evaluate(()=>{window.__sameDocument=true;window.__lobbyRefreshes=0;
        window.battlePiczBackend.getWeeklyDashboard=async()=>{
          window.__lobbyRefreshes++;
          return {matches:[],profile:{coins:494},current:null,previous:null};
        };
      });
      await context.setOffline(true);
      await startPage.locator('[data-pause="lobby"]').click();
      await startPage.locator('.match-panel.show').waitFor({state:'visible'});
      assert.equal(await startPage.evaluate(()=>window.__sameDocument),true,'return to lobby must not reload the document');
      assert.equal(await startPage.locator('.pause-dialog').evaluate(el=>el.open),false);
      await startPage.waitForFunction(()=>document.querySelector('.matches-state').textContent.includes('No connection'));
      assert.equal(await startPage.evaluate(()=>window.__lobbyRefreshes),0,'no offline dashboard request');
      assert.equal(new URL(startPage.url()).searchParams.has('matchId'),false);
      await startPage.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
      const afterLeave=await startPage.evaluate(key=>JSON.parse(localStorage.getItem(key)),progressKey);
      assert.deepEqual(afterLeave.state,saved.state,'leaving lobby must preserve the paused round');
      await startPage.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
      assert.deepEqual(await startPage.evaluate(key=>JSON.parse(localStorage.getItem(key)),progressKey),afterLeave,'lobby pagehide must not overwrite the saved round');
      await context.setOffline(false);
      await startPage.waitForFunction(()=>window.__lobbyRefreshes===1);
      await startPage.waitForFunction(()=>document.querySelector('.matches-coins-value').textContent==='494 COINS');
      assert.deepEqual(startErrors,[],'mock multiplayer start and offline lobby must not throw');
      // A cached lobby card remains usable while the device is offline.
      await startPage.evaluate(()=>{
        window.battlePiczBackend.getWeeklyDashboard=async()=>({matches:[{
          id:'test-match',match:{id:'test-match',seed:'test-seed',status:'active',game_config:{}},
          bucket:'your-turn',action:'play',currentRound:1,myRoundsWon:0,theirRoundsWon:0,
          roundConfig:{category:'FOOD',difficulty:'easy'},opponent:{profiles:{display_name:'Friend'}}
        }],profile:{coins:494},current:null,previous:null});
        window.dispatchEvent(new CustomEvent('battle-picz:profile-updated'));
      });
      const play=startPage.locator('.match-card-primary[data-action="play"]');
      await play.waitFor({state:'visible'});
      await context.setOffline(true);
      await play.click();
      assert.equal(await play.getAttribute('data-pending'),'true');
      await startPage.waitForFunction(()=>document.querySelector('[data-action="play"]')?.dataset.waiting==='true');
      assert.equal(await startPage.locator('.match-panel.show').isVisible(),true);
      assert.equal(new URL(startPage.url()).searchParams.has('matchId'),false);
      await context.setOffline(false);
      await startPage.waitForURL(/matchId=test-match/);
      await startPage.close();
      await context.close();
    }
    // Real service worker: cache the public shell without signing into a real account.
    const cached=await browser.newContext({viewport:{width:375,height:812}});
    const cold=await cached.newPage();
    await cold.goto(url,{waitUntil:'domcontentloaded'});
    await cold.evaluate(()=>navigator.serviceWorker.ready);
    await cold.waitForFunction(()=>!!navigator.serviceWorker.controller);
    await cold.evaluate(()=>localStorage.setItem('battle-picz.onboarding-complete','guest'));
    await cached.setOffline(true);
    await cold.goto(url,{waitUntil:'domcontentloaded'});
    await cold.locator('.match-panel.show').waitFor({state:'visible'});
    await cold.waitForFunction(()=>document.querySelector('.matches-state')?.textContent.includes('No connection'));
    assert.equal(await cold.locator('.matches-state').getAttribute('data-waiting'),'true');
    await cached.close();
  } finally { await browser.close(); }
}

run().then(()=>server.close(),error=>{console.error(error);server.close();process.exitCode=1;});
