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
  vm.runInNewContext(fs.readFileSync('categories.js','utf8'), {window,document,CustomEvent:class {}});
  const container = new Element('div');
  const card = id => container.children.find(el => el.dataset.category === id);
  return {window,calls,container,card};
}

test('only ready packs are selectable and owned categories choose without purchase',async()=>{
 const s=setup({coins:20,categories:[{id:'FOOD',name:'Food',price:0,owned:true,pictureCount:10},{id:'SPACE',name:'Space',price:15,owned:false,pictureCount:2}]});
 let chosen;
 await s.window.BattlePiczCategories.render(s.container,id=>chosen=id);
 assert.equal(s.card('SPACE').disabled,true);
 assert.ok(s.card('RANDOM'), 'quick-play choice should exist for owned playable packs');
 await s.card('FOOD').onclick();
 assert.equal(chosen,'FOOD');
 assert.equal(s.calls.length,1);
});
test('insufficient coins do not send a purchase',async()=>{
 const s=setup({coins:5,categories:[{id:'SPORT',name:'Sport',price:15,owned:false,pictureCount:10}]});
 await s.window.BattlePiczCategories.render(s.container);
 await s.card('SPORT').onclick();
 assert.match(s.container.children[0].textContent,/10 more coins/);
 assert.equal(s.calls.length,1);
});
test('purchase sends only the category identifier and reloads server prices',async()=>{
 const s=setup({coins:20,categories:[{id:'SPORT',name:'Sport',price:15,owned:false,pictureCount:10}]});
 await s.window.BattlePiczCategories.render(s.container);
 await s.card('SPORT').onclick();
 assert.equal(s.calls[1][0],'purchase_category');
 assert.equal(JSON.stringify(s.calls[1][1]),'{"p_category":"SPORT"}');
 assert.equal(s.calls[2][0],'list_categories');
 assert.ok(s.card('SPORT') && !s.card('SPORT').className.includes('is-locked'));
});
test('purchased and free categories precede locked categories while retaining catalogue order',async()=>{
 const s=setup({coins:20,categories:[{id:'SPACE',name:'Space',price:15,owned:false,pictureCount:10},{id:'FOOD',name:'Food',price:0,owned:true,pictureCount:10},{id:'SPORT',name:'Sport',price:15,owned:true,pictureCount:10}]});
 await s.window.BattlePiczCategories.render(s.container);
 assert.deepEqual(Array.from(s.container.children.filter(x=>x.dataset.category && x.dataset.category!=='RANDOM'),x=>x.dataset.category),['FOOD','SPORT','SPACE']);
 assert.match(s.card('SPACE').getAttribute?.('aria-label') || s.card('SPACE').attributes['aria-label'],/15 coins/);
});
