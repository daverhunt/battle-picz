import concurrent.futures,hashlib,html,io,json,pathlib,re,time
import requests
from PIL import Image,ImageOps
root=pathlib.Path("landmarks-extra");root.mkdir(exist_ok=True)
assets=root/"assets";assets.mkdir(exist_ok=True)
plan=json.loads(pathlib.Path("docs/landmarks-extra-plan.json").read_text())
headers={"User-Agent":"PicRivalsLandmarksReview/1.0 (https://github.com/daverhunt/battle-picz; licensed photo review)"}
def get(url,params=None):
    for i in range(3):
        try:
            r=requests.get(url,params=params,headers=headers,timeout=25)
            if r.status_code==200:return r
            if r.status_code not in [429,500,502,503,504]:return None
        except requests.RequestException: pass
        time.sleep(2**i)
def plain(s):return html.unescape(re.sub("<[^>]*>","",str(s))).strip()
def work(item):
    label,page=item
    r=get("https://en.wikipedia.org/w/api.php",{"action":"query","format":"json","redirects":1,"titles":page,"prop":"pageimages","piprop":"name","pilicense":"free"})
    if not r:return None
    try:
        f=next(iter(r.json()["query"]["pages"].values()))["pageimage"]
        q=get("https://commons.wikimedia.org/w/api.php",{"action":"query","format":"json","titles":"File:"+f,"prop":"imageinfo","iiprop":"url|size|mime|extmetadata|sha1","iiurlwidth":960})
        if not q:return None
        p=next(iter(q.json()["query"]["pages"].values()));i=p["imageinfo"][0]
        meta=lambda k:plain(i.get("extmetadata",{}).get(k,{}).get("value",""))
        lic=meta("LicenseShortName")
        if not re.match(r"^(CC0|Public domain|CC BY(?:-SA)? [1-4]\.[0-9])",lic,re.I) or re.search(r"NC|ND|noncommercial|no derivatives",lic,re.I):return None
        url=i.get("thumburl",i["url"]);b=get(url)
        if not b:return None
        im=ImageOps.exif_transpose(Image.open(io.BytesIO(b.content))).convert("RGB")
        if min(im.size)<384:return None
        answer=re.sub("[^A-Z0-9]","",label);filename=answer.lower()+"-primary.webp"
        tile=ImageOps.fit(im,(384,384),Image.Resampling.LANCZOS)
        path=assets/filename
        tile.save(path,"WEBP",quality=86,method=6)
        if path.stat().st_size>102400:tile.save(path,"WEBP",quality=78,method=6)
        raw=path.read_bytes()
        return {"answer":answer,"label":label,"file":filename,"source":i["descriptionurl"],"artist":meta("Artist") or meta("Credit"),"license":lic,"licenseUrl":meta("LicenseUrl"),"sourceTitle":p["title"],"sourceSha1":i.get("sha1"),"remoteImage":url,"modifications":"Cropped square and resized to 384x384 WebP","sha256":hashlib.sha256(raw).hexdigest(),"gitBlob":hashlib.sha1(f"blob {len(raw)}\0".encode()+raw).hexdigest(),"bytes":len(raw),"composition":"centre"}
    except Exception as e: print(label,type(e).__name__,flush=True);return None
results=[]
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
    for item,result in zip(plan,pool.map(work,plan)):
        print(item[0],bool(result),flush=True)
        if result:results.append(result)
(root/"manifest.json").write_text(json.dumps(results,indent=2))
