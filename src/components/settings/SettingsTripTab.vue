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

      <label class="block text-xs font-bold text-gray-500">開始日期</label>
      <input 
        type="date" 
        v-model="localStartDate" 
        @change="saveTripInfo"
        class="w-full p-2 rounded-lg bg-gray-50 border border-gray-200 text-sm outline-none focus:border-jp-mustard"
      >

      <label class="block text-xs font-bold text-gray-500">旅伴設定</label>
      <p v-if="isShared" class="text-[11px] leading-relaxed text-gray-500">
        先把同行的人都加進來，旅伴用邀請連結加入時可以選「我是哪一位」，記帳就會預設是他付的錢。
      </p>
      <div class="space-y-2">
        <div v-for="(_, index) in localTravelers" :key="index" class="flex gap-2 items-center" data-test="traveler-row">
          <div class="flex-1 min-w-0 relative">
            <input 
              type="text" 
              v-model="localTravelers[index]"
              @change="renameTraveler(index)"
              :readonly="isLocked(index)"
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
            v-if="localTravelers.length > 1"
            @click="removeTraveler(index)"
            class="text-gray-400 hover:text-red-500 px-2 disabled:opacity-30 disabled:hover:text-gray-400"
            :disabled="!!linkOf(index)"
            :title="linkOf(index) ? '這位旅伴已連結帳號，請先在「成員與邀請」取消連結' : '刪除旅伴'"
            aria-label="刪除旅伴"
          >
            <font-awesome-icon icon="fa-solid fa-trash" />
          </button>
        </div>
        <button @click="addTraveler" class="text-xs text-jp-dark font-bold hover:underline flex items-center gap-1">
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
import { setMemberTraveler } from '../../services/members'

const store = useTripStore()
const tripList = useTripListStore()
const auth = useAuthStore()
const { members, byTraveler } = useTravelerLinks()
const isShared = computed(() => members.value.length > 0)
const isOwner = computed(() => tripList.activeTrip?.role === 'owner')

// 本地編輯狀態：每次開啟設定（分頁重新掛載）時從 store 帶入
const localTitle = ref(store.title)
const localStartDate = ref(store.startDate)
const localTravelers = ref<string[]>([...store.travelers])

/** 輸入框改名前的名字（用來找出連結的帳號） */
const savedTravelers = ref<string[]>([...store.travelers])
const linkOf = (index: number) => byTraveler.value[savedTravelers.value[index] ?? '']
/** 已連結帳號的旅伴只有擁有者能改名（改名時一起更新連結） */
const isLocked = (index: number) => !!linkOf(index) && !isOwner.value

const renameTraveler = async (index: number) => {
  const linked = linkOf(index)
  const next = localTravelers.value[index].trim()
  saveTripInfo()
  if (linked && next && tripList.activeTrip?.cloud) {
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
