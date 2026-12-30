/**
 * App 圖示：用阿琵的圖（src/components/mascot/apei.ts）產生全部尺寸。
 *
 *   node scripts/app-icon.cjs
 * 要有 Playwright（這個專案沒裝；裝在全域的話先設 NODE_PATH=$(npm root -g)）。
 *
 * 輸出：design/app-icon/*.svg（原稿）、public/ 的圖示、public/preview/（測試版）。產生完要自己看過再提交。
 */
const fs = require('fs')
const path = require('path')
const { chromium } = require('playwright')

const ROOT = path.join(__dirname, '..')
const YELLOW = '#E6B422'

/** 微笑的阿琵，不要腳（前兩條線） */
const apei = fs.readFileSync(path.join(ROOT, 'src/components/mascot/apei.ts'), 'utf8')
    .match(/AP_FOUND = '([\s\S]*?)'\n/)[1].replace(/ class="[^"]*"/g, '').replace(/^(<path [^>]*>){2}/, '')

/** 貼紙白邊：每個形狀描一圈粗的白線，墊在後面 */
const edge = (svg, w) => svg.replace(/<(path|ellipse|circle|rect)\b([^>]*?)(\/?)>/g, (_, tag, attrs, end) => {
    const stroke = /stroke=/.test(attrs) ? +(attrs.match(/stroke-width="([\d.]+)"/) || [0, 1])[1] : 0
    const line = /fill="none"/.test(attrs) || (!/fill=/.test(attrs) && stroke > 0)
    const shape = attrs.replace(/ (fill|stroke|stroke-width|stroke-linejoin|stroke-linecap)="[^"]*"/g, '')
    return `<${tag}${shape} fill="${line ? 'none' : '#fff'}" stroke="#fff" stroke-width="${stroke + 2 * w}" stroke-linejoin="round" stroke-linecap="round"${end}>`
})

/** 放大 scale 倍，阿琵座標的 (x, y) 放在正中間 */
const icon = (scale, x, y, extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><rect width="1024" height="1024" fill="${YELLOW}"/><g transform="translate(512 512) scale(${scale}) translate(${-x} ${-y})">${edge(apei, 5)}${apei}</g>${extra}</svg>\n`
const ribbon = (y, h, size, textY) => `<rect y="${y}" width="1024" height="${h}" fill="#DC2626"/><text x="512" y="${textY}" text-anchor="middle" dominant-baseline="central" font-family="Noto Sans TC, Noto Sans CJK TC, sans-serif" font-weight="900" font-size="${size}" fill="#fff">測試版</text>`

/** Android 狀態列的小圖示只看透明度、會塗成單色，所以是透明底的剪影，眼睛和領巾挖空 */
const badge = '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="24 -1 190 190"><defs><mask id="m" maskUnits="userSpaceOnUse" x="0" y="-20" width="230" height="230"><rect y="-20" width="230" height="230" fill="#fff"/><circle cx="118" cy="58" r="10.5" fill="#000"/><path d="M68 89c20 13 46 16 70 10" fill="none" stroke="#000" stroke-width="9"/></mask></defs><g fill="#fff"><g mask="url(#m)"><path d="M100 24c24 0 38 17 38 38 0 16-7 26-4 38 13 11 17 28 13 44-7 25-31 34-55 32-20-1-38-9-48-24l-24-3c12-8 19-17 25-29 7-15 20-22 25-32-6-8-8-17-8-26 0-22 14-38 38-38z"/><path d="M76 34C60 22 42 21 31 28c9 1 16 4 21 9-11-1-20 3-24 12 12-3 22-1 29 4-6 3-9 8-10 14 9-6 17-8 25-7z"/></g><path d="M131 55c18 3 32 6 46 3 17-4 31 5 31 17s-15 20-31 13c-13-6-28-7-46-6z"/></g></svg>\n'

const SVGS = {
    'icon': icon(5.86, 133, 79),
    'icon-maskable': icon(4.3, 120, 52),
    'favicon': icon(6.3, 131, 72),
    'icon-preview': icon(5.86, 133, 79, ribbon(764, 260, 170, 888)),
    'icon-maskable-preview': icon(4.3, 120, 52, ribbon(720, 304, 120, 822)),
    'badge': badge,
}
const PNGS = [
    ['icon', 'icon_base.png', 1024], ['icon', 'pwa-512x512.png', 512], ['icon', 'pwa-192x192.png', 192], ['icon', 'apple-touch-icon.png', 180],
    ['icon-maskable', 'pwa-maskable-512x512.png', 512],
    ['icon-preview', 'preview/pwa-512x512.png', 512], ['icon-preview', 'preview/pwa-192x192.png', 192], ['icon-preview', 'preview/apple-touch-icon.png', 180],
    ['icon-maskable-preview', 'preview/pwa-maskable-512x512.png', 512],
    ['badge', 'badge-96x96.png', 96],
]

/** .ico 就是幾張 PNG 前面加目錄 */
const ico = shots => {
    const head = Buffer.alloc(6 + 16 * shots.length)
    head.writeUInt16LE(1, 2); head.writeUInt16LE(shots.length, 4)
    let at = head.length
    shots.forEach(([size, png], i) => {
        const o = 6 + 16 * i
        head[o] = head[o + 1] = size
        head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(png.length, o + 8); head.writeUInt32LE(at, o + 12)
        at += png.length
    })
    return Buffer.concat([head, ...shots.map(s => s[1])])
}

;(async () => {
    const browser = await chromium.launch(), page = await browser.newPage()
    const shot = async (id, size) => {
        await page.setViewportSize({ width: size, height: size })
        await page.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${SVGS[id]}`)
        return page.screenshot({ omitBackground: true })
    }
    for (const [id, svg] of Object.entries(SVGS)) fs.writeFileSync(path.join(ROOT, `design/app-icon/${id}.svg`), svg)
    for (const [id, file, size] of PNGS) fs.writeFileSync(path.join(ROOT, 'public', file), await shot(id, size))
    const small = []
    for (const size of [16, 32, 48]) small.push([size, await shot('favicon', size)])
    fs.writeFileSync(path.join(ROOT, 'public/favicon.ico'), ico(small))
    await browser.close()
})()
