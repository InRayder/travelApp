/**
 * 一班飛機放進行程要長什麼樣子：匯入訂單（src/utils/orders.ts）和 Claude 提的修改（api/_lib/mcpTools.js）共用。
 * 純 JS，型別寫在 flightStop.d.ts。
 */

/** 比對班號用：「BR 0106」和「br106」是同一班 */
export const flightKey = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^([A-Z0-9]{2})0+(?=\d)/, '$1')

/** 只放有的欄位。time、endTime 是起飛、抵達的當地時間 */
export function flightLeg({ flightNo, from, to, time, endTime }) {
    return { type: 'flight', ...(flightNo ? { flightNo } : {}), ...(from ? { depAirport: from } : {}), ...(to ? { arrAirport: to } : {}), dep: time, ...(endTime ? { arr: endTime } : {}) }
}

/** 第一天是抵達、最後一天是返程，中間的是轉場 */
export function flightStop(f, dayIndex, dayCount) {
    const out = dayIndex === 0, back = !out && dayIndex === dayCount - 1, airport = out ? f.to : f.from
    return {
        category: 'flight', location: airport ? `${airport} 機場` : '機場', time: f.time,
        title: out ? `抵達 ${f.to || '目的地'}` : back ? `搭機返程（${f.to || '回程'}）` : `搭機 ${[f.from, f.to].filter(Boolean).join(' → ') || f.flightNo}`,
        ...(f.endTime > f.time ? { endTime: f.endTime } : {}), transports: [flightLeg(f)],
    }
}
