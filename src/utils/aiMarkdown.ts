import MarkdownIt from 'markdown-it'

/** AI 助理的回覆轉成畫面：HTML 會跳脫，圖片只顯示說明文字，不自動載入外部網址 */
const md = new MarkdownIt({ breaks: true, linkify: true })
md.renderer.rules.image = (tokens, i, options, env, self) => {
    const alt = self.renderInlineAsText(tokens[i].children || [], options, env).trim()
    return md.utils.escapeHtml(alt ? `（圖片：${alt}）` : '（圖片）')
}

export const renderAiMarkdown = (text: string) => md.render(text)
