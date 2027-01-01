# The light the glass bends: a real photographed bathroom (Poly Haven, CC0), stored as sqrt(light/6) so lamps stay bright.
import subprocess,array,sys
from PIL import Image
b=subprocess.run(['ffmpeg','-v','error','-i',sys.argv[1],'-f','rawvideo','-pix_fmt','gbrpf32le','-'],capture_output=True,check=True).stdout
a=array.array('f',b);n=1024*512;G,B,R=a[:n],a[n:2*n],a[2*n:]
e=float(sys.argv[3]) if len(sys.argv)>3 else 1
f=lambda c:bytes(min(255,int((min(6,max(0,x)*e)/6)**.5*255+.5)) for x in c)
Image.merge('RGB',[Image.frombytes('L',(1024,512),f(c)) for c in(R,G,B)]).save(sys.argv[2],quality=86)
