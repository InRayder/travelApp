<template>
  <span class="shrink-0 inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full border-[1.5px] text-[13px] font-bold whitespace-nowrap" :class="SCOPES[kind].box"><font-awesome-icon :icon="SCOPES[kind].icon" class="text-xs" />{{ SCOPES[kind].name }}</span>
</template>
<script setup lang="ts">
import { SCOPES, type Scope } from '../../composables/useScope'
defineProps<{ kind: Scope }>()
</script>
