<template>
  <!-- 票券的官網；沒填就改成搜尋官網，每張票券都有地方可以核對 -->
  <a :href="link.url" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-[#F4F0E4] text-xs font-bold text-[#33312D] max-w-full min-w-0" data-test="pass-site-link" @click.stop>
    <font-awesome-icon :icon="link.official ? 'fa-solid fa-link' : 'fa-solid fa-magnifying-glass'" class="shrink-0 text-[#8A8478]" />
    <span class="truncate">{{ link.label }}</span>
  </a>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { passSite } from '../../utils/passCalc'

const props = defineProps<{ pass: { name: string; source?: string } }>()
const link = computed(() => passSite(props.pass))
</script>
