import zipfile,hashlib,json,pathlib,re
z=zipfile.ZipFile('/tmp/approved-flags.zip')
raw=z.read('manifest.json')
assert hashlib.sha256(raw).hexdigest()=='0fe22c8472e265ecee694d6d7b1bdbcd8cdbb735e26873d8cd50503cf7b74071'
manifest=json.loads(raw)
assert len(manifest)==len({e['code'] for e in manifest})==len({e['answer'] for e in manifest})==len({e['sha256'] for e in manifest})==100
folder=pathlib.Path('assets/images/categories/flags');folder.mkdir(parents=True,exist_ok=True)
qs=[]
for e in manifest:
    code=e['code'];assert re.fullmatch('[a-z]{2}',code)
    assert e['filename']==code+'.webp'
    b=z.read('assets/'+e['filename'])
    assert hashlib.sha256(b).hexdigest()==e['sha256']
    assert b[:4]==b'RIFF' and b[8:12]==b'WEBP' and len(b)==e['bytes']
    path=folder/e['filename'];path.write_bytes(b)
    q=dict(id='flags:'+code,a=e['answer'],label=e['label'].upper(),pic='🏳️',image=str(path),gt=7000,gs=3800,source=e['source'],license=e['license'],modifications=e['modifications'])
    assert re.fullmatch('[A-Z0-9]{2,20}',q['a'])
    qs.append(q)
pathlib.Path('docs/flags-approved-manifest.json').write_bytes(raw)
p=pathlib.Path('category-pictures.js');s=p.read_text();assert 'QUESTIONS.FLAGS =' not in s
p.write_text(s+'\n// Approved vector flags, preserved original proportions and exact reviewed bytes.\nwindow.BATTLE_PICZ_QUESTIONS.FLAGS = '+json.dumps(qs,ensure_ascii=False,separators=(',',':'))+';\n')
p=pathlib.Path('categories.js');s=p.read_text()
old="['NATURE','Nature',20]"
assert s.count(old)==1
s=s.replace(old,old+",['FLAGS','Flags',30]")
old="label.textContent=category.name;"
assert s.count(old)==1
s=s.replace(old,"label.textContent=category.id==='FLAGS' ? category.name+' · Hard' : category.name;")
p.write_text(s)
p=pathlib.Path('tests/category-catalogue.test.js');s=p.read_text()
old="if(q.id && !q.generated){assert.ok(q.source?.startsWith('https://commons.wikimedia.org/wiki/File:'));assert.ok(q.license);}"
assert s.count(old)==1
s=s.replace(old,"if(q.id && !q.generated){if(category==='FLAGS'){assert.ok(q.source?.startsWith('https://github.com/hampusborgos/country-flags/blob/c09927e63705529bbf59ca6684cd9b23225dddad/svg/'));}else assert.ok(q.source?.startsWith('https://commons.wikimedia.org/wiki/File:'));assert.ok(q.license);}")
s+="\ntest('approved flags match all 100 reviewed files, countries and hashes',()=>{const m=JSON.parse(fs.readFileSync('docs/flags-approved-manifest.json','utf8'));const crypto=require('node:crypto');const ctx={window:{}};vm.runInNewContext(fs.readFileSync('questions.js','utf8'),ctx);vm.runInNewContext(fs.readFileSync('category-pictures.js','utf8'),ctx);const qs=ctx.window.BATTLE_PICZ_QUESTIONS.FLAGS;assert.equal(qs.length,100);assert.equal(new Set(qs.map(q=>q.a)).size,100);assert.equal(m.length,100);for(const e of m){const q=qs.find(q=>q.id==='flags:'+e.code);assert.equal(q.a,e.answer);assert.equal(q.label,e.label.toUpperCase());assert.equal(q.source,e.source);const b=fs.readFileSync(q.image);assert.equal(b.length,e.bytes);assert.equal(crypto.createHash('sha256').update(b).digest('hex'),e.sha256);}});\n"
p.write_text(s)
p=pathlib.Path('scripts/browser-smoke.cjs');s=p.read_text()
old="{id:'SPACE',name:'Space',price:30,owned:false,pictureCount:2}"
assert s.count(old)==1
s=s.replace(old,old+",\n              {id:'FLAGS',name:'Flags',price:30,owned:false,pictureCount:100}")
old="soonDisabled:!!soon&&soon.disabled,"
assert s.count(old)==1
s=s.replace(old,old+"\n            flagsReady:!!options.querySelector('[data-category=\"FLAGS\"]:not(:disabled)') && options.querySelector('[data-category=\"FLAGS\"]').textContent.includes('Hard'),")
old="assert.equal(result.soonDisabled,true);"
assert s.count(old)==1
s=s.replace(old,old+"\n      assert.equal(result.flagsReady,true,'Flags appears as an available Hard category');")
p.write_text(s)
def quote(s):return "'"+s.replace("'","''")+"'"
rows=',\n'.join('('+quote(q['id'])+",'FLAGS',"+quote(json.dumps(q,ensure_ascii=False,separators=(',',':')))+"::jsonb,true)" for q in qs)
sql="""BEGIN;
LOCK TABLE public.categories, public.category_pictures IN SHARE ROW EXCLUSIVE MODE;
DO $$ BEGIN IF EXISTS (SELECT 1 FROM public.categories WHERE id='FLAGS') OR EXISTS (SELECT 1 FROM public.category_pictures WHERE category_id='FLAGS') THEN RAISE EXCEPTION 'Flags already exists; aborting to avoid overwriting'; END IF; END $$;
INSERT INTO public.categories(id,name,price,sort_order) VALUES ('FLAGS','Flags',30,15);
INSERT INTO public.category_pictures(id,category_id,question,active) VALUES
"""+rows+""";
DO $$ BEGIN IF (SELECT count(*) FROM public.category_pictures WHERE category_id='FLAGS' AND active) <> 100 OR (SELECT count(DISTINCT question->>'a') FROM public.category_pictures WHERE category_id='FLAGS' AND active) <> 100 THEN RAISE EXCEPTION 'Flags validation failed'; END IF; END $$;
COMMIT;
"""
pathlib.Path('docs/flags-approved-release.sql').write_text(sql)
pathlib.Path('docs/flags-approved-release.md').write_text("""# Flags release
100 reviewed national flags. Hard category; standard unlock price 30 coins (existing first-unlock discount remains). Exact approved 512x512 lossless WebP assets imported from review artifact 15608757132, verified against SHA-256 for every file. Original proportions retained; neutral square canvas.
Source: https://github.com/hampusborgos/country-flags at c09927e63705529bbf59ca6684cd9b23225dddad. The source repository describes national flag designs as public domain but notes that national-symbol restrictions may apply. This is not a legal clearance of all jurisdictions. Full source URLs and transformations are in the manifest. No AI flag approximations.
Apply the guarded SQL transaction only after the matching assets are live. Existing game rules, other categories, purchases and prior matches are unchanged.
""")
print('Verified 100 exact approved images and prepared catalogue.')
