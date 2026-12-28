/**
 * 每一篇攻略排在行程的哪幾站。App（src/utils/guidePlan.ts）和連接器（api/_lib/mcpLists.js）共用。
 * 先看站連到哪篇攻略，沒連的看站名；「搭車到由布院」不算排了由布院。純 JS，型別寫在 guideStops.d.ts。
 */
const MOVING = ['flight', 'transport']

export function stopsByGuide(days, keys) {
    const have = new Set(keys), names = keys.filter(k => k.length > 1).sort((a, b) => b.length - a.length)
    const out = new Map()
    days.forEach((d, day) => (d.events || []).filter(Boolean).forEach(event => {
        const key = event.linkedGuide && have.has(event.linkedGuide) ? event.linkedGuide
            : MOVING.includes(event.category) ? undefined : names.find(k => event.title?.includes(k))
        if (key) out.set(key, [...(out.get(key) || []), { day, event }])
    }))
    return out
}
