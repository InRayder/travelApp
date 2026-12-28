<template>
  <!-- 今天頁點標題：挑一天。旅途中別天打開行程頁，預覽時直接換；最下面換別趟 -->
  <div v-if="isOpen" class="fixed inset-0 z-30" data-test="day-picker-back" @click="emit('close')"></div>
  <div v-if="isOpen" ref="box" class="absolute z-40 left-3.5 top-[50px] w-[262px] max-h-[min(66dvh,460px)] overflow-y-auto overscroll-contain rounded-[18px] bg-white border-[1.5px] border-[#EAE3D0] p-2 shadow-[0_14px_34px_rgba(60,45,0,.22)]" role="dialog" aria-label="看哪一天" data-test="day-picker" @keydown.esc="emit('close')">
    <button v-for="(d, i) in days" :key="i" type="button" class="row" :class="i === current ? 'is-on' : ''" :aria-current="i === current ? 'date' : undefined" :data-test="`day-pick-${i}`" @click="emit('pick', i)">
      <span class="flex-1 min-w-0 truncate">第 {{ i + 1 }} 天，{{ dateText(d.dateStr) }}</span>
      <span class="text-[13px] font-normal" :class="i === current ? '' : 'text-[#6A645A]'">{{ i !== current ? preview ? '' : '看行程' : preview ? '正在看' : '今天' }}</span>
    </button>
    <button type="button" class="row mt-1 border-t border-[#EAE3D0] !rounded-t-none" data-test="day-pick-trips" @click="emit('trips')"><font-awesome-icon icon="fa-solid fa-suitcase" class="mr-2 text-[#6A645A]" />換一趟旅行</button>
  </div>
</template>

<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import type { Day } from '../../stores/types'
import { dateText } from '../../utils/dayLabel'

const props = defineProps<{ isOpen: boolean; days: Day[]; current: number; preview: boolean }>()
const emit = defineEmits<{ close: []; pick: [day: number]; trips: [] }>()
const box = ref<HTMLElement | null>(null)
// 天數多的時候，打開就看得到現在這一天
watch(() => props.isOpen, async open => {
  if (!open) return
  await nextTick()
  const on = box.value?.querySelector<HTMLElement>('[aria-current]')
  on?.scrollIntoView?.({ block: 'nearest' })
  on?.focus?.({ preventScroll: true })
})
</script>

<style scoped>
.row { width: 100%; min-height: 44px; padding: 0 14px; border-radius: 12px; display: flex; align-items: center; text-align: left; font-size: 15px; font-weight: 700; }
.row.is-on { background: #2E2C29; color: #FFFDF6; }
</style>
