/** 觸控和滑鼠走同一套的手勢。move 回傳 true 代表這個手勢我接手，畫面不要跟著捲 */
export interface Gesture {
    /** 回傳 false 就不跟這一次 */
    down(x: number, y: number, target: Element, touch: boolean): boolean | void
    move(x: number, y: number): boolean
    up(cancelled: boolean): void
}

let quietUntil = 0
if (typeof document !== 'undefined') document.addEventListener('click', e => {
    if (Date.now() < quietUntil) { e.stopPropagation(); e.preventDefault() }
}, true)
/** 滑完、拖完放手時瀏覽器會補一個點擊，吃掉它 */
export const swallowClick = () => { quietUntil = Date.now() + 350 }

export function track(el: HTMLElement, g: Gesture): () => void {
    const ctl = new AbortController(), opt = { signal: ctl.signal, passive: true }
    let on = false
    const end = (cancelled: boolean) => { if (on) { on = false; g.up(cancelled) } }
    el.addEventListener('touchstart', e => {
        if (e.touches.length > 1) return end(true)
        const t = e.touches[0]
        on = g.down(t.clientX, t.clientY, e.target as Element, true) !== false
    }, opt)
    el.addEventListener('touchmove', e => {
        const t = e.touches[0]
        if (on && g.move(t.clientX, t.clientY) && e.cancelable) e.preventDefault()
    }, { signal: ctl.signal, passive: false })
    el.addEventListener('touchend', () => end(false), opt)
    el.addEventListener('touchcancel', () => end(true), opt)
    el.addEventListener('mousedown', e => {
        if (e.button || g.down(e.clientX, e.clientY, e.target as Element, false) === false) return
        const mouse = new AbortController()
        window.addEventListener('mousemove', m => { g.move(m.clientX, m.clientY) }, { signal: mouse.signal })
        window.addEventListener('mouseup', () => { mouse.abort(); g.up(false) }, { signal: mouse.signal })
    }, opt)
    return () => { end(true); ctl.abort() }
}
