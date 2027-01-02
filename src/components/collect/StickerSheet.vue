<template>
  <!-- 一種貼紙的細節：怎麼拿到的、同類型的全部、下一個外框還差多少 -->
  <transition name="slide-up">
    <div v-if="card" class="fixed inset-0 flex items-end sm:items-center justify-center" :style="{ zIndex }" data-test="sticker-sheet" @keydown.esc="emit('close')">
      <div class="absolute inset-0 bg-black/40" @click="emit('close')"></div>
      <div ref="box" tabindex="-1" class="relative w-full sm:max-w-md max-h-[88dvh] overflow-y-auto bg-[#FDFCF6] text-[#33312D] rounded-t-3xl sm:rounded-3xl shadow-2xl px-5 pt-5 pb-[max(24px,env(safe-area-inset-bottom))] outline-none" role="dialog" aria-modal="true" :aria-label="card.title">
        <button type="button" class="absolute right-3 top-3 z-10 w-11 h-11 rounded-full text-[#6E695F]" :class="{ 'bg-[#FDFCF6]': card.sticker && card.model }" aria-label="關閉" @click="emit('close')"><font-awesome-icon icon="fa-solid fa-times" /></button>
        <CityModel v-if="card.sticker && card.model" :name="card.model" class="-mx-5 -mt-5 mb-4" />
        <StickerArt :info="card.sticker || card.info" :off="!card.sticker" class="mx-auto" :class="card.sticker && card.model ? 'w-28' : 'w-44'" />
        <h3 class="mt-3 text-center text-xl font-black">{{ card.title }}</h3>
        <p class="mt-1 text-center text-sm text-[#5F5B52]" data-test="sticker-how"><b>完成條件：</b>{{ card.how }}</p>
        <p v-if="card.sticker" class="mt-3 text-center text-sm font-bold" data-test="sticker-got">
          {{ dateText(card.sticker.date) }} 拿到<template v-if="card.sticker.tripTitle">・{{ card.sticker.tripTitle }}</template>
        </p>
        <div v-if="town" class="mt-3 flex flex-col items-center">
          <button type="button" class="h-12 px-6 rounded-2xl bg-[#E6B422] text-[#2E2C29] font-black" data-test="sticker-replay" @click="again"><font-awesome-icon icon="fa-solid fa-play" class="mr-2" />重播抵達動畫</button>
          <button v-if="shot" type="button" class="h-11 px-3 text-sm text-[#6E695F]" data-test="sticker-photo-drop" @click="forget">{{ sure ? '再按一次，刪掉抵達的照片' : '刪掉抵達的照片' }}</button>
        </div>
        <div v-if="card.goal" class="mt-4">
          <div class="flex justify-between text-sm"><span>{{ card.sticker ? '目前累計' : '進度' }}</span><b class="tabular-nums">{{ Math.floor(card.have || 0).toLocaleString() }}{{ card.sticker ? '' : ` / ${card.goal.toLocaleString()}` }} {{ card.unit }}</b></div>
          <div v-if="!card.sticker" class="mt-1.5 h-2.5 rounded-full bg-[#EDE6D3] overflow-hidden"><div class="h-full rounded-full bg-[#E6B422]" :style="{ width: `${Math.min(100, (card.have || 0) / card.goal * 100)}%` }"></div></div>
        </div>

        <section v-if="card.all && card.all.length > 1" class="mt-5" data-test="sticker-all">
          <h4 class="text-sm font-black">全部 {{ card.all.length }} 張 <span class="font-normal text-[#6E695F]">點一張，擺在外面</span></h4>
          <div class="mt-2 grid grid-cols-3 gap-2" role="radiogroup" aria-label="要擺在外面的貼紙">
            <button v-for="s in card.all.slice(0, limit)" :key="s.key" type="button" role="radio" :aria-checked="s.key === card.sticker?.key" :aria-label="s.name" class="relative rounded-2xl border-2 p-1.5" :class="s.key === card.sticker?.key ? 'border-[#B98A0C] bg-[#FFF6D8]' : 'border-transparent bg-white'" data-test="sticker-option" @click="emit('pick', s.key)">
              <StickerArt :info="s" />
              <span v-if="s.key === card.sticker?.key" class="absolute right-1.5 top-1.5 w-6 h-6 rounded-full bg-[#B98A0C] text-white text-xs flex items-center justify-center" aria-hidden="true"><font-awesome-icon icon="fa-solid fa-check" /></span>
            </button>
          </div>
          <button v-if="card.all.length > limit" type="button" class="mt-1 w-full h-11 text-sm font-bold text-[#8A6A06]" @click="limit = 9999">再看 {{ card.all.length - limit }} 張</button>
        </section>

        <section class="mt-5" data-test="sticker-levels">
          <h4 class="text-sm font-black">外框 <span class="font-normal text-[#6E695F]">{{ next }}</span></h4>
          <ol class="mt-2 grid grid-cols-4 gap-1.5 text-center text-xs text-[#6E695F]">
            <li v-for="l in STICKER_LEVELS" :key="l.lv" :class="{ 'font-bold text-[#33312D]': l.lv === level }"><StickerArt :info="{ ...(card.sticker || card.info), lv: l.lv }" :class="{ 'opacity-55': l.lv > level }" class="mb-1" />{{ l.name }}<span class="block">{{ l.from }} {{ card.countUnit }}</span></li>
          </ol>
        </section>

        <section v-if="card.places?.length" class="mt-5">
          <h4 class="text-sm font-black">去過的地方 <span class="font-normal text-[#6E695F]">{{ card.places.length }} 個</span></h4>
          <ul class="mt-1.5 rounded-2xl bg-white border border-[#EDE6D3] divide-y divide-[#F1EBDB]">
            <li v-for="p in card.places.slice(0, limit)" :key="p.name" class="px-3.5 py-2.5">
              <span class="block text-sm font-bold">{{ p.name }}</span>
              <span class="block text-xs text-[#6E695F]">{{ dateText(p.date) }}・{{ p.tripTitle }}</span>
            </li>
          </ul>
          <button v-if="card.places.length > limit" type="button" class="mt-1 w-full h-11 text-sm font-bold text-[#8A6A06]" @click="limit = 9999">再看 {{ card.places.length - limit }} 個</button>
        </section>
        <p v-if="card.sticker" class="mt-4 text-center text-xs text-[#6E695F]">可以貼在旅行手札：「貼紙」裡的「收集到的」。</p>
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useDynamicZIndex } from '../../composables/useZIndex'
import { STICKER_LEVELS, stickerLevel, type StickerInfo } from '../../utils/badge'
import type { CollectedPlace, Sticker } from '../../utils/collection'
import { deleteShot, replay, shotOf } from '../../services/arrive'
import { unlock } from '../arrive/sound'
import { townOf } from '../../utils/weatherTown'
import CityModel from '../city/CityModel.vue'
import StickerArt from './StickerArt.vue'

export interface StickerCard {
  /** 換了一種才捲回最上面 */
  id: string
  title: string
  /** 怎麼拿到 */
  how: string
  /** 還沒拿到時的樣子 */
  info: StickerInfo
  sticker: Sticker | null
  /** 有立體模型的城市，拿到貼紙才看得到 */
  model?: string
  /** 同類型的全部貼紙 */
  all?: Sticker[]
  places?: CollectedPlace[]
  /** 外框看這個數量 */
  count: number
  countUnit: string
  have?: number
  goal?: number
  unit?: string
}
const props = defineProps<{ card: StickerCard | null }>()
const emit = defineEmits<{ (e: 'close'): void; (e: 'pick', key: string): void }>()
const { zIndex } = useDynamicZIndex(computed(() => !!props.card))
const box = ref<HTMLElement | null>(null), limit = ref(9)
const level = computed(() => stickerLevel(props.card?.count || 0))
const next = computed(() => {
  const c = props.card, l = STICKER_LEVELS[level.value]
  return !c ? '' : !level.value ? '次數越多，外框越高級' : l ? `再 ${l.from - c.count} ${c.countUnit}換成${l.name}` : '已經是最高級'
})
watch(() => props.card?.id, async id => { limit.value = 9; sure.value = false; if (id) { await nextTick(); box.value?.focus({ preventScroll: true }) } })
/** 去過的城市可以重播；縣市沒有牌子上的地形資料，先不放 */
const town = computed(() => { const c = props.card, [type, country, name] = c?.sticker ? c.id.split(':') : []; return type === 'city' ? townOf({ name, country }) : null })
const shot = computed(() => props.card && shotOf(props.card.id)), sure = ref(false)
function again() { unlock(); if (town.value) void replay(town.value) }
function forget() {
  if (sure.value && props.card) void deleteShot(props.card.id)
  sure.value = !sure.value
}
const dateText = (iso: string) => (iso ? `${Number(iso.slice(0, 4))}/${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}` : '')
</script>
