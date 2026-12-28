import type { Script, ScriptLevel } from '../src/data/secretScripts'

export type Why = [q: number, out: number[], need: string][]
type Book = Pick<Script, 'roles' | 'q' | 'crime'>
export function needsOf(s: Book, why: Why): string[][][]
export function levelFrom(s: Book, why: Why): ScriptLevel | null
