/**
 * 產生地圖上的捷運路線資料（src/data/metro/*.json）。
 *
 *   node scripts/build-metro.mjs            全部城市
 *   node scripts/build-metro.mjs fukuoka    只做一個城市
 *
 * 軌道和車站來自 OpenStreetMap（ODbL，地圖右下角已標來源），用 Nominatim 依編號查，每秒最多 1 次。
 * 加一個城市：在 CITIES 補上每條線的軌道（way）和車站（node）編號，照行車順序排；雙向軌道只取一邊。
 * 編號在 openstreetmap.org 點軌道或車站就看得到。最後到 src/data/metro/index.ts 登記。
 */
import { writeFileSync } from 'node:fs'

const CITIES = {
  fukuoka: [
    {
      code: 'K', name: '機場線', aliases: ['空港線', '1號線', '공항선', 'Kuko Line', 'Airport Line'], color: '#F07F09',
      ways: [160081440, 825874335],
      stations: [5206461801, 7712171224, 7712171225, 7712171226, 7712171227, 7712171228, 7712171229, 7712171230, 5206461802, 7733299021, 473575925, 7712171233, 7712171234]
    },
    {
      code: 'H', name: '箱崎線', aliases: ['2號線', '하코자키선', 'Hakozaki Line'], color: '#0072BC',
      ways: [825889713, 232713783],
      stations: [5206461804, 7712171235, 7712171236, 7712171237, 7712171238, 7712171239, 267598864]
    },
    {
      code: 'N', name: '七隈線', aliases: ['3號線', '나나쿠마선', 'Nanakuma Line'], color: '#00A05A',
      ways: [826154327, 826154324, 1150061761],
      stations: [7721140763, 7720988177, 7720988174, 7721059702, 7721059705, 7721059704, 7720988175, 7720988176, 7721059707, 7721059703, 7721059700, 7721140762, 7721059701, 7725660067, 7721059706, 7720963429, 10765652074, 10765652077]
    }
  ]
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const round = ([lng, lat]) => [Number(lat.toFixed(5)), Number(lng.toFixed(5))]
const gap = (a, b) => Math.hypot(a[0] - b[0], (a[1] - b[1]) * Math.cos((a[0] * Math.PI) / 180)) * 111_000

/** 依編號查；一次最多 50 筆 */
async function lookup(ids) {
  const found = new Map()
  for (let i = 0; i < ids.length; i += 50) {
    const url = `https://nominatim.openstreetmap.org/lookup?osm_ids=${ids.slice(i, i + 50).join(',')}&format=jsonv2&polygon_geojson=1&accept-language=ja`
    const res = await fetch(url, { headers: { 'User-Agent': 'metro-line-builder/1.0' } })
    if (!res.ok) throw new Error(`Nominatim 回 ${res.status}`)
    for (const r of await res.json()) found.set(`${r.osm_type[0].toUpperCase()}${r.osm_id}`, r)
    await sleep(1100)
  }
  const missing = ids.filter((id) => !found.has(id))
  if (missing.length) throw new Error(`OpenStreetMap 查不到：${missing.join('、')}`)
  return found
}

/** 把幾段軌道接成一條，方向不對就反過來；接不起來就報錯 */
function join(parts, name) {
  const near = (p, q) => Math.min(gap(p[0], q[0]), gap(p[0], q.at(-1)))
  const first = parts.length > 1 && near(parts[0], parts[1]) < near([parts[0].at(-1)], parts[1]) ? [...parts[0]].reverse() : [...parts[0]]
  return parts.slice(1).reduce((path, part) => {
    const next = gap(path.at(-1), part[0]) <= gap(path.at(-1), part.at(-1)) ? part : [...part].reverse()
    const d = gap(path.at(-1), next[0])
    if (d > 150) throw new Error(`${name} 有兩段軌道接不起來，差 ${Math.round(d)} 公尺`)
    return [...path, ...(d < 1 ? next.slice(1) : next)]
  }, first)
}

const only = process.argv[2]
for (const [city, lines] of Object.entries(CITIES)) {
  if (only && only !== city) continue
  const found = await lookup(lines.flatMap((l) => [...l.ways.map((id) => `W${id}`), ...l.stations.map((id) => `N${id}`)]))
  const out = lines.map(({ ways, stations, ...line }) => ({
    ...line,
    path: join(ways.map((id) => found.get(`W${id}`).geojson.coordinates.map(round)), line.name),
    stations: stations.map((id) => {
      const r = found.get(`N${id}`)
      return { name: r.name, at: round(r.geojson.coordinates) }
    })
  }))
  const body = out.map((l) => JSON.stringify(l)).join(',\n')
  writeFileSync(new URL(`../src/data/metro/${city}.json`, import.meta.url), `[\n${body}\n]\n`)
  console.log(city, out.map((l) => `${l.name} ${l.stations.length} 站`).join('、'))
}
