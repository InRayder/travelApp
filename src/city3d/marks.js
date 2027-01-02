// 地標零件：城堡、寺社、橋、塔、山、動物。各城市和通用型都從這裡拿
import { FX } from './kit.js'
import { CatmullRomCurve3, Vector3, BufferGeometry, TorusGeometry, RingGeometry, SphereGeometry, LatheGeometry, Vector2 } from 'three'
import { tree, pine, rock, house } from './parts.js'
export const WATER = '#5F9FB5', SEA = '#4E9DB2', LAGOON = '#62C0BE', SAND = '#EBDDBB', FOAM = '#F3EEDF', ROAD = '#8B8A88'
export const wob = (x, z, a = 1) => Math.sin(x * 2.3 + z * 1.1) * .5 * a + Math.sin(z * 3.1 - x * 1.7) * .5 * a
const ry = Math.PI / 2
export const hole = (r, q = .93, seg = 28) => { const g = new RingGeometry(r * q, r, seg); g.rotateX(-ry); return g }

/** 彎彎的一條：河、路、步道 */
export function curve(pts, n = 40) { return new CatmullRomCurve3(pts.map(p => new Vector3(p[0], 0, p[1]))).getPoints(n).map(p => [p.x, p.z]) }
export function ribbon(k, P, w, color, o = {}) {
  const L = [], R = [], v = []
  P.forEach((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, ww = (typeof w === 'function' ? w(i / (P.length - 1)) : w) / 2; L.push(new Vector3(p[0] - dz / l * ww, 0, p[1] + dx / l * ww)); R.push(new Vector3(p[0] + dz / l * ww, 0, p[1] - dx / l * ww)) })
  for (let i = 0; i < P.length - 1; i++) v.push(L[i], L[i + 1], R[i + 1], L[i], R[i + 1], R[i])
  return k.add(new BufferGeometry().setFromPoints(v), color, { ao: 0, fx: FX.lot, y: .014, ...o })
}
export function street(k, P, w = .85, o = {}) { ribbon(k, P, w, o.color || ROAD, { y: .024, ...o }); let d = 0; for (let i = 1; i < P.length; i++) { d += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (d > .5 && Math.hypot(...P[i]) < 4.8) { d = 0; k.flat(.2, .03, '#EDE6D5', P[i][0], P[i][1], { y: .032, ry: -Math.atan2(P[i][1] - P[i - 1][1], P[i][0] - P[i - 1][0]) }) } } }

export function castle(k, x, z, o = {}) {
  const n = o.tiers || 4, W = o.w || 1.5, wall = o.wall || '#F4EFE2', roof = o.roof || '#5B656A', low = o.low || wall, bh = o.bh ?? .6, th = o.th || .46
  k.at(x, o.y || 0, z, o.ry || 0, () => {
    k.cyl((W / 2 + .1) * 1.414, (W / 2 + .34) * 1.414, bh, '#A8A194', 0, 0, 0, { seg: 4, ry: Math.PI / 4, smooth: false, ao: .3 })
    for (let i = 0; i < 16; i++) { const s = i % 4, u = (k.r() - .5) * W; k.at(0, 0, 0, s * ry, () => k.box(.24, .09, .03, i % 3 ? '#948D80' : '#BBB4A6', u, .1 + k.r() * (bh - .25), W / 2 + .2, { rx: -.35, c: .01 })) }
    let y = bh
    for (let i = 0; i < n; i++) {
      const w = W * (1 - i * (.72 / n)), d = w * .88, last = i === n - 1
      k.box(w, th, d, i < (o.lowN ?? 1) ? low : wall, 0, y, 0, { c: .015 })
      if (o.band) k.box(w + .012, th * .4, d + .012, o.band, 0, y, 0, { c: .01 })
      for (let s = 0; s < 4; s++) k.at(0, y, 0, s * ry, () => { const m = Math.max(2, Math.round(w / .3)); for (let j = 0; j < m; j++) k.box(.075, .13, .02, '#3F4447', (j - (m - 1) / 2) * w / m, th * .44, (s % 2 ? w : d) / 2 + .004, { c: .003, fx: FX.win, lit: k.r(), ao: 0 }) })
      y += th - .02
      const a = w / 2 + .17, nx = W * (1 - (i + 1) * (.72 / n)) / 2
      k.eaves(a, last ? w * .12 : nx * .96, last ? .36 : .17, .08, roof, 0, y, 0, { ratio: .9 })
      if (o.trim) for (let s = 0; s < 4; s++) k.at(0, y, 0, s * ry, () => k.box(a * 1.5, .022, .02, o.trim, 0, -.05, (s % 2 ? a : a * .9) - .02, { c: .005, ao: 0 }))
      if (!last && i % 2 === (o.g ?? 0)) for (const s of [0, Math.PI]) k.at(0, y + .03, 0, s, () => k.gable(.3, w * .52, .24, roof, 0, 0, d / 2 - .06, { ry, wall: o.wall || '#F4EFE2' }))
      y += last ? .34 : .13
    }
    k.box(W * .2, .06, .08, roof, 0, y, 0, { c: .015 }); for (const s of [-1, 1]) { k.box(.06, .14, .05, o.gold || '#C79C43', s * W * .1, y + .04, 0, { c: .015, rz: s * -.35 }) }
  }, o.s || 1)
}
export function wallRun(k, x0, x1, z, o = {}) { const w = x1 - x0; k.box(w, o.h || .3, .22, '#A8A194', (x0 + x1) / 2, 0, z, { c: .03, ry: 0 }); k.box(w - .05, .2, .1, o.wall || '#F4EFE2', (x0 + x1) / 2, (o.h || .3), z, { c: .01 }); k.gable(w, .24, .07, o.roof || '#5B656A', (x0 + x1) / 2, (o.h || .3) + .19, z) }
export function hall(k, x, z, a = 0, o = {}) {
  const w = o.w || 1.5, d = o.d || w * .7, h = o.h || .55, wall = o.wall || '#8A5A40', roof = o.roof || '#545C61'
  k.at(x, o.y || 0, z, a, () => {
    k.box(w + .35, .12, d + .35, o.base || '#BDB3A0'); k.box(w * .86, h, d * .8, o.in || '#EADFC8', 0, .12, 0, { c: .012 })
    const n = Math.max(4, Math.round(w / .3)); for (let i = 0; i < n; i++) for (const s of [1, -1]) k.cyl(.036, .038, h, wall, (i / (n - 1) - .5) * w * .94, .12, s * d * .46, { seg: 7, ao: 0 })
    k.box(w * .98, .07, d * .96, wall, 0, .12 + h - .06, 0, { c: .01 }); k.box(w * .28, h * .72, .02, '#4A3529', 0, .12, d * .4 + .008, { c: .004, fx: FX.win, lit: .25, ao: 0 })
    let y = .12 + h
    if (o.two) { k.eaves(w * .72, w * .5, .2, .1, roof, 0, y, 0, { ratio: d / w }); y += .17; k.box(w * .8, h * .5, d * .75, wall, 0, y, 0, { c: .01 }); y += h * .5 - .02 }
    k.eaves(w * .72, w * .3, o.rh || .42, .14, roof, 0, y, 0, { ratio: d / w }); k.gable(w * .64, d * .5, .2, roof, 0, y + (o.rh || .42) - .1, 0, { wall: o.in || '#EADFC8' })
    k.box(w * .66, .06, .09, o.ridge || roof, 0, y + (o.rh || .42) + .13, 0, { c: .015 }); if (o.gold) for (const s of [-1, 1]) k.box(.07, .15, .06, '#D2A640', s * w * .32, y + (o.rh || .42) + .14, 0, { c: .015 })
    for (let i = 0; i < 3; i++) k.box(w * .36, .04, .1, '#CFC5B1', 0, .09 - i * .035, d / 2 + .2 + i * .09, { c: .006 })
  }, o.s || 1)
}
export function pagoda(k, x, z, o = {}) {
  const n = o.n || 5, W = o.wood || '#8A4B36', R = o.roof || '#545C61'
  k.at(x, o.y || 0, z, o.ry || .2, () => {
    k.box(1.7, .18, 1.7, '#BDB3A0'); let y = .18
    for (let i = 0; i < n; i++) { const b = .98 - i * .1; k.box(b, .42, b, W, 0, y, 0, { c: .015 }); for (let s = 0; s < 4; s++) k.at(0, y, 0, s * ry, () => { for (const e of [-1, 1]) k.box(b * .32, .25, .02, '#EEE3CB', e * b * .29, .08, b / 2 + .004, { c: .003, ao: 0 }); k.box(b * .2, .3, .02, '#54362A', 0, .05, b / 2 + .004, { c: .003, fx: FX.win, lit: .2, ao: 0 }) }); k.eaves(.98 - i * .085, b * .36, .3, .13, R, 0, y + .44, 0); y += .68 }
    k.cyl(.03, .045, .9, '#B98F3B', 0, y - .1, 0, { seg: 8 }); for (let i = 0; i < 5; i++) k.cyl(.085 - i * .008, .085 - i * .008, .025, '#C79C43', 0, y + .12 + i * .1, 0, { seg: 12 })
  }, o.s || 1)
}
export function gateBridge(k, x, z, a, len = 1.6, col = '#C2452F', w = .6, arc = .24) {
  k.at(x, 0, z, a, () => { const n = Math.max(7, Math.round(len / .17)), h = t => arc * (1 - 4 * t * t); for (let i = 0; i < n; i++) { const t = (i + .5) / n - .5; k.box(w, .05, len / n + .02, '#A5683F', 0, .07 + h(t), t * len, { c: .008, rx: t * arc * 8 / len }) } for (const e of [-1, 1]) for (let i = 0; i < 7; i++) { const t = i / 6 - .5, u = (i + 1) / 6 - .5; k.box(.04, .22, .04, col, e * w * .47, .09 + h(t), t * len, { c: .006 }); if (i < 6) k.bar([e * w * .47, .3 + h(t), t * len], [e * w * .47, .3 + h(u), u * len], .035, col) } })
}
/** 石拱橋，橋面沿 x */
export function stoneBridge(k, x, z, a, arches = 2, o = {}) {
  const L = o.len || 2.2, H = o.h || .55, col = o.col || '#A59D8E', W = o.w || .42
  k.at(x, 0, z, a, () => { const r = Math.min(L / arches / 2 * .76, H * .86 - .07); for (let i = 0; i < arches; i++) { const cx = (i + .5) * L / arches - L / 2, g = new TorusGeometry(r, .05, 6, 16, Math.PI); k.add(g, '#C3BBAB', { x: cx, y: .02, z: W / 2, ao: 0 }); k.add(g, '#C3BBAB', { x: cx, y: .02, z: -W / 2, ao: 0 }); for (let j = 0; j < 12; j++) { const t0 = j / 12 * 2 - 1, xx = cx + (t0 + 1 / 12) * L / arches / 2, rr = Math.abs(xx - cx) < r ? Math.sqrt(r * r - (xx - cx) ** 2) : 0, top = H * (1 - .25 * (2 * xx / L) ** 2); if (top - rr > .02) k.box(L / arches / 12 + .01, top - rr, W, j % 2 ? col : '#B0A898', xx, rr, 0, { c: .008, ao: .05 }) } } for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const xx = (i / 8 - .5) * L; k.box(.05, .14, .05, '#C3BBAB', xx, H * (1 - .25 * (2 * xx / L) ** 2) - .01, s * W * .44, { c: .01 }) } })
}
export function suspension(k, x, z, a, o = {}) {
  const L = o.len || 5, H = o.h || 2, col = o.col || '#DDE3E0', y = o.deck || .75, t = L * .3
  k.at(x, 0, z, a, () => {
    k.box(L, .07, .36, '#A9AEAC', 0, y, 0, { c: .012 }); for (const s of [-1, 1]) for (const e of [-.17, .17]) { k.box(.1, H, .09, col, s * t, 0, e, { c: .015 }); for (const yy of [.92, .7]) k.box(.07, .07, .4, col, s * t, H * yy, 0, { c: .01 }) }
    for (const e of [-.18, .18]) { const c = u => { const q = Math.abs(u); return q < t ? y + .12 + (H - y - .12) * (q / t) ** 2 : H - (H - y) * (q - t) / (L / 2 - t) }; for (let i = 0; i < 24; i++) { const p = (i / 24 - .5) * L, q = ((i + 1) / 24 - .5) * L; k.bar([p, c(p), e], [q, c(q), e], .03, col); if (i % 2) k.bar([p, c(p), e], [p, y, e], .012, col) } }
    for (const s of [-1, 1]) k.box(.3, y, .5, '#B7AFA1', s * L * .47, 0, 0, { c: .03 })
  })
}
export function ferris(k, x, z, r = 1.15, o = {}) {
  k.at(x, o.y || 0, z, o.ry || 0, () => {
    const y = r + .35, n = 14, W = o.col || '#F3EFE4'; for (const e of [-.13, .13]) { for (let i = 0; i < 28; i++) { const a = i / 28 * 6.2832, b = (i + 1) / 28 * 6.2832; k.bar([Math.cos(a) * r, y + Math.sin(a) * r, e], [Math.cos(b) * r, y + Math.sin(b) * r, e], .035, W) } for (let i = 0; i < n; i++) { const a = i / n * 6.2832; k.bar([0, y, e], [Math.cos(a) * r, y + Math.sin(a) * r, e], .016, W) } for (const s of [-1, 1]) k.bar([s * r * .55, 0, e * 1.9], [0, y, e * 1.3], .06, '#B9C3C4') }
    for (let i = 0; i < n; i++) { const a = i / n * 6.2832; k.ball(.085, ['#C5533D', '#E6B422', '#3F6E8C', '#5F7E5C'][i % 4], Math.cos(a) * r, y + Math.sin(a) * r - .05, 0, { d: 1, fx: FX.lamp }) } k.cyl(.1, .1, .36, '#E6B422', 0, y, -.18, { seg: 14, rx: ry }); k.box(r * 1.2, .16, .6, '#D5CCBA')
  })
}
/** 鐵塔：電視塔這類 */
export function lattice(k, x, z, h, w, o = {}) {
  const c = o.col || '#C4573D', c2 = o.col2 || c, n = o.n || 7
  k.at(x, 0, z, o.ry || .3, () => { const H = y => w * Math.pow(1 - y / h, 1.5) + .04; for (let i = 0; i < n; i++) { const a = h * .8 * i / n, b = h * .8 * (i + 1) / n, p = H(a), q = H(b), t = .055 - i * .004; for (let s = 0; s < 4; s++) k.at(0, 0, 0, s * ry, () => { const cc = i % 2 ? c2 : c; k.bar([-p, a, p], [-q, b, q], t, cc); k.bar([-p, a, p], [q, b, q], t * .5, cc); k.bar([p, a, p], [-q, b, q], t * .5, cc); k.bar([-q, b, q], [q, b, q], t * .7, cc) }) } const d = o.deck ?? .5, m = H(h * d) * 2 + .24; k.box(m, .22, m, o.dc || '#F4EEE0', 0, h * d, 0, { c: .03 }); k.wins(m, .18, m, 1, 4, { y: h * d + .03, tall: .6 }); k.cyl(.02, .04, h * .22, c, 0, h * .78, 0, { seg: 6 }); if (o.clock) for (let s = 0; s < 4; s++) k.at(0, 0, 0, s * ry, () => k.box(.3, .17, .03, '#2E3A40', 0, h * .36, H(h * .36) + .03, { c: .01, fx: FX.lamp })) })
}
export function windmill(k, x, z, s = 1, o = {}) { k.at(x, 0, z, o.ry || .2, () => { k.cyl(.26, .4, .95, o.col || '#A9684A', 0, 0, 0, { seg: 8, smooth: false }); k.cyl(.4, .4, .05, '#E9DEC8', 0, .4, 0, { seg: 16 }); k.cyl(.05, .28, .26, '#4F575C', 0, .95, 0, { seg: 8, smooth: false }); for (let i = 0; i < 4; i++) { const a = i * ry + .5, c = Math.cos(a), q = Math.sin(a); k.bar([0, .98, .36], [c * .82, .98 + q * .82, .36], .035, '#6E523C'); for (let j = 0; j < 5; j++) { const r = .25 + j * .13; k.box(.11, .11, .012, '#F3EBDA', c * r - q * .08, .98 + q * r + c * .08 - .05, .36, { c: .002, rz: a, ao: 0 }) } } k.ball(.05, '#6E523C', 0, .98, .37, { d: 1 }); k.box(.14, .26, .03, '#5B3F2C', 0, 0, .39) }, s) }
export function turbine(k, x, z, s = 1, y = 0) { k.at(x, y, z, .3, () => { k.cyl(.025, .05, 1.7, '#F3EFE6', 0, 0, 0, { seg: 10 }); k.box(.09, .09, .22, '#F3EFE6', 0, 1.66, .03, { c: .02 }); const q = k.r() * 2; for (let i = 0; i < 3; i++) { const a = q + i * 2.094; k.bar([0, 1.7, .15], [Math.cos(a) * .75, 1.7 + Math.sin(a) * .75, .15], .04, '#F8F5EE') } }, s) }
export function palm(k, x, z, s = 1, y = 0) { const a = k.r() * 6, lx = Math.cos(a) * .14, lz = Math.sin(a) * .14; k.at(x, y, z, 0, () => { for (let i = 0; i < 5; i++) k.bar([lx * (i / 5) ** 2, i * .19, lz * (i / 5) ** 2], [lx * ((i + 1) / 5) ** 2, (i + 1) * .19, lz * ((i + 1) / 5) ** 2], .06 - i * .005, i % 2 ? '#9A7B58' : '#8A6C4C'); for (let i = 0; i < 8; i++) { const b = i / 8 * 6.2832 + a, c = Math.cos(b), q = Math.sin(b); k.bar([lx, .95, lz], [lx + c * .22, 1.03, lz + q * .22], .07, '#6F9A55'); k.bar([lx + c * .22, 1.03, lz + q * .22], [lx + c * .44, .86, lz + q * .44], .05, '#5E8A4A') } k.ball(.05, '#8A6440', lx + .05, .9, lz, { d: 1 }) }, s) }
export function lighthouse(k, x, z, s = 1, y = 0, red = '#CF4B35') { k.at(x, y, z, 0, () => { k.cyl(.3, .34, .1, '#C2B9A8', 0, 0, 0, { seg: 14 }); k.cyl(.14, .21, 1.05, '#F8F4EA', 0, .1, 0, { seg: 16 }); if (red) k.cyl(.172, .186, .2, red, 0, .5, 0, { seg: 16 }); k.cyl(.19, .19, .04, '#E1DACB', 0, 1.14, 0, { seg: 16 }); k.cyl(.1, .1, .17, '#F8DE95', 0, 1.18, 0, { seg: 12, fx: FX.lamp }); k.cyl(0, .15, .14, red || '#5E6872', 0, 1.35, 0, { seg: 14 }) }, s) }
/** 尖峰的山；peaks: [x,z,高,半徑] */
export function mount(k, cx, cz, r, peaks, o = {}) {
  const q = k.r() * 6, sq = o.sq || .85, pw = o.pw || 1.1, hh = (x, z, t) => Math.max(0, ...peaks.map(p => p[2] * Math.pow(Math.max(0, 1 - Math.hypot(x - p[0], z - p[1]) / p[3]), pw))) * (1 + wob(x * 1.8 + q, z * 1.8, o.rough ?? .09)) * Math.min(1, (1 - t) * 4)
  const g = o.green || ['#64844F', '#77935A'], rk = o.rock || ['#8F897E', '#A69F92'], md = o.mid || ['#7B8560', '#8A8F6C'], sn = o.snow ?? 99, rl = o.rl ?? 2.1, ml = o.ml ?? 1.3
  const cut = o.cut ?? 99
  k.land(cx, cz, r, (x, z, t) => { const h = hh(x, z, t); return h > cut ? cut - Math.min(.3, (h - cut) * .8) : h }, (y, x, a) => y > sn + Math.sin(x * 8) * .18 ? '#F6F3EA' : y > rl ? rk[a < .5 ? 0 : 1] : y > ml ? md[a < .5 ? 0 : 1] : g[a < .5 ? 0 : 1], { rings: o.rings || 12, segs: o.segs || 38, sq })
  return (x, z) => { const t = Math.hypot(x - cx, (z - cz) / sq) / r; return t >= 1 ? 0 : Math.max(0, hh(x - cx, z - cz, t)) }
}
export function hills(k, L, g) { for (const [x, z, r, h] of L) { const q = k.r() * 5; k.land(x, z, r, (a, b, t) => h * Math.pow(Math.max(0, 1 - t), .78) * (1 + wob(a * 1.4 + q, b, .18)), (y, a, c) => (g || ['#6F8C50', '#829B58', '#779253'])[Math.floor(c * 3) % (g ? g.length : 3)], { rings: 7, segs: 26 }) } }
export const hillY = (x, z, H) => { const t = Math.hypot(x - H[0], z - H[1]) / H[2]; return t > 1 ? 0 : H[3] * Math.pow(1 - t, .78) - .06 }
export function sea(k, z, o = {}) { const d = 5.6 - z; k.flat(11, d, o.col || SEA, 0, z + d / 2, { fx: FX.water, y: .02 }); if (o.beach !== 0) { const b = o.beach || .6; k.flat(11, b, o.sand || SAND, 0, z - b / 2, { y: .03 }); k.flat(11, .1, FOAM, 0, z + .03, { y: .034 }) } k.sea = z < 4 }
export function islet(k, x, z, r, h, o = {}) { k.land(x, z, r, (a, b, t) => h * Math.pow(Math.max(0, 1 - t ** 2.2), .7) * (1 + wob(a * 4 + x, b * 4, .1)), (y, a, c) => y > h * (o.g ?? .5) ? (c < .5 ? '#5F8452' : '#6E9159') : c < .5 ? (o.rock || '#B3A68E') : '#9A8F7D', { rings: 6, segs: 16 }); k.add(hole(r * 1.1, .9), FOAM, { x, y: .035, z, ao: 0 }); for (let i = 0; i < (o.pines ?? 3); i++) { const a = i * 2.1 + x, q = r * .35 * (i ? 1 : 0); (o.palm ? palm : pine)(k, x + Math.cos(a) * q, z + Math.sin(a) * q, (.55 + k.r() * .25) * (o.ps || 1), h * .85) } }
export function rows(k, x, z, w, d, cols, o = {}) { k.at(x, o.y || 0, z, o.ry || 0, () => { const n = Math.round(d / (o.gap || .2)); for (let i = 0; i < n; i++) k.box(w, o.h || .1, (o.gap || .2) * .72, cols[i % cols.length], 0, 0, (i + .5) * d / n - d / 2, { c: .035, ao: .35 }) }) }
export function paddies(k, x, z, nx, nz, a = 0, cols) { k.at(x, 0, z, a, () => { const F = cols || ['#A9B865', '#C8B45E', '#93AB5C', '#D2BF74', '']; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const c = F[Math.floor(k.r() * F.length)], X = (i - (nx - 1) / 2) * .92, Z = (j - (nz - 1) / 2) * .8; k.box(.86, .07, .74, '#B7A67C', X, 0, Z, { c: .02 }); if (c) for (let r = 0; r < 4; r++) k.box(.76, .06, .09, c, X, .055, Z - .25 + r * .165, { c: .02, ao: .3 }); else k.flat(.76, .64, '#7FB0B5', X, Z, { y: .076, fx: FX.water }) } }) }
export function train(k, x, z, a, n = 2, col = '#F0E6CE', st = '#C5533D', y = .05) { k.at(x, y, z, a, () => { for (let i = 0; i < n; i++) { const X = (i - (n - 1) / 2) * 1.02; k.box(.97, .36, .32, col, X, .04, 0, { c: .05 }); k.box(.98, .1, .33, st, X, .07, 0, { c: .02 }); k.wins(.94, .19, .32, 1, 5, { x: X, y: .2, tall: .8 }) } }) }
export function rail(k, P, y = .014) { if (P.length < 10) P = P.slice(1).flatMap((b, i) => Array.from({ length: 24 }, (_, j) => [P[i][0] + (b[0] - P[i][0]) * j / 23.999, P[i][1] + (b[1] - P[i][1]) * j / 23.999])); ribbon(k, P, .48, '#B3A68E', { y }); let d = 0; for (let i = 1; i < P.length; i++) { const dx = P[i][0] - P[i - 1][0], dz = P[i][1] - P[i - 1][1], a = -Math.atan2(dz, dx), mx = (P[i][0] + P[i - 1][0]) / 2, mz = (P[i][1] + P[i - 1][1]) / 2, l = Math.hypot(dx, dz); if (Math.hypot(mx, mz) > 4.75) continue; k.at(mx, y, mz, a, () => { const n = Math.max(1, Math.round(l / .26)); for (let j = 0; j < n; j++) k.box(.07, .02, .38, '#7A6248', (j + .5) * l / n - l / 2, 0, 0, { c: .005, fx: FX.dry }); for (const s of [-.11, .11]) k.box(l + .01, .03, .025, '#7C7B78', 0, .018, s, { c: .004, fx: FX.dry }) }) } }
export function ware(k, x, z, a, o = {}) { const w = o.w || 1, d = o.d || .8, h = o.h || .55, c = o.col || '#A9583F'; k.at(x, 0, z, a, () => { k.box(w, h, d, c); k.gable(d + .1, w + .08, .32, o.roof || '#5E6872', 0, h - .01, 0, { ry, wall: c }); for (const s of [-1, 1]) { k.box(w * .28, h * .6, .02, '#4E3B30', 0, 0, s * (d / 2 + .004), { c: .004 }); for (const e of [-1, 1]) k.box(.12, .17, .02, '#F1E5CB', e * w * .34, h * .42, s * (d / 2 + .004), { c: .004, fx: FX.win, lit: .3 * k.r(), ao: 0 }) } k.box(.16, .16, .02, '#F1E5CB', 0, h + .04, d / 2 + .01, { c: .004, fx: FX.win, lit: .1, ao: 0 }) }) }
export function gassho(k, x, z, a, s = 1) { k.at(x, 0, z, a, () => { k.box(.9, .3, 1.05, '#8E6E50'); k.gable(1.35, 1.2, 1.08, '#8C7A55', 0, .26, 0, { ry, wall: '#C9AE84' }); for (const e of [-1, 1]) { for (const [w, y] of [[.5, .36], [.3, .68]]) k.box(w, .17, .02, '#5B4634', 0, y, e * .6, { c: .004, fx: FX.win, lit: k.r() * .5, ao: 0 }); k.box(.7, .15, .02, '#5B4634', 0, .08, e * .53, { c: .004, fx: FX.win, lit: k.r() * .5, ao: 0 }) } k.box(.1, .07, 1.36, '#75664A', 0, 1.34, 0, { c: .02 }) }, s) }
/** 一排老街屋 */
export function machiya(k, x0, z, n, a = 0, o = {}) { for (let i = 0; i < n; i++) k.at(x0 + i * .9, 0, z, a, () => { const f = (o.cols || ['#A98A66', '#8E6E50', '#B99B75', '#9A7A59'])[i % 4], h = .58 + k.r() * .14; k.box(.84, h, .62, f); k.gable(.92, .88, .24, ['#4F575C', '#5B6368', '#474E53'][i % 3], 0, h - .02, 0, { wall: f }); k.box(.9, .04, .24, '#4F575C', 0, .34, .41, { rx: .28, c: .01 }); for (let j = 0; j < 8; j++) k.box(.018, .25, .02, '#4E3829', -.34 + j * .095, .05, .32, { c: .003, ao: 0 }); k.box(.28, .15, .012, ['#C5533D', '#4F6B87', '#E6B422', '#5F7E5C'][i % 4], .18, .2, .34, { c: .003, ao: 0 }); k.box(.66, .1, .015, '#5A5146', 0, .45, .316, { c: .003, fx: FX.win, lit: k.r() * .8, ao: 0 }) }) }
export function ropeway(k, a, b, col = '#C5533D') { const A = new Vector3(...a), B = new Vector3(...b); k.box(.5, .36, .4, '#D5CCBA', a[0], a[1] - .5, a[2]); k.box(.4, .3, .35, '#D5CCBA', b[0], b[1] - .42, b[2]); k.bar(a, b, .018, '#55504A'); for (const t of [.36, .68]) { const p = A.clone().lerp(B, t); k.box(.012, .12, .012, '#55504A', p.x, p.y - .12, p.z); k.box(.24, .17, .16, col, p.x, p.y - .29, p.z, { c: .03, fx: FX.dry }); k.box(.245, .07, .165, '#EAF0EE', p.x, p.y - .22, p.z, { c: .01, fx: FX.dry }) } }
export function steamAt(k, L, s = .8) { for (const [x, y, z] of L) k.steam.push(k.world(x, y, z, s)) }
export function onsen(k, x, z, s = 1, col = '#8CC4C4') { k.at(x, 0, z, 0, () => { k.spot(.62, col, 0, 0, { fx: FX.water, sz: .74, y: .09 }); for (let i = 0; i < 15; i++) { const a = i / 15 * 6.283; rock(k, Math.cos(a) * .67, Math.sin(a) * .51, .6 + k.r() * .4, .02, i % 3 ? '#8E8A82' : '#A59F93') } steamAt(k, [[-.2, .15, 0], [.2, .15, .05]], .8) }, s) }
// ---- 動物 ----
export function beast(k, x, z, a, o = {}) { const c = o.col || '#A87850'; k.at(x, o.y || 0, z, a, () => { k.box(.34, .17, .16, c, 0, .18, 0, { c: .055, fx: FX.dry }); for (const X of [-.12, .12]) for (const Z of [-.05, .05]) k.box(.035, .2, .035, o.leg || c, X, 0, Z, { c: .006, fx: FX.dry }); if (o.cow) { k.box(.16, .12, .12, o.face || c, .24, .26, 0, { c: .035, fx: FX.dry }); k.box(.05, .07, .1, '#EBCFC0', .33, .25, 0, { c: .02, fx: FX.dry }); for (const e of [-1, 1]) k.box(.03, .05, .03, '#EFE6D2', .2, .37, e * .05, { c: .008, fx: FX.dry }) } else { k.box(.07, o.hump ? .22 : .15, .08, c, .17, .28, 0, { rz: -.45, c: .02, fx: FX.dry }); k.box(.15, .09, .09, o.face || c, .26, o.hump ? .46 : .4, 0, { c: .025, fx: FX.dry }) } if (o.horn) for (const e of [-1, 1]) { k.bar([.24, .47, e * .03], [.2, .64, e * .09], .018, '#8A6A48'); k.bar([.22, .56, e * .06], [.3, .64, e * .08], .014, '#8A6A48') } if (o.spot) for (const [X, Z] of [[-.07, .081], [.07, -.081]]) k.box(.1, .09, .012, o.spot, X, .23, Z, { c: .01, ao: 0, fx: FX.dry }); if (o.hump) for (const X of [-.07, .08]) k.ball(.075, c, X, .36, 0, { d: 1, sy: 1.2, fx: FX.dry }) }, o.s || 1) }
export function penguin(k, x, z, a, s = 1) { k.at(x, 0, z, a, () => { k.ball(.12, '#2E3338', 0, .15, 0, { sy: 1.35, d: 2, smooth: true, fx: FX.dry }); k.ball(.1, '#F8F4EA', 0, .14, .04, { sy: 1.3, d: 2, smooth: true, fx: FX.dry }); k.ball(.08, '#2E3338', 0, .35, .01, { d: 2, smooth: true, fx: FX.dry }); k.box(.03, .02, .08, '#E6A322', 0, .33, .09, { c: .006, fx: FX.dry }); for (const e of [-1, 1]) { k.box(.03, .17, .07, '#2E3338', e * .12, .1, 0, { rz: e * .25, c: .01, fx: FX.dry }); k.box(.06, .025, .09, '#E6A322', e * .05, 0, .05, { c: .006, fx: FX.dry }) } }, s) }
export function lantern(k, x, z, s = 1, y = 0) { k.at(x, y, z, 0, () => { k.cyl(.1, .13, .07, '#9C968A', 0, 0, 0, { seg: 6, smooth: false }); k.cyl(.045, .05, .26, '#A8A294', 0, .07, 0, { seg: 8 }); k.cyl(.11, .07, .06, '#9C968A', 0, .32, 0, { seg: 6, smooth: false }); k.box(.11, .11, .11, '#F3DFA0', 0, .38, 0, { c: .01, fx: FX.lamp }); k.cyl(.03, .18, .1, '#9C968A', 0, .49, 0, { seg: 6, smooth: false }) }, s) }
export function stall(k, x, z, c, a = 0) { k.at(x, 0, z, a, () => { k.box(.55, .22, .3, '#A57F58'); for (const X of [-.27, .27]) for (const Z of [-.17, .2]) k.box(.022, .48, .022, '#6E523C', X, 0, Z, { c: .004 }); k.gable(.68, .54, .13, c, 0, .48, 0, { wall: '#EFE6D2' }); for (const X of [-.2, .2]) k.ball(.04, '#F0603F', X, .38, .3, { d: 1, fx: FX.lamp, ao: 0 }) }) }
export function grove(k, L, o = {}) { for (const [x, z, s] of L) (o.pine ? pine : tree)(k, x, z, s || .95, o.pine ? (o.y ? o.y(x, z) : 0) : o.cols, o.pine ? undefined : (o.y ? o.y(x, z) : 0)) }
export const FALL = ['#C4553A', '#D98A3A', '#B8452F', '#DDA64B'], SAKURA = ['#EDB6BE', '#F3CBD0', '#E59FAC'], SUMMER = ['#7D9A5B', '#8FA863', '#6C8A52'], DEEP = ['#5F8452', '#6E9159', '#50754A']
export { LatheGeometry, Vector2, Vector3, BufferGeometry, SphereGeometry, TorusGeometry }
