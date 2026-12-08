import numpy as np, os, shutil, subprocess
from PIL import Image, ImageDraw, ImageOps
SC ={'I':1.0,'F':0.425,'A':0.41,'X':0.44,'B':0.40,'S':0.40,'C':0.40,'U':0.53,'D':0.57,'L':0.50,'R':0.41}
MID={'I':506,'F':1118,'A':1151,'X':961,'B':942,'S':900,'C':1149,'U':1201,'D':1309,'L':1356,'R':1165}  # midpoint of the two shoes, source px
POS={'I':700,'F':700,'A':700,'X':1250,'B':1860,'S':1860,'C':1860,'U':1860,'D':1860,'L':1860,'R':1860}  # canvas x of that midpoint
NAMES={'I':'00_idle','F':'01_into_freeze','A':'02_keyA_freeze','X':'03_dash','B':'04_keyB_slice1','S':'05_spin','C':'06_keyC_slice2','U':'07_raise','D':'08_keyD_judgment','L':'09_lower','R':'10_recovery'}
CW,CH,GY=2400,990,960
def place(k):
    im=Image.open(k+'.png').convert('RGBA'); s=SC[k]
    bottom=np.nonzero(np.array(im)[...,3].max(1)>128)[0].max()
    im2=im.resize((round(im.width*s),round(im.height*s)),Image.LANCZOS)
    c=Image.new('RGBA',(CW,CH)); c.alpha_composite(im2,(int(round(POS[k]-MID[k]*s)),int(round(GY-bottom*s)))); return c
fr={k:place(k) for k in NAMES}
os.makedirs('frames',exist_ok=True)
for k,n in NAMES.items(): fr[k].save(f'frames/{n}.png')
d=ImageOps.mirror(place('I')); da=np.array(d).astype(float); da[...,:3]=da[...,:3]*0.35+np.array([30,32,40])
opp=Image.new('RGBA',(CW,CH)); opp.alpha_composite(Image.fromarray(da.astype(np.uint8)),(1250-(CW-700),0))
def ghost(img,alpha):
    a=np.array(img).astype(float); a[...,:3]=a[...,:3]*0.3+np.array([170,200,255])*0.7; a[...,3]*=alpha; return Image.fromarray(a.astype(np.uint8))
def seq(moon):
    s=[('I',10),('F',2),('A',30),('X',2),('B',8),('S',3),('C',10)]
    if moon>0: s+=[('U',4),('D',12+8*moon+(30 if moon==3 else 0))]
    return s+[('L',5),('R',30)]
def render(moon,name):
    out=[]; t=0; ghosts=[]
    for k,h in seq(moon):
        for i in range(h):
            freeze = k=='A'
            bg=Image.new('RGBA',(CW,CH),(22,22,30,255) if freeze else (48,50,62,255))
            ImageDraw.Draw(bg).line([(0,GY),(CW,GY)],fill=(90,95,110),width=2)
            bg.alpha_composite(opp)
            if k=='X': ghosts=[(fr['A'],0.30),(fr['X'],0.0)]
            if k=='B' and i<6: 
                for g,al in [(fr['A'],0.18*(1-i/6)),(fr['X'],0.32*(1-i/6))]: bg.alpha_composite(ghost(g,al))
            if k=='X': bg.alpha_composite(ghost(fr['A'],0.3))
            bg.alpha_composite(fr[k]); out.append(bg.convert('RGB').resize((1600,660))); t+=1
    for fps,suf,mult in [(60,'60fps',1),(60,'slow',4)]:
        dd=f'/tmp/s_{name}_{suf}'; shutil.rmtree(dd,ignore_errors=True); os.makedirs(dd); n=0
        for f in out:
            for _ in range(mult): f.save(f'{dd}/{n:04d}.jpg',quality=90); n+=1
        subprocess.run(['ffmpeg','-y','-loglevel','error','-framerate','60','-i',f'{dd}/%04d.jpg','-c:v','libx264','-pix_fmt','yuv420p','-crf','20',f'{name}_{suf}.mp4'],check=True)
render(0,'LunarsAdvent_body_0moon'); render(3,'LunarsAdvent_body_3moon')
# strip of every frame in place
s=Image.new('RGBA',(CW,CH*2),(48,50,62,255))
for i,k in enumerate('FAXBSC'): s.alpha_composite(fr[k],(0,0)) if False else None
st=Image.new('RGB',(1200*4,495*3),(48,50,62))
for i,k in enumerate('IFAXBSCUDLR'):
    b=Image.new('RGBA',(CW,CH),(48,50,62,255)); b.alpha_composite(opp); b.alpha_composite(fr[k])
    t=b.convert('RGB').resize((1200,495)); ImageDraw.Draw(t).text((10,10),NAMES[k],fill=(255,255,0)); st.paste(t,((i%4)*1200,(i//4)*495))
st.resize((2400,742)).save('super_strip.jpg',quality=88)
