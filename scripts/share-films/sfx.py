"""三支分享影片的音效：關門、蓋章、翻頁、快門這些真實動作的聲音，對著畫面放，再跟配樂混在一起。
聲音用 earshot 產生（https://github.com/Leonxlnx/earshot ，MIT；學自公眾領域的錄音，可商用、不用標來源）。

先裝（PyPI 上同名的是別的東西）：pip install "earshot @ git+https://github.com/Leonxlnx/earshot" numpy
用法：python3 scripts/share-films/sfx.py 配樂.wav 輸出.wav trip|play|memory

聲音都用 earshot 的 match 聽過，挑跟動作最像的（2027-01-01）。

規則：最大聲的那一下對準畫面動的那一格；同一種動作用同一個聲音，每次換一個錄法；換幕的風聲要小；沒有動作就不放。
換幕或動作的時間改了，下面的秒數要一起改。"""
import hashlib, os, subprocess, sys, wave
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np

MUSIC, OUT, FILM = sys.argv[1:4]
SR = 44100
CACHE = Path(os.environ.get('SFX_CACHE', '/tmp/apei-sfx')); CACHE.mkdir(exist_ok=True)

# 每一幕：(第幾秒, 聲音, 音量 dB, 左右, 最長幾秒)；0 dB 是主要動作，-6 是小動作，-14 是環境
SCENES = {
    'bored': [(.45, 'paper/page', -5, 0, 1), *[(.95 + i * .3, 'pencil/write', -6, -.1, .22) for i in range(6)], (3.35, 'page/turn', -3, .1, .6)],
    'logo': [(.1, 'waves/sand', -15, 0, 3.9), (.75, 'wings/flap', -4, -.1, 1.7), (2.6, 'whoosh/deep', -11, .4, 1.4)],
    'next': [(.1, 'rain/umbrella', -13, 0, 3.9), (.55, 'slide/panel', -8, 0, .5), (2.4, 'tap/fingertip', -1, .2, .4), (2.55, 'click/mouse', -5, .2, .5)],
    'lot': [(.45, 'thump/book', -3, 0, .3), *[(.8 + i * .16, 'shaker/tick', -4, (-1) ** i * .25, .2) for i in range(5)], (1.75, 'swish/fast', -6, 0, .4), (2.1, 'paper/card', 0, 0, .5)],
    'secret': [(.5, 'thump/door', -4, 0, .4), (1.25, 'twigs', 0, 0, .4), (1.8, 'page/turn', -2, .1, .6), (4, 'switch/wall', 0, .1, .4), (4.05, 'impact/punch', -5, 0, 1.6)],
    'story': [*[(1.12 + i * .38, 'stamp/press', -2, -.35 + i * .14, .4) for i in range(6)], (3.6, 'whoosh/cloth', -5, 0, .5), (4.05, 'title/door', 0, 0, .6)],
    'games': [*[(.5 + i * .1, 'paper/card', -7, -.3 + (i % 3) * .3, .2) for i in range(9)], *[(1.6 + i * .167, 'tick/wood', -5, -.3 + (i * 2 % 5) * .15, .12) for i in range(9)], (3.1, 'tap/finger', 0, 0, .3), (3.14, 'egg/crack', -4, 0, .7)],
    'solo': [(.1, 'wind/trees', -15, 0, 5.9), (1.15, 'envelope', -2, 0, .5), (1.85, 'paper/page', -2, .1, .9), *[(2.6 + i * .45, 'pencil/write', -9, .05, .4) for i in range(4)], (4.6, 'shine/sweep', -5, .3, .6)],
    'meet': [(.1, 'train/pass', -16, 0, 3.9), (.35, 'send/swoosh', -4, .2, .4), (.95, 'slide/panel', -8, 0, .5), (1.5, 'notify/knock', -3, -.2, .6), (1.9, 'step/concrete', -6, .1, .3), (2.15, 'step/concrete', -7, .2, .3)],
    'dusty': [(.5, 'slide/panel', -4, 0, .6), (1.3, 'wind/window', -17, 0, 2.7), (2.1, 'tap/fingertip', -4, .1, .2), (2.45, 'tap/fingertip', -5, .1, .2)],
    'recap': [*[(.5 + i * .2, 'paper/card', -6, -.3 + i * .3, .3) for i in range(3)], *[(1.5 + i * .35, 'tap/fingertip', -4, -.35 + i * .14, .3) for i in range(6)], (3.55, 'success/shutter', -2, -.3, .4), (3.8, 'success/shutter', -3, 0, .4), (4.5, 'like/pop', -2, .1, .3)],
    'actual': [(.5, 'paper/page', -6, 0, .8), *[(1.5 + i * .25, 'pen/cap', -5, -.3 + i * .15, .25) for i in range(4)], (2.8, 'pop/pluck', -4, .3, .4)],
    'book': [(.35, 'book/open', -1, 0, .4), (1.05, 'paper/card', -4, -.2, .4), (1.45, 'paper/card', -5, 0, .4), (2, 'pencil/write', -6, .1, .7), (3, 'stamp/press', 2, .2, .6)],
    'collect': [*[(.75 + i * .3, 'stamp/press', -4, -.3 + (i % 3) * .3, .35) for i in range(6)], (2.75, 'shine/sweep', -3, .1, .8), (3.5, 'cloth/flag', -4, -.1, .6), (4.5, 'cloth/flag', -4, .1, .6)],
    'year': [(.55, 'book/place', -1, 0, .5), (1.35, 'paper/page', -4, -.2, .6), (1.65, 'paper/page', -5, .2, .6), (3.4, 'cork/bottle', -4, .1, .7), (3.5, 'tap/finger', -3, 0, .3)],
    'end': [(.75, 'title/door', 0, 0, .6), (1.05, 'step/wood', -5, 0, .3), (1.4, 'step/wood', -6, -.35, .3), (1.6, 'step/wood', -6, .35, .3)],
}
ALIAS = {'twigs': 'ice/crack', 'envelope': 'page/turn'}
ORDER = {'play': 'bored logo next lot secret story games solo meet end', 'memory': 'dusty logo recap actual book collect year end'}
LENGTH = {'secret': 6, 'story': 6, 'book': 6, 'recap': 6, 'collect': 6, 'year': 6, 'solo': 6, 'end': 6}

def trip():
    """7 個雷是成品影片，秒數是量出來的：問題 0.94 秒，接著解法 2.81 秒"""
    c = [(t, 'pop/bubble' if i < 8 else 'hit/drop', -7 if i < 8 else -9, p, .35) for i, (t, p) in enumerate(
        ((.03, -.3), (.47, -.3), (1.2, .3), (1.73, -.3), (1.97, .3), (2.2, -.3), (2.43, .3), (2.67, -.3), (2.97, 0)))]
    c += [(3.5, 'whoosh/heavy', -11, 0, .5), (3.77, 'title/bag', 1, 0, .7), (5.63, 'whoosh/airy', -5, 0, .5), (5.7, 'waves/sand', -15, 0, 1.9), (5.95, 'wings/flap', -4, -.1, 1.4)]
    for i in range(7):
        t = 7.5 + i * 3.75
        c += [(t + .04, 'thump/door', -4, 0, .3), (t + .5, 'knock/table', -2, -.3, .3), (t + .94, 'swish/stick', -5, 0, .45), (t + 1.9, 'marker', -5, 0, .35)]
    c += [*[(8.9 + i * .1, 'paper/card', -5, -.3 + i * .3, .3) for i in range(3)], *[(9.5 + i * .12, 'pop/mouth', -8, -.2 + i * .2, .2) for i in range(3)], (9.9, 'stamp/press', -1, -.3, .5)]  # 1 投票
    c += [(13.15, 'pop/pluck', -5, .3, .3), (13.55, 'tap/fingertip', 0, .1, .4), (14.05, 'train/pass', -10, 0, .9)]  # 2 按到了，換成搭車
    c += [(16.45, 'pop/pluck', -5, -.3, .3), (17.35, 'whoosh/soft', -6, 0, .5), (17.85, 'coins/floor', 2, -.1, .8)]  # 3 分帳
    c += [(20.17, 'camera/shutter', -1, 0, .5), *[(20.65 + i * .23, 'tick/switch', -2, .2, .15) for i in range(4)]]  # 4 菜單
    c += [(22.5, 'rain/street', -13, 0, 3.1), (23.95, 'pop/pluck', -5, .3, .3), (25.35, 'tap/fingertip', 0, .3, .4), (25.45, 'paper/page', -5, 0, .6)]  # 5 雨天
    c += [(28.63, 'notify/knock', -3, -.3, .6), (29.1, 'bell/bike', -7, -.3, .9)]  # 6 集合
    c += [(31.43, 'pop/pluck', -5, .3, .3), (31.9, 'page/turn', -4, 0, .5), (32.37, 'stamp/press', 0, .3, .5)]  # 7 退稅
    c += [(33.77, 'whoosh/airy', -5, 0, .5), (34.3, 'title/door', 0, 0, .6), (34.72, 'step/wood', -5, -.35, .3), (35.2, 'step/wood', -5, .35, .3), (36.9, 'whoosh/deep', -12, .3, 1.4)]
    return c, 40
ALIAS['marker'] = 'pen/ballpoint'

if FILM == 'trip': CUES, SECONDS = trip()
else:
    CUES, at = [], 0
    for i, s in enumerate(ORDER[FILM].split()):
        if i: CUES.append((at, ('swish/stick', 'whoosh/soft', 'whoosh/airy')[i % 3], -8, 0, .5))
        CUES += [(at + t, *r) for t, *r in SCENES[s]]; at += LENGTH.get(s, 4)
    SECONDS = at
CUES = sorted((t, ALIAS.get(n, n), *r) for t, n, *r in CUES)
TWICE = ('notify/knock', 'bell/bike', 'success/shutter')  # 連響兩下的，對準第一下
# 從 Openverse 找的真實錄音（都是 CC0，可商用、不用標來源）：網址、每個錄法從第幾秒開始
REAL = {'stamp/press': ('https://cdn.freesound.org/previews/448/448474_9090982-hq.mp3', (1.14, 3.87, 4.54))}  # es-stamp.wav，eddies2000，https://freesound.org/s/448474
LOOPS = ('rain/', 'waves/', 'wind/', 'train/')

def make(key):
    """同一個聲音、同一個錄法每次產生的都一樣，存起來不用重做"""
    name, seed = key; f = CACHE / f'{name.replace("/", "_")}-{seed}.wav'
    if name in REAL:
        url, at = REAL[name]; src = CACHE / url.split('/')[-1]; f = CACHE / f'real-{name.replace("/", "_")}-{seed}.wav'
        if not src.exists(): subprocess.run(['curl', '-fsS', '-m', '30', '-o', str(src), url], check=True)
        if not f.exists(): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{at[seed] - .08:.2f}', '-t', '0.6', '-i', str(src), '-ar', str(SR), '-ac', '2', '-c:a', 'pcm_s16le', str(f)], check=True)
    if not f.exists():
        subprocess.run([os.environ.get('EARSHOT', 'earshot'), 'make', '--sound', name, '--seed', str(seed), '-o', str(f)], check=True, capture_output=True)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(f), '-ar', str(SR), '-ac', '2', '-c:a', 'pcm_s16le', str(f) + '.tmp.wav'], check=True)
        os.replace(str(f) + '.tmp.wav', f)
    return read(f)
def read(f):
    w = wave.open(str(f)); assert w.getframerate() == SR and w.getnchannels() == 2, f
    return np.frombuffer(w.readframes(w.getnframes()), '<i2').reshape(-1, 2) / 32768
def box(x, n):
    """前後 n 格的平均能量"""
    c = np.r_[0, np.cumsum((x ** 2).mean(1))]; i = np.arange(len(x)); return np.maximum(0, c[np.minimum(len(x), i + n - n // 2)] - c[np.maximum(0, i - n // 2)]) / n
def loud(x, ms=50):
    return np.sqrt(box(x, int(SR * ms / 1000)).max())

used, keys = {}, []
for t, name, *_ in CUES:
    used[name] = used.get(name, -1) + 1; keys.append((name, 0 if name.startswith(LOOPS) else used[name] % 3))
with ThreadPoolExecutor(4) as ex: lib = dict(zip(sorted(set(keys)), ex.map(make, sorted(set(keys)))))

music = read(MUSIC); N = len(music); fx = np.zeros((N, 2)); report = []
for (t, name, db, pan, most), key in zip(CUES, keys):
    x = lib[key]; loop = name.startswith(LOOPS)
    if loop: i0 = int(len(x) * .3); x = x[i0:i0 + int(most * SR)].copy(); lead = 0
    else:
        e = box(x, 220); pk = int(np.argmax(e > e.max() * .25)) if name in TWICE else int(e.argmax())
        a = max(0, pk - int(.25 * SR)); x = x[a:a + int((pk - a) + most * SR)].copy(); lead = pk - a
    x = x / loud(x, 400 if loop else 50) * 10 ** ((-14 + db) / 20)
    x *= min(1, .55 / np.abs(x).max())  # 很尖的敲擊不要頂到最大聲
    i, o = (int(.25 * SR), int(.4 * SR)) if loop else (int(.004 * SR), int(min(.12, most * .4) * SR))
    i, o = min(i, len(x) // 2), min(o, len(x) // 2)
    x[:i] *= np.linspace(0, 1, i)[:, None]; x[-o:] *= (np.linspace(1, 0, o) ** 2)[:, None]
    x = x * [min(1, 1 - pan), min(1, 1 + pan)]
    s = int(t * SR) - lead; k = max(0, -s); x = x[k:]; s = max(0, s); x = x[:N - s]; fx[s:s + len(x)] += x
    m = music[s:s + max(len(x), 1)]; report.append((t, name, 20 * np.log10(loud(x) / max(loud(m), 1e-6))))

# 音效響的時候，配樂讓 2 dB 左右
n = int(.08 * SR); env = np.sqrt(box(fx, n)); duck = 1 - .22 * np.clip(env / .1, 0, 1)
mix = music * duck[:, None] + fx
raw = CACHE / f'{FILM}.raw'; mix.astype('<f4').tofile(raw)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', str(raw), '-af', 'equalizer=f=2000:t=q:w=.8:g=-2,alimiter=limit=.84:level=0:attack=3:release=60:latency=1', '-c:a', 'pcm_s16le', OUT], check=True)
if os.environ.get('REPORT'):
    for t, name, d in report: print(f'{t:6.2f}  {name:18s} 比配樂 {d:+.0f} dB')
    with wave.open(OUT[:-4] + '-fx.wav', 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(fx, -1, 1) * 32767).astype('<i2').tobytes())
print(f'{FILM}：{len(CUES)} 個音效，{len(set(n for _, n, *_ in CUES))} 種，{SECONDS} 秒')
