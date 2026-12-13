const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

test('push worker displays a generic notification for malformed payload and blocks external click destinations', async () => {
 const handlers = {}, shown = [], opened = [];
 const self = { location: {origin:'https://game.test'}, addEventListener:(n,f)=>handlers[n]=f,
  registration:{showNotification: async (...a)=>shown.push(a)}, clients:{matchAll:async()=>[],openWindow:async u=>opened.push(u)} };
 vm.runInNewContext(fs.readFileSync('sw.js','utf8'), {self,URL});
 let promise;
 handlers.push({data:{json(){throw Error('bad')}},waitUntil:p=>promise=p}); await promise;
 assert.equal(shown[0][0],'Pic Rivals');
 handlers.notificationclick({notification:{close(){},data:{url:'https://evil.test/'}},waitUntil:p=>promise=p});await promise;
 assert.equal(opened[0],'https://game.test/');
});

test('permission alone never marks alerts enabled when backend registration fails', async () => {
 const handlers={}, rpcCalls=[];
 const sub={endpoint:'https://web.push.apple.com/test',toJSON(){return {endpoint:this.endpoint,keys:{}}}};
 const reg={pushManager:{getSubscription:async()=>sub}};
 const window={Notification:{permission:'granted',requestPermission:async()=> 'granted'},PushManager:{},
  battlePiczPreferences:{notificationsEnabled:false},battlePiczBackend:{readSession:()=>({user:{id:'a'}}),rpc:async(name)=>{rpcCalls.push(name);if(name==='web_push_public_key')return 'BAAA';throw Error('Network unavailable');}},
  dispatchEvent(){},addEventListener:(n,f)=>handlers[n]=f};
 const context={document:{addEventListener(){}},window,Notification:window.Notification,navigator:{serviceWorker:{register:async()=>reg,ready:Promise.resolve(reg)},userAgent:'Chrome'},matchMedia:()=>({matches:false}),atob:s=>Buffer.from(s,'base64').toString('binary'),Uint8Array,CustomEvent:class{}};
 vm.runInNewContext(fs.readFileSync('push.js','utf8'), context);
 await assert.rejects(window.BattlePiczPush.enable(),/Network unavailable/);
 assert.equal(window.BattlePiczPush.enabled,false);
 assert.equal(window.battlePiczPreferences.notificationsEnabled,false);
 assert.ok(rpcCalls.includes('register_web_push'));
});

for (const currentUrl of ['https://game.test/', 'https://game.test/?matchId=one&screen=results&round=2']) {
 test(`notification navigates an existing app before focusing: ${currentUrl}`, async () => {
  const handlers={}, calls=[];
  const target='https://game.test/?matchId=one&screen=results&round=2';
  const client={url:currentUrl,navigate:async url=>{calls.push(['navigate',url]);return client;},focus:async()=>calls.push(['focus'])};
  const self={location:{origin:'https://game.test'},addEventListener:(n,f)=>handlers[n]=f,clients:{matchAll:async()=>[client],openWindow:async()=>{throw Error('Should reuse app');}}};
  vm.runInNewContext(fs.readFileSync('sw.js','utf8'),{self,URL});
  let promise;handlers.notificationclick({notification:{close(){},data:{url:target}},waitUntil:p=>promise=p});await promise;
  assert.deepEqual(calls,[['navigate',target],['focus']]);
 });
}

const uiSource=fs.readFileSync('multiplayer-ui.js','utf8');
const initialise=uiSource.slice(uiSource.indexOf('  async function initialiseMatch()'),uiSource.indexOf('  window.battlePiczSaveRound'));
for(const [screen,round,canPlay,expected] of [['results',1,true,'result:1'],['game',2,true,'game'],['game',1,false,'result:2']]) {
 test(`notification route ${screen} round ${round}, playable=${canPlay}`, async()=>{
  const calls=[];
  const current={me:{},opponent:{},match:{id:'one',status:'active'},roundResults:[{},{}],currentRound:3,canPlay,roundConfig:{},ownTurn:null};
  const context={panel:{classList:{add(){}}},setBusy(){},URLSearchParams,location:{search:`?matchId=one&screen=${screen}&round=${round}`},backend:{finalizeWeeklyTournaments:async()=>{},getMatchContext:async()=>current,contextForRound:(ctx,r)=>({...ctx,roundNo:r,ownTurn:{},opponentTurn:{}})},window:{showBattlePiczMatchResult:c=>calls.push('result:'+c.roundNo),startBattlePicz:()=>calls.push('game')},document:{querySelector:()=>null},localStorage:{getItem:()=> '0'},close:()=>{},open:()=>calls.push('lobby'),showError:e=>{throw e;}};
  vm.createContext(context);vm.runInContext(`let matchContext; ${initialise}`,context);
  await vm.runInContext('initialiseMatch()',context);
  assert.deepEqual(calls,[expected]);
 });
}

test('Google auth redirect retains a notification destination but removes auth parameters',()=>{
 const {BattlePiczBackend}=require('../multiplayer');
 const backend=new BattlePiczBackend({location:{href:'https://game.test/?match=seed&matchId=one&screen=results&round=2&code=secret#token'}});
 assert.equal(backend.authRedirectUrl(),'https://game.test/?match=seed&matchId=one&screen=results&round=2');
});

for (const warm of [false,true]) {
 test(`iPhone root-page launch recovers tapped result destination (${warm?'warm':'cold'})`,async()=>{
  const entries=new Map(), handlers={}, pageEvents={}, navigations=[];
  const cache={put:async(k,v)=>entries.set(k,v),match:async k=>entries.get(k),delete:async k=>entries.delete(k)};
  const caches={open:async()=>cache};
  const target='https://game.test/?match=seed&matchId=one&screen=results&round=2';
  const self={location:{origin:'https://game.test'},addEventListener:(n,f)=>handlers[n]=f,
   clients:{matchAll:async()=>[],openWindow:async()=>null}}; // iOS discards target URL.
  vm.runInNewContext(fs.readFileSync('sw.js','utf8'),{self,URL,caches,Response,Date});
  let redirected;const reached=new Promise(resolve=>redirected=resolve);
  const window={caches,addEventListener:(n,f)=>{(pageEvents[n] ||= []).push(f);}};
  const page={window,caches,URL,Date,document:{addEventListener(){}},navigator:{},location:{origin:'https://game.test',href:'https://game.test/',replace:url=>{navigations.push(url);redirected();}}};
  if(warm) {vm.runInNewContext(fs.readFileSync('push.js','utf8'),page);await new Promise(resolve=>setImmediate(resolve));}
  let clicked;handlers.notificationclick({notification:{close(){},data:{url:target}},waitUntil:p=>clicked=p});await clicked;
  assert.ok(entries.has('/__notification-target'));
  if(warm) {for(const fn of pageEvents.focus) fn();} else vm.runInNewContext(fs.readFileSync('push.js','utf8'),page);
  await reached;
  assert.deepEqual(navigations,[target]);
  assert.equal(entries.has('/__notification-target'),false);
 });
}

test('push notification copy and icons use Pic Rivals branding', async () => {
 const edge = fs.readFileSync('supabase/functions/send-web-push/index.ts','utf8');
 const sw = fs.readFileSync('sw.js','utf8');
 const manifest = JSON.parse(fs.readFileSync('manifest.webmanifest','utf8'));
 assert.doesNotMatch(edge,/Battle Picz|battle-picz-game\.vercel\.app/);
 assert.match(edge,/Pic Rivals test alert/);
 assert.match(sw,/app-icon-512\.png\?v=user-uploaded-final-5/);
 assert.match(sw,/app-icon-192\.png\?v=user-uploaded-final-5/);
 assert.ok(manifest.icons.every(icon=>icon.src.includes('user-uploaded-final-5')));
 const handlers = {}, shown = [];
 const self = {location:{origin:'https://game.test'}, addEventListener:(n,f)=>handlers[n]=f,
   registration:{showNotification:async (...args)=>shown.push(args)}};
 vm.runInNewContext(sw,{self,URL});
 let task; handlers.push({data:{json:()=>({title:'Battle Picz test alert',body:'Open Battle Picz'})},waitUntil:p=>task=p});
 await task;
 assert.equal(shown[0][0], 'Pic Rivals test alert');
 assert.equal(shown[0][1].body,'Open Pic Rivals');
 assert.match(shown[0][1].icon,/app-icon-512.png/);
});

const crypto = require('node:crypto');
test('user-uploaded approved icon variants are exact, verified PNG assets', () => {
 for (const [size, hash] of [[192,'a971677ce92d6eb03694fae320cbdc2a723fb1cf225008a55b3d986ff0332f6c'],[512,'9dd5e868a179e8ea06409c5c0a118e7a9d253b4a59c1c3c2c20c8beba3a30166']]) {
  const file = fs.readFileSync('assets/app-icon-' + size + '.png');
  assert.equal(file.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert.equal(file.readUInt32BE(16),size);
  assert.equal(file.readUInt32BE(20),size);
  assert.equal(crypto.createHash('sha256').update(file).digest('hex'),hash);
 }
 const manifest = JSON.parse(fs.readFileSync('manifest.webmanifest','utf8'));
 assert.ok(manifest.icons.every(icon=>icon.src.includes('user-uploaded-final-5')));
 const html = fs.readFileSync('index.html','utf8');
 assert.match(html,/apple-touch-icon[^>]*user-uploaded-final-5/);
 const sw = fs.readFileSync('sw.js','utf8');
  assert.ok(sw.includes('app-icon-512.png?v=user-uploaded-final-5'));
});

test('approved user-uploaded icon paths are current across PWA and notifications',()=>{
 const html=fs.readFileSync('index.html','utf8');
 const manifest=JSON.parse(fs.readFileSync('manifest.webmanifest','utf8'));
 const worker=fs.readFileSync('sw.js','utf8');
 assert.match(html,/app-icon-192\.png\?v=user-uploaded-final-5/);
 assert.match(html,/manifest\.webmanifest\?v=user-uploaded-final-5/);
 assert.equal(manifest.icons.length,2);
 assert.ok(manifest.icons.every(i=>i.src.includes('user-uploaded-final-5')));
 assert.match(worker,/app-icon-512\.png\?v=user-uploaded-final-5/);
 assert.match(worker,/app-icon-192\.png\?v=user-uploaded-final-5/);
});

test('turning off push removes the browser subscription when server cleanup fails', async () => {
  let stopped = false;
  const subscription = {endpoint:'https://push.example/device',unsubscribe:async()=>{stopped=true;return true;}};
  const reg = {pushManager:{getSubscription:async()=>subscription}};
  const window = {
    Notification:{permission:'default'}, PushManager:{}, battlePiczPreferences:{},
    battlePiczBackend:{readSession:()=>null,rpc:async()=>{throw new Error('Offline');}},
    dispatchEvent(){}, addEventListener(){}
  };
  vm.runInNewContext(fs.readFileSync('push.js','utf8'),{
    window, Notification:window.Notification, document:{addEventListener(){}},
    navigator:{serviceWorker:{register:async()=>({...reg,update:async()=>{}}),ready:Promise.resolve(reg)}},
    CustomEvent:class{}, console:{warn(){}}
  });
  await window.BattlePiczPush.disable();
  assert.ok(stopped);
  assert.equal(window.battlePiczPreferences.notificationsEnabled,false);
});
