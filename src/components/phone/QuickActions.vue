<template>
  <!-- 阿琵：點一下或按住打開扇形，按住滑到要的再放開也行 -->
  <Transition name="veil"><div v-if="phone.fan" class="fixed inset-0 bg-[#2E2C29]/[.86]" :style="{ zIndex: z.veil }" @click="phone.fan = false"></div></Transition>
  <div ref="fan" class="fan fixed left-1/2 w-0 h-0" :class="phone.fan ? 'is-on' : ''" :style="{ zIndex: z.fan }" :inert="!phone.fan" data-test="quick-fan">
    <template v-for="(a, i) in actions" :key="i">
      <button v-if="a" type="button" class="fan-item" :class="hot === i ? 'is-hot' : ''" :style="spot(POS[i])" :data-test="`quick-${a.id}`" @click="emit('run', a)">
        <span><font-awesome-icon :icon="a.icon" /></span><b class="max-w-[84px] truncate">{{ a.label }}</b>
      </button>
    </template>
    <button type="button" class="fan-item fan-edit" :style="spot([0, -282])" data-test="quick-custom" @click="custom"><font-awesome-icon icon="fa-solid fa-pen" class="text-xs" />自訂</button>
  </div>
  <button
    type="button" class="apei fixed left-1/2 w-[74px] h-[74px] -ml-[37px] rounded-full bg-[#E6B422] border-[5px] border-[#2E2C29] overflow-hidden"
    :style="{ zIndex: z.apei }" aria-label="阿琵的快速動作" :aria-expanded="phone.fan" data-tour="quick" data-test="quick-button"
    @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="cancel" @click="onClick" @contextmenu.prevent
  >
    <NavAvatar v-if="homeBack === 'weather'" class="absolute inset-0 pointer-events-none" />
    <template v-else>
    <svg v-if="backdrop" viewBox="41 0 280 280" class="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true" v-html="backdrop"></svg>
    <svg :viewBox="doll ? '24 -10 154 154' : '30 4 140 140'" class="relative w-[66px] h-[66px] mt-1.5 -ml-px pointer-events-none" aria-hidden="true" v-html="doll || AP_SITTING"></svg>
    </template>
  </button>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import NavAvatar from '../tablet/NavAvatar.vue'
import { homeBack } from '../../services/homeBack'
import { AP_SITTING } from '../mascot/apei'
import type { QuickAction } from '../../utils/quickPrefs'
import { useHomeApei } from '../../composables/useHomeApei'
import { settingsLayer } from '../../composables/useZIndex'
import { useTripStore } from '../../stores/trip'
import { buzz, openSheet, phone } from '../../composables/usePhone'

/** 五格，空著的是 null */
const props = defineProps<{ actions: (QuickAction | null)[] }>()
const emit = defineEmits<{ run: [a: QuickAction] }>()

const { doll, backdrop } = useHomeApei()
const store = useTripStore()
/**
 * 平常導覽列是 50。設定開著時疊在設定上面：收著的阿琵跟導覽列同一層（設定 +1），
 * 才不會蓋住「更多」（+2、+3）和跳出來的視窗；打開扇形時導覽列升到 +2（BottomNav）。
 */
const z = computed(() => {
  const s = settingsLayer.value
  if (!s) return { veil: 49, fan: 51, apei: 52 }
  return phone.fan ? { veil: s + 1, fan: s + 3, apei: s + 4 } : { veil: s + 1, fan: s + 1, apei: s + 1 }
})
/** 自訂完會回到扇形，設定先關掉 */
const custom = () => { if (store.isSettingsOpen) store.setSettingsOpen(false); openSheet('custom') }
const POS: [number, number][] = [[-140, -80], [-84, -160], [0, -196], [84, -160], [140, -80]]
const spot = ([x, y]: [number, number]) => ({ '--x': `${x}px`, '--y': `${y}px` })
/** 手指離圖示多近算選到 */
const REACH = 62

const fan = ref<HTMLElement | null>(null)
const hot = ref(-1)
let timer: ReturnType<typeof setTimeout> | undefined
let start: { x: number; y: number } | null = null
let wasOpen = false
let moved = false

function down(e: PointerEvent) {
  if (e.button) return
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  start = { x: e.clientX, y: e.clientY }
  wasOpen = phone.fan
  moved = false
  hot.value = -1
  if (!wasOpen) timer = setTimeout(() => { phone.fan = true; buzz() }, 150)
}
function move(e: PointerEvent) {
  if (!start) return
  if (!moved && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 12) {
    moved = true
    clearTimeout(timer)
    phone.fan = true
  }
  if (!moved || !fan.value) return
  const o = fan.value.getBoundingClientRect()
  let best = -1, near = REACH
  POS.forEach(([x, y], i) => {
    const d = Math.hypot(o.left + x - e.clientX, o.top + y - e.clientY)
    if (props.actions[i] && d < near) { near = d; best = i }
  })
  if (best !== hot.value) { hot.value = best; if (best >= 0) buzz(8) }
}
function up() {
  if (!start) return
  clearTimeout(timer)
  start = null
  const picked = hot.value >= 0 ? props.actions[hot.value] : null
  hot.value = -1
  if (picked) emit('run', picked)
  else phone.fan = !(moved || wasOpen)
}
function cancel() {
  clearTimeout(timer)
  start = null
  hot.value = -1
  phone.fan = false
}
/** 換到沒有底部選單的頁面時，扇形不能留著，不然回來導覽列點不動 */
onBeforeUnmount(cancel)
/** 鍵盤和螢幕報讀按的，沒有經過 pointer */
const onClick = (e: MouseEvent) => { if (!e.detail) phone.fan = !phone.fan }
</script>

<style scoped>
.apei { bottom: calc(max(10px, env(safe-area-inset-bottom)) + 14px); touch-action: none; -webkit-touch-callout: none; user-select: none; }
.apei:focus-visible { outline: 3px solid #1F6FB2; outline-offset: 2px; }
.fan { bottom: calc(max(10px, env(safe-area-inset-bottom)) + 40px); }
.fan-item {
  position: absolute; width: 84px; height: 84px; margin: -42px; display: flex; flex-direction: column; align-items: center; gap: 5px;
  color: #fff; font-size: 14px; white-space: nowrap; opacity: 0; pointer-events: none; transform: translate(0, 0) scale(.4);
  transition: transform .22s cubic-bezier(.2, 1.2, .4, 1), opacity .15s;
}
.fan-item > span { width: 58px; height: 58px; border-radius: 50%; background: #fff; color: #2E2C29; display: grid; place-items: center; font-size: 22px; transition: transform .12s; }
.is-on .fan-item { opacity: 1; pointer-events: auto; transform: translate(var(--x), var(--y)); }
.is-hot > span { background: #E6B422; transform: scale(1.22); }
.fan-edit { height: 44px; margin-top: -22px; flex-direction: row; justify-content: center; gap: 7px; font-weight: 700; border: 2px solid rgba(255, 255, 255, .6); border-radius: 99px; }
.veil-enter-active, .veil-leave-active { transition: opacity .16s; }
.veil-enter-from, .veil-leave-to { opacity: 0; }
@media (prefers-reduced-motion: reduce) { .fan-item, .fan-item > span { transition: none; } }
</style>
