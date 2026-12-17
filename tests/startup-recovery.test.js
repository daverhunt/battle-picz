const test = require('node:test');
const assert = require('node:assert/strict');
const {BattlePiczBackend, SESSION_KEY, MATCH_KEY} = require('../multiplayer.js');

for (const [name, expiry, responses, expected] of [
  ['new device', null, [], 'welcome'],
  ['deleted user', 9999999999, [[403,{code:'user_not_found'}]], 'welcome'],
  ['revoked session', 9999999999, [[401,{code:'session_not_found'}],[400,{code:'refresh_token_not_found'}]], 'welcome'],
  ['expired after reset', 1, [[400,{error_code:'refresh_token_not_found'}]], 'welcome'],
  ['offline', 9999999999, [null], 'retry'],
  ['outage', 1, [[503,{}]], 'retry'],
  ['rate limit', 9999999999, [[429,{}]], 'retry'],
  ['active', 9999999999, [[200,{id:'p'}]], 'valid'],
  ['renewable', 1, [[200,{access_token:'new',refresh_token:'renewed',user:{id:'p'}}]], 'valid']
]) test('startup ' + name, async () => {
  const map = new Map();
  const storage = {getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
  const calls = [];
  const backend = new BattlePiczBackend({storage,url:'https://example.invalid',publishableKey:'public',
    fetchImpl: async url => {
      calls.push(url);
      const result = responses.shift();
      if (!result) throw new Error('offline');
      return new Response(JSON.stringify(result[1]),{status:result[0]});
    }});
  if (expiry) {
    backend.saveSession({access_token:'old',refresh_token:'refresh',expires_at:expiry,user:{id:'p'}});
    storage.setItem(MATCH_KEY,'match');
  }
  assert.equal(await backend.checkSavedPlayer(),expected);
  assert.equal(responses.length,0);
  assert.ok(calls.every(url=>!url.includes('signup')));
  assert.equal(map.has(SESSION_KEY),expected!=='welcome');
  assert.equal(map.has(MATCH_KEY),expected!=='welcome');
});