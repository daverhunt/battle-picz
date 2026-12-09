const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs');
const html = fs.readFileSync('index.html','utf8');
const inventory = fs.readFileSync('ui/power-ups.js','utf8');

test('practice resets its round allowance and depleted buttons stay disabled', async () => {
  const icons = ['bomb','remove','reveal'].map(power => ({
    dataset:{power}, querySelector:()=>({}), classList:{toggle(){}}, setAttribute(k,v){this[k]=v;}
  }));
  const context = {
    document:{querySelectorAll:()=>icons}, MATCH_ID:null, powerUpBusy:false,
    ROUND_BOOSTS:{bomb:1,remove:2,reveal:2}, powerUps:{bomb:0,remove:0,reveal:0}, roundBoostPenalties:[250,0,0],
  };
  vm.runInNewContext(inventory.slice(0,inventory.indexOf('      async function consumePowerUp')),context);
  context.renderPowerUps();
  assert.ok(icons.every(icon=>icon.disabled));
  await context.loadRoundBoosts();
  assert.equal(JSON.stringify(context.powerUps),'{"bomb":1,"remove":2,"reveal":2}');
  assert.equal(JSON.stringify(context.roundBoostPenalties),'[0,0,0]');
  assert.ok(icons.every(icon=>!icon.disabled));
  assert.match(icons[0]['aria-label'],/costs 250 points/);
});

test('inline and extracted scripts parse',()=>{
  for(const match of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)) new vm.Script(match[1]);
  for(const match of html.matchAll(/<script\s+src="([^"?]+)(?:\?[^" ]*)?"/g)) new vm.Script(fs.readFileSync(match[1],'utf8'),{filename:match[1]});
});
