<template>
  <!-- 翻卡：一個地方佔滿畫面，往上滑換下一個，往左滑看必做和注意事項，順手投票 -->
  <div v-if="isOpen" class="fixed inset-0 bg-[#2E2C29] text-white" :style="{ zIndex }" role="dialog" aria-modal="true" aria-label="一張一張看，順手投票" data-test="guide-deck" @keydown.esc="emit('close')">
    <div ref="deck" class="h-full overflow-y-auto overscroll-contain no-scrollbar snap-y snap-mandatory" tabindex="-1">
      <article v-for="g in cards" :key="g.key" class="relative h-full snap-start snap-always overflow-hidden" data-test="deck-card">
        <div class="h-full flex overflow-x-auto no-scrollbar snap-x snap-mandatory overscroll-x-contain" @scroll.passive="onPage($event, g.key)">
          <section class="pg">
            <GuideThumb :guide="g.guide" class="h-full text-[120px]" />
            <div class="absolute inset-x-0 bottom-0 pl-5 pr-24 pt-32 pb-10 bg-gradient-to-t from-black/85 via-black/55 to-transparent">
              <h2 class="text-[34px] leading-tight font-black break-words">{{ g.key }}</h2>
              <p class="mt-1 text-[15px]">{{ [g.guide.location?.name, nearText(g.near, store.days)].filter(Boolean).join('・') }}</p>
              <p v-if="keyLine(g.guide)" class="mt-2 text-xl font-bold line-clamp-3">{{ keyLine(g.guide) }}</p>
              <VoterFaces :poolId="g.poolId" class="mt-3" />
            </div>
          </section>
          <section v-if="g.guide.highlights?.length" class="pg is-text">
            <h3>{{ g.key }}必做</h3>
            <p v-for="(h, i) in g.guide.highlights" :key="i" class="py-2.5 border-b-[1.5px] border-[#EAE3D0]"><b class="block">{{ splitPoint(h)[0] }}</b><span v-if="splitPoint(h)[1]" class="block text-[15px] text-[#55504A]">{{ splitPoint(h)[1] }}</span></p>
          </section>
          <section v-if="g.guide.tips" class="pg is-text">
            <h3>去之前要知道</h3>
            <p v-for="(t, i) in tipLines(g.guide.tips)" :key="i" class="py-2.5 border-b-[1.5px] border-[#EAE3D0]">{{ t }}</p>
          </section>
        </div>
        <div v-if="pagesOf(g) > 1" class="absolute left-5 bottom-4 flex gap-1.5 pointer-events-none" aria-hidden="true"><i v-for="n in pagesOf(g)" :key="n" class="h-1.5 rounded-full transition-all" :class="(page[g.key] || 0) === n - 1 ? 'w-6 bg-[#E6B422]' : 'w-1.5 bg-[#A89F8A]'"></i></div>
        <div class="absolute right-2.5 bottom-5 flex flex-col gap-2">
          <button type="button" class="act" :class="mine(g) === 'love' ? 'bg-[#FDE2E4] text-[#A32A3B]' : 'bg-white text-[#2E2C29]'" :aria-pressed="mine(g) === 'love'" data-test="deck-love" @click="pick(g, 'love')"><font-awesome-icon icon="fa-solid fa-heart" />想去</button>
          <button type="button" class="act" :class="mine(g) === 'must' ? 'bg-[#FFE08A] text-[#2E2C29]' : 'bg-white text-[#2E2C29]'" :aria-pressed="mine(g) === 'must'" data-test="deck-must" @click="pick(g, 'must')"><font-awesome-icon icon="fa-solid fa-star" />一定要</button>
          <span v-if="g.stops.length" class="act bg-[#DDEBD8] text-[#2F6B33]"><font-awesome-icon icon="fa-solid fa-calendar-check" />排好了</span>
          <button v-else-if="store.canEditTrip" type="button" class="act bg-white text-[#2E2C29]" data-test="deck-put" @click="putting = g.key"><font-awesome-icon icon="fa-solid fa-calendar-plus" />排進去</button>
          <button type="button" class="act bg-white text-[#2E2C29]" aria-label="下一個地方" data-test="deck-next" @click="next(g.key)"><font-awesome-icon icon="fa-solid fa-chevron-down" />下一個</button>
        </div>
      </article>
      <article class="h-full snap-start snap-always flex flex-col items-center justify-center gap-4 px-8 text-center" data-test="deck-end">
        <p class="text-[28px] font-black">都看完了</p>
        <p>{{ left ? `還有 ${left} 個沒投票，往下滑可以回去看` : '每個地方你都投過了' }}</p>
        <button type="button" class="h-[52px] px-8 rounded-2xl bg-[#E6B422] text-[#2E2C29] font-black" @click="emit('close')">回清單</button>
      </article>
    </div>
    <button type="button" class="absolute right-2.5 top-[max(10px,env(safe-area-inset-top))] w-[52px] h-[52px] rounded-2xl bg-[#2E2C29] text-lg" aria-label="關閉" data-test="deck-close" @click="emit('close')"><font-awesome-icon icon="fa-solid fa-xmark" /></button>
    <PutSheet :guideKey="putting" @close="putting = ''" @done="arranged" />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, reactive, ref, toRef, watch } from 'vue'
import { useGuidePlan, type GuideItem } from '../../../composables/useGuidePlan'
import { buzz } from '../../../composables/usePhone'
import { useDynamicZIndex } from '../../../composables/useZIndex'
import { tallyOf, type Pick } from '../../../services/ideaPool'
import { keyLine, nearText, splitPoint, tipLines } from '../../../utils/guidePlan'
import { useVote } from '../../pool/useVote'
import GuideThumb from './GuideThumb.vue'
import PutSheet from './PutSheet.vue'
import VoterFaces from './VoterFaces.vue'

const props = defineProps<{ isOpen: boolean }>()
const emit = defineEmits<{ close: [] }>()
const { zIndex } = useDynamicZIndex(toRef(props, 'isOpen'))
const { store, todo, itemOf } = useGuidePlan()
const vote = useVote()
const deck = ref<HTMLElement | null>(null)
const page = reactive<Record<string, number>>({})
const putting = ref('')

const mine = (g: GuideItem) => tallyOf(g.poolId).mine
// 打開時排好順序就不動，不然一投票卡片會跳走
const order = ref<string[]>([])
const cards = computed(() => order.value.map(itemOf).filter((g): g is GuideItem => !!g))
const left = computed(() => cards.value.filter(g => !mine(g)).length)
watch(() => props.isOpen, async open => {
  if (!open) return
  order.value = [...todo.value.filter(g => !mine(g)), ...todo.value.filter(g => mine(g))].map(g => g.key)
  for (const k in page) delete page[k]
  await nextTick()
  deck.value?.focus({ preventScroll: true })
}, { immediate: true })

const pagesOf = (g: GuideItem) => 1 + +!!g.guide.highlights?.length + +!!g.guide.tips
const onPage = (e: globalThis.Event, key: string) => { const el = e.target as HTMLElement; page[key] = Math.round(el.scrollLeft / (el.clientWidth || 1)) }
function next(key: string) {
  const i = cards.value.findIndex(g => g.key === key), el = deck.value
  el?.scrollTo?.({ top: (i + 1) * el.clientHeight, behavior: 'smooth' })
}
async function pick(g: GuideItem, p: Pick) {
  const first = !mine(g)
  buzz()
  // 第一次投才自動換下一張，改票的時候留在原地
  if (await vote(g.poolId, p) && first) setTimeout(() => next(g.key), 450)
}
const arranged = () => { const k = putting.value; setTimeout(() => next(k), 300) }
</script>

<style scoped>
.pg { position: relative; flex: 0 0 100%; height: 100%; scroll-snap-align: start; scroll-snap-stop: always; overflow-y: auto; }
.pg.is-text { padding: max(76px, calc(env(safe-area-inset-top) + 66px)) 100px 60px 20px; background: #FDFCF6; color: #2E2C29; font-size: 17px; }
.pg h3 { margin-bottom: 8px; font-size: 24px; font-weight: 900; }
.act { width: 68px; height: 62px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; border-radius: 20px; font-size: 13px; font-weight: 700; box-shadow: 0 3px 12px rgba(0, 0, 0, .25); }
.act :deep(svg) { font-size: 20px; }
</style>
