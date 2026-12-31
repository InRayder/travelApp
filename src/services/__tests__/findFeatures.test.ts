import { beforeAll, describe, expect, it } from 'vitest'
import { FIND_LINKS } from '../../data/findLinks'
import { allHelpFeatures } from '../../data/helpContent'
import { MENU_ITEMS } from '../../data/menuItems'
import { QUICK_ACTIONS } from '../../utils/quickPrefs'
import { loadFindHelp, searchFeatures } from '../findFeatures'

const find = (q: string, ai = true) => searchFeatures(q, MENU_ITEMS.filter(i => ai || !i.ai), ai)
beforeAll(loadFindHelp)

describe('找東西：找功能', () => {
    it('連結都對得到使用說明和快速動作', () => {
        const ids = allHelpFeatures().map(f => f.id), quick = QUICK_ACTIONS.map(a => a.id)
        for (const [id, l] of Object.entries(FIND_LINKS)) {
            expect(ids, id).toContain(id)
            expect(l.to || l.act, id).toBeTruthy()
            if (l.quick) expect(quick, id).toContain(l.quick)
        }
    })

    it.each([
        ['計程車', '計程車卡'], ['入境', '幫你填 Visit Japan Web'], ['飲食卡', '飲食卡'], ['過敏', '飲食卡'], ['衣櫃', '阿琵的衣櫃'], ['體檢', '行程體檢'], ['備案', '行程備案'],
        ['省錢', '省錢'], ['周遊券', '省錢'], ['預訂', '預訂總表'], ['床頭鐘', '床頭鐘'], ['年度回顧', '年度回顧'], ['圖鑑', '圖鑑'], ['印章', '旅遊印章（印章盒）'],
        ['抽籤', '阿琵抽籤'], ['集合', '約集合'], ['停車', '東西放哪'], ['末班車', '末班車'], ['日記', '一分鐘日記'], ['桌布', '每日桌布'], ['行事曆', '加到行事曆，改行程會自動更新'],
        ['結算', '結算'], ['退稅', '日本退稅清單'], ['拍菜單', '拍菜單翻譯（AI 拍拍）'], ['收據', '拍收據記帳（AI 拍拍）'], ['匯入訂單', '匯入訂單'], ['AI 助理', 'AI 助理'], ['護照', '旅行護照'], ['貼上分享', '放進來'], ['放進來', '放進來'],
    ])('搜「%s」可以直接打開「%s」', (q, label) => {
        expect(find(q).open.map(h => h.label)).toContain(label)
    })

    it('匯率、通知在設定，直接打開那一項', () => {
        expect(find('匯率').more[0]).toMatchObject({ label: '匯率', target: { setting: { tab: 'trip', at: 'rate' } } })
        expect(find('通知').more[0]).toMatchObject({ target: { setting: { tab: 'notify' } } })
    })

    it('沒開通 AI 時，用到 AI 的改成看說明', () => {
        const r = find('拍菜單', false)
        expect(r.open.some(h => h.id === 'snap-menu')).toBe(false)
        expect(r.more).toContainEqual(expect.objectContaining({ id: 'snap-menu', target: { help: 'snap-menu' } }))
    })

    it('同一個地方只列一次，彩蛋不會說出來', () => {
        for (const l of ['阿琵的衣櫃', '放進來']) expect(find(l).open.filter(h => h.label === l), l).toHaveLength(1)
        expect(find('省錢').open.filter(h => 'link' in h.target && h.target.link.to === '/?savings=1')).toHaveLength(1)
        expect(JSON.stringify(find('愚人節'))).not.toContain('fools')
    })
})
