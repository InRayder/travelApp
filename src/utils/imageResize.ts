/**
 * 把圖片縮到長邊不超過 maxSide、轉成 JPEG data URL。
 * 用於票券等使用者上傳的照片：手機原圖動輒數 MB，會塞爆 localStorage，也超過雲端單一文件上限。
 * 已經夠小的圖片原樣回傳。
 */
export async function shrinkImageDataUrl(dataUrl: string, maxSide = 1600, quality = 0.82, keepBelowChars = 400_000): Promise<string> {
    if (!dataUrl.startsWith('data:image/') || dataUrl.length <= keepBelowChars) return dataUrl
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image()
        el.onload = () => resolve(el)
        el.onerror = reject
        el.src = dataUrl
    })
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight))
    const w = Math.max(1, Math.round(img.naturalWidth * scale))
    const h = Math.max(1, Math.round(img.naturalHeight * scale))
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) return dataUrl
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, w, h)
    ctx.drawImage(img, 0, 0, w, h)
    const out = canvas.toDataURL('image/jpeg', quality)
    return out.length < dataUrl.length ? out : dataUrl
}
