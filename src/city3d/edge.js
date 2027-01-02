// 底座邊緣的切面：上面是什麼，側面就接著露出什麼（草皮、路面、水），底下是土
import { BufferGeometry, Vector3, Color } from 'three'
const N = 360, TAU = Math.PI * 2, RR = 4.9
/** 邊上每一度最上面那片的顏色 */
function around(k, ground) {
  const P = k.P, C = k.C, F = k.F, top = Array.from({ length: N }, () => [-1, ground, 0])
  for (let i = 0; i < P.length; i += 9) {
    const y = Math.max(P[i + 1], P[i + 4], P[i + 7]); if (y > .3 || y < -.05 || F[i / 3] === 5) continue
    const ax = P[i], az = P[i + 2], bx = P[i + 3], bz = P[i + 5], cx = P[i + 6], cz = P[i + 8]
    if (Math.max(Math.hypot(ax, az), Math.hypot(bx, bz), Math.hypot(cx, cz)) < RR) continue
    const D = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(D) < 1e-7) continue
    for (let j = 0; j < N; j++) { const a = (j + .5) / N * TAU, x = Math.cos(a) * RR, z = Math.sin(a) * RR, u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / D, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / D
      if (u < 0 || v < 0 || u + v > 1) continue; const h = u * P[i + 1] + v * P[i + 4] + (1 - u - v) * P[i + 7]; if (h > top[j][0]) top[j] = [h, new Color(C[i / 1], C[i + 1], C[i + 2]), F[i / 3]] }
  }
  return top
}
export function edge(k, ground) {
  const T = around(k, new Color(ground)), pts = [], cols = [], S1 = new Color('#9A7552'), S2 = new Color('#7C5C43'), S3 = new Color('#B08A62'), at = (a, y, r) => new Vector3(Math.cos(a) * r, y, Math.sin(a) * r)
  const w = (a, s) => Math.sin(a * 7 + s) * .012 + Math.sin(a * 17 + s * 2) * .008, R = 5.0
  const q = (a, b, y0a, y0b, y1a, y1b, c) => { const p = at(a, y0a, R), o = at(b, y0b, R), m = at(b, y1b, R), n = at(a, y1a, R); pts.push(p, o, m, p, m, n); for (let i = 0; i < 6; i++) cols.push(c) }
  for (let j = 0; j < N; j++) {
    const a = j / N * TAU, b = (j + 1) / N * TAU, t = T[j], wet = t[2] === 3, d = wet ? .15 : .055, c = t[1].clone().multiplyScalar(wet ? .86 : .84), h = .018
    const da = d + (wet ? 0 : w(a, 5) * .7), db = d + (wet ? 0 : w(b, 5) * .7), la = .205 + w(a, 1), lb = .205 + w(b, 1)
    q(a, b, h, h, -da, -db, c); q(a, b, -da, -db, -la, -lb, S1); q(a, b, -la, -lb, -.36, -.36, S2)
  }
  let i = 0; k.add(new BufferGeometry().setFromPoints(pts), () => cols[i++], { ao: 0, fx: 5 })
  // 土裡的小石頭
  for (let n = 0; n < 46; n++) { const a = k.r() * TAU, g = Math.floor(a / TAU * N), wet = T[g][2] === 3; k.ball(.018 + k.r() * .022, n % 3 ? '#C2AC8C' : '#8E7A66', Math.cos(a) * 4.995, -(wet ? .2 : .11) - k.r() * .1, Math.sin(a) * 4.995, { d: 0, sy: .7, fx: 5, ao: 0 }) }
}
