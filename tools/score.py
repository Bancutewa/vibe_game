"""Hầm Than · bespoke original score. All sound sources are equations or seeded noise.
Regenerate with Python + numpy/scipy & ffmpeg. No samples, networking or external instruments.
"""
import json, subprocess, wave
from pathlib import Path
from functools import lru_cache
import numpy as np
from scipy.signal import butter, sosfilt, iirpeak, lfilter

ROOT=Path(__file__).resolve().parents[1]/'dist/assets/audio'
ROOT.mkdir(parents=True,exist_ok=True)
SR=32000
rng=np.random.default_rng(422914)
pi=np.pi
def time(t):return np.arange(round(t*SR))/SR
def sin(x):return np.sin(x*(2*pi))
def filt(x,hz,kind='lowpass',order=2):return sosfilt(butter(order,hz,btype=kind,fs=SR,output='sos'),x)
def bell(x,f,q=1.3):return lfilter(*iirpeak(f,q,fs=SR),x)
def white(t):return rng.normal(0,.44,len(t))
def note(n):return 440*2**((n-69)/12)
def env(t,a=.003,r=.02):
 return np.minimum(t/a,1)*np.minimum((t[-1]-t)/r,1)
def noise(t,lo,hi):return filt(white(t),[lo,hi],'bandpass')
def amp(y):return y/(np.max(abs(y))+.00001)
def sweep(t,a,b,k):return sin(t*b+(a-b)/k*(1-np.exp(-t*k)))
def perc():
 t=time(.6);kick=np.tanh(1.78*sweep(t,245,49,44)*np.exp(-t*9)+noise(t,2400,6900)*np.exp(-t*168)*2.2)*env(t,.0005)
 t=time(.41); snare=(.97*sweep(t,325,182,77)*np.exp(-t*22)+.44*sin(337*t)*np.exp(-t*28)+2.3*noise(t,1550,9500)*np.exp(-t*13)+.3*noise(t,600,1800)*np.exp(-t*9))*env(t,.0008)
 snare=np.tanh(snare*1.65)
 t=time(.67);o=noise(t,5600,13700)+.36*noise(t,4800,6800)
 hihat=o*np.exp(-t*64)*env(t,.001);openhat=o*np.exp(-t*13)*env(t,.001)
 t=time(1.64);crash=(noise(t,6000,13900)+.5*noise(t,2700,5300)+.12*noise(t,670,3300))*np.exp(-t*2.9)*env(t,.006)
 t=time(.52);lowtom=(sweep(t,245,112,41)*np.exp(-t*10)+.66*noise(t,600,2600)*np.exp(-t*14))*env(t,.0005)
 return tuple(amp(x) for x in (kick,snare,hihat,openhat,crash,lowtom))
kick,snare,hat,openhat,crash,tom=perc()
@lru_cache(None)
def tone(kind,n,secs,v=0):
 d=.075 if kind in ('gtr','bass') else .48 if kind=='pad' else .24
 t=time(secs+d); f=note(n)*(1+v*.003)
 if kind=='pad':
  z=sum((sin(t*f*det)+.22*sin(2*t*f*det)+.1*sin(t*f*3*det)) for det in [.9965,1.004])
  z=z*(.8+.2*sin(t*.65+n*.017))*env(t,.18,d)
 elif kind=='keys':
  z=(sin(t*f+.08*sin(t*2.003*f)*np.exp(-t*6))+.34*sin(2.006*t*f)*np.exp(-t*3)+.15*sin(4.02*t*f)*np.exp(-t*6))*np.exp(-t*2.0)*env(t,.006,d)
 elif kind=='bass':
  phase=t*f+.008*(1-np.exp(-t*240))
  z=np.tanh((sin(phase)*1.27+.33*sin(phase*2.001)+.22*sin(phase*3)+.12*sin(5.0*phase))*1.6)
  z=z*np.exp(-t*.78)*env(t,.003,d)
 elif kind=='gtr':
  # Slightly detuned plucked power fifths, harmonics into a virtual saturation/cabinet stage.
  phase=f*t+.009*sin(t*4.6)+.05*(1-np.exp(-t*37))
  base=0
  for ratio,level in [(1,1),(1.4991,.72),(2.001,.39)]:
   p=phase*ratio+v*.105
   base+=level*(sin(p)+.46*sin(2*p)+.26*sin(3*p)+.21*sin(5*p)+.095*sin(7*p))
  base+=noise(t,1600,6800)*np.exp(-t*85)*2.5
  clipped=np.tanh(base*2.46)
  z=filt(clipped+bell(clipped,1250)*.60+bell(clipped,2420,2)*.4,[90,4700],'bandpass',3)
  z=z*(.53+.47*np.exp(-t*17))*np.exp(-t*(4.5 if secs<.21 else .83))*env(t,.002,d)
 elif kind=='lead':
  p=t*f+.086*sin(t*5.9)*np.minimum(1,t*4)-.12*(1-np.exp(-t*53))
  a=sum(sin(k*p)/k for k in range(1,8)); b=sum(sin(k*p*1.006+.033)/k for k in range(1,7))
  z=filt(np.tanh(1.7*(a+b*.65)),[270,4250],'bandpass')
  z=z*(.69+.31*np.exp(-t*17))*np.exp(-t*.92)*env(t,.009,d)
 elif kind=='pluck':
  p=t*f+.04*sin(t*2.006*f)*np.exp(-t*7)
  z=(sin(p)+.4*sin(2.01*p)+.16*sin(3.003*p))*np.exp(-t*7)*env(t,.004,d)
 return amp(z)
def place(bus,y,start,level,pan=0):
 # Repeat spill from sample releases across the end/start boundary.
 start=round(start*SR)%len(bus)
 mix=level*np.array([np.sqrt(.5-pan*.5),np.sqrt(.5+pan*.5)])
 b=min(len(y),len(bus)-start);bus[start:start+b]+=y[:b,None]*mix
 if b<len(y):bus[:len(y)-b]+=y[b:,None]*mix
def stereo_echo(x,d,g):
 y=x.copy()
 for i in range(1,5):y+=g**i*np.roll(x[:,::(-1 if i%2 else 1)],round(d*i*SR),axis=0)
 return y
def write_music(title,data):
 a=data.astype('<f4')
 subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','f32le','-ar',str(SR),'-ac','2','-i','-','-metadata','title='+title,'-metadata','artist=Hầm Than · Original Score','-codec:a','libmp3lame','-b:a','128k',str(ROOT/(title+'.mp3'))],input=a.tobytes(),check=True)
 print(title,round(len(a)/SR,3),'seconds',round(20*np.log10(np.sqrt(np.mean(a**2))),2),'RMS dBFS',flush=True)
def track(name,tempo,roots,mel):
 menu=name=='ember';boss=name=='eclipse'
 beat=60/tempo; bar=4*beat
 N=round(len(roots)*bar*SR)
 drum,bass,air,strings,top=[np.zeros((N,2),np.float32) for _ in range(5)]
 duck=np.ones(N)
 def add(bus,kind,n,pos,length,volume,pan=0,v=0):place(bus,tone(kind,n,round(length*beat,4),v),pos,volume,pan)
 for j,r in enumerate(roots):
  z=bar*j
  triad={38:[50,57,65],34:[46,53,62],36:[48,55,64],33:[45,52,61],31:[43,50,58],41:[53,57,60]}[r]
  for h,n in enumerate(triad):add(air,'pad',n,z,4,.23 if menu else .139,(h-1)*.73)
  if menu:
   add(bass,'bass',r-12,z,2.9,.32)
   add(bass,'bass',r,z+beat*3,1,.13)
   for m,k in enumerate([0,1,2,1,2,1,0,1]):add(air,'pluck',triad[k]+12,z+beat*.5*m,.4,.16 if m%2==0 else .09,(-1)**m*.6)
   if j>=4:
    for k in [0,2.75]:place(drum,kick,z+k*beat,.39)
    place(drum,snare,z+beat*2,.20)
    for m in range(8): place(drum,hat,z+m*.5*beat,.106,-.42)
   if j%4==0:place(drum,crash,z,.138,.40)
  else:
   if not j%4:place(drum,crash,z,.45,.32)
   kn=([0,3,6,8,11,14],[0,2,5,8,10,13],[0,3,6,7,10,14],[0,3,6,10,11,13,15])[j%4]
   if boss:kn=([0,2,3,6,8,10,11,14],[0,1,3,6,7,8,11,14,15])[j%2]
   for k in kn:
    st=z+k*.25*beat;place(drum,kick,st,.90 if k%2==0 else .73)
    head=round(st*SR); ii=np.arange(round(.136*SR));ix=(ii+head)%N
    duck[ix]=np.minimum(duck[ix],1-.42*np.exp(-ii/(SR*.060)))
   for m in [4,12]:
    place(drum,snare,z+m*.25*beat,.74)
    if boss or j%4==3:place(drum,snare,z+(m-.5)*.25*beat,.15)
   for m in range(8):
    place(drum,openhat if m in (3,7) else hat,z+m*.5*beat,.26 if m%2 else .18,-.31)
   if j%4==3:
    for k in [12,13,14,15]:
     place(drum,tom if k>13 else snare,z+k*.25*beat,.46 if k%2 else .34,(k-13.5)*.26)
   riff=([(0,2,0),(3,1,0),(4,2,0),(6,1,7),(8,2,0),(11,1,0),(12,2,5),(14,2,3)],
         [(0,3,0),(3,1,0),(5,1,0),(6,2,0),(8,3,0),(11,1,7),(13,3,0)],
         [(0,2,0),(2,1,0),(4,1,0),(6,2,0),(8,1,0),(10,2,7),(12,3,0)],
         [(0,3,0),(3,1,7),(4,3,0),(8,3,0),(11,1,0),(13,2,0),(15,1,0)])[j%4]
   if j%8 in [4,5,6]:riff=[(0,5,0),(6,1,0),(8,5,0),(14,2,7)]
   for k,d,m in riff:
    when=z+beat*k*.25
    for side in [-1,1]:add(strings,'gtr',r+m,when+(.01 if side==1 else 0),d*.218,.42 if k%4==0 else .34,side*.82,side)
    add(bass,'bass',r-12+(m if m==7 else 0),when,d*.24,.51)
   if j%4 in [1,2] or boss:
    for m,k in enumerate([0,1,2,1,2,1,0,1]):
     add(air,'pluck',triad[k]+12,z+m*beat*.5,.34,.112,(-1)**m*.56)
  for t,n,d in mel[j%len(mel)]:
   add(top,'keys' if menu else 'lead',n,z+t*beat,d,.33 if menu else .31,.09)
   if (not menu and (boss or j>=8)) or (menu and j>=8):
    add(top,'keys' if menu else 'lead',n-12,z+t*beat+.012,d,.158,-.31,-1)
 layer=(stereo_echo(air,beat*.75,.37)+stereo_echo(top,beat*.75,.27)+strings+bass)*duck[:,None]
 combined=drum+layer
 # Single musical-loop gain computed offline. Gentle saturation, no clipping.
 output=np.tanh(combined*(.202 if menu else .185)/(np.sqrt(np.mean(combined**2))+.00001))*.84
 write_music(name,output)
# D minor with a raised leading tone over the A chord. Each tuple = beat, MIDI note, duration.
theme=[
 [(0,74,1.12),(1.5,77,.36),(2,76,.8),(3,74,.45),(3.5,69,.4)],
 [(0,70,1.3),(1.75,74,.5),(2.5,77,1.1)],
 [(0,79,.67),(.75,77,.48),(1.5,76,.32),(2,72,1.4)],
 [(.5,73,.45),(1,76,.5),(2,81,1.15),(3.5,79,.34)],
 [(0,77,1.48),(1.5,74,.36),(2,70,1.1),(3.5,72,.32)],
 [(0,76,.8),(1,79,.45),(1.5,77,.42),(2,76,.36),(2.75,72,.8)],
 [(0,74,1.4),(1.5,69,.33),(2.5,74,.5),(3,77,.48)],
 [(0,76,.7),(.75,73,.4),(1.5,69,1.1),(3,69,.25),(3.5,73,.25)]
]
lobby=[
 [(0,69,1.45),(2,65,1.2),(3.5,62,.46)],[(0,65,1.6),(2.5,70,.46),(3,69,.61)],
 [(0,67,1.25),(1.5,64,1.3)],[(1,61,.6),(2,64,1.4)],[(0,62,1.4),(1.5,65,.58),(2.5,70,1.1)],
 [(0,67,1.5),(2,72,1.14),(3.5,70,.28)],[(0,69,1.75),(2.5,65,1.01)],[(1,64,1.06),(2.5,61,.65)]]
counter=[
 [(0,74,.33),(.5,74,.33),(1,77,.74),(2.25,81,.42),(3,79,.31),(3.5,77,.27)],
 [(0,82,.8),(1,81,.32),(1.5,77,.48),(2.25,74,1.2)],
 [(0,72,.39),(.75,76,.56),(1.5,79,.38),(2,84,.84),(3,79,.69)],
 [(0,81,.7),(1,76,.33),(1.5,73,.41),(2.5,69,.45),(3,73,.66)],
 [(0,74,.75),(1,77,.41),(1.5,82,.41),(2,81,.52),(2.75,77,.9)],
 [(0,79,.74),(.75,76,.56),(1.5,72,.3),(2,76,.42),(2.5,79,.41),(3,84,.72)],
 [(0,81,.71),(1,77,.63),(2,74,.29),(2.5,69,.37),(3.5,74,.32)],
 [(0,76,1.2),(1.5,73,.36),(2,69,.33),(2.5,73,.31),(3,76,.31),(3.5,81,.3)]]
if __name__=='__main__':
 track('ember',100,[38,34,36,33,34,36,38,33]*2,lobby)
 track('overdrive',150,[38,34,36,33,34,36,38,33]*2,theme)
 track('eclipse',160,[38,34,36,33,34,36,38,33]*2,counter)

def make_sprite():
 global rng
 rng=np.random.default_rng(422914)
 perc()  # retain the exact original noise stream regardless of track generation
 # Keep in one lossless, precisely-spaced mono file to prevent decode and fetch churn.
 out=[];cues={};offset=0
 def push(tag,x,vol):
  nonlocal offset
  y=amp(np.tanh(x*1.2))*vol
  cues[tag]=[round(offset/SR,5),round(len(y)/SR,5)]
  out.extend((y,np.zeros(int(SR*.058))))
  offset+=len(y)+int(SR*.058)
 t=time(.31)
 for name,top,finish in [('slash',2100,390),('launch',325,1490)]:
  sw=sin(top*t+(finish-top)*t*t/.62)
  a=noise(t,1200,9800)*.74+sw*.085+.088*sin(t*2769)*np.exp(-t*10)
  push(name,a*env(t,.017,.17)*np.exp(-t*7),.65)
 t=time(.42);push('slam',(1.12*sweep(t,251,57,41)+1.31*noise(t,300,4300))*np.exp(-t*10)*env(t,.002,.05),.84)
 t=time(.19);push('shot',(sweep(t,1270,237,55)*.64+noise(t,1000,7700)*1.38+.4*sweep(t,165,98,60))*np.exp(-t*20)*env(t,.001,.04),.75)
 t=time(.46);push('charge',(.45*sin(270*t+370*t*t)+.20*sin(405*t+555*t*t)+.19*sin(t*660))*env(t,.08,.16),.41)
 t=time(.17);push('impact',(.71*sweep(t,415,78,87)+noise(t,530,6700)*1.65)*np.exp(-t*24)*env(t,.001,.03),.70)
 t=time(.30);push('dash',(noise(t,250,3800)+.30*sweep(t,272,48,11))*env(t,.025,.18)*np.exp(-t*8),.46)
 t=time(.21);push('swap',(.14*sin(984*t)+.13*sin(1480*t)+.50*noise(t,2100,9000))*env(t,.001,.14)*np.exp(-t*14),.52)
 t=time(.32);push('spawn',(.30*sin(160*t+380*t*t)+.18*sin(320*t+760*t*t)+.38*noise(t,255,3200))*env(t,.14,.18),.36)
 t=time(.25);push('warning',(.31*sin(t*739.99)+.16*sin(t*987.77))*env(t,.004,.15)**2,.47)
 t=time(.36);push('hurt',(.81*sweep(t,166,61,17)+.5*sweep(t,247,99,17)+.81*noise(t,110,1600))*np.exp(-t*10)*env(t,.003,.07),.75)
 y=np.zeros(round(1.5*SR))
 for j,n in enumerate((62,69,74,77,81,86)):
  z=tone('keys',n,1.18-j*.092)
  start=int(.09*SR*j);y[start:start+len(z)]+=z*.77
 push('clear',y,.60)
 # Distinct fantasy armory signatures, with quiet tails under the shared impact cue.
 t=time(.28)
 rings=sum(sin(f*t)*np.exp(-t*d) for f,d in [(1139,19),(1853,25),(2733,32)])
 links=sum(env(t,.001,.16)*np.exp(-abs(t-i)*145) for i in (.018,.048,.095,.139))
 push('chain',(.28*rings+.56*noise(t,1600,8000)*links+.18*sweep(t,750,255,18))*env(t,.006,.07),.48)
 t=time(.48)
 r=sweep(t,1460,186,12)+.32*sweep(t,2248,435,10)
 push('pull',(.47*r+.36*noise(t,620,3100))*(.86+.14*sin(t*34))*env(t,.018,.22)*np.exp(-t*4),.60)
 t=time(.21)
 push('fist',(.72*sweep(t,238,61,39)+.62*noise(t,320,3300))*env(t,.002,.066)*np.exp(-t*19),.58)
 t=time(.47)
 boom=sweep(t,184,44,21)+.43*sweep(t,282,88,12)
 push('burst',(1.1*boom+1.07*noise(t,340,4800)*np.exp(-t*9))*env(t,.003,.11)*np.exp(-t*7),.72)
 # Stage-specific overtones: air slicing into a high, sustained metallic arc,
 # detuned split pulse, whirling links and a thick short bass wall, respectively.
 def echo(x,delays):
  y=x.copy()
  for sec,g in delays:
   d=round(SR*sec);y[d:]+=g*x[:-d]
  return y
 t=time(.49)
 arc=(sweep(t,520,138,16)+noise(t,310,2090)*1.5)*np.exp(-t*12)
 edge=sum(.19*sin(f*t)*np.exp(-t*6) for f in [1174.66,1760,2351])
 push('arc',echo((arc+edge)*env(t,.008,.1),[(.084,.32),(.15,.16)]),.53)
 t=time(.36)
 rail=(sweep(t,1850,170,44)+sweep(t,1880,90,30)*.81+1.4*noise(t,2300,9200))
 push('rail',echo(rail*np.exp(-t*21)*env(t,.001,.04),[(.042,.55),(.125,.22)]),.53)
 t=time(.52)
 shh=noise(t,400,6100)*(.55+.44*sin(t*9.6))
 metal=sum(sin(t*f)*np.exp(-t*15) for f in (349,723,1460,1933))
 push('reap',echo((metal*.24+shh*np.exp(-t*6))*env(t,.009,.11),[(.06,.5),(.16,.33)]),.53)
 t=time(.41)
 crack=sweep(t,242,62,18)+.54*sweep(t,370,118,36)+.62*noise(t,90,680)
 push('quake',crack*np.exp(-t*9)*env(t,.006,.12),.63)
 t=time(.39)
 clang=sum(sin(t*f)*np.exp(-t*d) for f,d in [(722,11),(1003,16),(1802,10),(3307,19)])
 push('blocked',(clang*.25+noise(t,2400,8900)*np.exp(-t*37))*env(t,.001,.1),.49)
 t=time(.62)
 shards=np.zeros_like(t)
 for j in range(12):
  r=time(.24);k=int((j/13)**1.8*SR*.35)
  shards[k:k+len(r)]+=sin(r*rng.uniform(1100,5500))*np.exp(-r*24)*env(r,.001,.05)*(.6-j*.032)
 push('shattered',shards+(sweep(t,340,93,32)+noise(t,1250,8100))*np.exp(-t*12)*env(t,.002,.1),.62)
 t=time(.58)
 ash=(noise(t,350,3400)*1.75+sweep(t,230,55,10)+.3*sweep(t,970,110,9))
 push('defeat',ash*env(t,.021,.19)*np.exp(-t*6),.5)
 t=time(.13)
 scuff=(noise(t,1800,6200)*.94+noise(t,170,910)*1.53+.42*sweep(t,230,90,75))*env(t,.002,.045)*np.exp(-t*40)
 push('step',echo(scuff,[(.039,.42)]),.27)
 t=time(.27)
 push('hop',(sweep(t,101,529,11)*.29+noise(t,410,3730))*np.exp(-t*9)*env(t,.011,.13),.39)
 t=time(.29)
 thump=(sweep(t,172,72,33)*.82+noise(t,330,2300)*1.41)*np.exp(-t*26)*env(t,.004,.098)
 push('land',echo(thump,[(.049,.67),(.102,.19)]),.53)
 t=time(.38)
 sparkle=(sin(t*880)+.39*sin(t*1762))*np.exp(-t*14)*env(t,.003,.15)
 push('ember',sparkle+np.roll((sin(t*1174.66)+.29*sin(t*2357))*np.exp(-t*16)*env(t,.003,.15),int(.058*SR)),.34)
 t=time(.98)
 iron=(noise(t,110,1280)*1.8+.74*sweep(t,99,66,3))*(.74+.26*sin(t*23))*env(t,.015,.53)
 toll=sum(sin(t*f)*np.exp(-t*3.4) for f in [146.83,293.67,440,586,1033])
 push('gate',iron+.54*toll*env(t,.013,.29),.52)
 t=time(.1)
 push('ui',(.5*sin(t*880)+.29*sin(t*1320)+.8*noise(t,1520,6600))*np.exp(-t*43)*env(t,.002,.053),.23)
 t=time(1.44)
 lose=(sin(t*73.415)+.63*sin(t*110)+.46*sin(t*155.56)+sweep(t,364,36,5))*env(t,.009,.29)
 push('loss',lose*np.exp(-t*2.25)+noise(t,144,1710)*np.exp(-t*6)*env(t,.002,.05),.5)
 t=time(1.09)
 flux=sin(146*t+218*t*t)+.36*sin(291*t+439*t*t)+.47*noise(t,700,4500)
 push('focus',flux*(.78+.22*sin(t*6+10*t*t))*env(t,.54,.14),.26)
 t=time(.29)
 push('ready',(sin(1174*t)+sin(880*t))*env(t,.005,.11)*np.exp(-t*8),.22)
 # Periodic six-second cave draft with an exact D drone. Cyclic filter warmup.
 t=time(6)
 floor=filt(np.tile(white(t),2),[64,360],'bandpass')[-len(t):]
 draft=filt(np.tile(white(t),2),[540,2130],'bandpass')[-len(t):]
 bed=(floor+draft*.13+.039*sin(t*73.5)+.009*sin(t*147))*(.73+.18*sin(t/3)+.08*sin(t/1.2))
 push('draft',bed,.32)
 # Sigils are call signs, not the strikes themselves: leave room for the beat FX.
 for big in [False,True]:
  t=time(.705 if big else .39)
  for w in ['sword','gun','chain','fist']:
   if w=='sword':
    # Glassy fifths spiral up into a shimmer, or fold back down.
    air=noise(t,750,5700)*np.exp(-t*13)
    draw=sweep(t,230,1174,16) if big else sweep(t,1720,294,21)
    harmonics=sum(sin(t*f) for f in ([587,880,1175] if big else [440,880]))
    z=air+.46*draw*np.exp(-t*11)+.19*harmonics*np.exp(-t*5)
   elif w=='gun':
    # Three pitched light pulses above a filtered electrical fizz.
    z=noise(t,720,5600)*np.exp(-t*9)
    for i,f in enumerate([294,440,698,880] if big else [1175,880,587]):
     u=np.maximum(t-i*(.058 if big else .044),0)
     z+=sweep(u,2.3*f,f,74)*np.exp(-u*15)*np.minimum(1,u*870)
   elif w=='chain':
    # Inharmonic chimes, speeding up then decaying into a metallic wash.
    z=.38*sweep(t,1660,220,13)*np.exp(-t*10)
    for i,dt in enumerate([0,.087,.151,.195,.223] if big else [0,.037,.11]):
     u=np.maximum(t-dt,0);f=(329 if big else 492)*(1+.23*i)
     z+=(.23*sum(sin(u*f*r) for r in [1,2.37,3.84])+noise(t,2000,9600))*np.minimum(1,u*900)*np.exp(-u*15)
   else:
    # Paired body hits plus a low, gritty skin resonance.
    z=.76*noise(t,220,1280)*np.exp(-t*11)
    for dt,f in ([(0,98),(.115,55)] if big else [(0,71),(.074,126)]):
     u=np.maximum(t-dt,0)
     z+=np.tanh(1.7*sweep(u,390,f,33))*np.exp(-u*13)
   if big:
    z+=.50*sweep(t,198,73,23)*np.exp(-t*7)
    z=echo(z,[(.122,.24),(.218,.14)])
   push(('signature_' if big else 'reverse_')+w,z*env(t,.003,.13 if big else .067),.62 if big else .49)
 # Wet stone: a periodic, soft hiss, sparse drops and a distant roll. Different
 # loop length from the draft so their relative phase changes continuously.
 t=time(4.25)
 def cyclic(lo,hi):return filt(np.tile(white(t),2),[lo,hi],'bandpass')[-len(t):]
 rain=.32*cyclic(1900,8100)+.32*cyclic(600,1700)
 rain+=cyclic(47,154)*3.7*(.42+.28*sin(t/4.25)+.2*sin(3*t/4.25))
 for j in range(59):
  u=time(.04);f=rng.uniform(680,2600);start=int(rng.uniform(0,4.20)*SR)
  rain[start:start+len(u)]+=rng.uniform(.08,.42)*sweep(u,f,f*1.58,85)*np.exp(-u*130)*env(u,.0008,.01)
 push('rain',rain,.32)
 # Blood seal: air movement, an upward rake and a horizontal sweep have
 # different attack envelopes so a player can tell them apart without VFX.
 t=time(.31)
 lift=.77*noise(t,890,7100)*np.exp(-t*11)+.22*sweep(t,230,1175,13)*np.exp(-t*8)
 push('airHop',echo(lift*env(t,.003,.085),[(.05,.41)]),.47)
 t=time(.34)
 rake=.7*sweep(t,122,806,9)+.18*sweep(t,788,2349,14)+noise(t,740,5500)
 push('lift',rake*env(t,.007,.10)*np.exp(-t*9),.61)
 t=time(.29)
 push('sweep',(noise(t,340,3160)*1.15+sweep(t,570,97,33)*.54+noise(t,2700,8800)*.34)*env(t,.01,.09)*np.exp(-t*8),.62)
 t=time(.19)
 snap=noise(t,1060,7600)+.41*sweep(t,1190,396,67)+.61*sweep(t,276,86,51)
 push('cancel',echo(snap*env(t,.001,.08)*np.exp(-t*28),[(.033,.73)]),.55)
 t=time(.18)
 u=np.maximum(0,t-.067)
 push('denied',(.63*sin(t*311)*np.exp(-t*32)+sin(u*196)*np.exp(-u*24)+noise(t,270,1170)*np.exp(-t*40))*env(t,.002,.04),.36)
 t=time(.22)
 punch=(sweep(t,459,69,72)+.63*sweep(t,228,127,50)+noise(t,450,8900)*1.8)*np.exp(-t*23)
 push('contact',echo(punch*env(t,.001,.069),[(.032,.37)]),.74)
 # Three phrase shapes: U quick falling grace note; I sustained rising fifth;
 # O broken minor arpeggio and a low seal. Timbres match each family.
 for tag,length,notes,peak in [('free',.24,[(0,74),(.043,69)],.5),
      ('mana',.41,[(0,62),(.072,69),(.137,74)],.56),
      ('combo',.54,[(0,62),(.042,65),(.088,69),(.16,74)],.64)]:
  t=time(length)
  for weapon in ('sword','gun','chain','fist'):
   x=np.zeros_like(t)
   for i,(delay,n) in enumerate(notes):
    u=np.maximum(0,t-delay)
    f=note(n)
    if weapon=='sword':
     z=.54*sin(f*u)+.27*sin(f*2.004*u)+.14*sin(f*3.02*u)+noise(t,1600,7100)*np.exp(-u*18)
    elif weapon=='gun':
     z=sweep(u,3.4*f,f,104)*.73+.31*sweep(u,5*f,f*2,119)+noise(t,1200,9100)*.94*np.exp(-u*45)
    elif weapon=='chain':
     z=sum(.25*sin(f*r*u) for r in (1,1.62,2.57,4.67))+noise(t,3500,8400)*np.exp(-u*24)
    else:
     z=.73*np.tanh(1.54*sweep(u,f*1.6,f*.24,58))+.52*noise(t,240,2140)+.26*sin(f*u*.5)
    x+=z*np.exp(-u*(12 if tag=='free' or weapon=='gun' else 8))*np.minimum(1,u*855)
   if tag=='combo':
    x+=.74*sweep(t,248,62,21)*np.exp(-t*7)
   elif tag=='mana':
    x+=.29*sweep(t,211,880,9)*np.exp(-t*5)
   push(tag+'_'+weapon,x*env(t,.001,.078),peak)
 joined=np.concatenate(out)
 with wave.open(str(ROOT/'cues.wav'),'wb') as snd:
  snd.setnchannels(1);snd.setsampwidth(2);snd.setframerate(SR)
  snd.writeframes((joined*32767).astype('<i2').tobytes())
 (ROOT/'cues.json').write_text(json.dumps(cues,separators=(',',':')))
 print(cues)

if __name__=='__main__':
 from anime_cues import extend
 make_sprite()
 extend(ROOT)
