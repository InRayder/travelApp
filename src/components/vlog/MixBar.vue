<template>
  <div>
    <div class="flex h-3 rounded-full overflow-hidden">
      <div v-for="p in parts" :key="p.k" :style="{ flex: mix[p.k], background: p.color }"></div>
    </div>
    <div class="flex justify-between text-[10px] text-zinc-500 mt-1">
      <span v-for="p in parts" :key="p.k">{{ p.dot }} {{ p.label }} {{ mix[p.k] }}%</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { FeelDef } from '../../data/vlog/feelings'

defineProps<{ mix: FeelDef['mix'] }>()
const parts = [
  { k: 'wide', label: '遠景', color: '#0ea5e9', dot: '🔵' },
  { k: 'mid', label: '中景', color: '#10b981', dot: '🟢' },
  { k: 'close', label: '近景', color: '#f59e0b', dot: '🟠' },
  { k: 'sound', label: '聲音', color: '#6366f1', dot: '🟣' },
] as const
</script>
