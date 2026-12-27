/** 把做好的圖片、影片交給手機的分享選單；不支援的瀏覽器改成下載 */
export function canShareType(name: string, type: string): boolean {
    if (typeof navigator === 'undefined' || typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') return false
    try {
        return navigator.canShare({ files: [new File([new Blob()], name, { type })] })
    } catch {
        return false
    }
}

export function downloadFiles(files: File[]) {
    files.forEach((f, i) => {
        const url = URL.createObjectURL(f)
        const a = document.createElement('a')
        a.href = url
        a.download = f.name
        document.body.appendChild(a)
        setTimeout(() => { a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000) }, i * 250)
    })
}

/** 要在按下去的當下呼叫，檔案得先做好（等太久瀏覽器會拒絕）。回傳要給使用者看的錯誤，沒事是空字串 */
export async function shareFiles(files: File[], title: string): Promise<string> {
    if (!files.length) return ''
    if (!canShareType(files[0].name, files[0].type) || !navigator.canShare({ files })) { downloadFiles(files); return '' }
    try {
        await navigator.share({ files, title })
    } catch (e) {
        const name = (e as Error)?.name
        if (name === 'NotAllowedError') return '分享視窗沒打開，請再按一次'
        if (name !== 'AbortError') return '分享失敗，改成下載試試'
    }
    return ''
}
