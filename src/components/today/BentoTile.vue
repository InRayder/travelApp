<template>
  <!-- 便當格的一格：上面三行字，下面是會動的插圖；整格可以點。格子變寬時圖靠右、字在左 -->
  <component :is="to ? RouterLink : 'button'" ref="root" v-bind="to ? { to } : { type: 'button' }"
    class="ap-scene @container relative block w-full overflow-hidden rounded-[22px] text-left active:scale-[.97] transition-transform duration-200 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#2E2C29]"
    :class="[{ 'ap-rest': !awake, 'td-on': on }, state]" :style="{ background: bg, color: ink }">
    <svg aria-hidden="true" :viewBox="`0 0 ${long ? 600 : 290} 236`" preserveAspectRatio="xMidYMax slice"
      class="absolute right-0 bottom-0 w-full pointer-events-none overflow-visible"
      :class="long ? 'h-full' : 'h-[calc(100%-36px)] @[280px]:h-full @[280px]:w-auto @[280px]:aspect-[290/236]'" v-html="scene"></svg>
    <span class="absolute left-3.5 right-2.5 top-[11px] flex flex-col items-start leading-snug text-[13px]" :class="long ? '' : '@[280px]:max-w-[52%]'">
      <span class="max-w-full truncate" :class="badge ? 'pr-7' : ''">{{ label }}</span>
      <b class="max-w-full text-[19px] leading-tight font-black tabular-nums line-clamp-2 break-words">{{ value }}</b>
      <span class="max-w-full line-clamp-2">{{ sub }}</span>
    </span>
    <span v-if="badge" class="absolute right-2.5 top-2.5 min-w-6 h-6 px-1.5 rounded-full text-xs font-bold flex items-center justify-center tabular-nums"
      :class="badge === '+' ? 'bg-[#2E2C29] text-[#FFFDF6]' : 'bg-[#C23B3B] text-white'" aria-hidden="true">{{ badge }}</span>
  </component>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import { useOnScreen } from '../../composables/useOnScreen'
import '../mascot/mascot.css'
import './bento.css'

defineProps<{
  scene: string
  bg: string
  ink: string
  label: string
  value: string
  sub?: string
  badge?: string | number
  /** 按過了的樣子（燈轉綠、泡進溫泉…） */
  on?: boolean
  state?: string
  /** 圖本身就是長的（末班車） */
  long?: boolean
  to?: RouteLocationRaw
}>()
const root = ref<HTMLElement | { $el: HTMLElement } | null>(null)
const el = computed(() => (root.value && '$el' in root.value ? root.value.$el : root.value) as HTMLElement | null)
const awake = useOnScreen(el)
</script>
