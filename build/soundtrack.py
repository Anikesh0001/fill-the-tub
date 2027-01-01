# Gives the launch clip the same water sounds the site makes, timed from its log.
import json,math,random,wave,array,subprocess
random.seed(4);L=json.load(open('media/log.json'));R=44100;n=int((L[-1]['t']+.4)*R);S=array.array('f',bytes(4*n))
def blip(t,f,v):
    d=.03+14/f;i0=int(t*R);ph=0
    for i in range(int(d*R)):
        if i0+i>=n:break
        x=i/(d*R);ph+=2*math.pi*f*1.35**x/R;S[i0+i]+=math.sin(ph)*v*min(1,i/90)*(1e-3**x)
def pour(t,len_,rise):
    x=0
    while x<len_:blip(t+x,(420+700*x/len_ if rise else 380)*(1+random.random()*1.8),.05+random.random()*.1);x+=.008+random.random()*.014
t0=next(e['t'] for e in L if e['m']=='fill');pour(t0,1.5,True)
g=[0]*n;last=None
for a,b in zip(L,L[1:]):
    i0,i1=int(a['t']*R),int(b['t']*R);v=min(1,a['v']/3) if a['m'] not in('idle','ask','fill') else 0
    for i in range(i0,min(i1,n)):g[i]=v*v*.45
    if a['m']=='walk':
        if b['n']!=a['n']:                       # a soft footstep
            for i in range(3500):
                if i0+i<n:S[i0+i]+=math.sin(2*math.pi*72*i/R)*.28*math.exp(-i/700)
        if a['ml']-b['ml']>.05:blip(a['t']+random.random()*.02,700+random.random()*1500,.13);blip(a['t']+.02,900+random.random()*1200,.09)
e=next((x['t'] for x in L if x['m']=='there'),None);k=next((x['t'] for x in L if x['m']=='sent'),L[-1]['t']);pour(k-.75,1.5,False)
l=b1=s=0
for i in range(n):
    l=l*.86+(random.random()*2-1)*.14;s+=(g[i]-s)*.0008;b1+=(l-b1)*.25;S[i]+=(l-b1)*3*s
m=max(map(abs,S));w=wave.open('media/s.wav','wb');w.setnchannels(1);w.setsampwidth(2);w.setframerate(R);w.writeframes(array.array('h',(int(max(-1,min(1,x/m*.85))*32000) for x in S)).tobytes());w.close()
subprocess.run('ffmpeg -v error -y -i media/silent.mp4 -i media/s.wav -c:v copy -c:a aac -b:a 160k -shortest -movflags +faststart media/launch.mp4'.split(),check=True)
