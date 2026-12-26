/** 範例行程附的兩頁「我的頁面」。照 shared/pageSpec.js 的規格寫，任何人都能拿去改 */
import type { Day } from '../stores/types'
import type { PageDataId } from '../../shared/pageSpec'

export interface ExamplePage {
    id: string
    name: string
    desc: string
    icon: string
    color: string
    allow: PageDataId[]
    code: () => Promise<string>
    /** 一打開就有的示範內容。數字是示範用的 */
    saved: (trip: { title: string; startDate: string; days: Day[] }) => unknown
}

export const EXAMPLE_PAGES: ExamplePage[] = [
    {
        id: 'x_stamp', name: '踩點集章', desc: '每一站一格，去過就蓋章', icon: 'stamp', color: '#F3E7CA',
        // 不給「到了」：範例行程每一站都到過，會一打開就集滿，沒得玩
        allow: ['trip'],
        code: async () => (await import('./examplePages/stamp.html?raw')).default,
        saved: t => ({ [`${t.startDate} ${t.title}`]: t.days.slice(0, 4).flatMap(d => d.events.flatMap(e => e.id || [])) }),
    },
    {
        id: 'x_prices', name: '藥妝比價', desc: '記下每一家的價格，標出最便宜的', icon: 'wallet', color: '#F4DCE0',
        allow: ['trip', 'info'],
        code: async () => (await import('./examplePages/prices.html?raw')).default,
        saved: () => {
            const yen = (shop: string, price: number) => ({ shop, price, cur: 'JPY' })
            return { items: [
                { name: '眼藥水', prices: [yen('天神地下街', 780), yen('博多運河城', 698), yen('車站前藥妝店', 648)] },
                { name: '痠痛貼布', prices: [yen('天神地下街', 1980), yen('車站前藥妝店', 1680)] },
                { name: '喉糖', done: true, prices: [yen('博多運河城', 328), yen('車站前藥妝店', 298)] },
            ] }
        },
    },
]
