/** 建置資訊：預覽版（Vercel PR 預覽）會標示「測試版」與分支、commit；測試環境沒有 define 時當成正式版 */
export const buildInfo: { preview: boolean; branch: string; sha: string } =
    typeof __BUILD_INFO__ !== 'undefined' ? __BUILD_INFO__ : { preview: false, branch: '', sha: '' }

/** 頁首徽章文字，例如「測試版 · share-inbox · 3c917cb」 */
export function previewLabel(info = buildInfo): string {
    if (!info.preview) return ''
    const branch = info.branch.replace(/^claude\//, '').replace(/-\d{6,}$/, '')
    return ['測試版', branch, info.sha].filter(Boolean).join(' · ')
}
