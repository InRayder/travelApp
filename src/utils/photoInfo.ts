/**
 * 讀照片裡的拍攝時間和位置（EXIF）。只在裝置上讀，不上傳。
 * Android 的瀏覽器通常會先把位置拿掉，只剩時間；iPhone 要在選照片時打開「位置」。
 * 直接找 EXIF 開頭的記號，所以 JPEG、HEIC、WebP 都能讀，不用分別解析檔案格式。
 */
export interface PhotoInfo {
    /** YYYY-MM-DD */
    date?: string
    /** 當地時間，從 0:00 起算幾分鐘 */
    minutes?: number
    lat?: number
    lng?: number
}

const TYPE_SIZE: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 }

/** TIFF 開頭的位置；找不到回 -1 */
function findTiff(b: Uint8Array): number {
    for (let i = b.indexOf(0x45); i >= 0 && i < b.length - 14; i = b.indexOf(0x45, i + 1)) {
        if (b[i + 1] !== 0x78 || b[i + 2] !== 0x69 || b[i + 3] !== 0x66 || b[i + 4] || b[i + 5]) continue // Exif\0\0
        const t = i + 6
        if ((b[t] === 0x49 && b[t + 1] === 0x49 && b[t + 2] === 42) || (b[t] === 0x4d && b[t + 1] === 0x4d && b[t + 3] === 42)) return t
    }
    return -1
}

export function parsePhotoInfo(buf: ArrayBuffer): PhotoInfo {
    const bytes = new Uint8Array(buf), base = findTiff(bytes), info: PhotoInfo = {}
    if (base < 0) return info
    const v = new DataView(buf, base), le = bytes[base] === 0x49
    const u16 = (o: number) => v.getUint16(o, le), u32 = (o: number) => v.getUint32(o, le)
    /** 一個資料夾：標籤 → 內容的位置和數量 */
    const folder = (at: number) => {
        const out = new Map<number, { at: number; count: number }>()
        for (let i = 0, n = u16(at); i < n; i++) {
            const e = at + 2 + i * 12, count = u32(e + 4), size = (TYPE_SIZE[u16(e + 2)] || 1) * count
            out.set(u16(e), { at: size > 4 ? u32(e + 8) : e + 8, count })
        }
        return out
    }
    const text = (f?: { at: number; count: number }) => f ? String.fromCharCode(...bytes.subarray(base + f.at, base + f.at + Math.min(f.count, 40))).split('\0')[0] : ''
    const ratio = (at: number) => u32(at) / (u32(at + 4) || 1)
    try {
        const main = folder(u32(4)), exif = main.get(0x8769), gps = main.get(0x8825)
        const taken = text(exif && folder(u32(exif.at)).get(0x9003)) || text(main.get(0x0132))
        const m = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d)/.exec(taken)
        if (m && +m[1] > 1990 && +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= 31) {
            info.date = `${m[1]}-${m[2]}-${m[3]}`
            info.minutes = +m[4] * 60 + +m[5]
        }
        if (gps) {
            const g = folder(u32(gps.at)), la = g.get(2), ln = g.get(4)
            if (la?.count === 3 && ln?.count === 3) {
                const deg = (at: number) => ratio(at) + ratio(at + 8) / 60 + ratio(at + 16) / 3600
                const lat = deg(la.at) * (text(g.get(1)).startsWith('S') ? -1 : 1), lng = deg(ln.at) * (text(g.get(3)).startsWith('W') ? -1 : 1)
                // 位置被拿掉時，有些手機會留下 0,0
                if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && (Math.abs(lat) > .001 || Math.abs(lng) > .001)) Object.assign(info, { lat, lng })
            }
        }
    } catch {
        // 資料不完整：有讀到多少就用多少
    }
    return info
}

export async function readPhotoInfo(file: Blob): Promise<PhotoInfo> {
    try {
        return parsePhotoInfo(await file.arrayBuffer())
    } catch {
        return {}
    }
}
