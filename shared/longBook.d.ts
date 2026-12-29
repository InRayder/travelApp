import type { LevelName, LookName, MoodName } from './scriptBook'

export type LongId = 'photo' | 'inn' | 'rain' | 'w'
export type LongSize = '短一點' | '長一點'
export type LongScene = '海邊' | '老街' | '神社' | '車站' | '水族館' | '市場' | '城市夜景' | '博物館' | '公園' | '山頂' | '旅館' | '雪地' | '城堡' | '庭園' | '小河' | '草原' | '泉水'

/** 難度和代演用的模型，見 longGuess */
export interface LongModel {
    clue: Record<string, number>
    path: Record<string, [number | '!', string][]>
    ans: number[]
    /** 每件東西在第幾章 */
    at: number[]
    off?: string[]
    trap?: Record<string, string>
}
export interface LongMe { temper: string; speak: string; carry: string; goal: string; worry: string; eyes: string[] }
/** 遊戲用的一本。角色、選項、章都從 0 算起 */
export interface LongPlay {
    id: LongId; t: string; tag: string; sub: string; lv: number; mood?: MoodName
    roles: string[]; who: string[]; /** 造型，LONG_LOOKS 的第幾個 */ looks?: number[]; me: LongMe[]
    ch: { t: string; when: string; place?: string; scene?: LongScene; film?: string[] }[]
    /** 每個角色六章的句子；最前面的 ! 是不想說的事 */
    books: string[][][]
    /** 每一句是什麼時候。era：n 現在、p 以前、l 後來；tl：直接寫的時間 */
    era?: string[][]; ago?: string; two?: [string, string]; tl?: string[][][]
    /** 沒有真人演時說的話；「-謊話|真相」 */
    talk: string[][]
    docs: { ch: number; n: string; l: string[] }[]
    letters: string[]; lt: string; from: string
    items: { ch: number; by: number; on: number; n: string; h: string; say: string[]; /** 有真相的那一句 */ w?: number }[]
    checks: [ch: number, q: string, options: string[], answer: number, how: string][]
    finals: { q: string; o?: string[]; a: number; how: string }[]
    /** 哪幾題有人本來就知道，只算 1 顆星 */
    know: Record<string, number[]>
    truth: string[]; last: { who: string; l: string[] }
    end: { need: number; win: string[]; lose: string[] }
    film?: { open: string[]; win: string[]; lose: string[] }
    /** 自己的招牌場景 */ key?: string
    g: { step: string; done: string; fin: string; star: string }
    M: LongModel
}
/** Claude 寫的原稿。只會先檢查再換成 LongPlay，不直接拿來用 */
export interface LongBook { kind: 'long'; title: string; roles: { name: string; look: LookName }[]; [k: string]: unknown }
/** spots：每天的景點；null 是不貼合，沒給就不檢查地點 */
export interface LongWant { mood?: MoodName; lv?: LevelName; size?: LongSize; spots?: string[][] | null }

export const LONG_SCENES: LongScene[]
export const LONG_LOOKS: LookName[]
export const LONG_MOODS: MoodName[]
export const LONG_LEVELS: Record<LevelName, [number, number, string, string]>
export const LONG_DAYS: Record<number, number[][]>
export const LONG_SIZES: Record<LongSize, { l: number[]; n: number[]; docs: number[]; per: number; shy: number[] }>
export const LONG_JSON: number
export function spotsByChapter(spots?: string[][] | null): string[][] | null
export function longRules(o: { mood: MoodName; lv: LevelName; spots?: string[][] | null; size?: LongSize; link?: boolean }): string
export function parseLong(raw: unknown): unknown
export function longProblems(raw: unknown, want?: LongWant): string[]
export function longFix(list: string[]): string
export function longGuess(o: { M: LongModel; p: number; share: number; plan: number[][]; said: number[]; here: number[]; R: () => number }): Record<number, Record<number, number>>
export function longRun(b: unknown): { lv: number; avg: number }
export function toPlay(raw: unknown): LongPlay
export function madeLong(json: unknown): LongPlay | null
