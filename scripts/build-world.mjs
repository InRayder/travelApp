/**
 * 產生年度回顧的世界地圖：src/data/worldMap.json，{ 國碼: 色塊[] }。
 * 資料：Natural Earth 1:50m 國家（公有領域），取自 npm 的 world-atlas；國碼對照取自 world-countries。平常不用跑，換資料時才要：
 *   npm i --no-save world-atlas@2 topojson-client@3 topojson-simplify@3 world-countries@5 && node scripts/build-world.mjs
 *
 * 色塊是 0.01 度的整數，經度緯度交錯，第一點是絕對值，後面是和前一點的差。跨過換日線的已經接起來，經度會超過 180。
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'

const require = createRequire(process.env.PKG_DIR ? resolve(process.env.PKG_DIR, 'package.json') : resolve('package.json'))
const { feature } = require('topojson-client'), { presimplify, simplify } = require('topojson-simplify')
const codes = new Map(require('world-countries').map(c => [c.ccn3, c.cca2.toLowerCase()]))
const topo = simplify(presimplify(JSON.parse(readFileSync(require.resolve('world-atlas/countries-50m.json'), 'utf8'))), 0.004)

/** 換日線兩邊接起來 */
const unwrap = ring => { let add = 0; return ring.map((p, i) => { if (i) { const d = p[0] - ring[i - 1][0]; if (d > 180) add -= 360; else if (d < -180) add += 360 } return [p[0] + add, p[1]] }) }
const areaOf = r => Math.abs(r.reduce((s, [x, y], i) => { const [a, b] = r[(i + 1) % r.length]; return s + x * b - a * y }, 0)) / 2
const encode = ring => {
    const o = []
    let px = 0, py = 0
    for (const [x, y] of ring.slice(0, -1)) {
        const X = Math.round(x * 100), Y = Math.round(y * 100)
        if (o.length && X === px && Y === py) continue
        o.push(X - px, Y - py)
        px = X; py = Y
    }
    return o
}
const out = {}
for (const f of feature(topo, topo.objects.countries).features) {
    const id = codes.get(f.id) || `x${Object.keys(out).length}`
    if (id === 'aq') continue // 南極洲繞地球一圈，接不起來
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates
    // 只留外框（國中國會畫在上面）；太小的島拿掉，但每個國家至少留最大的一塊
    const rings = polys.map(p => unwrap(p[0])).map(r => ({ r, a: areaOf(r) })).sort((x, y) => y.a - x.a)
    out[id] = [...(out[id] || []), ...rings.filter((x, i) => !i || x.a > 0.02).map(x => encode(x.r)).filter(r => r.length >= 6)]
}
for (const id of Object.keys(out)) if (!out[id].length) delete out[id]
const text = JSON.stringify(out)
writeFileSync(resolve('src/data/worldMap.json'), `${text}\n`)
console.log(`${Object.keys(out).length} 國，${Math.round(text.length / 1024)} KB`)
