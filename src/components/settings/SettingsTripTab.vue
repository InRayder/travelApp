<template>
  <div class="space-y-4">
    <div class="space-y-3">
      <label class="block text-xs font-bold text-gray-500">旅遊標題</label>
      <input 
        type="text" 
        v-model="localTitle" 
        @change="saveTripInfo"
        class="w-full p-2 rounded-lg bg-gray-50 border border-gray-200 text-sm outline-none focus:border-jp-mustard"
        placeholder="輸入旅遊標題"
      >

      <label class="block text-xs font-bold text-gray-500" data-setting="destination">目的地</label>
      <div class="flex gap-2">
        <select
          v-model="destId"
          @change="saveDestination"
          class="flex-1 min-w-0 p-2 rounded-lg bg-gray-50 border border-gray-200 text-sm outline-none focus:border-jp-mustard"
          data-test="destination-select"
        >
          <option v-for="p in DESTINATION_PRESETS" :key="p.id" :value="p.id">{{ p.country }}</option>
          <option value="custom">其他國家…</option>
        </select>
        <input
          v-model="destCity"
          @change="saveDestination"
          class="flex-1 min-w-0 p-2 rounded-lg bg-gray-50 border border-gray-200 text-sm outline-none focus:border-jp-mustard"
          placeholder="城市（例如 福岡）"
          data-test="destination-city"
        >
      </div>
      <div v-if="destId === 'custom'" class="flex gap-2">
        <input v-model="destCountry" @change="saveDestination" class="flex-1 min-w-0 p-2 rounded-lg bg-gray-50 border border-gray-200 text-sm outline-none focus:border-jp-mustard" placeholder="國家（例如 捷克）">
        <select v-model="destLanguage" @change="saveDestination" class="flex-1 min-w-0 p-2 rounded-lg bg-gray-50 border border-gray-200 text-sm outline-none focus:border-jp-mustard">
          <option v-for="l in languageOptions" :key="l.language" :value="l.language">{{ l.languageName }}（{{ l.language }}）</option>
        </select>
      </div>
      <p class="text-[11px] text-gray-400 -mt-1">AI 建議、會話語言與發音、預設幣別會跟著目的地。</p>

      <label class="block text-xs font-bold text-gray-500" data-setting="start-date">開始日期</label>
      <input 
        type="date" 
        v-model="localStartDate" 
        @change="saveTripInfo"
        class="w-full p-2 rounded-lg bg-gray-50 border border-gray-200 text-sm outline-none focus:border-jp-mustard"
      >

      <label class="block text-xs font-bold text-gray-500" data-setting="travelers">旅伴設定</label>
      <p v-if="isShared" class="text-[11px] leading-relaxed text-gray-500">
        先把同行的人都加進來，旅伴用邀請連結加入時可以選「我是哪一位」，記帳就會預設是他付的錢。旅伴綁定帳號後，名字只有本人能改；還沒綁定的由行程擁有者改。記帳是跟著旅伴本人，不是跟著名字，改名不影響記帳。
      </p>
      <div class="space-y-2">
        <div v-for="t in store.travelerList" :key="t.id" class="flex gap-2 items-center" data-test="traveler-row">
          <div class="flex-1 min-w-0 relative" :title="lockReason(t.id)">
            <input 
              type="text" 
              v-model="localNames[t.id]"
              @change="renameTraveler(t.id)"
              :disabled="isLocked(t.id)"
              :aria-label="isLocked(t.id) ? `${localNames[t.id]}（${lockReason(t.id)}）` : '旅伴姓名'"
              data-test="traveler-name"
              class="w-full p-2 rounded-lg bg-gray-50 border border-gray-200 text-sm outline-none focus:border-jp-mustard disabled:bg-gray-100 disabled:border-dashed disabled:text-gray-500 disabled:cursor-not-allowed"
              :class="linkOf(t.id) ? 'pr-28' : isLocked(t.id) ? 'pr-8' : ''"
              placeholder="輸入旅伴姓名"
            >
            <font-awesome-icon
              v-if="isLocked(t.id) && !linkOf(t.id)"
              icon="fa-solid fa-lock"
              class="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400 pointer-events-none"
              data-test="traveler-locked"
            />
            <span
              v-if="linkOf(t.id)"
              class="absolute right-2 top-1/2 -translate-y-1/2 max-w-[6.5rem] truncate text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#E3ECD6] text-[#3E5124]"
              :title="`已連結 ${linkOf(t.id)!.name} 的帳號`"
              data-test="traveler-linked"
            >
              <font-awesome-icon icon="fa-solid fa-link" class="mr-1" />{{ linkOf(t.id)!.uid === auth.user?.uid ? '你' : linkOf(t.id)!.name }}
            </span>
          </div>
          <button
            v-if="store.travelers.length > 1 && canManageTravelers"
            @click="removeTraveler(t.id)"
            class="text-gray-400 hover:text-red-500 px-2 disabled:opacity-30 disabled:hover:text-gray-400"
            :disabled="!!linkOf(t.id)"
            :title="linkOf(t.id) ? '這位旅伴已連結帳號，請先在「成員與邀請」取消連結' : '刪除旅伴'"
            aria-label="刪除旅伴"
          >
            <font-awesome-icon icon="fa-solid fa-trash" />
          </button>
        </div>
        <button v-if="canManageTravelers" @click="addTraveler" class="text-xs text-jp-dark font-bold hover:underline flex items-center gap-1">
          <font-awesome-icon icon="fa-solid fa-plus" /> 新增旅伴
        </button>
      </div>

      <SettingsCurrency />

      <SettingsSecret />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useTripStore } from '../../stores/trip'
import { useTripListStore } from '../../stores/tripList'
import { useAuthStore } from '../../stores/auth'
import { useTravelerLinks } from '../../composables/useTravelerLinks'
import { renameMyTraveler } from '../../services/members'
import { isLegacyTravelers } from '../../utils/travelers'
import { useNotificationStore } from '../../stores/notification'
import SettingsCurrency from './SettingsCurrency.vue'
import SettingsSecret from './SettingsSecret.vue'
import { DESTINATION_PRESETS } from '../../data/destinations'

const store = useTripStore()
const tripList = useTripListStore()
const auth = useAuthStore()
const notify = useNotificationStore()
const { members, byTraveler } = useTravelerLinks()
const isShared = computed(() => members.value.length > 0)
const isOwner = computed(() => tripList.activeTrip?.role === 'owner')

// 本地編輯狀態：每次開啟設定（分頁重新掛載）時從 store 帶入
const localTitle = ref(store.title)
const localStartDate = ref(store.startDate)

// 目的地
const destId = ref(store.destination.id)
const destCity = ref(store.destination.city)
const destCountry = ref(store.destination.id === 'custom' ? store.destination.country : '')
const destLanguage = ref(store.destination.id === 'custom' ? store.destination.language : 'en-US')
/** 自訂國家可選的語言：預設清單裡出現過的語言（不重複） */
const languageOptions = DESTINATION_PRESETS.filter((p, i, all) => all.findIndex(q => q.language === p.language) === i)
  .map(p => ({ language: p.language, languageName: p.languageName }))
const saveDestination = () => {
  if (destId.value === 'custom') {
    if (!destCountry.value.trim()) return
    const lang = languageOptions.find(l => l.language === destLanguage.value)
    store.setDestination({ id: 'custom', country: destCountry.value, city: destCity.value, language: destLanguage.value, languageName: lang?.languageName || destLanguage.value })
  } else {
    store.setDestination({ id: destId.value, country: '', city: destCity.value, language: '', languageName: '' })
  }
}

const linkOf = (id: string) => byTraveler.value[id]
/** 舊格式（還沒轉成 ID）的共用行程：要等擁有者打開一次才能改名，成員先鎖住 */
const legacyShared = computed(() => isShared.value && !isOwner.value && isLegacyTravelers(store.travelerNames))
/**
 * 共用行程的改名權限：擁有者改還沒綁定的旅伴和自己；成員只能改自己綁定的那一位。
 * 別人綁定的旅伴只有本人能改。
 */
const isMine = (id: string) => !!linkOf(id) && linkOf(id)!.uid === auth.user?.uid
const isLocked = (id: string) => {
  if (!isShared.value) return false
  if (legacyShared.value) return true
  if (isMine(id)) return false
  return isOwner.value ? !!linkOf(id) : true
}
const lockReason = (id: string) => !isShared.value || !isLocked(id) ? ''
  : legacyShared.value ? '請行程擁有者先打開這趟行程一次，之後就能改名'
  : linkOf(id) ? `已連結 ${linkOf(id)!.name} 的帳號，只有本人能改名` : '只有行程擁有者能改旅伴名稱'
/** 共用行程只有擁有者能新增、刪除旅伴 */
const canManageTravelers = computed(() => !isShared.value || isOwner.value)

/** 輸入框的名字：ID → 名字；雲端同步回來時跟著更新（正在打字的那一格不動） */
const localNames = reactive<Record<string, string>>({})
watch(() => store.travelerList, (list) => {
  for (const t of list) localNames[t.id] = t.name
  for (const id of Object.keys(localNames)) if (!store.travelers.includes(id)) delete localNames[id]
}, { immediate: true, deep: true })

const renameTraveler = async (id: string) => {
  const prev = store.nameOf(id)
  const next = (localNames[id] || '').trim()
  if (isLocked(id) || !next || next === prev) { localNames[id] = prev; return }
  if (store.travelerList.some(t => t.id !== id && t.name === next)) {
    notify.add(`已經有叫「${next}」的旅伴了`, 'error', 3000)
    localNames[id] = prev
    return
  }
  // 共用行程的成員改自己的名字：只改雲端 travelerNames 裡自己那一位，等同步回來
  if (isShared.value && !isOwner.value) {
    try {
      await renameMyTraveler(tripList.activeTrip!.id, id, next)
    } catch (e) {
      console.warn('改名失敗', e)
      localNames[id] = prev
      const denied = (e as { code?: string })?.code === 'permission-denied'
      notify.add(denied ? '改名被雲端拒絕：Firestore 規則可能還沒更新到新版，請行程擁有者重新發布 firestore.rules' : '改名失敗，請稍後再試', 'error', denied ? 6000 : 3000)
    }
    return
  }
  if (!store.renameTraveler(id, next)) localNames[id] = prev
}

const saveTripInfo = () => {
  store.updateTripInfo(localTitle.value, localStartDate.value)
}

const addTraveler = () => {
  let n = store.travelers.length + 1
  while (store.travelerList.some(t => t.name === `旅伴 ${n}`)) n++
  store.addTraveler(`旅伴 ${n}`)
}

const removeTraveler = (id: string) => {
  store.removeTraveler(id)
}
</script>
