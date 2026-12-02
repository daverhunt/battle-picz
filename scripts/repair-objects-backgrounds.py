"""Reproduce the reviewed seam repairs; refuse any unexpected source or output hash."""
from PIL import Image
import numpy as np
from scipy.ndimage import gaussian_filter, median_filter
from pathlib import Path
from io import BytesIO
import hashlib

src=Path('assets/images/categories/objects')
def blob_hash(b):
    return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
checks=[line.split() for line in """balloon fc6d6876b53d393a52a1b81a85448ebca2282f3a d63530ded15bc4ae34d7355fb0d177342a988c2c
bed 4d1d8a5ac810d1c4f54435fba067083f0a71a6fa 6e1a21063211148e0a0ef10389fe975823dd5411
binoculars 988023fb587d0c2e174cf4c87f2592bec010c533 48c11101459945d132b94787fc4044455ae1b27e
book 2c9e1202842df13fc3b9ed1a785e08e27ab63ec1 3d136892abffa26e0b46628bed47f35efd1ef660
bowl 35b13523bdcfa9650b3172fc9c7e8198107ecacb 50f5f629e9ca5cdf8e035cd053271a70708ff04e
bucket 48f1d9e7adca1837eb00a30f983c5e8a7a88afab 359b57e1522fe0f240782881f2bae38090c6cf8a
calculator 1fa019ee77963bdeca84536cafa998c737ee1a13 8efcfe6fc0298435b582175bb3556a521067de08
calendar b8010ec797c6d57d130aad59cccaa61ee534ab64 dff2e8f12f148e99290cd9340799248c863b632f
camera 3025f7e53e60949d722f2217e9399829d9c323ec 828fb1220c3b4496b1081513540beee18a56bbd2
candle ad1d0976a68b092dda96a032406312cafcce78b8 0900f91e4b579d1b7ef4d9eed30c55f4adc751d1
chair e01f47fc27b85d20956be7c89665ef602cd8419f f6a6171a0484142621fc65d13f90fb7f124a3a4e
clipboard 85d13f5519ea4b5d24a3be64118d26c9571e2bbc 011f9bbf27b01f6bfe2915c245181b53602f8a13
clock e384cc42a30974d9c084c4ea868fc6f8c8b36c5e f30a7f6dff59ac7aeca464e5938936a81a3d2b61
colander 4bc05c2e866a94136904633401d733b76e9baf34 e9d5e6139dcc5ff2b954a06f61f893fceffe1c81
comb e102c4a4141f645b21064c37fda6a25bacbb4445 8c1923b61e68dc4b4bd8078251100d34860b4aed
compass 7669a6b4ae5a181f006b23cd77a0e570d58f9a70 7dd2d79d50359f79b264b785d7a727cd31093b01
corkscrew 727e079a7c1fdcef7693984d7a8d0576c9267209 650fba39b65c559524b785e0d05b2a249aeea6e3
crayon a9d9a5b0ef67678922fedc324f0013c895678124 6a2635fde547ae7b5efc2a8a3288b26aa9937358
curtain 5e3c0564e53fbf744635c5a223a7206018f70253 c578538d9ea2bb891227f866c9bc64e4716f7f99
cushion cc2cfb88d6c5fae44596fbc0b1a1a0398478ffc3 b7b73c0d2d325a8f4bda7f9e6d603cc71648d2fa
dice d3054f1619c718ae4a567d122da3e3d1804a099f fd64091522b35a9e6a54e114846b5acb92053634
domino b73e440dd6f61a988dd61384365c3bc55ac3fd2d a52b9370f3a7b56d3b9f865973ee8679ec70ebee
doormat 50c4aa7b2b7e754c0e1b141fe7816ce1c1a94603 19dd068275310b58d1cf640af520375bb9389838
duster 12fa73114a4efe80bf4b1dbaee78877959ff16d6 5a849cad518edeacf37f2ea1b0dc8443ba74a56b
funnel e0bf449961ed926e1990366b471a36c010d9f621 c88925695c37bc05801570ca6f7618f25cbf749d
glue-stick 70d0737851000b539f406a1e341230d4df524c3e 7fc52e9aa9ec4ef4f5ede58dbb767ea7ff31e8b2
hairdryer b9163d3caa33448d770b7c47cf47accc281a727c f825e6d3a55853c4cae58d4589c4b22a3b6346de
hammock 10dd47eae4c74d21e3fcbf2e5b4d4434beba46cf 179d9c63602f9c56fde252681bf8f9d2626fc551
jug 0f11f4e8a932e1add85b56ab5f695eb558cf9c38 163adeb1d16083f82449b63374f36aefa729e4c0
key ef0d35f85479e7febf91642743b830cd801acf31 e877fc96d4d7f8234ab4c185ec4a1166cf7138ce
keyboard 5ce957d8a1f8cb111d7d2813a836b155236fc2ed 9489431fc0dbe080e2478a36cfab8789dab5b09b
ladle 48c1b63a9b46e28facf209e3fa35fde6fe57bbfb ec97d2561d02ab895bb49d8c4f0112dac63db386
mirror f19866b3abcacaa1661219d5686e4c56279f3652 a047d1b85214a72911da0e45fbcdf1ae8c0bd04c
mop 1b8c91fee753392dbb9313f55c66a2376882470a 13f989d383c290df569613c6da009eb94db84444
nail-clippers 2c01910e919ff55643c91977bf240cea5fe14e83 07b5e381add5965f50549ff173cd78de154fc547
padlock 16fad6b4bcaae9e3afdaa1b5cac0b4eecf80ac15 7e4d761d95266d5346cf9859bf3b5e96ad1b118f
peeler eab9b8b6939ff5825131af35305cb2944b1182d1 bc3378a74d5a7a6820501115724137c58336800e
pen 126420fe23191b9d9d1941f14e447dd47f6a8dad c2e18aecab422db316283e92e5bee77901e3f11d
pillow aef1424ee26e8c3ff54bebb1e59b3c2914091e43 e206800e0f00a9ebe01ae6e8efcf70ee6c57ef8d
radio 1b570888d960d1db4eaed9f8978236b539eddb9b 58c3c0c3076656ea326e49a7f3526a8b6deaca45
razor 577a695f821f47e70aec4d9ac49a9728c570bf00 3155d012e2202855367341a552dace170059b640
scissors 8cddd3e7d3d1384f70f2ec6b6a50bce09c44a805 d98f94e703a8efc8fee8ac0adf0857aaddfbd57e
spoon 6c46862ba8cb382e822ecdde05a8f2a9ffb4f304 b20f90d63d515df1c2f1f2cdddc9e198729d86ae
umbrella 16f868d5aa0f01ce4ca65722156e3a21319f84ce c10234dcb2d656f508b6baaab912d9736dee1311
whisk 3547056b17906b22037209cbd7a6032c09556551 5876931fbf5745d7f5c61341d00e5c9686267345""".splitlines()]
assert len(checks)==45 and len(list(src.glob('*.webp')))==100
results={}
for name,old_sha,new_sha in checks:
    path=src/(name+'.webp')
    old=path.read_bytes()
    assert blob_hash(old)==old_sha, (name,'unexpected original')
    im=Image.open(BytesIO(old)).convert('RGB')
    a=np.asarray(im).astype(np.float32)
    h,w=a.shape[:2]
    assert (h,w)==(384,384)
    edge=np.concatenate([a[0],a[-1],a[:,0],a[:,-1]],axis=0)
    bg=np.median(edge,axis=0); d=np.max(abs(a-bg),axis=2)
    assert np.mean(np.max(abs(edge-bg),axis=1)<5)>.95, name
    y,x=np.where(d>5); x0,x1,y0,y1=x.min(),x.max(),y.min(),y.max()
    yy,xx=np.mgrid[:h,:w]
    clampx=np.clip(xx,x0+6,x1-6); clampy=np.clip(yy,y0+6,y1-6)
    sm=np.stack([gaussian_filter(median_filter(a[:,:,i],size=9),sigma=4) for i in range(3)],axis=-1)
    field=sm[clampy,clampx].copy()
    low=np.clip((155-field.mean(axis=-1))/70,0,1)
    warm=np.clip((field[:,:,0]-field[:,:,2]-10)/60,0,1)
    bad=np.maximum(low,warm)[...,None]
    field=field*(1-bad)+bg*bad
    field=np.stack([gaussian_filter(field[:,:,i],sigma=16) for i in range(3)],axis=-1)
    outside_x=np.maximum(np.maximum(x0-xx,xx-x1),0)
    outside_y=np.maximum(np.maximum(y0-yy,yy-y1),0)
    outside=np.hypot(outside_x,outside_y)
    fade=np.exp(-0.5*(outside/25)**2)[...,None]
    field=field*fade+bg*(1-fade)
    interior=np.minimum.reduce([xx-x0,x1-xx,yy-y0,y1-yy]).astype(float)
    alpha=np.clip((interior-0)/17,0,1); alpha=alpha*alpha*(3-2*alpha)
    foreground=(interior>=0)&((a.mean(axis=-1)<120)|((a[:,:,0]-a[:,:,2])>30))
    alpha=np.where(foreground,1,alpha)
    out=np.clip(np.rint(a*alpha[...,None]+field*(1-alpha[...,None])),0,255).astype(np.uint8)
    buf=BytesIO(); Image.fromarray(out).save(buf,'WEBP',quality=92,method=6)
    data=buf.getvalue()
    assert blob_hash(data)==new_sha, (name,'output differs from reviewed bytes',blob_hash(data),new_sha)
    assert len(data)<102400
    results[path]=data
for path,data in results.items():
    path.write_bytes(data)
for path in src.glob('*.webp'):
    with Image.open(path) as im:
        assert im.format=='WEBP' and im.size==(384,384),path
        im.load()
print('All 45 reviewed hashes match; 100 original-size WebP files decode successfully.')
