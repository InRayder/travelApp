<template>
  <!-- 行程上的類型標籤；button 時可以點，打開「這趟的地點類型」 -->
  <component
    :is="button ? 'button' : 'span'" :type="button ? 'button' : undefined"
    class="relative inline-flex items-center gap-1 shrink-0 pl-0.5 pr-2 h-6 rounded-full bg-[#FBF5E2] border border-[#EADFB8] text-[11px] font-bold text-[#6B5410]"
    :class="button ? 'after:absolute after:-inset-2.5 hover:border-[#E6B422]' : ''"
    :aria-label="button ? `${name}，看這趟的地點類型` : undefined" data-test="kind-chip" :data-kind="kind"
  >
    <KindIcon :kind="kind" class="w-5 h-5" />{{ name }}
  </component>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { kindName, type PlaceKind } from '../../data/placeKinds'
import KindIcon from './KindIcon.vue'

const props = defineProps<{ kind: PlaceKind; button?: boolean }>()
const name = computed(() => kindName(props.kind))
</script>
