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
      <div class="space-y-2">
        <div v-for="(_, index) in localTravelers" :key="index" class="flex gap-2">
          <input 
            type="text" 
            v-model="localTravelers[index]"
            @change="saveTripInfo"
            class="flex-1 p-2 rounded-lg bg-gray-50 border border-gray-200 text-sm outline-none focus:border-jp-mustard"
            placeholder="輸入旅伴姓名"
          >
          <button @click="removeTraveler(index)" class="text-gray-400 hover:text-red-500 px-2" v-if="localTravelers.length > 1">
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
import { ref } from 'vue'
import { useTripStore } from '../../stores/trip'

const store = useTripStore()

// 本地編輯狀態：每次開啟設定（分頁重新掛載）時從 store 帶入
const localTitle = ref(store.title)
const localStartDate = ref(store.startDate)
const localTravelers = ref<string[]>([...store.travelers])

const saveTripInfo = () => {
  store.updateTripInfo(localTitle.value, localStartDate.value)
  store.updateTravelers(localTravelers.value.filter(t => t.trim() !== ''))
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
