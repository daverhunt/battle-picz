const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('ui/screens/category-screen.js','utf8');
function fixture({existing=null,fail=false}={}){
 const elements=new Map(),calls=[],classes={add(){},remove(){}};
 const $=id=>{if(!elements.has(id))elements.set(id,{textContent:'',style:{},classList:classes,inert:false});return elements.get(id)};
 const ctx={$,window:{battlePiczBackend:{setRoundConfig:async(...args)=>{calls.push(args);if(fail)throw Error('offline');return {difficulty:args[3]};}}},document:{querySelectorAll:()=>[]},MATCH_ID:'test-match',onlineContext:{canChoose:true,roundConfig:existing},roundCategory:'',roundNo:1,qs:[1,2,3],qi:0,streak:0,my:0,opp:0,roundResults:[],ROUND_MS:20000,loadRoundBoosts:async()=>{},prepareQuestions:k=>calls.push(k),loadProgress:()=>null,startQ:()=>calls.push('start'),endRound:()=>{}};
 vm.createContext(ctx);vm.runInContext(source,ctx);return {ctx,calls,$};
}
test('new round starts immediately on 7×7 with server easy grid key',async()=>{const {ctx,calls}=fixture();await ctx.chooseCategory('FLAGS');assert.deepEqual(calls,[['test-match',1,'FLAGS','easy'],'easy','start']);});
test('failed round save leaves category available for retry',async()=>{const {ctx,calls,$}=fixture({fail:true});await ctx.chooseCategory('FLAGS');assert.equal($('categoryOptions').inert,false);assert.equal($('chooserPlayer').textContent,'offline');assert.equal(calls.length,1);});
test('existing saved hard round retains its grid key',async()=>{const {ctx,calls}=fixture({existing:{difficulty:'hard'}});await ctx.chooseDifficulty('hard');assert.deepEqual(calls,['hard','start']);});
test('double tap only creates one round',async()=>{const {ctx,calls}=fixture();await Promise.all([ctx.chooseCategory('FLAGS'),ctx.chooseCategory('FOOD')]);assert.equal(calls.filter(Array.isArray).length,1);assert.equal(ctx.roundCategory,'FLAGS');});
