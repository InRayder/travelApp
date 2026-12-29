import { describe, expect, it } from 'vitest'
import { categoryOf, draftOf, readSpend, readSpent, sharers, spendCard, unpack, whoSplits } from '../lineSpend.js'

const read = (t) => { const r = readSpend(t); return r && [r.title, r.amount, r.currency] }

describe('看懂記帳的句子', () => {
    it.each([
        ['拉麵 1200', ['拉麵', 1200, '']],
        ['拉麵1200', ['拉麵', 1200, '']],
        ['拉麵 １，２００円', ['拉麵', 1200, 'JPY']],
        ['1200 拉麵', ['拉麵', 1200, '']],
        ['NT$300 計程車', ['計程車', 300, 'TWD']],
        ['計程車 NT$300', ['計程車', 300, 'TWD']],
        ['計程車300元', ['計程車', 300, '']],
        ['咖啡 3.5美金', ['咖啡', 3.5, 'USD']],
        ['記帳 門票 ¥2,000', ['門票', 2000, 'JPY']],
        ['7-11 350', ['7-11', 350, '']],
        ['Bus 210', ['Bus', 210, '']],
        ['Uniqlo 3000 JPY', ['Uniqlo', 3000, 'JPY']],
        ['今天午餐 1200', ['今天午餐', 1200, '']],
    ])('%s', (t, want) => expect(read(t)).toEqual(want))

    it.each(['今天', '下一站', '集合 10:30', '1/5', '出發 1/5', '2027-01-04', '10 點集合', '3 天', '1200', 'ABCD-2345', 'B2', '拉麵 0', '拉麵 -5', '拉麵 999999999999', '第一行\n拉麵 1200', '電話 092-1234567', ''])('「%s」不是記帳', (t) => expect(readSpend(t)).toBeNull())

    it('猜分類', () => {
        expect(['計程車', '藥妝', '門票', '飯店', '機票', '拉麵', '不知道'].map(categoryOf)).toEqual(['transport', 'shop', 'fun', 'stay', 'flight', 'food', 'food'])
    })

    it('按鈕資料亂填的不收', () => {
        for (const d of ['save:[]', 'save:{', 'save:["1","../x","a",1,"JPY","1/4","t"]', 'save:["1","t1","a",-1,"JPY","1/4","t"]', 'trip=t1', null]) expect(unpack(d)).toBeNull()
        expect(unpack('save:["1","t1","a",1,"JPY","1/4","t"]')).toMatchObject({ action: 'save', id: '1', amount: 1 })
    })
})

describe('講清楚誰付、誰分', () => {
    const who = (t) => { const r = readSpend(t); return r && [r.title, r.amount, r.by, r.not, r.only] }
    it.each([
        ['小美付 水炊鍋 9600 不含阿凱', ['水炊鍋', 9600, '小美', ['阿凱'], undefined]],
        ['水炊鍋 9600 小美付', ['水炊鍋', 9600, '小美', undefined, undefined]],
        ['水炊鍋 9600 不含阿凱 小美付', ['水炊鍋', 9600, '小美', ['阿凱'], undefined]],
        ['水炊鍋 9600 小美付，不含阿凱、阿本', ['水炊鍋', 9600, '小美', ['阿凱', '阿本'], undefined]],
        ['小美先付 水炊鍋 9600円 我和小美分', ['水炊鍋', 9600, '小美', undefined, ['我', '小美']]],
        ['水炊鍋 9600 只有我', ['水炊鍋', 9600, undefined, undefined, ['我']]],
        ['水炊鍋 9600 大家平分', ['水炊鍋', 9600, undefined, undefined, undefined]],
        ['預付 房費 3000', ['預付 房費', 3000, undefined, undefined, undefined]],
    ])('%s', (t, want) => expect(who(t)).toEqual(want))
    it.each(['小美付', '不含阿凱', '我和小美分', '小美付了嗎'])('「%s」不是記帳', (t) => expect(readSpend(t)).toBeNull())

    const main = { travelers: ['a', 'b', 'c'], travelerNames: { a: '小美', b: '阿本', c: '阿凱' }, currencies: { JPY: { symbol: '¥' }, USD: { symbol: 'US$' } }, members: { amy: { travelerId: 'a' } } }
    const d = { id: '1', tripId: 't', title: '鍋', amount: 100, currency: 'JPY', date: '1/4', payer: 'a' }
    it('名字對不上就直說；名單改過，舊卡片不能記到別人身上', () => {
        expect(whoSplits(readSpend('鍋 900 小華付'), main, 'amy').error).toMatch(/找不到「小華」.*小美、阿本、阿凱/)
        expect(whoSplits(readSpend('鍋 900 不含我'), main, 'amy')).toEqual({ payer: 'a', share: ['b', 'c'] })
        expect(whoSplits(readSpend('鍋 900 只有我'), { ...main, members: {} }, 'amy').error).toContain('認不出你')
        expect(whoSplits(readSpend('鍋 900 不含小美、阿本、阿凱'), main, 'amy').error).toContain('沒有人')
        const { share } = draftOf(readSpend('鍋 900 不含阿凱'), { id: '1', trip: { id: 't', startDate: '2027-01-04', days: [{}] }, main, uid: 'amy', now: Date.parse('2027-01-04T03:00:00Z') })
        expect(sharers({ share }, main)).toEqual(['a', 'b'])
        expect(sharers({ share }, { ...main, travelers: ['c', 'a', 'b'] })).toBeNull()
        expect(JSON.stringify(spendCard({ ...d, share: '' }, main))).toContain('3 人平分，每人約 ¥33')
        expect(JSON.stringify(spendCard({ ...d, share, currency: 'USD', amount: 9 }, main))).toContain('小美、阿本，每人 US$4.5')
    })
    it('問花多少的句子', () => {
        expect(['今天花多少', '花了多少？', '今天花了多少錢', '總共花多少', '昨天花多少', '我們今天花了多少'].map(t => readSpent(t)?.day)).toEqual([0, 0, 0, null, -1, 0])
        for (const t of ['拉麵多少', '今天', '花 300', '買花 300']) expect(readSpent(t)).toBeNull()
    })
})
