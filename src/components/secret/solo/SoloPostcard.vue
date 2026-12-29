<template>
  <!-- 一天一張明信片，可以存成圖片 -->
  <div class="flex flex-col gap-3">
    <!-- eslint-disable-next-line vue/no-v-html -- 自己寫的字有跳脫，照片是手機轉的 -->
    <button type="button" class="solo-pic block w-full shadow-[0_5px_0_#0002]" aria-label="放大明信片" data-test="solo-postcard" @click="big = true" v-html="svg"></button>
    <p class="text-center font-bold star">{{ dayStars(d) }} 顆星</p>
    <label v-if="write" class="grid gap-1 font-bold text-left">想補一句嗎？<textarea :value="d.say" maxlength="60" rows="2" class="font-normal rounded-xl border-2 border-[#E6DDC8] bg-white text-[#2E2C29] px-3 py-2" placeholder="例如：風有點冷，可是很舒服" data-test="solo-say" @input="touchSolo(() => { d.say = ($event.target as HTMLTextAreaElement).value })"></textarea></label>
    <AwardSheet v-if="big" :pic="{ svg: () => svg, title: '明信片', file: `明信片-${d.d}`, wide: true }" @close="big = false" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import '@fontsource/lxgw-wenkai-tc/700.css'
import { getShot, touchSolo } from '../../../services/solo'
import { dayStars, type SoloDay, type SoloGame } from '../../../utils/solo'
import AwardSheet from '../award/AwardSheet.vue'
import { postcard } from './soloArt'

const props = defineProps<{ g: SoloGame; d: SoloDay; /** 可以補一句 */ write?: boolean }>()
const pics = ref<string[]>([]), big = ref(false)
watch(() => props.d.d, async () => { const d = props.d; const l = await Promise.all(d.l.map((x, i) => x.r?.pic ? getShot(d.d, i) : '')); if (d === props.d) pics.value = l }, { immediate: true })
const svg = computed(() => postcard(props.g, props.d, pics.value))
</script>
