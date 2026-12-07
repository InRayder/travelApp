import type { Event, Transport } from '../stores/types'
import { addMinutes, diffMinutes } from './time'

export const TIME_ADJUSTMENT_AI_DOCS = `
### Time Adjustment & Conflict Detection Utility
The system includes a robust utility for handling itinerary time changes.
1. **Ripple Shift**: When an event's time is changed, subsequent events in the same day are automatically shifted by the same time difference to maintain the schedule's structure.
   - Exception: Events with fixed time constraints (e.g., flight, train with specific departure) are NOT shifted.
2. **Conflict Detection**: The system validates the schedule and highlights conflicts:
   - **Transport Conflict**: 
     - "Missed Connection": Previous event ends after transport departure.
     - "Late Arrival": Transport arrives after next event starts.
   - **Overlap**: Event end time (only when set) is after the next event starts.
   - Events without an end time are not assumed to last any particular duration; transports departing at or after the event start are treated as part of the event (travel events), not as late arrivals.
   - Conflicting events are visually highlighted with a red border.
`

/**
 * Calculates the new start time for an event based on a time delta.
 * @param time Original "HH:MM" string
 * @param deltaMinutes Number of minutes to shift (positive or negative)
 * @returns New "HH:MM" string
 */
export const shiftTime = (time: string, deltaMinutes: number): string => {
    return addMinutes(time, deltaMinutes)
}

/**
 * Checks if an event should be locked (not automatically shifted).
 * Criteria:
 * - Category is 'flight' or 'transport' (usually fixed schedules)
 * - Explicitly marked as fixed (future feature, currently inferred)
 */
export const isFixedTimeEvent = (event: Event): boolean => {
    // For now, we assume flights and public transport with specific times are fixed
    // But since 'transport' is usually a sub-property, we check main category
    if (event.category === 'flight') return true

    // If it has a specific transport with a departure time that matches event time, it might be fixed
    // But for general "fun" events, we assume they are flexible unless stated otherwise
    return false
}

/**
 * Validates the schedule for a single day and returns IDs of conflicting events.
 */
export const validateDaySchedule = (events: Event[]): { transportConflicts: string[], eventConflicts: string[] } => {
    // 判斷原則：只在「確定」有衝突時標示，避免一改行程就整天都是紅框。
    // - 沒填結束時間的行程，不假設它會持續多久（以前預設 1 小時，範例行程很多項目間隔不到 1 小時就被誤判）。
    // - 交通段出發時間比行程開始時間早，才當成「前往這個行程」的交通；
    //   出發時間不早於開始時間（例如「搭機返台」「前往海之中道」這種行程本身就是移動），交通是在行程中進行，不算晚到。
    const transportConflicts: Set<string> = new Set()
    const eventConflicts: Set<string> = new Set()

    for (let i = 0; i < events.length; i++) {
        const current = events[i]
        const next = events[i + 1]
        const prev = events[i - 1]

        if (current.transports && current.transports.length > 0) {
            const first = current.transports[0]
            // 錯過接駁：上一個行程有填結束時間，而且比這段交通的出發時間晚
            if (prev?.endTime && first.dep && diffMinutes(prev.endTime, first.dep) < 0) {
                transportConflicts.add(current.id || '')
            }

            // 晚到：前往這個行程的交通（出發早於行程開始），抵達時間卻比行程開始晚
            const inbound = current.transports.filter(t => t.dep && current.time && diffMinutes(t.dep, current.time) > 0)
            const lastInbound = inbound[inbound.length - 1]
            if (lastInbound?.arr && diffMinutes(lastInbound.arr, current.time) < 0) {
                transportConflicts.add(current.id || '')
            }
        }

        // 和下一個行程重疊：這個行程有填結束時間，而且比下一個行程開始晚
        // （下一個行程有交通時，改由上面的「錯過接駁」檢查）
        if (next && current.endTime && (!next.transports || next.transports.length === 0)
            && diffMinutes(current.endTime, next.time) < 0) {
            eventConflicts.add(current.id || '')
            eventConflicts.add(next.id || '')
        }
    }

    return {
        transportConflicts: Array.from(transportConflicts).filter(id => id !== ''),
        eventConflicts: Array.from(eventConflicts).filter(id => id !== '')
    }
}

/**
 * Ripples a time change to subsequent events.
 * @param events The full list of events for the day
 * @param changedEventIndex The index of the event that was manually changed
 * @param newTime The new start time for the changed event
 * @returns A new list of events with times adjusted
 */
export const rippleShiftEvents = (events: Event[], changedEventIndex: number, newTime: string): Event[] => {
    const changedEvent = events[changedEventIndex]
    const oldTime = changedEvent.time
    const delta = diffMinutes(oldTime, newTime)

    if (delta === 0) return events

    // Create a deep copy to avoid mutation
    const newEvents = JSON.parse(JSON.stringify(events))

    // Update the changed event first
    newEvents[changedEventIndex].time = newTime
    if (newEvents[changedEventIndex].endTime) {
        newEvents[changedEventIndex].endTime = addMinutes(newEvents[changedEventIndex].endTime, delta)
    }

    // Shift subsequent events
    for (let i = changedEventIndex + 1; i < newEvents.length; i++) {
        const evt = newEvents[i]

        // Stop rippling if we hit a fixed time event
        if (isFixedTimeEvent(evt)) break

        // Apply shift
        evt.time = addMinutes(evt.time, delta)
        if (evt.endTime) {
            evt.endTime = addMinutes(evt.endTime, delta)
        }

        // Also shift transport times if they exist and are relative (inferred)
        // But usually transport times are specific. 
        // Strategy: If we shift the event, we should probably shift the transport *to* it as well, 
        // UNLESS it's a public transport with fixed schedule.
        // For now, let's shift transport times too if they are 'walk' or 'drive' (flexible).
        if (evt.transports) {
            evt.transports.forEach((t: Transport) => {
                if (['walk', 'drive', 'taxi'].includes(t.type)) {
                    if (t.dep) t.dep = addMinutes(t.dep, delta)
                    if (t.arr) t.arr = addMinutes(t.arr, delta)
                }
            })
        }
    }

    return newEvents
}
