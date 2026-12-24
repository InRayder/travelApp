<template>
  <!-- 地點類型的手繪圖示 -->
  <svg viewBox="0 0 48 48" aria-hidden="true" class="shrink-0" v-html="art"></svg>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { ICON_ARTS } from '../../data/placeIcons'
import type { PlaceKind } from '../../data/placeKinds'

const props = defineProps<{ kind: PlaceKind }>()
const art = computed(() => ICON_ARTS.find(a => a.k === props.kind)?.svg || '')
</script>
