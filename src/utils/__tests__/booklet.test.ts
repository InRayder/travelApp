import { describe, expect, it } from 'vitest'
import type { Day, Event } from '../../stores/types'
import { BOARD_COLS, bingoCard, bingoPool, boardAt, boardOf, cleanPages, defaultPages, INNER, MAX_BOOKS, missingDays, missionsOf, newGame, packDays, placeFor, playTurn, putPage, SHEET_ORDER, swapPages, tripBrief, type InnerPage, type Square } from '../booklet'

const ev = (time: string, title: string, category: Event['category'] = 'fun') => ({ id: title, time, title, category }) as unknown as Event
const day = (i: number, n: number) => ({ dateStr: `1/${i + 4} (Mon)`, events: Array.from({ length: n }, (_, k) => ev(`${String(9 + k).padStart(2, '0')}:00`, `第${i}天${k}站`)) }) as unknown as Day

describe('一張紙折八頁', () => {
    // 折好以後，每一張葉片的正反面要是連著的兩頁；兩頁在紙上會貼在一起（同一格的隔壁或上下）
    it('八頁各一次，折起來才會照順序', () => {
        expect([...SHEET_ORDER].sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
        const at = (n: number) => { const i = SHEET_ORDER.indexOf(n); return { col: i % 4, top: i < 4 } }
        // 沒剪開的上下兩格（最左、最右欄）中間是折線，頁碼相連
        expect([at(5).col, at(6).col]).toEqual([0, 0])
        expect([at(1).col, at(2).col]).toEqual([3, 3])
        // 攤開看到的 2|3、4|5 在上排、6|7 在下排，都是隔壁
        for (const [a, b] of [[2, 3], [4, 5], [6, 7]]) { expect(at(a).top).toBe(at(b).top); expect(Math.abs(at(a).col - at(b).col)).toBe(1) }
        // 上排倒著印，左右相反
        expect(at(2).col).toBeGreaterThan(at(3).col)
        expect(at(6).col).toBeLessThan(at(7).col)
    })
})

describe('行程頁', () => {
    it('短的兩天放一頁，每一天都在而且照時間排', () => {
        const pages = packDays([day(0, 5), day(1, 6), day(2, 4)])
        expect(pages.flatMap(p => p.blocks.map(b => b.index))).toEqual([0, 1, 2])
        expect(pages.length).toBeLessThan(3)
        expect(pages[0].blocks[0]).toMatchObject({ date: '1/4', more: 0 })
    })
    it('一天太多站，寫還有幾站，數字對得起來', () => {
        const [p] = packDays([day(0, 40)])
        expect(p.blocks[0].stops.length + p.blocks[0].more).toBe(40)
        expect(p.blocks[0].more).toBeGreaterThan(0)
    })
    it('沒有行程也不會壞', () => { expect(packDays([])).toEqual([]); expect(packDays([{ dateStr: '', events: [] } as unknown as Day])[0].blocks[0].date).toBe('第 1 天') })
})

describe('放哪幾頁', () => {
    it('預設補滿一張紙，行程多就多一張', () => {
        expect(defaultPages(3)).toEqual(['day:0', 'day:1', 'day:2', 'help', 'bingo', 'mission'])
        expect(defaultPages(5)).toHaveLength(INNER * 2)
        expect(defaultPages(200).length).toBeLessThanOrEqual(INNER * MAX_BOOKS)
    })
    it('存過的排法：認不得、重複、已經沒有的行程頁都拿掉再補滿', () => {
        const out = cleanPages(['day:0', 'day:9', 'bingo', 'bingo', '<b>', 3, 'diet', 'blank', 'blank'], 2)!
        expect(out.slice(0, 4)).toEqual(['day:0', 'bingo', 'blank', 'blank'])
        expect(out).toHaveLength(INNER)
        expect(out).not.toContain('diet')
        expect(cleanPages('x', 2)).toBeNull()
        expect(missingDays(out, 2)).toEqual([1])
    })
    it('換成已經在書裡的頁就對調；移到外面不動', () => {
        const p = defaultPages(3)
        expect(putPage(p, 0, 'help').slice(0, 4)).toEqual(['help', 'day:1', 'day:2', 'day:0'])
        expect(putPage(p, 0, 'gift')[0]).toBe('gift')
        expect(swapPages(p, 0, 1).slice(0, 2)).toEqual(['day:1', 'day:0'])
        expect(swapPages(p, 0, -1)).toBe(p)
        expect(swapPages(p, 5, 6)).toBe(p)
    })
})

describe('賓果和任務', () => {
    const days = [{ dateStr: '1/4', events: [ev('09:00', '櫛田神社'), ev('12:00', '一蘭拉麵', 'food')] } as unknown as Day]
    it('16 格不重複，第 6 格送的；同一個人每次一樣，不同人不一樣', () => {
        const pool = bingoPool(days, 'jp'), a = bingoCard(pool, 'x:a')
        expect(a).toHaveLength(16)
        expect(a[5]).toBeNull()
        expect(new Set(a).size).toBe(16)
        expect(a).toContain('一蘭拉麵吃光光')
        expect(bingoCard(pool, 'x:a')).toEqual(a)
        expect(bingoCard(pool, 'x:b')).not.toEqual(a)
    })
    it('沒有行程也湊得滿', () => { expect(new Set(bingoCard(bingoPool([], 'xx'), 'k')).size).toBe(16) })
    it('旅伴抽到的不一樣，也不會叫人對自己做', () => {
        const people = ['小安', '小美', '阿凱'].map(n => ({ id: n, name: n })), all = people.map((_, i) => missionsOf(people, i, 's'))
        expect(new Set(all.flat()).size).toBe(9)
        all.forEach((list, i) => list.forEach(t => { expect(t).not.toContain(people[i].name); expect(t).not.toContain('{') }))
        expect(missionsOf(people.slice(0, 1), 0, 's')).toHaveLength(3)
    })
})

describe('雙六', () => {
    it('格子數是 7 的倍數，頭尾固定，站太多會挑', () => {
        for (const n of [0, 3, 12, 60]) {
            const b = boardOf([day(0, n)])
            expect(b.length % BOARD_COLS).toBe(0)
            expect(b.length).toBeLessThanOrEqual(28)
            expect([b[0].name, b[b.length - 1].name]).toEqual(['出發', '到家'])
        }
        expect([boardAt(6), boardAt(7), boardAt(13)]).toEqual([{ row: 0, col: 6 }, { row: 1, col: 6 }, { row: 1, col: 0 }])
    })
    const sq = (o: Partial<Square> = {}): Square => ({ name: '', day: 0, icon: '', say: '', ...o })
    it('前進後退、停一次、再走一次、先到先贏', () => {
        const b = [sq(), sq({ go: 2 }), sq({ stop: true }), sq({ again: true }), sq({ go: -9 }), sq()]
        let r = playTurn(newGame(2), b, 1)
        expect([r.landed, r.game.at[0], r.game.turn]).toEqual([1, 3, 1])
        r = playTurn(r.game, b, 2)
        expect([r.game.rest, r.game.turn]).toEqual([[false, true], 0])
        r = playTurn(r.game, b, 1)
        expect([r.game.at[0], r.skipped, r.game.turn]).toEqual([0, [1], 0])
        r = playTurn(r.game, b, 3)
        expect([r.game.turn, r.game.winner]).toEqual([0, null])
        r = playTurn(r.game, b, 3)
        expect(r.game.winner).toBe(0)
        expect(playTurn(r.game, b, 1).game).toBe(r.game)
    })
    it('一個人玩停一次也不會卡住', () => { expect(playTurn(newGame(1), [sq(), sq({ stop: true }), sq()], 1).game).toMatchObject({ turn: 0, rest: [false] }) })
})

describe('請 Claude 做的頁', () => {
    it('還沒讀好時先留著，讀好了沒有的才拿掉', () => {
        const raw = ['day:0', 'b_abc123', 'b_gone00', 'help']
        expect(cleanPages(raw, 1)!.slice(0, 4)).toEqual(raw)
        expect(cleanPages(raw, 1, { made: ['b_abc123'] })!.slice(0, 3)).toEqual(['day:0', 'b_abc123', 'help'])
    })
    it('放進書裡時不會換掉行程和應急頁', () => {
        const pages: InnerPage[] = ['day:0', 'day:1', 'help', 'bingo', 'mission', 'b_abc123']
        expect(placeFor(pages, 3)).toBe(3)
        expect(placeFor(pages, 0)).toBe(4)
        expect(placeFor(pages, null)).toBe(4)
        expect(placeFor(pages, 5)).toBe(4)
        expect(placeFor(['day:0', 'blank', 'say', 'help'], null)).toBe(1)
        expect(placeFor(['day:0', 'day:1'], null)).toBe(1)
    })
    it('給 Claude 看的行程只有站名和時間', () => {
        const d = { dateStr: '1/4 (Mon)', events: [{ ...ev('12:00', '一蘭'), cost: 777, notes: '備註X', booking: { code: 'CODE9' } }, ev('10:00', '門司港')] } as unknown as Day
        expect(tripBrief('九州', { country: '日本', city: '福岡' }, [d])).toBe('九州（日本 福岡）\n第 1 天 1/4 (Mon)：10:00 門司港、12:00 一蘭')
    })
})
