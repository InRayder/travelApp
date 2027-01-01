import { lengthOf } from './films'
import type { Scene } from './kit'

/** 換幕時黃圈擴開的時間（秒） */
const WIPE = .55
const easeOut = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 3))
const POP = 'cubic-bezier(.3,1.7,.5,1)', OUT = 'cubic-bezier(.2,.8,.2,1)'

export interface Film {
  /** 播到第 t 秒的樣子。playing 時讓瀏覽器自己跑動作，只在換幕或跑掉時對時，手機比較省電 */
  at: (t: number, playing: boolean) => void
  destroy: () => void
}

/** 在 root 裡建好每一幕。插圖裡本來就會動的部分（眨眼、拍翅、下雨）交給 CSS，暫停時由外層的 if-paused 停住 */
export function makeFilm(root: HTMLElement, list: Scene[]): Film {
  const TOTAL = lengthOf(list)
  const scenes = list.map(s => {
    const el = document.createElement('div')
    el.className = `if-scene${s.big ? ' if-big' : ''}${s.hot ? ' if-hot' : ''}`
    el.style.cssText = `background:${s.bg};color:${s.ink};display:none${s.mark ? `;--mark:${s.mark}` : ''}`
    el.innerHTML = `<svg class="if-art" viewBox="0 0 400 500" preserveAspectRatio="xMidYMax meet" aria-hidden="true">${s.art()}</svg>`
      + `<div class="if-txt"><p class="if-h">${s.title.map((l, i) => `<span>${s.hot && i ? '<i class="if-mark"></i>' : ''}<b>${l}</b></span>`).join('')}</p>${s.sub ? `<p class="if-sub">${s.sub}</p>` : ''}${s.button ? `<button type="button" class="if-btn" data-test="intro-start">${s.button}</button>` : ''}</div>`
    root.append(el)
    const anims: Animation[] = []
    const add = (q: string, t: number, d: number, frames: PropertyIndexedKeyframes, easing: string, fill: FillMode, stagger = 0) =>
      el.querySelectorAll(q).forEach((n, i) => {
        const a = n.animate(frames, { delay: (t + i * stagger) * 1000, duration: d * 1000, easing, fill })
        a.pause()
        anims.push(a)
      })
    // 同一個東西有好幾段動作時，只有第一段往回蓋（還沒進場先藏好），後面的輪到了才接手
    const seen = new Set<string>()
    for (const [q, t, d, frames, easing] of s.moves) {
      add(q, t, d, frames, easing, seen.has(q) ? 'forwards' : 'both')
      seen.add(q)
    }
    add('.if-h b', .2, .5, { transform: ['translateY(110%)', 'none'] }, OUT, 'both', .14)
    add('.if-mark', .65, .35, { transform: ['scaleX(0)', 'none'] }, OUT, 'both')
    add('.if-sub', .75, .4, { opacity: [0, 1], transform: ['translateY(.6em)', 'none'] }, OUT, 'both')
    add('.if-btn', 1.8, .45, { opacity: [0, 1], transform: ['scale(.5)', 'none'] }, POP, 'both')
    return { s, el, anims, on: false, running: false }
  })
  const wipe = document.createElement('div')
  wipe.className = 'if-wipe'
  root.append(wipe)

  return {
    at(t, playing) {
      t = Math.max(0, Math.min(TOTAL, t))
      let ring = 0
      for (const c of scenes) {
        const local = t - c.s.t
        const last = c.s.t + c.s.d >= TOTAL
        const on = local >= 0 && (last || local < c.s.d + WIPE)
        if (on !== c.on) c.el.style.display = on ? '' : 'none'
        c.on = on
        if (!on) {
          if (c.running) c.anims.forEach(a => a.pause())
          c.running = false
          continue
        }
        const opening = c.s.t > 0 && local < WIPE
        c.el.style.zIndex = local < c.s.d || last ? '2' : '1'
        c.el.style.clipPath = opening ? `circle(${easeOut((local - .08) / (WIPE - .08)) * 125}% at var(--cx) var(--cy))` : ''
        if (opening) ring = easeOut(local / (WIPE - .12))
        const ms = local * 1000
        const drift = c.anims.length ? Math.abs(Number(c.anims[0].currentTime ?? 0) - ms) : 0
        if (!playing || !c.running || (drift > 120 && ms < c.s.d * 1000 && c.anims[0].playState === 'running')) {
          for (const a of c.anims) {
            a.currentTime = ms
            if (playing && a.playState !== 'finished') a.play()
            else if (!playing) a.pause()
          }
        }
        c.running = playing
      }
      wipe.style.display = ring > 0 && ring < 1 ? '' : 'none'
      wipe.style.clipPath = `circle(${ring * 125}% at var(--cx) var(--cy))`
    },
    destroy() {
      scenes.forEach(c => c.anims.forEach(a => a.cancel()))
      root.replaceChildren()
    }
  }
}
