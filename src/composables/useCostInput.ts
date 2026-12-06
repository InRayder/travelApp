import { computed, ref, watch, type Ref } from 'vue'
import type { Event } from '../stores/types'
import { useTripStore } from '../stores/trip'
import { convertAmount, formatMoney, parseMoneyInput } from '../utils/eventForm'

/**
 * 預算輸入框：未聚焦時顯示格式化金額（¥ 1,200），聚焦時顯示原始數字方便編輯，
 * 並在幣別與預設幣別不同時顯示換算後的金額。
 */
export function useCostInput(form: Ref<Event>) {
    const store = useTripStore()
    const costDisplay = ref('')
    const isEditingCost = ref(false)

    const format = (value: number | undefined, currency = 'JPY') =>
        formatMoney(value, store.currencies[currency]?.symbol || '¥')

    const convertedCost = computed(() => {
        const target = store.settings.currency
        if (!form.value.cost || form.value.currency === target) return null
        const value = convertAmount(form.value.cost, form.value.currency || target, target, store.currencies)
        return format(Math.round(value), target)
    })

    const refreshDisplay = () => {
        if (!isEditingCost.value) costDisplay.value = format(form.value.cost, form.value.currency)
    }
    watch(() => form.value.cost, refreshDisplay)
    watch(() => form.value.currency, refreshDisplay)

    const onCostFocus = () => {
        isEditingCost.value = true
        costDisplay.value = form.value.cost?.toString() || ''
        setTimeout(() => {
            const el = document.activeElement as HTMLInputElement
            if (el && el.tagName === 'INPUT') el.select()
        }, 0)
    }

    const onCostBlur = () => {
        isEditingCost.value = false
        costDisplay.value = format(form.value.cost, form.value.currency)
    }

    const onCostInput = (e: globalThis.Event) => {
        const val = (e.target as HTMLInputElement).value
        costDisplay.value = val
        form.value.cost = parseMoneyInput(val)
    }

    return { costDisplay, convertedCost, onCostFocus, onCostBlur, onCostInput }
}
