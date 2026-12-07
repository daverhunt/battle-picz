const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('ui/round-save.js','utf8');
function createSaver() {
  const window = {navigator:{onLine:true}};
  const delays = [];
  vm.runInNewContext(source,{
    window,
    isRoundConnectionError:error=>error.name==='TypeError',
    waitForRoundConnection:async delay=>delays.push(delay)
  });
  return {save:window.picRivalsPersistRound,delays};
}

test('a failed read after a successful submission retries only the read',async()=>{
  const {save,delays}=createSaver();
  let writes=0, reads=0;
  const saved={ownTurn:{}};
  const backend={
    submitTurn:async()=>{writes++;},
    getMatchContext:async()=>{
      if (++reads===1) throw new TypeError('Connection lost');
      return saved;
    }
  };
  assert.equal(await save(backend,'match',{roundNo:1},()=>{}),saved);
  assert.equal(writes,1);
  assert.deepEqual(delays,[1000]);
});

test('a retry after a lost response checks the turn first and backs off before resubmitting',async()=>{
  const {save,delays}=createSaver();
  let writes=0;
  const missing={ownTurn:null}, saved={ownTurn:{}};
  const backend={
    submitTurn:async()=>{if (++writes===1) throw new TypeError('Connection lost');},
    getMatchContext:async()=>writes===1 ? missing : saved,
    contextForRound:context=>context
  };
  assert.equal(await save(backend,'match',{roundNo:1},()=>{}),saved);
  assert.equal(writes,2);
  assert.deepEqual(delays,[1000]);
});

test('a rejected turn exits after checking whether it was saved',async()=>{
  const {save,delays}=createSaver();
  const rejection=new Error('The tournament has ended');
  const backend={
    submitTurn:async()=>{throw rejection;},
    getMatchContext:async()=>({ownTurn:null}),
    contextForRound:context=>context
  };
  await assert.rejects(save(backend,'match',{roundNo:1},()=>{}), error=>error===rejection);
  assert.deepEqual(delays,[]);
});
