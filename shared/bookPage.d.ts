export type BookBlock =
    | { type: 'heading'; text: string }
    | { type: 'text'; text: string }
    | { type: 'check'; columns: number; items: string[] }
    | { type: 'say'; items: { zh: string; local: string; read: string }[] }
    | { type: 'quiz'; items: { q: string; a: string }[] }
    | { type: 'grid'; columns: number; row_height: number; cells: string[] }
    | { type: 'table'; head: string[]; rows: string[][] }
    | { type: 'lines'; count: number; labels: string[] }
    | { type: 'draw'; label: string; height: number }
    | { type: 'svg'; svg: string; height: number; alt: string }
    | { type: 'apei'; pose: 'cheer' | 'sit'; say: string }
export interface BookPageBody { format: number; name: string; title: string; intro: string; blocks: BookBlock[] }

export const BOOK_PAGE_FORMAT: number
export const BOOK_PAGE_LIMITS: { json: number; svg: number; pages: number; blocks: number; name: number; title: number; intro: number }
export const BOOK_PAGE_ID: RegExp
export const BOOK_ROOM: { w: number; h: number }
export const BOOK_BLOCKS: string[]
export const BOOK_PAGE_SPEC: string
export function quizAnswers(b: { items: { a: string }[] }): string
export function gridRow(b: { columns: number; row_height: number; cells: string[] }): number
export function bookPageHeight(p: BookPageBody): number
export function readBookPage(raw: unknown): { page: BookPageBody; problem?: undefined } | { page?: undefined; problem: string }
export function bookPagePrompt(wish: string, trip: string, old?: BookPageBody): string
