<template>
  <!-- 蓋住整個畫面的祕密內容，十五秒沒動作自己蓋上，要讀的本子久一點 -->
  <div ref="panel" class="sg over" :style="{ zIndex }" role="dialog" aria-modal="true" :aria-label="title" tabindex="-1" @keydown.esc="emit('close')" @pointerdown="wake" @input="wake" @scroll="wake">
    <PhoneNeed :kind="onePhone ? 'pass' : 'own'" note="自己看，別給旁邊的人看" />
    <h2 class="text-2xl font-black">{{ title }}</h2>
    <slot />
    <div class="mt-auto pt-3 grid gap-1.5"><p class="text-sm opacity-80">{{ sec > 15 ? '一分鐘' : '十五秒' }}沒動作會自己蓋上</p><button type="button" class="btn line" data-test="secret-cover" @click="emit('close')">蓋起來</button></div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useDynamicZIndex } from '../../composables/useZIndex'
import { onePhone } from '../../services/secret'
import PhoneNeed from './PhoneNeed.vue'

const props = withDefaults(defineProps<{ title: string; sec?: number }>(), { sec: 15 })
const emit = defineEmits<{ close: [] }>()
const { zIndex } = useDynamicZIndex(ref(true))
const panel = ref<HTMLElement | null>(null)
let timer = 0
const wake = () => { clearTimeout(timer); timer = window.setTimeout(() => emit('close'), props.sec * 1000) }
onMounted(() => { panel.value?.focus({ preventScroll: true }); wake() })
onBeforeUnmount(() => clearTimeout(timer))
</script>
