/** 把照片和印章變成手札自己的一份：原本的照片刪了、印章改了，已經貼好的都不受影響 */
import { ART_SIZE, drawStamp, loadImage as loadArt, stampFontReady } from '../../utils/stampDraw'
import { readPhoto } from '../../services/stampMaker'
import { loadImage } from '../recap/recapCardDraw'
import type { Stamp } from '../../services/stampBox'
import { newId } from '../../utils/journal'

const PHOTO_SIDE = 1280
const STAMP_SIDE = 460
export interface JournalFile { id: string; data: string }
export interface PhotoFile extends JournalFile { tall: boolean }

function shrink(src: CanvasImageSource, w: number, h: number): PhotoFile {
    const k = Math.min(1, PHOTO_SIDE / Math.max(w, h)), c = document.createElement('canvas'), g = c.getContext('2d')
    c.width = Math.max(1, Math.round(w * k))
    c.height = Math.max(1, Math.round(h * k))
    if (!g) throw new Error('這個瀏覽器不能放照片')
    g.drawImage(src, 0, 0, c.width, c.height)
    return { id: newId('f'), data: c.toDataURL('image/jpeg', .84), tall: h > w * 1.05 }
}
export async function photoFromFile(file: File): Promise<PhotoFile> {
    const c = await readPhoto(file)
    return shrink(c, c.width, c.height)
}
export async function photoFromUrl(url: string): Promise<PhotoFile> {
    const im = await loadImage(url)
    if (!im) throw new Error('照片拿不到，連上網路再試一次')
    return shrink(im, im.naturalWidth, im.naturalHeight)
}

/** 印章現在的樣子；沒改過的話每次都是同一個代號，同一顆蓋很多次只存一份 */
export async function stampFile(s: Stamp): Promise<JournalFile> {
    const look = { name: s.name, date: s.date, frame: s.frame, ink: '#000000' }
    let h = 5381
    for (const c of `${JSON.stringify(look)}${s.art}`) h = (h * 33 ^ c.charCodeAt(0)) >>> 0
    await stampFontReady(s.name)
    const im = await loadArt(s.art), art = document.createElement('canvas'), c = document.createElement('canvas')
    art.width = art.height = ART_SIZE
    art.getContext('2d')?.drawImage(im, 0, 0, ART_SIZE, ART_SIZE)
    c.width = c.height = STAMP_SIDE
    const g = c.getContext('2d')
    if (!g) throw new Error('這個瀏覽器不能蓋印章')
    g.imageSmoothingQuality = 'high'
    g.drawImage(drawStamp(art, look), 0, 0, STAMP_SIDE, STAMP_SIDE)
    return { id: `s_${s.id}_${h.toString(36)}`, data: c.toDataURL() }
}
