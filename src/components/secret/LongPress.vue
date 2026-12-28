<template>
  <!-- 按久一點才打開，免得別人不小心看到。用鍵盤或報讀軟體時，按一下就開 -->
  <button type="button" class="long" :class="{ down }" @pointerdown="start" @pointerup="stop" @pointerleave="stop" @pointercancel="stop" @contextmenu.prevent @click="onClick"><slot /></button>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'

const emit = defineEmits<{ open: [] }>()
const down = ref(false)
let timer = 0
const stop = () => { clearTimeout(timer); timer = 0; down.value = false }
const start = () => { stop(); down.value = true; timer = window.setTimeout(() => { stop(); emit('open') }, 600) }
const onClick = (e: MouseEvent) => { if (!e.detail) emit('open') }
onBeforeUnmount(stop)
</script>
