import { useTripStore } from '../stores/trip'
import { useNotificationStore } from '../stores/notification'
import { alsoGone } from './useScope'
import { useLayoutMode } from './useLayoutMode'
import { phoneToast } from './usePhone'

/** 刪掉攻略裡的一個地方：問過才刪；手機上可以復原。行程裡的站不動 */
export function useRemoveGuide() {
    const store = useTripStore(), notify = useNotificationStore(), { isPhone } = useLayoutMode()
    return (key: string): boolean => {
        const was = store.attractionGuides[key]
        if (!was || !store.guardEdit() || !window.confirm(`刪掉「${key}」？筆記和票也會看不到。行程裡排好的站不會動。${alsoGone()}`)) return false
        const copy = JSON.parse(JSON.stringify(was))
        store.deleteGuide(key)
        if (isPhone.value) phoneToast(`刪掉${key}了`, () => { if (!store.attractionGuides[key]) store.updateGuide(key, copy) })
        else notify.add(`刪掉「${key}」了`, 'success')
        return true
    }
}
