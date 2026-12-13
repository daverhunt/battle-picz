const decode = value => Uint8Array.from(
  atob(value.replaceAll('-','+').replaceAll('_','/')), c => c.charCodeAt(0)
);

// AdMob sends a DER sequence with two P-256 integers. Web Crypto wants raw r||s.
function toP256(der) {
  if (der.length < 8 || der.length > 72 || der[0] !== 0x30 || der[1] !== der.length - 2) {
    throw new Error('Invalid signature sequence');
  }
  let offset = 2;
  const raw = new Uint8Array(64);
  for (let part = 0; part < 2; part++) {
    if (der[offset++] !== 2) throw new Error('Invalid signature integer');
    const size = der[offset++];
    if (size < 1 || size > 33 || offset + size > der.length || (der[offset] & 0x80) ||
        (size === 33 && der[offset] !== 0)) throw new Error('Invalid signature integer');
    const length = Math.min(32,size);
    raw.set(der.slice(offset + size - length,offset + size),(part + 1) * 32 - length);
    offset += size;
  }
  if (offset !== der.length) throw new Error('Unexpected signature content');
  return raw;
}

export async function verifyRewardQuery(query, getKey) {
  if (query.length > 8192) throw new Error('Invalid signed callback');
  const match = /^(.*)&signature=([^&]+)&key_id=(\d+)$/.exec(query);
  if (!match) throw new Error('Invalid signed callback');
  const [,payload,signature,keyId] = match;
  const fields = new URLSearchParams(payload);
  const once = name => {
    const values = fields.getAll(name);
    if (values.length !== 1) throw new Error('Invalid callback field');
    return values[0];
  };
  if (fields.has('signature') || fields.has('key_id')) throw new Error('Duplicate signature');
  const pem = await getKey(keyId);
  if (!pem) throw new Error('Unknown AdMob signing key');
  const key = await crypto.subtle.importKey('spki',
    decode(pem.replace(/-----[^-]+-----|\s+/g,'')),{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
  if (!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,
    toP256(decode(decodeURIComponent(signature))),new TextEncoder().encode(payload))) {
    throw new Error('Invalid callback signature');
  }

  const request = once('custom_data'), transaction = once('transaction_id'), adUnit = once('ad_unit');
  const timestamp = Number(once('timestamp'));
  if (!/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(request) ||
      !/^[A-Za-z0-9._:-]{1,160}$/.test(transaction) ||
      !/^(?:ca-app-pub-\d{16}\/)?\d{10}$/.test(adUnit) ||
      !Number.isSafeInteger(timestamp) || timestamp <= 0) throw new Error('Invalid reward metadata');
  return {p_request:request,p_transaction:transaction,p_ad_unit:adUnit,p_signed_at:new Date(timestamp).toISOString()};
}
