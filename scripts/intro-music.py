"""開場影片和三支分享影片的配樂。同一首「阿琵主題曲」，每支換編曲。
樂器是真實樂器的取樣（MuseScore General 音色庫，MIT 授權），曲子是自己寫的。

先裝：apt install fluidsynth musescore-general-soundfont-small；pip install mido numpy
用法：python3 scripts/intro-music.py out.wav [影片]
影片：intro 開場影片（預設）、trip 跟朋友出國的 7 個雷、play 旅途中更好玩、memory 回家以後還在

一幕從小節頭開始。和弦跟著樂句走，不跟著換幕走：每 4、8 小節一句，換幕只是剛好落在小節上。
幕的順序要跟 src/components/intro/films.ts、scripts/share-films/scenes.ts 一樣，少一小節樂句就會斷，改長度時 FORM 要一起排。"""
import os, subprocess, sys, tempfile
import mido, numpy as np

OUT, FILM = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else 'intro')
SF = '/usr/share/sounds/sf3/MuseScore_General_Lite.sf3'
SEQ = {'intro': 'mess logo ai claude vote rail ready pocket next rain meet park snap talk tax secret story games book recap collect year bye',
       'trip': '',
       'play': 'bored logo next lot secret story games solo meet end', 'memory': 'dusty logo recap actual book collect year end'}[FILM].split()
BARS_OF = {**dict.fromkeys('rail secret story book recap collect year solo end'.split(), 3), 'snap': 4}
AT, n = {}, 0
for s in SEQ: AT[s] = n; n += BARS_OF.get(s, 2)
BPM = 128 if FILM == 'trip' else 120
BEAT = 60 / BPM

# ---------- 曲子（C 大調；和弦一個一小節，逗號是半小節） ----------
# 旋律：(第幾拍, 音, 幾拍)
N = lambda s: 12 * (int(s[-1]) + 1) + {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}[s[0]] + ('#' in s)
def line(s):
    t, out = 0, []
    for w in s.split():
        p, d = w.split(':'); d = float(d)
        if p != '-': out.append((t, N(p), d))
        t += d
    assert t == 4, s
    return out
SONG = {
    # 引子：主題的前兩個音，慢慢加東西
    'I': ('C Am F G', ['G4:1 C5:1 E5:2', 'E5:1 C5:3', 'A4:1 C5:1 F5:2', 'D5:4']),
    # 主歌
    'A': ('C Am F G C Am F G', ['G4:1 C5:.5 E5:1.5 D5:.5 C5:.5', 'E5:1.5 D5:.5 C5:2', 'A4:1 C5:.5 F5:1.5 E5:.5 C5:.5', 'D5:3 -:1',
                                'G4:1 C5:.5 E5:1.5 D5:.5 C5:.5', 'E5:1.5 G5:.5 E5:2', 'F5:1 E5:.5 D5:1 C5:.5 D5:1', 'B4:1 D5:1 G5:2']),
    # 副歌：阿琵的招牌句，前兩小節問、後兩小節答
    'B': ('C G Am F C G F G', ['E5:.5 G5:1 G5:.5 A5:.5 G5:1 E5:.5', 'D5:1.5 E5:.5 D5:1 B4:1', 'C5:.5 E5:1 E5:.5 G5:.5 E5:1 C5:.5', 'C5:1.5 D5:.5 C5:1 A4:1',
                               'E5:.5 G5:1 G5:.5 A5:.5 G5:1 E5:.5', 'D5:1.5 E5:.5 D5:.5 G5:1.5', 'A5:1 G5:.5 F5:1 E5:.5 D5:1', 'D5:.5 E5:.5 D5:2 -:1']),
    # 最後一次副歌，收在主和弦
    'Z': ('C G Am F C Am F,G C', ['E5:.5 G5:1 G5:.5 A5:.5 G5:1 E5:.5', 'D5:1.5 E5:.5 D5:1 B4:1', 'C5:.5 E5:1 E5:.5 G5:.5 E5:1 C5:.5', 'C5:1.5 D5:.5 C5:1 A4:1',
                                 'E5:.5 G5:1 G5:.5 A5:.5 G5:1 E5:.5', 'C5:.5 E5:1 E5:.5 A5:2', 'A5:1 G5:.5 F5:.5 D5:1 E5:.5 D5:.5', 'C5:4']),
    # 過門，最後接到小調
    'D': ('Dm G C F E7', ['F5:1.5 E5:.5 D5:2', 'G5:1.5 F5:.5 D5:2', 'E5:1.5 D5:.5 C5:2', 'A4:1 C5:1 F5:2', 'E5:1 D5:1 B4:1 G#4:1']),
    # 祕密行動：低音一路往下踮腳走，最後一小節爬回大調
    'S': ('Am E7/G# C/G D/F# F G', ['A4:.5 C5:.5 E5:1 D#5:.5 E5:1.5', 'G#4:.5 B4:.5 E5:1 D5:.5 E5:1.5', 'G4:.5 C5:.5 E5:1 D#5:.5 E5:1.5', 'F#4:.5 A4:.5 D5:1 C#5:.5 D5:1.5',
                                   'F4:.5 A4:.5 C5:.5 F5:.5 E5:.5 C5:.5 A4:1', 'G4:.5 A4:.5 B4:.5 C5:.5 D5:.5 E5:.5 F5:.5 G5:.5']),
    # 一小節的收尾
    'E': ('C', ['C5:4']),
}
# 每支影片怎麼排。大寫是段落，後面是切哪幾小節（沒寫就整段）
FORM = {'intro': 'I A B A D S B Z', 'trip': 'I A B E', 'play': 'I A4 S Zplay', 'memory': 'I A B E'}[FILM].split()
def part(f):
    if f == 'A4': c, m = SONG['A']; return 'A', c.split()[:4], m[:4]
    if f == 'Zplay': c, m = SONG['Z']; c = c.split(); return 'Z', c[:6] + ['F', 'F', 'F,G', 'C'], m[:6] + [SONG['B'][1][6], 'A4:1 C5:1 F5:2', m[6], m[7]]
    c, m = SONG[f]; return f, c.split(), m
CH, MEL, SEC, POS = [], [], [], []
for i, f in enumerate(FORM):
    k, c, m = part(f)
    assert len(c) == len(m), f
    for j in range(len(c)): CH.append(c[j]); MEL.append(line(m[j])); SEC.append((k, i)); POS.append((j, len(c)))
LAST = len(CH) - 1
SECONDS = 40 if FILM == 'trip' else (LAST + 1) * 2
if SEQ: assert LAST + 1 == n, f'曲子 {LAST + 1} 小節，影片 {n} 小節'

TONES = {'C': (0, 4, 7), 'G': (7, 11, 2), 'Am': (9, 0, 4), 'F': (5, 9, 0), 'Dm': (2, 5, 9), 'E7': (4, 8, 11, 2), 'D': (2, 6, 9)}
ROOT = {'C': 36, 'G': 43, 'Am': 45, 'F': 41, 'Dm': 38, 'E7': 40, 'D': 38}
def half(b):
    """這小節的和弦：[(第幾拍, 幾拍, 組成音, 低音)]"""
    cs = CH[b].split(',')
    out = []
    for i, c in enumerate(cs):
        name, _, lo = c.partition('/')
        out.append((i * 4 / len(cs), 4 / len(cs), TONES[name], N(lo + '2') if lo else ROOT[name]))
    return out
def voice(tones, center):
    """把和弦音擺在 center 附近，前後和弦的音才不會跳來跳去"""
    return sorted(min((t + 12 * o for o in range(2, 8)), key=lambda p: abs(p - center)) for t in tones)

# ---------- 寫音符 ----------
rng = np.random.default_rng(3)
EV = {}  # 樂器 → [(秒, 長度, 音, 力度)]
def play(ins, beat, pitch, dur, vel, loose=.006):
    t = max(0, beat * BEAT + rng.normal(0, loose))
    EV.setdefault(ins, []).append((t, max(.04, dur * BEAT), int(pitch), int(np.clip(vel + rng.normal(0, 4), 1, 127))))
K, SN, CL, HH, OH, CR, RIDE, SHK, TAMB, TOM1, TOM2, TOM3, STICK = 36, 38, 39, 42, 46, 49, 51, 70, 54, 48, 45, 41, 37
TR = {'intro': 0, 'trip': 2, 'play': 0, 'memory': -3}[FILM]  # 移調，鼓不動

def strum(ins, b, pat, vel, center=60):
    for t0, d, tones, _ in half(b):
        v = voice(tones, center)
        v = v + [v[0] + 12]
        for q, up, g, l in pat:
            if t0 <= q < t0 + d:
                for i, p in enumerate(v[::-1] if up else v): play(ins, b * 4 + q + i * (.018 if up else .028), p + TR, l, vel * g, .002)
def block(ins, b, hits, vel, center=64, l=.4):
    for t0, d, tones, _ in half(b):
        for q, g in hits:
            if t0 <= q < t0 + d:
                for p in voice(tones, center): play(ins, b * 4 + q, p + TR, l, vel * g, .004)
def pad(ins, b, vel, center=64):
    for t0, d, tones, _ in half(b):
        for p in voice(tones, center): play(ins, b * 4 + t0, p + TR, d * 1.03, vel, 0)
def arpeg(ins, b, vel, center=60, step=.5):
    for t0, d, tones, _ in half(b):
        v = voice(tones, center); seq = [v[0], v[1], v[2], v[0] + 12, v[2], v[1], v[2], v[0] + 12]
        for i in range(int(d / step)): play(ins, b * 4 + t0 + i * step, seq[i % 8] + TR, step * 2.2, vel * (1 if i % 4 == 0 else .82))
def bass(ins, b, pat, vel):
    for t0, d, _, r in half(b):
        for q, iv, l in pat:
            if t0 <= q < t0 + d: play(ins, b * 4 + q, r + iv + TR, l, vel * (1 if q % 2 == 0 else .88), .003)
def sing(ins, b, vel, shift=0, leg=.92):
    for q, p, d in MEL[b]: play(ins, b * 4 + q, p + shift + TR, d * leg, vel * (1.05 if q % 2 == 0 else .95))
def drums(b, pat, ins='kit'):
    for note, hits in pat.items():
        for q, v in hits: play('shaker' if note in (SHK, TAMB) else ins, b * 4 + q, note, .2, v, .003)
def fill(b):
    drums(b, {SN: [(3, 62), (3.25, 50), (3.5, 74), (3.75, 88)], TOM1: [(2.5, 70)], TOM2: [(2.75, 72)]})
EIGHTH = [(i / 2, 1) for i in range(8)]
hats = lambda a, c: [(i / 2, a if i % 2 == 0 else c) for i in range(8)]
STRUM = [(0, 0, 1, .9), (1, 0, .72, .45), (1.5, 1, .6, .45), (2.5, 1, .78, .45), (3, 0, .8, .45), (3.5, 1, .6, .45)]
POP = [(0, 0, 1.4), (1.5, 0, .45), (2, 0, .9), (3, 7, .45), (3.5, 0, .4)]

def sneaky(b, lead, low):
    """祕密行動那段：撥奏踮腳走，鼓只剩響指和輕輕的鈸"""
    sing(lead, b, 84, 0, .5)
    for t0, d, tones, r in half(b):
        play(low, b * 4, r + 12 + TR, .6, 82); play(low, b * 4 + 2, r + 12 + TR, .6, 70)
        for q in (1, 3):
            for p in voice(tones, 55): play('pizz2', b * 4 + q, p + TR, .3, 52)
    drums(b, {STICK: [(1, 50), (3, 54)], HH: [(i / 2, 26 if i % 2 else 34) for i in range(8)]})
    if POS[b][0] == POS[b][1] - 1: fill(b)

def ending(b, tone):
    """最後一小節：一起停在主和弦，讓它自己散掉"""
    for i, p in enumerate((48, 55, 60, 64, 67, 72)): play(tone, b * 4 + i * .03, p + TR, 4, 84, 0)
    play('bass', b * 4, 36 + TR, 3.5, 92, 0); play('strings', b * 4, 60 + TR, 3.6, 50, 0); play('strings', b * 4, 64 + TR, 3.6, 50, 0); play('strings', b * 4, 67 + TR, 3.6, 50, 0)
    for i, p in enumerate((72, 76, 79, 84)): play('glock', b * 4 + .5 + i * .25, p + TR, 1.5, 58)

for b in range(LAST + 1):
    (k, sec), (j, size) = SEC[b], POS[b]
    first, last_of = j == 0, j == size - 1
    if b == LAST:
        ending(b, {'memory': 'nylon', 'intro': 'piano', 'trip': 'piano', 'play': 'epiano'}[FILM])
        if FILM != 'memory': drums(b, {K: [(0, 92)], CR: [(0, 66)]})
        continue
    big = k in 'BZ'
    if k == 'I':
        if FILM == 'memory': sing('piano', b, 62); arpeg('nylon', b, 50, 58)
        else:
            sing('marimba' if FILM == 'play' else 'piano', b, 74)
            if j < 2: strum('ukulele', b, [(0, 0, .8, 1.8), (1.5, 1, .5, .6), (2.5, 1, .55, .6), (3, 0, .6, .9)], 62, 64); pad('strings', b, 40); bass('bass', b, [(0, 0, 3.6)], 60)
        if j >= 2:
            strum('ukulele' if FILM != 'memory' else 'nylon', b, STRUM, 66 if FILM != 'memory' else 46, 64)
            bass('bass', b, [(0, 0, 1.8), (2, 0, 1.6)], 72)
            if FILM != 'memory': drums(b, {K: [(0, 74), (2, 70)], SHK: hats(40, 54)}); (fill(b) if last_of else None)
            else: pad('strings', b, 38)
        continue
    if k == 'S': sneaky(b, 'pizz', 'bassoon'); continue

    if FILM == 'memory':
        # 溫暖、慢慢的：鋼琴和木吉他，長笛接副歌，刷子鼓
        arpeg('nylon', b, 54 if big else 50, 57)
        bass('bass', b, [(0, 0, 1.9), (2, 7, .9), (3, 0, .9)], 72)
        pad('strings', b, 48 if big else 34, 62)
        sing('flute' if big else 'piano', b, 78 if big else 72)
        if big: sing('piano', b, 54); arpeg('glock', b, 22, 84, 1)
        drums(b, {K: [(0, 52), (2.5, 40)], STICK: [(1, 34), (3, 38)], SHK: hats(28, 40)}, 'brush')
        if first: play('kit', b * 4, CR, 1, 34)
        continue

    soft = k in 'AD' and FILM == 'intro' and sec > 1 or (FILM == 'play' and AT['solo'] <= b < AT['solo'] + 3)
    if FILM == 'play':
        # 俏皮一點：馬林巴主唱、悶音吉他和電鋼琴
        strum('muted', b, [(q, 0, g, .18) for q, g in ((.5, .8), (1, .6), (1.5, .9), (2.5, .8), (3, .6), (3.5, .95))], 70, 57)
        block('epiano', b, [(0, 1), (1.5, .8), (2.5, .85)], 58, 62)
        bass('bass', b, [(0, 0, .7), (.75, 0, .2), (1.5, 7, .4), (2, 0, .6), (2.75, 0, .2), (3.5, 7, .4)], 84)
        sing('marimba', b, 92); sing('flute' if soft else 'clarinet', b, 54 if soft else 60)
    else:
        strum('ukulele', b, STRUM, 74 if big else 66, 64)
        if FILM == 'trip': strum('muted', b, [(i / 2, 0, 1 if i % 2 else .7, .16) for i in range(8)], 62, 57)
        bass('bass', b, POP, 84 if big else 76)
        if big: block('epiano', b, [(0, 1), (1.5, .75), (2.5, .85)], 62, 62, .7); pad('strings', b, 44, 67)
        sing('piano', b, 90 if big else 82)
        if big: sing('piano', b, 62, 12); sing('flute', b, 66); sing('glock', b, 44, 12)
        elif soft: sing('clarinet', b, 50)
        else: sing('marimba', b, 52)
    if big and FILM == 'play' and not soft: pad('strings', b, 38, 67)
    if FILM == 'trip' and big: drums(b, {K: [(i, 88) for i in range(4)], OH: [(i + .5, 44) for i in range(4)]})
    elif soft: drums(b, {K: [(0, 72), (2, 62)], STICK: [(1, 50), (3, 54)], SHK: hats(32, 46)})
    else: drums(b, {K: [(0, 92), (1.5, 62), (2, 82)], HH: hats(50, 36)})
    if not soft:
        drums(b, {SN: [(1, 66), (3, 70)], CL: [(1, 50), (3, 54)], TAMB: [(i + .5, 30) for i in range(4)] if big else []})
    if first and big: play('kit', b * 4, CR, 2, 62)
    if last_of and not soft and b + 1 != LAST: fill(b)

# ---------- 對畫面的小聲音：都踩在拍子上、用當下的和弦音，只留幾個 ----------
def ding(scene, beat, k=0, ins='glock', vel=54):
    b = AT[scene] * 4 + beat; tones = half(int(b // 4))[0][2]
    play(ins, b, 84 + (tones[k % len(tones)] - 84 - TR) % 12 + TR, 1, vel, 0)
def thud(scene, beat, vel=70): play('kit', AT[scene] * 4 + beat, 41, .3, vel, 0); play('kit', AT[scene] * 4 + beat, 76, .1, vel * .3, 0)
if FILM == 'trip':
    # 開頭的訊息越跳越快
    for i, q in enumerate((0, 1, 2.5, 3.5, 4, 4.5, 5, 5.5, 6)): play('glock', q, 79 + TR + (5 if i % 2 else 0), .2, 62 + i * 3, 0)
for s in AT:
    if s in ('next', 'rain'): ding(s, 5.5, 0)
    elif s == 'claude': ding(s, 5, 2)
    elif s == 'meet': ding(s, 3, 1); ding(s, 4, 2)
    elif s == 'snap': play('click', AT[s] * 4 + 2, 60, .2, 100, 0); ding(s, 13, 0)
    elif s == 'secret': thud(s, 2.5)
    elif s == 'story': [thud(s, 2.25 + i * .75, 46) for i in range(6)]
    elif s == 'book': thud(s, 6, 76)
    elif s == 'collect': [thud(s, 1.5 + i * .5, 40) for i in range(6)]; [ding(s, 5.5 + i * .25, i) for i in range(3)]
    elif s == 'year': [ding(s, 7 + i * .25, i) for i in range(3)]
    elif s == 'lot': [play('shaker', AT[s] * 4 + 1.5 + i * .25, SHK, .1, 72, 0) for i in range(6)]; [ding(s, 4 + i * .25, i) for i in range(3)]
    elif s == 'recap': [ding(s, 3 + i * .75, i, vel=36) for i in range(5)]

# ---------- 每種樂器各自輸出再混音：(音色, 音量 dB, 左右, 殘響 dB) ----------
INS = {'ukulele': (24, -14, -.35, -15), 'nylon': (24, -12, -.25, -12), 'muted': (28, -15, .45, -18), 'piano': (0, -9, .1, -14), 'epiano': (4, -14, .25, -14), 'marimba': (12, -9, -.1, -13),
       'glock': (9, -18, .35, -9), 'pizz': (45, -8, .1, -10), 'pizz2': (45, -14, -.3, -10), 'bassoon': (70, -13, -.1, -13), 'clarinet': (71, -14, .15, -12), 'flute': (73, -11, .1, -9),
       'strings': (48, -18, 0, -8), 'bass': (33 if FILM != 'memory' else 32, -9, 0, -60), 'kit': (0, -9, 0, -17), 'shaker': (0, -25, .3, -16), 'brush': (40, -17, 0, -14)}
SR = 44100; LEN = int((SECONDS + 2.5) * SR)
def render(ins):
    prog = INS[ins][0]; ch = 9 if ins in ('kit', 'brush', 'shaker') else 0
    mid = mido.MidiFile(ticks_per_beat=480); tr = mido.MidiTrack(); mid.tracks.append(tr)
    tr.append(mido.MetaMessage('set_tempo', tempo=500000)); tr.append(mido.Message('program_change', program=prog, channel=ch))
    ev = sorted([(round(t * 960), 1, p, v) for t, d, p, v in EV[ins]] + [(round((t + d) * 960), 0, p, 0) for t, d, p, v in EV[ins]])
    now = 0
    for t, on, p, v in ev: tr.append(mido.Message('note_on' if on else 'note_off', note=p, velocity=v, channel=ch, time=t - now)); now = t
    with tempfile.TemporaryDirectory() as d:
        mid.save(d + '/a.mid')
        subprocess.run(['fluidsynth', '-ni', '-q', '-R', '0', '-C', '0', '-g', '.5', '-r', str(SR), '-O', 'float', '-T', 'raw', '-F', d + '/a.raw', SF, d + '/a.mid'], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        x = np.fromfile(d + '/a.raw', '<f4').reshape(-1, 2).astype(float)
    return np.pad(x, ((0, max(0, LEN - len(x))), (0, 0)))[:LEN]
def rms(x):
    """有在彈的時候多大聲"""
    p = np.sqrt((x[:len(x) // 4410 * 4410].reshape(-1, 4410, 2) ** 2).mean((1, 2))); p = p[p > p.max() * .05]
    return np.sqrt((p ** 2).mean())
def db(x): return 10 ** (x / 20)
from concurrent.futures import ThreadPoolExecutor
names = [i for i in EV if i != 'click']
with ThreadPoolExecutor(4) as ex: stems = dict(zip(names, ex.map(render, names)))
DRUM = {'kit': .0256, 'shaker': .0024, 'brush': .0194}
dry, wet = np.zeros((LEN, 2)), np.zeros((LEN, 2))
for i, x in stems.items():
    _, vol, pan, rev = INS[i]
    if os.environ.get('STEMS'): print(i, len(EV[i]), '個音，音量', rms(x).round(4))
    x = x * db(vol) / (DRUM.get(i) or rms(x)) * .6  # 鼓用固定的基準，不然只有幾下鈸的時候會被放大
    x = x * [min(1, 1 - pan), min(1, 1 + pan)]
    dry += x; wet += x * db(rev + 6)
for t, *_ in EV.get('click', []):  # 快門
    for o, g in ((0, 1), (.07, .8)):
        i = int((t + o) * SR); m = int(.025 * SR); dry[i:i + m] += (np.diff(rng.normal(size=m), prepend=0) * np.exp(-np.arange(m) / SR * 170) * g * .07)[:, None]
# 小房間的殘響
m = int(1.3 * SR); ir = rng.normal(size=(m, 2)) * np.exp(-np.arange(m) / SR * 5.2)[:, None]; ir[:int(.012 * SR)] = 0
F = lambda x, n_: np.fft.rfft(x, n_, axis=0)
size = LEN + m; f = np.fft.rfftfreq(size, 1 / SR)
band = (1 / np.sqrt(1 + (220 / np.maximum(f, 1)) ** 4) / np.sqrt(1 + (f / 6500) ** 4))[:, None]
mix = dry + np.fft.irfft(F(wet, size) * F(ir / np.sqrt((ir ** 2).sum(0)), size) * band, size, axis=0)[:LEN]
cut = int((SECONDS + .6) * SR); mix[cut:] *= np.linspace(1, 0, LEN - cut)[:, None]
with tempfile.TemporaryDirectory() as d:
    (mix / np.abs(mix).max() * .8).astype('<f4').tofile(d + '/m.raw')
    # 母帶：切掉手機放不出來的低頻，輕輕壓一下，音量統一
    chain = 'highpass=f=45,equalizer=f=280:t=q:w=1:g=-1.5,equalizer=f=4500:t=q:w=1:g=1.2,acompressor=threshold=-16dB:ratio=2:attack=15:release=160:makeup=1.5'
    src = ['-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', d + '/m.raw']
    log = subprocess.run(['ffmpeg', '-hide_banner', *src, '-af', chain + ',ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    gain = -15 - float(log.rsplit('I:', 1)[1].split('LUFS')[0])
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *src, '-af', f'{chain},volume={gain:.2f}dB,alimiter=limit=.84:level=0:attack=4:release=60:latency=1', '-ar', str(SR), '-c:a', 'pcm_s16le', OUT], check=True)
if os.environ.get('STEMS'):
    # 旋律的重拍有沒有踩在和弦音上
    for b in range(LAST + 1):
        for q, p, d in MEL[b]:
            tones = [h for h in half(b) if h[0] <= q < h[0] + h[1]][0][2]
            if q in (0, 2) and d >= 1 and p % 12 not in tones: print('小節', b, CH[b], '第', q, '拍不是和弦音', p)
print(f'{FILM}：{SECONDS} 秒，{LAST + 1} 小節，{BPM} BPM')
