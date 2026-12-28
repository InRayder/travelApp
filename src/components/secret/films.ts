/** 開場和結局的小短片：幾個人玩，畫面裡就有幾隻阿琵。字裡的 {n} 換成人數 */
import type { MoodName, SceneName } from '../../../shared/scriptBook'
import { storyOf, type SecretDay, type StoryId } from '../../utils/secret'
import { scriptOf } from '../../utils/secretScript'
import { LET } from './art'
import { CINE, CITY, CONF, COOK, DARK, DARK2, DRIP, GLOW, HALL, INN, NIGHT, PEAK, PORT, RAIL, SEA, ap, crew, dim } from './parts'
import type { ThemeId } from './sound'
import { SHOPF, STORY_BRIEF, STORY_ENDS, STORY_FILMS } from './storyFilms'

export type Scene = [draw: () => string, text: string]
export interface Film { title: string; scenes: (n: number) => Scene[] }
export interface Brief { who: string; tx: string[]; go: string; bt: string[] }
export interface Ending { title: string; draw: () => string; text: string }
const beam = (d: string, a: number) => `<path d="${d}" fill="#F7DFA0" fill-opacity="${a}"/>`

export const SCENE_SEC = 4.5
/** 開場三幕 */
export const FILMS: Record<StoryId, Film> = {
  ...STORY_FILMS,
  spy: { title: '門縫裡的信', scenes: n => [
    [() => `${NIGHT()}<rect x="205" y="60" width="96" height="220" fill="#7A4A22"/><rect x="215" y="72" width="76" height="208" fill="#A9713B"/><circle cx="226" cy="180" r="5" fill="#F2C94C"/>${LET(92, 206, 1, 'slideR')}`, '出發前一晚，有人從門縫塞進來一封信。'],
    [() => `${CITY()}${crew(n)}${LET(123, 34, 1, 'drop')}`, '信上只有一句：「你們之中，有一個人今天在演戲。」'],
    [() => `${NIGHT()}${dim(.55)}${beam('M165-20L70 280h190z', .28)}${ap(1, 84, 74, 190, 'rise', true)}`, '天黑以前，把他找出來。'],
  ] },
  all: { title: '一樣的信', scenes: n => [
    [() => `${CITY()}${Array.from({ length: n }, (_, i) => LET((330 / n) * (i + .5) - (n > 4 ? 25 : 34), i % 2 ? 90 : 40, n > 4 ? .6 : .8, `drop d${Math.min(i, 2)}`)).join('')}`, '早上八點，{n}封信同時送到。'],
    [() => `${CITY()}${dim(.55)}${crew(n, 116, 130, { dark: true })}`, '每個人都有祕密，也都以為只有自己在演。'],
    [() => `${NIGHT()}${crew(n, 126, 130, { q: true })}`, '今晚，看誰藏得最好。'],
  ] },
}
/** 看完短片念的簡報：你們是誰、前情、今天的目標；bt 是走到每一站推進一段 */
export const BRIEF: Record<StoryId, Brief> = {
  ...STORY_BRIEF,
  spy: {
    who: '你們是一支祕密小隊',
    tx: ['總部昨晚收到消息：小隊裡混進一個臥底。臥底白天要完成一件怪事，而且會裝得跟平常一樣。', '你們認識這麼久，一定看得出誰怪怪的。問題是，臥底也知道你們在看。'],
    go: '記住每個人今天說過的怪話、做過的怪事。',
    bt: ['出發了。有人笑得特別自然，自然得有點可疑。', '總部傳來一條線索，臥底應該也緊張了。', '下午了。臥底如果還沒動手，現在一定很急。', '天快黑了。開始有人互相使眼色。', '最後一段路。該把他找出來了。'],
  },
  all: {
    who: '你們是{n}個不能說的人',
    tx: ['早上八點，{n}封信同時送到。每封信都寫著：「你被選上了，不能告訴任何人。」', '奇怪的是，收到信的人都假裝沒事，還一起吃了早餐。'],
    go: '做完自己的任務，也猜猜別人在忙什麼。',
    bt: ['出發了。{n}個人都說今天沒什麼特別的事。', '有人突然變得很熱心，要小心。', '下午了。剛剛那個動作，是任務還是巧合？', '天快黑了。{n}個祕密，還沒有一個被拆穿。', '最後一段路。大家都覺得自己演得最好。'],
  },
}
/** 結局。臥底：抓到／逃走，spy 是臥底排第幾個；人人有任務：自己有沒有做到 */
export function ending(story: StoryId, won: boolean, n: number, spy = 1): Ending {
  if (story === 'spy' || story === 'all') return taskEnding(story, won, n, spy)
  const [title, draw, text] = STORY_ENDS[story](n)[won ? 0 : 1]
  return { title, draw, text }
}
const taskEnding = (mode: 'spy' | 'all', won: boolean, n: number, spy: number): Ending => mode === 'spy'
  ? won
    ? { title: '抓到臥底了', draw: () => `${CITY()}${dim(.38)}${beam('M165-20L80 280h170z', .35)}${ap(spy, 104, 96, 150, 'shake', true)}${ap((spy + 1) % n, 0, 146, 110)}<g transform="translate(330 0) scale(-1 1)">${ap((spy + 2) % n, 0, 146, 110, 'd1')}</g>${CONF()}`, text: '燈一亮，墨鏡滑了下來。臥底舉起雙手：「好啦，是我。」' }
    : { title: '臥底逃走了', draw: () => `${NIGHT()}<g class="leave">${ap(spy, 80, 116, 140, '', true)}</g>${LET(222, 208, .9, 'drop')}`, text: '大家還在互相懷疑，臥底已經戴好墨鏡走遠了，只留下一封信：「明天見。」' }
  : won
    ? { title: '任務完成', draw: () => `${NIGHT()}${dim(.38)}${crew(n, 120, 126)}${LET(123, 30, 1, 'drop')}${CONF()}`, text: '最後又掉下來一封信：「恭喜，你正式加入。這件事一樣不能說。」' }
    : { title: '任務失敗', draw: () => `${CITY()}${dim(.38)}${ap(spy, 104, 106, 150)}${LET(30, 60, .8, 'leave')}${DRIP}`, text: '信自己折起來飛走了。下面多了一行小字：「明天再給你一次機會。」' }
/** 晚上揭曉、算星星的背景 */
export const nightSky = () => `<svg viewBox="66 0 198 280" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${NIGHT()}</svg>`

/** 請 Claude 寫的劇本：從清單挑的場景當背景，加上阿琵 */
const SCENES: Record<SceneName, () => string> = {
  城市白天: () => CITY(), 城市夜晚: () => NIGHT(), 溫泉旅館: () => INN, 展廳: () => HALL, 機場: () => PORT, 戲院: () => CINE(true), 山上: () => PEAK(), 海邊: () => SEA(true), 廚房: () => COOK, 雪地鐵路: () => RAIL, 老店: () => SHOPF,
}
const MUSIC: Record<MoodName, ThemeId> = { 溫馨: 's2', 搞笑: 's5', 懸疑: 's3' }
/** 這一天的短片、簡報、配樂和結局 */
export interface Story { film: Film; brief: Brief; music: ThemeId; end: (won: boolean, n: number, spy?: number) => Ending }
export function storyFor(d: SecretDay): Story {
  const id = storyOf(d)
  if (id !== 'w') return { film: FILMS[id], brief: BRIEF[id], music: id, end: (won, n, spy) => ending(id, won, n, spy) }
  const s = scriptOf(d), m = s.made!, bg = SCENES[m.scene]
  return {
    music: MUSIC[m.mood], brief: { ...m.brief, bt: m.beats },
    film: { title: s.t, scenes: n => [
      [() => `${bg()}${GLOW(165, 130, 90)}${LET(123, 90, 1, 'drop')}`, m.film[0]],
      [() => `${bg()}${DARK}${crew(n, 116, 130, { dark: true })}`, m.film[1]],
      [() => `${bg()}${crew(n, 126, 130, { q: true })}`, m.film[2]],
    ] },
    end: (won, n) => won ? { ...m.win, draw: () => `${bg()}${crew(n, 126, 130)}${CONF(24)}` } : { ...m.lose, draw: () => `${bg()}${DARK2}${crew(n, 126, 130, { q: true })}` },
  }
}
