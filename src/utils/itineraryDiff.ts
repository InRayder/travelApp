import type { Event } from '../stores/types'

/**
 * AI「修改行程」(modify_days) 的差異比對工具。
 * 用來在套用前產生每一天的逐筆差異預覽，以及在套用後提供一鍵復原所需的快照。
 */

export type EventDiffStatus = 'added' | 'removed' | 'modified' | 'unchanged'

export interface EventDiffField {
  key: 'time' | 'endTime' | 'title' | 'location' | 'category' | 'cost' | 'notes'
  label: string
  before: string
  after: string
}

export interface EventDiffItem {
  status: EventDiffStatus
  before?: Partial<Event>
  after?: Partial<Event>
  changes: EventDiffField[]
}

export interface DayDiff {
  dayIndex: number
  /** 目標天數不存在時為 true，套用時會略過 */
  missing: boolean
  items: EventDiffItem[]
  summary: Record<EventDiffStatus, number>
}

const FIELD_LABELS: Record<EventDiffField['key'], string> = {
  time: '時間',
  endTime: '結束時間',
  title: '名稱',
  location: '地點',
  category: '分類',
  cost: '費用',
  notes: '備註'
}

const norm = (v: unknown) => (v === undefined || v === null ? '' : String(v).trim())

const diffFields = (before: Partial<Event>, after: Partial<Event>): EventDiffField[] => {
  return (Object.keys(FIELD_LABELS) as EventDiffField['key'][])
    .filter(key => {
      // cost 0 與未填視為相同
      if (key === 'cost') return (Number(before.cost) || 0) !== (Number(after.cost) || 0)
      return norm(before[key]) !== norm(after[key])
    })
    .map(key => ({ key, label: FIELD_LABELS[key], before: norm(before[key]), after: norm(after[key]) }))
}

/**
 * 比對一天的舊行程與 AI 提出的新行程。
 * 配對順序：先用 id，再用名稱（同名取第一個未配對者）；配不到的視為新增 / 移除。
 */
export const diffDayEvents = (oldEvents: Partial<Event>[], newEvents: Partial<Event>[]): EventDiffItem[] => {
  const used = new Set<number>()
  const pairs: { after: Partial<Event>; beforeIdx: number }[] = []

  const findMatch = (evt: Partial<Event>) => {
    if (evt.id) {
      const i = oldEvents.findIndex((o, idx) => !used.has(idx) && o.id && o.id === evt.id)
      if (i !== -1) return i
    }
    const title = norm(evt.title)
    if (title) {
      const i = oldEvents.findIndex((o, idx) => !used.has(idx) && norm(o.title) === title)
      if (i !== -1) return i
    }
    return -1
  }

  newEvents.forEach(evt => {
    const i = findMatch(evt)
    if (i !== -1) used.add(i)
    pairs.push({ after: evt, beforeIdx: i })
  })

  const items: EventDiffItem[] = pairs.map(({ after, beforeIdx }) => {
    if (beforeIdx === -1) return { status: 'added', after, changes: [] }
    const before = oldEvents[beforeIdx]
    const changes = diffFields(before, after)
    return { status: changes.length ? 'modified' : 'unchanged', before, after, changes }
  })

  oldEvents.forEach((before, idx) => {
    if (!used.has(idx)) items.push({ status: 'removed', before, changes: [] })
  })

  // 依時間排序，讓預覽跟實際行程順序一致
  const timeOf = (it: EventDiffItem) => norm((it.after || it.before)?.time)
  return items.sort((a, b) => timeOf(a).localeCompare(timeOf(b)))
}

export const buildDayDiffs = (
  days: { events: Partial<Event>[] }[],
  modifications: { dayIndex: number; events: Partial<Event>[] }[]
): DayDiff[] => {
  return (modifications || []).map(mod => {
    const day = days[mod.dayIndex]
    const items = day ? diffDayEvents(day.events || [], mod.events || []) : []
    const summary: Record<EventDiffStatus, number> = { added: 0, removed: 0, modified: 0, unchanged: 0 }
    items.forEach(it => summary[it.status]++)
    return { dayIndex: mod.dayIndex, missing: !day, items, summary }
  })
}
