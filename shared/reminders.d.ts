import type { Day, Transport } from '../src/stores/types'

export type ReminderKind = 'morning' | 'leave' | 'evening' | 'checkout' | 'lastTrain' | 'reserve' | 'deadline' | 'recap'

export interface Reminder {
    id: string
    kind: ReminderKind
    /** UTC 毫秒 */
    at: number
    title: string
    body: string
    /** 點通知要打開的頁面 */
    url: string
    /** morning：伺服器送出前查天氣用 */
    lat?: number
    lng?: number
    date?: string
}

export type ReminderToggles = Record<ReminderKind, boolean>

export interface ReminderPrefs extends ReminderToggles {
    /** 出門前幾分鐘提醒 */
    leaveMinutes: number
    /** 旅伴留言、寫日記、加入、結算時通知 */
    companions: boolean
}

export const REMINDER_KINDS: ReminderKind[]
export const MAX_REMINDERS: number
export const HORIZON_DAYS: number
export const LAST_TRAIN_MINUTES: number
export const CHECKOUT_MINUTES: number
export const DEFAULT_PREFS: ReminderPrefs
export const HOME_ZONE: string

export function normalizePrefs(p: unknown): ReminderPrefs
export function validTimeZone(tz: unknown): boolean
export function destinationTimeZone(destinationId?: string, fallback?: string): string
export function zonedToUtc(isoDate: string, minutes: number, timeZone: string): number
export function zonedParts(t: number, timeZone: string): { date: string; hour: number }
export function addDays(iso: string, n: number): string
export function hmToMinutes(t: unknown): number | null
export function minutesToHm(n: number): string
export function lastDeparture(t: Transport | undefined): number | null
export function buildReminders(
    days: Day[], startDate: string, timeZone: string, prefs: Partial<ReminderPrefs>, now?: number,
    extra?: { title?: string; homeZone?: string },
): Reminder[]
