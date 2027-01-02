// 每座城市怎麼擺。底盤半徑 5，鏡頭從 +z 看過來：高的放後面，矮的放前面。
import { Kit, FX, rng, hash } from './kit.js'
import { JAPAN } from './japan.js'
import { TAIWAN } from './taiwan.js'
import { TAIWAN2 } from './taiwan2.js'
import { generic } from './generic.js'
import { edge } from './edge.js'
import { tree, pine, bush, rock, house, tower, car, lamp, boat, torii, zebra, puddle, GREEN } from './parts.js'

const ROAD = '#8B8A88', PAVE = '#D9D0BD', WATER = '#5F9FB5'
const wob = (x, z, a = 1) => Math.sin(x * 2.3 + z * 1.1) * .5 * a + Math.sin(z * 3.1 - x * 1.7) * .5 * a
const road = (k, x, z, w, d) => { k.flat(w, d, ROAD, x, z); const along = w > d, n = Math.floor((along ? w : d) / .6); for (let i = 0; i < n; i++) { const t = (i + .5) / n - .5; k.flat(along ? .22 : .03, along ? .03 : .22, '#EDE6D5', x + (along ? t * w : 0), z + (along ? 0 : t * d), { y: .02 }) } }

// ---------- 有專屬模型 ----------
function tokyo(k) {
  road(k, 0, 1.5, 10, 1.05); road(k, -.55, 0, 1.05, 10)
  k.flat(1.05, 1.05, ROAD, -.55, 1.5, { y: .022 })
  zebra(k, -.55, .78, 0, 7, .3); zebra(k, -.55, 2.22, 0, 7, .3); zebra(k, -1.27, 1.5, Math.PI / 2, 7, .3); zebra(k, .17, 1.5, Math.PI / 2, 7, .3)
  zebra(k, -.55, 1.5, Math.PI / 4, 7, .42)
  // 東京鐵塔
  k.at(1.75, 0, -1.15, .25, () => {
    k.box(1.5, .3, 1.3, '#D9CDB6'); k.wins(1.5, .3, 1.3, 1, 6)
    const O = '#D9512F', W = '#F4EEE0', Y = [.1, .75, 1.35, 1.95, 2.4, 2.9, 3.35, 3.8, 4.2], H = y => .72 * Math.pow(1 - y / 5.3, 2.1) + .045
    for (let i = 0; i < Y.length - 1; i++) {
      const a = Y[i], b = Y[i + 1], p = H(a), q = H(b), col = i % 2 ? W : O, th = .062 - i * .0045
      for (let s = 0; s < 4; s++) k.at(0, 0, 0, s * Math.PI / 2, () => { k.bar([-p, a, p], [-q, b, q], th, col); k.bar([-p, a, p], [q, b, q], th * .5, col); k.bar([p, a, p], [-q, b, q], th * .5, col); k.bar([-q, b, q], [q, b, q], th * .7, col) })
    }
    k.box(.74, .24, .74, W, 0, 1.9, 0, { c: .04 }); k.wins(.74, .2, .74, 1, 5, { y: 1.93, tall: .6 })
    k.box(.3, .17, .3, W, 0, 3.3, 0, { c: .03 }); k.wins(.3, .14, .3, 1, 3, { y: 3.32 })
    k.cyl(.022, .04, .75, O, 0, 4.15, 0, { seg: 6 }); k.cyl(.012, .016, .35, W, 0, 4.85, 0, { seg: 6 })
    for (const y of [.8, 1.4, 2.5, 3]) for (const a of [-1, 1]) k.ball(.03, '#F9C877', a * H(y), y, H(y), { d: 0, fx: FX.lamp, ao: 0 })
  }, .96)
  tower(k, -1.85, .1, .95, .85, 2.5, { col: '#C98F73', sign: '#E6B422', awn: '#C5533D' })
  tower(k, -2.95, -.1, .85, 1, 1.75, { col: '#E9E0CB', awn: '#4F7C86' })
  tower(k, -1.8, -1.2, .9, .95, 3.05, { col: '#B5C0C0' }); tower(k, -2.85, -1.45, .9, .9, 2.1, { col: '#D8C7A9' }); tower(k, -1.75, -2.5, 1, .9, 2.35, { col: '#EFE8DA' })
  tower(k, .55, .25, .8, .8, 1.15, { col: '#E3D4B8', awn: '#D2A032' }); tower(k, 3.2, .2, .75, .8, 1.5, { col: '#A9B7AE', sign: '#D86A4B' })
  tower(k, .55, -2.9, .9, .8, 1.9, { col: '#CDB99B' }); tower(k, -2.1, 2.75, .9, .8, .95, { col: '#EFE6D3', awn: '#C5533D' }); tower(k, -3.1, 2.5, .7, .65, .7, { col: '#C9A98A' })
  house(k, 1, 2.75, 0, { w: .7, roof: '#5E6872' }); house(k, 1.95, 2.7, .1, { w: .75, roof: '#8C4F3E' })
  for (const [x, z] of [[2.9, 2.35], [.4, 3.5], [1.5, 3.55], [3, -2.1], [2.5, -2.6], [1.1, -2.3]]) tree(k, x, z, .9)
  car(k, -2.5, 1.28, 0, '#E6B422'); car(k, 1.5, 1.75, Math.PI, '#F0E8D8'); car(k, 2.7, 1.27, 0, '#B9513E'); car(k, -.8, -.9, -Math.PI / 2, '#6F93A3'); car(k, -.32, 3.3, Math.PI / 2, '#F0E8D8')
  lamp(k, .2, .75); lamp(k, -1.3, 2.3); lamp(k, .25, 2.3)
  // 環狀線：剛好繞底盤一圈
  for (let i = 0; i < 30; i++) { const a = i / 30 * Math.PI * 2, x = Math.cos(a) * 4.42, z = Math.sin(a) * 4.42; k.box(.1, .5, .1, '#C4BBA9', x, 0, z, { ry: -a }); k.at(x, 0, z, -a, () => { k.box(.34, .07, .95, '#CFC6B4', 0, .5, 0, { c: .01 }); for (const r of [-.07, .07]) k.box(.022, .02, .94, '#77716A', r, .57, 0, { c: .004 }) }) }
  puddle(k, -1.9, 1.75, .3); puddle(k, 1, 1.2, .36); puddle(k, -.3, 2.9, .24, 1.2)
}
function kyoto(k) {
  const hill = (x, z, t) => Math.max(0, 1.75 * Math.pow(Math.max(0, 1 - t), .85) * (1 + wob(x, z, .1)))
  k.land(-2.15, -1.55, 2.35, hill, (y, x, r) => r < .34 ? '#8A9A57' : r < .7 ? '#778C4E' : '#9AA663', { rings: 8 })
  // 山坡上的鳥居
  for (let i = 0; i < 8; i++) { const t = i / 7, x = -1.15 - t * 1.0, z = .55 - t * 1.75, rr = Math.hypot(x + 2.15, z + 1.55) / 2.35; torii(k, x, z, .55, .72, hill(x + 2.15, z + 1.55, rr) - .03) }
  for (const [x, z, s] of [[-3.3, -.4, 1], [-3.5, -1.5, 1.1], [-2.9, .2, .9], [-3.1, -2.4, 1], [-1.5, -2.6, 1.1], [-2.3, -3, 1], [-1, -1.6, .9], [-2.5, -.6, .85]]) { const rr = Math.hypot(x + 2.15, z + 1.55) / 2.35; tree(k, x, z, s, ['#C4553A', '#D98A3A', '#B8452F', '#8FA05A'], hill(x + 2.15, z + 1.55, rr) - .04) }
  // 五重塔
  k.at(1.75, 0, -1.2, .2, () => {
    k.box(1.9, .16, 1.9, '#BDB3A0'); k.box(1.5, .1, 1.5, '#CFC5B1', 0, .16)
    let y = .26
    for (let i = 0; i < 5; i++) {
      const b = .98 - i * .1
      k.box(b, .42, b, '#8A4B36', 0, y, 0, { c: .015 })
      for (let s = 0; s < 4; s++) k.at(0, y, 0, s * Math.PI / 2, () => { k.box(b * .34, .27, .02, '#EEE3CB', -b * .29, .07, b / 2 + .004, { c: .003, ao: 0 }); k.box(b * .34, .27, .02, '#EEE3CB', b * .29, .07, b / 2 + .004, { c: .003, ao: 0 }); k.box(b * .2, .31, .02, '#54362A', 0, .04, b / 2 + .004, { c: .003, fx: FX.win, lit: .2, ao: 0 }); k.box(b + .2, .03, .03, '#6B3B2B', 0, .06, b / 2 + .1, { c: .005 }) })
      k.box(b + .22, .07, b + .22, '#6B3B2B', 0, y + .4, 0, { c: .01 })
      k.eaves(.98 - i * .085, b * .36, .3, .13, '#545C61', 0, y + .46, 0); y += .7
    }
    k.cyl(.03, .045, .95, '#B98F3B', 0, y - .1, 0, { seg: 8 }); for (let i = 0; i < 6; i++) k.cyl(.085 - i * .007, .085 - i * .007, .025, '#C79C43', 0, y + .12 + i * .09, 0, { seg: 12 }); k.ball(.05, '#C79C43', 0, y + .84, 0, { d: 1 })
  }, .95)
  // 町家和石板路
  k.flat(10, .62, '#CBBFA8', 0, 1.35, { y: .013 }); for (let i = 0; i < 24; i++) k.flat(.3, .2, i % 3 ? '#B9AD97' : '#D8CDB6', -4.6 + i * .4, 1.35 + (i % 2 ? .13 : -.13), { y: .02 })
  for (let i = 0; i < 4; i++) k.at(-.35 - i * .92 + .2, 0, 1.98, 0, () => { const f = ['#A98A66', '#8E6E50', '#B99B75', '#9A7A59'][i]; const hh = [.6, .7, .56, .66][i]; k.box(.84, hh, .6, f); k.gable(.92, .86, .24, ['#4F575C', '#5B6368', '#474E53', '#565E63'][i], 0, hh - .02, 0, { wall: f }); k.box(.9, .04, .24, '#4F575C', 0, .34, .4, { rx: .28, c: .01 }); for (let j = 0; j < 9; j++) k.box(.018, .25, .02, '#5B3F2C', -.34 + j * .085, .05, .31, { c: .003, ao: 0 }); k.box(.3, .15, .012, ['#C5533D', '#4F6B87', '#E6B422', '#5F7E5C'][i], .18, .2, .33, { c: .003, ao: 0 }); k.box(.7, .1, .015, '#5A5146', 0, .44, .306, { c: .003, fx: FX.win, lit: .15 + i * .15, ao: 0 }); k.ball(.045, '#F0B25E', -.36, .28, .42, { d: 1, fx: FX.lamp, ao: 0 }) })
  // 鴨川
  k.flat(10, 1.05, WATER, 0, 3.15, { fx: FX.water, y: .016 }); for (const z of [2.56, 3.74]) k.box(7.6 - (z > 3 ? 2 : 0), .09, .1, '#A79F90', 0, 0, z, { c: .02 })
  k.at(1.5, 0, 3.15, 0, () => { for (let i = 0; i < 9; i++) { const t = i / 8 - .5; k.box(.62, .06, .2, '#A5683F', 0, .08 + .2 * (1 - 4 * t * t), t * 1.5, { c: .01, rx: -t * .5 * -1 }) } for (const x of [-.29, .29]) for (let i = 0; i < 5; i++) { const t = i / 4 - .5; k.box(.04, .22, .04, '#C2452F', x, .12 + .2 * (1 - 4 * t * t), t * 1.44, { c: .006 }) } for (const x of [-.29, .29]) for (let i = 0; i < 4; i++) { const a = i / 4 - .5, b = (i + 1) / 4 - .5, h = t => .33 + .2 * (1 - 4 * t * t); k.bar([x, h(a), a * 1.44], [x, h(b), b * 1.44], .035, '#C2452F') } })
  for (const [x, z, s] of [[3.3, .5, 1], [3.5, -.6, 1.1], [.35, -.5, .8], [.4, -2.9, 1], [3.1, -2.4, 1.1], [2.5, 2.1, 1.05], [3.4, 1.95, .9], [-.3, 4.25, .7]]) tree(k, x, z, s, ['#C4553A', '#D98A3A', '#B8452F', '#DDA64B'])
  puddle(k, 1.15, 1.9, .26); puddle(k, -2.2, 1.35, .26); puddle(k, 2.5, 1.3, .3)
}
function taipei(k) {
  const hill = (x, z, t) => Math.max(0, 1.5 * Math.pow(Math.max(0, 1 - t), .7) * (1 + wob(x * 1.3, z, .22)))
  k.land(-2.3, -2.1, 2.1, hill, (y, x, r) => r < .4 ? '#5F8452' : r < .75 ? '#6E9159' : '#50754A', { rings: 7 }); k.land(3, -2.3, 1.45, (x, z, t) => hill(x, z, t) * .6, (y, x, r) => r < .5 ? '#5F8452' : '#6E9159', { rings: 6, segs: 22 })
  road(k, 0, 1.15, 10, .9)
  // 台北 101
  k.at(.75, 0, -1, 0, () => {
    const G = '#6FA39B', D = '#4F8780'
    k.box(1.75, .5, 1.45, '#C9C6B8', .1); k.wins(1.75, .42, 1.45, 2, 8, { x: .1, y: .05 })
    const sq = (a, b, h, c, y) => k.cyl(a * Math.SQRT2, b * Math.SQRT2, h, c, 0, y, 0, { seg: 4, ry: Math.PI / 4, smooth: false, ao: .1 })
    sq(.33, .47, .95, G, .45); k.wins(.7, .8, .7, 4, 4, { y: .5, color: '#3D6E69', tall: .3, fill: .7 })
    let y = 1.4
    for (let i = 0; i < 8; i++) { sq(.43, .34, .32, i % 2 ? G : '#78ABA2', y); sq(.455, .455, .03, '#D6CFAE', y + .315); for (let s = 0; s < 4; s++) k.at(0, y + .07, 0, s * Math.PI / 2, () => { for (let j = 0; j < 5; j++) k.box(.07, .05, .01, '#3D6E69', -.24 + j * .12, .02 + (j % 2) * .1, .405, { c: .002, fx: FX.win, lit: k.r() * .9, ao: 0 }); k.box(.1, .1, .02, '#CBB777', 0, -.02, .385, { c: .006, ao: 0 }) }); y += .345 }
    sq(.2, .27, .2, D, y); sq(.13, .17, .18, G, y + .2); k.cyl(.02, .05, .55, '#BFC4BB', 0, y + .38, 0, { seg: 8 }); k.ball(.03, '#F3A35F', 0, y + .95, 0, { d: 1, fx: FX.lamp, ao: 0 })
  }, .98)
  // 老公寓和頂樓加蓋
  const flat = (x, z, w, h, c, r) => k.at(x, 0, z, 0, () => { k.box(w, h, .72, c); k.wins(w, h - .2, .72, Math.round(h / .28), 3, { y: .2 }); k.gable(w * .96, .74, .13, r, 0, h + .17, 0, { wall: '#B9B5A6' }); k.box(w * .84, .19, .6, '#C8C2B2', 0, h, 0); k.cyl(.085, .085, .17, '#C9CDCB', w * .25, h + .42, -.12, { seg: 12 }); k.box(.03, .14, .03, '#77726A', w * .25, h + .28, -.12); k.box(w * .9, .03, .15, r, 0, .22, .42, { rx: .22, c: .006 }); for (let i = 0; i < Math.round(h / .28) - 1; i++) k.box(.2, .15, .07, '#A7ADA8', -w * .22, .33 + i * .28, .38, { c: .008 }) })
  flat(-.75, .1, .8, 1.25, '#D9C3A0', '#5E8F78'); flat(-1.62, .1, .8, 1.5, '#C7B8A6', '#B55E45'); flat(-2.5, .12, .8, 1.1, '#E2D5BC', '#5F86A0'); flat(-3.35, .15, .72, 1.3, '#C9A387', '#5E8F78'); flat(2.4, .1, .85, 1.35, '#DCCDB2', '#B55E45'); flat(3.3, .1, .75, 1, '#CDB79A', '#5F86A0')
  // 廟
  k.at(1.25, 0, 2.75, 0, () => {
    k.box(2.3, .1, 1.35, '#C8BEAB'); k.box(1.75, .55, .85, '#C4573D', 0, .1); for (let i = 0; i < 6; i++) k.cyl(.04, .045, .55, '#A63A2A', -.8 + i * .32, .1, .52, { seg: 8 }); for (const x of [-.5, 0, .5]) k.box(.24, .38, .02, '#5A2E22', x, .1, .43, { c: .004, fx: FX.win, lit: .2, ao: 0 })
    const ro = (w, y, d, h) => { k.gable(w, d, h, '#D9853B', 0, y, 0, { wall: '#C4573D' }); for (const s of [1, -1]) { k.bar([s * w * .2, y + h + .08, 0], [s * w * .46, y + h + .12, 0], .07, '#4F8A78'); k.bar([s * w * .46, y + h + .12, 0], [s * w * .58, y + h + .32, 0], .055, '#4F8A78') } k.bar([-w * .22, y + h + .08, 0], [w * .22, y + h + .08, 0], .07, '#4F8A78'); k.ball(.07, '#E6B422', 0, y + h + .17, 0, { d: 1 }) }
    ro(2.05, .64, 1.3, .3); k.box(.95, .28, .5, '#C4573D', 0, .92, 0); ro(1.15, 1.16, .78, .24)
    for (const x of [-.62, -.3, .3, .62]) k.ball(.06, '#E8503A', x, .52, .62, { d: 1, fx: FX.lamp, sy: 1.15, ao: 0 }); k.cyl(.09, .07, .13, '#8E7440', 0, .1, .85, { seg: 10 }); k.steam.push(k.world(0, .3, .85, .35))
  })
  for (const [x, z, s] of [[-.5, 2.6, 1], [-1.3, 2.9, 1.1], [-2.3, 2.5, 1], [2.95, 2.3, .9], [-.6, 3.7, .9], [-2.9, 1.95, .9], [3.5, 1.9, .8]]) tree(k, x, z, s, ['#5F8452', '#6E9159', '#84A35E'])
  for (const [x, z] of [[-3, -1.6], [-2.2, -1.7], [-1.6, -2.3], [-2.7, -2.9], [3, -2], [-3.2, -2.4]]) tree(k, x, z, .8, ['#466E46', '#5A8250'], x < 0 ? hill(x + 2.3, z + 2.1, Math.hypot(x + 2.3, z + 2.1) / 2.1) - .05 : .8)
  k.at(-1.8, 0, 3.6, .1, () => { for (const [x, c] of [[-.25, '#E6B422'], [0, '#C5533D'], [.25, '#5F86A0']]) { k.box(.2, .03, .2, c, x, .42, 0, { c: .01 }); k.box(.17, .2, .15, '#D9CBAE', x, 0, 0); k.box(.015, .24, .015, '#7A7368', x, .19, 0) } })
  car(k, -2.4, .95, 0, '#E6B422'); car(k, 1.6, 1.38, Math.PI, '#F0E8D8'); car(k, -.4, 1.37, Math.PI, '#E6B422'); car(k, 3, .95, 0, '#5F86A0')
  puddle(k, .5, .98, .32); puddle(k, -1.5, 1.3, .3); puddle(k, -.9, 2.2, .26)
}
function yufuin(k) {
  const pk = (x, z, a, b, h, r) => h * Math.pow(Math.max(0, 1 - Math.hypot(x - a, z - b) / r), 1.15)
  const f = (x, z, t) => Math.max(pk(x, z, -.72, 0, 3.75, 2.25), pk(x, z, .74, .1, 3.45, 2.15), pk(x, z, 1.95, .4, 1.55, 1.5), pk(x, z, -2.05, .3, 1.35, 1.4), 1.5 * Math.max(0, 1 - Math.hypot(x, z) / 3)) * (1 + wob(x * 1.6, z * 1.6, .07)) * Math.min(1, (1 - t) * 4)
  k.land(0, -1.75, 3.05, f, (y, x, r) => y > 2.9 ? (r < .5 ? '#A08E72' : '#8E7E66') : y > 1.9 ? (r < .5 ? '#9C9A62' : '#B0A56B') : y > .9 ? (r < .5 ? '#8B9C57' : '#A3A863') : (r < .5 ? '#6F8C50' : '#82994F'), { rings: 15, segs: 46, sq: .84 })
  for (const [x, z, s] of [[-2.9, -.1, 1], [-3.5, -.6, 1.1], [-3.35, .5, .9], [-2.3, .35, .9], [3.1, -.2, 1.1], [3.6, .4, .9], [2.6, .25, .9], [-3.9, .1, .9], [1.9, .35, .8]]) pine(k, x, z, s * 1.05)
  // 金鱗湖
  k.at(1.85, 0, 2.15, 0, () => { k.spot(1.5, WATER, 0, 0, { fx: FX.water, sz: .78, seg: 36, y: .03 }); for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; rock(k, Math.cos(a) * 1.52, Math.sin(a) * 1.2, .5 + k.r() * .45) } torii(k, .5, -.45, .2, .62, 0, '#8E8A82', '#7A766F'); for (const [x, z] of [[-.5, .1], [.1, .5], [-.1, -.4]]) k.steam.push(k.world(x, .05, z, .7)) })
  // 露天風呂
  k.at(-1.75, 0, 2.95, .15, () => {
    k.spot(.72, '#8CC4C4', 0, 0, { fx: FX.water, sz: .72, y: .1 }); for (let i = 0; i < 17; i++) { const a = i / 17 * 6.283; rock(k, Math.cos(a) * .78, Math.sin(a) * .58, .68 + k.r() * .4, .02, i % 3 ? '#8E8A82' : '#A59F93') }
    k.ball(.1, '#F0D3B8', .15, .2, -.05, { d: 2 }); k.box(.15, .035, .12, '#FFFDF6', .15, .29, -.05, { c: .01 })
    for (let i = 0; i < 13; i++) k.box(.055, .5, .03, i % 2 ? '#B89B62' : '#A88B54', -.78 + i * .125, 0, -.76, { c: .01 }); k.steam.push(k.world(-.2, .15, .05, 1), k.world(.25, .15, .1, .9), k.world(0, .15, -.15, .8))
  })
  house(k, -1.35, 1.25, .1, { w: 1.35, d: .85, h: .5, roof: '#4D5459', wall: '#E9DDC4', rh: .4, chimney: 1 }); house(k, -2.75, 1.65, .45, { w: .95, d: .7, roof: '#5A4A3F', wall: '#8E6E50' }); house(k, .1, 1.35, -.15, { w: .8, d: .65, roof: '#8C4F3E', wall: '#F0E7D4', chimney: 1 })
  for (let i = 0; i < 9; i++) k.spot(.15, '#D3C6AC', -.75 + i * .11 + (i % 2) * .1, 1.95 + i * .27, { seg: 10, y: .016 })
  for (const [x, z, s] of [[.05, 2.5, .9], [-.35, 4.1, .8], [3.7, 1.5, .9], [1.1, 3.75, .9], [2.6, 3.65, .8], [-3.3, 2.5, .9]]) tree(k, x, z, s, ['#B98A45', '#8FA05A', '#C77A3E'])
  lamp(k, -.55, 2.1); lamp(k, .35, 3.2); puddle(k, -.55, 3.1, .26); puddle(k, -2.3, 2.2, .22); puddle(k, .9, 1, .24)
}
function itoshima(k) {
  // 外海在前面，海岸在後面
  k.flat(10, 7, '#4E9DB2', 0, 2.35, { fx: FX.water, y: .02 })
  k.flat(10, .75, '#E9D9B4', 0, -1.1, { y: .03 }); k.flat(10, .2, '#F3EEDF', 0, -.68, { y: .034 }); k.flat(10, .07, '#F3EEDF', 0, -.42, { y: .032 })
  const h = (x, z, t) => 1.35 * Math.pow(Math.max(0, 1 - t), .75) * (1 + wob(x * 1.4, z, .2))
  k.land(-2.5, -2.5, 1.9, h, (y, x, r) => r < .5 ? '#6F8C50' : '#829B58', { rings: 7 }); k.land(1.9, -2.8, 1.9, (x, z, t) => h(x, z, t) * .75, (y, x, r) => r < .5 ? '#7A9454' : '#8FA663', { rings: 7 })
  // 夫婦岩和注連繩
  k.at(.3, 0, 1, 0, () => {
    const pk = (H, p) => (x, z, t) => H * Math.pow(Math.max(0, 1 - t ** p), .8) * (1 + wob(x * 5, z * 5, .1)), cf = (y, x, r) => y > .5 && r < .16 ? '#7E8C59' : r < .4 ? '#857B6C' : r < .75 ? '#9A8F7D' : '#746B5E'
    k.land(-.95, 0, .82, pk(2.15, 1.6), cf, { rings: 9, segs: 17 }); k.land(1.15, .1, .66, pk(1.6, 1.6), cf, { rings: 8, segs: 15 })
    let a = [-.72, 1.72, .1]; for (let i = 1; i <= 12; i++) { const t = i / 12, b = [-.72 + 1.68 * t, 1.72 - .42 * t - .95 * t * (1 - t), .1]; k.bar(a, b, .085, i % 2 ? '#DCC488' : '#C9AE6E'); if (i % 3 === 0 && i < 12) k.box(.05, .2, .012, '#FFFDF6', b[0], b[1] - .24, b[2], { c: .003, ao: 0 }); a = b }
    for (const [x, z, r] of [[-1.7, .3, .9], [-.3, .45, .7], [1.9, .1, .8], [.5, -.4, .6]]) rock(k, x, z, r, 0, '#857B6C'); for (const [x, r] of [[-.95, .95], [1.15, .79]]) k.add(ring(r), '#F3EEDF', { x, z: .05, y: .04, ao: 0 })
  })
  torii(k, -1.5, 3, .35, 1.35, 0, '#F6F1E4', '#E5DECB')
  boat(k, 2.9, 2.6, -.5, '#F3EBDA'); boat(k, -3.3, 1, .4, '#5F93A8')
  house(k, -1.3, -1.75, 0, { w: .85, roof: '#3F6E8C', wall: '#FBF6E8' }); house(k, .1, -1.85, .1, { w: .75, roof: '#8C4F3E' }); house(k, 3.3, -1.6, -.4, { w: .75, roof: '#5E6872', wall: '#FBF6E8' })
  for (const [x, z, s] of [[-.6, -2.1, 1], [.75, -1.8, .9], [-2.1, -1.5, .8], [2.6, -1.55, .9], [-3.5, -1.4, .9], [-.2, -3.2, 1]]) pine(k, x, z, s)
  for (const x of [-3.95, 2.45]) { k.cyl(.012, .012, .42, '#8A7A66', x, 0, -1.1, { seg: 5 }); k.cyl(0, .26, .13, x < 0 ? '#D86A4B' : '#E6B422', x, .38, -1.1, { seg: 10, smooth: false }) }
}
import { RingGeometry } from 'three'
function ring(r) { const g = new RingGeometry(r * .93, r, 26); g.rotateX(-Math.PI / 2); return g }
function fukuoka(k) {
  road(k, 0, .15, 10, .85)
  // 百道海濱：前面是海
  k.flat(10, 4, '#5AA3B7', 0, 4.35, { fx: FX.water, y: .02 }); k.flat(10, .7, '#EBDDBB', 0, 2.1, { y: .03 }); k.flat(10, .12, '#F3EEDF', 0, 2.5, { y: .034 })
  // 福岡塔：三角柱的玻璃帆
  k.at(.9, 0, -1.35, .42, () => {
    k.box(1.5, .32, 1.1, '#D5CCBA'); k.wins(1.5, .3, 1.1, 1, 7)
    k.cyl(.5, .5, 3.35, '#8DB4BE', 0, .3, 0, { seg: 3, smooth: false, ao: .12 })
    for (let s = 0; s < 3; s++) k.at(0, .3, 0, Math.PI / 3 + s * Math.PI * 2 / 3, () => { for (let i = 0; i < 14; i++) k.box(.8, .022, .02, '#DDE6E3', 0, .12 + i * .235, .25, { c: .004, rx: 0, ry: 0, ao: 0 }); for (let i = 0; i < 7; i++) k.box(.1, .12, .012, '#5C8894', -.24 + (i * 3 % 5) * .12, .26 + i * .42, .256, { c: .003, fx: FX.win, lit: .1 + i * .1, ao: 0 }); k.bar([0, 0, -.5], [0, 3.45, -.5], .07, '#DDE6E3') })
    k.cyl(.36, .5, .28, '#A7C6CC', 0, 3.65, 0, { seg: 3, smooth: false }); k.cyl(.05, .09, .5, '#C9CFCB', 0, 3.9, 0, { seg: 8 }); k.cyl(.015, .03, .75, '#DA6A4A', 0, 4.35, 0, { seg: 6 }); k.ball(.035, '#F3A35F', 0, 5.1, 0, { d: 1, fx: FX.lamp, ao: 0 })
  })
  tower(k, -.9, -1, .95, .85, 1.9, { col: '#E3D6BD' }); tower(k, -2, -.95, .9, .8, 2.5, { col: '#B9C3C4' }); tower(k, -3.05, -.9, .85, .8, 1.4, { col: '#C98F73', sign: '#E6B422' }); tower(k, -1.5, -2.2, 1.1, .9, 2.2, { col: '#D2BE9C' }); tower(k, -2.7, -2.15, .9, .85, 1.7, { col: '#EFE8DA' }); tower(k, 2.5, -.95, .9, .85, 1.55, { col: '#D5C3A6', sign: '#C5533D' }); tower(k, 3.4, -.8, .7, .8, 1.05, { col: '#A9B7AE' }); tower(k, 2.4, -2.2, 1, .9, 2.1, { col: '#C7CDC8' }); tower(k, .3, -3, 1, .8, 1.5, { col: '#CDB99B' })
  // 屋台一排
  for (let i = 0; i < 5; i++) k.at(-2.9 + i * .98, 0, 1.18, 0, () => { const c = ['#C5533D', '#E6B422', '#3F6E8C', '#C5533D', '#5F7E5C'][i]; k.box(.6, .24, .32, '#A57F58'); for (const a of [-.3, .3]) for (const b of [-.2, .22]) k.box(.025, .52, .025, '#6E523C', a, 0, b, { c: .004 }); k.gable(.76, .6, .14, c, 0, .52, 0, { wall: '#EFE6D2' }); k.box(.58, .14, .012, '#F6EFDF', 0, .38, .23, { c: .003, ao: 0 }); for (const x of [-.24, 0, .24]) k.ball(.045, '#F0603F', x, .42, .33, { d: 1, fx: FX.lamp, sy: 1.15, ao: 0 }); for (const x of [-.18, .1]) k.cyl(.045, .04, .11, '#7A5B41', x, 0, .36, { seg: 8 }); if (i % 2 === 0) k.steam.push(k.world(0, .7, 0, .35)) })
  for (const [x, z] of [[2.2, 1.3], [2.9, 1.25], [3.6, 1.2], [2.5, 1.7], [-3.9, 1.15], [1.7, -.35], [-.1, -.45]]) tree(k, x, z, .9)
  boat(k, 2, 3.4, .3); boat(k, -2.2, 3.5, -.25, '#5F93A8'); k.box(1.9, .09, .28, '#C2B9A8', 0, .03, 3.2, { ry: Math.PI / 2, c: .02 })
  car(k, -2, -.03, 0, '#E6B422'); car(k, 1.2, .35, Math.PI, '#F0E8D8'); car(k, 3, -.03, 0, '#C5533D'); car(k, -.6, .35, Math.PI, '#5F86A0')
  puddle(k, -1.2, .1, .3); puddle(k, 2, .25, .32); puddle(k, 1.9, 1.75, .2)
}
function fuji(k) {
  const f = (x, z, t) => Math.min(3.45 + wob(x * 9, z * 9, .07), 4.15 * Math.pow(Math.max(0, 1 - t), 1.5) * (1 + wob(x * 2, z * 2, .035)))
  k.land(0, -1.3, 3.5, f, (y, x, r) => y > 2.05 + Math.sin(x * 9) * .22 + r * .15 ? '#F6F3EA' : y > 1.1 ? (r < .5 ? '#6E7F95' : '#7C8CA0') : y > .5 ? (r < .5 ? '#66856A' : '#73906C') : (r < .5 ? '#6F8C50' : '#829B58'), { rings: 16, segs: 44 })
  k.flat(10, 2.5, '#5797B0', 0, 3, { fx: FX.water, y: .02 }); k.box(6.9, .07, .1, '#A79F90', 0, 0, 1.75, { c: .02 }); k.flat(10, 1.4, '#8FA663', 0, 4.95, { y: .03 })
  for (const [x, s] of [[-3.6, 1], [-3.1, 1.15], [-2.7, .9], [3.1, 1.1], [3.55, .95], [2.65, .9], [-.35, .85], [.1, 1]]) pine(k, x, Math.abs(x) < 1 ? 1.5 : 1.1 + (s % .3), s)
  house(k, -1.6, 1.28, 0, { w: .85, roof: '#5A4A3F', wall: '#B99B75', chimney: 1 }); house(k, 1.1, 1.3, 0, { w: .9, roof: '#8C4F3E', wall: '#F0E7D4' }); house(k, 2, 1.25, 0, { w: .65, roof: '#5E6872' })
  for (let r = 0; r < 3; r++) for (let i = 0; i < 17; i++) { const x = -1.9 + i * .235, z = 4.33 + r * .13; if (Math.hypot(x, z) < 4.75) k.ball(.085, ['#9C86BE', '#B09BCB', '#8A74AE'][i % 3], x, .09, z, { d: 1, sy: 1.2, ry: i }) }
  boat(k, -1.5, 2.9, .25, '#E6B422'); boat(k, 1.9, 3.2, -.3); torii(k, 3.2, 2.35, -.5, .9)
  puddle(k, 0, 1.5, .24); puddle(k, 1.55, 1.55, .15)
}

const OWN = {
  東京: { fn: tokyo, ground: '#D6CCB8', loop: 1, note: '鐵塔、路口、環狀線', region: '關東、中部' },
  河口湖: { fn: fuji, ground: '#8FA663', note: '富士山、湖邊花田', region: '關東、中部' },
  京都: { fn: kyoto, ground: '#BDB584', note: '五重塔、鳥居山路、鴨川', region: '近畿' },
  福岡: { fn: fukuoka, ground: '#D8CCB4', note: '福岡塔、海濱、屋台', region: '九州' },
  糸島: { fn: itoshima, ground: '#98AB69', note: '夫婦岩、白色鳥居', region: '九州' },
  由布院: { fn: yufuin, ground: '#A3B06C', note: '由布岳、金鱗湖、露天風呂', region: '九州' },
  台北: { fn: taipei, ground: '#CFC5AE', note: '101、四獸山、廟', region: '台灣' },
}
const TW = L => Object.fromEntries(Object.entries(L).map(([n, [note, ground, fn]]) => [n, { fn, ground, note, region: '台灣' }]))
export const MODELS = { ...OWN, ...JAPAN, ...TW(TAIWAN), ...TW(TAIWAN2) }
export const ORDER = ['北海道', '東北', '關東、中部', '近畿', '中國、四國', '九州', '沖繩', '台灣']
export function buildCity(name, base, country = 'jp') {
  const k = new Kit(hash(name + (base || ''))), def = MODELS[name] && !base ? MODELS[name] : generic(k, base, country)
  k.cyl(4.98, 4.98, .36, def.ground, 0, -.36, 0, { seg: 96, ao: 0 })
  def.fn(k); edge(k, def.ground)
  return { k, def }
}
