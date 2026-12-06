const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function setup(data) {
  class Element {
    constructor(tag = '') {
      this.tagName = tag.toUpperCase();
      this.children = []; this.dataset = {}; this.isConnected = true;
      this.hidden = false; this.disabled = false; this.textContent = '';
      this.attributes = {};
    }
    append(...items) { this.children.push(...items); }
    replaceChildren(...items) { this.children = items; }
    setAttribute(name, value) { this.attributes[name] = String(value); }
  }
  const calls = [];
  let now=0, nextTimer=0;
  const timers=new Map();
  const setTimeout=(fn,ms)=>{const id=++nextTimer;timers.set(id,{fn,at:now+ms});return id;};
  const clearTimeout=id=>timers.delete(id);
  function advance(ms){now+=ms;for(const [id,t] of timers)if(t.at<=now){timers.delete(id);t.fn();}}
  const document = { createElement: tag => new Element(tag), getElementById: () => null };
  const window = {
    battlePiczBackend: {
      readSession: () => ({user:{id:'test'}}),
      rpc: async (name, args) => {
        calls.push([name, args]);
        if (name === 'purchase_category') {
          const category = data.categories.find(c => c.id === args.p_category);
          if (!category) throw Error('Unknown category');
          if (data.coins < category.price) throw Error('Not enough coins');
          data.coins -= category.price;
          category.owned = true;
          return {coins:data.coins,coinsPaid:category.price};
        }
        return data;
      }
    },
    confirm: () => true, dispatchEvent: () => {}
  };
  const context={window,document,setTimeout,clearTimeout,CustomEvent:class {}};
  vm.runInNewContext(fs.readFileSync('ui/inline-wait.js','utf8'), context);
  vm.runInNewContext(fs.readFileSync('categories.js','utf8'), context);
  const container = new Element('div');
  const card = id => container.children.find(el => el.dataset.category === id);
  return {window,calls,container,card,advance,timers};
}

test('only ready packs are selectable and owned categories choose without purchase',async()=>{
 const s=setup({coins:20,categories:[{id:'FOOD',name:'Food',price:0,owned:true,pictureCount:10},{id:'TECHNOLOGY',name:'Technology',price:20,owned:false,pictureCount:2}]});
 let chosen;
 await s.window.BattlePiczCategories.render(s.container,id=>chosen=id);
 assert.equal(s.card('TECHNOLOGY').disabled,true);
 assert.ok(s.card('RANDOM'), 'quick-play choice should exist for owned playable packs');
 await s.card('FOOD').onclick();
 assert.equal(chosen,'FOOD');
 assert.equal(s.calls.length,1);
});
test('insufficient coins do not send a purchase',async()=>{
 const s=setup({coins:5,categories:[{id:'SPORT',name:'Sport',price:20,owned:false,pictureCount:10}]});
 await s.window.BattlePiczCategories.render(s.container);
 await s.card('SPORT').onclick();
 assert.match(s.container.children[0].textContent,/15 more coins/);
 assert.equal(s.calls.length,1);
});
test('purchase sends only the category identifier and reloads server prices',async()=>{
 const s=setup({coins:20,categories:[{id:'SPORT',name:'Sport',price:20,owned:false,pictureCount:10}]});
 await s.window.BattlePiczCategories.render(s.container);
 await s.card('SPORT').onclick();
 assert.equal(s.calls[1][0],'purchase_category');
 assert.equal(JSON.stringify(s.calls[1][1]),'{"p_category":"SPORT"}');
 assert.equal(s.calls[2][0],'list_categories');
 assert.ok(s.card('SPORT') && !s.card('SPORT').className.includes('is-locked'));
});
test('categories sort by difficulty and then name regardless of ownership',async()=>{
 const s=setup({coins:20,categories:[{id:'TECHNOLOGY',name:'Technology',price:20,owned:false,pictureCount:10},{id:'FOOD',name:'Food',price:0,owned:true,pictureCount:10},{id:'SPORT',name:'Sport',price:20,owned:true,pictureCount:10},{id:'NATURE',name:'Nature',price:20,owned:false,pictureCount:10},{id:'FLAGS',name:'Flags',price:20,owned:true,pictureCount:10}]});
 await s.window.BattlePiczCategories.render(s.container);
 assert.deepEqual(Array.from(s.container.children.filter(x=>x.dataset.category && x.dataset.category!=='RANDOM'),x=>x.dataset.category),['FOOD','NATURE','SPORT','TECHNOLOGY','FLAGS']);
 assert.match(s.card('TECHNOLOGY').getAttribute?.('aria-label') || s.card('TECHNOLOGY').attributes['aria-label'],/20 coins/);
});

test('fast category loads never show loading status and cancel pending timer',async()=>{
 const s=setup({coins:20,categories:[{id:'FOOD',name:'Food',price:0,owned:true,pictureCount:10}]});
 const pending=s.window.BattlePiczCategories.render(s.container);
 const status=s.container.children[0];
 assert.equal(status.hidden,true);
 await pending;
 s.advance(2000);
 assert.equal(status.hidden,true);
 assert.equal(s.timers.size,0);
});
test('slow category loads show inline feedback after 500ms and hide it on completion',async()=>{
 const s=setup({coins:20,categories:[]});
 let resolve;
 s.window.battlePiczBackend.rpc=()=>new Promise(r=>resolve=r);
 const pending=s.window.BattlePiczCategories.render(s.container);
 const status=s.container.children[0];
 s.advance(499);assert.equal(status.hidden,true);
 s.advance(1);assert.equal(status.hidden,false);
 resolve({coins:20,categories:[{id:'FOOD',name:'Food',price:0,owned:true,pictureCount:10}]});
 await pending;
 assert.equal(status.hidden,true);
 assert.equal(s.timers.size,0);
});

test('all ten release categories have an informational recognition difficulty',()=>{
 const s=setup({coins:20,categories:[]});
 const {catalogue,difficultyByCategory}=s.window.BattlePiczCategories;
 assert.equal(catalogue.length,10);
 assert.equal(Object.keys(difficultyByCategory).length,15);
 for(const [id] of catalogue) assert.ok(['Easy','Medium','Hard'].includes(difficultyByCategory[id]),id);
 assert.equal(difficultyByCategory.FLAGS,'Hard');
 assert.ok(catalogue.every(([, , price])=>price===0 || price===20));
});

test('unfinished starter packs stay out of the chooser and Random',async()=>{
 const s=setup({coins:20,categories:[
   {id:'TOOLS',name:'Tools & DIY',price:20,owned:true,pictureCount:97},
   {id:'MUSIC',name:'Musical Instruments',price:20,owned:true,pictureCount:8}
 ]});
 let chosen;
 await s.window.BattlePiczCategories.render(s.container,id=>chosen=id);
 assert.equal(s.card('MUSIC'),undefined);
 assert.ok(s.card('TOOLS'));
 for(let i=0;i<10;i++){
   await s.card('RANDOM').onclick();
   assert.equal(chosen,'TOOLS');
 }
});
