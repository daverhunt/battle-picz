import { verifyRewardQuery } from './signature.mjs';

let keys: Map<string, string> | undefined;
let fetchedAt = 0;
async function getKey(id: string) {
  if (!keys || Date.now() - fetchedAt > 60 * 60 * 1000) {
    const response = await fetch('https://www.gstatic.com/admob/reward/verifier-keys.json', {
      signal:AbortSignal.timeout(6000)
    });
    if (!response.ok) throw new Error('AdMob key service unavailable');
    const data = await response.json();
    keys = new Map(data.keys.map((item:{keyId:number,pem:string}) => [String(item.keyId),item.pem]));
    fetchedAt = Date.now();
  }
  return keys.get(id);
}

Deno.serve(async request => {
  if (request.method !== 'GET') return new Response(null,{status:405});
  const base = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!base || !serviceKey) return new Response(null,{status:503});
  try {
    const receipt = await verifyRewardQuery(new URL(request.url).search.slice(1),getKey);
    const response = await fetch(base + '/rest/v1/rpc/credit_verified_admob_reward',{
      method:'POST',signal:AbortSignal.timeout(8000),
      headers:{apikey:serviceKey,Authorization:'Bearer ' + serviceKey,'Content-Type':'application/json'},
      body:JSON.stringify(receipt)
    });
    return new Response(null,{status:response.ok ? 200 : 503});
  } catch {
    return new Response(null,{status:400});
  }
});
