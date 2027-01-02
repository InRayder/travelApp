// 積木工具：把一座城市的所有零件合成一個模型，每個頂點自帶顏色，所以整座城市只畫一次。
import * as T from 'three'

// fx：這個面遇到天氣要怎麼反應
export const FX = { none: 0, win: 1, water: 3, lamp: 4, dry: 5, puddle: 6, lot: 7 }
export const rng = s => { let a = s >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
export const hash = s => [...s].reduce((h, c) => Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0, 2166136261)
const V = (x, y, z) => new T.Vector3(x, y, z)

/** 倒角的盒子，底面在 y=0。邊緣吃得到光，看起來像削過的木頭 */
function bevelBox(w, h, d, c) {
  c = Math.min(c, w / 3, h / 3, d / 3)
  const X = w / 2, Z = d / 2, out = []
  const quad = (a, b, e, f) => out.push(a, b, e, a, e, f)
  const p = (sx, sy, sz, k) => V(sx * (X - (k === 0 ? 0 : c)), h / 2 + sy * (h / 2 - (k === 1 ? 0 : c)), sz * (Z - (k === 2 ? 0 : c)))
  for (const s of [1, -1]) {
    quad(p(s, -1, s, 0), p(s, -1, -s, 0), p(s, 1, -s, 0), p(s, 1, s, 0))
    quad(p(-s, s, 1, 1), p(s, s, 1, 1), p(s, s, -1, 1), p(-s, s, -1, 1))
    quad(p(-s, -1, s, 2), p(s, -1, s, 2), p(s, 1, s, 2), p(-s, 1, s, 2))
    for (const t of [1, -1]) {
      quad(p(s, -1, t, 0), p(s, 1, t, 0), p(s, 1, t, 2), p(s, -1, t, 2))
      quad(p(s, t, -1, 0), p(s, t, 1, 0), p(s, t, 1, 1), p(s, t, -1, 1))
      quad(p(-1, s, t, 1), p(1, s, t, 1), p(1, s, t, 2), p(-1, s, t, 2))
      for (const u of [1, -1]) out.push(p(s, t, u, 0), p(s, t, u, 1), p(s, t, u, 2))
    }
  }
  // 面的方向一律朝外
  const mid = V(0, h / 2, 0), n = V(), q = V()
  for (let i = 0; i < out.length; i += 3) {
    n.copy(out[i + 1]).sub(out[i]).cross(q.copy(out[i + 2]).sub(out[i]))
    if (n.dot(q.copy(out[i]).add(out[i + 1]).add(out[i + 2]).divideScalar(3).sub(mid)) < 0) [out[i + 1], out[i + 2]] = [out[i + 2], out[i + 1]]
  }
  return new T.BufferGeometry().setFromPoints(out)
}

export class Kit {
  constructor(seed) { this.P = []; this.N = []; this.C = []; this.F = []; this.m = new T.Matrix4(); this.r = rng(seed); this.steam = []; this.movers = [] }
  /** 在某個位置、某個角度裡面擺東西 */
  at(x, y, z, ry, fn, s = 1) {
    const keep = this.m
    this.m = keep.clone().multiply(new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(0, ry, 0)), V(s, s, s)))
    fn(this); this.m = keep; return this
  }
  add(geo, color, o = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo
    if (!o.smooth || !g.attributes.normal) g.computeVertexNormals()
    const L = new T.Matrix4().compose(V(o.x || 0, o.y || 0, o.z || 0), new T.Quaternion().setFromEuler(new T.Euler(o.rx || 0, o.ry || 0, o.rz || 0)), V(o.sx || 1, o.sy || 1, o.sz || 1))
    const M = this.m.clone().multiply(L), NM = new T.Matrix3().getNormalMatrix(M)
    const pos = g.attributes.position, nor = g.attributes.normal, v = V(), n = V(), col = new T.Color(color), c2 = new T.Color()
    g.computeBoundingBox(); const y0 = g.boundingBox.min.y, yh = Math.max(.001, g.boundingBox.max.y - y0)
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i)
      c2.set(typeof color === 'function' ? color(v) : col)
      // 靠近底部稍微暗一點，像東西真的放在桌上
      if (o.ao !== 0) c2.multiplyScalar(1 - (o.ao ?? .16) * (1 - (v.y - y0) / yh))
      n.fromBufferAttribute(nor, i).applyMatrix3(NM).normalize(); v.applyMatrix4(M)
      // 山靠近底座邊緣就慢慢降下來，不要像被刀切掉
      if (o.rim) { const d = Math.hypot(v.x, v.z); if (d > 3.95) { const t = Math.min(1, (d - 3.95) / 1.03); v.y *= 1 - t * t * (3 - 2 * t) } if (d > 4.98) { v.x *= 4.98 / d; v.z *= 4.98 / d } }
      this.P.push(v.x, v.y, v.z); this.N.push(n.x, n.y, n.z); this.C.push(c2.r, c2.g, c2.b)
      this.F.push(o.fx === FX.win ? 1 + (o.lit ?? 0) * .99 : o.fx || 0)
    }
    return this
  }
  box(w, h, d, color, x = 0, y = 0, z = 0, o = {}) { return this.add(bevelBox(w, h, d, o.c ?? .025), color, { ...o, x, y, z }) }
  cyl(rt, rb, h, color, x = 0, y = 0, z = 0, o = {}) { const g = new T.CylinderGeometry(rt, rb, h, o.seg || 12); g.translate(0, h / 2, 0); return this.add(g, color, { smooth: (o.seg || 12) > 9, ...o, x, y, z }) }
  ball(r, color, x, y, z, o = {}) { return this.add(new T.IcosahedronGeometry(r, o.d ?? 2), color, { smooth: false, ...o, x, y, z }) }
  /** 平貼在地上的一片：馬路、水面、田 */
  flat(w, d, color, x, z, o = {}) { const g = new T.PlaneGeometry(w, d, o.n || 1, o.n || 1); g.rotateX(-Math.PI / 2); return this.add(g, color, { ao: 0, fx: FX.lot, ...o, x, y: o.y ?? .012, z }) }
  spot(r, color, x, z, o = {}) { const g = new T.CircleGeometry(r, o.seg || 28); g.rotateX(-Math.PI / 2); return this.add(g, color, { ao: 0, ...o, x, y: o.y ?? .014, z }) }
  /** 兩點之間一根桿子 */
  bar(a, b, t, color, o = {}) {
    const A = V(...a), B = V(...b), len = A.distanceTo(B), g = new T.BoxGeometry(t, len, t)
    const q = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), B.clone().sub(A).normalize())
    g.applyMatrix4(new T.Matrix4().compose(A.clone().add(B).multiplyScalar(.5), q, V(1, 1, 1)))
    return this.add(g, color, { ao: 0, ...o })
  }
  /** 一面牆的窗戶 */
  wins(w, h, d, rows, cols, o = {}) {
    const col = o.color || '#5E7480', ww = w / cols * (o.fill || .55), hh = h / rows * (o.tall || .5)
    for (let s = 0; s < 4; s++) {
      const W = s % 2 ? d : w, D = s % 2 ? w : d, n = s % 2 ? Math.max(1, Math.round(cols * d / w)) : cols, a = s * Math.PI / 2
      for (let r = 0; r < rows; r++) for (let c = 0; c < n; c++) {
        const u = -W / 2 + W * (c + .5) / n, e = D / 2 + .006, g = new T.PlaneGeometry(Math.min(ww, W / n * .7), hh)
        this.add(g, col, { x: u * Math.cos(a) + e * Math.sin(a) + (o.x || 0), y: (o.y || 0) + h * (r + .55) / rows, z: -u * Math.sin(a) + e * Math.cos(a) + (o.z || 0), ry: a, ao: 0, fx: FX.win, lit: this.r() })
      }
    }
    return this
  }
  /** 有屋脊的斜屋頂；屋脊沿著 x */
  gable(w, d, h, color, x, y, z, o = {}) {
    const X = w / 2, Z = d / 2, t = .07, pts = []
    for (const s of [1, -1]) {
      const a = [-X, 0, s * Z], b = [X, 0, s * Z], c = [X, h, 0], e = [-X, h, 0], up = p => [p[0], p[1] + t, p[2]]
      const q = (p, r, m, k) => pts.push(p, r, m, p, m, k)
      q(up(a), up(b), up(c), up(e)); q(a, b, c, e); q(a, b, up(b), up(a)); q(a, e, up(e), up(a)); q(b, c, up(c), up(b))
    }
    const g = new T.BufferGeometry().setFromPoints(pts.map(p => V(...p))); fixUp(g)
    this.add(g, color, { ao: .1, ...o, x, y, z })
    const k = new T.BufferGeometry().setFromPoints([V(-X * .9, 0, -Z * .86), V(-X * .9, h * .9, 0), V(-X * .9, 0, Z * .86), V(X * .9, 0, Z * .86), V(X * .9, h * .9, 0), V(X * .9, 0, -Z * .86)])
    return this.add(k, o.wall || '#EFE6D2', { ...o, fx: FX.dry, x, y, z })
  }
  /** 日式翹角屋頂：四面往上收，四個角翹起來 */
  eaves(a, b, h, lift, color, x, y, z, o = {}) {
    const S = 8, K = 5, pts = [], P = (s, i, j) => {
      const u = i / S * 2 - 1, t = j / K, half = a + (b - a) * (1 - Math.pow(1 - t, 1.5)), yy = h * Math.pow(t, 1.35) + lift * Math.pow(Math.abs(u), 3) * (1 - t) ** 2
      const px = u * half, pz = half * (o.ratio || 1), A = s * Math.PI / 2
      return s % 2 ? V(Math.sin(A) * half, yy, -Math.sin(A) * u * half * (o.ratio || 1)) : V(Math.cos(A) * px, yy, Math.cos(A) * pz)
    }
    for (let s = 0; s < 4; s++) for (let i = 0; i < S; i++) {
      for (let j = 0; j < K; j++) { const p = P(s, i, j), q = P(s, i + 1, j), r = P(s, i + 1, j + 1), t = P(s, i, j + 1); pts.push(p, q, r, p, r, t) }
      const p = P(s, i, 0), q = P(s, i + 1, 0), dn = .06; const p2 = p.clone().setY(p.y - dn), q2 = q.clone().setY(q.y - dn), c = V(0, .02, 0); pts.push(p2, q2, q, p2, q, p, p2, c, q2)
    }
    const g = new T.BufferGeometry().setFromPoints(pts); fixUp(g, true)
    return this.add(g, color, { ao: .2, ...o, x, y, z })
  }
  /** 山：hf 給高度，cf 給顏色 */
  land(cx, cz, r, hf, cf, o = {}) {
    const R = o.rings || 12, S = o.segs || 30, pts = [], g = (i, j) => {
      const t = i / R, a = (j % S + (i % 2) * .5) / S * Math.PI * 2, x = Math.cos(a) * r * t, z = Math.sin(a) * r * t * (o.sq || 1)
      return V(x, i === R ? -.02 : hf(x, z, t), z)
    }
    for (let i = 0; i < R; i++) for (let j = 0; j < S; j++) { const a = g(i, j), b = g(i, j + 1), c = g(i + 1, j + 1), d = g(i + 1, j); pts.push(a, b, c); pts.push(a, c, d) }
    const geo = new T.BufferGeometry().setFromPoints(pts); fixUp(geo, true)
    // 一面一個顏色，看起來像削出來的
    const pos = geo.attributes.position, cols = []; for (let i = 0; i < pos.count; i += 3) { const y = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3, xx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3; const c = new T.Color(cf(y, xx, this.r())); cols.push(c, c, c) }
    let k = 0; return this.add(geo, () => cols[k++], { ao: 0, rim: 1, ...o, x: cx, y: 0, z: cz })
  }
  world(x, y, z, s = 1) { const v = V(x, y, z).applyMatrix4(this.m); return [v.x, v.y, v.z, s] }
  mesh(mat) {
    const g = new T.BufferGeometry()
    for (const [n, a, s] of [['position', this.P, 3], ['normal', this.N, 3], ['color', this.C, 3], ['fx', this.F, 1]]) g.setAttribute(n, new T.Float32BufferAttribute(a, s))
    const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m
  }
}
/** 讓每個面朝上（朝外） */
function fixUp(g, soft) {
  const p = g.attributes.position, a = V(), b = V(), c = V(), n = V()
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2)
    n.copy(b).sub(a).cross(c.clone().sub(a)); const flat = Math.abs(n.y) < 1e-5
    const out = flat ? n.x * (a.x + b.x + c.x) + n.z * (a.z + b.z + c.z) : n.y
    if (out < 0) { p.setXYZ(i + 1, c.x, c.y, c.z); p.setXYZ(i + 2, b.x, b.y, b.z) }
  }
}
