/**
 * 「推薦給朋友」：勾朋友在乎的事，挑一支介紹影片傳出去。
 * 影片放在 public/share-film/<id>-portrait.mp4、-landscape.mp4 和同名的 .jpg 封面，很大，點了才下載。
 * play、memory 用 scripts/share-films/ 產生；trip 是另外做好的成品。
 */
export type FilmId = 'trip' | 'play' | 'memory'
export interface ShareFilm { id: FilmId; title: string; about: string; seconds: number }
export interface SharePoint { id: string; label: string; film: FilmId }

/** 順序就是平手時的先後：什麼都沒勾時推薦第一支 */
export const SHARE_FILMS: ShareFilm[] = [
  { id: 'trip', title: '跟朋友出國的 7 個雷', about: '投票、下一站、分帳、菜單、雨天、集合、退稅', seconds: 40 },
  { id: 'play', title: '旅途中更好玩', about: '抽籤、臥底、劇本殺、小遊戲、獨旅的信', seconds: 48 },
  { id: 'memory', title: '回家以後還在', about: '旅程回顧、手札、收集貼紙、年度回顧', seconds: 42 }
]

export const SHARE_POINTS: SharePoint[] = [
  { id: 'decide', label: '每次都不知道大家想去哪', film: 'trip' },
  { id: 'money', label: '分帳算到頭痛', film: 'trip' },
  { id: 'menu', label: '看不懂外文菜單', film: 'trip' },
  { id: 'rain', label: '怕下雨打亂行程', film: 'trip' },
  { id: 'tax', label: '搞不懂日本退稅', film: 'trip' },
  { id: 'bored', label: '覺得照表走很無聊', film: 'play' },
  { id: 'dinner', label: '晚餐想半天', film: 'play' },
  { id: 'wait', label: '等車、排隊很悶', film: 'play' },
  { id: 'script', label: '愛玩臥底、劇本殺', film: 'play' },
  { id: 'solo', label: '常常一個人旅行', film: 'play' },
  { id: 'photo', label: '照片拍完就忘了', film: 'memory' },
  { id: 'journal', label: '喜歡手帳、日記', film: 'memory' },
  { id: 'collect', label: '喜歡收集和成就', film: 'memory' },
  { id: 'year', label: '年底想看年度回顧', film: 'memory' }
]

/** 勾到越多的排越前面；一樣多照原本的順序。hits 是這支影片講到幾件勾的事 */
export function rankFilms(picked: readonly string[]): { film: ShareFilm; hits: number }[] {
  return SHARE_FILMS
    .map(film => ({ film, hits: SHARE_POINTS.filter(p => p.film === film.id && picked.includes(p.id)).length }))
    .sort((a, b) => b.hits - a.hits)
}
