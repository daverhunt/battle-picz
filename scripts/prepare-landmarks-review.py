"""Create local review candidates only. Never publish or mutate the game database."""
import concurrent.futures, hashlib, html, io, json, pathlib, re, time, threading
import requests
from PIL import Image, ImageOps, ImageDraw, ImageFont
ROOT=pathlib.Path("landmarks-review")
ROOT.mkdir(exist_ok=True)
ASSETS=ROOT/"assets"
ASSETS.mkdir(exist_ok=True)
PLAN=json.loads(pathlib.Path("docs/landmarks-candidate-plan.json").read_text())
API="https://commons.wikimedia.org/w/api.php"
HEADERS={"User-Agent":"PicRivalsLandmarksReview/1.0 (https://github.com/daverhunt/battle-picz; licensed image review)"}
EXCLUDED=re.compile(r"map|logo|flag|stamp|diagram|drawing|illustration|model|miniature|replica|coin|banknote|painting|postcard|poster|interior|construction|scaffold|panorama|aerial view of city|night.*eiffel",re.I)
LOCK=threading.Lock()
used=set()
def get(url,params=None):
    for attempt in range(3):
        try:
            r=requests.get(url,params=params,headers=HEADERS,timeout=25)
            if r.status_code==200: return r
            if r.status_code in (429,500,502,503,504): time.sleep(2**attempt)
            else: return None
        except requests.RequestException: time.sleep(2**attempt)
    return None
def plain(s):
    return html.unescape(re.sub("<[^>]*>","",str(s))).strip()
def metadata(i,key):
    return plain(i.get("extmetadata",{}).get(key,{}).get("value",""))
def license_ok(i):
    lic=metadata(i,"LicenseShortName")
    return bool(re.match(r"^(CC0|Public domain|CC BY(?:-SA)? [1-4]\.[0-9])",lic,re.I)) and not re.search(r"NC|ND|noncommercial|no derivatives",lic,re.I)
def search(query):
    p={"action":"query","format":"json","generator":"search","gsrnamespace":6,"gsrsearch":query+" filetype:bitmap","gsrlimit":35,"prop":"imageinfo","iiprop":"url|size|mime|extmetadata|sha1","iiurlwidth":960}
    r=get(API,p)
    if not r: return []
    try: return sorted(r.json().get("query",{}).get("pages",{}).values(),key=lambda p:p.get("index",999))
    except ValueError: return []
def prepare(item):
    label,query,count=item
    answer=re.sub("[^A-Z0-9]","",label)
    assert 2<=len(answer)<=20, label
    results=[]
    pages=search(query)
    if not pages: return (label,[], "No Wikimedia search results")
    for p in pages:
        if len(results)>=count: break
        title=p.get("title","")
        if EXCLUDED.search(title): continue
        i=p.get("imageinfo",[{}])[0]
        if min(i.get("width",0),i.get("height",0))<450 or i.get("mime") not in ("image/jpeg","image/png","image/webp") or not license_ok(i): continue
        source=i.get("descriptionurl","")
        if not source.startswith("https://commons.wikimedia.org/wiki/File:"): continue
        key=i.get("sha1",source)
        with LOCK:
            if key in used: continue
            used.add(key)
        url=i.get("thumburl") or i.get("url")
        r=get(url)
        if not r: continue
        try:
            im=ImageOps.exif_transpose(Image.open(io.BytesIO(r.content))).convert("RGB")
            if min(im.size)<384: continue
            # Preserve native sharpness; square crops with restrained offsets.
            n=len(results)
            position=[(.5,.5),(.38,.5),(.62,.45)][n%3]
            tile=ImageOps.fit(im,(384,384),Image.Resampling.LANCZOS,centering=position)
            filename=answer.lower()+"-view-"+str(n+1)+".webp"
            path=ASSETS/filename
            tile.save(path,"WEBP",quality=86,method=6)
            if path.stat().st_size>102400: tile.save(path,"WEBP",quality=78,method=6)
            b=path.read_bytes()
            results.append({"answer":answer,"label":label,"file":filename,"source":source,"artist":metadata(i,"Artist") or metadata(i,"Credit"),"license":metadata(i,"LicenseShortName"),"licenseUrl":metadata(i,"LicenseUrl"),"sourceTitle":title,"sourceSha1":key,"remoteImage":url,"modifications":"Cropped square and resized to 384x384 WebP","sha256":hashlib.sha256(b).hexdigest(),"gitBlob":hashlib.sha1(f"blob {len(b)}\0".encode()+b).hexdigest(),"bytes":len(b),"composition":"centre" if n==0 else "offset"})
        except Exception as e: print(label,title,type(e).__name__,flush=True)
    return label,results,None if len(results)==count else f"{len(results)}/{count} valid candidates"
all_results=[]
errors=[]
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
    for label,results,error in pool.map(prepare,PLAN):
        all_results.extend(results)
        if error: errors.append({"label":label,"error":error})
        print(label,len(results),error or "OK",flush=True)
# Existing original questions and metadata are exported intact.
catalog=pathlib.Path("questions.js").read_text()
existing=sorted(pathlib.Path("assets/images/categories/landmarks").glob("*.webp"))
for p in existing:
    (ASSETS/p.name).write_bytes(p.read_bytes())
manifest={"newCandidates":all_results,"retainedOriginalFiles":[p.name for p in existing],"errors":errors}
(ROOT/"manifest.json").write_text(json.dumps(manifest,indent=2))
print("RESULT",len(all_results),"new candidates,",len(existing),"originals",flush=True)
