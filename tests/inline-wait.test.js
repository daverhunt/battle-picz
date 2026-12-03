const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
function setup(){
 let now=0,id=0;const timers=new Map(),listeners=new Map();
 const window={addEventListener:(k,v)=>listeners.set(k,v),removeEventListener:k=>listeners.delete(k)};
 const el={dataset:{},attributes:{},setAttribute(k,v){this.attributes[k]=v}};
 vm.runInNewContext(fs.readFileSync('ui/inline-wait.js','utf8'),{window,setTimeout(fn,ms){timers.set(++id,{fn,at:now+ms});return id;},clearTimeout(id){timers.delete(id);}});
 return {api:window.PicRivalsInlineWait,el,timers,listeners,advance(ms){now+=ms;for(const [k,t] of timers)if(t.at<=now){timers.delete(k);t.fn();}}};
}
test('instant press; no spinner before 500ms; clear after resolution',async()=>{
 const s=setup();let resolve;const p=s.api.run(s.el,()=>new Promise(r=>resolve=r));
 assert.equal(s.el.dataset.pending,'true');s.advance(499);assert.equal(s.el.dataset.waiting,undefined);
 s.advance(1);assert.equal(s.el.dataset.waiting,'true');resolve(7);assert.equal(await p,7);
 assert.deepEqual(s.el.dataset,{});assert.equal(s.el.attributes['aria-busy'],'false');assert.equal(s.timers.size,0);
});
test('fast success and rejection never flash',async()=>{
 const s=setup();await s.api.run(s.el,async()=>1);await assert.rejects(s.api.run(s.el,async()=>{throw Error('offline')}));
 s.advance(1000);assert.deepEqual(s.el.dataset,{});assert.equal(s.timers.size,0);
});
test('overlapping operations on same target cannot clear a newer spinner',()=>{
 const s=setup();const a=s.api.begin(s.el);const b=s.api.begin(s.el);a();s.advance(500);
 assert.equal(s.el.dataset.waiting,'true');b();assert.deepEqual(s.el.dataset,{});
});
test('document navigation clears pending feedback on pageshow',()=>{
 const s=setup();s.api.navigate(s.el,()=>{});s.advance(500);assert.equal(s.el.dataset.waiting,'true');s.listeners.get('pageshow')();assert.deepEqual(s.el.dataset,{});
});

test('bounded connection wait releases an offline action or resumes once online',async()=>{
 const s=setup(); // helper uses its own window event source.
 const el=s.el;
 const result=s.api.withDeadline(()=>new Promise(()=>{}),12000);
 s.advance(11999);
 s.advance(1);
 await assert.rejects(result,/Connection timed out/);
 assert.equal(s.timers.size,0);
 const ready=await s.api.waitForOnline();
 assert.equal(ready,undefined);
});
