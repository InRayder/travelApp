/** 影片由哪幾幕、照什麼順序組成。配樂 120 BPM，一小節 2 秒；順序或長度改了，要連 scripts/intro-music.py 的 SEQ 一起改。 */
import type { Scene, SceneDraft } from './kit'
import { BASE } from './scenes'
import { MORE } from './scenesMore'

const all = new Map([...BASE, ...MORE].map(s => [s.id, s]))
export const sceneOf = (id: string): SceneDraft => {
  const s = all.get(id)
  if (!s) throw new Error(`沒有「${id}」這一幕`)
  return s
}
/** 照順序接起來，算出每一幕開始的時間 */
export const line = (drafts: SceneDraft[]): Scene[] => {
  let t = 0
  return drafts.map(s => { const at = t; t += s.d; return { ...s, t: at } })
}
export const lengthOf = (scenes: Scene[]) => scenes.reduce((n, s) => n + s.d, 0)

/** 開場影片：出發前、旅途中、一起玩、回家以後，一支介紹完 */
export const SCENES = line([
  'mess', 'logo', 'ai', 'claude', 'vote', 'rail', 'ready', 'pocket',
  'next', 'rain', 'meet', 'park', 'snap', 'talk', 'tax',
  'secret', 'story', 'games',
  'book', 'recap', 'collect', 'year', 'bye'
].map(sceneOf))
/** 全長（秒） */
export const TOTAL = lengthOf(SCENES)
