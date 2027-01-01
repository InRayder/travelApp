/** 投完之後先幫忙勾哪幾個、有沒有人想去的全都沒選到。只算票，不用 AI */
import { wants, type Pick } from '../services/ideaPool'

type Picks = Record<string, Pick>

/** 投過的人過半想去、沒有人不想去，就先勾起來。只有一個人投的不算 */
export function chosenByDefault(id: string, all: Picks[]): boolean {
    const voted = all.map(p => p[id]).filter(Boolean)
    return voted.length > 1 && voted.filter(wants).length * 2 > voted.length && !voted.includes('no')
}

/** 這個人想去的一個都沒選到：回傳可以補的那一個，最想去的優先；沒有委屈就回傳空字串 */
export function leftOut(mine: Picks, chosen: string[], open: string[]): string {
    const want = open.filter(id => wants(mine[id]))
    if (!want.length || want.some(id => chosen.includes(id))) return ''
    return want.find(id => mine[id] === 'must') || want[0]
}

/** 沒勾的分兩堆：意見還不一致的要聊一下，其他是比較少人想去 */
export function needTalk(id: string, all: Picks[]): boolean {
    const v = all.map(p => p[id]), yes = v.filter(wants).length
    return yes > 0 && (yes > 1 || v.includes('no') || v.includes('must'))
}
