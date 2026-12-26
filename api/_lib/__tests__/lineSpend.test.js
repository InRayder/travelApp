import { describe, expect, it } from 'vitest'
import { categoryOf, readSpend, unpack } from '../lineSpend.js'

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
