import { describe, expect, it } from 'vitest'
import { compilePage } from '../pageCode'
import { KIT_CSS, kitIcons } from '../pageKit'
import { library } from '@fortawesome/fontawesome-svg-core'
import { fas } from '@fortawesome/free-solid-svg-icons'
import { PAGE_KIT_ICONS, PAGE_SPEC } from '../../../shared/pageSpec'

describe('把頁面拆成隔離框要的樣子', () => {
    it('程式抽出來合成一段，樣式和放資料的留著，外部資源拿掉', () => {
        const { html, js } = compilePage('<html><head><style>p{color:red}</style><link rel="stylesheet" href="https://a.example/x.css"><script>const a=1</script></head><body class="dark" onload="x()"><p>嗨</p><iframe src="https://a.example"></iframe><script type="application/json" id="d">{}</script><script>show(a)</script><script src="https://a.example/x.js"></script></body></html>')
        expect(html).toContain('p{color:red}')
        expect(html).toContain('id="d"')
        expect(html).not.toMatch(/a\.example|<iframe|show\(a\)/)
        expect(js).toHaveLength(3)
        expect(js[1]).toContain('window.ET=')
        expect(js[2]).toBe(`__run(${JSON.stringify('const a=1\n;\nshow(a)')},[["class","dark"]])`)
    })
    it('說明寫到的樣式和圖示都真的有', () => {
        library.add(fas)
        expect(Object.keys(kitIcons())).toEqual(PAGE_KIT_ICONS)
        for (const c of new Set(PAGE_SPEC.match(/et-[a-z]+/g))) expect(KIT_CSS, c).toContain(`.${c}`)
        for (const v of new Set(PAGE_SPEC.match(/--[a-z][a-z-]*/g))) expect(KIT_CSS, v).toContain(`${v}:`)
    })
})
