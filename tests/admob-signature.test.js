const test = require('node:test');
const assert = require('node:assert/strict');
const {generateKeyPairSync,sign} = require('node:crypto');

test('AdMob callback requires a valid signature over the original query', async () => {
  const {verifyRewardQuery} = await import('../supabase/functions/verify-admob-reward/signature.mjs');
  const pair = generateKeyPairSync('ec',{namedCurve:'prime256v1'});
  const request = '6bdf862a-25a8-476d-bcc5-175dfaaa5a4a';
  const payload = 'ad_unit=1234567890&custom_data=' + request +
    '&timestamp=1797177600000&transaction_id=signed-123';
  const signature = sign('sha256',Buffer.from(payload),pair.privateKey).toString('base64url');
  const query = payload + '&signature=' + signature + '&key_id=10';
  const keys = async keyId => keyId === '10' ? pair.publicKey.export({type:'spki',format:'pem'}) : null;
  assert.equal((await verifyRewardQuery(query,keys)).p_request,request);
  await assert.rejects(verifyRewardQuery(query.replace('signed-123','forged'),keys),/Invalid callback signature/);
  await assert.rejects(verifyRewardQuery(query.replace('key_id=10','key_id=11'),keys),/Unknown AdMob signing key/);
});
