<template>
  <!-- 一張一張投：App 裡和不登入的投票頁共用。投完想去的不只一個，再問最想去哪個 -->
  <div class="fixed inset-0 flex justify-center bg-[#2E2C29] text-white" :style="{ zIndex }" role="dialog" aria-modal="true" aria-label="一張一張投票" data-test="vote-deck" @keydown.esc="emit('close')">
    <div ref="panel" tabindex="-1" class="relative w-full max-w-[520px] h-full overflow-hidden outline-none">
      <template v-if="!starring && card">
        <span class="absolute inset-0 bg-gradient-to-br" :class="card.color || 'from-[#7FA99B] to-[#3F6472]'" aria-hidden="true">
          <span v-if="card.image" class="absolute inset-0 bg-cover bg-center" :style="{ backgroundImage: cssImage(card.image) }"></span>
          <span v-else class="absolute inset-x-0 top-0 h-[52%] grid place-items-center text-[110px]"><font-awesome-icon :icon="card.icon || 'fa-solid fa-location-dot'" /></span>
        </span>
        <div class="absolute inset-x-3 top-[max(12px,env(safe-area-inset-top))] z-10 flex items-center gap-2.5">
          <button type="button" class="w-12 h-12 shrink-0 rounded-2xl bg-[#2E2C29] text-lg" :aria-label="at ? '上一個' : '關閉'" data-test="deck-back" @click="back"><font-awesome-icon :icon="at ? 'fa-solid fa-arrow-left' : 'fa-solid fa-xmark'" /></button>
          <span class="flex-1 flex gap-1" role="img" :aria-label="`第 ${at + 1} 個，共 ${cards.length} 個`"><i v-for="(c, i) in cards" :key="c.id" class="flex-1 h-1.5 rounded-full" :class="i <= at ? 'bg-white' : 'bg-[#2E2C29]/50'"></i></span>
          <button v-if="at" type="button" class="w-12 h-12 shrink-0 rounded-2xl bg-[#2E2C29] text-lg" aria-label="關閉" data-test="deck-close" @click="emit('close')"><font-awesome-icon icon="fa-solid fa-xmark" /></button>
        </div>
        <div class="absolute inset-x-0 bottom-0 max-h-[78%] flex flex-col px-4 pt-24 pb-[max(18px,env(safe-area-inset-bottom))] bg-gradient-to-t from-[#1d1a17] via-[#1d1a17]/90 to-transparent">
          <div class="min-h-0 overflow-y-auto no-scrollbar">
            <h2 class="text-[32px] leading-tight font-black break-words" data-test="deck-name">{{ card.name }}</h2>
            <p v-if="card.where && card.where !== card.name" class="text-[15px] text-white/85">{{ card.where }}</p>
            <p v-if="card.desc" class="mt-1 text-[17px] font-bold line-clamp-3">{{ card.desc }}</p>
            <template v-if="card.highlights.length || card.tips">
              <button type="button" class="min-h-11 text-[15px] font-bold underline" :aria-expanded="more" data-test="deck-more" @click="more = !more">{{ more ? '收起來' : '多看一點' }}</button>
              <div v-if="more" class="mb-2 rounded-2xl bg-white/12 px-4 py-3 text-[15px]" data-test="deck-info">
                <p v-for="(h, i) in card.highlights" :key="i" class="py-1 break-words">・{{ h }}</p>
                <p v-if="card.tips" class="pt-2 whitespace-pre-line break-words">{{ card.tips }}</p>
              </div>
            </template>
          </div>
          <p class="min-h-[26px] my-2 text-[15px]" data-test="deck-say">{{ say(card) }}</p>
          <PickButtons big :mine="picks[card.id] || null" @pick="p => pick(card!.id, p)" />
          <p v-if="card.image && card.credit" class="mt-2 text-[11px] text-white/70 truncate">圖：{{ card.credit }}</p>
        </div>
      </template>

      <div v-else class="h-full flex flex-col bg-[#FDFCF6] text-[#2E2C29]" data-test="vote-star">
        <header class="px-5 pt-[max(22px,env(safe-area-inset-top))] pb-2"><h2 class="text-[25px] leading-tight font-black">只能選一個的話？</h2><p class="text-[15px] text-[#625C52]">選你最想去的，挑的時候會先顧到。</p></header>
        <div class="flex-1 min-h-0 overflow-y-auto px-4 pb-3">
          <button v-for="c in liked" :key="c.id" type="button" class="mt-2 w-full min-h-[68px] p-2 flex items-center gap-3 rounded-[19px] text-left text-[17px] font-bold" :class="picks[c.id] === 'must' ? 'bg-[#FBE7A8] outline-[2.5px] outline-[#2E2C29] -outline-offset-2' : 'bg-[#F3ECDA]'" :aria-pressed="picks[c.id] === 'must'" data-test="star-pick" @click="emit('star', c.id)">
            <PlaceThumb :place="c" class="w-[54px] h-[54px] shrink-0 rounded-2xl text-xl" /><span class="flex-1 min-w-0 break-words">{{ c.name }}</span>
            <span v-if="picks[c.id] === 'must'" class="shrink-0 pr-2 text-sm"><font-awesome-icon icon="fa-solid fa-star" class="text-[#B98A00]" /> 最想去</span>
          </button>
        </div>
        <footer class="px-4 pt-2 pb-[max(18px,env(safe-area-inset-bottom))]"><button type="button" class="w-full min-h-[54px] rounded-[17px] bg-[#E6B422] text-[17px] font-black" data-test="star-done" @click="emit('done')">{{ liked.some(c => picks[c.id] === 'must') ? '投好了' : '都一樣，投好了' }}</button></footer>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { cssImage } from '../../utils/cssImage'
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { buzz } from '../../composables/usePhone'
import { useDynamicZIndex } from '../../composables/useZIndex'
import { wants, type Pick } from '../../services/ideaPool'
import type { VotePlace } from '../../services/voteLink'
import PickButtons from './PickButtons.vue'
import PlaceThumb from './PlaceThumb.vue'

export interface VoteCard extends VotePlace { color?: string; icon?: string }
const props = defineProps<{
  /** 打開時就排好，投的時候不會跳來跳去 */
  cards: VoteCard[]
  picks: Record<string, Pick>
  /** 其他人誰想去 */
  wanted: (id: string) => string[]
}>()
const emit = defineEmits<{ pick: [id: string, p: Pick]; star: [id: string]; done: []; close: [] }>()
const { zIndex } = useDynamicZIndex(ref(true))

const at = ref(0), more = ref(false), starring = ref(false), panel = ref<HTMLElement | null>(null)
const card = computed(() => props.cards[at.value])
const liked = computed(() => props.cards.filter(c => wants(props.picks[c.id])))
const say = (c: VoteCard) => { const w = props.wanted(c.id); return w.length ? `${w.join('、')}想去` : c.by ? `${c.by}提的` : '' }

let hold: ReturnType<typeof setTimeout> | undefined
function back() {
  clearTimeout(hold); hold = undefined
  more.value = false
  if (at.value) at.value--
  else emit('close')
}
function pick(id: string, p: 'love' | 'ok' | 'no') {
  // 剛按完、正要翻下一張的時候不再收，連點兩下才不會投到下一個
  if (hold) return
  buzz()
  // 原本標了最想去，再按想去不會把星星拿掉
  if (!(p === 'love' && wants(props.picks[id]))) emit('pick', id, p)
  hold = setTimeout(() => {
    hold = undefined
    more.value = false
    if (at.value < props.cards.length - 1) at.value++
    else if (liked.value.length > 1 && !liked.value.some(c => props.picks[c.id] === 'must')) starring.value = true
    else emit('done')
  }, 260)
}
onMounted(() => nextTick(() => panel.value?.focus({ preventScroll: true })))
onBeforeUnmount(() => clearTimeout(hold))
</script>
