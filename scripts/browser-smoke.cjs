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
      const context = await browser.newContext({viewport:{width,height:812},isMobile:true,hasTouch:true,deviceScaleFactor:2});
      const page = await context.newPage();
      const errors=[];
      page.on('pageerror',error=>errors.push(error.message));
      await page.goto(url,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>typeof window.BattlePiczCategories?.render==='function',{timeout:15000});
      const result = await page.evaluate(async()=>{
        const chooser=document.getElementById('categoryChooser');
        const options=document.getElementById('categoryOptions');
        const game=document.getElementById('game');
        assertNothing();
        function assertNothing() {} // Keep fixture self-contained.
        let chosen;
        const old=window.battlePiczBackend;
        window.battlePiczBackend={
          readSession:()=>({user:{id:'test-player'}}),
          rpc:async name=>{
            if(name!=='list_categories') throw Error('Unexpected test RPC: '+name);
            return {coins:20,categories:[
              {id:'FOOD',name:'Food',price:0,owned:true,pictureCount:100},
              {id:'SPACE',name:'Space',price:30,owned:false,pictureCount:2}
            ]};
          }
        };
        try {
          game?.classList.remove('hidden');
          chooser.classList.remove('hidden');
          await window.BattlePiczCategories.render(options,id=>{chosen=id;});
          const food=options.querySelector('[data-category="FOOD"]');
          const soon=options.querySelector('[data-category="SPACE"]');
          food?.click();
          return {
            title:document.title,
            inside:chooser.contains(document.getElementById('chooserTitle'))&&chooser.contains(options),
            coinWallet:!!chooser.querySelector('#categoryTopCoins'),
            noShopOrSettings:!chooser.querySelector('.pic-header-button'),
            random:!!options.querySelector('[data-category="RANDOM"]'),
            foodPlayable:!!food&&!food.disabled,
            soonDisabled:!!soon&&soon.disabled,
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
      assert.equal(result.chosen,'FOOD');
      assert.equal(result.horizontalOverflow,false,'no horizontal overflow on mobile');
      assert.equal(result.wordmarks,true,'wordmark assets must load');
      assert.deepEqual(errors,[],'page should not throw JavaScript errors');
      console.log('Browser smoke passed at '+width+'px',JSON.stringify(result));
      await context.close();
    }
  } finally { await browser.close(); }
}

run().then(()=>server.close(),error=>{console.error(error);server.close();process.exitCode=1;});
