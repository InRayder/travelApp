/**
 * 地點網址裡的代號「0x3541…:0x…」，前半是 S2 格子編號，換算回來就是位置（誤差幾公尺到幾百公尺）。
 * http://s2geometry.io/devguide/s2cell_hierarchy
 */
export function pointFromFeatureId(url: string): { lat: number; lng: number } | null {
    const m = /0x([0-9a-f]{1,16}):0x[0-9a-f]+/i.exec(url)
    if (!m) return null
    const id = BigInt(`0x${m[1]}`), face = Number(id >> 61n)
    if (!id || face > 5) return null
    const TO_IJ = [[0, 1, 3, 2], [0, 2, 3, 1], [3, 2, 0, 1], [3, 1, 0, 2]], TURN = [1, 0, 0, 3]
    let i = 0, j = 0, o = face & 1
    for (let k = 59; k > 0; k -= 2) {
        const pos = Number((id >> BigInt(k)) & 3n), ij = TO_IJ[o][pos]
        i = i * 2 + (ij >> 1)
        j = j * 2 + (ij & 1)
        o ^= TURN[pos]
    }
    const uv = (n: number) => { const s = (n + .5) / 2 ** 30; return s >= .5 ? (4 * s * s - 1) / 3 : (1 - 4 * (1 - s) ** 2) / 3 }
    const u = uv(i), v = uv(j)
    const [x, y, z] = [[1, u, v], [-u, 1, v], [-u, -v, 1], [-1, -v, -u], [v, -1, -u], [v, u, -1]][face]
    const deg = (r: number) => Math.round(r * 180 / Math.PI * 1e6) / 1e6
    return { lat: deg(Math.atan2(z, Math.hypot(x, y))), lng: deg(Math.atan2(y, x)) }
}

/** 位置是從 Google 地圖網址的代號換算的：大致對，但偶爾差到一兩公里，導航時改用名稱找。自己改過位置就不算了 */
export function isRoughPoint(e: { lat?: number; lng?: number; mapUrl?: string }): boolean {
    const p = e.mapUrl && e.lat != null ? pointFromFeatureId(e.mapUrl) : null
    return !!p && p.lat === e.lat && p.lng === e.lng
}
