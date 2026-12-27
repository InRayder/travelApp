import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { accountWords, findPrivate, removePrivateWish, tripWords } from '../pagePrivacy'

const words = tripWords({
    title: '大阪家族旅行', travelers: ['a', 'b', 'c'], travelerNames: { a: '小美', b: 'Ken', c: '旅伴 3' },
    days: [{ events: [{ title: '午餐', location: '大阪市中央區1-2-3', booking: { code: 'QX7K2P' } }, { title: '道頓堀商店街' }] }],
})
const found = (s: string) => findPrivate(s, words).map(h => `${h.kind}:${h.text}`)

describe('分享前檢查個人資料', () => {
    it('找得到行程裡的名字、代號、地點', () => {
        expect(found('<p>大阪家族旅行 小美、Ken</p><p>QX7K2P</p><i>大阪市中央區1-2-3</i><i>道頓堀商店街</i>').sort()).toEqual(['旅伴名字:Ken', '旅伴名字:小美', '行程名稱:大阪家族旅行', '行程裡的地點:大阪市中央區1-2-3', '行程裡的地點:道頓堀商店街', '訂位代號:QX7K2P'].sort())
    })
    it('常見的字、別的英文字的一部分不算', () => {
        expect(found('<p>午餐 旅伴 3</p><script>const token = Kenya, xKen = 1</script>')).toEqual([])
    })
    it('用編碼寫的字也看得出來', () => {
        expect(found('"\\u5c0f\\u7f8e"')).toEqual(['旅伴名字:小美'])
        expect(found('&#23567;&#x7f8e;')).toEqual(['旅伴名字:小美'])
    })
    it('電話、Email、身分證、卡號', () => {
        const t = (s: string) => findPrivate(s, []).map(h => h.kind)
        expect(t('0912-345-678')).toEqual(['電話'])
        expect(t('打 092-123-4567')).toEqual(['電話'])
        expect(t('+81 92 123 4567')).toEqual(['電話'])
        expect(t('mei@mail.tw')).toEqual(['Email'])
        expect(t('A123456789')).toEqual(['身分證字號'])
        expect(t('4111 1111 1111 1111')).toEqual(['卡號'])
        expect(t('4111 1111 1111 1112')).toEqual([])
    })
    it('圖片和線條裡的數字不會誤報', () => {
        expect(findPrivate('<path d="M0912345678 4111111111111111"/><img src="data:image/png;base64,A123456789/4111111111111111"><i style="left:33.0912345678px">', [])).toEqual([])
    })
    it('自己的名字和收款帳號；同樣的字只列一次', () => {
        const mine = accountWords({ name: '阿哲' }, [{ account: '1234567' }])
        expect(findPrivate('阿哲 阿哲 1234567', [...mine, { kind: '旅伴名字', text: '阿哲' }])).toEqual([{ kind: '你的名字', text: '阿哲' }, { kind: '收款帳號', text: '1234567' }])
    })
    it('兩個範例頁沒有誤報', () => {
        for (const f of ['prices', 'stamp']) expect(findPrivate(readFileSync(`src/data/examplePages/${f}.html`, 'utf8'), [])).toEqual([])
    })
    it('給 Claude 的說明寫出要拿掉什麼', () => expect(removePrivateWish([{ kind: '旅伴名字', text: '小美' }])).toContain('「小美」（旅伴名字）'))
})
