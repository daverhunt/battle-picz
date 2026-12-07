const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const worker=fs.readFileSync('sw.js','utf8');
const files=JSON.parse(worker.match(/const SHELL = (\[[\s\S]*?\]);/)[1]);
test('all public offline shell files exist and cover scripts and styles in index',()=>{
 const html=fs.readFileSync('index.html','utf8');
 for(const path of files) assert.ok(fs.existsSync(path==='/'?'index.html':path.slice(1).split('?')[0]),path);
 for(const m of html.matchAll(/(?:<script src|<link rel="stylesheet" href)="([^"]+)"/g)) assert.ok(files.includes('/'+m[1].replace(/^\//,'')),m[1]);
 assert.ok(files.every(x=>!x.includes('/rest/v1/')&&!x.includes('/auth/v1/')));
});
test('service worker ignores API, authenticated static requests, and writes',()=>{
 const handlers={};
 const self={location:{origin:'https://game.test'},addEventListener:(k,v)=>handlers[k]=v};
 vm.runInNewContext(worker,{self,URL});
 for(const [url,method,auth] of [['https://backend.test/rest/v1/profile','GET',false],['https://game.test/rest/v1/profile','GET',false],['https://game.test/questions.js','POST',false],['https://game.test/questions.js','GET',true]]){
  let handled=false;
  handlers.fetch({request:{url,method,mode:'cors',headers:{has:k=>auth}},respondWith:()=>{handled=true;}});
  assert.equal(handled,false,url);
 }
});
