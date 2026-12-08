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

      <label class="block text-xs font-bold text-gray-500">目的地</label>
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

      <label class="block text-xs font-bold text-gray-500">開始日期</label>
      <input 
        type="date" 
        v-model="localStartDate" 
        @change="saveTripInfo"
        class="w-full p-2 rounded-lg bg-gray-50 border border-gray-200 text-sm outline-none focus:border-jp-mustard"
      >

      <label class="block text-xs font-bold text-gray-500">旅伴設定</label>
      <p v-if="isShared" class="text-[11px] leading-relaxed text-gray-500">
        先把同行的人都加進來，旅伴用邀請連結加入時可以選「我是哪一位」，記帳就會預設是他付的錢。旅伴綁定帳號後，名字只有本人能改；還沒綁定的由行程擁有者改。改名時記帳會一起更新。
      </p>
      <div class="space-y-2">
        <div v-for="(_, index) in localTravelers" :key="index" class="flex gap-2 items-center" data-test="traveler-row">
          <div class="flex-1 min-w-0 relative">
            <input 
              type="text" 
              v-model="localTravelers[index]"
              @change="renameTraveler(index)"
              :readonly="isLocked(index)"
              :title="lockReason(index)"
              class="w-full p-2 rounded-lg bg-gray-50 border border-gray-200 text-sm outline-none focus:border-jp-mustard read-only:text-gray-500"
              :class="linkOf(index) ? 'pr-28' : ''"
              placeholder="輸入旅伴姓名"
            >
            <span
              v-if="linkOf(index)"
              class="absolute right-2 top-1/2 -translate-y-1/2 max-w-[6.5rem] truncate text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#E3ECD6] text-[#3E5124]"
              :title="`已連結 ${linkOf(index)!.name} 的帳號`"
              data-test="traveler-linked"
            >
              <font-awesome-icon icon="fa-solid fa-link" class="mr-1" />{{ linkOf(index)!.uid === auth.user?.uid ? '你' : linkOf(index)!.name }}
            </span>
          </div>
          <button
            v-if="localTravelers.length > 1 && canManageTravelers"
            @click="removeTraveler(index)"
            class="text-gray-400 hover:text-red-500 px-2 disabled:opacity-30 disabled:hover:text-gray-400"
            :disabled="!!linkOf(index)"
            :title="linkOf(index) ? '這位旅伴已連結帳號，請先在「成員與邀請」取消連結' : '刪除旅伴'"
            aria-label="刪除旅伴"
          >
            <font-awesome-icon icon="fa-solid fa-trash" />
          </button>
        </div>
        <button v-if="canManageTravelers" @click="addTraveler" class="text-xs text-jp-dark font-bold hover:underline flex items-center gap-1">
          <font-awesome-icon icon="fa-solid fa-plus" /> 新增旅伴
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useTripStore } from '../../stores/trip'
import { useTripListStore } from '../../stores/tripList'
import { useAuthStore } from '../../stores/auth'
import { useTravelerLinks } from '../../composables/useTravelerLinks'
import { setMemberTraveler, renameMyTraveler } from '../../services/members'
import { useNotificationStore } from '../../stores/notification'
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
const localTravelers = ref<string[]>([...store.travelers])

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

/** 輸入框改名前的名字（用來找出連結的帳號） */
const savedTravelers = ref<string[]>([...store.travelers])
const linkOf = (index: number) => byTraveler.value[savedTravelers.value[index] ?? '']
/**
 * 共用行程的改名權限：擁有者改還沒綁定的旅伴和自己；成員只能改自己綁定的那一位。
 * 別人綁定的旅伴只有本人能改。
 */
const isMine = (index: number) => !!linkOf(index) && linkOf(index)!.uid === auth.user?.uid
const isLocked = (index: number) => {
  if (!isShared.value) return false
  if (isMine(index)) return false
  return isOwner.value ? !!linkOf(index) : true
}
const lockReason = (index: number) => !isShared.value || !isLocked(index) ? ''
  : linkOf(index) ? `已連結 ${linkOf(index)!.name} 的帳號，只有本人能改名` : '只有行程擁有者能改旅伴名稱'
/** 共用行程只有擁有者能新增、刪除旅伴 */
const canManageTravelers = computed(() => !isShared.value || isOwner.value)

const renameTraveler = async (index: number) => {
  const linked = linkOf(index)
  const prev = savedTravelers.value[index] ?? ''
  const next = localTravelers.value[index].trim()
  if (isLocked(index)) {
    localTravelers.value[index] = prev
    return
  }
  // 共用行程的成員改自己的名字：直接改雲端的旅伴名單與自己的連結，再把記帳換成新名字
  if (isShared.value && !isOwner.value && prev && next && prev !== next) {
    if (!store.canRenameTraveler(prev, next)) { localTravelers.value[index] = prev; return }
    try {
      await renameMyTraveler(tripList.activeTrip!.id, prev, next, store.travelers)
      store.renameTravelerRefs(prev, next)
      savedTravelers.value = [...localTravelers.value]
    } catch (e) {
      console.warn('改名失敗', e)
      localTravelers.value[index] = prev
      notify.add('改名失敗，請稍後再試', 'error', 3000)
    }
    return
  }
  if (prev && next && prev !== next && store.travelers.includes(prev)) {
    // 改名：記帳、收款帳號一起改成新名字；不能改（重名、沒權限）就還原
    if (!store.renameTraveler(prev, next)) {
      localTravelers.value[index] = prev
      return
    }
    localTravelers.value = [...store.travelers]
    savedTravelers.value = [...store.travelers]
  } else {
    saveTripInfo()
  }
  if (linked && next && next !== prev && tripList.activeTrip?.cloud) {
    try {
      await setMemberTraveler(tripList.activeTrip.id, linked.uid, next)
    } catch (e) {
      console.warn('更新旅伴連結失敗', e)
    }
  }
}

const saveTripInfo = () => {
  store.updateTripInfo(localTitle.value, localStartDate.value)
  store.updateTravelers(localTravelers.value.filter(t => t.trim() !== ''))
  savedTravelers.value = [...localTravelers.value]
}

const addTraveler = () => {
  localTravelers.value.push(`旅伴 ${localTravelers.value.length + 1}`)
  saveTripInfo()
}

const removeTraveler = (index: number) => {
  localTravelers.value.splice(index, 1)
  saveTripInfo()
}
</script>
