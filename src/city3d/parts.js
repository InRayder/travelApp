// 共用零件：樹、房子、大樓、車、石頭、船
import { FX } from './kit.js'
const pick = (k, a) => a[Math.floor(k.r() * a.length)]
export const GREEN = ['#7D9A5B', '#8FA863', '#6C8A52']

export function tree(k, x, z, s = 1, cols = GREEN, y = 0) {
  k.cyl(.035 * s, .055 * s, .34 * s, '#7A5B41', x, y, z, { seg: 6 })
  const c = pick(k, cols), a = k.r() * 6
  k.ball(.25 * s, c, x, y + .5 * s, z, { d: 1, ry: a, sy: .9 }); k.ball(.18 * s, c, x + Math.cos(a) * .17 * s, y + .42 * s, z + Math.sin(a) * .17 * s, { d: 1, ry: a }); k.ball(.16 * s, c, x - Math.cos(a) * .15 * s, y + .58 * s, z - Math.sin(a) * .12 * s, { d: 1 })
}
export function pine(k, x, z, s = 1, y = 0, col) {
  const c = col || pick(k, ['#4F7355', '#5B7F58', '#456650'])
  k.cyl(.04 * s, .05 * s, .2 * s, '#6E523C', x, y, z, { seg: 6 })
  for (let i = 0; i < 3; i++) k.cyl(0, (.27 - i * .06) * s, .34 * s, c, x, y + (.16 + i * .2) * s, z, { seg: 7, ry: k.r() * 3, ao: .25 })
}
export function bush(k, x, z, s, col) { k.ball(.13 * s, col || pick(k, GREEN), x, .06 * s, z, { d: 1, sy: .75, ry: k.r() * 5 }) }
export function rock(k, x, z, s, y = 0, col = '#8E8A82') { k.ball(.2 * s, col, x, y + .04 * s, z, { d: 0, sy: .7, ry: k.r() * 6, rz: .3 }) }

export function house(k, x, z, ry, o = {}) {
  const w = o.w || .8, d = o.d || .62, h = o.h || .42, roof = o.roof || pick(k, ['#5E6872', '#6B5A50', '#8C4F3E']), wall = o.wall || pick(k, ['#F0E7D4', '#E5D6BB', '#DCC9A8'])
  k.at(x, o.y || 0, z, ry, () => {
    k.box(w, h, d, wall)
    k.gable(w + .16, d + .22, o.rh || .28, roof, 0, h - .01, 0, { wall })
    k.box(.15, .26, .02, '#6E4F39', -w * .22, 0, d / 2 + .006, { c: .004 })
    for (const s of [1, -1]) k.box(.19, .15, .015, '#55666E', w * .2, h * .42, s * (d / 2 + .006), { c: .003, fx: FX.win, lit: k.r() * .6, ao: 0 })
    k.box(.015, .15, .18, '#55666E', w / 2 + .006, h * .42, 0, { c: .003, fx: FX.win, lit: k.r() * .6, ao: 0 })
    if (o.chimney) { k.box(.1, .34, .1, '#9A7B66', w * .28, h + .08, -d * .16); k.steam.push(k.world(w * .28, h + .5, -d * .16, .6)) }
  })
}
export function tower(k, x, z, w, d, h, o = {}) {
  const col = o.col || pick(k, ['#E6DCC8', '#D5C3A6', '#B9C3C4', '#C98F73', '#A9B7AE', '#EDE6D8'])
  k.at(x, 0, z, o.ry || 0, () => {
    k.box(w, h, d, col, 0, 0, 0, { c: .035 }); k.wins(w, h - .28, d, Math.max(1, Math.round((h - .2) / .25)), Math.max(2, Math.round(w / .24)), { y: .24, color: o.glass })
    k.box(w - .08, .05, d - .08, '#8F8A80', 0, h - .01, 0, { c: .01 })
    const q = k.r()
    if (q < .4) { k.cyl(.11, .11, .17, '#CFC9BC', w * .18, h + .1, -d * .1, { seg: 12 }); k.cyl(.02, .02, .1, '#77726A', w * .18, h + .02, -d * .1, { seg: 5 }) }
    else if (q < .75) k.box(w * .42, .15, d * .36, '#B8B1A3', -w * .12, h + .03, -d * .08)
    else { k.box(.16, .1, .2, '#A39D90', w * .16, h + .03, 0); k.box(.16, .1, .2, '#A39D90', -w * .16, h + .03, 0) }
    k.box(w * .5, .17, .02, '#43525B', 0, 0, d / 2 + .004, { c: .004, fx: FX.win, lit: .1, ao: 0 })
    if (o.awn) k.box(w * .8, .03, .16, o.awn, 0, .21, d / 2 + .08, { c: .008, rx: .25 })
    if (o.sign) { k.box(.05, h * .42, .15, o.sign, w / 2 + .03, h * .34, d / 2 - .1, { c: .012, fx: FX.lamp }) }
  })
}
export function car(k, x, z, ry, col, y = 0) {
  k.at(x, y, z, ry, () => {
    k.box(.34, .1, .16, col, 0, .04, 0, { c: .03 }); k.box(.19, .08, .14, '#4A5A63', -.01, .13, 0, { c: .025, fx: FX.dry }); k.box(.17, .02, .13, col, -.01, .2, 0, { c: .008 })
    for (const a of [-.1, .1]) for (const b of [-.075, .075]) k.cyl(.036, .036, .03, '#35322E', a, .04, b - .015, { seg: 8, rx: Math.PI / 2, ao: 0 })
    k.box(.012, .03, .1, '#F6DF9B', .172, .075, 0, { c: .003, fx: FX.lamp, ao: 0 })
  })
}
export function lamp(k, x, z) { k.cyl(.014, .02, .55, '#5B564E', x, 0, z, { seg: 6 }); k.ball(.05, '#F8DE95', x, .58, z, { d: 1, fx: FX.lamp, ao: 0 }) }
export function boat(k, x, z, ry, col = '#F3EBDA', y = .03) {
  k.at(x, y, z, ry, () => { k.box(.62, .13, .24, col, 0, 0, 0, { c: .045, fx: FX.dry }); k.box(.5, .02, .17, '#A57F58', 0, .125, 0, { c: .005 }); k.box(.17, .16, .15, '#E8E1D0', -.1, .13, 0, { c: .02 }); k.box(.2, .02, .18, '#3F6E8C', -.1, .29, 0, { c: .006 }); k.cyl(.008, .008, .3, '#6A5B4C', .12, .13, 0, { seg: 5 }) })
}
export function torii(k, x, z, ry, s = 1, y = 0, col = '#CF4B35', cap = '#3B3733') {
  k.at(x, y, z, ry, () => {
    for (const a of [-.34, .34]) { k.cyl(.036, .045, .86, col, a, 0, 0, { seg: 8, ao: .05 }); k.cyl(.052, .056, .08, cap, a, 0, 0, { seg: 8 }) }
    k.box(.86, .055, .055, col, 0, .62, 0, { c: .01, ao: 0 }); k.box(.96, .06, .075, col, 0, .83, 0, { c: .01, ao: 0 }); k.box(1.06, .045, .1, cap, 0, .885, 0, { c: .012, ao: 0 }); k.box(.06, .17, .05, col, 0, .66, 0, { c: .008, ao: 0 })
  }, s)
}
export function zebra(k, x, z, ry, n = 6, len = .5) { k.at(x, 0, z, ry, () => { for (let i = 0; i < n; i++) k.flat(.075, len, '#F2EDE0', (i - (n - 1) / 2) * .15, 0, { y: .024 }) }) }
export function puddle(k, x, z, r, sq = .6) { k.spot(r, '#8FB2C2', x, z, { fx: FX.puddle, y: .03, sz: sq, ry: k.r() * 3, seg: 18 }) }
