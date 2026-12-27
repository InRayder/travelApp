<template>
  <!-- 清單的一列：圖、名字、一句重點、誰想去、離哪天近 -->
  <div class="flex items-center gap-1 border-b-[1.5px] border-[#EAE3D0]" data-test="guide-row">
    <button type="button" class="flex-1 min-w-0 py-2.5 flex items-center gap-3 text-left" @click="emit('open')">
      <GuideThumb :guide="item.guide" class="w-[62px] h-[62px] shrink-0 rounded-2xl text-2xl" />
      <span class="flex-1 min-w-0">
        <b class="block text-[17px] leading-snug truncate">{{ item.key }}</b>
        <span class="block text-sm text-[#55504A] truncate">{{ keyLine(item.guide) || item.guide.location?.name || '還沒寫重點' }}</span>
        <span class="mt-0.5 min-h-[22px] flex items-center gap-2 text-[13px] text-[#6A645A]">
          <VoterFaces v-if="poolVisible" :poolId="item.poolId" />
          <span v-if="meta" class="min-w-0 truncate tabular-nums" :class="meta.good ? 'font-bold text-[#2F6B33]' : ''">{{ meta.text }}</span>
          <span v-if="comments" class="shrink-0"><font-awesome-icon icon="fa-regular fa-comment" class="text-xs" /> {{ comments }}</span>
        </span>
      </span>
    </button>
    <button v-if="canPut" type="button" class="shrink-0 w-[52px] h-11 rounded-[14px] bg-[#E6B422] font-black" :aria-label="`把${item.key}排進行程`" data-test="guide-put" @click="emit('put')">排</button>
    <span v-else-if="item.stops.length" class="shrink-0 pl-2 text-[15px] font-bold tabular-nums">{{ time }}</span>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { displayPrefs } from '../../../services/displayPrefs'
import { poolVisible, tallyOf } from '../../../services/ideaPool'
import type { GuideItem } from '../../../composables/useGuidePlan'
import type { Day } from '../../../stores/types'
import { keyLine, nearText, ON_WAY_KM } from '../../../utils/guidePlan'
import { formatTime } from '../../../utils/time'
import GuideThumb from './GuideThumb.vue'
import VoterFaces from './VoterFaces.vue'

const props = defineProps<{ item: GuideItem; days: Day[]; canPut: boolean }>()
const emit = defineEmits<{ open: []; put: [] }>()
const comments = computed(() => poolVisible.value ? tallyOf(props.item.poolId).comments : 0)
const time = computed(() => formatTime(props.item.stops[0]?.event.time || '', displayPrefs.timeFormat))
const meta = computed(() => {
  const { guide, stops, near } = props.item
  if (guide.status === 'visited') return { text: '去過了', good: true }
  if (stops.length > 1) return { text: `排了 ${stops.length} 次`, good: false }
  const text = stops.length ? '' : nearText(near, props.days) || guide.location?.name || ''
  return text ? { text, good: !!near && near.km! < ON_WAY_KM } : null
})
</script>
