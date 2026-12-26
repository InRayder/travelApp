/**
 * 「我的頁面」共用的樣式和圖示：每一頁都先放好，AI 只要套用，看起來就像 App 的一部分。
 * 以後 App 換配色，改這裡，用這套樣式的頁面會一起換。
 * 類別和圖示的說明寫在 shared/pageSpec.js，改名或拿掉會讓已經做好的頁面走樣，只能加。
 */
import { icon, type IconName } from '@fortawesome/fontawesome-svg-core'
import { PAGE_KIT_ICONS } from '../../shared/pageSpec'

// :where() 不加權重：頁面自己寫的樣式一定蓋得過
export const KIT_CSS = `
:root{--bg:#FAF7EF;--card:#fff;--ink:#2E2C29;--sub:#6E695F;--line:#E6DDC8;--soft:#F3ECDA;--main:#E6B422;--main-soft:#FFF4D2;--red:#C2363B;--green:#4F7A4A;--blue:#3E6FA3;--purple:#7A5BA6}
:where(*){box-sizing:border-box}
:where(body){margin:0;background:var(--bg);color:var(--ink);font:16px/1.6 "Noto Sans TC",-apple-system,"PingFang TC","Microsoft JhengHei",sans-serif;-webkit-text-size-adjust:100%}
:where(h1){margin:0 0 12px;font-size:24px;font-weight:900;line-height:1.3}
:where(h2){margin:0 0 10px;font-size:18px;font-weight:700;line-height:1.4}
:where(h3){margin:0;font-size:16px;font-weight:700;line-height:1.4}
:where(p){margin:0 0 10px}
:where(a){color:#8A6A00;font-weight:700}
:where(button,input,select,textarea){font:inherit;color:var(--ink)}
:where(button){min-height:44px;padding:0 16px;border:0;border-radius:12px;background:var(--soft);font-weight:700;cursor:pointer}
:where(button:disabled){opacity:.5;cursor:default}
:where(input:not([type=checkbox],[type=radio],[type=range]),select,textarea){display:block;width:100%;min-height:46px;padding:0 12px;border:1px solid var(--line);border-radius:12px;background:var(--card);font-size:16px}
:where(textarea){padding:10px 12px}
:where(input[type=checkbox],input[type=radio]){width:20px;height:20px;flex-shrink:0;accent-color:var(--ink)}
:where(:focus-visible){outline:2px solid var(--main);outline-offset:1px}
:where(label){font-size:14px;color:var(--sub)}
:where(table){width:100%;border-collapse:collapse}:where(th,td){padding:10px 8px;border-bottom:1px solid var(--line);text-align:left}
:where([hidden]){display:none!important}
i[data-icon]{display:inline-flex;font-style:normal;vertical-align:-.125em}i[data-icon] svg{height:1em;width:auto;min-width:1em}
.et-wrap{max-width:1080px;margin:0 auto;padding:18px 16px 32px;display:grid;gap:16px}.et-wrap>*{min-width:0}
.et-card{padding:14px;border:1px solid var(--line);border-radius:16px;background:var(--card)}
.et-grid{display:grid;gap:12px;align-items:start}.et-grid>*{min-width:0}
.et-btn{min-height:48px;padding:0 18px;border-radius:12px;background:var(--main);color:var(--ink);font-weight:700}
.et-btn.dark{background:var(--ink);color:#fff}.et-btn.wide{width:100%}
.et-chips{display:flex;flex-wrap:wrap;gap:8px}
.et-chip{min-height:44px;padding:0 14px;border-radius:99px;background:var(--soft);font-size:15px;font-weight:500}
.et-chip.on{background:var(--ink);color:#fff}
.et-row{display:flex;align-items:center;gap:10px;min-height:48px;padding:6px 0}.et-row+.et-row{border-top:1px solid var(--line)}
.et-grow{flex:1;min-width:0;overflow-wrap:anywhere}
.et-tag{display:inline-block;padding:1px 8px;border-radius:6px;background:var(--main);color:var(--ink);font-size:13px;font-weight:700;white-space:nowrap}
.et-tag.soft{background:var(--soft)}.et-tag.red{background:var(--red);color:#fff}.et-tag.green{background:#E3ECD6}
.et-tile{display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;width:44px;height:44px;border-radius:12px;background:var(--soft);font-size:18px}
.et-bar{height:10px;border-radius:99px;background:#EFE8D6;overflow:hidden}.et-bar>i{display:block;height:100%;border-radius:99px;background:var(--main);transition:width .4s}
.et-num{font-size:40px;font-weight:800;line-height:1;font-variant-numeric:tabular-nums}
.et-sub{font-size:14px;color:var(--sub)}
.et-note{padding:10px 12px;border-radius:12px;background:var(--main-soft);font-size:15px}
.et-empty{padding:32px 0;text-align:center;color:var(--sub)}
@media(min-width:800px){.et-wrap{padding:28px 32px 48px;gap:22px}.et-wrap.split{grid-template-columns:320px 1fr;align-items:start}.et-grid{grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:14px}}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}`

/** 圖示名稱 → svg。和 App 用同一套 Font Awesome */
export const kitIcons = (): Record<string, string> => Object.fromEntries(PAGE_KIT_ICONS.flatMap(name => {
    const found = icon({ prefix: 'fas', iconName: name as IconName })
    if (!found) return []
    const [w, h, , , path] = found.icon
    return [[name, `<svg viewBox="0 0 ${w} ${h}" fill="currentColor" aria-hidden="true"><path d="${Array.isArray(path) ? path.join(' ') : path}"/></svg>`]]
}))
