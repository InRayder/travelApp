// @vitest-environment node
import { readFileSync } from 'node:fs'
import { loadImage, createCanvas } from '@napi-rs/canvas'
import { describe, expect, it } from 'vitest'
import { bundle, OUT } from '../../../scripts/build-wallpaper.mjs'
import { renderWallpaper, STYLES } from '../wallpaperArt.js'

const day = (title) => ({ dateStr: '1/7 (四)', events: [{ time: '10:00', title, category: 'fun' }] })
const pixels = async (o) => {
    const im = await loadImage(await renderWallpaper({ w: 603, h: 1311, index: 3, style: 'poster', ...o }))
    const c = createCanvas(im.width, im.height).getContext('2d')
    c.drawImage(im, 0, 0)
    return { w: im.width, h: im.height, row: Buffer.from(c.getImageData(130, 840, 430, 50).data).toString('base64') }
}

describe('伺服器畫的桌布', () => {
    it('打包檔是最新的。失敗的話：npm run build:wallpaper，再一起提交', async () => {
        expect(await bundle() === readFileSync(OUT, 'utf8')).toBe(true)
    }, 30_000)
    it('Vercel 帶字型上去的路徑不能超過 256 個字，超過會整個部署失敗', () => {
        const { functions } = JSON.parse(readFileSync(new URL('../../../vercel.json', import.meta.url), 'utf8'))
        expect(functions['api/wallpaper.js'].includeFiles.length).toBeLessThanOrEqual(256)
    })
    it('三款都畫得出來，大小正確', async () => {
        expect(STYLES).toEqual(['collage', 'poster', 'railway'])
        for (const style of STYLES) expect(await pixels({ style, day: day('門司港') })).toMatchObject({ w: 603, h: 1311 })
    }, 30_000)
    it('中文、日文、韓文都有字型，不會每個字都畫成一樣的方框', async () => {
        const seen = new Set()
        for (const t of ['門門門', '鰻鰻鰻', 'ホホホ', '궁궁궁', '문문문']) seen.add((await pixels({ day: day(t) })).row)
        expect(seen.size).toBe(5)
    }, 30_000)
    it('沒有站、沒有衣櫃、有表情符號都不會壞', async () => {
        await pixels({ day: { dateStr: '', events: [] } })
        expect((await pixels({ day: day('拉麵🍜') })).row).toBe((await pixels({ day: day('拉麵') })).row)
    }, 30_000)
})
