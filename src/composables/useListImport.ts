import { ref } from 'vue'

/** 把 Google 地圖清單加進目前行程的備案（全域一個視窗，掛在 App.vue） */
export const listImportOpen = ref(false)
export const openListImport = () => { listImportOpen.value = true }
