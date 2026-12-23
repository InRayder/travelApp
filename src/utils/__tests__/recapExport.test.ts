import { describe, it, expect } from 'vitest'
import { recapExportText, type ExportOptions } from '../recapExport'
import { buildRecap } from '../recap'
import { createDefaultCurrencies } from '../../stores/tripCore/defaults'

const ev = (id: string, title: string, category: string, transports: any[] = []) => ({ id, title, category, time: '10:00', transports })
const recap = buildRecap({
    title: '九州', startDate: '2027-01-04', base: 'JPY', people: 2, categories: [{ id: 'food', name: '美食' }] as any, guides: {}, currencies: createDefaultCurrencies(),
    days: [{ dateStr: '1/4', highlight: null, events: [
        ev('a', '一蘭拉麵', 'food', [{ type: 'public', duration: 20 }]),
        ev('b', '博多秘密旅館 302 房', 'hotel'), ev('c', 'BR106 ABC123', 'flight'),
    ] }] as any,
    expenses: [{ id: 'x', title: '私人收據', amount: 900, currency: 'JPY', category: 'food', date: '2027-01-04', payer: 'me', split: [] }] as any,
    diaries: [
        { date: '2027-01-04', uid: 'me', name: '小明', text: '湯好濃\n再來一碗', mood: 'great', ratings: { a: 'up' }, photos: [{ url: 'https://x/secret.jpg' }] },
        { date: '2027-01-04', uid: 'u2', name: '阿凱', text: '旅伴的秘密', mood: 'tired', ratings: { a: 'up' }, photos: [] },
    ],
})
const make = (o: Partial<ExportOptions> = {}) => recapExportText(recap, {
    goal: 'ig', myUid: 'me', showOthers: false, showSpend: true, travelers: ['小明', '阿凱'], dateRange: '2027/1/4', money: n => `¥${n}`, ...o,
})

describe('回顧匯出成文字', () => {
    it('預設不放旅伴的名字和日記；住宿、航班、單筆花費、照片網址都不出現', () => {
        const t = make()
        expect(t).toContain('去了：一蘭拉麵')
        expect(t).toContain('我的日記（心情：超開心）：湯好濃 再來一碗')
        expect(t).toContain('一蘭拉麵（第 1 天，2 人喜歡）')
        expect(t).toContain('總共 ¥900，每人約 ¥450')
        for (const s of ['阿凱', '旅伴的秘密', '旅館', 'ABC123', '私人收據', 'secret.jpg']) expect(t).not.toContain(s)
    })

    it('勾了才放旅伴；花費可以拿掉', () => {
        const t = make({ showOthers: true, showSpend: false })
        expect(t).toContain('阿凱的日記（心情：好累）：旅伴的秘密')
        expect(t).not.toContain('¥')
    })

    it('用途會換開頭的指示；只要資料就沒有指示', () => {
        expect(make()).toMatch(/^請用這趟旅行寫一篇 IG 貼文/)
        expect(make({ goal: 'video' })).toContain('腳本')
        expect(make({ goal: 'data' })).toMatch(/^# 旅程資料/)
    })
})
