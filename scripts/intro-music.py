"""開場影片和分享影片的配樂：120 BPM、一小節 2 秒。全部用程式合成，沒有用到別人的取樣。
用法：python3 intro-music.py out.wav [風格] [影片]
風格：city 城市流行（預設，App 用這個）、uke 烏克麗麗口哨、cafe 咖啡館 bossa nova
影片：intro 開場影片（預設）、play 分享影片「旅途中」、memory 分享影片「旅程結束後」
幕的順序要跟 src/components/intro/films.ts、scripts/share-films/scenes.ts 一樣"""
import numpy as np,sys,wave
STYLE=sys.argv[2] if len(sys.argv)>2 else 'city';FILM=sys.argv[3] if len(sys.argv)>3 else 'intro'
SEQ={'intro':'mess logo ai claude vote rail ready pocket next rain meet park snap talk tax secret story games book recap collect year bye',
 'play':'bored logo next lot secret story games solo meet end','memory':'dusty logo recap actual book collect year end'}[FILM].split()
# 每一幕的和弦，一個一小節
CHORDS={'mess':'F G','bored':'F G','dusty':'F G','logo':'F G','ai':'F G','claude':'Em Am','vote':'F G','rail':'Em Am C','ready':'Dm G','pocket':'F G','next':'F E7','rain':'Am C','meet':'Dm G','park':'F G','snap':'F G Em Am',
 'talk':'Dm G','tax':'Em Am','secret':'Dm E7 Am','story':'F E7 Am','games':'F G','book':'F G C','recap':'F G Em','collect':'Am Dm G','year':'F G Am','bye':'G C','lot':'F G','solo':'Em Am C','actual':'Am C','end':'F G C'}
if STYLE=='cafe':CHORDS|={'mess':'C Am','bored':'C Am','dusty':'C Am','logo':'Dm G','claude':'C Am','rail':'C Am Dm','snap':'F G C Am','tax':'C Am','recap':'C Am Dm','actual':'G C','year':'C Am Dm','solo':'Dm Am C'}
# 安靜一點的幕：下雨、約集合；神祕一點的幕：祕密行動、昨天的旅人的信
CALM={'next','rain','meet'} if FILM=='intro' else set();MYST={'secret','solo'}
BARS=[];WHERE=[];AT={}
for s in SEQ:
    AT[s]=len(BARS)*2
    for c in CHORDS[s].split():BARS.append(c);WHERE.append(s)
LAST=len(BARS)-1;TOTAL=len(BARS)*2
NIGHT={i for i,s in enumerate(WHERE) if s in CALM};SECRET={i for i,s in enumerate(WHERE) if s in MYST};quiet=NIGHT|SECRET
FILL={3}|{i for i in range(4,LAST) if (i in quiet)!=(i+1 in quiet) and i+1 not in NIGHT}  # 換段前的小過門
LIFT=max(SECRET,default=LAST//2)+1  # 從這裡開始主旋律多疊一層鐘琴
SR=44100;BPM=120;B=60/BPM;N=int(SR*(TOTAL+2));rng=np.random.default_rng(7)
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
CH={'C':(67,60,64,72),'G':(67,62,67,71),'Am':(69,60,64,69),'F':(69,60,65,69),'Dm':(69,62,65,69),'E7':(68,62,64,71),'Em':(67,64,67,71)}
RT={'C':48,'G':43,'Am':45,'F':41,'Dm':50,'E7':40,'Em':40}
# 旋律：(拍, 音, 長度拍)
M1=[(0,79,.5),(.5,76,.5),(1,79,1),(2.5,81,.5),(3,79,1)];M2=[(0,74,.5),(.5,76,.5),(1,79,1),(2.5,76,.5),(3,74,1)]
M3=[(0,72,.5),(.5,76,.5),(1,81,1),(2.5,79,.5),(3,76,1)];M4=[(0,77,.5),(.5,76,.5),(1,72,1),(2,74,.5),(2.5,76,.5),(3,74,1)]
def strum(c,t,up=False,g=1):
    ns=CH[c][::-1] if up else CH[c]
    for i,m in enumerate(ns):put(pluck(m,.9),t+i*.011,.16*g,-.25+.1*i)
def uke(b,c):
    T=b*4*B;last=b==LAST
    if b<2:   # 開頭：只有零星撥弦，有點迷路
        for q,i in((0,1),(1.5,2),(2,3),(3.5,0)):put(pluck(CH[c][i],1.2),T+q*B,.3,-.1)
        if b==1:put(whoosh(.9),T+3*B,.25)
        return
    if last:
        strum(c,T,g=1.5);put(bass(RT[c]-0,1.2),T,.5)
        for i,m in enumerate((84,88,91,96)):put(glock(m,2),T+i*.07,.16,.2)
        return
    for q,u,g in((0,0,1),(1,0,.8),(1.5,1,.6),(2.5,1,.7),(3,0,.85),(3.5,1,.6)):strum(c,T+(q+(.04 if q%1 else 0))*B,bool(u),g)
    put(bass(RT[c]),T,.42);put(bass(RT[c]+7),T+2*B,.34)
    if b>=4:
        for q in(0,2):put(kick(),T+q*B,.3)
        for q in range(8):put(shake(),T+q*B/2,.05 if q%2==0 else .09,.45)
    if 4<=b and b not in SECRET:
        for q in(1,3):put(clap(),T+q*B,.17,.1)
    mel=[M1,M2,M3,M4][(b-4)%4] if b>=4 else None
    if b in NIGHT or b in SECRET:   # 旅途中：下雨、夜車，改用鐘琴，輕一點
        for q,i in((0,3),(1,2),(2,3),(3,1)):put(glock(CH[c][i]+12),T+q*B,.13,.3)
    elif mel:
        for q,m,d in mel:put(whistle(m+ (0),d*B*.95),T+q*B,.13,.05)
        if b>=16:
            for q,m,d in mel[::2]:put(glock(m+12),T+q*B,.06,.35)
    if b in(2,3):
        for q,i in((0,1),(1,2),(2,3),(3,2)):put(glock(CH[c][i]+12),T+q*B,.12,.3)
@lru_cache(None)
def nylon(m,d=1.1):  # 尼龍弦吉他：撥弦再磨掉高音，音量收小（put 會收尾）
    x=pluck(m,d,.0);x=np.convolve(x,np.hanning(15)/np.hanning(15).sum(),'same');return x/np.abs(x).max()
@lru_cache(None)
def vibes(m,d=1.8):  # 顫音琴
    t=np.arange(int(d*SR))/SR;f=hz(m);return (np.sin(2*np.pi*f*t)*np.exp(-t*2.2)+.18*np.sin(8*np.pi*f*t)*np.exp(-t*9))*(1-.22*(1+np.sin(2*np.pi*5*t))/2)*np.minimum(1,t/.003)
@lru_cache(None)
def flute(m,d):
    n=int(d*SR);t=np.arange(n)/SR;ph=2*np.pi*np.cumsum(hz(m)*(1+.004*np.sin(2*np.pi*5*t)*np.clip((t-.15)/.2,0,1)))/SR
    env=np.minimum(1,t/.05)*np.minimum(1,(d-t)/.09);return (np.sin(ph)+.3*np.sin(2*ph)+.08*np.sin(3*ph)+.03*np.convolve(rng.normal(size=n),np.ones(6)/6,'same'))*env*.8
def rim():
    t=np.arange(int(.07*SR))/SR;return (np.sin(2*np.pi*1750*t)+.6*np.sin(2*np.pi*820*t))*np.exp(-t*85)
@lru_cache(None)
def epiano(m,d=1.2):  # 電鋼琴（FM）
    t=np.arange(int(d*SR))/SR;f=hz(m);return np.sin(2*np.pi*f*t+1.6*np.exp(-t*5)*np.sin(2*np.pi*f*t)+.25*np.exp(-t*18)*np.sin(2*np.pi*f*7*t))*np.exp(-t*2.6)*np.minimum(1,t/.004)
def harm(m,d,k,a=1.):  # 只疊到聽得到的泛音，不會有刺耳的假音
    t=np.arange(int(d*SR))/SR;f=hz(m);v=1+.004*np.sin(2*np.pi*5.5*t)*np.clip((t-.12)/.2,0,1);ph=2*np.pi*f*np.cumsum(v)/SR
    return t,sum(np.sin(h*ph)/h**a for h in range(1,k+1) if h*f<9000)
@lru_cache(None)
def lead(m,d):
    t,x=harm(m,d,7,1.35);return x*np.minimum(1,t/.02)*np.minimum(1,(d-t)/.07)*(.75+.25*np.exp(-t*5))*.6
@lru_cache(None)
def sbass(m,d=.24):
    t,x=harm(m,d,6,1.2);return x*np.minimum(1,t/.005)*np.exp(-t*4)*np.minimum(1,(d-t)/.04)*.7
@lru_cache(None)
def arp(m,d=.22):
    t,x=harm(m,d,4,1.5);return x*np.minimum(1,t/.004)*np.exp(-t*16)
def snare():
    t=np.arange(int(.2*SR))/SR;x=np.convolve(rng.normal(size=len(t)),np.ones(3)/3,'same')*np.exp(-t*24);return x/np.abs(x).max()*.8+.5*np.sin(2*np.pi*190*t)*np.exp(-t*32)
def hat(d=.09):
    t=np.arange(int(d*SR))/SR;x=hp(rng.normal(size=len(t)),2)*np.exp(-t*(30 if d>.1 else 80));return x/np.abs(x).max()
# 加了七和弦、九和弦的按法
JZ={'C':(64,67,71,74),'Am':(64,67,71,72),'F':(64,67,69,72),'G':(65,69,71,76),'Dm':(65,69,72,76),'Em':(62,67,71,74),'E7':(62,68,71,76)}
JR={'C':48,'G':43,'Am':45,'F':41,'Dm':50,'Em':40,'E7':40}
# 旋律跟著和弦走，每個和弦兩種句子輪流
CAFE={'C':([(.5,76,.5),(1,79,1.5),(3,83,.5),(3.5,81,.5)],[(0,79,1.5),(2,76,.5),(2.5,74,1.4)]),'Am':([(.5,72,.5),(1,76,1.5),(3,79,.5),(3.5,76,.5)],[(0,76,1),(1.5,74,.5),(2,72,1.8)]),
 'Dm':([(.5,77,.5),(1,81,1.5),(3,79,.5),(3.5,77,.5)],[(0,77,1.5),(2,76,.5),(2.5,74,1.4)]),'G':([(0,76,1.5),(2,74,.5),(2.5,71,1.4)],[(.5,74,.5),(1,79,1.5),(3,81,.5),(3.5,83,.5)]),
 'F':([(0,81,1.5),(2,79,.5),(2.5,76,1.4)],[(.5,72,.5),(1,76,1.5),(3,77,1)]),'E7':([(0,76,1),(1.5,80,.5),(2,83,1.8)],)*2}
CITY={'F':([(0,81,.75),(.75,79,.75),(1.5,76,1),(3,79,.5),(3.5,81,.5)],[(0,84,1),(1.5,81,.5),(2,79,.5),(2.5,76,1.4)]),'G':([(0,83,.75),(.75,81,.75),(1.5,79,1),(3,74,1)],[(0,79,.5),(.5,81,.5),(1,83,1.5),(3,86,1)]),
 'Em':([(0,79,.75),(.75,76,.75),(1.5,74,1),(3,76,.5),(3.5,79,.5)],[(0,83,1.5),(2,79,.5),(2.5,76,1.4)]),'Am':([(0,76,1.5),(2,79,.5),(2.5,81,1.4)],[(0,84,1),(1.5,83,.5),(2,81,1.8)]),
 'C':([(0,79,.75),(.75,76,.75),(1.5,79,1),(3,83,1)],[(0,84,1.5),(2,83,.5),(2.5,79,1.4)]),'Dm':([(0,77,.75),(.75,81,.75),(1.5,84,1),(3,81,1)],)*2,'E7':([(0,80,1),(1.5,83,.5),(2,86,1.8)],)*2}
def ending(c,T,tone,g):
    for i,m in enumerate(JZ[c]):put(tone(m,3),T+i*.03,g,-.2+.13*i)
    for i,m in enumerate((84,88,91,95)):put(glock(m,2),T+i*.07,.13,.2)
def cafe(b,c):
    T=b*4*B;ch=JZ[c]
    if b==LAST:ending(c,T,nylon,.2);put(bass(JR[c],1.6),T,.5);return
    if b<2:
        for q,i in((0,0),(1.5,1),(2.5,3)):put(nylon(ch[i],1.6),T+q*B,.26,-.1)
        if b==1:put(whoosh(.9),T+3*B,.2)
        return
    for h in((0,3,6) if b%2==0 else(2,5)):   # 兩小節一組的 bossa 節奏
        for i,m in enumerate(ch):put(nylon(m),T+h*B/2+i*.006,.13,-.35+.08*i)
        if b>=4:put(rim(),T+h*B/2,.1,.3)
    if b%2:
        for i,m in enumerate(ch):put(nylon(m),T,.09,-.35+.08*i)
    for q,m,g in((0,JR[c],.42),(1.5,JR[c]+7,.26),(2,JR[c]+7,.34),(3.5,JR[c],.26)):put(bass(m,.6),T+q*B,g)
    if b>=4:
        for q in range(8):put(shake(),T+q*B/2,.07 if q%2 else .04,.45)
        if b not in NIGHT and b not in SECRET:
            for q in(0,2):put(kick(),T+q*B,.2)
    if b<4:
        for q,i in((0,3),(2,2)):put(vibes(ch[i]+12),T+q*B,.1,.3)
        return
    phrase=CAFE[c][(b//2)%2];tone=vibes if b%8 in(4,5,6,7) else None   # 長笛和顫音琴輪流唱，夜車那段是顫音琴
    for q,m,d in phrase:
        if tone:put(vibes(m),T+q*B,.17,.15)
        else:put(flute(m,d*B*.95),T+q*B,.16,.05)
def city(b,c):
    T=b*4*B;ch=JZ[c];night=b in NIGHT or b in SECRET
    if b==LAST:ending(c,T,epiano,.17);put(sbass(JR[c],1.4),T,.4);put(kick(),T,.4);return
    if b<2:
        for q,i in((0,0),(1.5,1),(2.5,3)):put(epiano(ch[i],1.8),T+q*B,.2,-.1)
        if b==1:put(whoosh(.9),T+3*B,.25)
        return
    for q,g in((0,1),(1.5,.8),(3,.7)):
        for i,m in enumerate(ch):put(epiano(m,.55 if q else .8),T+q*B,.085*g,-.3+.12*i)
    r=JR[c]
    for q,m in((0,r),(1,r+12),(1.5,r),(2.5,r+7),(3,r+12),(3.5,r+10 if c in('G','Am','Dm','E7','Em') else r+7)):put(sbass(m),T+q*B,.3)
    if b>=4:
        for q in range(4):
            if not night or q in(0,2):put(kick(),T+q*B,.24 if night else .4)
            put(hat(.16),T+(q+.5)*B,.08 if night else .14,.35)
        for q in range(8):put(hat(),T+q*B/2,.035,-.3)
        if not night:
            for q in(1,3):put(snare(),T+q*B,.17,.05)
    if b>=8 or b<4:
        for s in range(16):put(arp(ch[(0,1,2,3,2,1,3,2)[s%8]]+12),T+s*B/4,.035 if b>=8 else .05,.5 if s%2 else -.5)
    if b in FILL:
        for i in range(4):put(snare(),T+(3+i/4)*B,.07+.03*i)
    if b>=4:
        for q,m,d in CITY[c][(b//4)%2]:
            if night:put(epiano(m,1.4),T+q*B,.16,.15)
            else:
                put(lead(m,d*B*.95),T+q*B,.16,.05)
                if b>=LIFT:put(glock(m,.7),T+q*B,.045,.35)
play={'uke':uke,'cafe':cafe,'city':city}[STYLE]
for b,c in enumerate(BARS):play(b,c)
# 對畫面的音效：每一幕自己從 0 秒算起
def g_(t,m,g=.1,p=.2,d=.8):put(glock(m,d),t,g,p)
def cue(s,T):
    if s=='ai':
        for i in range(5):g_(T+.3+i*.24,91,.07,-.3,1.3)  # 五個泡泡
    elif s=='claude':g_(T+.35,88,.08,-.2);g_(T+2.6,96,.12)  # 說一句話、建立行程
    elif s=='vote':
        for i in range(6):g_(T+1.2+i*.2,(88,91,93,96,98,100)[i],.05)  # 愛心
    elif s=='rail':
        for t,m in((.5,84),(1.1,88),(1.8,91)):g_(T+t,m,.1,-.2)  # 三站
    elif s=='ready':
        for i in range(3):g_(T+1+i*.3,(84,88,91)[i],.08,-.2)  # 打勾
        for i in range(3):g_(T+2.55+i*.25,(93,96,98)[i],.07,.3)  # 複製
    elif s=='pocket':
        for t in(1.05,1.5):put(whoosh(.3),T+t,.14)  # 折紙
        for t,m in((1.85,88),(2.35,91),(2.5,95)):g_(T+t,m,.09)  # 三本小書
    elif s=='next':g_(T+2.5,96,.12)  # 到了
    elif s=='rain':put(whoosh(.5),T+2,.14);g_(T+2.8,91,.1);g_(T+2.95,96,.1)  # 對調
    elif s=='meet':
        for t,m in((.3,88),(1.5,93),(1.85,96)):g_(T+t,m,.09)  # 傳訊息、到了
    elif s=='park':put(stamp(),T+1.6,.3);g_(T+2,93,.1)  # 關上置物櫃
    elif s=='snap':
        put(shutter(),T+1,.35);g_(T+6.55,100,.12);g_(T+6.8,103,.12,.3)
        for i in range(4):g_(T+2.85+i*.25,(88,91,93,96)[i],.07)  # 菜單備註
    elif s=='talk':g_(T+1.35,88,.1,.3);g_(T+2.5,96,.12)  # 唸出來、沒有
    elif s=='tax':
        for i in range(3):g_(T+2+i*.35,(88,91,96)[i],.1)
    elif s=='secret':
        put(stamp(),T+1.25,.5);put(whoosh(.5),T+1.8,.14)  # 蠟封裂開、抽出信紙
        for i,m in enumerate((81,84,88,93)):g_(T+4+i*.07,m,.1,.2,1.2)  # 臥底是你
    elif s=='story':
        for i in range(6):put(stamp(),T+1.12+i*.38,.24)  # 六張郵票
        put(whoosh(.5),T+3.6,.14)
        for i,m in enumerate((84,88,91,96)):g_(T+4+i*.07,m,.1,.2,1.2)  # 海報
    elif s=='games':
        for i in range(9):g_(T+1.6+i*.167,(79,81,84,86,88,91,93,96,98)[i],.05,(-1)**i*.3,.4)
        g_(T+3.1,100,.1)
    elif s=='book':put(stamp(),T+3,.6)
    elif s=='recap':
        for i in range(6):g_(T+1.5+i*.35,(81,84,86,88,91,93)[i],.08,-.3+i*.12)  # 足跡一站一站點亮
        for t in(3.5,3.75):put(whoosh(.3),T+t,.12)
        g_(T+4.5,96,.1)
    elif s=='collect':
        for i in range(6):put(stamp(),T+.7+i*.3,.22)  # 六張貼紙貼上去
        for i,m in enumerate((88,93,100)):g_(T+2.7+i*.09,m,.09)  # 升金框
        for t in(3.5,4.5):g_(T+t,93,.08,-.2);g_(T+t+.1,100,.08)  # 換裝
    elif s=='year':
        put(whoosh(.5),T+.3,.14);put(whoosh(.3),T+1.3,.12);put(whoosh(.3),T+1.6,.12)
        for i,m in enumerate((88,93,100)):g_(T+3.4+i*.09,m,.09)
    elif s=='lot':
        for i in range(8):put(rim(),T+.75+i*.1,.14,(-1)**i*.3)  # 搖籤筒
        for i,m in enumerate((88,93,100)):g_(T+1.95+i*.09,m,.1)  # 抽到了
    elif s=='solo':
        put(stamp(),T+1.1,.3);put(whoosh(.5),T+1.8,.14);g_(T+4.4,84,.1,.2,1.3);g_(T+4.6,91,.1,.2,1.3)
    elif s=='bored':put(whoosh(.5),T+3.3,.16)
    elif s=='actual':
        for i in range(4):g_(T+1.5+i*.25,(84,88,91,93)[i],.08)
for s in SEQ:
    if AT[s]:put(whoosh(.45),AT[s]-.25,.16)
    cue(s,AT[s])
# 一點點空間感
for X in(L,R):
    d=np.zeros(N)
    for ms,g in((37,.13),(61,.09),(97,.06)):k=int(ms*SR/1000);d[k:]+=X[:-k]*g
    X+=d
S=np.stack([L,R],1);cut=int((TOTAL+.6)*SR);S[cut:]*=np.linspace(1,0,N-cut)[:,None]
# 手機喇叭放不出的超低音拿掉，免得喇叭破音
F=np.fft.rfft(S,axis=0);f=np.fft.rfftfreq(N,1/SR);F[f>14000]=0;S=np.fft.irfft(F*(1/np.sqrt(1+(75/np.maximum(f,1))**4))[:,None],N,axis=0)
# 只把太大聲的瞬間慢慢壓下來（不用削波，削波聽起來會沙沙破破的）
S/=np.abs(S).max();H=441;pk=np.abs(S).max(1);pk=np.pad(pk,(0,-N%H)).reshape(-1,H).max(1)
g=np.minimum(1,.5/np.maximum(pk,1e-6));g=np.array([g[max(0,i-3):i+4].min() for i in range(len(g))])
g=np.convolve(np.pad(g,3,'edge'),np.ones(7)/7,'valid');S*=np.interp(np.arange(N),np.arange(len(g))*H+H/2,g)[:,None];S*=.6/np.abs(S).max()
w=wave.open(sys.argv[1],'wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes((S*32767).astype('<i2').tobytes())
seg=[20*np.log10(np.sqrt((S[int(a*SR):int((a+2)*SR)]**2).mean())+1e-9) for a in range(0,TOTAL+2,2)];print([round(x,1) for x in seg])
