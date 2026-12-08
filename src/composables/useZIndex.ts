import { ref, watch, type Ref } from 'vue'

const globalZIndex = ref(10000)

export function useDynamicZIndex(isOpen: Ref<boolean>) {
    const zIndex = ref(globalZIndex.value)

    watch(isOpen, (newVal) => {
        if (newVal) {
            globalZIndex.value++
            zIndex.value = globalZIndex.value
        }
    }, { immediate: true })

    return { zIndex }
}

/** 設定視窗目前的圖層（手機版底部導覽要疊在設定之上，讓設定頁也能切換分頁） */
export const settingsLayer = ref(0)
