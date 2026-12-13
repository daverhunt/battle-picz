const test = require('node:test');
const assert = require('node:assert/strict');
const {create} = require('../ui/services/advertising.js');

const settings = {
  ads_enabled:true, rewarded_ads_enabled:true, interstitial_ads_enabled:true, banner_ads_enabled:false,
  ads_test_mode:true, rewarded_ad_coins:20, interstitial_every_n_games:3,
  interstitial_cooldown_seconds:300, max_interstitials_per_day:2
};
function fixture() {
  const items = new Map(), events = [];
  let value = {...settings, ads_enabled:false}, timestamp = Date.UTC(2026,11,13), safe = true, fail = false;
  const service = create({
    title:'pic-rivals',platform:'android',fetchConfig:async()=>value,
    storage:{getItem:key=>items.get(key),setItem:(key,v)=>items.set(key,v)},
    safeToShow:()=>safe,hasConsent:()=>true,now:()=>timestamp,
    emit:(...event)=>events.push(event.join(':')),
    provider:{testOnly:true,load:async()=>{if(fail) throw Error('load failed'); return {};},show:async()=>true}
  });
  return {service, events, enable:()=>{value=settings;}, unsafe:()=>{safe=false;},
    advance:ms=>{timestamp+=ms;}, fail:()=>{fail=true;}, bad:()=>{value={ads_enabled:'true'};}};
}
test('ads fail closed by default and refresh a changed configuration', async()=>{
  const f=fixture();
  assert.equal(await f.service.testRewardedAd(),false);
  assert.deepEqual(f.events,[]);
  f.enable();
  await f.service.refresh(true);
  assert.equal(await f.service.testRewardedAd(),true);
  f.bad();
  await f.service.refresh(true);
  assert.equal(await f.service.testRewardedAd(),false);
});
test('completed matches count once and respect cadence, cooldown and daily cap',async()=>{
  const f=fixture();
  f.enable();
  for(const id of ['one','one','two']) assert.equal(await f.service.completedGame(id),false);
  assert.equal(await f.service.completedGame('three'),true);
  for(const id of ['four','five','six']) assert.equal(await f.service.completedGame(id),false);
  f.advance(300001);
  for(const id of ['seven','eight']) assert.equal(await f.service.completedGame(id),false);
  assert.equal(await f.service.completedGame('nine'),true);
  f.advance(300001);
  for(const id of ['ten','eleven','twelve']) assert.equal(await f.service.completedGame(id),false);
  assert.equal(f.events.filter(value=>value==='impression:interstitial').length,2);
});
test('application safety and failed requests never show an ad',async()=>{
  const f=fixture();
  f.enable(); f.fail();
  assert.equal(await f.service.testRewardedAd(),false);
  assert.deepEqual(f.events,['request:rewarded','failure:rewarded']);
  f.unsafe();
  assert.equal(await f.service.testRewardedAd(),false);
  assert.equal(f.events.length,2);
});
