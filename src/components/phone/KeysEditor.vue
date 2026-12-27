<template>
  <!-- 手機下面按得到的八格一起排：阿琵打開的五個動作，和底部選單的三頁。先點上面的位置，再點下面要放的 -->
  <div data-test="keys-editor">
    <div class="sticky top-0 z-10 rounded-[20px] bg-[#2E2C29] text-white px-1 pt-[52px] pb-1.5 shadow-[0_8px_16px_rgba(46,44,41,.18)]">
      <div class="grid grid-cols-5 gap-1">
        <button v-for="(id, i) in slots" :key="i" type="button" class="min-w-0 flex flex-col items-center gap-1.5 text-[13px] font-bold" :aria-pressed="isAt('fan', i)"
          :style="{ transform: `translateY(-${[0, 26, 38, 26, 0][i]}px)` }" :aria-label="`阿琵第 ${i + 1} 格，${actionOf(id)?.label || '空的'}`" :data-test="`quick-slot-${i}`" @click="at = { on: 'fan', i }">
          <span class="w-[52px] h-[52px] rounded-full grid place-items-center text-xl text-[#2E2C29]" :class="isAt('fan', i) ? 'bg-[#E6B422] outline-3 outline-offset-3 outline-[#E6B422]' : 'bg-white'"><font-awesome-icon :icon="actionOf(id)?.icon || 'fa-solid fa-plus'" /></span>
          <span class="max-w-full truncate">{{ actionOf(id)?.label || '空的' }}</span>
        </button>
      </div>
      <div class="mt-1 grid grid-cols-5 gap-1 border-t border-white/15 pt-1.5">
        <template v-for="i in [0, 1, 2]" :key="i">
          <span v-if="i === 2" class="grid place-items-center" aria-hidden="true"><span class="relative block w-11 h-11 rounded-full overflow-hidden bg-[#E6B422]"><NavAvatar v-if="homeBack === 'weather'" /><template v-else><svg v-if="backdrop" viewBox="41 0 280 280" class="absolute inset-0 w-full h-full" v-html="backdrop"></svg><svg :viewBox="doll ? '24 -10 154 154' : '30 4 140 140'" class="relative w-full h-full" v-html="doll || AP_SITTING"></svg></template></span></span>
          <button type="button" class="min-w-0 h-14 rounded-2xl flex flex-col items-center justify-center gap-1 text-[13px] font-bold" :class="isAt('bar', i) ? 'bg-[#E6B422] text-[#2E2C29]' : ''"
            :aria-pressed="isAt('bar', i)" :aria-label="`底部選單第 ${i + 1} 格，${bar[i]?.label || '空的'}`" :data-test="`bar-slot-${i}`" @click="at = { on: 'bar', i }">
            <font-awesome-icon :icon="bar[i]?.icon || 'fa-solid fa-plus'" class="text-lg" /><span class="max-w-full truncate">{{ bar[i]?.label || '空的' }}</span>
          </button>
        </template>
        <span class="h-14 flex flex-col items-center justify-center gap-1 text-[13px] text-[#B5AD99]"><font-awesome-icon icon="fa-solid fa-ellipsis" class="text-lg" />更多</span>
      </div>
    </div>

    <p class="mt-3 text-sm text-[#6A645A]" aria-live="polite">{{ at.on === 'fan' ? `阿琵的第 ${at.i + 1} 格要放什麼？` : `底部選單的第 ${at.i + 1} 格要放哪一頁？` }}</p>
    <section v-for="g in groups" :key="g.title" class="mt-3">
      <h3 class="text-[15px] font-black">{{ g.title }}</h3>
      <div class="mt-1 grid grid-cols-4 gap-1">
        <button v-for="a in g.list" :key="a.id" type="button" class="min-w-0 min-h-[76px] flex flex-col items-center justify-center gap-1.5 text-[13px] font-bold" :aria-pressed="used.includes(a.id)" :data-test="`quick-put-${a.id}`" @click="put(a.id)">
          <span class="w-11 h-11 rounded-[14px] grid place-items-center text-lg" :class="used.includes(a.id) ? 'bg-[#E6B422]' : 'bg-[#F3ECDA]'" :style="!used.includes(a.id) && a.color ? { background: a.color } : undefined"><font-awesome-icon :icon="a.icon" /></span>
          <span class="max-w-full truncate">{{ a.label }}</span>
        </button>
        <button v-if="g.title === '動作'" type="button" class="min-h-[76px] flex flex-col items-center justify-center gap-1.5 text-[13px] font-bold" data-test="quick-put-none" @click="put('')">
          <span class="w-11 h-11 rounded-[14px] grid place-items-center text-lg bg-[#F3ECDA]"><font-awesome-icon icon="fa-solid fa-xmark" /></span>空著
        </button>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useAiAvailable } from '../../composables/useAiAvailable'
import { buzz } from '../../composables/usePhone'
import { BAR_SIZE } from '../../data/menuItems'
import { menuPrefs, saveMenu } from '../../services/menu'
import { quickPrefs, saveQuick, slotsNow } from '../../services/quick'
import { useTripStore } from '../../stores/trip'
import { menuLayout, putBar } from '../../utils/menuPrefs'
import { putSlot, quickChoices } from '../../utils/quickPrefs'
import NavAvatar from '../tablet/NavAvatar.vue'
import { homeBack } from '../../services/homeBack'
import { useHomeApei } from '../../composables/useHomeApei'
import { AP_SITTING } from '../mascot/apei'

interface Choice { id: string; label: string; icon: string; color?: string }

const store = useTripStore()
const { doll, backdrop } = useHomeApei()
const ai = useAiAvailable()
const at = ref<{ on: 'fan' | 'bar'; i: number }>({ on: 'fan', i: 0 })
const isAt = (on: 'fan' | 'bar', i: number) => at.value.on === on && at.value.i === i

const slots = computed(() => slotsNow(ai.value))
const actions = computed(() => quickChoices(menuPrefs.value, { ai: ai.value, tripId: store.id }))
const actionOf = (id: string) => actions.value.flatMap(g => g.list).find(a => a.id === id)
/** 收起來的也能直接放到底部選單 */
const pages = computed(() => menuLayout({ ...menuPrefs.value, more: [...menuPrefs.value.more, ...menuPrefs.value.off], off: [] }, { ai: ai.value, tripId: store.id }))
const bar = computed(() => pages.value.bar.slice(0, BAR_SIZE.phone))
const used = computed(() => at.value.on === 'fan' ? slots.value : bar.value.map(i => i.id))

const groups = computed<{ title: string; list: Choice[] }[]>(() => {
  if (at.value.on === 'fan') return actions.value.map(g => ({ title: g.title, list: g.list.map(a => ({ ...a, color: a.item?.color })) }))
  const p = pages.value, all = [...p.bar, ...p.trip, ...p.added, ...p.mine]
  return ([['這趟旅行', 'trip'], ['我加的', 'added'], ['我的', 'mine']] as const).map(([title, g]) => ({ title, list: all.filter(i => i.group === g) })).filter(g => g.list.length)
})

function put(id: string) {
  if (at.value.on === 'fan') saveQuick({ slots: putSlot(quickPrefs.value.slots.length ? quickPrefs.value.slots : slots.value, at.value.i, id) })
  else saveMenu(putBar(menuPrefs.value, bar.value.map(i => i.id), at.value.i, id))
  buzz()
}
</script>
