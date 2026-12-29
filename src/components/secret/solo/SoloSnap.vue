<template>
  <!-- 拍照或從相簿選。範例行程可以用畫好的 -->
  <div class="flex flex-col gap-3">
    <div class="grid gap-2">
      <label v-if="!cam" class="btn grid place-items-center cursor-pointer">拍照<input type="file" accept="image/*" capture="environment" class="sr-only" data-test="solo-camera" @change="take"></label>
      <div :class="{ 'grid grid-cols-2 gap-2': cam }">
        <label v-if="cam" class="btn line grid place-items-center cursor-pointer">用手機相機<input type="file" accept="image/*" capture="environment" class="sr-only" data-test="solo-camera" @change="take"></label>
        <label class="btn line grid place-items-center cursor-pointer">從相簿選<input type="file" accept="image/*" class="sr-only" data-test="solo-album" @change="take"></label>
      </div>
      <button v-if="secret.kind === 'demo'" type="button" class="btn line" data-test="solo-sample" @click="emit('pic', samplePic(sample, c))">用範例照片</button>
    </div>
    <p class="text-[15px] text-[#6A645A]">照片只留在這支手機，不會上傳，也不用 AI。站到旁邊再拍，不要擋到路。</p>
  </div>
</template>

<script setup lang="ts">
import { secret } from '../../../services/secret'
import { samplePic } from './photo'

withDefaults(defineProps<{ sample?: 'color' | 'view'; c?: string; /** 頁面自己有相機：手機內建的相機退到第二排 */ cam?: boolean }>(), { sample: 'view', c: undefined })
const emit = defineEmits<{ pic: [src: Blob | string] }>()
function take(e: Event) {
  const el = e.target as HTMLInputElement, f = el.files?.[0]
  el.value = ''
  if (f) emit('pic', f)
}
</script>
