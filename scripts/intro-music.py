"""開場配樂試作：120 BPM、C 大調、31 小節（62 秒）。全部用程式合成，沒有用到別人的取樣。用法：python3 music.py out.wav"""
import numpy as np,sys,wave
SR=44100;BPM=120;B=60/BPM;N=int(SR*64);rng=np.random.default_rng(7)
L=np.zeros(N);R=np.zeros(N)
def hz(m):return 440*2**((m-69)/12)
def put(x,t,g=1,pan=0):
    i=int(t*SR);
    if i>=N:return
    x=x[:N-i].copy();k=min(int(.012*SR),len(x)//4);x[-k:]*=np.linspace(1,0,k);x[:44]*=np.linspace(0,1,44)[:len(x)]  # 頭尾收乾淨，不然每個音都會「啪」一下
    L[i:i+len(x)]+=x*g*np.cos((pan+1)*np.pi/4);R[i:i+len(x)]+=x*g*np.sin((pan+1)*np.pi/4)
from functools import lru_cache
@lru_cache(None)
def pluck(m,d=.9,bright=.5):
    # Karplus-Strong 撥弦，當烏克麗麗
    f=hz(m);p=SR/f-.5;P=int(p);n=int(d*SR);buf=rng.uniform(-1,1,P)
    n2=int(n*1.02)+P
    k=np.ones(5)/5;buf=np.convolve(np.r_[buf,buf],k,'same')[:P]*(1-bright)+buf*bright;buf-=buf.mean()  # 去掉直流，弦停下來才不會跳一格
    out=np.zeros(n2);out[:P]=buf
    for s in range(P,n2,P):
        e=min(s+P,n2);a=out[s-P:e-P];b=np.r_[out[s-P-1] if s-P>0 else 0,a[:-1]];out[s:e]=.996*(.5*a+.5*b)
    r=(P+.5)*f/SR;out=np.interp(np.arange(n)*r,np.arange(n2),out)  # 補足小數週期，音才準
    out*=np.minimum(1,np.linspace(n/SR/.06,0,n));return out/np.abs(out).max()
@lru_cache(None)
def glock(m,d=1.3):
    t=np.arange(int(d*SR))/SR;f=hz(m);return (np.sin(2*np.pi*f*t)*np.exp(-t*4.5)+.35*np.sin(2*np.pi*f*2.76*t)*np.exp(-t*11)+.12*np.sin(2*np.pi*f*5.4*t)*np.exp(-t*22))
@lru_cache(None)
def whistle(m,d):
    n=int(d*SR);t=np.arange(n)/SR;vib=.006*np.sin(2*np.pi*5.5*t)*np.clip(t/.15,0,1);gl=-.03*np.exp(-t*30)
    ph=2*np.pi*np.cumsum(hz(m)*(1+vib+gl))/SR;env=np.minimum(1,t/.03)*np.minimum(1,(d-t)/.06)
    return (np.sin(ph)+.08*np.sin(2*ph)+.02*rng.normal(size=n))*env
@lru_cache(None)
def bass(m,d=.42):
    t=np.arange(int(d*SR))/SR;f=hz(m);return (np.sin(2*np.pi*f*t)+.3*np.sin(4*np.pi*f*t))*np.minimum(1,t/.006)*np.exp(-t*5)*np.minimum(1,(d-t)/.03)
def hp(x,k=1):
    for _ in range(k):x=np.diff(x,prepend=0)
    return x
def clap():
    t=np.arange(int(.18*SR))/SR;e=sum(np.where(t>=o,np.exp(-(t-o)*(60 if o<.02 else 28)),0) for o in(0,.011,.022));x=hp(rng.normal(size=len(t)))*e;return x/np.abs(x).max()
def shake():
    t=np.arange(int(.06*SR))/SR;x=hp(rng.normal(size=len(t)),2)*np.exp(-t*70)*np.minimum(1,t/.008);return x/np.abs(x).max()
def kick():
    t=np.arange(int(.22*SR))/SR;return np.sin(2*np.pi*(50*t+22*(1-np.exp(-t*30))/1.0*.12*8/8))*np.exp(-t*16)
def stamp():
    t=np.arange(int(.3*SR))/SR;return np.sin(2*np.pi*(70*t))*np.exp(-t*18)+.5*np.convolve(rng.normal(size=len(t)),np.ones(12)/12,'same')*np.exp(-t*40)
def shutter():
    x=np.zeros(int(.16*SR));
    for o in(0,.07):
        i=int(o*SR);n=int(.03*SR);x[i:i+n]+=hp(rng.normal(size=n))*np.exp(-np.arange(n)/SR*150)
    return x/np.abs(x).max()
def whoosh(d=.5):
    n=int(d*SR);t=np.linspace(0,1,n);x=np.convolve(rng.normal(size=n),np.ones(9)/9,'same');return x*np.sin(np.pi*t)**2
CH={'C':(67,60,64,72),'G':(67,62,67,71),'Am':(69,60,64,69),'F':(69,60,65,69),'Dm':(69,62,65,69),'E7':(68,62,64,71)}
RT={'C':48,'G':43,'Am':45,'F':41,'Dm':50,'E7':40}
prog=['C','C','F','G']+['C','G','Am','F']*2+['C','E7','Am','F']+['C','G','Am','F']+['Dm','G','C']+['F','C','G','Am','F']+['C','G','C']  # 31 小節
# 旋律：(拍, 音, 長度拍)
M1=[(0,79,.5),(.5,76,.5),(1,79,1),(2.5,81,.5),(3,79,1)];M2=[(0,74,.5),(.5,76,.5),(1,79,1),(2.5,76,.5),(3,74,1)]
M3=[(0,72,.5),(.5,76,.5),(1,81,1),(2.5,79,.5),(3,76,1)];M4=[(0,77,.5),(.5,76,.5),(1,72,1),(2,74,.5),(2.5,76,.5),(3,74,1)]
def strum(c,t,up=False,g=1):
    ns=CH[c][::-1] if up else CH[c]
    for i,m in enumerate(ns):put(pluck(m,.9),t+i*.011,.16*g,-.25+.1*i)
for b,c in enumerate(prog):
    T=b*4*B;last=b==30
    if b<2:   # 開頭：只有零星撥弦，有點迷路
        for q,i in((0,1),(1.5,2),(2,3),(3.5,0)):put(pluck(CH[c][i],1.2),T+q*B,.3,-.1)
        if b==1:put(whoosh(.9),T+3*B,.25)
        continue
    if last:
        strum(c,T,g=1.5);put(bass(RT[c]-0,1.2),T,.5)
        for i,m in enumerate((84,88,91,96)):put(glock(m,2),T+i*.07,.16,.2)
        continue
    for q,u,g in((0,0,1),(1,0,.8),(1.5,1,.6),(2.5,1,.7),(3,0,.85),(3.5,1,.6)):strum(c,T+(q+(.04 if q%1 else 0))*B,bool(u),g)
    put(bass(RT[c]),T,.42);put(bass(RT[c]+7),T+2*B,.34)
    if b>=4:
        for q in(0,2):put(kick(),T+q*B,.3)
        for q in range(8):put(shake(),T+q*B/2,.05 if q%2==0 else .09,.45)
    if 4<=b and b not in(14,):
        for q in(1,3):put(clap(),T+q*B,.17,.1)
    mel=[M1,M2,M3,M4][(b-4)%4] if b>=4 else None
    if b in(12,13,14,15):   # 旅途中：下雨、夜車，改用鐘琴，輕一點
        for q,i in((0,3),(1,2),(2,3),(3,1)):put(glock(CH[c][i]+12),T+q*B,.13,.3)
    elif mel:
        for q,m,d in mel:put(whistle(m+ (0),d*B*.95),T+q*B,.13,.05)
        if b>=16:
            for q,m,d in mel[::2]:put(glock(m+12),T+q*B,.06,.35)
    if b in(2,3):
        for q,i in((0,1),(1,2),(2,3),(3,2)):put(glock(CH[c][i]+12),T+q*B,.12,.3)
# 對畫面的音效（秒）
for t in(4,8,14,20,24,28,32,40,46,52,56):put(whoosh(.45),t-.25,.16)
for t in(8.45,8.87,9.29,9.71,10.13):put(glock(91),t,.07,-.3)   # 五個泡泡
for t,m in((14.5,84),(15.1,88),(15.8,91)):put(glock(m),t,.1,-.2)  # 三站
for i in range(6):put(glock((88,91,93,96,98,100)[i],.6),21.2+i*.2,.05,.2)  # 愛心
put(glock(96),29.6,.12,.3)  # 綠燈
put(shutter(),33,.35);put(glock(100),38.55,.12,.2);put(glock(103),38.8,.12,.3)
for i in range(4):put(glock((88,91,93,96)[i],.6),34.85+i*.25,.07,.2)  # 菜單備註
put(glock(96),26.5,.12);put(stamp(),43,.6)
for i in range(6):put(stamp(),46.95+i*.45,.22)  # 六張貼紙貼上去
for i,m in enumerate((88,93,100)):put(glock(m,.8),50.1+i*.09,.09,.2)  # 升金框
for t in(53.35,54.5):put(glock(93,.7),t,.08,-.2);put(glock(100,.7),t+.1,.08,.2)  # 換裝
# 一點點空間感
for X in(L,R):
    d=np.zeros(N)
    for ms,g in((37,.13),(61,.09),(97,.06)):k=int(ms*SR/1000);d[k:]+=X[:-k]*g
    X+=d
S=np.stack([L,R],1);S[int(62.6*SR):]*=np.linspace(1,0,N-int(62.6*SR))[:,None]
# 手機喇叭放不出的超低音拿掉，免得喇叭破音
F=np.fft.rfft(S,axis=0);f=np.fft.rfftfreq(N,1/SR);F[f>14000]=0;S=np.fft.irfft(F*(1/np.sqrt(1+(75/np.maximum(f,1))**4))[:,None],N,axis=0)
# 只把太大聲的瞬間慢慢壓下來（不用削波，削波聽起來會沙沙破破的）
S/=np.abs(S).max();H=441;pk=np.abs(S).max(1);pk=np.pad(pk,(0,-N%H)).reshape(-1,H).max(1)
g=np.minimum(1,.5/np.maximum(pk,1e-6));g=np.array([g[max(0,i-3):i+4].min() for i in range(len(g))])
g=np.convolve(np.pad(g,3,'edge'),np.ones(7)/7,'valid');S*=np.interp(np.arange(N),np.arange(len(g))*H+H/2,g)[:,None];S*=.6/np.abs(S).max()
w=wave.open(sys.argv[1],'wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes((S*32767).astype('<i2').tobytes())
seg=[20*np.log10(np.sqrt((S[int(a*SR):int((a+2)*SR)]**2).mean())+1e-9) for a in range(0,64,2)];print([round(x,1) for x in seg])
