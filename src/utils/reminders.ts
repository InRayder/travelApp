/**
 * 旅途提醒：實作在 shared/reminders.js（前端與伺服器共用），這裡只轉出給前端用。
 */
export {
    buildReminders, DEFAULT_PREFS, destinationTimeZone, normalizePrefs, REMINDER_KINDS, zonedToUtc, lastDeparture, minutesToHm,
} from '../../shared/reminders.js'
export type { Reminder, ReminderKind, ReminderPrefs } from '../../shared/reminders.js'
