import { describe, expect, it } from 'vitest'
import { BACKDROPS } from '../../components/mascot/backdropArt'
import { backdropStill } from '../../components/mascot/backdrop'
import { itemElement } from '../../components/journal/itemDom'
import { AP_CHEER, AP_FLYING, AP_FOUND, AP_LOST, AP_SITTING, AP_SQUASH } from '../../components/mascot/apei'
import { dollBox, dollInner, dollSvg, dressScene, wearThumb } from '../../components/mascot/doll'
import { DOLL_PARTS, PART_BOX, THUMB_BOX } from '../../components/mascot/wardrobeArt'
import { TD_BOOK, TD_HERO } from '../../components/today/art'
import { PLACE_SCENES } from '../../components/today/placeScenes'
import { ACHIEVEMENTS } from '../../data/achievements'
import { BACKS, SETS, WEARS } from '../../data/wardrobe'
import { buildCollection, type TripFacts } from '../collection'
import { cleanName, cleanOutfit, cleanWardrobe, homeOf, earnedPoints, emptyWardrobe, gearNames, joinBought, lookOf, MAX_LOOKS, outfitKey, ownedGear, pointsLeft, progress, setKeys } from '../wardrobe'

const facts = (o: Partial<TripFacts> = {}): TripFacts => ({ v: 1, title: '九州', start: '2026-07-04', end: '2026-07-08', places: [], moves: [], hits: {}, updatedAt: '', ...o })
const castle = (n: number) => Array.from({ length: n }, (_, i) => ({ n: `城 ${i}`, d: '2026-07-04', k: 'castle' as const }))
const collect = (...f: TripFacts[]) => buildCollection(Object.fromEntries(f.map((x, i) => [`t${i}`, x])), {})

describe('衣櫃', () => {
    it('什麼都沒收集時，只有一開始就有的', () => {
        const own = ownedGear(collect())
        expect(own.size).toBe([...WEARS, ...BACKS].filter(g => !g.need && !g.cost).length)
        expect(['hat:bamboo', 'bg:mountain', 'bg:sea', 'bg:city'].every(k => own.has(k))).toBe(true)
    })
    it('夠了才解鎖，沒夠時看得到現在幾個', () => {
        const need = WEARS.find(w => w.id === 'kabuto')!.need!
        expect(progress(need, collect(facts({ places: castle(2) })))).toEqual({ have: 2, goal: 3 })
        expect(ownedGear(collect(facts({ places: castle(2) }))).has('hat:kabuto')).toBe(false)
        expect(ownedGear(collect(facts({ places: castle(3) }))).has('hat:kabuto')).toBe(true)
    })
    it('去過京都有和傘；冬天出門有雪國', () => {
        const kyoto = { n: '清水寺', d: '2026-01-05', la: 34.9949, ln: 135.785 }
        const own = ownedGear(collect(facts({ start: '2026-01-04', end: '2026-01-06', places: [kyoto] })))
        expect(own.has('hand:wagasa')).toBe(true)
        expect(own.has('bg:snow')).toBe(true)
        expect(ownedGear(collect(facts({ places: [{ ...kyoto, d: '2026-07-05' }] }))).has('bg:snow')).toBe(false)
    })
    it('條件用到的成就都存在', () => {
        const ids = new Set(ACHIEVEMENTS.map(a => a.id))
        for (const g of [...WEARS, ...BACKS]) if (g.need && 'ach' in g.need) expect(ids.has(g.need.ach), g.name).toBe(true)
    })
    it('貼紙 1 點、成就 5 點；換過的扣掉，不會變負的', () => {
        const c = collect(facts({ places: castle(3), hits: { first: '2026-07-04' } }))
        expect(earnedPoints(c)).toBe(c.stickers.filter(s => s.type !== 'ach').length + c.stickers.filter(s => s.type === 'ach').length * 5)
        expect(earnedPoints(c)).toBe(8)
        expect(pointsLeft(c, { 'neck:bow': 5 })).toBe(3)
        expect(pointsLeft(c, { 'neck:bow': 10 })).toBe(0)
    })
    it('生活服裝要換了才有；每件都是二選一：要條件或要點數', () => {
        const c = collect(facts({ places: castle(3) }))
        expect(ownedGear(c).has('hat:cap')).toBe(false)
        expect(ownedGear(c, { 'hat:cap': 15 }).has('hat:cap')).toBe(true)
        expect(WEARS.some(w => w.need && w.cost)).toBe(false)
        expect(new Set(WEARS.map(w => w.id)).size).toBe(WEARS.length)
    })
    it('套裝的每一件都存在、部位對、條件和整套一樣，達成就整套都有', () => {
        for (const s of SETS) for (const [slot, id] of Object.entries(s.on)) {
            const w = WEARS.find(x => x.id === id)
            expect([w?.slot, w?.need], `${s.name} ${id}`).toEqual([slot, s.need])
        }
        const own = ownedGear(collect(facts({ places: castle(5) }))), ninja = SETS.find(s => s.id === 'ninja')!
        expect(setKeys(ninja.on).every(k => own.has(k))).toBe(true)
        expect(gearNames([...setKeys(ninja.on), 'hat:kabuto'])).toEqual(['忍者套裝', '武士頭盔'])
    })
    it('日本、台灣套裝只算那個國家的城市', () => {
        const at = (la: number, ln: number) => ({ n: `${la}`, d: '2026-07-04', la, ln })
        const c = collect(facts({ places: [at(35.0116, 135.7681), at(34.6937, 135.5023), at(35.6812, 139.7671), at(25.033, 121.5654)] }))
        const need = (id: string) => progress(SETS.find(s => s.id === id)!.need!, c)
        expect(need('festa')).toEqual({ have: 3, goal: 5 })
        expect(need('nezha')).toEqual({ have: 1, goal: 5 })
        expect(need('space')).toEqual({ have: 4, goal: 10 })
    })
    it('兩台裝置各換一件，兩件都留；亂掉的紀錄會整理', () => {
        const a = cleanWardrobe({ on: { hat: 'knit' }, buy: { 'hat:cap': 15, 'hat:kabuto': 1, evil: 3 } }), b = cleanWardrobe({ buy: { 'feet:socks': 'x' } })
        expect(a.buy).toEqual({ 'hat:cap': 15 })
        expect(b.buy).toEqual({ 'feet:socks': 10 })
        expect(joinBought(a, b)).toEqual({ ...a, buy: { 'hat:cap': 15, 'feet:socks': 10 } })
        expect(joinBought(a, a)).toBe(a)
        // 沒換過就不寫這一欄，舊的規則才收得下
        expect(cleanWardrobe({ buy: {} })).not.toHaveProperty('buy')
    })
    it('存檔亂掉也讀得回來', () => {
        expect(cleanWardrobe(null)).toEqual(emptyWardrobe())
        const w = cleanWardrobe({ on: { hat: 'evil', feet: 'boots', x: 1 }, bg: 5, saved: [null, { id: 1, name: '  ', on: { hat: 'knit' }, bg: 'sea' }, ...Array(20).fill({})] })
        expect(w.on).toEqual({ feet: 'boots' })
        expect(w.bg).toBe('meadow')
        expect(w.saved.length).toBe(MAX_LOOKS)
        expect(w.saved[0]).toEqual({ id: '1', name: '穿搭 1', on: { hat: 'knit' }, bg: 'sea' })
    })
    it('還沒拿到的會拿掉；同一套不管順序都一樣；名字太長會截', () => {
        expect(cleanOutfit({ hat: 'kabuto', feet: 'slip' }, new Set(['feet:slip']))).toEqual({ feet: 'slip' })
        expect(outfitKey({ hat: 'knit', feet: 'slip' })).toBe(outfitKey({ feet: 'slip', hat: 'knit' }))
        expect(cleanName('一二三四五六七八九十一二三')).toHaveLength(12)
        expect(lookOf({ art: 'station' })).toEqual({ hat: 'station', back: 'pack' })
        expect(lookOf({ art: '沒有這套' })).toEqual({})
    })
})

describe('阿琵的圖', () => {
    it('每件裝扮都有圖、有範圍、有縮圖；每個背景都有圖', () => {
        for (const w of WEARS) {
            expect(DOLL_PARTS.some(([when]) => when.split('&').includes(`${w.slot}:${w.id}`)), w.name).toBe(true)
            // 衣服都在身體範圍裡，不用另外撐大
            if (w.slot !== 'body') expect(PART_BOX[`${w.slot}:${w.id}`], w.name).toHaveLength(4)
            expect(THUMB_BOX[w.id], w.name).toBeTruthy()
            expect(wearThumb(w.slot, w.id), w.name).toMatch(/<(path|rect|circle|ellipse)/)
        }
        for (const b of BACKS) {
            expect(BACKDROPS[b.id], b.name).toHaveLength(2)
            // 每個背景都有會動的東西，小圖則完全不動
            expect(BACKDROPS[b.id][1], b.name).toContain('class="wb-')
            expect(backdropStill(b.id), b.name).not.toContain('class=')
        }
    })
    it('同一頁兩隻的 id 不會撞；手札上的會動，縮圖和存成圖片的不動', () => {
        const ids = (s: string) => [...s.matchAll(/id="([^"]+)"/g)].map(m => m[1])
        const a = ids(dollInner({ hand: 'bag', body: 'yukata' })), b = ids(dollInner({ hand: 'bag', body: 'yukata' }))
        expect(a.length).toBeGreaterThan(0)
        expect(a.some(x => b.includes(x))).toBe(false)
        expect(dollSvg({ hat: 'knit' })).not.toContain('class=')
        expect(dollInner({ hat: 'knit' }, true)).toContain('class=')
        const e = itemElement({ id: 'a', t: 'ap', x: 0, y: 0, r: 0, s: 1, on: { hat: 'knit' } }, () => '')
        for (const c of ['ap-eye', 'ap-crest', 'ap-head', 'ap-arm']) expect(e.querySelector(`.jn-ap .${c}`), c).toBeTruthy()
    })
    it('撐傘時貼紙範圍變大', () => {
        expect(dollBox({ hand: 'umbrella' })[3]).toBeGreaterThan(dollBox({})[3])
    })
    it('今天頁的插圖換得上主畫面那一套的頭、臉、脖子', () => {
        const hat = wearThumb('hat', 'bamboo').match(/d="[^"]+"/)![0], knit = wearThumb('hat', 'knit').match(/d="[^"]+"/)![0]
        for (const scene of [TD_HERO, TD_BOOK, ...Object.values(PLACE_SCENES).map(s => s.art)]) {
            expect(dressScene(scene, { hat: 'bamboo' })).toBe(scene)
            expect(dressScene(scene, {})).not.toContain(hat)
            const worn = dressScene(scene, { hat: 'knit', neck: 'scarf', feet: 'boots' })
            expect(worn).toContain(knit)
            expect(worn).not.toContain(hat)
            // 圍巾在頭的後面
            expect(worn.indexOf('128px 106px')).toBeLessThan(worn.indexOf(knit))
        }
    })
    it('沒畫帽子的姿勢（出發前收行李、空白的一天、飛行）也戴得上', () => {
        const knit = wearThumb('hat', 'knit').match(/d="[^"]+"/)![0]
        for (const pose of [AP_SQUASH, AP_SITTING, AP_LOST, AP_FOUND, AP_CHEER, AP_FLYING]) {
            const worn = dressScene(pose, { hat: 'knit' })
            expect(worn).toContain(knit)
            // 在頭那一組裡面，才會跟著點頭
            expect(worn.indexOf(knit)).toBeGreaterThan(worn.indexOf('class="ap-head"'))
            expect(worn.match(/<g[\s>]/g)!.length).toBe(worn.match(/<\/g>/g)!.length)
            expect(dressScene(pose, {})).toBe(pose)
        }
    })
    it('主畫面放選好的那一套，沒選就第一套；只會有一套', () => {
        const look = (id: string, home?: unknown) => ({ id, name: id, on: {}, bg: 'sea', home })
        const saved = (...l: object[]) => cleanWardrobe({ saved: l }).saved
        expect(homeOf([])).toBeUndefined()
        expect(homeOf(saved(look('a'), look('b')))?.id).toBe('a')
        expect(homeOf(saved(look('a'), look('b', true), look('c', true)))?.id).toBe('b')
        expect(saved(look('a', 1), look('b', true), look('c', true)).map(l => l.home)).toEqual([undefined, true, undefined])
    })
})
