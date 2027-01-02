import { computed } from 'vue'
import { ballots, ideaPool, poolVisible, setPicks, tallyOf, voters, wants, type Pick, type Voter } from '../services/ideaPool'
import { saveRound, VoteError } from '../services/voteLink'
import { useNotificationStore } from '../stores/notification'
import type { Event } from '../stores/types'
import { chosenByDefault, leftOut } from '../utils/voteResult'
import { dateText } from '../utils/dayLabel'
import { useGuidePlan, type GuideItem } from './useGuidePlan'
import { useLayoutMode } from './useLayoutMode'
import { phoneToast } from './usePhone'

/** 決定好了那一條留幾天 */
const DONE_DAYS = 3

/** 大家一起投票這一輪：要投哪些、誰還沒投、幫忙勾哪幾個、決定後排進行程 */
export function useVoteRound() {
    const plan = useGuidePlan(), { store, items, todo } = plan
    const { isPhone } = useLayoutMode(), notify = useNotificationStore()
    /** 手機在下面跳一行，可以復原；iPad、電腦用通知 */
    const say = (text: string, undo?: () => void) => isPhone.value ? phoneToast(text, undo) : notify.add(text, 'success')

    const closed = computed(() => new Set(ideaPool.round.closed || []))
    /** 還沒排、這次也沒說不去的 */
    const open = computed(() => todo.value.filter(g => !closed.value.has(g.poolId)))
    const picksOf = (id: string) => ballots.value[id] || {}
    const leftOf = (v: Voter) => open.value.filter(g => !picksOf(v.id)[g.poolId]).length
    const mineLeft = computed(() => open.value.filter(g => !picksOf(ideaPool.myId)[g.poolId]))
    const waiting = computed(() => voters.value.filter(v => leftOf(v)))
    /** 請大家投過，或已經有別人投了 */
    const asked = computed(() => !!ideaPool.round.at || Object.entries(ballots.value).some(([id, p]) => id !== ideaPool.myId && open.value.some(g => p[g.poolId])))
    /** 決定了、還在行程上的 */
    const decided = computed(() => (ideaPool.round.done || []).filter(d => items.value.some(g => g.poolId === d.id && g.stops.length)))
    const fresh = computed(() => Date.now() - Date.parse(ideaPool.round.updatedAt || '') < DONE_DAYS * 86400_000)

    /** 攻略頁最上面那一條現在要說什麼；空的就不顯示 */
    const state = computed<'' | 'collect' | 'mine' | 'wait' | 'ready' | 'done'>(() => {
        if (store.isArchived || !ideaPool.ready || ideaPool.tripId !== store.id || !poolVisible.value) return ''
        if (!open.value.length) return decided.value.length && fresh.value ? 'done' : ''
        if (!asked.value) return store.canEditTrip ? 'collect' : mineLeft.value.length ? 'mine' : ''
        return mineLeft.value.length ? 'mine' : waiting.value.length ? 'wait' : 'ready'
    })

    const picksList = computed(() => voters.value.map(v => picksOf(v.id)))
    const auto = (g: GuideItem) => chosenByDefault(g.poolId, picksList.value)
    /** 想去的一個都沒選到的人，和可以補哪一個給他 */
    function missing(chosen: string[]) {
        const ids = open.value.map(g => g.poolId)
        return voters.value.flatMap(v => {
            const id = leftOut(picksOf(v.id), chosen, ids)
            return id ? [{ voter: v, add: open.value.find(g => g.poolId === id)! }] : []
        })
    }

    /** 最想去只能有一個：原本那個改成想去 */
    async function setStar(id: string) {
        const mine = picksOf(ideaPool.myId), now = mine[id] === 'must', change: Record<string, Pick> = { [id]: now ? 'love' : 'must' }
        if (!now) for (const g of open.value) if (g.poolId !== id && mine[g.poolId] === 'must') change[g.poolId] = 'love'
        await setPicks(change)
    }

    const failed = (e: unknown) => {
        console.warn('[vote] 這一輪沒存到', e)
        notify.add(`排好了，但旅伴那邊的投票還沒更新：${e instanceof VoteError ? e.message : '請再試一次'}`, 'error')
    }
    const roundNow = () => ({ done: (ideaPool.round.done || []).map(d => ({ ...d })), closed: [...(ideaPool.round.closed || [])] })

    /** 排進行程；其他的這次先不去，票還在 */
    function decide(list: { key: string; day: number }[]) {
        if (!store.guardEdit()) return null
        const was = roundNow(), before = open.value.map(g => g.poolId)
        const put = list.flatMap(x => { const g = plan.itemOf(x.key), r = plan.place(x.key, x.day); return g && r ? [{ ...r, id: g.poolId, name: g.key, date: dateText(store.days[x.day].dateStr).replace(/（.*/, '') }] : [] })
        if (!put.length) return null
        const ids = put.map(p => p.id), done = [...was.done.filter(d => !ids.includes(d.id)), ...put.map(({ id, name, date }) => ({ id, name, date }))]
        void saveRound({ done, closed: [...new Set([...was.closed, ...before.filter(id => !ids.includes(id))])] }, { t: 'done' }).catch(failed)
        say(`${put.length} 個地方排進行程了`, () => { put.forEach(p => p.undo()); void saveRound(was).catch(failed) })
        return put
    }

    /** 改變主意：從行程拿掉。again：剩下的重新挑，不然就先放著 */
    function drop(event: Event, again: boolean) {
        const g = items.value.find(x => x.stops.some(s => s.event.id === event.id)), day = store.days.findIndex(d => d.events.some(e => e.id === event.id))
        if (!g || day < 0 || !store.guardEdit()) return null
        store.removeEvent(day, event.id!)
        if (g.stops.length === 1 && g.guide.status === 'planned') store.updateGuide(g.key, { ...store.attractionGuides[g.key], status: 'want_to_go' })
        const was = roundNow(), done = was.done.filter(d => d.id !== g.poolId)
        void saveRound({ done, closed: again ? [] : [...new Set([...was.closed, g.poolId])] }, { t: 'drop', name: g.key }).catch(failed)
        say(`拿掉${g.key}了，票還在`)
        return g
    }

    return { ...plan, open, mineLeft, waiting, asked, decided, state, voters, leftOf, picksOf, auto, missing, setStar, decide, drop, say, tallyOf, wants }
}
