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
    for (const width of [393, 320]) {
      const context = await browser.newContext({viewport:{width,height:812},isMobile:true,hasTouch:true,deviceScaleFactor:2});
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
        contentType:'text/javascript',
        body:"window.BATTLE_PICZ_SUPABASE={url:'https://mock.invalid',publishableKey:'test'};"
      }));
      await offline.goto(url+'?practice=lobby', {waitUntil:'domcontentloaded'});
      const practiceLobby = offline.locator('.practice-lobby');
      await practiceLobby.waitFor({state:'visible'});
      assert.deepEqual(await practiceLobby.locator('.match-card-score b').allTextContents(), ['2','1','0','0']);
      await practiceLobby.getByRole('button', {name:'Their Turn'}).click();
      assert.deepEqual(await practiceLobby.locator('.match-card-score b').allTextContents(), ['1','0']);
      await practiceLobby.getByRole('button', {name:'Start practice'}).click();
      await offline.waitForURL('**/?practice=1');
      assert.equal(await offline.evaluate(()=>window.battlePiczBackend.configured),false);
      await offline.locator('#categoryOptions [data-category="FOOD"]').waitFor({state:'visible'});
      const categoryHeaderAligned = await offline.locator('.category-topbar').evaluate(header => {
        const bar = header.getBoundingClientRect();
        const brand = header.querySelector('.pic-header-brand').getBoundingClientRect();
        const wallet = header.querySelector('.pic-header-wallet').getBoundingClientRect();
        return Math.abs((brand.left + brand.right - bar.left - bar.right) / 2) < 1 && wallet.right < brand.left;
      });
      assert.ok(categoryHeaderAligned,'category wordmark is centered and clears the wallet');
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
      const frozen=await offline.locator('#pictureSeconds').textContent();
      assert.equal(frozen,'30','a practice picture starts with 30 seconds');
      const burstTimer=offline.locator('#versusTimer');
      const remaining=()=>burstTimer.evaluate(el=>Number(el.style.getPropertyValue('--burst-remaining')));
      const frozenOutline=await remaining();
      await offline.waitForTimeout(1200);
      assert.equal(await offline.locator('#pictureSeconds').textContent(),frozen,'timer stays paused during signal loss');
      assert.equal(await remaining(),frozenOutline,'VS outline stays paused during signal loss');
      assert.equal(await offline.evaluate(()=>intro),true);
      blockPictures=false;
      await offline.waitForFunction(()=>document.querySelectorAll('#grid .tile').length===49);
      await offline.waitForFunction(()=>!document.getElementById('intro').classList.contains('show') && intro === false && !ended, null, {timeout:20000});
      assert.equal(await offline.locator('#matchLoading').isVisible(),false,'recovery hides loading overlay');
      const aligned = await offline.locator('#game').evaluate(game => {
        const frame = game.getBoundingClientRect();
        const bounds = selector => game.querySelector(selector).getBoundingClientRect();
        const onScreen = ['.header','.powers','.letters'].every(selector => {
          const box = bounds(selector);
          return box.left >= frame.left + 13 && box.right <= frame.right - 13 && box.bottom <= frame.bottom;
        });
        const burst = bounds('.header .vs');
        const scoreClearance = bounds('#myscore').right < burst.left && bounds('#opscore').left > burst.right;
        const overlapsPlates = bounds('.header .hl').right > burst.left + 5 && bounds('.header .hr').left < burst.right - 5;
        const digits = bounds('#pictureSeconds');
        const timerInStar = digits.top >= burst.top && digits.bottom <= burst.bottom &&
          digits.left >= burst.left && digits.right <= burst.right &&
          getComputedStyle(document.querySelector('.header .vs'), '::after').content === 'none';
        return onScreen && bounds('.board').top >= bounds('.powers').bottom + 4 &&
          burst.width >= 50 && scoreClearance && overlapsPlates && timerInStar;
      });
      assert.ok(aligned,'matchup, power-ups and keyboard share safe side gutters');
      const boostIcons = await offline.locator('.powers .pu').evaluateAll(buttons => buttons.map(button => {
        const icon = getComputedStyle(button, '::before');
        return {icon:icon.content.replace(/^['\"]|['\"]$/g,''), visible:icon.display !== 'none' && Number.parseFloat(icon.height) > 0, label:button.getAttribute('aria-label'), count:button.querySelector('b').textContent};
      }));
      assert.deepEqual(boostIcons.map(({icon,visible,count})=>({icon,visible,count})), [
        {icon:'💣',visible:true,count:'1'}, {icon:'❌',visible:true,count:'3'}, {icon:'💡',visible:true,count:'2'}
      ], 'active gameplay theme shows all three boost icons and counters');
      assert.ok(boostIcons.every(({label})=>label && label.includes('remaining')), 'icon-only boosts retain accessible names');
      const pictureMarkers = offline.locator('.qtimers .qt');
      assert.deepEqual(await pictureMarkers.allTextContents(), ['1','2','3']);
      assert.equal(await pictureMarkers.first().getAttribute('aria-current'),'step');
      assert.ok(await offline.locator('.picture-countdown').isVisible());
      await offline.waitForFunction(()=>Number(document.getElementById('versusTimer').style.getPropertyValue('--burst-remaining'))<100);
      assert.ok(await burstTimer.locator('.burst-remaining').isVisible());
      const elapsedStroke = await burstTimer.locator('.burst-track').evaluate(el=>getComputedStyle(el).stroke);
      const remainingStroke = await burstTimer.locator('.burst-remaining').evaluate(el=>getComputedStyle(el).stroke);
      assert.equal(elapsedStroke,'rgb(237, 38, 46)');
      assert.equal(remainingStroke,'rgb(255, 249, 209)');
      assert.equal(await offline.locator('#myscore').textContent(),'0');
      assert.equal(await offline.locator('#reveals').textContent(),'7');
      await offline.locator('#grid .tile:not(.open)').first().click();
      assert.equal(await offline.locator('#grid .tile.open').count(),1);
      assert.equal(await offline.locator('#reveals').textContent(),'6');
      await offline.locator('.pause').click();
      await offline.locator('.pause-dialog[open]').waitFor({state:'visible'});
      await offline.locator('[data-pause="resume"]').click();
      assert.equal(await offline.locator('.pause-dialog').evaluate(dialog=>dialog.open),false);
      await offline.getByRole('button',{name:'Pass picture'}).click();
      await pictureMarkers.nth(1).locator('xpath=self::*[@aria-current="step"]').waitFor();
      assert.equal(await pictureMarkers.count(),3);
      assert.deepEqual(await pictureMarkers.locator('span').allTextContents(),['1','2','3']);
      const missed = pictureMarkers.first();
      assert.match(await missed.getAttribute('aria-label'),/^Picture 1.*not solved$/);
      const markerStyle = await missed.evaluate(el=>({
        underline:getComputedStyle(el).borderBottomColor,
        overlay:getComputedStyle(el,'::after').content
      }));
      assert.deepEqual(markerStyle,{underline:'rgb(201, 74, 85)',overlay:'none'});
      for (const index of [2,3]) {
        await offline.waitForFunction(()=>intro===false);
        await offline.getByRole('button',{name:'Pass picture'}).click();
        if (index===2) await offline.locator('.qtimers .qt[aria-current=step]').filter({hasText:'3'}).waitFor();
      }
      const results=offline.locator('#roundSummary.show');
      await results.locator('.snap-result-header img').waitFor({state:'visible'});
      assert.equal(await results.locator('.summary-row').count(),3);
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
      const introLabel = toolsPage.locator('#intro.show .intro-label');
      await introLabel.waitFor({state:'visible'});
      assert.equal(await introLabel.textContent(), 'Round 1 · Tools & DIY');
      const badge = await introLabel.evaluate(el => {
        const css = getComputedStyle(el);
        const box = el.getBoundingClientRect();
        const board = el.parentElement.getBoundingClientRect();
        return {color:css.color, gold:css.backgroundImage.includes('255, 209, 44'), fits:box.left >= board.left && box.right <= board.right};
      });
      assert.deepEqual(badge,{color:'rgb(57, 34, 4)',gold:true,fits:true});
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
      await startPage.route(/\/multiplayer\.js(?:\?|$)/,async r=>{
        const original=await fs.readFile(path.join(root,'multiplayer.js'),'utf8');
        const stub=`
          (() => {
            const proto=window.BattlePiczBackend.prototype;
            Object.assign(proto,{
              readSession:()=>({user:{id:'test-player'}}),
              completeAuthRedirect:async()=>null,
              getWeeklyDashboard:async()=>({
                matches:[{id:'score-fixture',match:{seed:'score-seed',status:'active',game_config:{}},bucket:'your-turn',action:'play',currentRound:2,myRoundsWon:2,theirRoundsWon:1,lastPlayedAt:Date.now()-2*3600000,roundConfig:{category:'FOOD',difficulty:'easy'},opponent:{profiles:{display_name:'Gemma hols'}}},
                  {id:'waiting-without-invite',match:{seed:'prior-seed',status:'waiting',game_config:{}},bucket:'waiting',action:'waiting',currentRound:1,myRoundsWon:12,theirRoundsWon:34,lastPlayedAt:Date.now()-3600000},
                  {id:'waiting-fixture',match:{seed:'waiting-seed',status:'waiting',invite_code:'ABCDEF',created_at:new Date(Date.now()-3600000).toISOString(),game_config:{}},bucket:'waiting',action:'waiting',currentRound:1,myRoundsWon:0,theirRoundsWon:0}],
                profile:{coins:503},current:{end:Date.now()+60000,wins:2,losses:1,draws:0,matchesPlayed:3,opponentsPlayed:2,roundsPlayed:4,coins:20},previous:null
              }),
              finalizeWeeklyTournaments:async()=>{},
              getProfile:async()=>({coins:503,display_name:'Dave',power_bomb:2,power_remove:10,power_reveal:5}),
              createChallenge:async()=>{await new Promise(r=>setTimeout(r,1100));return {match_id:'test-match',invite_code:'ABCDEF',share_url:location.origin+'/?challenge=ABCDEF'};},
              getMatch:async()=>({id:'test-match',seed:'test-seed',status:'waiting'}),
              getMatchContext:async id=>{
                if(id==='deleted-fixture'){
                  sessionStorage.setItem('removed-fixture','shown');
                  throw Object.assign(new Error('Opponent account deleted'),{code:'OPPONENT_ACCOUNT_DELETED'});
                }
                await new Promise(r=>setTimeout(r,1300));
                return {match:{id:'test-match',seed:'test-seed',status:'waiting'},me:{user_id:'test-player',profiles:{display_name:'Test',power_bomb:5,power_remove:5,power_reveal:5}},opponent:null,roundResults:[],currentRound:1,canChoose:true,canPlay:false,roundConfig:null};
              },
              rpc:async name=>{
                if(name==='removed_match_notices') return sessionStorage.getItem('removed-fixture')==='shown' ? [{match_id:'deleted-fixture',opponent_display_name:'Gemma & Co.'}] : [];
                if(name==='remove_ended_match') return sessionStorage.setItem('removed-fixture','removed');
                if(name==='round_boosts') return {bomb:1,remove:3,reveal:2,penalties:[0,0,0]};
                if(name==='list_categories') return {coins:503,categories:[{id:'FOOD',name:'Food',price:0,owned:true,pictureCount:100}]};
                return null;
              }
            });
          })();`;
        await r.fulfill({contentType:'text/javascript',body:original+'\n'+stub});
      });
      await startPage.goto(url,{waitUntil:'domcontentloaded'});
      const score = startPage.locator('.match-card-score');
      await score.waitFor({state:'visible'});
      assert.equal(await startPage.locator('.match-card-meta').textContent(), 'Round 2 · Food & Drink');
      assert.deepEqual(await score.locator('b').allTextContents(), ['2','1']);
      await startPage.locator('.match-card-age').filter({hasText:/^2h ago$/}).waitFor();
      assert.equal(await startPage.locator('.match-card-avatar .player-initials').textContent(), 'GH');
      await startPage.locator('[data-tab="waiting"]').click();
      const waitingButtons = startPage.getByRole('button',{name:/^waiting$/i});
      const waitingButton = waitingButtons.last();
      const shareInvite = startPage.getByRole('button',{name:/^share invite$/i});
      assert.ok(await waitingButton.isDisabled());
      assert.ok(await shareInvite.isEnabled());
      const rows = startPage.locator('.match-card');
      assert.equal(await rows.count(), 2);
      const firstRow = await rows.first().boundingBox();
      const inviteRow = await rows.last().boundingBox();
      const firstScore = rows.first().locator('.match-card-score');
      const inviteScore = rows.last().locator('.match-card-score');
      assert.deepEqual(await firstScore.locator('b').allTextContents(), ['12','34']);
      assert.equal(firstRow.height, inviteRow.height);
      const scoreBox = await inviteScore.boundingBox();
      const firstDash = await firstScore.locator('.match-card-score-separator').boundingBox();
      const inviteDash = await inviteScore.locator('.match-card-score-separator').boundingBox();
      assert.equal(firstDash.x, inviteDash.x);
      const scoreFits = await firstScore.evaluate(el => {
        const digits = [...el.querySelectorAll('b')].map(b => b.getBoundingClientRect());
        const dash = el.querySelector('.match-card-score-separator').getBoundingClientRect();
        return digits[0].right <= dash.left && digits[1].left >= dash.right &&
          el.scrollWidth <= el.clientWidth;
      });
      assert.ok(scoreFits);
      assert.ok(Math.abs(inviteRow.y + inviteRow.height/2 - scoreBox.y - scoreBox.height/2) < 1);
      assert.ok(inviteRow.height < 100);
      const timeBox = await rows.last().locator('.match-card-age').boundingBox();
      const inviteBox = await shareInvite.boundingBox();
      assert.ok(inviteBox.x >= timeBox.x + timeBox.width);
      assert.ok(Math.abs(inviteBox.y + inviteBox.height/2 - timeBox.y - timeBox.height/2) < 1);
      assert.ok(inviteBox.x + inviteBox.width <= inviteRow.x + inviteRow.width);
      await startPage.locator('[data-tab="your-turn"]').click();
      await startPage.evaluate(()=>{
        const original=window.battlePiczBackend.getMatchContext.bind(window.battlePiczBackend);
        window.battlePiczBackend.getMatchContext=async id=>{
          if (id==='score-fixture') throw new TypeError('Connection dropped while opening battle');
          return original(id);
        };
        window.__lobbyDocument=true;
      });
      const playMatch=startPage.locator('.match-card-primary[data-action="play"]');
      await playMatch.click();
      await startPage.locator('.matches-state.error').filter({hasText:'Connection dropped'}).waitFor();
      assert.equal(await playMatch.getAttribute('data-pending'),null);
      assert.equal(new URL(startPage.url()).searchParams.has('matchId'),false);
      await startPage.locator('.matches-test-week').evaluate(button => button.click());
      const summary = startPage.locator('.weekly-summary');
      assert.equal(await summary.locator('[data-weekly="wins"]').textContent(),'0');
      await summary.locator('.weekly-coins[data-weekly-stage="shown"]').waitFor({state:'visible'});
      assert.deepEqual(await summary.locator('.weekly-result-grid strong').allTextContents(),['2','1','0']);
      assert.equal(await summary.locator('dt .player-placeholder').count(),1);
      await summary.locator('.weekly-continue').click();
      await startPage.locator('.matches-settings').click();
      const settings=startPage.locator('.settings-screen');
      await settings.locator('.settings-title').waitFor({state:'visible'});
      assert.equal(await settings.locator('.snap-screen-brand img').getAttribute('alt'),'Pic Rivals');
      await settings.locator('.settings-avatar .player-initials').filter({hasText:'D'}).waitFor();
      assert.equal(await settings.getByRole('link',{name:'Privacy Policy'}).getAttribute('href'),'/privacy.html');
      await startPage.evaluate(()=>{
        window.battlePiczBackend.deleteMyAccount=async()=>{throw new Error('Deletion test connection dropped');};
      });
      startPage.once('dialog', dialog => dialog.accept());
      const deleteAccount=settings.getByRole('button',{name:'Delete account'});
      await deleteAccount.click();
      await settings.getByText('Deletion test connection dropped').waitFor();
      assert.ok(await deleteAccount.isEnabled());
      await settings.locator('.settings-edit-name').click();
      await settings.locator('.settings-modal:not([hidden]) input').waitFor({state:'visible'});
      await settings.locator('.settings-cancel-name').click();
      await settings.locator('.settings-back').click();
      await startPage.locator('.matches-add-coins').click();
      const buyCoins=startPage.locator('.picrivals-coin-dialog[open]');
      await buyCoins.waitFor({state:'visible'});
      assert.equal(await buyCoins.locator('.coin-purchase-pack').count(),3);
      await buyCoins.getByRole('button',{name:'Close buy coins'}).click();
      assert.equal(await startPage.locator('.matches-shop').count(),0);
      await startPage.evaluate(()=>{
        window.showPicRivalsInvitePopup({match:{id:'invite-fixture',mode:'challenge',status:'waiting',invite_code:'ABCDEF'},currentRound:1});
      });
      const invite=startPage.locator('.snap-invite-card');
      await invite.getByRole('heading',{name:'Round 1 complete!'}).waitFor({state:'visible'});
      await invite.getByRole('button',{name:'Close invite'}).click();
      await startPage.locator('.matches-start').click();
      const startLayout=await startPage.locator('.start-game-options').evaluate(panel=>{
        const bounds=panel.getBoundingClientRect();
        const rows=[...panel.querySelectorAll('button')];
        return rows.length===3 && rows.every(row=>{
          const box=row.getBoundingClientRect();
          const style=getComputedStyle(row);
          return box.left>=bounds.left+10 && box.right<=bounds.right-10 &&
            box.height>=54 && box.height<=64 && style.backgroundColor==='rgba(0, 0, 0, 0)' &&
            style.backgroundImage==='none';
        });
      });
      assert.ok(startLayout,'start options share one inset panel with compact, flat rows');
      await startPage.locator('.matches-code').click();
      const codeDialog=startPage.locator('.snap-join-dialog[open]');
      await codeDialog.getByLabel('Challenge code').fill('ABCDEF');
      await codeDialog.getByRole('button',{name:'Close enter code'}).click();
      assert.equal(await codeDialog.count(),0);
      await startPage.locator('.start-game-menu').waitFor({state:'visible'});
      const startOption=startPage.locator('.matches-new');
      const optionHeight=(await startOption.boundingBox()).height;
      await startOption.click();
      assert.equal(await startPage.locator('.matches-new').getAttribute('data-pending'),'true');
      assert.equal(await startPage.locator('.matches-new').getAttribute('data-waiting'),null);
      await startPage.waitForFunction(()=>document.querySelector('.matches-new')?.dataset.waiting==='true');
      assert.equal(await startPage.locator('.start-game-menu').isVisible(),true);
      assert.equal((await startOption.boundingBox()).height,optionHeight,'a spinner must not resize the button');
      assert.equal(new URL(startPage.url()).searchParams.has('matchId'),false);
      await startPage.waitForURL(/matchId=test-match/);
      await startPage.locator('#categoryOptions [data-category="FOOD"]').waitFor({state:'visible'});
      assert.equal(await startPage.evaluate(()=>window.__overlayFlashed),false,'Start Game to categories must never flash the picture spinner');
      assert.equal(await startPage.locator('#matchBootStatus').count(),0);
      assert.equal(await startPage.evaluate(()=>window.__lobbyDocument),true);
      assert.equal(await startPage.locator('.start-game-menu').isVisible(),false);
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
      await startPage.evaluate(()=>{
        window.battlePiczBackend.setRoundConfig=async()=>({category:'FOOD',difficulty:'easy'});
        const originalContext=window.battlePiczBackend.getMatchContext.bind(window.battlePiczBackend);
        window.__submitCalls=0;
        window.__savedTurnReads=0;
        window.battlePiczBackend.submitTurn=async()=>{
          window.__submitCalls++;
          throw new TypeError('The server response was lost');
        };
        window.battlePiczBackend.getMatchContext=async id=>{
          window.__savedTurnReads++;
          if (window.__savedTurnReads===1) throw new TypeError('Offline while checking the save');
          const context=await originalContext(id);
          context.match.mode='challenge';
          context.turns=[{user_id:'test-player',round_no:1,score:0}];
          context.me.player_no=1;
          context.ownTurn=context.turns[0];
          return context;
        };
      });
      await startPage.waitForFunction(()=>document.querySelectorAll('#grid .tile').length===49 && intro===false);
      assert.deepEqual(await startPage.locator('.powers button b').allTextContents(),['1','3','2']);
      await startPage.locator('.pause').click();
      const pauseMenu=startPage.locator('.pause-dialog[open]');
      await pauseMenu.getByRole('button',{name:'How to Play'}).click();
      await pauseMenu.getByRole('heading',{name:'Scoring'}).waitFor();
      assert.ok(await pauseMenu.getByText(/deducts 250 points/).isVisible());
      assert.ok(await pauseMenu.getByText(/Remove and Reveal deduct 125 points each/).isVisible());
      await pauseMenu.getByRole('button',{name:'Close pause menu'}).click();
      for (let picture=0;picture<3;picture++) {
        await startPage.getByRole('button',{name:'Pass picture'}).click();
        if (picture<2) await startPage.waitForFunction(index=>qi===index && intro===false,picture+1);
      }
      const saveDialog=startPage.getByRole('dialog',{name:'Saving round'});
      await saveDialog.waitFor();
      assert.ok(await saveDialog.getByText('Reconnecting…').isVisible());
      assert.equal(await startPage.evaluate(()=>document.querySelector('.pic-network-dialog')?.matches(':modal')),true);
      await startPage.keyboard.press('Escape');
      assert.ok(await saveDialog.isVisible());
      await startPage.locator('.snap-invite-card').waitFor();
      assert.equal(await saveDialog.count(),0);
      assert.equal(await startPage.evaluate(()=>window.__submitCalls),1,'confirm a saved turn without submitting it again');
      await startPage.goto(url+'?matchId=deleted-fixture',{waitUntil:'domcontentloaded'});
      await startPage.waitForURL(url);
      const removalNotice = startPage.locator('.match-card-removed');
      await removalNotice.getByText('Gemma & Co.',{exact:true}).waitFor();
      await removalNotice.getByText('Your opponent deleted their account.').waitFor();
      assert.equal(await removalNotice.locator('.match-card-meta,.match-card-score').count(),0);
      await removalNotice.getByRole('button',{name:'Remove',exact:true}).click();
      await removalNotice.waitFor({state:'hidden'});
      await startPage.reload();
      await startPage.locator('.match-card-score').waitFor();
      assert.equal(await removalNotice.isVisible(),false);
      assert.deepEqual(startErrors,[],'mock multiplayer start must not throw');
      await startPage.close();
      await context.close();
    }
  } finally { await browser.close(); }
}

run().then(()=>server.close(),error=>{console.error(error);server.close();process.exitCode=1;});
