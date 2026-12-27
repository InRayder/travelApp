/**
 * 手札的桌面：顯示紙、拖曳縮放、畫筆、翻頁、放大視角、圖層、復原。
 * 直接操作 DOM（拖曳和翻頁每一格都要更新，經過 Vue 會卡）；工具面板用 Vue，靠 changed() 通知重畫。
 */
import { reactive } from 'vue'
import {
    coverColor, MAX_PAGES, MIN_SIZE, newId, PAGE_H, PAGE_W, PEN_COLORS, place, sizeOf, STRETCH, strokePath, TAPE_COUNT,
    type InkBrush, type InkPattern, type JournalBook, type JournalDraft, type JournalItem, type JournalPage,
} from '../../utils/journal'
import { shapesBody } from '../../utils/journalDraw'
import { cutInk, HL_SIZE, hasWidth, inkHit, inkOf, inkShapes, looped, neatLine, neaten, polyPath, pressWidth, pullShape, SHAPE_NAMES, speedWidth, tiltWidth, type InkStyle, type Neat } from '../../utils/journalInk'
import { alignBoxes, fromRuler, gridOf, halfBox, onRuler, RULER_H, RULER_W, rulerSpot, snapAngle, snapBox, toGrid, type AlignTo, type Box, type Ruler } from '../../utils/journalSnap'
import { itemElement, moveTo } from './itemDom'

export type JournalTool = 'photo' | 'text' | 'pen' | 'stamp' | 'ap' | 'map' | 'icon' | 'paper' | 'layer'
export type LayerMove = 'top' | 'up' | 'down' | 'bottom'
/** 拿著什麼：各種筆、紙膠帶、橡皮擦、套索 */
export type PenMode = 'pen' | 'hl' | InkBrush | 'tape' | 'erase' | 'lasso'
type Pt = [number, number]

export interface DeskHooks {
    fileUrl(id: string): string
    /** 內容變了，要存檔 */
    save(book: JournalBook): void
    /** 有別的視窗蓋在上面，鍵盤先不要動手札 */
    blocked(): boolean
}

const TOOL_OF: Partial<Record<JournalItem['t'], JournalTool>> = { photo: 'photo', text: 'text', ap: 'ap', map: 'map', icon: 'icon', badge: 'icon', tape: 'icon', ticket: 'icon', stamp: 'stamp' }
const TOP_KEY = 'easy_trip_journal_top_v1'
const PEN_KEY = 'easy_trip_journal_pen_v1'
const SPREAD_KEY = 'easy_trip_journal_spread_v1'
const HIST = 60
const MODES: PenMode[] = ['pen', 'hl', 'fountain', 'pencil', 'dash', 'rainbow', 'outline', 'trail', 'tape', 'erase', 'lasso']
const PATS: InkPattern[] = ['foot', 'star', 'sakura', 'heart']
/** 筆停住多久算是要變直 */
const HOLD_MS = 550

const penDefaults = () => ({
    mode: 'pen' as PenMode, color: PEN_COLORS[1], size: 7, pat: 'foot' as InkPattern, tape: 0,
    /** 橡皮擦：整筆，還是只擦碰到的地方 */
    erase: 'whole' as 'whole' | 'part', rub: 28,
    /** 只有觸控筆能畫，手指只移動畫面；null 是還沒選過，第一次用筆時自動打開 */
    only: null as boolean | null,
    hold: true, steady: false,
})
const aidDefaults = () => ({ guides: true, grid: false })
/** 上次用的筆和對齊方式，只存在這台裝置 */
function loadPrefs() {
    const pen = penDefaults(), aid = aidDefaults()
    try {
        const o = JSON.parse(localStorage.getItem(PEN_KEY) || '{}') as { pen?: Partial<typeof pen>; aid?: Partial<typeof aid> }
        const fill = <T extends object>(to: T, from?: Partial<T>) => { for (const k of Object.keys(to) as (keyof T)[]) if (from && k in from && (to[k] === null || typeof from[k] === typeof to[k])) to[k] = from[k]! }
        fill(pen, o.pen)
        fill(aid, o.aid)
    } catch { /* 讀不懂就用預設的 */ }
    if (typeof pen.only !== 'boolean') pen.only = null
    if (!MODES.includes(pen.mode)) pen.mode = 'pen'
    if (!PATS.includes(pen.pat)) pen.pat = 'foot'
    pen.tape = clamp(Math.round(pen.tape) || 0, 0, TAPE_COUNT - 1)
    // 一打開就是橡皮擦或套索會以為筆壞了
    if (pen.mode === 'erase' || pen.mode === 'lasso') pen.mode = 'pen'
    return { pen, aid }
}
export type Spread = 'auto' | 'one' | 'two'
const loadSpread = (): Spread => { const v = localStorage.getItem(SPREAD_KEY); return v === 'one' || v === 'two' ? v : 'auto' }
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const easeInOut = (t: number) => (t < .5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2)
const easeOut = (t: number) => 1 - (1 - t) ** 3
const scaleLimit = (v: number) => clamp(v, .2, 4)

/** 翻頁：紙沿著一條摺線翻過去，摺線永遠在「角落」和「手指」的正中間 */
interface Flip {
    root: HTMLElement; front: HTMLElement; back: HTMLElement; frontIn: HTMLElement; backIn: HTMLElement; cast: HTMLElement; roll: HTMLElement
    from: number; to: number; dir: 1 | -1; h0: number; h1: number; cy: number; x: number; y: number; raf: number; goal: Pt | null; target?: number
}
/** 畫到一半的一筆 */
interface Stroke {
    id: number; type: string; n: number; last: Pt; pts: Pt[]; w: number[]; mode: PenMode; el: HTMLElement | null
    /** 貼著尺的哪一邊 */ edge: 1 | -1 | 0; /** 停住之後變成的圖形 */ neat: Neat | null; /** 剛變成的圖形和那時筆的位置，拉大小用 */ base: { n: Neat; at: Pt } | null; pulled?: boolean; rest: Pt; raw: Pt; t: number; raf: number; hold?: ReturnType<typeof setTimeout>
}
interface Swipe { id: number; x: number; y: number; lx: number; ly: number; on: boolean; stamp?: Pt; k: number; v: Pt[]; /** 平移到同一面的另一頁 */ to?: number }

const CUT = 1400
const STRIP = 200

const HANDLE = {
    del: '<path d="M6 6l12 12M18 6 6 18"/>', rot: '<path d="M7 17 17 7M10 7h7v7M7 10v7h7"/>',
    x: '<path d="M4 12h16M8 8l-4 4 4 4M16 8l4 4-4 4"/>', y: '<path d="M12 4v16M8 8l4-4 4 4M8 16l4 4 4-4"/>',
}
const LABEL = { del: '刪除', rot: '拖曳縮放和旋轉，也可用方向鍵', x: '左右拉長，也可用方向鍵', y: '上下拉長，也可用方向鍵' }

export class JournalDesk {
    /** 給工具面板看的狀態 */
    readonly ui = reactive({
        /** 每次內容或選取變動就加一，面板靠它重新計算 */
        rev: 0, cur: 0, sel: '', tool: 'photo' as JournalTool, reading: false, locked: false, zoom: 1, canUndo: false, canRedo: false,
        stampAlways: false, tapToTop: localStorage.getItem(TOP_KEY) === '1', tip: '',
        /** 拿著哪顆印章，點紙就蓋 */
        arm: null as JournalDraft | null,
        ...loadPrefs(),
        /** 尺放在紙上 */
        ruler: false,
        /** 套索圈到的 */
        group: [] as string[],
        /** 看哪裡：自動、一頁佔滿、兩頁一起看；two 是現在的樣子 */
        spread: loadSpread(), two: false,
    })
    pages: JournalPage[] = []

    private book: JournalBook
    private past: string[] = []
    private next: string[] = []
    private saved = ''
    private fit = document.createElement('div')
    private pageEl = document.createElement('div')
    private mateEl = document.createElement('button')
    private selEl = document.createElement('div')
    private handles = {} as Record<keyof typeof HANDLE, HTMLButtonElement>
    private calm = matchMedia('(prefers-reduced-motion: reduce)')
    private ro: ResizeObserver
    private off = new AbortController()

    /** 書一直是攤開的：1、3、5 在左邊，2、4、6 在右邊。two 是兩頁都看得到，不然就拿近看其中一頁，旁邊露出另一頁 */
    private two = false
    private base = 1
    private scale = 1
    private view = { z: 1, x: 0, y: 0 }
    private top = 0

    private pointers = new Map<number, Pt>()
    private grabbed: { i: JournalItem; x: number; y: number; s: number; r: number; at: Pt[]; tap: { x: number; y: number; t: number; again: boolean } | null } | null = null
    private stroke: Stroke | null = null
    private cursorEl = document.createElement('div')
    private rulerEl = document.createElement('div')
    private groupEl = document.createElement('div')
    private guideX = document.createElement('div')
    private guideY = document.createElement('div')
    private ruler: Ruler = { x: PAGE_W / 2, y: PAGE_H / 2, a: 0 }
    private ruling: { p: Map<number, Pt>; at: Pt[]; r: Ruler; turn: boolean } | null = null
    private moving: { id: number; p: Pt; box: Box; at: { i: JournalItem; x: number; y: number }[] } | null = null
    /** 拖曳時可以對齊的東西 */
    private near: Box[] = []
    private snapped = ''
    private held: Box = { x: 0, y: 0, hw: 0, hh: 0 }
    private pan: { p: Map<number, Pt>; at: Pt[]; v: { z: number; x: number; y: number }; moved: number; multi: boolean } | null = null
    private sw: Swipe | null = null
    private rotating: { id: number; i: JournalItem; s: number; r: number; l: number; a: number } | null = null
    private pulling: { id: number; i: JournalItem; ax: 'x' | 'y'; p: Pt; w: number; h: number; x: number; y: number } | null = null
    private flipping: Flip | null = null
    private sliding = 0
    private lastTap: [number, number, number] = [0, 0, 0]
    private tipTimer: ReturnType<typeof setTimeout> | undefined

    constructor(private host: HTMLElement, book: JournalBook, cur: number, private hooks: DeskHooks) {
        this.book = book
        this.pages = book.pages
        this.ui.cur = clamp(cur, 0, book.pages.length - 1)
        this.saved = this.snap()
        this.fit.className = 'jn-fit'
        this.pageEl.className = 'jn-page'
        this.mateEl.type = 'button'
        this.mateEl.className = 'jn-mate'
        this.selEl.className = 'jn-sel'
        for (const k of Object.keys(HANDLE) as (keyof typeof HANDLE)[]) {
            const b = document.createElement('button')
            b.type = 'button'
            b.className = `jn-h jn-h-${k}`
            b.setAttribute('aria-label', LABEL[k])
            b.innerHTML = `<svg viewBox="0 0 24 24">${HANDLE[k]}</svg>`
            this.handles[k] = b
            this.selEl.append(b)
        }
        this.cursorEl.className = 'jn-cur'
        this.groupEl.className = 'jn-group'
        this.guideX.className = 'jn-guide jn-guide-x'
        this.guideY.className = 'jn-guide jn-guide-y'
        this.rulerEl.className = 'jn-ruler'
        const ticks = Array.from({ length: Math.floor(RULER_W / 10) - 1 }, (_, i) => { const x = (i + 1) * 10, l = (i + 1) % 5 ? 9 : 17; return `M${x} 0v${l}M${x} ${RULER_H}v${-l}` }).join('')
        this.rulerEl.innerHTML = `<svg width="${RULER_W}" height="${RULER_H}"><path d="${ticks}"/></svg><b></b><i><svg viewBox="0 0 24 24">${HANDLE.rot}</svg></i>`
        this.fit.append(this.mateEl, this.pageEl, this.guideX, this.guideY, this.groupEl, this.selEl, this.rulerEl, this.cursorEl)
        host.prepend(this.fit)
        this.listen()
        this.ro = new ResizeObserver(() => this.layout())
        this.ro.observe(host)
        this.layout()
        this.draw()
    }

    destroy() {
        this.off.abort()
        this.ro.disconnect()
        clearTimeout(this.tipTimer)
        this.dropStroke()
        if (this.flipping) cancelAnimationFrame(this.flipping.raf)
        cancelAnimationFrame(this.sliding)
        this.fit.remove()
    }

    // ---- 資料 ----
    get page() { return this.pages[this.ui.cur] }
    get selected(): JournalItem | null { return this.item(this.ui.sel) }
    item(id: string) { return this.page.items.find(i => i.id === id) || null }
    private snap = () => JSON.stringify({ pages: this.pages, cur: this.ui.cur })
    private changed() { this.ui.rev++ }

    /** 一個動作做完：記進復原、存檔 */
    commit() {
        const n = this.snap()
        if (n === this.saved) return
        this.past.push(this.saved)
        if (this.past.length > HIST) this.past.shift()
        this.next = []
        this.saved = n
        this.store()
        this.changed()
    }
    private store() {
        this.book = { ...this.book, pages: this.pages, updatedAt: new Date().toISOString() }
        this.ui.canUndo = !!this.past.length
        this.ui.canRedo = !!this.next.length
        this.hooks.save(this.book)
    }
    private restore(from: string[], to: string[]) {
        this.finishFlip()
        this.dropStroke()
        const s = from.pop()
        if (!s) return
        to.push(this.saved)
        this.saved = s
        const o = JSON.parse(s) as { pages: JournalPage[]; cur: number }
        this.pages = o.pages
        this.ui.cur = o.cur
        this.ui.sel = ''
        this.ui.group = []
        this.store()
        this.layout()
        this.draw()
        this.changed()
    }
    undo = () => this.restore(this.past, this.next)
    redo = () => this.restore(this.next, this.past)
    /** 復原紀錄裡還用得到的檔案也算有用 */
    get history() { return [...this.past, ...this.next] }

    tip(t: string, ms = 1800) {
        this.ui.tip = t
        clearTimeout(this.tipTimer)
        if (ms) this.tipTimer = setTimeout(() => { this.ui.tip = '' }, ms)
    }
    untip() { this.ui.tip = '' }

    // ---- 畫面 ----
    private el(i: JournalItem) { return itemElement(i, this.hooks.fileUrl) }
    private node(id: string) { return this.pageEl.querySelector<HTMLElement>(`:scope > [data-id="${CSS.escape(id)}"]`) }

    draw() {
        this.pageEl.dataset.p = this.page.paper
        this.pageEl.replaceChildren(...this.page.items.map(i => this.el(i)))
        this.drawMate()
        this.box()
    }
    private isLeft = (n: number) => n % 2 === 1
    private viewOf = (n: number) => (n + 1) >> 1
    private firstOf = (v: number) => (v ? v * 2 - 1 : 0)
    private rightOf = (v: number) => v * 2
    private leftOf = (v: number) => v * 2 - 1

    private addPageHtml = '<span>＋ 加一頁</span>'
    /** 旁邊那一頁：寬螢幕是攤開的另一頁，手機是露出一點的前一頁 */
    private drawMate() {
        const m = this.mateEl, cur = this.ui.cur, left = this.isLeft(cur), n = left ? cur + 1 : cur - 1, p = this.pages[n]
        this.fit.classList.toggle('jn-open', cur > 0)
        this.fit.style.setProperty('--cover', coverColor(this.pages[0].paper))
        this.pageEl.classList.toggle('jn-left', left)
        m.hidden = cur === 0
        if (m.hidden) { m.replaceChildren(); return }
        m.dataset.n = p ? String(n) : '+'
        m.dataset.p = p ? p.paper : 'none'
        m.classList.toggle('jn-left', !left)
        m.style.left = `${left ? PAGE_W : -PAGE_W}px`
        m.setAttribute('aria-label', p ? `翻到 ${p.name}` : '加一頁')
        if (p) m.replaceChildren(...p.items.map(i => this.el(i)))
        else m.innerHTML = this.addPageHtml
    }
    redraw(i: JournalItem) {
        this.node(i.id)?.replaceWith(this.el(i))
        this.box()
    }
    /** 只有這一樣輕輕跳一下；播完就拿掉，之後搬動圖層才不會又播一次 */
    private pop(id: string, kind: 'jn-pop' | 'jn-hit' = 'jn-pop') {
        const e = this.node(id)
        if (!e) return
        e.classList.remove('jn-pop', 'jn-hit')
        void e.offsetWidth
        e.classList.add(kind)
    }
    /** 選取框和把手 */
    private box() {
        this.overlay()
        const i = this.selected, e = i && this.node(i.id), b = this.selEl
        b.style.display = e ? 'block' : 'none'
        if (!i || !e) return
        b.classList.toggle('jn-locked', !!i.lk)
        const w = e.offsetWidth * i.s + 16, h = e.offsetHeight * i.s + 16, k = 1 / this.scale
        b.style.width = `${w}px`
        b.style.height = `${h}px`
        b.style.transform = `translate(${i.x - w / 2}px,${i.y - h / 2}px) rotate(${i.r}deg)`
        b.style.borderWidth = `${2 * k}px`
        const ax = STRETCH[i.t] || '', H = this.handles
        H.x.hidden = !ax.includes('x')
        H.y.hidden = !ax.includes('y')
        // 東西很小時，把轉角的把手往外推，才不會和拉長的把手疊在一起
        const ox = H.y.hidden ? 13 : Math.max(13, 50 - w * this.scale / 2), oy = H.x.hidden ? 13 : Math.max(13, 50 - h * this.scale / 2)
        const put = (q: HTMLElement, x: number, y: number) => { q.style.transform = `translate(-50%,-50%) translate(${x * k}px,${y * k}px) scale(${k})` }
        put(H.del, -13, -13)
        put(H.rot, ox, oy)
        put(H.x, 22, 0)
        put(H.y, 0, 22)
    }

    /** 套索的框、尺：位置跟著紙，線的粗細不跟著放大 */
    private overlay() {
        const k = 1 / this.scale, u = this.ui, g = this.groupBox(), R = this.ruler
        this.fit.style.setProperty('--k', String(k))
        this.groupEl.style.display = g ? 'block' : 'none'
        if (g) Object.assign(this.groupEl.style, { width: `${g.hw * 2 + 16}px`, height: `${g.hh * 2 + 16}px`, transform: `translate(${g.x - g.hw - 8}px,${g.y - g.hh - 8}px)` })
        const on = u.ruler && u.tool === 'pen' && !u.reading && !u.locked
        this.rulerEl.style.display = on ? 'block' : 'none'
        if (on) {
            this.rulerEl.style.transform = `translate(${R.x - RULER_W / 2}px,${R.y - RULER_H / 2}px) rotate(${R.a}deg)`
            const deg = ((Math.round(R.a) % 180) + 180) % 180
            this.rulerEl.querySelector('b')!.textContent = `${deg > 90 ? 180 - deg : deg}°`
        }
    }
    private drawing() { const u = this.ui; return u.tool === 'pen' && !u.locked && !u.reading }

    // ---- 視角 ----
    /** 書背（右頁左緣）離畫面中線多遠：闔上或手機時整頁置中，攤開時書背在正中間 */
    private home = (n: number) => (this.two && n > 0 ? 0 : this.isLeft(n) ? PAGE_W / 2 : -PAGE_W / 2)
    private spine = () => (this.isLeft(this.ui.cur) ? PAGE_W : 0)
    private put(r: number) { this.fit.style.transform = `translate(${(r - this.spine()) * this.scale + this.view.x}px,${-PAGE_H * this.scale / 2 + this.view.y}px) scale(${this.scale})` }
    private look(z: number, x: number, y: number) {
        const W = this.host.clientWidth, H = this.host.clientHeight, v = this.view
        v.z = clamp(z, 1, 6)
        this.scale = this.base * v.z
        const w = (this.two && this.ui.cur ? 2 : 1) * PAGE_W * this.scale
        const lx = v.z > 1 ? Math.max(0, (w - W) / 2) + W * .18 : 0, ly = v.z > 1 ? Math.max(0, (PAGE_H * this.scale - H) / 2) + H * .18 : 0
        v.x = clamp(x, -lx, lx)
        v.y = clamp(y, -ly, ly)
        this.ui.zoom = v.z
        this.put(this.home(this.ui.cur))
        this.box()
    }
    private mid(): Pt { const r = this.host.getBoundingClientRect(); return [r.left + r.width / 2, r.top + this.top] }
    private zoomAt(to: number, cx: number, cy: number) {
        const z = clamp(to, 1, 6), c = this.mid(), a = cx - c[0], b = cy - c[1], k = z / this.view.z
        this.look(z, a - (a - this.view.x) * k, b - (b - this.view.y) * k)
    }
    zoomTo(z: number, cx?: number, cy?: number) {
        const c = this.mid(), px = cx ?? c[0], py = cy ?? c[1], to = clamp(z, 1, 6)
        if (this.calm.matches) { this.zoomAt(to, px, py); return }
        const { z: z0, x: x0, y: y0 } = this.view
        let t0 = 0
        this.fit.classList.add('jn-zooming')
        const step = (t: number) => {
            if (this.pan || this.off.signal.aborted) return
            t0 ||= t
            const e = Math.min(1, (t - t0) / 220), q = easeOut(e)
            if (to <= 1) this.look(z0 + (1 - z0) * q, x0 * (1 - q), y0 * (1 - q))
            else this.zoomAt(z0 * (to / z0) ** q, px, py)
            if (e < 1) requestAnimationFrame(step)
            else this.fit.classList.remove('jn-zooming')
        }
        requestAnimationFrame(step)
    }
    /** 鎖定版面：手指只動視角，不會碰到東西 */
    lock(on: boolean) {
        this.finishFlip()
        this.dropStroke()
        this.clearGroup()
        this.ui.locked = on
        if (on) { this.ui.arm = null; this.pick(''); this.tip('版面鎖住了：單指移動、兩指縮放，連點兩下放大', 3200) }
        else this.untip()
    }
    read(on: boolean) {
        if (this.ui.locked) this.lock(false)
        this.dropFlip()
        this.sw = null
        this.dropStroke()
        this.look(1, 0, 0)
        this.ui.reading = on
        this.ui.arm = null
        this.pick('')
    }
    /** 左右攤開兩頁，或一次一頁 */
    setSpread(v: Spread) {
        this.finishFlip()
        this.ui.spread = v
        try { localStorage.setItem(SPREAD_KEY, v) } catch { /* 記不住就算了 */ }
        this.layout()
        this.draw()
        this.changed()
    }
    layout() {
        const W = this.host.clientWidth, H = this.host.clientHeight
        if (!W || !H) return
        const pad = this.ui.reading ? 16 : W > 600 ? 24 : this.ui.spread === 'two' ? 10 : 20, bar = 54, was = this.two
        this.two = this.ui.spread === 'auto' ? W >= 640 && innerWidth > innerHeight : this.ui.spread === 'two'
        this.ui.two = this.two
        this.base = Math.max(.1, Math.min((W - pad * 2) / (this.two ? PAGE_W * 2 : PAGE_W), (H - pad - bar) / PAGE_H))
        this.top = (H - bar + pad) / 2
        this.fit.style.top = `${this.top}px`
        const turned = this.two !== was
        if (turned) this.dropFlip()
        this.look(turned ? 1 : this.view.z, this.view.x, this.view.y)
        if (turned) this.drawMate()
        this.box()
    }

    // ---- 加入、選取、修改 ----
    private point = (e: { clientX: number; clientY: number }): Pt => { const r = this.pageEl.getBoundingClientRect(); return [(e.clientX - r.left) / this.scale, (e.clientY - r.top) / this.scale] }

    /** 放一樣東西到紙上。放大時放在畫面中間，不然錯開一點放在紙的中間 */
    add(d: JournalDraft, at?: Pt): JournalItem {
        this.finishFlip()
        if (this.ui.locked) this.lock(false)
        const n = this.page.items.length, zoomed = this.view.z > 1.01
        let c: Pt = [360 + (n % 3 - 1) * 46, 430 + (n % 4 - 1.5) * 40]
        if (zoomed) { const m = this.mid(), p = this.point({ clientX: m[0], clientY: m[1] }); c = [clamp(p[0], 0, PAGE_W), clamp(p[1], 0, PAGE_H)] }
        const s = zoomed ? Math.max(.4, 1 / this.view.z) : 1
        const i = { s, r: 0, ...d, id: newId(), x: at?.[0] ?? c[0], y: at?.[1] ?? c[1] } as JournalItem
        this.page.items.push(i)
        this.pageEl.append(this.el(i))
        this.pop(i.id, 'jn-hit')
        // 印章預設蓋一次就收起來，並選到剛蓋的那顆，方便微調
        if (this.ui.arm && at && this.ui.stampAlways) this.ui.sel = ''
        else { this.ui.sel = i.id; this.ui.arm = null; this.untip() }
        this.commit()
        this.box()
        return i
    }
    pick(id: string) {
        this.clearGroup()
        this.ui.sel = id
        const i = this.selected, t = i && TOOL_OF[i.t]
        if (t && this.ui.tool !== 'layer') this.ui.tool = t
        this.ui.arm = null
        this.untip()
        this.changed()
        this.box()
    }
    setTool(t: JournalTool) {
        this.finishFlip()
        this.dropStroke()
        this.clearGroup()
        this.ui.tool = t
        this.ui.arm = null
        this.untip()
        if (this.ui.locked && t === 'pen') this.lock(false)
        const i = this.selected
        if (t !== 'layer' && i && TOOL_OF[i.t] !== t) { this.ui.sel = ''; this.box() }
        if (t === 'pen') this.tip('直接在紙上畫')
        this.hover(null)
        this.overlay()
        this.changed()
    }
    arm(d: JournalDraft | null) {
        this.finishFlip()
        this.ui.sel = ''
        this.box()
        if (this.ui.locked) this.lock(false)
        this.ui.arm = d
        if (d) this.tip(this.ui.stampAlways ? '點紙上要蓋的位置，可以一直蓋' : '點紙上要蓋的位置', 0)
        else this.untip()
    }
    /** 改選到的東西；typing 是打字、拉滑桿途中，停下來才記進復原 */
    patch(o: Record<string, unknown>, typing = false) {
        const i = this.selected
        if (!i) return
        Object.assign(i, o)
        this.redraw(i)
        if (typing) this.changed()
        else this.commit()
    }
    toggleLock(id = this.ui.sel) {
        const i = this.item(id)
        if (!i) return
        if (i.lk) delete i.lk
        else i.lk = true
        this.redraw(i)
        this.commit()
        this.tip(i.lk ? '鎖住了，不會再不小心碰到' : '解鎖了')
    }
    remove() {
        const id = this.ui.sel
        if (!id) return
        this.page.items = this.page.items.filter(i => i.id !== id)
        this.node(id)?.remove()
        this.ui.sel = ''
        this.commit()
        this.box()
    }
    duplicate() {
        const i = this.selected
        if (!i) return
        const c = { ...i, id: newId(), x: Math.min(PAGE_W - 20, i.x + 40), y: Math.min(PAGE_H - 20, i.y + 40) }
        delete c.lk
        this.page.items.push(c)
        this.pageEl.append(this.el(c))
        this.ui.sel = c.id
        this.commit()
        this.box()
    }
    resetShape() {
        const i = this.selected
        if (!i) return
        delete i.w
        delete i.h
        this.redraw(i)
        this.commit()
    }

    // ---- 筆和對齊的設定 ----
    private savePrefs() { try { localStorage.setItem(PEN_KEY, JSON.stringify({ pen: this.ui.pen, aid: this.ui.aid })) } catch { /* 記不住就算了 */ } }
    setPen(o: Partial<ReturnType<typeof penDefaults>>) {
        this.dropStroke()
        Object.assign(this.ui.pen, o)
        if (o.mode && o.mode !== 'lasso') this.clearGroup()
        this.savePrefs()
        if (o.mode === 'lasso') this.tip('把要選的圈起來', 2400)
        else if (o.mode === 'tape') this.tip('按住往旁邊拉，放開就貼好', 2400)
    }
    setAid(o: Partial<ReturnType<typeof aidDefaults>>) { Object.assign(this.ui.aid, o); this.savePrefs() }
    setRuler(on: boolean) {
        this.ui.ruler = on
        if (on) {
            const m = this.mid(), p: Pt = this.view.z > 1.01 ? this.point({ clientX: m[0], clientY: m[1] }) : [PAGE_W / 2, PAGE_H / 2]
            this.ruler = { x: clamp(p[0], 0, PAGE_W), y: clamp(p[1], 0, PAGE_H), a: 0 }
            this.tip('貼著尺的邊畫就是直線。拖尺移動，拉圓鈕轉方向', 3600)
        }
        this.overlay()
    }

    // ---- 套索：一次動好幾樣 ----
    get grouped(): JournalItem[] { return this.ui.group.map(id => this.item(id)).filter((i): i is JournalItem => !!i) }
    clearGroup() { if (this.ui.group.length) { this.ui.group = []; this.overlay() } }
    /** 東西在紙上佔的範圍 */
    private boxOf(i: JournalItem): Box {
        const e = this.node(i.id), [w, h] = e?.offsetWidth ? [e.offsetWidth, e.offsetHeight] : sizeOf(i), [hw, hh] = halfBox(w * i.s, h * i.s, i.r)
        return { x: i.x, y: i.y, hw, hh }
    }
    private groupBox(): Box | null {
        const l = this.grouped.map(i => this.boxOf(i))
        if (!l.length) return null
        const x0 = Math.min(...l.map(b => b.x - b.hw)), x1 = Math.max(...l.map(b => b.x + b.hw)), y0 = Math.min(...l.map(b => b.y - b.hh)), y1 = Math.max(...l.map(b => b.y + b.hh))
        return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, hw: (x1 - x0) / 2, hh: (y1 - y0) / 2 }
    }
    private groupDone() {
        this.grouped.forEach(i => { i.x = clamp(i.x, 0, PAGE_W); i.y = clamp(i.y, 0, PAGE_H); this.follow(i) })
        this.commit()
    }
    selectGroup(ids: string[]) {
        this.ui.sel = ''
        this.ui.group = ids
        this.box()
        this.changed()
    }
    removeGroup() {
        const gone = new Set(this.ui.group)
        gone.forEach(id => this.node(id)?.remove())
        this.page.items = this.page.items.filter(i => !gone.has(i.id))
        this.ui.group = []
        this.commit()
        this.box()
    }
    copyGroup() {
        // 照原本的上下順序複製，疊的樣子才會一樣
        const on = new Set(this.ui.group), c = this.page.items.filter(i => on.has(i.id)).map(i => ({ ...i, id: newId(), x: Math.min(PAGE_W - 20, i.x + 36), y: Math.min(PAGE_H - 20, i.y + 36) }))
        this.page.items.push(...c)
        this.pageEl.append(...c.map(i => this.el(i)))
        this.ui.group = c.map(i => i.id)
        this.commit()
        this.box()
    }
    colorGroup(color: string) {
        this.grouped.forEach(i => { if (i.t === 'ink' || i.t === 'text') { i.color = color; this.redraw(i) } })
        this.commit()
    }
    scaleGroup(k: number) {
        const b = this.groupBox()
        if (!b) return
        // 有一樣到了上限就都不要再變，不然彼此的比例會跑掉
        if (this.grouped.some(i => scaleLimit(i.s * k) !== i.s * k)) { this.tip(k > 1 ? '已經最大了' : '已經最小了'); return }
        this.grouped.forEach(i => { i.s *= k; i.x = b.x + (i.x - b.x) * k; i.y = b.y + (i.y - b.y) * k })
        this.groupDone()
    }
    alignGroup(to: AlignTo) {
        const l = this.grouped
        alignBoxes(l.map(i => this.boxOf(i)), to).forEach((b, n) => { l[n].x = b.x; l[n].y = b.y })
        this.groupDone()
    }
    /** 選到的那一樣放到紙的正中間（左右或上下） */
    center(ax: 'x' | 'y') { this.patch(ax === 'x' ? { x: PAGE_W / 2 } : { y: PAGE_H / 2 }) }

    // ---- 對齊 ----
    private others(skip: Set<string>) { this.near = this.ui.aid.guides ? this.page.items.filter(i => i.t !== 'ink' && !skip.has(i.id)).map(i => this.boxOf(i)) : [] }
    private snapTo(b: Box): Pt {
        const { guides, grid } = this.ui.aid
        if (!guides && !grid) return [b.x, b.y]
        const q = snapBox(b, this.near, { guides, grid: grid ? gridOf(this.page.paper) : null, tol: 7 / this.scale })
        this.guide(q.gx, q.gy)
        return [q.x, q.y]
    }
    private guide(x: number | null, y: number | null) {
        this.guideX.style.display = x === null ? 'none' : 'block'
        this.guideY.style.display = y === null ? 'none' : 'block'
        if (x !== null) this.guideX.style.transform = `translateX(${x}px)`
        if (y !== null) this.guideY.style.transform = `translateY(${y}px)`
        const k = `${x}|${y}`
        if (k !== this.snapped && (x !== null || y !== null)) this.buzz()
        this.snapped = k
    }
    /** 吸住時輕輕震一下（Android） */
    private buzz() { if (!this.calm.matches) try { navigator.vibrate?.(8) } catch { /* 不能震就算了 */ } }
    private turnTo(r: number) { return this.ui.aid.guides ? snapAngle(r) : Math.abs(r) < 3 ? 0 : r }

    // ---- 圖層 ----
    private reorder(i: JournalItem) {
        const L = this.page.items, after = L[L.indexOf(i) + 1], e = this.node(i.id)
        if (e) this.pageEl.insertBefore(e, after ? this.node(after.id) : null)
        this.box()
    }
    raise(how: LayerMove) {
        const i = this.selected, L = this.page.items
        if (!i) return
        const n = L.indexOf(i)
        let m = how === 'top' ? L.length - 1 : how === 'bottom' ? 0 : n
        if (how === 'up' || how === 'down') {
            // 上移、下移會跳過沒有疊到的東西，按一次就看得出差別
            const d = how === 'up' ? 1 : -1, r = this.node(i.id)!.getBoundingClientRect()
            const hit = (o: JournalItem) => { const q = this.node(o.id)?.getBoundingClientRect(); return !!q && q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top }
            for (m = n + d; L[m] && !hit(L[m]); m += d);
            if (!L[m]) { this.tip(d > 0 ? '已經蓋在最上面了' : '已經在最下面了'); return }
        }
        this.moveLayer(i.id, m)
    }
    /** 把一樣東西移到第幾層（0 是最下面） */
    moveLayer(id: string, to: number) {
        const L = this.page.items, n = L.findIndex(i => i.id === id)
        if (n < 0 || to < 0 || to >= L.length || n === to) return
        const [i] = L.splice(n, 1)
        L.splice(to, 0, i)
        this.reorder(i)
        this.pop(id)
        this.commit()
    }
    setTapToTop(on: boolean) {
        this.ui.tapToTop = on
        try { localStorage.setItem(TOP_KEY, on ? '1' : '0') } catch { /* 記不住就算了 */ }
    }

    // ---- 頁 ----
    setPaper(id: string) {
        this.page.paper = id
        this.pageEl.dataset.p = id
        this.fit.style.setProperty('--cover', coverColor(this.pages[0].paper))
        this.commit()
    }
    renamePage(name: string, typing = false) {
        this.page.name = name
        if (typing) this.changed()
        else this.commit()
    }
    setItems(items: JournalItem[]) {
        this.finishFlip()
        this.page.items = items
        this.ui.sel = ''
        this.draw()
        this.commit()
    }
    /** 在目前這頁後面加一頁，日期跟這頁一樣 */
    addPage() {
        this.finishFlip()
        if (this.pages.length >= MAX_PAGES) { this.tip(`一本最多 ${MAX_PAGES} 頁`); return }
        const at = this.ui.cur + 1, p = this.page
        this.pages.splice(at, 0, { id: newId('p'), name: p.cover ? '第一頁' : `${p.name.replace(/（續）$/, '')}（續）`, paper: p.cover ? 'dot' : p.paper, ...(p.date ? { date: p.date } : {}), items: [] })
        this.drawMate()
        this.commit()
        this.turn(at)
    }
    /** 補上某幾天的頁，照日期排進去 */
    insertPages(list: JournalPage[]) {
        this.finishFlip()
        if (!list.length) return
        for (const p of list) {
            const at = this.pages.findIndex(q => q.date && p.date && q.date > p.date)
            this.pages.splice(at < 0 ? this.pages.length : at, 0, p)
        }
        this.ui.cur = this.pages.indexOf(list[0])
        this.ui.sel = ''
        this.commit()
        this.layout()
        this.draw()
    }
    removePage() {
        this.finishFlip()
        if (this.page.cover || this.pages.length < 3) return
        this.pages.splice(this.ui.cur, 1)
        this.ui.cur = Math.min(this.ui.cur, this.pages.length - 1)
        this.ui.sel = ''
        this.commit()
        this.layout()
        this.draw()
    }
    movePage(d: 1 | -1) {
        this.finishFlip()
        const a = this.ui.cur, b = a + d
        if (this.page.cover || b < 1 || b >= this.pages.length) return
        ;[this.pages[a], this.pages[b]] = [this.pages[b], this.pages[a]]
        this.ui.cur = b
        this.commit()
        this.layout()
        this.draw()
    }

    // ---- 手勢 ----
    private listen() {
        const o = { signal: this.off.signal }, h = this.host
        h.addEventListener('pointerdown', e => this.down(e), o)
        h.addEventListener('dragstart', e => e.preventDefault(), o)
        h.addEventListener('wheel', e => this.wheel(e), { ...o, passive: false })
        // Mac 的 Safari 觸控板兩指縮放走另一種事件；平板的手指已經在 pointer 那邊處理
        if (!navigator.maxTouchPoints) {
            let z = 1
            const at = (e: globalThis.Event) => e as globalThis.Event & { scale: number; clientX: number; clientY: number }
            h.addEventListener('gesturestart', () => { z = this.view.z }, o)
            h.addEventListener('gesturechange', e => { if (!this.flipping) this.zoomAt(z * at(e).scale, at(e).clientX, at(e).clientY) }, o)
        }
        window.addEventListener('pointermove', e => this.move(e), o)
        window.addEventListener('pointerup', e => this.up(e), o)
        window.addEventListener('pointercancel', e => this.up(e), o)
        window.addEventListener('keydown', e => this.key(e), o)
        h.addEventListener('pointerleave', () => this.hover(null), o)
        // 按住筆身按鈕是橡皮擦，不要跳出右鍵選單
        h.addEventListener('contextmenu', e => { if (this.drawing()) e.preventDefault() }, o)
        this.pageEl.addEventListener('animationend', e => { if (/^jn-(hit|pop)$/.test(e.animationName)) (e.target as HTMLElement).closest('.jn-it')?.classList.remove('jn-hit', 'jn-pop') }, o)
        this.mateEl.addEventListener('click', () => {
            if (this.ui.reading || this.ui.locked || this.view.z > 1.01) return
            const n = this.mateEl.dataset.n
            if (n === '+') this.addPage()
            else this.turn(Number(n))
        }, o)
        this.handles.del.addEventListener('click', () => this.remove(), o)
        this.listenHandles(o)
    }
    private capture(id: number) { try { this.host.setPointerCapture(id) } catch { /* 手指已經離開 */ } }

    private down(e: PointerEvent) {
        const on = e.target as HTMLElement
        // 已經有一根手指抓著東西時，第二根按到把手也算兩指縮放
        if (on.closest('.jn-ui') || (on.closest('.jn-sel') && !this.pointers.size)) return
        const nib = e.pointerType === 'pen', u = this.ui
        // 筆尾的橡皮擦：不管選著什麼工具都能擦
        if (nib && (e.button === 5 || e.buttons & 32) && !u.locked && !u.reading && u.tool !== 'pen') this.setTool('pen')
        // 手掌比筆先碰到：手掌剛才的移動、翻頁都不算
        if (nib && this.drawing() && !this.stroke) this.dropTouch()
        this.endSlide()
        if (this.flipping || (e.button > 0 && !(nib && this.drawing()))) return
        let p = this.point(e)
        const at: [number, Pt] = [e.pointerId, [e.clientX, e.clientY]]
        if (this.ruling) {
            if (this.ruling.p.size < 2 && !this.ruling.turn) { this.ruling.p.set(e.pointerId, p); this.rulerBase(); this.capture(e.pointerId) }
            return
        }
        if (this.moving) return
        // 第二根手指：變成縮放視角（已經抓著一樣東西時，照舊縮放那樣東西）
        if (this.pan) {
            if (this.pan.p.size < 2) { this.pan.p.set(...at); this.pan.multi = true; this.panBase(); this.capture(e.pointerId) }
            return
        }
        if (this.sw) {
            if (!this.sw.on) { const w = this.sw; this.sw = null; this.panStart([[w.id, [w.lx, w.ly]], at], true); this.capture(e.pointerId) }
            return
        }
        if (this.stroke) {
            const k = this.stroke
            if (k.type === 'pen' || k.n > 14) return // 用筆寫字時，手掌碰到不算
            this.dropStroke()
            this.panStart([[k.id, k.last], at], true)
            this.capture(e.pointerId)
            return
        }
        if (this.drawing()) {
            if (nib && u.pen.only === null) { this.setPen({ only: true }); this.tip('看到觸控筆了：手指改成只移動畫面，手掌放著也不會畫到', 4200) }
            // 攤開時直接在旁邊那一頁下筆：先換到那一頁
            const n = Number(this.mateEl.dataset.n)
            if (this.two && on.closest('.jn-mate') && this.pages[n] && !(e.pointerType === 'touch' && u.pen.only)) { this.land(n); p = this.point(e) }
        }
        const off = p[0] < 0 || p[0] > PAGE_W || p[1] < 0 || p[1] > PAGE_H
        const swipe = (stamp?: Pt) => { this.sw = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, on: false, stamp, k: 1, v: [] } }
        if (u.locked && !u.reading) { this.panStart([at], false); this.capture(e.pointerId); return }
        if (this.drawing() && u.ruler && this.rulerDown(e, on, p)) return
        if (u.reading || off) {
            if (!this.pointers.size) { swipe(); if (u.sel && off) this.pick('') }
            return
        }
        if (u.tool === 'pen') {
            e.preventDefault()
            if (e.pointerType === 'touch' && u.pen.only) {
                if (this.view.z > 1.01) { this.panStart([at], false); this.capture(e.pointerId) } else swipe()
                return
            }
            this.capture(e.pointerId)
            this.strokeStart(e, p)
            return
        }
        if (u.arm) { swipe(p); return }
        const was = u.sel
        if (!this.pointers.size) {
            let h = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('.jn-it') || null
            if (h && !this.pageEl.contains(h)) h = null
            // 選到被壓住的東西後，可以直接拖它
            if (h && u.sel && !u.tapToTop && this.under(e).includes(u.sel)) h = this.node(u.sel)
            if (!h) { if (u.sel) this.pick(''); this.grabbed = null; swipe(); return }
            if (u.sel !== h.dataset.id) { this.pick(h.dataset.id!); if (u.tapToTop) this.raise('top') }
        }
        this.pointers.set(e.pointerId, p)
        this.capture(e.pointerId)
        this.grab()
        if (this.grabbed && this.pointers.size === 1) this.grabbed.tap = { x: e.clientX, y: e.clientY, t: performance.now(), again: was === u.sel }
    }

    // ---- 畫 ----
    private style(mode: PenMode): InkStyle {
        const u = this.ui.pen
        if (mode === 'hl') return { color: u.color, size: HL_SIZE, hl: true }
        return { color: u.color, size: u.size, ...(mode === 'pen' ? {} : { b: mode as InkBrush, pat: u.pat }) }
    }
    private strokeStart(e: PointerEvent, p: Pt) {
        const u = this.ui, rub = e.pointerType === 'pen' && !!(e.button === 5 || e.button === 2 || e.buttons & 34), mode: PenMode = rub ? 'erase' : u.pen.mode
        if (mode === 'lasso') {
            const g = this.groupBox()
            // 在框裡按住就是搬動
            if (g && Math.abs(p[0] - g.x) <= g.hw + 8 && Math.abs(p[1] - g.y) <= g.hh + 8) {
                this.moving = { id: e.pointerId, p, box: g, at: this.grouped.map(i => ({ i, x: i.x, y: i.y })) }
                this.others(new Set(u.group))
                return
            }
        }
        this.clearGroup()
        const edge = u.ruler && mode !== 'erase' && mode !== 'lasso' ? rulerSpot(this.ruler, p) : null
        const k: Stroke = { id: e.pointerId, type: e.pointerType, n: 0, last: [e.clientX, e.clientY], pts: [], w: [], mode, el: null, edge: edge === 1 || edge === -1 ? edge : 0, neat: null, base: null, rest: [e.clientX, e.clientY], raw: p, t: e.timeStamp, raf: 0 }
        this.stroke = k
        if (mode === 'erase') { this.hover(e); this.rub(p); k.pts = [p]; return }
        this.track(k, e)
        const el = document.createElement('div')
        el.className = `jn-it jn-live${mode === 'hl' ? ' jn-k-ink jn-hl' : ''}`
        if (mode !== 'tape') el.innerHTML = `<svg width="${PAGE_W}" height="${PAGE_H}"></svg>`
        this.pageEl.append(el)
        k.el = el
        this.sketch()
        this.rest(k)
    }
    /** 記一點：位置、粗細，還有防手抖和尺 */
    private track(k: Stroke, e: PointerEvent) {
        const raw = this.point(e), was = k.pts[k.pts.length - 1], q = this.ui.pen
        let p = raw
        if (k.edge) p = this.along(k, raw)
        else if (q.steady && was && k.mode !== 'lasso' && k.mode !== 'tape') p = [was[0] + (raw[0] - was[0]) * .28, was[1] + (raw[1] - was[1]) * .28]
        if (was && Math.hypot(p[0] - was[0], p[1] - was[1]) < .4) return
        // 沒有力道的筆固定回報 0.5，跟手指一樣看速度
        const real = e.pointerType === 'pen' && e.pressure > 0 && e.pressure !== .5, dt = Math.max(1, e.timeStamp - k.t)
        let w = real ? pressWidth(e.pressure) : k.mode === 'pencil' ? 1 : speedWidth(Math.hypot(raw[0] - k.raw[0], raw[1] - k.raw[1]) / dt)
        if (k.mode === 'pencil' && e.pointerType === 'pen') w *= tiltWidth(Math.hypot(e.tiltX || 0, e.tiltY || 0))
        const last = k.w[k.w.length - 1]
        k.pts.push(p)
        k.w.push(last === undefined ? w : last + (w - last) * (real ? .5 : .25))
        k.raw = raw
        k.t = e.timeStamp
    }
    /** 貼著尺的邊：線的外緣剛好碰到尺 */
    private along(k: Stroke, p: Pt): Pt {
        const [u] = onRuler(this.ruler, p), w = k.mode === 'tape' ? 44 : this.style(k.mode).size
        return fromRuler(this.ruler, [clamp(u, -RULER_W / 2, RULER_W / 2), k.edge * (RULER_H / 2 + w / 2)])
    }
    /** 畫到一半的樣子，一格畫一次 */
    private sketch() {
        const k = this.stroke
        if (!k?.el || k.raf) return
        k.raf = requestAnimationFrame(() => {
            k.raf = 0
            if (this.stroke !== k || !k.el) return
            if (k.mode === 'tape') {
                const t = this.tapeOf(k)
                k.el.replaceChildren(...(t ? [this.el(t)] : []))
                return
            }
            const g = k.el.firstElementChild!
            if (k.mode === 'lasso') { g.innerHTML = `<path class="jn-loop" d="${polyPath(k.pts)}Z"/>`; return }
            const s = this.style(k.mode), p = k.neat?.p || k.pts, wide = hasWidth(s.b)
            g.innerHTML = shapesBody(inkShapes({ ...s, d: (wide || k.neat ? polyPath : strokePath)(p), ...(wide && !k.neat && p.length > 1 ? { ws: k.w.map(v => v * 100) } : {}) }))
        })
    }
    /** 從按下的地方拉到現在的一條紙膠帶 */
    private tapeOf(k: Stroke): JournalItem | null {
        const [a, b] = k.edge ? [k.pts[0], k.pts[k.pts.length - 1]] : neatLine(k.pts[0], k.pts[k.pts.length - 1]), l = Math.hypot(b[0] - a[0], b[1] - a[1])
        return l < 36 ? null : place({ t: 'tape', art: this.ui.pen.tape, w: Math.round(l), h: 44 }, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 1, Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI)
    }
    /** 停住不動一下子：變成直線或圖形 */
    private rest(k: Stroke) {
        clearTimeout(k.hold)
        if (!this.ui.pen.hold || k.neat || k.edge || k.mode === 'tape' || k.mode === 'lasso' || k.mode === 'erase') return
        k.hold = setTimeout(() => {
            if (this.stroke !== k) return
            const n = neaten(k.pts)
            if (!n) return
            k.neat = this.neatGrid(n)
            k.base = { n, at: k.raw }
            this.tip(`${SHAPE_NAMES[n.kind]}：先別放開，拉一拉可以調整`, 1800)
            this.buzz()
            this.sketch()
        }, HOLD_MS)
    }
    /** 開著貼齊格點時，直線的頭尾、方框的四邊都落在格子上 */
    private neatGrid(n: Neat): Neat {
        if (!this.ui.aid.grid || !['line', 'rect', 'square'].includes(n.kind)) return n
        const g = gridOf(this.page.paper), p = n.p.map(q => [toGrid(q[0], g.x), toGrid(q[1], g.y)] as Pt)
        return p.every(q => q[0] === p[0][0] && q[1] === p[0][1]) ? n : { kind: n.kind, p }
    }
    private strokeMove(k: Stroke, e: PointerEvent) {
        k.n++
        k.last = [e.clientX, e.clientY]
        if (k.mode === 'erase') this.hover(e)
        const far = Math.hypot(e.clientX - k.rest[0], e.clientY - k.rest[1]) > 6
        if (k.neat) {
            // 變整齊後不用放開：直線拉長度和角度，圖形拉大小
            if (far || k.pulled) {
                const p = this.point(e)
                k.pulled = true
                k.neat = this.neatGrid(k.neat.kind === 'line' ? { kind: 'line', p: neatLine(k.pts[0], p) } : pullShape(k.base!.n, k.base!.at, p))
                this.sketch()
            }
            return
        }
        if (far) { k.rest = [e.clientX, e.clientY]; this.rest(k) }
        const list = e.getCoalescedEvents?.() || []
        for (const q of list.length ? list : [e]) {
            if (k.mode !== 'erase') { this.track(k, q); continue }
            // 動得快時中間補幾點，才不會漏擦
            const a = k.pts[0], b = this.point(q), n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 8))
            for (let i = 1; i <= n; i++) this.rub([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n])
            k.pts = [b]
        }
        this.sketch()
    }
    private strokeEnd(k: Stroke, e: PointerEvent) {
        clearTimeout(k.hold)
        cancelAnimationFrame(k.raf)
        this.stroke = null
        k.el?.remove()
        if (k.mode === 'erase') { if (k.type === 'touch') this.hover(null); this.commit(); return }
        if (k.mode === 'lasso') {
            const got = k.pts.length > 5 ? this.page.items.filter(i => looped(i, k.pts)).map(i => i.id) : []
            this.selectGroup(got)
            if (!got.length) this.tip(k.pts.length > 5 ? '沒有圈到東西，圈大一點試試' : '把要選的圈起來')
            return
        }
        // 防手抖會慢半拍，放開時補到筆尖
        if (this.ui.pen.steady && !k.edge && !k.neat && k.mode !== 'tape' && e.type === 'pointerup') { k.pts.push(this.point(e)); k.w.push(k.w[k.w.length - 1] * .7) }
        const wide = k.w.reduce((a, b) => a + b, 0) / k.w.length
        const i = k.mode === 'tape' ? this.tapeOf(k) : k.neat ? inkOf(k.neat.p, k.neat.p.map(() => wide), this.style(k.mode), true) : inkOf(k.pts, k.w, this.style(k.mode))
        if (!i) return
        this.page.items.push(i)
        this.pageEl.append(this.el(i))
        this.commit()
    }
    /** 畫到一半不要了 */
    private dropStroke() {
        const k = this.stroke
        if (!k) return
        clearTimeout(k.hold)
        cancelAnimationFrame(k.raf)
        k.el?.remove()
        this.stroke = null
        // 擦到一半的照樣算數
        if (k.mode === 'erase') this.commit()
    }
    /** 手掌先碰到的那些都不算，畫面停在原地 */
    private dropTouch() {
        if (this.pan) { this.pan = null; this.fit.classList.remove('jn-zooming') }
        if (this.sw) { this.sw = null; this.dropFlip(); this.put(this.home(this.ui.cur)) }
    }
    /** 筆尖的圓圈：看得到橡皮擦有多大、筆會畫在哪裡 */
    private hover(e: PointerEvent | null) {
        const c = this.cursorEl, q = this.ui.pen, erase = q.mode === 'erase' || this.stroke?.mode === 'erase'
        const on = !!e && this.drawing() && !this.pan && !this.sw && (e.pointerType !== 'touch' || (erase && !!this.stroke)) && (erase || !['tape', 'lasso'].includes(q.mode))
        c.style.display = on ? 'block' : 'none'
        if (!on) return
        const p = this.point(e!), d = erase ? this.rubSize() * 2 : Math.max(6, this.style(q.mode).size)
        c.classList.toggle('jn-cur-rub', erase)
        c.style.width = c.style.height = `${d}px`
        c.style.transform = `translate(${p[0] - d / 2}px,${p[1] - d / 2}px)`
    }
    private rubSize() { return this.ui.pen.erase === 'part' ? this.ui.pen.rub / 2 : 13 }

    // ---- 尺 ----
    private rulerDown(e: PointerEvent, on: HTMLElement, p: Pt): boolean {
        const turn = !!on.closest('.jn-ruler i')
        if (!turn && rulerSpot(this.ruler, p) !== 'body') return false
        e.preventDefault()
        this.capture(e.pointerId)
        this.ruling = { p: new Map([[e.pointerId, p]]), at: [], r: this.ruler, turn }
        this.rulerBase()
        return true
    }
    private rulerBase() { const k = this.ruling!; k.at = [...k.p.values()]; k.r = { ...this.ruler } }
    private rulerMove(e: PointerEvent) {
        const k = this.ruling!
        k.p.set(e.pointerId, this.point(e))
        const a = [...k.p.values()], b = k.at, R = this.ruler, angle = (q: Pt, o: Pt) => Math.atan2(q[1] - o[1], q[0] - o[0]) * 180 / Math.PI
        // 尺每 15 度吸一次
        if (k.turn) R.a = snapAngle(k.r.a + angle(a[0], [k.r.x, k.r.y]) - angle(b[0], [k.r.x, k.r.y]), 2.5, 15)
        else {
            if (a.length > 1) R.a = snapAngle(k.r.a + angle(a[1], a[0]) - angle(b[1], b[0]), 2.5, 15)
            const n = a.length, dx = a.reduce((s, q, i) => s + q[0] - b[i][0], 0) / n, dy = a.reduce((s, q, i) => s + q[1] - b[i][1], 0) / n
            R.x = clamp(k.r.x + dx, 0, PAGE_W)
            R.y = clamp(k.r.y + dy, 0, PAGE_H)
        }
        this.overlay()
    }

    private grab() {
        const i = this.selected
        this.grabbed = i && !i.lk && this.pointers.size ? { i, x: i.x, y: i.y, s: i.s, r: i.r, at: [...this.pointers.values()].map(q => [...q] as Pt), tap: null } : null
        if (this.grabbed) { this.others(new Set([this.grabbed.i.id])); this.held = this.boxOf(this.grabbed.i) }
    }

    private move(e: PointerEvent) {
        if (this.pan?.p.has(e.pointerId)) { this.panMove(e); return }
        if (this.sw?.id === e.pointerId) { this.swipe(e); return }
        if (this.ruling?.p.has(e.pointerId)) { this.rulerMove(e); return }
        const k = this.stroke, m = this.moving
        if (k?.id === e.pointerId) { this.strokeMove(k, e); return }
        if (m?.id === e.pointerId) {
            const p = this.point(e), [x, y] = this.snapTo({ ...m.box, x: m.box.x + p[0] - m.p[0], y: m.box.y + p[1] - m.p[1] })
            m.at.forEach(o => { o.i.x = o.x + x - m.box.x; o.i.y = o.y + y - m.box.y; const el = this.node(o.i.id); if (el) moveTo(el, o.i) })
            this.overlay()
            return
        }
        if (!this.pointers.size && !this.pan) this.hover((e.target as HTMLElement | null)?.closest?.('.jn-fit') ? e : null)
        if (!this.pointers.has(e.pointerId)) return
        this.pointers.set(e.pointerId, this.point(e))
        const g = this.grabbed
        if (!g) return
        // 手指小抖動不算移動，選取時東西才不會跑掉
        if (g.tap && this.pointers.size === 1) {
            if (Math.hypot(e.clientX - g.tap.x, e.clientY - g.tap.y) < 5) return
            this.grab()
        }
        const now = this.grabbed!, a = [...this.pointers.values()], b = now.at, i = now.i
        if (a.length > 1 && b.length > 1) {
            const v = (q: Pt[]): Pt => [q[1][0] - q[0][0], q[1][1] - q[0][1]], A = v(a), B = v(b)
            i.s = scaleLimit(now.s * Math.hypot(...A) / Math.max(1, Math.hypot(...B)))
            i.r = this.turnTo(now.r + (Math.atan2(A[1], A[0]) - Math.atan2(B[1], B[0])) * 180 / Math.PI)
            this.guide(null, null)
            i.x = now.x + (a[0][0] + a[1][0] - b[0][0] - b[1][0]) / 2
            i.y = now.y + (a[0][1] + a[1][1] - b[0][1] - b[1][1]) / 2
        } else {
            ;[i.x, i.y] = this.snapTo({ ...this.held, x: now.x + a[0][0] - b[0][0], y: now.y + a[0][1] - b[0][1] })
        }
        i.x = clamp(i.x, 0, PAGE_W)
        i.y = clamp(i.y, 0, PAGE_H)
        this.follow(i)
    }
    private follow(i: JournalItem) {
        const e = this.node(i.id)
        if (e) moveTo(e, i)
        this.box()
    }

    private up(e: PointerEvent) {
        if (this.pan?.p.has(e.pointerId)) { this.panEnd(e); return }
        if (this.sw?.id === e.pointerId) { this.swipeEnd(e); return }
        if (this.ruling?.p.delete(e.pointerId)) { if (this.ruling.p.size) this.rulerBase(); else this.ruling = null; return }
        const k = this.stroke
        if (k?.id === e.pointerId) { this.strokeEnd(k, e); return }
        if (this.moving?.id === e.pointerId) { this.moving = null; this.guide(null, null); this.groupDone(); return }
        if (!this.pointers.delete(e.pointerId)) return
        this.guide(null, null)
        if (this.pointers.size) { this.grab(); return }
        const t = this.grabbed?.tap
        this.grabbed = null
        this.commit()
        if (t?.again && e.type === 'pointerup' && performance.now() - t.t < 400 && !this.ui.tapToTop) this.pickBelow(e)
    }
    /** 再點一次同一個地方：換選壓在下面的那一樣 */
    private under(e: PointerEvent) { return [...new Set(document.elementsFromPoint(e.clientX, e.clientY).map(n => n.closest<HTMLElement>('.jn-it')).filter(n => n && this.pageEl.contains(n)).map(n => n!.dataset.id!).filter(Boolean))] }
    private pickBelow(e: PointerEvent) {
        const l = this.under(e), n = l.indexOf(this.ui.sel)
        if (l.length < 2 || n < 0) return
        this.pick(l[(n + 1) % l.length])
        this.tip('改選下面那一樣')
    }
    /** 橡皮擦：碰到的那一筆整筆擦掉，或只擦掉碰到的地方 */
    private rub(p: Pt) {
        const part = this.ui.pen.erase === 'part', r = this.rubSize()
        let hit = false
        const items = this.page.items.flatMap(i => {
            if (i.t !== 'ink' || i.lk) return [i]
            const left = part ? cutInk(i, p, r) : inkHit(i, p, r) ? [] : null
            if (!left) return [i]
            hit = true
            // 剩下的留在原本的那一層
            const e = this.node(i.id)
            if (e) e.replaceWith(...left.map(q => this.el(q)))
            return left
        })
        if (hit) this.page.items = items
    }

    private listenHandles(o: { signal: AbortSignal }) {
        const { rot } = this.handles
        rot.addEventListener('pointerdown', e => {
            const i = this.selected
            if (!i || i.lk || this.pointers.size) return
            e.preventDefault()
            const p = this.point(e), dx = p[0] - i.x, dy = p[1] - i.y
            this.rotating = { id: e.pointerId, i, s: i.s, r: i.r, l: Math.max(8, Math.hypot(dx, dy)), a: Math.atan2(dy, dx) }
            rot.setPointerCapture(e.pointerId)
        }, o)
        rot.addEventListener('pointermove', e => {
            const h = this.rotating
            if (h?.id !== e.pointerId) return
            const p = this.point(e), i = h.i, dx = p[0] - i.x, dy = p[1] - i.y
            i.s = scaleLimit(h.s * Math.hypot(dx, dy) / h.l)
            const r = ((h.r + (Math.atan2(dy, dx) - h.a) * 180 / Math.PI + 540) % 360 + 360) % 360 - 180
            i.r = this.turnTo(r)
            this.follow(i)
        }, o)
        const done = () => { if (this.rotating || this.pulling) { this.rotating = this.pulling = null; this.commit() } }
        const steps: Record<string, [number, number]> = { ArrowUp: [1.06, 0], ArrowDown: [1 / 1.06, 0], ArrowLeft: [1, -3], ArrowRight: [1, 3] }
        rot.addEventListener('keydown', e => {
            const i = this.selected, k = steps[e.key]
            if (!i || !k || i.lk) return
            e.preventDefault()
            e.stopPropagation()
            i.s = scaleLimit(i.s * k[0])
            i.r += k[1]
            this.follow(i)
            this.commit()
        }, o)
        for (const ax of ['x', 'y'] as const) {
            const b = this.handles[ax], start = (i: JournalItem, id: number, p: Pt) => { const [w, h] = sizeOf(i, this.node(i.id)?.offsetWidth); return { id, i, ax, p, w, h, x: i.x, y: i.y } }
            b.addEventListener('pointerdown', e => {
                const i = this.selected
                if (!i || i.lk || this.pointers.size) return
                e.preventDefault()
                this.pulling = start(i, e.pointerId, this.point(e))
                b.setPointerCapture(e.pointerId)
            }, o)
            b.addEventListener('pointermove', e => {
                const h = this.pulling
                if (h?.id !== e.pointerId) return
                const p = this.point(e), a = h.i.r * Math.PI / 180, dx = p[0] - h.p[0], dy = p[1] - h.p[1]
                this.pull(h, (ax === 'x' ? dx * Math.cos(a) + dy * Math.sin(a) : dy * Math.cos(a) - dx * Math.sin(a)) / h.i.s)
            }, o)
            b.addEventListener('keydown', e => {
                const i = this.selected, d = { ArrowRight: 8, ArrowDown: 8, ArrowLeft: -8, ArrowUp: -8 }[e.key]
                if (!i || i.lk || !d) return
                e.preventDefault()
                e.stopPropagation()
                this.pull(start(i, 0, [0, 0]), d)
                this.commit()
            }, o)
        }
        for (const b of [rot, this.handles.x, this.handles.y]) { b.addEventListener('pointerup', done, o); b.addEventListener('pointercancel', done, o) }
    }
    /** 單獨拉長、拉高：另一邊固定不動 */
    private pull(h: { i: JournalItem; ax: 'x' | 'y'; w: number; h: number; x: number; y: number }, d: number) {
        const i = h.i, X = h.ax === 'x', from = X ? h.w : h.h, to = clamp(from + d, MIN_SIZE[i.t]?.[X ? 0 : 1] || 8, 1600), a = i.r * Math.PI / 180, m = (to - from) * i.s / 2
        if (X) i.w = Math.round(to)
        else i.h = Math.round(to)
        i.x = h.x + (X ? Math.cos(a) : -Math.sin(a)) * m
        i.y = h.y + (X ? Math.sin(a) : Math.cos(a)) * m
        this.redraw(i)
    }

    private key(e: KeyboardEvent) {
        const t = e.target as HTMLElement
        if (/INPUT|TEXTAREA|SELECT/.test(t.tagName) || this.ui.reading || this.hooks.blocked()) return
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) this.redo(); else this.undo(); return }
        if (e.key === 'Escape') { if (this.ui.locked) this.lock(false); else if (this.ui.arm) this.arm(null); else if (this.ui.sel) this.pick(''); else this.clearGroup(); return }
        if (this.ui.group.length && !this.moving) {
            const d = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, -6], ArrowDown: [0, 6] }[e.key]
            if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); this.removeGroup() }
            else if (d && !t.closest('button')) { e.preventDefault(); this.grouped.forEach(i => { i.x += d[0]; i.y += d[1] }); this.groupDone() }
            return
        }
        const i = this.selected
        if (!i || i.lk) return
        if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); this.remove(); return }
        const k = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, -6], ArrowDown: [0, 6] }[e.key]
        if (!k || t.closest('button')) return
        e.preventDefault()
        i.x = clamp(i.x + k[0], 0, PAGE_W)
        i.y = clamp(i.y + k[1], 0, PAGE_H)
        this.follow(i)
        this.commit()
    }
    private wheel(e: WheelEvent) {
        if (this.flipping || (e.target as HTMLElement).closest('.jn-ui')) return
        if (e.ctrlKey || e.metaKey || this.ui.locked) { e.preventDefault(); this.zoomAt(this.view.z * Math.exp(-e.deltaY * .0022), e.clientX, e.clientY) }
        else if (this.view.z > 1.01) { e.preventDefault(); this.look(this.view.z, this.view.x - e.deltaX, this.view.y - e.deltaY) }
    }

    // 兩指縮放、單指移動視角
    private panStart(a: [number, Pt][], multi: boolean) {
        this.pan = { p: new Map(a), at: [], v: { ...this.view }, moved: 0, multi }
        this.panBase()
        this.fit.classList.add('jn-zooming')
    }
    private panBase() { const v = this.pan!; v.at = [...v.p.values()].map(q => [...q] as Pt); v.v = { ...this.view } }
    private panMove(e: PointerEvent) {
        const vp = this.pan!
        vp.p.set(e.pointerId, [e.clientX, e.clientY])
        const c = this.mid(), a = [...vp.p.values()], m = (q: Pt[]): Pt => (q.length > 1 ? [(q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2] : q[0]), l = (q: Pt[]) => (q.length > 1 ? Math.max(20, Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1])) : 1)
        const A = m(a), B = m(vp.at), z = clamp(vp.v.z * l(a) / l(vp.at), 1, 6), k = z / vp.v.z
        vp.moved = Math.max(vp.moved, Math.hypot(A[0] - B[0], A[1] - B[1]), Math.abs(l(a) - l(vp.at)))
        this.look(z, A[0] - c[0] - (B[0] - c[0] - vp.v.x) * k, A[1] - c[1] - (B[1] - c[1] - vp.v.y) * k)
    }
    private panEnd(e: PointerEvent) {
        const vp = this.pan!
        vp.p.delete(e.pointerId)
        if (vp.p.size) { vp.multi = true; this.panBase(); return }
        this.pan = null
        this.fit.classList.remove('jn-zooming')
        if (this.view.z < 1.06) this.look(1, 0, 0)
        if (!vp.multi && vp.moved < 9 && e.type === 'pointerup') this.doubleTap(e)
    }
    private doubleTap(e: PointerEvent): boolean {
        const n = performance.now(), l = this.lastTap
        this.lastTap = [n, e.clientX, e.clientY]
        if (n - l[0] > 330 || Math.hypot(e.clientX - l[1], e.clientY - l[2]) > 30) return false
        this.lastTap = [0, 0, 0]
        this.zoomTo(this.view.z > 1.2 ? 1 : 2.5, e.clientX, e.clientY)
        return true
    }

    // ---- 翻頁 ----
    turn(n: number) {
        if (this.flipping || n === this.ui.cur || !this.pages[n]) return
        if (this.viewOf(this.ui.cur) === this.viewOf(n)) { this.slide(n); return }
        if (this.calm.matches) { this.land(n); return }
        if (this.view.z > 1) this.look(1, 0, 0)
        this.flip(n)
        this.glide(this.flipping!.dir > 0 ? -PAGE_W : PAGE_W, 760, easeInOut)
    }
    /** 換到同一面的左頁或右頁：書平移過去，不翻頁。放大時停在一樣的位置和大小 */
    private slide(n: number, from = this.home(this.ui.cur)) {
        this.endSlide()
        if (n !== this.ui.cur) this.land(n)
        const to = this.home(this.ui.cur)
        if (from === to || this.calm.matches) { this.put(to); return }
        let t0 = 0
        this.put(from)
        const step = (t: number) => {
            t0 ||= t
            const e = Math.min(1, (t - t0) / 260)
            this.put(from + (to - from) * easeOut(e))
            this.sliding = e < 1 ? requestAnimationFrame(step) : 0
        }
        this.sliding = requestAnimationFrame(step)
    }
    private endSlide() {
        if (!this.sliding) return
        cancelAnimationFrame(this.sliding)
        this.sliding = 0
        this.put(this.home(this.ui.cur))
    }
    /** 拿近看左頁或右頁 */
    side(left: boolean) {
        const v = this.viewOf(this.ui.cur), n = left ? this.leftOf(v) : this.rightOf(v)
        this.finishFlip()
        if (!this.pages[n]) return
        if (!this.two) { this.turn(n); return }
        if (n !== this.ui.cur) this.land(n)
        this.setSpread('one')
    }
    private land(n: number) {
        this.commit() // 打字打到一半就翻頁，先記下來
        if (this.viewOf(n) !== this.viewOf(this.ui.cur)) this.view = { z: 1, x: 0, y: 0 }
        this.ui.cur = clamp(n, 0, this.pages.length - 1)
        this.ui.sel = ''
        this.ui.group = []
        this.saved = this.snap() // 翻頁不算一個可以復原的動作
        this.layout()
        this.draw()
        this.changed()
    }
    private sheet(n: number, cls = '') {
        const d = document.createElement('div'), p = this.pages[n]
        d.className = `jn-pg ${cls}`
        d.dataset.p = p ? p.paper : 'none'
        if (p) d.append(...p.items.map(i => this.el(i)))
        else d.innerHTML = this.addPageHtml
        return d
    }
    private flip(to: number) {
        this.commit()
        this.pick('')
        const from = this.ui.cur, dir = to > from ? 1 : -1, lo = Math.min(from, to), hi = Math.max(from, to)
        const box = (cls: string, ...k: Node[]) => { const d = document.createElement('div'); d.className = cls; d.append(...k); return d }
        const root = box('jn-flip jn-open')
        // v0：翻之前看到的，v1：翻過去之後看到的
        const v0 = this.viewOf(lo), v1 = this.viewOf(hi), front = this.rightOf(v0)
        if (v0 > 0) { const l = this.sheet(this.leftOf(v0), 'jn-left'); l.style.left = `${-PAGE_W}px`; root.append(l) }
        root.append(this.sheet(this.rightOf(v1)))
        const backing = this.sheet(this.leftOf(v1), 'jn-left')
        const cast = box('jn-strip jn-cast'), roll = box('jn-strip jn-roll')
        backing.append(roll)
        const frontIn = box('jn-mv', this.sheet(front)), backIn = box('jn-mv', box('jn-drop'), backing), F = box('jn-cut', frontIn), B = box('jn-cut', backIn)
        root.append(box('jn-under', cast), F, B)
        root.style.left = `${this.spine()}px`
        this.fit.append(root)
        this.fit.classList.add('jn-turning')
        this.flipping = { root, front: F, back: B, frontIn, backIn, cast, roll, from, to, dir, h0: this.home(lo), h1: this.home(hi), cy: PAGE_H, x: dir > 0 ? PAGE_W : -PAGE_W, y: PAGE_H, raf: 0, goal: null }
        this.bend(this.flipping.x, this.flipping.y)
    }
    private rise = (x: number, cy: number) => (cy ? -1 : 1) * 84 * Math.sin(Math.PI * clamp((PAGE_W - x) / (2 * PAGE_W), 0, 1))
    private bend(px: number, py: number) {
        const k = this.flipping!, cy = k.cy, W = PAGE_W
        let x = px, y = py
        // 紙不會被扯離書背
        for (const [ay, r] of [[PAGE_H - cy, Math.hypot(W, PAGE_H)], [cy, W]]) { const l = Math.hypot(x, y - ay); if (l > r) { x = x * r / l; y = ay + (y - ay) * r / l } }
        k.x = x
        k.y = y
        let dx = W - x, dy = cy - y, l = Math.hypot(dx, dy)
        if (l < 1) { dx = 1; dy = 0; l = 1 }
        // 只改 transform 和 opacity：斜的外框負責裁切，裡面的紙轉回來。不要用 clip-path，手機會整頁重畫而閃爍
        const mx = W - dx / 2, my = cy - dy / 2, deg = Math.atan2(dy, dx) * 180 / Math.PI
        const out = new DOMMatrix().translate(mx, my).rotate(deg), clip = out.translate(-CUT, -CUT), inv = clip.inverse()
        const mirror = new DOMMatrix().translate(mx, my).rotate(deg).scale(-1, 1).rotate(-deg).translate(-mx, -my).translate(W, 0).scale(-1, 1)
        const w = Math.min(l / 2, W), fade = Math.min(1, l / 160) * Math.min(1, Math.hypot(x + W, y - cy) / 160)
        k.front.style.transform = k.back.style.transform = clip.toString()
        k.frontIn.style.transform = inv.toString()
        k.backIn.style.transform = inv.multiply(mirror).toString()
        k.cast.style.transform = out.translate(0, -CUT).scale(Math.min(150, 20 + w * .5) / STRIP, 1).toString()
        k.roll.style.transform = mirror.inverse().multiply(out).translate(0, -CUT).scale(-Math.max(30, w * .75) / STRIP, 1).toString()
        if (k.h0 !== k.h1) this.put(k.h0 + (k.h1 - k.h0) * (W - x) / (2 * W))
        k.cast.style.opacity = k.roll.style.opacity = String(fade)
    }
    /** 紙慢半拍跟著手指，手指的小抖動不會傳到紙上 */
    private chase() {
        const k = this.flipping
        if (!k || k.raf || !k.goal) return
        const step = () => {
            k.raf = 0
            if (this.flipping !== k || !k.goal) return
            const ex = k.goal[0] - k.x, ey = k.goal[1] - k.y
            if (Math.hypot(ex, ey) < 1.5) return
            this.bend(k.x + ex * .45, k.y + ey * .45)
            k.raf = requestAnimationFrame(step)
        }
        k.raf = requestAnimationFrame(step)
    }
    private glide(tx: number, ms: number, ease: (t: number) => number) {
        const k = this.flipping!
        k.target = tx
        cancelAnimationFrame(k.raf)
        k.goal = null
        const x0 = k.x, o0 = k.y - k.cy - this.rise(k.x, k.cy)
        let t0 = 0
        const step = (t: number) => {
            if (this.flipping !== k) return
            t0 ||= t
            const e = Math.min(1, (t - t0) / ms), q = ease(e), x = x0 + (tx - x0) * q
            this.bend(x, k.cy + this.rise(x, k.cy) + o0 * (1 - q))
            if (e < 1) k.raf = requestAnimationFrame(step)
            else this.settle(tx < 0)
        }
        k.raf = requestAnimationFrame(step)
    }
    private settle(over: boolean) {
        const k = this.flipping!, n = over === k.dir > 0 ? k.to : k.from
        if (n !== k.from) this.land(n)
        k.root.style.left = `${this.spine()}px`
        if (n === k.from) this.layout()
        // 等新的一頁畫好再拿掉翻頁層，才不會閃一下
        const imgs = [...this.pageEl.querySelectorAll('img')]
        void Promise.race([Promise.all(imgs.map(i => i.decode?.().catch(() => {}))), new Promise(r => setTimeout(r, 250))])
            .then(() => requestAnimationFrame(() => { if (this.flipping === k) this.dropFlip() }))
    }
    /** 翻到一半就按了別的東西：直接翻完，才不會加到前一頁 */
    finishFlip() {
        this.endSlide()
        const k = this.flipping
        if (!k) return
        const n = k.target === undefined ? k.from : (k.target < 0) === (k.dir > 0) ? k.to : k.from
        this.dropFlip()
        this.sw = null
        if (this.ui.cur === k.from && n !== k.from) this.land(n)
    }
    private dropFlip() {
        const k = this.flipping
        if (!k) return
        cancelAnimationFrame(k.raf)
        k.root.remove()
        this.flipping = null
        this.fit.classList.remove('jn-turning')
        if (k.h0 !== k.h1) this.put(this.home(this.ui.cur))
    }
    private beside(d: 1 | -1): number | null { const n = this.two ? this.firstOf(this.viewOf(this.ui.cur) + d) : this.ui.cur + d; return n >= 0 && n < this.pages.length ? n : null }

    /** 平移時手指帶著書走了多遠，最多到另一頁 */
    private slid(w: Swipe) { const d = (w.lx - w.x) / this.scale; return w.to! > this.ui.cur ? clamp(d, -PAGE_W, 0) : clamp(d, 0, PAGE_W) }
    private swipe(e: PointerEvent) {
        const w = this.sw!, dx = e.clientX - w.x, dy = e.clientY - w.y
        w.lx = e.clientX
        w.ly = e.clientY
        if (!w.on) {
            if (Math.hypot(dx, dy) < 9) return
            if (this.view.z > 1.01) { this.sw = null; this.panStart([[w.id, [w.x, w.y]]], false); this.capture(e.pointerId); this.panMove(e); return }
            if (w.stamp || Math.abs(dx) < Math.abs(dy) * .8) { this.sw = null; return }
            const d = dx < 0 ? 1 : -1, n = this.beside(d)
            if (n === null) { this.tip(d < 0 ? '這是第一頁' : this.ui.reading ? '最後一頁了' : '最後一頁了，按下面的＋加一頁'); this.sw = null; return }
            this.capture(e.pointerId)
            const r = this.pageEl.getBoundingClientRect()
            w.on = true
            if (this.viewOf(n) === this.viewOf(this.ui.cur)) { this.commit(); this.pick(''); w.to = n }
            else {
                this.flip(n)
                const k = this.flipping!, px = (w.x - r.left - this.spine() * this.scale) / this.scale
                k.cy = (w.y - r.top) / this.scale < PAGE_H * .42 ? 0 : PAGE_H
                k.y = k.cy
                // 從頁面中間開始滑也能翻完整頁，越靠書背放大越多
                const far = clamp(k.dir > 0 ? px : -px, PAGE_W * .35, PAGE_W)
                w.k = 2 * PAGE_W / (PAGE_W + far)
            }
        }
        w.v = [...w.v, [e.timeStamp, e.clientX] as Pt].slice(-5)
        if (w.to !== undefined) { this.put(this.home(this.ui.cur) + this.slid(w)); return }
        const k = this.flipping
        if (!k) { this.sw = null; return }
        const c = clamp((k.dir > 0 ? PAGE_W : -PAGE_W) + dx / this.scale * w.k, -PAGE_W, PAGE_W)
        k.goal = [c, k.cy + this.rise(c, k.cy) + dy / this.scale * .35 * Math.sin(Math.PI * (PAGE_W - c) / (2 * PAGE_W))]
        this.chase()
    }
    private swipeEnd(e: PointerEvent) {
        const w = this.sw!
        this.sw = null
        if (!w.on) {
            if (e.type === 'pointercancel') return
            if (w.stamp) { if (this.ui.arm) this.add({ ...this.ui.arm, r: Math.round(Math.random() * 24 - 12) }, w.stamp); return }
            if (this.doubleTap(e) || this.view.z > 1.01 || !this.ui.reading) return
            // 看成品時，點左右兩側也能翻頁
            const r = this.pageEl.getBoundingClientRect(), m = this.mateEl.getBoundingClientRect(), both = this.two && this.ui.cur > 0
            const l = both ? Math.min(r.left, m.left) : r.left, q = (e.clientX - l) / ((both ? Math.max(r.right, m.right) : r.right) - l), d = q > .8 ? 1 : q < .2 ? -1 : 0
            if (!d) return
            const n = this.beside(d)
            if (n !== null) this.turn(n)
            else this.tip(d > 0 ? '最後一頁了' : '這是第一頁')
            return
        }
        if (w.to !== undefined) {
            const a = w.v[0], b = w.v[w.v.length - 1], v = e.timeStamp - b[0] > 120 ? 0 : (b[1] - a[1]) / Math.max(8, b[0] - a[0]), d = w.to > this.ui.cur ? -1 : 1, far = this.slid(w)
            const go = e.type !== 'pointercancel' && (Math.abs(v) > .35 ? Math.sign(v) === d : far * d > PAGE_W * .3)
            this.slide(go ? w.to : this.ui.cur, this.home(this.ui.cur) + far)
            return
        }
        const k = this.flipping
        if (!k || !w.v.length) return
        const a = w.v[0], b = w.v[w.v.length - 1], v = e.timeStamp - b[0] > 120 ? 0 : (b[1] - a[1]) / Math.max(8, b[0] - a[0]), x = k.goal ? k.goal[0] : k.x
        const go = e.type !== 'pointercancel' && (Math.abs(v) > .35 && Math.abs(b[1] - w.x) > 24 ? Math.sign(v) === -k.dir : k.dir > 0 ? x < PAGE_W * .5 : x > -PAGE_W * .5)
        const tx = (go ? k.dir > 0 : k.dir < 0) ? -PAGE_W : PAGE_W
        this.glide(tx, 220 + 330 * Math.abs(tx - k.x) / (2 * PAGE_W), easeOut)
    }
}
