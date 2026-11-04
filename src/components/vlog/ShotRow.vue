<template>
  <div class="px-4 py-3 flex gap-3 items-start" :class="!shot.keep ? 'opacity-50' : ''" @click="emit('edit')">
    <div class="flex-1 min-w-0">
      <div class="flex items-center gap-1.5 flex-wrap">
        <button type="button" class="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-white font-bold" @click.stop="shot.size === '-' ? openGuide('motive', 'sound') : openPoseSim('size', shot.size)">{{ sizeName(shot.size) }}</button>
        <button type="button" class="text-[10px] px-1.5 py-0.5 rounded" :class="MOTIVES[shot.motive].cls" @click.stop="openGuide('motive', shot.motive)">{{ MOTIVES[shot.motive].name }}</button>
        <button v-if="shot.type !== 'SOUND'" type="button" class="text-[10px] px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-600 underline decoration-dotted" @click.stop="openMoveSim(shot.move)">▶ {{ MOVES[shot.move].name }}</button>
        <span class="text-[10px] text-zinc-400">{{ VLOG_GEAR[shot.device].icon }} {{ shot.sec }}s</span>
        <span v-if="shot.priority === 3" class="text-[10px] text-rose-500">必拍</span>
        <span v-if="shot.status === 'done'" class="text-[10px] text-emerald-600">✓ 已拍</span>
        <span v-else-if="shot.status === 'retake'" class="text-[10px] text-amber-600">↻ 重拍</span>
        <span v-if="shot.edited" class="text-[10px] text-zinc-400">✏️</span>
      </div>
      <p class="text-sm mt-1 leading-snug">{{ shot.desc }}</p>
      <template v-if="director && shot.type !== 'SOUND'">
        <div class="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-zinc-600">
          <div v-if="shot.size !== '-'"><span class="text-zinc-400">景別</span> {{ SHOT_SIZE[shot.size].name }}・{{ SHOT_SIZE[shot.size].why }}</div>
          <div v-if="shot.angle !== '-'"><span class="text-zinc-400">角度</span> {{ SHOT_ANGLE[shot.angle] }}</div>
          <div><span class="text-zinc-400">器材</span> {{ gearLabel }} {{ shot.lens }}</div>
          <div><span class="text-zinc-400">動機</span> {{ MOTIVES[shot.motive].name }}</div>
          <div class="col-span-2"><span class="text-zinc-400">層次</span> 前：{{ shot.layers.fg }}｜中：{{ shot.layers.mg }}｜後：{{ shot.layers.bg }}</div>
          <div class="col-span-2"><span class="text-zinc-400">構圖</span> {{ shot.geom }}</div>
          <div v-if="shot.why" class="col-span-2 text-orange-600">💡 {{ shot.why }}</div>
          <div v-if="shot.moment" class="col-span-2 text-amber-700">⏳ 瞬間：{{ shot.moment }}</div>
        </div>
      </template>
      <p v-else-if="shot.why" class="text-[11px] text-zinc-400 mt-0.5">💡 {{ shot.why }}</p>
    </div>
    <VlogThumb v-if="shot.thumbId" :id="shot.thumbId" img-class="w-12 h-12 rounded-lg object-cover shrink-0" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { VlogShot } from '../../stores/trip'
import { useVlogStore } from '../../stores/vlog'
import { MOTIVES, MOVES, SHOT_ANGLE, SHOT_SIZE, VLOG_GEAR, sizeName } from '../../data/vlog/meta'
import { openGuide, openMoveSim, openPoseSim } from '../../composables/useVlogUi'
import VlogThumb from './VlogThumb.vue'

const props = defineProps<{ shot: VlogShot; director?: boolean }>()
const emit = defineEmits<{ edit: [] }>()
const vlog = useVlogStore()
const gearLabel = computed(() => vlog.prefs.gearModel[props.shot.device] || VLOG_GEAR[props.shot.device].name)
</script>
