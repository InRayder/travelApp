<template>
  <!-- 東西放哪：拿到之前，一直放在今天頁最上面 -->
  <div v-if="parked.list.length || parked.taken" ref="box" class="flex flex-col gap-2.5 scroll-mt-16" data-test="parked">
    <section v-for="p in parked.list" :key="p.id" class="rounded-[22px] overflow-hidden text-white flex" :class="p.kind === 'car' ? 'bg-[#2F5D73]' : p.kind === 'bag' ? 'bg-[#7A4A2B]' : 'bg-[#4A5A3A]'" data-test="parked-card">
      <button v-if="p.photo" type="button" class="w-28 sm:w-40 shrink-0 self-stretch relative" aria-label="看照片" data-test="parked-photo" @click="look = p">
        <img :src="p.photo" alt="" class="absolute inset-0 w-full h-full object-cover" />
      </button>
      <div class="flex-1 min-w-0 px-4 py-3">
        <h2 class="text-[19px] leading-snug font-black break-words"><font-awesome-icon :icon="kindOfParked(p.kind).icon" class="mr-2 text-base" />{{ p.note || `${kindOfParked(p.kind).label}在這裡` }}</h2>
        <p v-if="dueText(p.due, now)" class="text-sm" :class="dueText(p.due, now)!.soon ? 'inline-block mt-1 px-2 rounded-lg bg-[#FFF1C9] text-[#7A2A10] font-black' : ''" data-test="parked-due">{{ dueText(p.due, now)!.text }}</p>
        <p v-if="!p.pos" class="text-sm">沒抓到位置，看照片和文字找</p>
        <p v-else-if="p.pos.acc > 60" class="text-sm">位置可能差 {{ p.pos.acc }} 公尺</p>
        <div class="mt-2.5 flex flex-wrap gap-2">
          <a v-if="p.pos" :href="backUrl(p.pos)" target="_blank" rel="noopener" class="flex-1 whitespace-nowrap min-h-11 px-3 rounded-[14px] bg-[#E6B422] text-[#2E2C29] text-sm font-black flex items-center justify-center gap-1.5" data-test="parked-back"><font-awesome-icon icon="fa-solid fa-diamond-turn-right" />帶我回去</a>
          <button type="button" class="flex-1 whitespace-nowrap min-h-11 px-3 rounded-[14px] bg-white/90 text-[#2E2C29] text-sm font-bold flex items-center justify-center gap-1.5" data-test="parked-take" @click="take(p.id)"><font-awesome-icon icon="fa-solid fa-check" />拿到了</button>
        </div>
      </div>
    </section>
    <div v-if="parked.taken" class="min-h-11 pl-4 pr-1.5 rounded-[14px] bg-[#F3ECDA] flex items-center text-sm" role="status" data-test="parked-taken">
      <span class="flex-1 min-w-0 truncate">{{ kindOfParked(parked.taken.kind).label }}拿到了，收起來了</span>
      <button type="button" class="h-11 px-3 font-black text-[#7A5A00]" data-test="parked-undo" @click="undo">復原</button>
    </div>

    <TodaySheet :isOpen="!!look" :title="look?.note || '照片'" @close="look = null">
      <img v-if="look?.photo" :src="look.photo" alt="放東西時拍的照片" class="w-full rounded-2xl" />
    </TodaySheet>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { parked, takeParked, undoTake, type Parked } from '../../services/parked'
import { useNotificationStore } from '../../stores/notification'
import { backUrl, dueText, kindOfParked } from '../../utils/parked'
import TodaySheet from '../today/TodaySheet.vue'

defineProps<{ now: Date }>()
const look = ref<Parked | null>(null)
const box = ref<HTMLElement | null>(null)
// 在頁面下面記的，記好就捲上來看
watch(() => parked.list.length, (n, old) => { if (n > old) box.value?.scrollIntoView?.({ block: 'start', behavior: 'smooth' }) }, { flush: 'post' })
const failed = () => useNotificationStore().add('沒有存起來，再試一次', 'error')
const take = (id: string) => takeParked(id).catch(failed)
const undo = () => undoTake().catch(failed)
// 離開今天頁就不用再復原了
onBeforeUnmount(() => { parked.taken = null })
</script>
