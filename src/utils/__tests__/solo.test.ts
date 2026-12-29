import { describe, expect, it } from 'vitest'
import { SOLO_FRAMES, SOLO_PARTS, soloPart } from '../../data/soloClues'
import { colorPct } from '../../components/secret/solo/photo'
import { filmRoll, framedPhoto, postcard, soloPoster, soloSheet } from '../../components/secret/solo/soloArt'
import { FRAME_OK, bestCrop, cropOf, frameOff, mixTiles, ringIn, ringTip, rollOf, turnScale, type Ring } from '../soloFrame'
import { BLUR, develop, lightOf, sharpOf } from '../soloTone'
import { LETTERS, angleOff, ask, bearing, canFilm, canMeet, drawTask, filmLeft, kmText, newDay, newLetter, newSolo, planOf, readSolo, soloFactOf, soloHits, soloStars, triples, type SoloGame } from '../solo'

const rng = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
const day = (i: number) => `2026-05-0${i}`
const game = (last = day(5), o = {}, r = rng(7)) => newSolo({ city: '台南', name: '小安', mood: 1, start: day(1), last, ...o }, r)
/** 一天玩完：三封都拿兩顆星，猜對或猜錯 */
function play(g: SoloGame, d: string, won = true, star = 2) {
  const n = newDay(g, d, rng(3))
  g.days.push(n)
  for (let i = 0; i < LETTERS; i++) n.l.push({ ...newLetter(g, 'color', rng(i + 1)), star })
  n.q.forEach(q => { q.won = won })
  n.done = true
}

describe('昨天的旅人：線索', () => {
  it.each(SOLO_PARTS.flatMap(p => p.items.map(a => [p.s, a] as const)))('%s 的 %s：三封湊起來只剩它，少一封就分不出來', (s, a) => {
    expect(triples(s, a).length).toBeGreaterThan(0)
    for (let seed = 1; seed <= 30; seed++) {
      const q = ask(s, a, rng(seed * 97)), fits = (cs: number[]) => q.o.filter(x => cs.every(c => soloPart(s).clues[c].fit.includes(x)))
      expect(new Set(q.o).size).toBe(6)
      expect(fits(q.c)).toEqual([a])
      for (const c of q.c) expect(fits(q.c.filter(x => x !== c)).length).toBeGreaterThan(1)
    }
  })
  it('他不會跟主角戴一樣的斗笠', () => { for (let i = 1; i < 200; i++) expect(game(day(5), {}, rng(i * 31)).on.hat).not.toBe('bamboo') })
})

describe('昨天的旅人：天數和星星', () => {
  it('天數少就一晚猜兩樣', () => {
    expect([1, 2, 3, 5].map(n => planOf(day(1), day(n)))).toEqual([2, 4, 5, 5])
    expect(newDay(game(day(1)), day(1)).q).toHaveLength(2)
    expect(newDay(game(), day(1)).q).toHaveLength(1)
  })
  it.each([1, 2, 3, 5])('%i 天的行程玩得完，最後一晚才見得到他', n => {
    const g = game(day(n))
    for (let i = 1; i <= n; i++) { expect(canMeet(g, day(i))).toBe(false); play(g, day(i)) }
    expect(canMeet(g, day(n))).toBe(true)
    expect(g.days.flatMap(d => d.q.map(q => q.s)).length).toBe(g.plan)
  })
  it('全部猜對、沒跳過：郵票都有顏色、有海報，三枚勳章', () => {
    const g = game(day(2))
    play(g, day(1)); play(g, day(2)); g.end = day(2)
    const f = soloFactOf(g)
    expect([f.ok, f.got, f.day, f.stars]).toEqual([true, [2, 2, 2, 2, 0], [1, 1, 2, 2, 0], soloStars(g)])
    expect(soloStars(g)).toBe(2 * (3 * 2 + 2 * 3))
    expect(Object.keys(soloHits(g)).sort()).toEqual(['noskip', 'seethru', 'yesterday'])
  })
  it('猜錯一晚、跳過一站：還是走得完，只是少了海報和兩枚勳章', () => {
    const g = game(day(2))
    play(g, day(1), false); play(g, day(2), true, 0); g.end = day(2)
    expect(soloFactOf(g).ok).toBe(false)
    expect(Object.keys(soloHits(g))).toEqual(['yesterday'])
  })
})

describe('昨天的旅人：小挑戰', () => {
  const at = { hour: 10, gap: true, sensor: true }
  it('同一天不重複；沒感應、沒上一站、晚上、安靜一點的不會抽到做不了的', () => {
    for (let i = 1; i < 60; i++) {
      const r = rng(i * 13), g = game(), d = newDay(g, day(1))
      g.days.push(d)
      for (let k = 0; k < 3; k++) d.l.push({ ...newLetter(g, 'color'), k: drawTask(g, d, at, [], r) })
      expect(new Set(d.l.map(l => l.k)).size).toBe(3)
      const photos = d.l.filter(l => ['color', 'flip', 'where', 'hide', 'puzzle', 'shoot'].includes(l.k)).length
      expect(photos).toBeLessThan(3)
      expect(d.l.filter(l => l.k === 'shoot')).toHaveLength(1)
      expect(['point', 'tea', 'far', 'coin', 'say']).not.toContain(drawTask(game(day(5), { mood: 0 }), newDay(g, day(1)), { hour: 22, gap: false, sensor: false }, [], r))
    }
  })
  it('底片每天一張、題目不重複；熱鬧一點也有，換掉了那天就不再出', () => {
    for (let i = 1; i < 40; i++) {
      const r = rng(i * 29), g = game(day(5), { mood: 2 })
      for (let n = 1; n <= 5; n++) {
        const d = newDay(g, day(n), r)
        g.days.push(d)
        for (let k = 0; k < 3; k++) d.l.push(newLetter(g, drawTask(g, d, at, [], r), r))
        expect(d.l.map(l => l.k)).toEqual(expect.arrayContaining(['shoot', 'say']))
      }
      expect(new Set(g.days.flatMap(d => d.l.filter(l => l.k === 'shoot').map(l => l.n))).size).toBe(5)
      const d = { ...newDay(g, day(1), r), nofilm: true }
      for (let k = 0; k < 3; k++) d.l.push(newLetter(g, drawTask(g, d, at, [], r), r))
      expect(d.l.some(l => l.k === 'shoot')).toBe(false)
    }
  })
  it('再補拍：今天的拍過才有，題目不重複，不算星星，14 張拍完就沒了', () => {
    const g = game(), d = newDay(g, day(1))
    g.days.push(d)
    expect(canFilm(g, d)).toBe(false)
    d.l.push({ o: 0, k: 'shoot', n: 3, star: 2 })
    expect([canFilm(g, d), filmLeft(g).length, filmLeft(g).includes(3)]).toEqual([true, SOLO_FRAMES.length - 1, false])
    const was = soloStars(g)
    d.more = filmLeft(g).map(n => ({ o: 0, k: 'shoot', n, star: 0 }))
    expect([canFilm(g, d), soloStars(g)]).toEqual([false, was])
    expect(readSolo(JSON.parse(JSON.stringify(g)))).toEqual(g)
  })
  it('玩五天，除了每天的底片，其他的輪流，十二種至少玩到九種', () => {
    for (let i = 1; i < 60; i++) {
      const r = rng(i * 11), g = game()
      for (let n = 1; n <= 5; n++) {
        const d = newDay(g, day(n), r)
        g.days.push(d)
        for (let k = 0; k < 3; k++) d.l.push({ ...newLetter(g, drawTask(g, d, at, [], r), r), star: 1 })
      }
      expect(new Set(g.days.flatMap(d => d.l.map(l => l.k))).size).toBeGreaterThanOrEqual(9)
    }
  })
  it('拼圖打散後沒有一塊在原位', () => {
    for (let i = 1; i < 50; i++) { const t = mixTiles(9, rng(i * 17)); expect([...t].sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]); expect(t.some((p, k) => p === k)).toBe(false) }
  })
  it('構圖：放對地方算準，放錯不算', () => {
    const good = { thirds: [1 / 3, 2 / 3], center: [.5, .5], mirror: [.5, .9], lead: [2 / 3, 1 / 3, .1, 1], diag: [.8, .15, .2, .85], frame: [.55, .55], space: [.85, .8], layer: [.5, .4], tri: [.2, .8, .5, .2, .8, .8], spiral: [.724, .276], small: [.5, .5, .5, .65], low: [.5, .75], look: [.3, .5, .6, .5], odd: [1 / 3, 2 / 3] }, bad = { thirds: [.5, .5], center: [.2, .5], mirror: [.7, .5], lead: [2 / 3, 1 / 3, .5, .5], diag: [.5, .1, .5, .9], frame: [.1, .1], space: [.5, .5], layer: [.5, .95], tri: [.2, .5, .5, .52, .8, .5], spiral: [.5, .5], small: [.5, .2, .5, .8], low: [.5, .4], look: [.75, .5, .95, .5], odd: [.5, .5] }, pts = (a: number[]) => Array.from({ length: a.length / 2 }, (_, i) => a.slice(i * 2, i * 2 + 2))
    for (const { id, more } of SOLO_FRAMES) { expect(pts(good[id])).toHaveLength(1 + (more?.length || 0)); expect(frameOff(id, pts(good[id]))).toBeLessThan(FRAME_OK); expect(frameOff(id, pts(bad[id]))).toBeGreaterThan(FRAME_OK) }
  })
  it('圈主角：高塔壓在線上就算；太大、碰到邊會提醒；幫忙對準不會切到圈起來的', () => {
    const tower: Ring = [.28, .05, .4, .9]
    expect(frameOff('thirds', [[.34, .475]], tower)).toBeLessThan(FRAME_OK)
    expect(frameOff('thirds', [[.34, .475]])).toBeGreaterThan(FRAME_OK)
    expect(frameOff('space', [[.8, .6]], [.4, .3, 1, .9])).toBeGreaterThan(FRAME_OK)
    expect(ringTip('thirds', [.1, .1, .9, .9])).toContain('太大')
    expect(ringTip('center', [0, .3, .4, .8])).toContain('邊')
    expect(ringTip('center', [.3, .3, .7, .7])).toBe('')
    let done = 0
    for (let i = 1; i < 80; i++) {
      const r = rng(i * 31), x = r() * .5, y = r() * .5, b: Ring = [x, y, x + .1 + r() * .4, y + .1 + r() * .4], c = bestCrop('thirds', [[(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]], 4000, 3000, 4 / 3, b)
      if (!c) continue
      done++
      const k = ringIn(b, 4000, 3000, cropOf(4000, 3000, 4 / 3, c.z, c.cx, c.cy))
      expect(Math.min(k[0], k[1], 1 - k[2], 1 - k[3])).toBeGreaterThanOrEqual(-1e-6)
    }
    expect(done).toBeGreaterThan(20)
  })
  it('水平線：直拿是 0，順時針是正的，畫面跟著轉就抵掉，平放看不出來', () => {
    expect(rollOf(90, 0, 0)).toBeCloseTo(0)
    expect(rollOf(80, 23.4, 0)!).toBeCloseTo(4, 0)
    expect(rollOf(0, 90, 0)).toBeCloseTo(90)
    expect(rollOf(0, -90, 90)).toBeCloseTo(0)
    expect(rollOf(0, 0, 0)).toBeNull()
    expect(turnScale(4, 3, 0)).toBe(1)
    expect(turnScale(4, 3, 5)).toBeGreaterThan(1.1)
  })
  it('幫忙對準：裁完真的對準，也不會裁到主角；太靠邊就不硬裁', () => {
    const c = bestCrop('thirds', [[.5, .5]], 4000, 3000, 3 / 4)!, k = cropOf(4000, 3000, 3 / 4, c.z, c.cx, c.cy)
    expect(frameOff('thirds', [[(2000 - k.x) / k.w, (1500 - k.y) / k.h]])).toBeLessThan(FRAME_OK)
    expect(c.z).toBeLessThanOrEqual(1.35)
    expect(bestCrop('center', [[.02, .02]], 3000, 4000, 3 / 4)).toBeNull()
  })
  it('洗照片：暗的變亮、夜景還是暗的、原本不動；糊的認得出來', () => {
    const w = 64, make = (f: (x: number, y: number) => number) => Uint8ClampedArray.from({ length: w * w * 4 }, (_, i) => i % 4 === 3 ? 255 : f((i >> 2) % w, Math.floor((i >> 2) / w)))
    const dark = make((x, y) => 10 + (x + y) * .7), was = lightOf(dark).mid, keep = make((x, y) => 10 + (x + y) * .7)
    develop(dark, w, 'raw', lightOf(dark)); expect(dark).toEqual(keep)
    develop(dark, w, 'plain', lightOf(dark)); expect(lightOf(dark).mid).toBeGreaterThan(was + 10)
    const night = make((x, y) => x > 58 && y > 50 ? 250 : 18)
    develop(night, w, 'plain', lightOf(night)); expect(lightOf(night).mid).toBeLessThan(45)
    expect(sharpOf(make(x => x % 16 < 8 ? 40 : 200), w)).toBeGreaterThan(BLUR)
    expect(sharpOf(make(x => 120 + 60 * Math.sin(x / 10)), w)).toBeLessThan(BLUR)
  })
  it('補拍的底片：接成一捲，地名不會變成程式；玩之前看不到構圖的名字', () => {
    const l = { o: 0, k: 'shoot' as const, star: 2 as const, at: '<img src=x>' }, svg = filmRoll([0, 1, 2, 3].map(n => ({ l: { ...l, n }, url: 'data:image/jpeg;base64,AAAA', d: day(1) })), '<img>')
    expect(svg).toContain('補拍了 4 格')
    expect(svg + framedPhoto({ l: { ...l, n: 0 }, url: '', d: day(1) }, '福岡')).not.toContain('<img')
    for (const f of SOLO_FRAMES) expect(f.t + f.say + f.how).not.toContain(f.real)
  })
  it('裁照片：不會裁到外面，比例是對的', () => {
    for (const [w, h] of [[4000, 3000], [3000, 4000], [720, 720]]) for (const ar of [3 / 4, 4 / 3]) for (const z of [1, 2.5]) for (const c of [-1, .3, 2]) {
      const k = cropOf(w, h, ar, z, c, c)
      expect(k.w / k.h).toBeCloseTo(ar)
      expect(Math.min(k.x, k.y)).toBeGreaterThanOrEqual(-1e-6)
      expect(k.x + k.w).toBeLessThanOrEqual(w + 1e-6)
      expect(k.y + k.h).toBeLessThanOrEqual(h + 1e-6)
    }
  })
  it('以前抽到、還沒做的端一杯茶換成別的；做過的留著', () => {
    const g = game(), d = newDay(g, day(1))
    g.days.push(d)
    d.l.push({ o: 0, k: 'tea', n: 0, star: 2, at: '神社' }, { o: 1, k: 'tea', n: 0 })
    const back = readSolo(JSON.parse(JSON.stringify(g)))!
    expect(back.days[0].l.map(l => l.k)).toEqual(['tea', 'sketch'])
    expect(postcard(back, back.days[0], [])).toContain('沒灑光的茶')
  })
  it('方向和距離', () => {
    expect(Math.round(bearing({ la: 23, ln: 120 }, { la: 24, ln: 120 }))).toBe(0)
    expect(Math.round(bearing({ la: 0, ln: 120 }, { la: 0, ln: 121 }))).toBe(90)
    expect([angleOff(350, 10), angleOff(90, 270)]).toEqual([20, 180])
    expect([kmText(.42), kmText(2.13), kmText(20.6)]).toEqual(['420 公尺', '2.1 公里', '21 公里'])
  })
})

describe('昨天的旅人：存檔和圖', () => {
  it('讀得回來；壞掉的當沒有', () => {
    const g = game()
    play(g, day(1))
    expect(readSolo(JSON.parse(JSON.stringify(g)))).toEqual(g)
    for (const bad of [null, {}, { ...g, v: 2 }, { ...g, on: { ...g.on, hat: '<b>' } }]) expect(readSolo(bad)).toBeNull()
  })
  it('地名、名字、寫的話不會變成程式', () => {
    const x = '<img src=x onerror=alert(1)>', g = game(day(2), { city: x, name: x })
    play(g, day(1)); play(g, day(2)); g.end = day(2)
    g.days[0].say = x
    g.days[0].l[0].at = x
    g.days[0].l[0].r = { t: x }
    const f = soloFactOf(g)
    for (const svg of [soloSheet(f), soloPoster(f), postcard(g, g.days[0], [])]) expect(svg).not.toContain('<img')
  })
})

describe('昨天的旅人：顏色獵人', () => {
  const W = 20, paint = (r: number, g: number, b: number) => Array.from({ length: W * W }, () => [r, g, b, 255]).flat()
  it('整張都是那個顏色是滿的，灰色和別的顏色不算', () => {
    expect(colorPct(paint(200, 55, 45), W, [.5, .5], -20, 16)).toBeGreaterThan(95)
    expect(colorPct(paint(63, 127, 176), W, [.5, .5], -20, 16)).toBe(0)
    expect(colorPct(paint(128, 128, 128), W, [.5, .5], -20, 16)).toBe(0)
  })
})
