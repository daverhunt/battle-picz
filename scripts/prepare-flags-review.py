"""Build a review-only flag pack from pinned vector sources. No deployment or DB changes."""
import pathlib,json,hashlib,re,io
import cairosvg
from PIL import Image
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import ImageReader
root=pathlib.Path("flags-review")
root.mkdir(exist_ok=True)
assets=root/"assets";assets.mkdir(exist_ok=True)
source=pathlib.Path("flag-source/svg")
revision="c09927e63705529bbf59ca6684cd9b23225dddad"
countries=json.loads(pathlib.Path("docs/flags-review-plan.json").read_text())
manifest=[]
for n,entry in enumerate(countries,1):
    code=entry["code"];label=entry["label"]
    svg=(source/(code+".svg")).read_bytes()
    # Scale to width first, then fit within a square. Never distort or crop the flag.
    png=cairosvg.svg2png(bytestring=svg,output_width=960)
    image=Image.open(io.BytesIO(png)).convert("RGBA")
    image.thumbnail((480,480),Image.Resampling.LANCZOS)
    tile=Image.new("RGB",(512,512),"#e9eef3")
    tile.paste(image,((512-image.width)//2,(512-image.height)//2),image)
    path=assets/(code+".webp")
    tile.save(path,"WEBP",lossless=True,method=6)
    raw=path.read_bytes()
    answer=re.sub("[^A-Z0-9]","",label.upper())
    assert 2<=len(answer)<=20
    manifest.append({**entry,"number":n,"filename":path.name,"answer":answer,"width":512,"height":512,"sha256":hashlib.sha256(raw).hexdigest(),"gitBlob":hashlib.sha1(f"blob {len(raw)}\0".encode()+raw).hexdigest(),"bytes":len(raw),"source":f"https://github.com/hampusborgos/country-flags/blob/{revision}/svg/{code}.svg","sourceSha256":hashlib.sha256(svg).hexdigest(),"license":"Public domain per source repository; national-symbol restrictions may apply","modifications":"Original flag proportions retained; rendered and centered on a neutral square canvas; lossless WebP."})
assert len(manifest)==100
assert len({e["answer"] for e in manifest})==100
assert len({e["sha256"] for e in manifest})==100
(root/"manifest.json").write_text(json.dumps(manifest,indent=2))
(root/"SOURCE.txt").write_text("Source: https://github.com/hampusborgos/country-flags\nPinned revision: "+revision+"\nThe repository describes flags as public domain, with potential national-symbol usage restrictions. No AI-generated approximations. Review candidates only; not published.\n")
pdf=canvas.Canvas(str(root/"Pic-Rivals-Flags-100-Review.pdf"),pagesize=A4)
pdf.setTitle("Pic Rivals | Flags - 100-picture review")
W,H=A4
per=12;pages=(len(manifest)+per-1)//per
for p,start in enumerate(range(0,len(manifest),per),1):
    pdf.setFillColor(HexColor("#14233b"));pdf.rect(0,H-85,W,85,fill=1,stroke=0)
    pdf.setFillColor(HexColor("#ffffff"));pdf.setFont("Helvetica-Bold",22);pdf.drawString(28,H-32,"Pic Rivals | Flags")
    pdf.setFont("Helvetica",11);pdf.drawString(28,H-52,"100 countries • Hard • Numbered artwork review")
    pdf.setFont("Helvetica",9);pdf.drawString(28,H-68,"Exact vector-based game files | Not published")
    for i,e in enumerate(manifest[start:start+per]):
        row,col=divmod(i,3)
        x=28+col*183;y=H-103-row*177
        pdf.drawImage(ImageReader(Image.open(assets/e["filename"]).convert("RGB")),x+15,y-139,139,139)
        txt=f'{e["number"]:03d}. {e["label"]}'
        size=10.5
        while pdf.stringWidth(txt,"Helvetica-Bold",size)>173:size-=.5
        pdf.setFillColor(HexColor("#172b45"));pdf.setFont("Helvetica-Bold",size);pdf.drawCentredString(x+84.5,y-153,txt)
        pdf.setFillColor(HexColor("#68758a"));pdf.setFont("Helvetica",8);pdf.drawCentredString(x+84.5,y-165,e["region"])
    pdf.setFillColor(HexColor("#68758a"));pdf.setFont("Helvetica",9)
    pdf.drawString(28,17,"Source: hampusborgos/country-flags | Original flag proportions")
    pdf.drawRightString(W-28,17,f"{p} / {pages}")
    pdf.showPage()
pdf.save()
print("Verified",len(manifest),"distinct flags and answers",flush=True)
