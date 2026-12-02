from PIL import Image, ImageOps, ImageDraw, ImageFont
from pathlib import Path
import hashlib, io, json
root = Path("assets/images/categories/sport")
# Interior crop bounds in the 384-square originals, checked against the audit contact sheet.
# Bounds exclude the flat blue matte and its compression halo. Preserve the original photographs.
items = [
 ("archery",(18,62,367,322),"bc94f5281bc9ca1b2554b0410b6fa8682d961ead2cfadddd894270281261f8b1"),
 ("baseball",(54,62,331,322),"f2784daa7122861f2da4c5b7fce8a023120c72de48b5aba089c8f597074e35c1"),
 ("cycling",(18,62,367,322),"1523542b60f6af6487532ef4f3cb59f6e3645a369004a1c3ac8dcbac899a887d"),
 ("gymnastics",(54,62,331,322),"929a4b05635228688f2e01a30debbc8b41f44c4c69f51eb01a0e6c8ab238b1d9"),
 ("ice-hockey",(18,62,367,322),"359607f4f3b58452f4f8d5a31846ebbd0260a0dc24495646a2b909b23f572e68"),
 ("swimming",(18,62,367,322),"6289bacd701b149c5e43a537f7a090b2e4ca14d2ca9c0a833a752c351cb447f0"),
 ("table-tennis",(18,62,367,322),"2e3f3da50699dac6b5f7ae687cb765f2a8498d2da9ea28885d18d706dd204920"),
 ("volleyball",(18,62,367,322),"0e222f63d899542553fdc6ac723af33e4d9176ecd41545f832747e9522b42232"),
 ("weightlifting",(54,62,331,322),"cc911cb4bbd3387f0edfc2d5450b4002444f27f3b0c6257a25b99c7335747a3d"),
]
out=Path("sport-repair-evidence"); out.mkdir(exist_ok=True)
sheet=Image.new("RGB",(1250,9*225+60),"white")
d=ImageDraw.Draw(sheet)
d.text((20,15),"Sport border repairs — ORIGINAL / CORRECTED",fill="black",font=ImageFont.truetype("DejaVuSans-Bold.ttf",23))
font=ImageFont.truetype("DejaVuSans-Bold.ttf",20)
manifest=[]
before={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in root.glob("*.webp")}
for i,(name,box,expected) in enumerate(items):
    p=root/(name+".webp")
    raw=p.read_bytes()
    assert hashlib.sha256(raw).hexdigest()==expected, f"Unexpected original: {name}"
    im=Image.open(io.BytesIO(raw)).convert("RGB")
    assert im.size==(384,384)
    cropped=im.crop(box)
    # A genuine square crop, never stretched; native interior is 260px.
    square=ImageOps.fit(cropped,(384,384),method=Image.Resampling.LANCZOS)
    square.save(p,format="WEBP",quality=90,method=6)
    final=Image.open(p); final.load()
    assert final.size==(384,384) and final.format=="WEBP" and p.stat().st_size<102400
    b=p.read_bytes()
    manifest.append({"name":name,"path":str(p),"source_sha256":expected,"sha256":hashlib.sha256(b).hexdigest(),"git_blob":hashlib.sha1(f"blob {len(b)}\0".encode()+b).hexdigest(),"bytes":len(b),"source_crop":list(box),"native_crop_size":260,"output_size":384})
    y=50+i*225
    d.text((20,y+90),name.replace("-"," ").upper(),font=font,fill="black")
    sheet.paste(im.resize((200,200)),(500,y))
    sheet.paste(final.resize((200,200)),(770,y))
    (out/(name+".webp")).write_bytes(b)
after={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in root.glob("*.webp")}
assert set(before)==set(after)
assert {p for p in before if before[p]!=after[p]}=={n+".webp" for n,_,_ in items}
assert len(set(after.values()))==len(after)
sheet.save(out/"before-after.jpg",quality=94)
(out/"manifest.json").write_text(json.dumps(manifest,indent=2)+"\n")
print("Verified exactly nine original images repaired; all remaining files unchanged.")
