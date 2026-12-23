/**
 * 旅遊印章的線條引擎：照片 → 單色線條。純運算，不連網、不用 AI，可以在 Worker 裡跑。
 * 流程：分離天空（去背）→ 抓明暗邊界 → 去掉碎點 → 細線化後描成一樣粗（細線），或留下暗部色塊（版畫）。
 * 主體清楚、天空乾淨的照片效果最好；樹葉遮擋或前景很雜時會有多餘的線，要靠裁切和擦除。
 */
export interface StampPixels { width: number; height: number; data: Uint8ClampedArray }
export type StampStyle = 'line' | 'block'
export interface StampLineOptions {
    style: StampStyle
    /** 0～1：線條多寡 */
    detail: number
    /** 0～1：線條粗細 */
    thick: number
    /** 去掉天空 */
    cut: boolean
}
type F32 = Float32Array<ArrayBuffer>
type U8 = Uint8Array<ArrayBuffer>
/** 每個像素 0～1 的墨水濃度 */
export interface StampInk { ink: F32; w: number; h: number }

function blur(src: ArrayLike<number>, w: number, h: number, s: number): F32 { // 分離式高斯
  if (s < .3) return Float32Array.from(src);
  const r = Math.ceil(s * 2.6), k: number[] = []; let t = 0;
  for (let i = -r; i <= r; i++) { const v = Math.exp(-i * i / (2 * s * s)); k.push(v); t += v; }
  const a = new Float32Array(w * h), b = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = 0; for (let i = -r; i <= r; i++) v += k[i + r] * src[y * w + Math.min(w - 1, Math.max(0, x + i))];
    a[y * w + x] = v / t;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = 0; for (let i = -r; i <= r; i++) v += k[i + r] * a[Math.min(h - 1, Math.max(0, y + i)) * w + x];
    b[y * w + x] = v / t;
  }
  return b;
}
function toLab(img: StampPixels): [F32, F32, F32] {
  const n = img.width * img.height, d = img.data, L = new Float32Array(n), A = new Float32Array(n), B = new Float32Array(n);
  const lin = new Float32Array(256); for (let i = 0; i < 256; i++) { const c = i / 255; lin[i] = c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }
  const f = (t: number) => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  for (let i = 0; i < n; i++) {
    const r = lin[d[i * 4]], g = lin[d[i * 4 + 1]], b = lin[d[i * 4 + 2]];
    const x = f((.4124 * r + .3576 * g + .1805 * b) / .9505), y = f(.2126 * r + .7152 * g + .0722 * b), z = f((.0193 * r + .1192 * g + .9505 * b) / 1.089);
    L[i] = 116 * y - 16; A[i] = 500 * (x - y); B[i] = 200 * (y - z);
  }
  return [L, A, B];
}
// 去背：從上緣和左右上半部的天空往內長。寬鬆度由小到大試，挑「再放寬就會漏進建築」之前的那一檔
function grow(L: F32, A: F32, B: F32, w: number, h: number, tol: number) {
  const n = w * h, m = new Uint8Array(n), q = new Int32Array(n); let a = 0, b = 0;
  const row = (c: F32) => { const v: number[] = []; for (let x = 0; x < w; x++) v.push(c[w * 2 + x]); v.sort((p, q) => p - q); return v[w >> 1]; };
  const M = [row(L), row(A), row(B)], seed = (i: number) => { if (!m[i] && Math.hypot(L[i] - M[0], (A[i] - M[1]) * 2, (B[i] - M[2]) * 2) < 16) { m[i] = 1; q[b++] = i; } };
  for (let x = 0; x < w; x++) seed(x);
  for (let y = 0; y < h * .3; y++) { seed(y * w); seed(y * w + w - 1); }
  while (a < b) {
    const p = q[a++], x = p % w, y = p / w | 0;
    for (let k = 0; k < 4; k++) {
      const X = x + (k === 0 ? 1 : k === 1 ? -1 : 0), Y = y + (k === 2 ? 1 : k === 3 ? -1 : 0); if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
      const i = Y * w + X; if (m[i]) continue;
      if (Math.hypot(L[i] - L[p], (A[i] - A[p]) * 1.5, (B[i] - B[p]) * 1.5) < tol) { m[i] = 1; q[b++] = i; }
    }
  }
  return { m, n: b };
}
function sky(lab: F32[], w: number, h: number, bias: number): U8 {
  const u = w / 480, n = w * h, [L, A, B] = lab.map(c => blur(c, w, h, .8 * u)), T = [.7, 1, 1.4, 1.9, 2.5, 3.2, 4, 5], R = T.map(t => grow(L, A, B, w, h, t));
  let pick = 0; for (let i = 1; i < T.length; i++) { if (R[i].n - R[i - 1].n > n * (T[i] >= 2.5 ? .012 : .09) && R[i - 1].n > n * .1) break; pick = i; if (R[i].n > n * .75) { pick = i - 1; break; } }
  while (pick > 0 && R[pick - 1].n > R[pick].n * .97) pick--; // 面積差不多就用最嚴的，細塔尖才不會被吃掉
  const { m, n: cnt } = R[Math.max(0, Math.min(T.length - 1, pick + bias))];
  if (cnt < n * .04) return new Uint8Array(n);
  // 鐵架中間的洞：跟附近天空同色的也算背景
  const s = w / 16, W = blur(m, w, h, s), C = [L, A, B].map(ch => blur(ch.map((v, i) => v * m[i]), w, h, s));
  const hole = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (!m[i] && W[i] > .03 && Math.hypot(L[i] - C[0][i] / W[i], (A[i] - C[1][i] / W[i]) * 2, (B[i] - C[2][i] / W[i]) * 2) < 7) hole[i] = 1;
  // 只補被建築包住的洞；直接貼著天空的灰色部分是塔尖、屋頂，不能動
  const p = parts(hole, w, h), touch = new Uint8Array(p.out.length);
  for (let i = w; i < n - w; i++) if (hole[i] && (m[i - 1] || m[i + 1] || m[i - w] || m[i + w])) touch[p.id[i]] = 1;
  for (let i = 0; i < n; i++) if (hole[i] && !touch[p.id[i]]) m[i] = 1;
  return m;
}
function thin(m: U8, w: number, h: number): U8 { // Zhang–Suen 細線化：不管原本多粗，都變成一條中心線
  let go = true; const d = [-w, -w + 1, 1, w + 1, w, w - 1, -1, -w - 1];
  for (let x = 0; x < w; x++) m[x] = m[(h - 1) * w + x] = 0; for (let y = 0; y < h; y++) m[y * w] = m[y * w + w - 1] = 0;
  while (go) { go = false;
    for (let s = 0; s < 2; s++) { const del: number[] = [];
      for (let i = w; i < w * h - w; i++) if (m[i]) {
        let c = 0, t = 0; for (let k = 0; k < 8; k++) { const v = m[i + d[k]]; c += v; if (!v && m[i + d[(k + 1) % 8]]) t++; }
        if (c < 2 || c > 6 || t !== 1) continue; const N = m[i - w], E = m[i + 1], S = m[i + w], V = m[i - 1];
        if (s ? (N && E && V) || (N && S && V) : (N && E && S) || (E && S && V)) continue;
        del.push(i);
      }
      if (del.length) { go = true; for (const i of del) m[i] = 0; } } }
  return m;
}
function parts(bin: U8, w: number, h: number) { // 連通區塊
  const id = new Int32Array(w * h).fill(-1), q = new Int32Array(w * h), out: { n: number; span: number }[] = [];
  for (let s = 0; s < w * h; s++) if (bin[s] && id[s] < 0) {
    let a = 0, b = 0, x0 = w, x1 = 0, y0 = h, y1 = 0; q[b++] = s; id[s] = out.length;
    while (a < b) {
      const p = q[a++], x = p % w, y = p / w | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) {
        const X = x + dx, Y = y + dy, i = Y * w + X;
        if (X >= 0 && Y >= 0 && X < w && Y < h && bin[i] && id[i] < 0) { id[i] = out.length; q[b++] = i; }
      }
    }
    out.push({ n: b, span: Math.max(x1 - x0, y1 - y0) });
  }
  return { id, out };
}
function clean(bin: U8, w: number, h: number, span: number, area: number): U8 { const p = parts(bin, w, h); return bin.map((v, i) => v && p.out[p.id[i]].span >= span && p.out[p.id[i]].n >= area ? 1 : 0); }
function bilateral(src: F32, w: number, h: number, r: number, sr: number): F32 {
  const o = new Float32Array(w * h), ss = 2 * (r / 1.6) ** 2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = src[y * w + x]; let v = 0, t = 0;
    for (let dy = -r; dy <= r; dy++) { const Y = y + dy; if (Y < 0 || Y >= h) continue;
      for (let dx = -r; dx <= r; dx++) { const X = x + dx; if (X < 0 || X >= w) continue;
        const g = src[Y * w + X], k = Math.exp(-(dx * dx + dy * dy) / ss - (g - c) ** 2 / (2 * sr * sr)); v += g * k; t += k; } }
    o[y * w + x] = v / t;
  }
  return o;
}
/** 照片 → 墨水濃度 */
export function runStampEngine(img: StampPixels, o: StampLineOptions): StampInk {
  const w = img.width, h = img.height, n = w * h, lab = toLab(img), u = w / 480;
  const bg = o.cut ? sky(lab, w, h, 0) : new Uint8Array(n);
  let fg = clean(bg.map(v => 1 - v), w, h, 40 * u, 900 * u * u);
  const holes = clean(fg.map(v => 1 - v), w, h, 3 * u, 8 * u * u); fg = holes.map(v => 1 - v);
  // 主體內部先拉對比，暗的照片也有線
  const v: number[] = []; for (let i = 0; i < n; i += 7) if (fg[i]) v.push(lab[0][i]); v.sort((a, b) => a - b);
  const lo = v[v.length * .03 | 0] ?? 0, hi = v[v.length * .97 | 0] ?? 100;
  let G = lab[0].map(x => Math.min(1, Math.max(0, (x - lo) / (hi - lo + 1))));
  for (let i = 0; i < n; i++) if (!fg[i]) G[i] = 1;
  const sm = 1 + (1 - o.detail) * 1.6; G = blur(G, w, h, .5 * u); for (let k = 0; k < 2; k++) G = bilateral(G, w, h, Math.round(2 + sm), .13);
  const s = (.9 + (1 - o.detail) * 1.1) * u, g1 = blur(G, w, h, s), g2 = blur(G, w, h, s * 1.7);
  const T = .012 + (1 - o.detail) * .03, hard = new Uint8Array(n), weak = new Uint8Array(n);
  for (let i = 0; i < n; i++) { const d = g2[i] - g1[i]; hard[i] = d > T ? 1 : 0; weak[i] = d > T * .55 ? 1 : 0; }
  const p = parts(weak, w, h), keep = new Uint8Array(p.out.length); for (let i = 0; i < n; i++) if (hard[i]) keep[p.id[i]] = 1;
  let line = weak.map((x, i) => x && fg[i] && keep[p.id[i]] ? 1 : 0);
  line = clean(line, w, h, (10 + (1 - o.detail) * 26) * u, 14 * u * u);
  if (o.style === 'block') {
    const vv: number[] = []; for (let i = 0; i < n; i += 5) if (fg[i]) vv.push(g1[i]); vv.sort((a, b) => a - b); const th = vv[vv.length * (.3 + o.thick * .25) | 0] ?? .4;
    const big = blur(G, w, h, 14 * u); let dark: U8 = Uint8Array.from(g1, (x, i) => fg[i] && x < th * .55 + big[i] * .45 * .95 ? 1 : 0); dark = clean(dark, w, h, 8 * u, 24 * u * u);
    line = line.map((x, i) => x || dark[i] ? 1 : 0);
  }
  // 外輪廓：主體和天空的交界
  const fs = blur(fg, w, h, 1.4 * u), out = new Uint8Array(n);
  for (let i = 0; i < n; i++) out[i] = line[i] || (o.cut && fs[i] > .3 && fs[i] < .7) ? 1 : 0;
  let S: F32, c: number;
  if (o.style === 'block') { S = blur(out, w, h, .9 * u); c = .5; }
  else { // 細線化後重新描成一樣粗的線，才像刻出來的章
    const t = clean(thin(clean(out, w, h, 9 * u, 1), w, h), w, h, (9 + (1 - o.detail) * 16) * u, 1), r = (.8 + o.thick * 1.3) * u;
    S = blur(t, w, h, r); c = .19 / r;
    return { ink: S.map(x => Math.min(1, Math.max(0, (x / c - .55) * 2.2 + .5))), w, h };
  }
  return { ink: S.map(x => Math.min(1, Math.max(0, (x - c) * 7 + .5))), w, h };
}

/** 圓形範圍內平均有多少墨水：太低代表做出來幾乎是空白的 */
export function inkAmount(r: StampInk): number {
    const c = r.w / 2
    let s = 0, n = 0
    for (let y = 0; y < r.h; y += 2) for (let x = 0; x < r.w; x += 2) {
        if (Math.hypot(x - c, y - r.h / 2) < c * .9) { s += r.ink[y * r.w + x]; n++ }
    }
    return n ? s / n : 0
}
export const MIN_INK = .012

/**
 * 整張都很平滑的照片，去天空可能連主體一起去掉，變成空白的章：
 * 線條太少就改成不去背、線條多一點再試一次，留比較多的那個。
 */
export async function inkWithFallback(run: (o: StampLineOptions) => Promise<StampInk>, o: StampLineOptions): Promise<StampInk & { empty: boolean }> {
    let best = await run(o), amount = inkAmount(best)
    if (o.cut && amount < .06) {
        const next = await run({ ...o, cut: false }), a = inkAmount(next)
        if (a > amount * 1.5) { best = next; amount = a }
    }
    if (amount < .03) {
        const next = await run({ ...o, cut: false, detail: .9 }), a = inkAmount(next)
        if (a > amount) { best = next; amount = a }
    }
    return { ...best, empty: amount < MIN_INK }
}
