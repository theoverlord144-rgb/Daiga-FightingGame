import numpy as np, os, sys, shutil, subprocess, math
from PIL import Image, ImageDraw, ImageOps
here=os.getcwd()
os.chdir('/home/claude/pipeline/slashfx/pkg3'); sys.path.insert(0,'.'); import reference_impl as SH; os.chdir(here)
exec(open('build.py').read().split("def seq(")[0])          # frames, opp, place(), ghost()
CRES=[np.array(Image.open(f'cres/cres_{k}.png')).astype(float) for k in range(1,9)]
CPIV=(338,625); BOOM=[np.array(Image.open(f'boom/boom_{k}.png')).astype(float) for k in range(1,9)]; BHOLD=[2,2,3,4,4,4,5,6]; BSEQ=sum([[i]*h for i,h in enumerate(BHOLD)],[]); CHOLD=[1,1,2,2,2,3,3,3]; CSEQ=sum([[i]*h for i,h in enumerate(CHOLD)],[])
OPPX=1250
def affine(img,pivot,at,scale,rot,mirror=False):
    th=math.radians(rot); R=np.array([[math.cos(th),math.sin(th)],[-math.sin(th),math.cos(th)]])
    M=np.diag([-1 if mirror else 1,1])@R*scale; Mi=np.linalg.inv(M); off=np.array(pivot)-Mi@np.array(at,float)
    return np.array(Image.fromarray(img.astype(np.uint8)).transform((CW,CH),Image.AFFINE,(Mi[0,0],Mi[0,1],off[0],Mi[1,0],Mi[1,1],off[1]),Image.BICUBIC)).astype(float)
def seq(moon):
    s=[('I',10),('F',2),('A',30),('X',2),('B',8),('S',3),('C',10)]
    if moon>0: s+=[('U',4),('D',12+8*moon+(30 if moon==3 else 0))]
    return s+[('L',5),('R',30)]
def render(moon,name):
    tl=[]; 
    for k,h in seq(moon): tl+=[(k,i) for i in range(h)]
    first={}; 
    for t,(k,i) in enumerate(tl): first.setdefault(k,t)
    hit1=first['X']; hit2=first['C']
    crescents=[]  # (start frame, x, rot, mirror)
    if moon:
        d0=first['D']+6
        for p in range(moon*1):
            for side in (0,1):
                pass
        for p in range(moon):
            crescents.append((d0+8*p,   OPPX-45, 16, False))
            crescents.append((d0+8*p+2, OPPX+45, -16, False))
    impacts=[c[0]+2 for c in crescents]
    boom=(max(impacts)+4) if moon==3 else None
    out=[]
    for t,(k,i) in enumerate(tl):
        freeze=k=='A'
        bg=Image.new('RGBA',(CW,CH),(22,22,30,255) if freeze else (48,50,62,255))
        ImageDraw.Draw(bg).line([(0,GY),(CW,GY)],fill=(90,95,110),width=2)
        arr=np.array(bg.convert('RGB')).astype(float)
        hits=[(hit1,0,1),(hit2,10,-1)]
        for ht,ang,fc in hits:
            if t>=ht: arr=SH.draw_layer(arr,'sphere',t-ht,(OPPX,520),ang,fc,size=0.9)
        im=Image.fromarray(arr.astype(np.uint8)).convert('RGBA')
        o=opp.copy()
        if any(0<=t-x<2 for x in impacts+[hit1,hit2]+([boom+2] if boom else [])):
            oa=np.array(o).astype(float); oa[...,:3]=oa[...,:3]*0.3+255*0.7; o=Image.fromarray(oa.astype(np.uint8))
        im.alpha_composite(o)
        arr=np.array(im.convert('RGB')).astype(float)
        for st,x,rot,mir in crescents:
            j=t-st
            if 0<=j<len(CSEQ): arr=np.clip(arr+affine(CRES[CSEQ[j]],CPIV,(x,GY-2),1.3,rot,mir)*0.85,0,255)
        if boom is not None and 0<=t-boom<len(BSEQ):
            arr=np.clip(arr+affine(BOOM[BSEQ[t-boom]],(338,615),(OPPX,GY-2),1.5,0)*0.9,0,255)
            if t-boom in (2,3,4): arr=np.clip(arr*0.8+255*0.2,0,255)
        im=Image.fromarray(arr.astype(np.uint8)).convert('RGBA')
        if k=='X': im.alpha_composite(ghost(fr['A'],0.3))
        if k=='B' and i<6:
            for g,al in [(fr['A'],0.18*(1-i/6)),(fr['X'],0.32*(1-i/6))]: im.alpha_composite(ghost(g,al))
        im.alpha_composite(fr[k])
        arr=np.array(im.convert('RGB')).astype(float)
        for ht,ang,fc in hits:
            if t>=ht:
                arr=SH.draw_layer(arr,'beam',t-ht,(OPPX,520),ang,fc,size=0.9); arr=SH.draw_layer(arr,'star',t-ht,(OPPX,520),ang,fc,size=0.9)
        frame=Image.fromarray(arr.astype(np.uint8))
        sh=0
        for x in impacts:
            d=t-x
            if 0<=d<4: sh=[10,-7,4,-2][d]
        if boom is not None and 0<=t-boom-2<6: sh=[18,-14,10,-7,4,-2][t-boom-2]
        if sh: frame=ImageOps.expand(frame,border=12,fill=(48,50,62)).crop((12-sh,12+sh//2,12-sh+CW,12+sh//2+CH))
        out.append(frame.resize((1600,660)))
    for suf,mult in [('60fps',1),('slow',4)]:
        dd=f'/tmp/fx_{name}_{suf}'; shutil.rmtree(dd,ignore_errors=True); os.makedirs(dd); n=0
        for f in out:
            for _ in range(mult): f.save(f'{dd}/{n:04d}.jpg',quality=90); n+=1
        subprocess.run(['ffmpeg','-y','-loglevel','error','-framerate','60','-i',f'{dd}/%04d.jpg','-c:v','libx264','-pix_fmt','yuv420p','-crf','20',f'{name}_{suf}.mp4'],check=True)
    return out
outs={}
for m in [3]: outs[m]=render(m,f'LunarsAdvent_{m}moon')
o=outs[3]; pick=[45,60,90,94,98,104,112,118,124,135]
st=Image.new('RGB',(800*5,330*2))
for n,p in enumerate(pick):
    f=o[p].resize((800,330)); ImageDraw.Draw(f).text((8,8),f'frame {p+1}',fill=(255,255,0)); st.paste(f,((n%5)*800,(n//5)*330))
st.save('fx_strip.jpg',quality=88); print(len(o))
