<template>
  <div class="space-y-3">
    <p class="text-xs text-[#6E695F]">填了票價和天數，就能在行程頁的「體檢 → 省錢」算划不划算；照片現場掃描用。</p>
    <template v-for="pass in store.passes" :key="pass.id">
      <PassForm v-if="editing === pass.id" :initial="pass" @save="save" @cancel="editing = null" />
      <div v-else class="flex items-center gap-3 bg-white p-2 pl-3 rounded-xl border border-[#EDE6D3]" data-test="pass-row">
        <img v-if="pass.imageUrl" :src="pass.imageUrl" alt="" class="w-10 h-10 rounded object-cover shrink-0" />
        <span v-else class="w-10 h-10 rounded bg-[#F3E7CA] text-[#8A6A00] flex items-center justify-center shrink-0"><font-awesome-icon icon="fa-solid fa-ticket" /></span>
        <div class="flex-1 min-w-0">
          <div class="text-sm font-bold truncate">{{ pass.name }}</div>
          <div class="text-xs text-[#8A8478]">{{ detail(pass) }}</div>
          <PassSiteLink :pass="pass" class="mt-1" />
        </div>
        <template v-if="store.canEditTrip">
          <button type="button" class="w-10 h-10 text-gray-400 hover:text-gray-600" :aria-label="`修改 ${pass.name}`" data-test="pass-row-edit" @click="editing = pass.id"><font-awesome-icon icon="fa-solid fa-pen" /></button>
          <button type="button" class="w-10 h-10 text-gray-400 hover:text-red-500" :aria-label="`刪除 ${pass.name}`" data-test="pass-row-remove" @click="remove(pass.id)"><font-awesome-icon icon="fa-solid fa-trash" /></button>
        </template>
      </div>
    </template>
    <div v-if="!store.passes.length" class="text-center py-4 text-gray-400 text-xs">尚無票券</div>
    <template v-if="store.canEditTrip">
      <PassForm v-if="editing === ''" @save="save" @cancel="editing = null" />
      <button v-else type="button" class="w-full h-11 rounded-xl border border-dashed border-[#D8D2C2] text-sm font-bold text-[#6E695F]" data-test="pass-row-add" @click="editing = ''">新增票券</button>
    </template>
  </div>
</template>

<script setup lang="ts">
import { alsoGone } from '../../composables/useScope'
import { ref } from 'vue'
import { useTripStore } from '../../stores/trip'
import type { TransportPass } from '../../stores/types'
import PassForm from '../savings/PassForm.vue'
import PassSiteLink from '../savings/PassSiteLink.vue'
import { useSettingsDialog } from './dialog'

const store = useTripStore()
const dialog = useSettingsDialog()

/** 正在改哪一張；空字串是新增 */
const editing = ref<string | null>(null)

const detail = (p: TransportPass) => p.price
  ? `${store.currencies[p.currency || '']?.symbol || ''}${p.price.toLocaleString()}／人・${p.flexible ? '任選' : '連續'} ${p.days || 1} 天`
  : '還沒填票價'

function save(pass: Omit<TransportPass, 'id'>) {
  if (editing.value) store.updatePass(editing.value, pass)
  else store.addPass(pass)
  editing.value = null
}

const remove = (id: string) => {
  dialog.open('刪除票券', '確定要刪除此票券嗎？有綁這張的交通段會改回單買。' + alsoGone(), () => {
    store.removePass(id)
  })
}
</script>
