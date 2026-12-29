import { describe, expect, it } from 'vitest'
import { answer, pickTrip, readText } from '../lineCore.js'

const trip = (title, startDate, days, destinationId = 'jp') => ({ title, startDate, destinationId, days: days.map(events => ({ events })) })
const at = (iso) => Date.parse(iso)
const ask = (what, t, iso) => JSON.stringify(answer(what, t, { now: at(iso), origin: 'https://app.test' }))

describe('看懂訊息', () => {
    it('關鍵字、代碼、連結、其他', () => {
        expect(readText('今天')).toEqual({ type: 'ask', ask: 'today' })
        expect(readText('今天住哪？')).toEqual({ type: 'ask', ask: 'stay' })
        expect(readText('連接 abcd-2345')).toEqual({ type: 'code', code: 'ABCD2345' })
        expect(readText('ABCD-2345')).toEqual({ type: 'code', code: 'ABCD2345' })
        expect(readText('今天看到 https://a.com/x，好吃')).toEqual({ type: 'link', url: 'https://a.com/x', text: '今天看到 ，好吃' })
        expect(readText('您好，感謝您的預訂，今天為您確認以下訂單內容')).toEqual({ type: 'help' })
        expect(readText('謝謝')).toEqual({ type: 'help' })
    })
})

describe('回答行程', () => {
    const flight = { title: '去福岡', time: '09:00', category: 'flight', transports: [{ type: 'flight', flightNo: 'BR106', depAirport: 'TPE', arrAirport: 'FUK', dep: '09:00', arr: '12:10' }] }
    const kyushu = trip('九州', '2027-01-04', [[flight, { title: '博多拉麵', time: '13:00' }], [{ title: '太宰府', time: '09:00' }], []])

    it('先挑正在進行的，再來是快出發的，最後是剛結束的', () => {
        const old = trip('舊的', '2026-01-01', [[]]), next = trip('下一趟', '2027-02-01', [[]]), far = trip('更遠', '2027-05-01', [[]])
        const pick = (list, iso) => pickTrip(list, at(iso))?.title
        expect(pick([old, far, kyushu, next], '2027-01-05T00:00Z')).toBe('九州')
        expect(pick([old, far, kyushu, next], '2027-01-20T00:00Z')).toBe('下一趟')
        expect(pick([old, kyushu], '2027-01-20T00:00Z')).toBe('九州')
        expect(pick([], '2027-01-20T00:00Z')).toBeUndefined()
    })
    it('起飛用台灣時間：台灣 08:30 時下一站還是飛機', () => {
        expect(ask('next', kyushu, '2027-01-04T08:30+08:00')).toContain('去福岡')
        expect(ask('next', kyushu, '2027-01-04T09:30+08:00')).toContain('博多拉麵')
    })
    it('今天都走完了，下一站是明天的', () => {
        expect(ask('next', kyushu, '2027-01-04T22:00+09:00')).toContain('太宰府')
        expect(ask('next', kyushu, '2027-01-05T22:00+09:00')).toContain('後面沒有')
    })
    it('出發前、空白天、最後一天、結束後', () => {
        expect(ask('today', kyushu, '2027-01-01T12:00+09:00')).toMatch(/還有 3 天出發.*Day 1/)
        expect(ask('today', kyushu, '2027-01-06T12:00+09:00')).toContain('自由活動')
        expect(ask('tomorrow', kyushu, '2027-01-04T12:00+09:00')).toContain('太宰府')
        expect(ask('tomorrow', kyushu, '2027-01-06T12:00+09:00')).toContain('最後一天')
        expect(ask('stay', kyushu, '2027-01-04T12:00+09:00')).toContain('還沒填住宿')
        expect(ask('today', kyushu, '2027-01-07T12:00+09:00')).toContain('已經結束')
    })
    it('住哪：第二晚問也講得清楚哪天退房，不會答成「退房」那一站', () => {
        const hotel = { title: '博多飯店', location: '博多駅東', time: '12:00', category: 'stay', transports: [{ type: 'walk', dep: '11:46', arr: '11:55' }], stayInfo: { startDate: '2027-01-04', endDate: '2027-01-06' } }
        const t = trip('九州', '2027-01-04', [[hotel], [], [{ title: '退房', time: '08:30', category: 'stay' }], []])
        const s = ask('stay', t, '2027-01-05T20:00+09:00')
        expect(s).toMatch(/博多飯店.*1\/4（一）入住，1\/6（三）退房/)
        expect(s).not.toContain('11:46')
        expect(ask('stay', t, '2027-01-06T20:00+09:00')).toContain('還沒填住宿')
    })
    it('自訂目的地用家裡的時區，不用伺服器的', () => {
        const macau = trip('澳門', '2027-01-04', [[{ title: '大三巴', time: '10:00' }]], 'custom')
        expect(ask('today', macau, '2027-01-04T00:30+08:00')).not.toContain('天出發')
    })
    it('站名空白、站很多也排得出來', () => {
        const many = trip('很滿', '2027-01-04', [Array.from({ length: 20 }, (_, i) => ({ title: i ? `站${i}` : '', time: `${10 + (i % 10)}:00` }))])
        const s = ask('today', many, '2027-01-04T12:00+09:00')
        expect(s).toContain('還有 8 站')
        expect(s).not.toContain('"text":""')
    })
    it('「開地圖」跟 App 的導航一樣：先用存好的連結，再用名稱，不用座標', () => {
        const stop = { title: '抵達博多', location: '都酒店 放行李', time: '15:00', lat: 33.58975, lng: 130.42284 }
        const map = more => ask('next', trip('九州', '2027-01-04', [[{ ...stop, ...more }]]), '2027-01-04T12:00+09:00')
        expect(map({})).toContain(`query=${encodeURIComponent('都酒店')}"`)
        expect(map({ title: '都酒店放行李', location: '' })).toContain(`query=${encodeURIComponent('都酒店')}"`)
        expect(map({ mapUrl: 'https://maps.app.goo.gl/a' })).toContain('"https://maps.app.goo.gl/a"')
        // LINE 不收超過 1000 字的網址，整張卡片會送不出去
        expect(map({ mapUrl: `https://maps.app.goo.gl/${'a'.repeat(1000)}` })).toContain(`query=${encodeURIComponent('都酒店')}"`)
    })
})
