import { describe, expect, it } from 'vitest'
import { copyTrip, sameWeekday, type CopySource } from '../copyTrip'
import { cleanTrip, toShared } from '../sharedTrip'

const src = () => ({
    title: '九州', startDate: '2027-01-06', currency: 'JPY', currencies: { JPY: { name: '日圓', symbol: '¥', rate: 1 } },
    days: [
        { dateStr: '1/6', events: [
            { id: 'a', title: '清水寺', location: '京都', lat: 35, lng: 135, category: 'fun', time: '09:00', cost: 400, notes: '小美生日', linkedGuide: '清水', link: 'https://tabelog.com/x', ticketLink: 'https://t.co/qr', discounts: [{ name: 'x', url: '', code: 'SAVE10' }],
                transports: [{ type: 'public', dep: '09:00', arr: '09:30', cost: 0, car: '7車', note: '小美買票', trainNumber: '1' }] },
            { id: 'b', title: '旅館', location: '祇園', category: 'stay', time: '16:00', cost: 9000, bookingLink: 'https://booking.com/my', booking: { status: 'booked', code: 'ABC123' }, stayInfo: { startDate: '2027-01-06', endDate: '2027-01-07', checkIn: '15:00', checkOut: '10:00', notes: '門鎖 8812' } },
        ] },
        { dateStr: '1/7', events: [{ title: '錦市場', location: '', category: 'food', time: '10:00', cost: 0, transports: [{ type: 'walk', dep: '旅館門口' }] }] },
    ],
    backups: [{ title: '嵐山', location: '', category: 'fun', time: '', cost: 0, notes: '私人' }], passes: [{ id: 'p', name: '一日券', imageUrl: 'data:image/png;base64,x' }],
    guides: { 清水: { id: 'g', color: 'bg-red-100', icon: 'fa-solid fa-star', desc: '好看', tags: ['寺'], highlights: ['舞台'], tips: '', user_notes: '我的筆記', thumbnail_url: 'https://evil.example/pixel.png', location: { name: '清水寺' }, status: 'visited', done: ['舞台'] } },
    checklists: [{ id: 'l', name: '行李', items: [{ id: 'i', text: '胃藥', checked: true, link: 'https://x.y' }] }],
}) as unknown as CopySource

describe('toShared', () => {
    it('私人的東西、日期、住宿、清單預設都不在裡面', () => {
        const text = JSON.stringify(toShared(src(), { stays: false, guides: true, lists: false }))
        for (const s of ['小美', '2027', '1/6', '1/7', '旅館', '祇園', 'ABC123', '8812', 'booking.com', 't.co', 'SAVE10', '7車', '私人', 'base64', '我的筆記', 'evil', 'visited', '胃藥', 'done']) expect(text).not.toContain(s)
        for (const s of ['清水寺', '錦市場', '嵐山', '一日券', '舞台', 'tabelog', ]) expect(text).toContain(s)
    })
    it('沒勾住宿：入住後又去別的地方，隔天第一站的交通也不給；飛機照給', () => {
        const walk = (dep: string) => [{ type: 'walk', dep }], s = src() as unknown as { days: { events: Record<string, unknown>[] }[]; backups: Record<string, unknown>[] }
        s.days[0].events.push({ title: '居酒屋', location: '', category: 'food', time: '19:00', cost: 0, transports: walk('甲') }, { title: '夜景', location: '', category: 'fun', time: '21:00', cost: 0, transports: walk('乙') })
        s.days[1].events[0].transports = [...walk('丙'), { type: 'flight', flightNo: 'BR105' }]
        s.backups[0].transports = walk('丁')
        const t = toShared(s as unknown as CopySource, { stays: false, guides: false, lists: false }), text = JSON.stringify(t)
        for (const x of ['甲', '丙', '丁']) expect(text).not.toContain(x)
        expect(text).toContain('乙')
        expect(t.days[1].events[0].transports).toEqual([expect.objectContaining({ flightNo: 'BR105' })])
        const all = JSON.stringify(toShared(s as unknown as CopySource, { stays: true, guides: false, lists: false }))
        for (const x of ['甲', '乙', '丙', '丁']) expect(all).toContain(x)
    })
    it('勾了住宿和清單才給；訂房連結、備註還是不給', () => {
        const t = toShared(src(), { stays: true, guides: false, lists: true }), text = JSON.stringify(t)
        expect(t.days[0].events[1]).toMatchObject({ title: '旅館', stayInfo: { checkIn: '15:00' } })
        expect(text).toContain('胃藥')
        for (const s of ['8812', 'booking.com', 'ABC123', '舞台', '2027']) expect(text).not.toContain(s)
        expect(t.days[0].events[0].linkedGuide).toBeUndefined()
    })
    it('朋友選了出發日，星期看得出來，住宿日期跟著排', () => {
        const t = toShared(src(), { stays: true, guides: true, lists: false })
        expect(new Date(`${t.startDate}T00:00:00Z`).getUTCDay()).toBe(3)
        const c = copyTrip(cleanTrip(JSON.parse(JSON.stringify(t)))!, { startDate: '2028-05-01', guides: true, lists: true })
        expect(c.days[0][1].stayInfo).toMatchObject({ startDate: '2028-05-01', endDate: '2028-05-02' })
        expect(sameWeekday(t.startDate, '2026-12-27')).toBe('2027-01-27')
    })
})

describe('cleanTrip：連結的內容是別人寫的', () => {
    it('認不得的、危險的、太大的都拿掉，缺的欄位補好', () => {
        const t = cleanTrip({
            title: 'x'.repeat(500), startDate: '2027-99-99', days: [{ events: [{ title: 5, category: 'evil', lat: 999, link: 'javascript:alert(1)', transports: [{ type: 'rocket' }], onclick: 'x' }, null] }, ...Array(100).fill({})],
            guides: { a: { color: 'x" onload="', icon: '<b>', thumbnail_url: 'http://evil.example/a.png', location: null } }, expenses: [{ amount: 1 }], settings: { aiSettings: {} }, currencies: { JPY: { rate: 'x' } }, checklists: 'no',
        })!
        expect(t.title).toHaveLength(60)
        expect(t.startDate).toBe('')
        expect(t.days).toHaveLength(60)
        expect(t.days[0].events[0]).toEqual({ title: '', location: '', time: '', cost: 0, category: 'fun' })
        expect(t.guides.a).toMatchObject({ color: '', icon: '', desc: '', tips: '', tags: [], highlights: [] })
        expect(JSON.stringify(t)).not.toMatch(/evil|javascript|expenses|aiSettings|onclick/)
        expect([t.currencies, t.checklists]).toEqual([{}, []])
    })
    it('不是行程就回傳 null', () => { for (const v of [null, 'x', [], {}, { title: 'a', days: [] }]) expect(cleanTrip(v)).toBeNull() })
})
