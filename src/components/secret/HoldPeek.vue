<template>
  <!-- 按住才看得到，放開就蓋起來。用鍵盤或報讀軟體時按一下切換 -->
  <button type="button" class="peek" :aria-expanded="on" @pointerdown="down" @pointerup="on = false" @pointercancel="on = false" @pointerleave="on = false" @contextmenu.prevent @click="e => { if (!e.detail) on = !on }">
    <b>{{ label }}</b><slot v-if="on" /><span v-else>{{ hint }}</span>
  </button>
</template>

<script setup lang="ts">
import { ref } from 'vue'

withDefaults(defineProps<{ label: string; hint?: string }>(), { hint: '按住看' })
const emit = defineEmits<{ peek: [] }>()
const on = ref(false)
const down = () => { on.value = true; emit('peek') }
</script>
