/**
 * 產生地圖上的捷運路線資料（src/data/metro/*.json）。路線設定在 metro-lines.mjs，城市要在 src/data/metro/index.ts 登記。
 * 平常不用跑，加路線或新線通車時才要：
 *   npm i --no-save pmtiles@4 pbf@4 @mapbox/vector-tile@2 opencc-js@1
 *   node scripts/build-metro.mjs                 全部城市
 *   node scripts/build-metro.mjs tokyo osaka     只做這幾個
 *
 * 軌道和車站來自 Overture Maps（資料是 OpenStreetMap，ODbL，地圖右下角已標來源）。只留最近兩版，網址失效就換新的 RELEASE。
 * 做法：同名的軌道接成網路，在起點、中途站、終點之間找最短路徑（雙向軌道自然只走一邊），再把車站貼上去。
 */
import { writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { PMTiles } from 'pmtiles'
import Pbf from 'pbf'
import { VectorTile } from '@mapbox/vector-tile'
import * as OpenCC from 'opencc-js'
import { CITIES, ZH_NAMES } from './metro-lines.mjs'

const RELEASE = '2026-12-16.0'
const HOST = `https://overturemaps-extras-us-west-2.s3.us-west-2.amazonaws.com/tiles/${RELEASE}`
/** 名稱不符的軌道也能走，但當成 5 倍遠：車站裡常有一小段沒標路線名稱 */
const OTHER_TRACK = 5
/** 端點距離在這以內就當成接在一起（公尺） */
const JOIN = 6

/** 中文站名有的是簡體，統一成繁體 */
const toTW = OpenCC.Converter({ from: 'cn', to: 'tw' })

const M = 111_195
const dist = (a, b) => Math.hypot(a[0] - b[0], (a[1] - b[1]) * Math.cos((a[0] * Math.PI) / 180)) * M
const json = (s) => { try { return JSON.parse(s) } catch { return {} } }

/** 讀一個城市範圍內的圖磚；同一座標切成多塊，切在圖磚邊界上才接得回來 */
async function readTiles(theme, layer, zoom, [s, w, n, e], each) {
  const file = new PMTiles(`${HOST}/${theme}.pmtiles`)
  const size = 2 ** zoom
  const tx = (lng) => Math.floor(((lng + 180) / 360) * size)
  const ty = (lat) => Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * size)
  const tiles = []
  for (let x = tx(w); x <= tx(e); x++) for (let y = ty(n); y <= ty(s); y++) tiles.push([x, y])
  const work = async () => {
    for (let t = tiles.pop(); t; t = tiles.pop()) {
      const [x, y] = t
      const r = await file.getZxy(zoom, x, y)
      if (!r) continue
      let buf = Buffer.from(r.data)
      if (buf[0] === 0x1f && buf[1] === 0x8b) buf = gunzipSync(buf)
      const l = new VectorTile(new Pbf(buf)).layers[layer]
      if (!l) continue
      const at = (px, py) => [(Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + py / l.extent)) / size))) * 180) / Math.PI, ((x + px / l.extent) / size) * 360 - 180]
      for (let i = 0; i < l.length; i++) each(l.feature(i), at, l.extent)
    }
  }
  await Promise.all(Array.from({ length: 16 }, work))
}

/** 把線裁到圖磚範圍內（圖磚會多帶一點邊，兩塊會重疊） */
function clip(line, max) {
  const out = []
  let cur = []
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]]
    let t0 = 0, t1 = 1
    for (const k of ['x', 'y']) {
      const d = b[k] - a[k]
      if (!d) { if (a[k] < 0 || a[k] > max) t1 = -1; continue }
      const [p, q] = [(0 - a[k]) / d, (max - a[k]) / d].sort((m, n) => m - n)
      t0 = Math.max(t0, p); t1 = Math.min(t1, q)
    }
    if (t0 >= t1) { if (cur.length > 1) out.push(cur); cur = []; continue }
    const pt = (t) => [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t]
    if (!cur.length) cur.push(pt(t0))
    cur.push(pt(t1))
    if (t1 < 1) { out.push(cur); cur = [] }
  }
  if (cur.length > 1) out.push(cur)
  return out
}

/** 站名去掉括號裡的副站名、別稱 */
const plain = (s) => s.replace(/\s*[(（〈].*$/, '')

/** 直線段的點很疏，補到每 50 公尺一點，才找得到車站旁邊的軌道 */
const dense = (path) => path.flatMap((b, i) => {
  if (!i) return [b]
  const a = path[i - 1], n = Math.ceil(dist(a, b) / 50)
  return Array.from({ length: n }, (_, k) => [a[0] + ((b[0] - a[0]) * (k + 1)) / n, a[1] + ((b[1] - a[1]) * (k + 1)) / n])
})

async function loadCity(box) {
  const rails = [], stops = new Map()
  await Promise.all([
    readTiles('transportation', 'segment', 14, box, (f, at, max) => {
      const p = f.properties
      if (p.subtype !== 'rail' || /abandoned|disused|construction|proposed/.test(p.rail_flags || '') || !p.class || p.class === 'unknown') return
      for (const part of f.loadGeometry()) for (const c of clip(part, max)) rails.push({ name: json(p.names).primary || '', path: dense(c.map(([x, y]) => at(x, y))) })
    }),
    readTiles('base', 'infrastructure', 13, box, (f, at) => {
      const p = f.properties
      if (f.type !== 1 || !['subway_station', 'railway_station', 'stop_position'].includes(p.class)) return
      const names = json(p.names), tags = json(p.source_tags)
      // 公車站牌也叫 stop_position，只要軌道上的
      if (!names.primary || (p.class === 'stop_position' && !tags.railway && !['train', 'subway', 'light_rail', 'monorail', 'tram'].some((k) => tags[k] === 'yes'))) return
      const g = f.loadGeometry()[0][0]
      stops.set(p.id, { kind: p.class, name: plain(names.primary), zh: toTW(plain(names.common?.['zh-Hant'] || names.common?.zh || '')), refs: String(tags.ref || '').split(/[;,/ ]+/), at: at(g.x, g.y) })
    })
  ])
  // 同一站有好幾個點，中文名常常只標在其中一個
  const zh = new Map([...stops.values()].filter((s) => s.zh).map((s) => [s.name, s.zh]))
  return { rails, stops: [...stops.values()].map((s) => ({ ...s, zh: ZH_NAMES[s.name] || s.zh || zh.get(s.name) })) }
}

/** 所有軌道的點接成網路：每個點一個節點，靠很近的端點算同一點 */
function network(rails) {
  const nodes = [], edges = [], grid = new Map()
  const cell = (p) => [Math.round(p[0] / 0.0001), Math.round(p[1] / 0.0001)]
  const link = (a, b, name, d) => { edges[a].push([b, name, d]); edges[b].push([a, name, d]) }
  const add = (p) => { nodes.push(p); edges.push([]); return nodes.length - 1 }
  for (const r of rails) {
    let last = -1
    r.path.forEach((p, i) => {
      const id = add(p)
      if (i) link(last, id, r.name, dist(nodes[last], p))
      last = id
      const [x, y] = cell(p)
      const key = `${x},${y}`
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        for (const o of grid.get(`${x + dx},${y + dy}`) || []) {
          // 兩條軌道中間的點靠得近不算接上（並行），其中一邊是端點才算
          const end = i === 0 || i === r.path.length - 1
          const d = dist(nodes[o.id], p)
          if (o.path !== r.path && ((end && d < JOIN) || (o.end && d < JOIN) || d < 0.8)) link(o.id, id, null, d)
        }
      }
      if (!grid.has(key)) grid.set(key, [])
      grid.get(key).push({ id, path: r.path, end: i === 0 || i === r.path.length - 1 })
    })
  }
  return { nodes, edges }
}

/** 二元堆積：最短路徑用 */
class Heap {
  a = []
  push(v) { const a = this.a; let i = a.push(v) - 1; while (i) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p } }
  pop() {
    const a = this.a, top = a[0], end = a.pop()
    if (a.length) { a[0] = end; for (let i = 0; ;) { let c = 2 * i + 1; if (c >= a.length) break; if (c + 1 < a.length && a[c + 1][0] < a[c][0]) c++; if (a[i][0] <= a[c][0]) break; [a[c], a[i]] = [a[i], a[c]]; i = c } }
    return top
  }
}

/** 從 starts 任一點走到離 goal 不到 near 公尺的這條線軌道；avoid 是走過的點，環狀線才不會原路折回 */
function route({ nodes, edges }, osm, starts, goal, near, avoid) {
  const best = new Map(), from = new Map(), heap = new Heap()
  starts.forEach(([s, d]) => { best.set(s, d); heap.push([d, s]) })
  const own = (id) => edges[id].some(([, name]) => name && osm.test(name))
  let hit = null
  while (heap.a.length) {
    const [d, id] = heap.pop()
    if (d > best.get(id)) continue
    // 進到範圍後再走到最靠近車站的地方
    if (own(id)) {
      const g = dist(nodes[id], goal)
      if (g < near && (!hit || d + g * 3 < hit.score)) hit = { id, score: d + g * 3 }
    }
    if (hit && d > hit.score) break
    for (const [to, name, len] of edges[id]) {
      if (avoid?.has(to)) continue
      const next = d + (name === null || osm.test(name) ? len : len * OTHER_TRACK)
      if (next < (best.get(to) ?? Infinity)) { best.set(to, next); from.set(to, id); heap.push([next, to]) }
    }
  }
  if (!hit) return null
  const ids = []
  for (let id = hit.id; id !== undefined; id = from.get(id)) ids.push(id)
  return ids.reverse()
}

/** 點到折線最近的位置：[距離, 沿線里程] */
function project(path, p) {
  let best = [Infinity, 0], along = 0
  const k = Math.cos((p[0] * Math.PI) / 180)
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1], path[i]]
    const dx = b[0] - a[0], dy = (b[1] - a[1]) * k
    const len = Math.hypot(dx, dy)
    const t = len ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * k * dy) / len ** 2)) : 0
    const d = Math.hypot(p[0] - a[0] - dx * t, (p[1] - a[1]) * k - dy * t) * M
    if (d < best[0]) best = [d, along + len * t * M]
    along += len * M
  }
  return best
}

/** 去掉幾乎在直線上的點，誤差 3 公尺以內 */
function simplify(path) {
  const keep = new Set([0, path.length - 1])
  const walk = (i, j) => {
    let far = 0, at = -1
    for (let m = i + 1; m < j; m++) { const [d] = project([path[i], path[j]], path[m]); if (d > far) { far = d; at = m } }
    if (far > 3) { keep.add(at); walk(i, at); walk(at, j) }
  }
  // 環狀線頭尾同一點，先從中間切開
  if (dist(path[0], path.at(-1)) < 50) { const m = path.length >> 1; keep.add(m); walk(0, m); walk(m, path.length - 1) } else walk(0, path.length - 1)
  return path.filter((_, i) => keep.has(i))
}
const round = (p) => p.map((n) => Number(n.toFixed(5)))

function buildLine(net, stops, line, showZh) {
  const label = `${line.code} ${line.name}`
  const isOwn = (s) => line.ref && s.refs.some((r) => line.ref.test(r))
  /** 同名車站很多（各線、各公司），先挑這條線編號的，再挑離前一站近的 */
  const locate = (name, prev) => {
    const same = stops.filter((s) => s.name === name)
    if (!same.length) throw new Error(`${label}：找不到車站「${name}」`)
    const rank = (s) => (isOwn(s) ? 0 : s.kind === 'stop_position' ? 2 : 1) * 1e6 + (prev ? dist(s.at, prev) : 0)
    return same.reduce((a, b) => (rank(b) < rank(a) ? b : a)).at
  }
  const tracks = line.tracks.map((names) => {
    let prev = null
    const at = names.map((n) => (prev = locate(n, prev)))
    // 起點取車站附近所有這條線的軌道點，讓路徑自己選哪一邊
    let ids = net.nodes.flatMap((p, i) => (Math.abs(p[0] - at[0][0]) < 0.004 && dist(p, at[0]) < 250 && net.edges[i].some(([, n]) => n && line.osm.test(n)) ? [[i, dist(p, at[0]) * 3]] : []))
    if (!ids.length) throw new Error(`${label}：「${names[0]}」附近沒有軌道`)
    const all = []
    at.slice(1).forEach((goal, i) => {
      const leg = route(net, line.osm, ids, goal, 250, line.loop ? new Set(all) : null)
      if (!leg) throw new Error(`${label}：從「${names[i]}」走不到「${names[i + 1]}」`)
      all.push(...(all.length ? leg.slice(1) : leg))
      ids = [[leg.at(-1), 0]]
    })
    return all.map((i) => net.nodes[i])
  })
  if (line.loop) tracks[0].push(tracks[0][0])
  // 有編號的、站名在清單裡的，或停車位置就在軌道上的，都是這條線的車站
  const found = new Map()
  tracks.forEach((path, k) => {
    for (const s of stops) {
      const [d, along] = project(path, s.at)
      if (line.skip?.includes(s.name)) continue
      const terminus = d < 300 && s.kind !== 'stop_position' && [line.tracks[k][0], line.tracks[k].at(-1)].includes(s.name)
      const ok = line.names ? line.names.includes(s.name) && d < 400 : terminus || (isOwn(s) && d < 400) || d < (s.kind === 'stop_position' ? 8 : 20)
      if (!ok) continue
      const score = (isOwn(s) ? 0 : 1000) + d
      const old = found.get(s.name)
      if (!old || (old.k === k && score < old.score)) found.set(s.name, { ...s, k, along, score})
    }
  })
  const lack = (line.names || []).filter((n) => !found.has(n))
  if (lack.length) throw new Error(`${label}：軌道旁找不到 ${lack.join('、')}`)
  const stations = [...found.values()].sort((a, b) => a.k - b.k || a.along - b.along)
  if (line.count && stations.length !== line.count) console.warn(`  ！${label} 應該 ${line.count} 站，找到 ${stations.length} 站：${stations.map((s) => s.name).join(' ')}`)
  return {
    code: line.code, name: line.name, aliases: line.aliases, color: line.color, ...(line.loop && { loop: true }),
    tracks: tracks.map((p) => simplify(p).map(round)),
    stations: stations.map((s) => {
      const other = s.zh && s.zh !== s.name
      return { name: showZh && other ? s.zh : s.name, ...(other && { alt: showZh ? s.name : s.zh }), at: round(s.at) }
    })
  }
}

const only = process.argv.slice(2)
for (const [id, city] of Object.entries(CITIES)) {
  if (only.length && !only.includes(id)) continue
  const { rails, stops } = await loadCity(city.box)
  const net = network(rails)
  const lines = []
  for (const line of city.lines) {
    try { lines.push(buildLine(net, stops, line, city.showZh)) } catch (e) { console.error(`  ✗ ${id} ${e.message}`); process.exitCode = 1 }
  }
  const body = `[\n${lines.map((l) => JSON.stringify(l)).join(',\n')}\n]\n`
  writeFileSync(new URL(`../src/data/metro/${id}.json`, import.meta.url), body)
  console.log(id, `${Math.round(body.length / 1024)} KB`, lines.map((l) => `${l.name} ${l.stations.length} 站`).join('、'))
}
