const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs');
const html = fs.readFileSync('index.html','utf8');
const inventory = fs.readFileSync('ui/power-ups.js','utf8');

test('practice resets its round allowance and depleted buttons stay disabled', async () => {
  const icons = ['bomb','remove','reveal'].map(power => ({
    dataset:{power}, querySelector:()=>({}), classList:{toggle(){}}, setAttribute(k,v){this[k]=v;}
  }));
  const context = {
    document:{querySelectorAll:()=>icons}, MATCH_ID:null, powerUpBusy:false,
    ROUND_BOOSTS:{bomb:1,remove:3,reveal:2}, powerUps:{bomb:0,remove:0,reveal:0}, roundBoostPenalties:[250,0,0],
  };
  vm.runInNewContext(inventory.slice(0,inventory.indexOf('      async function consumePowerUp')),context);
  context.renderPowerUps();
  assert.ok(icons.every(icon=>icon.disabled));
  await context.loadRoundBoosts();
  assert.equal(JSON.stringify(context.powerUps),'{"bomb":1,"remove":3,"reveal":2}');
  assert.equal(JSON.stringify(context.roundBoostPenalties),'[0,0,0]');
  assert.ok(icons.every(icon=>!icon.disabled));
  assert.match(icons[0]['aria-label'],/costs 250 points/);
  assert.match(icons[1]['aria-label'],/costs 125 points/);
  assert.match(icons[2]['aria-label'],/costs 125 points/);
});

test('practice charges each boost to its picture and cannot spend a depleted boost', async () => {
  const message = {};
  let effects = 0, saves = 0;
  const context = {
    document:{querySelectorAll:()=>[],querySelector:()=>({})},
    MATCH_ID:null, intro:false, ended:false, qi:0, start:0,
    performance:{now:()=>100}, window:{}, $:()=>message,
    powerUpBusy:false, powerUps:{bomb:1,remove:3,reveal:2}, roundBoostPenalties:[0,0,0],
    saveProgress:()=>saves++,
  };
  vm.runInNewContext(inventory.slice(0,inventory.indexOf('      document.querySelector("[data-power=bomb]")')),context);
  await context.consumePowerUp('bomb',()=>effects++);
  assert.equal(message.textContent,'BOOST USED · −250 POINTS');
  await context.consumePowerUp('bomb',()=>effects++);
  assert.equal(effects,1);
  context.qi=1;
  await context.consumePowerUp('remove',()=>effects++);
  assert.equal(message.textContent,'BOOST USED · −125 POINTS');
  context.qi=2;
  await context.consumePowerUp('reveal',()=>effects++);
  assert.deepEqual(context.roundBoostPenalties,[250,125,125]);
  await context.consumePowerUp('remove',()=>effects++);
  await context.consumePowerUp('remove',()=>effects++);
  await context.consumePowerUp('remove',()=>effects++);
  assert.deepEqual(context.roundBoostPenalties,[250,125,375]);
  assert.deepEqual(context.powerUps,{bomb:0,remove:0,reveal:1});
  assert.equal(effects,5);
  assert.equal(saves,5);
});

test('inline and extracted scripts parse',()=>{
  for(const match of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)) new vm.Script(match[1]);
  for(const match of html.matchAll(/<script\s+src="([^"?]+)(?:\?[^" ]*)?"/g)) new vm.Script(fs.readFileSync(match[1],'utf8'),{filename:match[1]});
});

test('game engine starts with three Removes and unchanged Bomb and Reveal limits',()=>{
  assert.match(fs.readFileSync('ui/game-engine.js','utf8'),/ROUND_BOOSTS\s*=\s*\{\s*bomb:\s*1,\s*remove:\s*3,\s*reveal:\s*2\s*\}/);
});
