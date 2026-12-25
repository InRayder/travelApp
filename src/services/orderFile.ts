/** 匯入訂單：讀使用者選的檔案。PDF 在這台裝置上取出文字，檔案不上傳 */

export type OrderFileKind = 'pdf' | 'ics' | 'image' | ''

const MAX_BYTES = 15 * 1024 * 1024
/** 訂單通常 1～3 頁；條款常常附在後面，不用整份讀 */
const MAX_PAGES = 8

/** Android 分享進來的檔案有時沒有副檔名，有時沒有類型，兩個都看 */
export function orderFileKind(f: Pick<File, 'name' | 'type'>): OrderFileKind {
    if (/pdf$/i.test(f.type) || /\.pdf$/i.test(f.name)) return 'pdf'
    if (/^text\/calendar/i.test(f.type) || /\.ics$/i.test(f.name)) return 'ics'
    return /^image\//i.test(f.type) || (!f.type && !/\.\w+$/.test(f.name)) ? 'image' : ''
}

export interface PdfContent {
    text: string
    pages: number
    /** 讀不到文字（掃描檔）時，第一頁轉成圖片 */
    image: string
}

export async function readPdf(file: Blob): Promise<PdfContent> {
    if (file.size > MAX_BYTES) throw new Error('檔案超過 15 MB，太大了。可以改用截圖')
    const [{ getDocument, GlobalWorkerOptions }, worker] = await Promise.all([
        import('pdfjs-dist/legacy/build/pdf.min.mjs'),
        import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
    ]).catch(() => { throw new Error('讀 PDF 的工具沒有下載成功，連上網路再試一次') })
    GlobalWorkerOptions.workerSrc = worker.default
    const task = getDocument({ data: new Uint8Array(await file.arrayBuffer()), cMapUrl: '/pdf-cmaps/', cMapPacked: true })
    try {
        const doc = await task.promise
        const pages = Math.min(doc.numPages, MAX_PAGES)
        const parts: string[] = []
        for (let i = 1; i <= pages; i++) {
            const { items } = await (await doc.getPage(i)).getTextContent()
            parts.push(items.map(x => 'str' in x ? x.str + (x.hasEOL ? '\n' : ' ') : '').join('').replace(/ {2,}/g, ' ').trim())
        }
        const text = parts.filter(Boolean).join('\n\n')
        if (text.replace(/\s/g, '').length >= 20) return { text, pages, image: '' }

        const page = await doc.getPage(1), size = page.getViewport({ scale: 1 })
        const viewport = page.getViewport({ scale: Math.min(3, 1600 / Math.max(size.width, size.height)) })
        const canvas = document.createElement('canvas')
        canvas.width = Math.ceil(viewport.width)
        canvas.height = Math.ceil(viewport.height)
        await page.render({ canvas, viewport }).promise
        return { text: '', pages, image: canvas.toDataURL('image/jpeg', 0.85) }
    } catch (e) {
        const name = (e as Error)?.name
        if (name === 'PasswordException') throw new Error('這份 PDF 有密碼。先用密碼打開，再截圖放進來')
        console.warn('[orders] PDF 讀不出來', e)
        throw new Error('這份 PDF 打不開，可能壞掉了。可以改用截圖')
    } finally {
        void task.destroy()
    }
}
