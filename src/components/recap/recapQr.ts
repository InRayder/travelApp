/** 圖卡最後一張的 QR Code：掃了打開 Easy Trip。先算好格子，畫的時候才不用等 */
export interface RecapQr { n: number; on: (row: number, col: number) => boolean; host: string }

export async function loadQr(): Promise<RecapQr> {
    const { modules } = (await import('qrcode')).create(location.origin, { errorCorrectionLevel: 'M' })
    return { n: modules.size, on: (r, c) => !!modules.get(r, c), host: location.host }
}

/** 畫在 size 見方裡，四周已經留了 4 格白邊（少了會掃不到），底色由外面鋪 */
export function drawQr(c: CanvasRenderingContext2D, qr: RecapQr, x: number, y: number, size: number, color: string) {
    const m = Math.floor(size / (qr.n + 8)), o = (size - m * qr.n) / 2
    c.beginPath()
    // 同一列連著的格子併成一條，格子之間才不會有細縫
    for (let r = 0; r < qr.n; r++) for (let q = 0; q < qr.n; q++) {
        if (!qr.on(r, q)) continue
        const from = q
        while (q + 1 < qr.n && qr.on(r, q + 1)) q++
        c.rect(x + o + from * m, y + o + r * m, (q - from + 1) * m, m + 0.4)
    }
    c.fillStyle = color
    c.fill()
}
