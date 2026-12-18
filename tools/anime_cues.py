"""Original six spell cues; no recorded samples. Append to the preserved PCM sprite."""
import json, math, random, sys, wave
from array import array
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / 'dist/assets/audio'
TAU = math.tau
S = lambda x: math.sin(TAU*x)
NAMES = ('beam', 'pillar', 'vortex')
SETTINGS = ((.10,.39, .48,.77), (.115,.44, .46,.74), (.13,.43, .48,.76))

def sample(family, charge, t, length, noise, air):
    z=t/length
    if charge:
        ramp=min(1,t/.011)*min(1,(length-t)/.025)
        if family==0:
            tone=.72*S(190*t+1760*t*t)+.24*S(401*t+2900*t*t)+.11*S(839*t+3800*t*t)
        elif family==1:
            tone=.69*S(106*t+1880*t*t)+.23*S(550*t+2800*t*t)+.09*S(1120*t+710*t*t)
        else:
            tone=(.74*S(249*t-510*t*t)+.27*S(540*t-1410*t*t))*(.75+.23*S(23*t))
        return ramp*(tone*(.27+z*.65)+air*.15)
    # Short pressure impulse followed by a separate family-specific tail.
    drive=math.exp(-t*17)
    weight=.61*S(52*t+127*(1-math.exp(-t*23))/23)*math.exp(-t*13)
    if family==0:
        body=(.67*S(180*t+190*(1-math.exp(-t*8))/8)+.29*S(527*t-170*t*t))*math.exp(-t*5.8)
        sound=body*(.80+.18*S(t*32))+weight+drive*air*2.8+noise*.13*math.exp(-t*8)
    elif family==1:
        body=(.58*S(t*440+83*t*t)+.32*S(t*667+290*t*t))*math.exp(-t*7)
        sound=body+weight+drive*air*2.4+.25*S(t*1144)*math.exp(-t*21)
    else:
        body=(.65*S(t*151+71*(1-math.exp(-t*11))/11)+.28*S(t*243))*math.exp(-t*7)
        sound=body*(.62+.37*S(t*19))+1.4*weight+drive*air*1.7+noise*.18*math.exp(-t*10)
    return sound*min(1,t/.003)*min(1,(length-t)/.065)

def extend(root=ROOT):
    mp=root/'cues.json'; wp=root/'cues.wav'
    cue=json.loads(mp.read_text())
    cue={k:v for k,v in cue.items() if not k.startswith('anime_')}
    with wave.open(str(wp),'rb') as src:
        par=src.getparams()
        assert par.sampwidth==2 and par.nchannels==1
        sr=par.framerate
        end=round(max(a+b for a,b in cue.values())*sr)+int(.058*sr)
        pcm=src.readframes(end); assert len(pcm)==end*2
    chunks=[pcm]; offset=end
    for j,name in enumerate(NAMES):
        prep,hit,pre_peak,post_peak=SETTINGS[j]
        for charge,length,peak in ((True,prep,pre_peak),(False,hit,post_peak)):
            rng=random.Random(8104+100*j+int(charge)); lp=0; samples=[]
            for k in range(round(length*sr)):
                n=rng.uniform(-1,1)
                lp+=(n-lp)*.14
                samples.append(math.tanh(sample(j,charge,k/sr,length,n,lp)))
            top=max(abs(v) for v in samples)
            clip=array('h',(round(v/top*peak*32767) for v in samples))
            if sys.byteorder!='little':clip.byteswap()
            tag='anime_'+('charge_' if charge else 'release_')+name
            cue[tag]=[round(offset/sr,5),round(len(clip)/sr,5)]
            pad=int(sr*.058)
            chunks.extend((clip.tobytes(),bytes(pad*2)))
            offset+=len(clip)+pad
    with wave.open(str(wp),'wb') as out:
        out.setparams(par)
        out.writeframes(b''.join(chunks))
    mp.write_text(json.dumps(cue,separators=(',',':')))

if __name__=='__main__':extend()
