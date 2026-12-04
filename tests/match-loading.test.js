const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname,'../ui/screens/match-loading.js'),'utf8');

function setup(match = false) {
  let now=0, next=0;
  const timers=new Map(), classes=new Set();
  const game={classList:{add:(...names)=>names.forEach(n=>classes.add(n)),remove:(...names)=>names.forEach(n=>classes.delete(n))}};
  const loading={hidden:true,style:{display:'none'}}, status={textContent:''};
  const window={addEventListener(){}};
  const context={window,location:{search:match?'?matchId=1':''},URLSearchParams,
    document:{getElementById:id=>({game,matchLoading:loading,matchLoadingStatus:status})[id]||null},
    setTimeout(fn,delay){const id=++next;timers.set(id,{fn,at:now+delay});return id;},
    clearTimeout(id){timers.delete(id);}
  };
  vm.runInNewContext(source,context);
  function advance(ms){
    now+=ms;
    for(const [id,t] of timers) if(t.at<=now){timers.delete(id);t.fn();}
  }
  return {window,loading,status,advance,timers,classes};
}
test('quick match navigation never flashes the loading inline indicator',()=>{
  const s=setup(true);
  s.advance(499);assert.equal(s.loading.hidden,true);
  assert.equal(s.classes.has('match-booting-slow'),false);
  s.window.picRivalsRevealMatchScreen();
  s.advance(1000);assert.equal(s.loading.hidden,true);
  assert.equal(s.classes.size,0);assert.equal(s.timers.size,0);
});
test('slow match bootstrap shows inline feedback, never the picture inline indicator',()=>{
  const s=setup(true);
  s.advance(499);assert.equal(s.loading.hidden,true);
  assert.equal(s.classes.has('match-booting-slow'),false);
  s.advance(1);assert.equal(s.classes.has('match-booting-slow'),true);
  s.advance(5000);assert.equal(s.loading.hidden,true);
  s.window.picRivalsRevealMatchScreen();
  assert.equal(s.classes.size,0);assert.equal(s.timers.size,0);
});
test('picture loading has its own half-second deadline, independent of bootstrap',()=>{
  const s=setup(true);s.advance(1200);
  s.window.picRivalsPictureLoading('Loading picture…');
  assert.equal(s.classes.size,0);
  s.advance(300);
  s.window.picRivalsPictureLoading('Connection lost — reconnecting…');
  s.advance(199);assert.equal(s.loading.hidden,true);
  s.advance(1);assert.equal(s.loading.hidden,false);
  assert.equal(s.status.textContent,'Connection lost — reconnecting…');
  s.window.picRivalsRevealMatchScreen();assert.equal(s.loading.hidden,true);
});
test('a later cached picture never flashes; a later slow picture still shows recovery',()=>{
  const s=setup();
  s.window.picRivalsPictureLoading('Loading picture…');s.advance(30);
  s.window.picRivalsRevealMatchScreen();s.advance(1000);
  assert.equal(s.loading.hidden,true);
  s.window.picRivalsPictureLoading('Loading picture…');s.advance(500);
  assert.equal(s.loading.hidden,false);
  s.window.picRivalsRevealMatchScreen();assert.equal(s.loading.hidden,true);
});
