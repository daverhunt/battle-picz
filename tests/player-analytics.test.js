const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('client analytics deduplicate daily activity and never send exception messages', async () => {
  const handlers = {}, calls = [];
  const window = {addEventListener:(name,fn)=>{handlers[name]=fn;}};
  vm.runInNewContext(fs.readFileSync('ui/services/player-analytics.js','utf8'),{
    window,document:{addEventListener(){}},AbortSignal
  });
  let session;
  const track = window.PicRivalsAnalytics({
    readSession:()=>session,url:'https://example.test',publishableKey:'public',
    fetch:async(_url,params)=>calls.push(JSON.parse(params.body))
  });
  track('activity');
  session = {user:{id:'player'},access_token:'test'};
  track('activity'); track('activity');
  handlers.error({message:'private player email'});
  handlers['pic-rivals:advertising']({detail:{operation:'request',format:'invalid'}});
  await Promise.resolve();
  assert.deepEqual(calls,[
    {p_event:'activity',p_dimension:''},
    {p_event:'app_error',p_dimension:'script'}
  ]);
});
