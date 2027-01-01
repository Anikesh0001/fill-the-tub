# Renders to web pictures: two rooms, and the tub at each water level with soft edges so it sits in the room without a seam.
import glob,re,os
from PIL import Image,ImageDraw,ImageFilter
O='/Users/anikesh/doeverything/.tools/tub3d/out/final';D=os.path.join(os.path.dirname(__file__),'../public/img')
CROP={'wide':(0.34122955799102783,0.7752010822296143,0.06777147948741913,0.45583295822143555),'tall':(0.08585316687822342,0.9092742800712585,0.18095961213111877,0.49154603481292725)};css=[]
for c,(W,H) in (('wide',(1920,1200)),('tall',(1080,1920))):
    Image.open(f'{O}/room-{c}-000.png').convert('RGB').save(f'{D}/room-{c}.webp',quality=82,method=6)
    l,r,b,t=CROP[c];x0,x1,y0,y1=int(l*W),int(r*W),int(b*H),int(t*H);tot=0
    for f in sorted(glob.glob(f'{O}/w-{c}-*.png')):
        im=Image.open(f).convert('RGB');w,h=im.size;m=Image.new('L',(w,h),0);ImageDraw.Draw(m).rectangle((9,9,w-10,h-10),fill=255);im.putalpha(m.filter(ImageFilter.GaussianBlur(4)));p=f'{D}/'+os.path.basename(f)[:-3]+'webp';im.save(p,quality=80,method=6);tot+=os.path.getsize(p)
    print(c,(w,h),(x1-x0,y1-y0),tot//1024,'KB for all levels');css.append((c,x0/W*100,(1-(y0+h)/H)*100,w/W*100,h/H*100))
for c,*v in css:print(c,' '.join(f'--{c}-{k}:{q:.4f}%;' for k,q in zip('ltwh',v)))
