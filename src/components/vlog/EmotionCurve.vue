<template>
  <svg v-if="points.length > 1" :viewBox="`0 0 ${W} ${H + 18}`" class="w-full" role="img" aria-label="情緒曲線">
    <defs>
      <linearGradient :id="gid"><stop offset="0" stop-color="#f43f5e" /><stop offset="1" stop-color="#8b5cf6" /></linearGradient>
    </defs>
    <path :d="path" fill="none" :stroke="`url(#${gid})`" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
    <g v-for="(p, i) in points" :key="i">
      <text :x="p.x" :y="p.y + 5" :font-size="items[i].peak ? 17 : 13" text-anchor="middle">{{ items[i].emoji }}</text>
      <text v-if="showLabels" :x="p.x" :y="H + 14" font-size="9" text-anchor="middle" fill="#71717a">{{ items[i].label }}</text>
    </g>
  </svg>
  <p v-else class="text-xs text-zinc-400 py-3 text-center">累積 2 個以上場景後會顯示情緒曲線</p>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ items: { emoji: string; level: number; label: string; peak?: boolean }[]; showLabels?: boolean }>()
const W = 340, H = 70
const gid = `ec-${Math.random().toString(36).slice(2, 8)}`
const points = computed(() => {
  const n = props.items.length
  const step = n > 1 ? (W - 24) / (n - 1) : 0
  return props.items.map((it, i) => ({ x: 12 + i * step, y: H - 10 - (Math.min(5, Math.max(1, it.level)) - 1) / 4 * (H - 26) }))
})
const path = computed(() => points.value.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' '))
</script>
