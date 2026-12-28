import type { Script } from '../src/data/secretScripts'

export type SceneName = '城市白天' | '城市夜晚' | '溫泉旅館' | '展廳' | '機場' | '戲院' | '山上' | '海邊' | '廚房' | '雪地鐵路' | '老店'
export type MoodName = '溫馨' | '搞笑' | '懸疑'
export type LookName = '眼鏡和格子衣' | '貝雷帽和眼鏡' | '登山客' | '眼鏡和領巾' | '耳機和帽T' | '水手' | '送貨員' | '畫家' | '麵包師' | '祭典頭巾' | '領結紳士' | '記者' | '廚師' | '花襯衫' | '音樂家' | '吊帶褲廚師' | '旅客' | '列車長' | '圍巾長輩' | '背包客'
export type PicName = '一封信' | '木箱' | '夜裡的火車' | '雨中的人影' | '燈塔' | '書架' | '貓' | '包裹' | '鑰匙' | '鐘' | '杯子' | '舊電話' | '藥箱' | '一鍋湯'
export type LevelName = '簡單' | '普通' | '困難'
export type BookKind = 'truth' | 'crime'
export interface BookWant { kind?: BookKind; n?: number; lv?: LevelName }

export interface Proof { who: string; says: string; out: number[]; with?: { who: string; says: string }[] }
/** 寫好、檢查過的一本。crime 才有 killer、helper、clues；truth 才有 prizes、checkpoints */
export interface ScriptBook {
    kind: BookKind; title: string; tagline: string; fit: string; scene: SceneName; mood: MoodName; when: string[]; film: string[]
    brief: { who: string; tx: string[]; go: string }; beats: string[]
    roles: { name: string; see?: string; look?: LookName; pics?: (PicName | '')[]; secret: string; chapters: string[][] }[]
    docs: { name: string; at: number; lines: string[] }[]
    prizes?: string[]
    killer?: string; helper?: string
    clues?: { at: number; by: string; on: string; name: string; text: string; say: [string, string] }[]
    questions: { q: string; options: string[]; answer: number; how: string; who: string; proof: Proof[] }[]
    checkpoints?: { needs: number; q: string; options: string[]; answer: number; how: string }[]
    truth: string[]; win: { title: string; text: string }; lose: { title: string; text: string }
}

export const SCRIPT_BOOK_ID: RegExp
export const SCRIPT_LIMITS: { json: number; books: number }
export const SCENE_NAMES: SceneName[]
export const MOOD_NAMES: MoodName[]
export const LOOK_NAMES: LookName[]
export const PIC_NAMES: PicName[]
export const LEVEL_NAMES: LevelName[]
export const KIND_NAMES: Record<BookKind, string>
export function levelRange(kind: BookKind, lv: LevelName): [number, number]
export function playersOf(kind: BookKind, n?: number): number
export function scriptRules(o: { kind: BookKind; n: number; mood: MoodName; lv: LevelName; link?: boolean }): string
export function parseBook(raw: unknown): unknown
export function bookProblems(b: unknown, want?: BookWant): string[]
export function canPlay(b: unknown): b is ScriptBook
export function cleanBook(b: ScriptBook): ScriptBook
export function bookScript(b: ScriptBook): Script
export function fixPrompt(list: string[]): string
export function blindPrompt(b: ScriptBook): string
export function readBlind(b: ScriptBook, text: string): { right: number; rough: string }
export function smoothPrompt(rough: string): string
