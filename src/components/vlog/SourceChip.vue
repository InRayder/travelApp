<template>
  <button
    v-if="src"
    type="button"
    class="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded"
    :class="src[0] === 'practice' ? 'bg-zinc-100 text-zinc-500' : 'bg-sky-50 text-sky-700 border border-sky-100'"
    @click.stop="src[0] !== 'practice' && openGuide('books', src[0])"
  >{{ sourceLabel(src) }}</button>
</template>

<script setup lang="ts">
import { sourceLabel, type SourceRef } from '../../data/vlog/guide'
import { openGuide } from '../../composables/useVlogUi'

defineProps<{ src?: SourceRef }>()
</script>
