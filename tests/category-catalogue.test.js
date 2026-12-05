const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
test('all active packs have playable, distinct answers and existing picture assets',()=>{
 const ctx={window:{}};vm.runInNewContext(fs.readFileSync('questions.js','utf8'),ctx);vm.runInNewContext(fs.readFileSync('category-pictures.js','utf8'),ctx);
 const banks=ctx.window.BATTLE_PICZ_QUESTIONS;assert.ok(Object.keys(banks).length>=12);
 for(const [category,qs] of Object.entries(banks)){
  assert.ok(qs.length>=3,category);const counts = new Map(); for(const q of qs) counts.set(q.a,(counts.get(q.a)||0)+1);
  const duplicates=[...counts].filter(([,n])=>n>1);
  if(category==='TECHNOLOGY') assert.deepEqual(duplicates,[['CAMERA',3]],'only reviewed camera variants');
  else if(category==='LANDMARKS') { assert.equal(qs.length,75); assert.equal(counts.size,50); assert.equal(duplicates.length,25); assert.ok(duplicates.every(([,n])=>n===2)); assert.ok(qs.every(q=>q.generated===true&&!q.source&&!q.license)); }
  else if(category==='TRANSPORT') { assert.equal(qs.length,89); assert.equal(counts.size,80); assert.deepEqual([...duplicates].sort(),[['BICYCLE',2],['LORRY',2],['MOTORCYCLE',2],['PICKUPTRUCK',2],['SAILBOAT',2],['SCOOTER',2],['TAXI',2],['VAN',3]]); assert.ok(qs.every(q=>q.generated===true&&!q.source&&!q.license)); }
  else if(category==='TOOLS') { assert.equal(qs.length,100); assert.equal(counts.size,97); assert.deepEqual([...duplicates].sort(),[['DRILL',2],['HANDSAW',2],['TIMBER',2]]); }
  else assert.equal(duplicates.length,0,category);
  assert.ok(counts.size>=3,category);
  assert.equal(new Set(qs.map(q=>q.id||q.image)).size,qs.length,category+' unique picture IDs');
  for(const q of qs){assert.match(q.a,/^[A-Z0-9]{2,20}$/);assert.ok(fs.existsSync(q.image),q.image);if(q.id && !q.generated){if(category==='FLAGS'){assert.ok(q.source?.startsWith('https://github.com/hampusborgos/country-flags/blob/c09927e63705529bbf59ca6684cd9b23225dddad/svg/'));}else assert.ok(q.source?.startsWith('https://commons.wikimedia.org/wiki/File:'));assert.ok(q.license);}}
 }
});

 test('approved landmark images match the reviewed file hashes',()=>{const manifest=JSON.parse(fs.readFileSync('docs/landmarks-approved-manifest.json','utf8'));const crypto=require('node:crypto');assert.equal(manifest.length,75);for(const e of manifest){const bytes=fs.readFileSync(e.question.image);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),e.sha256,e.question.image);assert.equal(bytes.length,e.bytes);assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WEBP');}});

test('approved flags match all 100 reviewed files, countries and hashes',()=>{const m=JSON.parse(fs.readFileSync('docs/flags-approved-manifest.json','utf8'));const crypto=require('node:crypto');const ctx={window:{}};vm.runInNewContext(fs.readFileSync('questions.js','utf8'),ctx);vm.runInNewContext(fs.readFileSync('category-pictures.js','utf8'),ctx);const qs=ctx.window.BATTLE_PICZ_QUESTIONS.FLAGS;assert.equal(qs.length,100);assert.equal(new Set(qs.map(q=>q.a)).size,100);assert.equal(m.length,100);for(const e of m){const q=qs.find(q=>q.id==='flags:'+e.code);assert.equal(q.a,e.answer);assert.equal(q.label,e.label.toUpperCase());assert.equal(q.source,e.source);const b=fs.readFileSync(q.image);assert.equal(b.length,e.bytes);assert.equal(crypto.createHash('sha256').update(b).digest('hex'),e.sha256);}});

test('approved Transport assets exactly match the numbered review',()=>{const manifest=JSON.parse(fs.readFileSync('docs/transport-approved-manifest.json','utf8'));const crypto=require('node:crypto');const ctx={window:{}};vm.runInNewContext(fs.readFileSync('questions.js','utf8'),ctx);vm.runInNewContext(fs.readFileSync('category-pictures.js','utf8'),ctx);const qs=ctx.window.BATTLE_PICZ_QUESTIONS.TRANSPORT;assert.equal(manifest.length,89);assert.equal(JSON.stringify(qs),JSON.stringify(manifest.map(e=>e.question)));assert.equal(new Set(manifest.map(e=>e.sha256)).size,89);for(const e of manifest){const b=fs.readFileSync(e.question.image);assert.equal(b.length,e.bytes);assert.equal(crypto.createHash('sha256').update(b).digest('hex'),e.sha256);assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,12),'WEBP');}});
