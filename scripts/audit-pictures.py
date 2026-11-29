"""Audit the live catalogue snapshot against checked-out asset files.
Automated findings are screening signals, not proof of visual quality.
Usage: python scripts/audit-pictures.py docs/picture-catalogue-snapshot.json --output picture-audit
Requires Pillow; output includes CSV, JSON and labelled visual contact sheets.
"""
import argparse
import csv
import hashlib
import json
from collections import Counter, defaultdict
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageStat, ImageOps

ROOT = Path(__file__).resolve().parents[1]

def border_signal(image):
    # A large, exceptionally flat outside band plus a more textured inner
    # region is a useful review signal for letterbox or pasted-in artwork.
    sample = image.convert("RGB").resize((128,128))
    areas = [(0,0,128,14),(0,114,128,128),(0,0,14,128),(114,0,128,128)]
    flat = [max(ImageStat.Stat(sample.crop(box)).stddev) < 2.8 for box in areas]
    inner = max(ImageStat.Stat(sample.crop((24,24,104,104))).stddev)
    return sum(flat) >= 2 and inner > 12

def inspect(entry, hashes):
    record = dict(entry)
    record.update(width=0,height=0,bytes=0,format="",sha256="",flags=[])
    path = (ROOT / entry["path"]).resolve()
    if not path.is_relative_to(ROOT / "assets") or not path.is_file():
        record["flags"].append("missing_or_invalid_path")
        return record, None
    data = path.read_bytes()
    digest = hashlib.sha256(data).hexdigest()
    record.update(bytes=len(data),sha256=digest)
    hashes[digest].append(record)
    try:
        with Image.open(path) as source:
            source.load()
            record.update(width=source.width,height=source.height,format=source.format)
            image = ImageOps.exif_transpose(source).convert("RGB")
    except Exception:
        record["flags"].append("decode_failed")
        return record,None
    if min(image.size) < 384:
        record["flags"].append("below_384px")
    if image.width != image.height:
        record["flags"].append("non_square")
    if record["format"] != "WEBP":
        record["flags"].append("not_webp")
    if record["bytes"] > 100*1024:
        record["flags"].append("over_100KiB")
    if border_signal(image):
        record["flags"].append("possible_flat_border")
    return record,image.copy()

def make_sheets(category, entries, output):
    # Six columns × five rows; labels and flags are outside the image itself.
    cell_w, cell_h = 196, 224
    for offset in range(0,len(entries),30):
        group = entries[offset:offset+30]
        rows = (len(group)+5)//6
        sheet = Image.new("RGB",(6*cell_w,rows*cell_h+38),"white")
        draw = ImageDraw.Draw(sheet)
        draw.text((10,10),f"{category} | {offset+1}–{offset+len(group)} of {len(entries)}",fill="#102650")
        for i,(record,im) in enumerate(group):
            x=(i%6)*cell_w+8
            y=(i//6)*cell_h+38
            if im:
                thumb=ImageOps.contain(im,(180,180),Image.Resampling.LANCZOS)
                sheet.paste(thumb,(x+(180-thumb.width)//2,y+(180-thumb.height)//2))
            else:
                draw.rectangle((x,y,x+180,y+180),fill="#f4d7d7")
                draw.text((x+10,y+70),"MISSING / UNREADABLE",fill="black")
            draw.text((x,y+183),record["answer"][:28],fill="#102650")
            if record["flags"]:
                draw.text((x,y+197),", ".join(record["flags"])[:30],fill="#b3261e")
        sheet.save(output/f"{category.lower()}-{offset//30+1:02}.jpg",quality=89)

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("manifest",type=Path)
    ap.add_argument("--output",type=Path,default=Path("picture-audit"))
    args=ap.parse_args()
    entries=json.loads(args.manifest.read_text())["entries"]
    args.output.mkdir(parents=True,exist_ok=True)
    hashes=defaultdict(list)
    categories=defaultdict(list)
    records=[]
    for entry in entries:
        record,image=inspect(entry,hashes)
        records.append(record)
        categories[entry["category_id"]].append((record,image))
    for matches in hashes.values():
        if len(matches)>1:
            for record in matches:
                record["flags"].append("exact_duplicate")
    with (args.output/"audit.csv").open("w",newline="",encoding="utf-8") as f:
        writer=csv.DictWriter(f,fieldnames=list(records[0]))
        writer.writeheader()
        writer.writerows([{**r,"flags":";".join(r["flags"])} for r in records])
    summary={"total":len(records),"categories":{k:{"total":len(v),"flagged":sum(bool(r["flags"]) for r,_ in v),"flags":dict(Counter(flag for r,_ in v for flag in r["flags"]))} for k,v in categories.items()},"flags":dict(Counter(flag for r in records for flag in r["flags"])),"flagged":[{"id":r["id"],"flags":r["flags"],"width":r["width"],"height":r["height"]} for r in records if r["flags"]]}
    (args.output/"summary.json").write_text(json.dumps(summary,indent=2))
    for category,items in categories.items():
        make_sheets(category,items,args.output)
    print(json.dumps({k:v for k,v in summary.items() if k!="flagged"},indent=2))
    for r in summary["flagged"]:
        print(r["id"],";".join(r["flags"]),f'{r["width"]}x{r["height"]}')
    # Missing and unreadable files are hard failures. Other signals need review.
    if any(f in ("decode_failed","missing_or_invalid_path") for r in records for f in r["flags"]):
        raise SystemExit(1)

if __name__ == "__main__":
    main()
