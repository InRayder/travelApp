<template>
  <!-- 排順路：先看新的順序和時間，按了才套用 -->
  <transition name="slide-up">
    <div v-if="plan" class="fixed inset-0 flex items-end sm:items-center justify-center" :style="{ zIndex }" role="dialog" aria-modal="true" aria-labelledby="order-title" data-test="order-modal">
      <div class="absolute inset-0 bg-black/40" @click="close"></div>
      <div class="relative w-full sm:max-w-lg max-h-[92dvh] bg-[#FDFCF6] text-[#33312D] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        <header class="pl-5 pr-3 pt-5 pb-3 flex items-start gap-3 shrink-0">
          <div class="flex-1 min-w-0">
            <h3 id="order-title" class="text-lg font-black leading-tight">Day {{ orderBox.day + 1 }} 排順路</h3>
            <p class="mt-1 text-sm text-[#55504A]">少繞約 <b class="text-[#4F6234]">{{ kmText(plan.savedKm) }}</b>，用直線距離估的</p>
          </div>
          <button type="button" class="w-11 h-11 -mt-2 text-gray-500" aria-label="關閉" @click="close"><font-awesome-icon icon="fa-solid fa-times" /></button>
        </header>

        <ol class="flex-1 overflow-y-auto mx-5 rounded-2xl bg-white border border-[#EDE6D3] divide-y divide-[#F1ECDD]">
          <li v-for="e in plan.events" :key="e.id" class="flex items-baseline gap-3 px-4 py-3" :class="plan.moved.has(e.id!) ? 'bg-[#EEF3E6]' : ''" :data-test="`order-row-${e.id}`">
            <span class="w-12 shrink-0 font-bold tabular-nums">{{ time(e.time) }}</span>
            <span class="flex-1 min-w-0">
              <span class="block font-bold break-words">{{ e.title }}</span>
              <span v-if="was.get(e.id!) !== e.time" class="block text-[13px] text-[#55504A] tabular-nums">原本 {{ time(was.get(e.id!) || '') }}</span>
            </span>
            <span v-if="plan.locked.has(e.id!)" class="shrink-0 text-[13px] text-[#6E695F]">{{ plan.locked.get(e.id!) }}，不動</span>
          </li>
        </ol>

        <p class="px-5 pt-3 text-[13px] text-[#55504A] shrink-0">{{ plan.cleared ? `有 ${plan.cleared} 站換了出發的地方，原本的交通會清掉，要重新查。` : '' }}套用後看一下營業時間。</p>
        <footer class="px-5 pt-3 shrink-0 flex gap-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button type="button" class="h-12 px-5 rounded-xl border border-[#DCD4BF] bg-white font-bold" @click="close">先不要</button>
          <button type="button" class="flex-1 h-12 rounded-xl bg-[#E6B422] text-[#2E2C29] font-black" data-test="order-apply" @click="use">用這個順序</button>
        </footer>
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { displayPrefs } from '../../services/displayPrefs'
import { computed, onBeforeUnmount } from 'vue'
import { orderBox, useRouteOrder } from '../../composables/useRouteOrder'
import { useDynamicZIndex } from '../../composables/useZIndex'
import { useTripStore } from '../../stores/trip'
import { kmText } from '../../utils/routeOrder'
import { formatTime } from '../../utils/time'

const store = useTripStore()
const { plans, apply } = useRouteOrder()
/** 看到一半旅伴改了行程，這裡會跟著重算；沒有更順的就自己關掉 */
const plan = computed(() => plans.value[orderBox.day] || null)
const { zIndex } = useDynamicZIndex(computed(() => !!plan.value))
const was = computed(() => new Map(store.days[orderBox.day]?.events.map(e => [e.id!, e.time])))
const time = (t: string) => formatTime(t, displayPrefs.timeFormat)

const close = () => { orderBox.day = -1 }
function use() {
  if (plan.value && apply(orderBox.day, plan.value)) close()
}
onBeforeUnmount(close)
</script>
