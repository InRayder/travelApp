/** 第一個畫面的機場：窗外飛機輪流起飛、降落，上面是翻頁班表。兩邊用同一個時間，離地那一刻班表改成「已起飛」 */
import { AP_LOST } from '../mascot/apei'

/** 一輪幾秒：一架起飛、一架降落、班表往上翻一班 */
export const LOOP = 8
/** 減少動態效果時停在這一刻：飛機剛離地 */
export const STILL_AT = 2.8

const cl = (x: number) => Math.min(1, Math.max(0, x))
const sg = (t: number, a: number, d: number) => cl((t - a) / d)
const io = (x: number) => x * x * (3 - 2 * x)

// ---- 窗外 ----
const cloud = (x: number, y: number) => `<path transform="translate(${x} ${y})" d="M8 26a11 11 0 0 1 2-22 16 16 0 0 1 29-3 12 12 0 0 1 17 10 8 8 0 0 1 0 15z" fill="#FFFDF6"/>`
const plane = (tail: string) => `<g class="gear"><path d="M26 14v8M-14 14v8" stroke="#6B655B" stroke-width="2.5"/><circle cx="26" cy="23" r="3.5" fill="#2E2C29"/><circle cx="-14" cy="23" r="3.5" fill="#2E2C29"/></g>`
  + `<path d="M-46 4c0-7 8-10 18-10h42c16 0 30 6 34 12-6 7-18 9-34 9h-40c-12 0-20-4-20-11z" fill="#FFFDF6"/><path d="M-44 2l-10-22h11l16 16z" fill="${tail}"/><path d="M-4 4l-20 26h13L18 6z" fill="#D8D2C4"/><path d="M30 0c6 0 11 2 14 5H30z" fill="#5B84B1"/>`
  + [-14, -4, 6, 16].map(x => `<circle cx="${x}" cy="2" r="2.4" fill="#5B84B1"/>`).join('')
const TAILS = ['#D64045', '#2F6E9E', '#E6B422', '#4B7F52']
/** 左右多畫一截，平板、電腦比較寬也不會露餡 */
const wide = (y: number, h: number, fill: string) => `<rect x="-400" y="${y}" width="1200" height="${h}" fill="${fill}"/>`

export const airportArt = () => wide(-600, 900, '#F3E7CA')
  + `<svg x="-400" y="0" width="1200" height="150" viewBox="-400 0 1200 150">${wide(0, 150, '#A9D3DD')}`
  + `<g class="fs-clouds">${[[30, 18], [210, 34], [340, 12], [-190, 34], [-370, 18], [-60, 12], [-590, 34], [-770, 18]].map(([x, y]) => cloud(x, y)).join('')}</g>`
  + `<path d="M-400 112c80-26 130-20 190-6s110-22 190-8 120-20 190-6 100-20 180-4 150-14 250 2v60H-400z" fill="#8FB3A0"/>${wide(104, 46, '#8FA177')}${wide(113, 15, '#7C7F80')}<path d="M-400 120.5H800" stroke="#FFFDF6" stroke-width="1.8" stroke-dasharray="16 14"/>`
  + '<g fill="#C9B58A"><path d="M330 106V68h12v38z"/><path d="M322 70l4-16h20l4 16z" fill="#5B84B1"/><rect x="324" y="50" width="24" height="5" rx="2"/></g>'
  + '<g class="fs-up"></g><g class="fs-down"></g><g class="fs-puff" fill="#FFFDF6"></g></svg>'
  + `<g fill="#FFFDF6">${wide(-5, 8, '#FFFDF6')}${wide(148, 8, '#FFFDF6')}${[-116, 138, 392, 646].map(x => `<rect x="${x}" y="0" width="7" height="150"/>`).join('')}</g>`
  + wide(238, 100, '#C98F3C') + wide(235, 5, '#A87125')
  + '<g transform="translate(196 92) scale(.5)"><rect x="56" y="242" width="246" height="60" rx="14" fill="#2F6E9E"/><path d="M56 262h246" stroke="#235A85" stroke-width="5"/><path d="M96 244v56M262 244v56" stroke="#7B4A3A" stroke-width="12"/><circle cx="80" cy="304" r="8" fill="#2E2C29"/><circle cx="278" cy="304" r="8" fill="#2E2C29"/><path d="M70 196h218a14 14 0 0 1 14 14v32H56v-32a14 14 0 0 1 14-14z" fill="#3A80B3"/><path d="M96 196v46M262 196v46" stroke="#7B4A3A" stroke-width="12"/><path d="M160 242h38v8a6 6 0 0 1-6 6h-26a6 6 0 0 1-6-6z" fill="#E6B422"/></g>'
  + `<g transform="translate(20 94) scale(.72)">${AP_LOST}</g>`

/** 畫窗外的第 t 秒 */
export function makeSky(svg: SVGElement) {
  const q = (s: string) => svg.querySelector<SVGGElement>(s)!
  const up = q('.fs-up'), down = q('.fs-down'), puff = q('.fs-puff'), clouds = q('.fs-clouds'), head = q('.ap-head'), eye = q('.ap-eye')
  const GROUND = 95, SIZE = 1.15
  let last = -1
  return (t: number) => {
    const k = Math.floor(t / LOOP), s = t - k * LOOP
    if (k !== last) { up.innerHTML = plane(TAILS[k % 4]); down.innerHTML = plane(TAILS[(k + 2) % 4]); last = k }
    // 起飛：滑行、加速、抬頭、往右上飛走
    const run = sg(s, -.2, 4.1), climb = sg(s, 2.15, 1.8)
    up.setAttribute('transform', `translate(${-70 + run * run * 610} ${GROUND - climb * climb * 150}) rotate(${-15 * io(sg(s, 1.95, .7))} -10 14) scale(${SIZE})`)
    ;(up.firstElementChild as SVGElement).style.opacity = String(1 - sg(s, 2.6, .5))
    // 降落：從右上滑下來、點地冒煙、煞車往左滑走
    const d = s - 3.5, fall = cl(d / 1.7), on = d - 1.7, tilt = 7 * (1 - cl(on / .6))
    const x = on > 0 ? 250 - 340 * (1 - (1 - cl(on / 2.5)) ** 1.7) : 480 - 230 * fall, y = on > 0 ? GROUND : GROUND - 112 * (1 - fall) ** 1.25
    down.setAttribute('transform', `translate(${x} ${y}) scale(${-SIZE} ${SIZE}) rotate(${-Math.min(7, tilt)} -14 23)`)
    down.style.opacity = d < 0 ? '0' : '1'
    puff.innerHTML = on > 0 && on < .8 ? [0, 1, 2].map(i => `<circle cx="${266 + i * 9 + on * 22}" cy="${121 - i * 3 - on * 9}" r="${3 + on * 8 - i}" opacity="${.85 * (1 - on / .8)}"/>`).join('') : ''
    clouds.setAttribute('transform', `translate(${(t * 5) % 400} 0)`)
    // 阿琵跟著飛機抬頭、低頭，偶爾眨眼
    head.setAttribute('transform', `rotate(${-9 * io(sg(s, 2.1, .8)) * (1 - io(sg(s, 4.9, .6)))} 96 92)`)
    eye.setAttribute('transform', (t + .7) % 3.7 < .16 ? 'translate(0 48.4) scale(1 .12)' : '')
  }
}

// ---- 翻頁班表 ----
const CITY = ['福岡　', '札幌　', '首爾　', '沖繩　', '大阪　', '曼谷　', '名古屋', '釜山　', '東京　'], MIN = [0, 15, 25, 40, 55, 70, 80, 95, 110]
const POOL = '東京大阪福岡札幌沖繩首爾準時登機'
/** 班表用到的字，先載好字型再畫 */
export const BOARD_TEXT = CITY.join('') + POOL + '已起飛中出發0123456789:'
const pad = (n: number) => String(n).padStart(2, '0')
/** 一排 11 格：時間 5、城市 3、狀態 3 */
export function boardRows(k: number, gone: boolean, rows: number): string[] {
  return Array.from({ length: rows }, (_, r) => {
    const i = k + r, m = 560 + Math.floor(i / 9) * 130 + MIN[i % 9]
    return `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}${CITY[i % 9]}${r ? '準時　' : gone ? '已起飛' : '登機中'}`
  })
}
const W = 350, ROW = 29.5, CELL = 26
const WIDTHS = [21, 21, 11, 21, 21, 29, 29, 29, 27, 27, 27], GAPS = [0, 0, 0, 0, 0, 16, 0, 0, 16, 0, 0]
const tint = (i: number, status: string) => i < 5 ? '#F6D36B' : i < 8 ? '#FFFDF6' : status === '已起飛' ? '#9FD0B4' : status === '登機中' ? '#F6D36B' : '#CFC8B8'

export function makeBoard(cv: HTMLCanvasElement, rows: number) {
  const H = 30 + rows * ROW, c = cv.getContext('2d')
  cv.style.aspectRatio = `${W}/${H}`
  if (!c) return () => {}
  const box = (x: number, y: number, w: number, h: number, r: number) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fill() }
  const glyph = (ch: string, x: number, y: number, w: number, color: string) => {
    c.fillStyle = color
    c.font = `${w > 24 ? 21 : 20}px Huninn, "PingFang TC", "Noto Sans TC", sans-serif`
    c.textAlign = 'center'; c.textBaseline = 'middle'
    c.fillText(ch, x + w / 2, y + CELL / 2 + 1)
  }
  const flap = (ch: string, x: number, y: number, w: number, color: string, top: boolean, sy: number, shade: number) => {
    c.save()
    c.translate(0, y + CELL / 2); c.scale(1, sy); c.translate(0, -y - CELL / 2)
    c.beginPath(); c.rect(x, top ? y : y + CELL / 2, w, CELL / 2); c.clip()
    c.fillStyle = '#3B3834'; box(x, y, w, CELL, 3); glyph(ch, x, y, w, color)
    if (shade) { c.fillStyle = `rgba(0,0,0,${shade})`; c.fillRect(x, y, w, CELL) }
    c.restore()
  }
  /** p 從 0 翻到 1：a 的上半頁蓋下來變成 b */
  const cell = (a: string, b: string, p: number, x: number, y: number, w: number, ca: string, cb: string) => {
    if (p <= 0 || p >= 1) { c.fillStyle = '#3B3834'; box(x, y, w, CELL, 3); glyph(p >= 1 ? b : a, x, y, w, p >= 1 ? cb : ca) }
    else {
      flap(b, x, y, w, cb, true, 1, 0); flap(a, x, y, w, ca, false, 1, 0)
      if (p < .5) flap(a, x, y, w, ca, true, 1 - p * 2, p * .5)
      else flap(b, x, y, w, cb, false, p * 2 - 1, (1 - p) * .5)
    }
    c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(x, y + CELL / 2 - .5, w, 1)
  }
  return (t: number) => {
    const px = Math.round(cv.clientWidth * Math.min(3, window.devicePixelRatio || 1))
    if (!px) return
    if (cv.width !== px) { cv.width = px; cv.height = Math.round(px * H / W) }
    c.setTransform(px / W, 0, 0, px / W, 0, 0)
    c.clearRect(0, 0, W, H)
    c.fillStyle = '#24221F'; box(0, 0, W, H, 14)
    c.fillStyle = '#FFFDF6'; c.font = '13px Huninn, sans-serif'; c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillText('出發', 16, 14.5)
    const k = Math.floor(t / LOOP), s = t - k * LOOP, first = s < 4.2
    // 飛機離地：改成「已起飛」；飛遠了：整頁往上翻一班
    const from = boardRows(k, !first, rows), to = first ? boardRows(k, true, rows) : boardRows(k + 1, false, rows), start = first ? 2.4 : 5.3
    for (let r = 0; r < rows; r++) {
      const y = 26 + r * ROW, sa = from[r].slice(8), sb = to[r].slice(8)
      for (let i = 0, x = 14; i < 11; x += WIDTHS[i] + 2, i++) {
        x += GAPS[i]
        const a = from[r][i], b = to[r][i], w = WIDTHS[i], ca = tint(i, sa), cb = tint(i, sb)
        if (i === 2) { glyph(':', x, y, w, '#F6D36B'); continue }
        const u = (s - start - r * .16 - i * .055) / .17, n = 3
        if (u <= 0 || a === b && ca === cb) cell(a, a, 0, x, y, w, ca, ca)
        else if (u >= n) cell(b, b, 1, x, y, w, cb, cb)
        else {
          const m = Math.floor(u), at = (j: number) => j <= 0 ? a : j >= n ? b : i < 5 ? String((+a + j * 3 + i) % 10) : POOL[(i * 5 + r * 3 + j * 7 + k) % POOL.length]
          cell(at(m), at(m + 1), u - m, x, y, w, ca, cb)
        }
      }
    }
  }
}
