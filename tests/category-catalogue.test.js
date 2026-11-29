const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
test('all active packs have playable, distinct answers and existing picture assets',()=>{
 const ctx={window:{}};vm.runInNewContext(fs.readFileSync('questions.js','utf8'),ctx);vm.runInNewContext(fs.readFileSync('category-pictures.js','utf8'),ctx);
 const banks=ctx.window.BATTLE_PICZ_QUESTIONS;assert.ok(Object.keys(banks).length>=12);
 for(const [category,qs] of Object.entries(banks)){
  assert.ok(qs.length>=3,category);const counts = new Map(); for(const q of qs) counts.set(q.a,(counts.get(q.a)||0)+1);
  const duplicates=[...counts].filter(([,n])=>n>1);
  if(category==='TECHNOLOGY') assert.deepEqual(duplicates,[['CAMERA',2]],'only approved camera variants');
  else assert.equal(duplicates.length,0,category);
  assert.ok(counts.size>=3,category);
  assert.equal(new Set(qs.map(q=>q.id||q.image)).size,qs.length,category+' unique picture IDs');
  for(const q of qs){assert.match(q.a,/^[A-Z0-9]{2,20}$/);assert.ok(fs.existsSync(q.image),q.image);if(q.id && !q.generated){assert.ok(q.source?.startsWith('https://commons.wikimedia.org/wiki/File:'));assert.ok(q.license);}}
 }
});
