<template>
  <!-- 一張海報或票根放大看，可以存成圖片 -->
  <Teleport to="body">
    <div ref="box" class="fixed inset-0 bg-[#1D0A11]/95 text-white overflow-y-auto outline-none" :style="{ zIndex }" role="dialog" aria-modal="true" :aria-label="title" tabindex="-1" data-test="award-sheet" @keydown.esc="emit('close')" @click.self="emit('close')">
      <div class="min-h-full mx-auto flex flex-col justify-center gap-3 px-4 pt-[max(16px,env(safe-area-inset-top))] pb-[max(20px,env(safe-area-inset-bottom))]" :class="film ? 'max-w-[min(560px,64dvh)]' : 'max-w-[900px]'">
        <AwardArt :film="film" :ticket="ticket" />
        <p v-if="film?.ok === 2" class="text-center text-sm text-balance">滿分版畫的是真相那一幕，還沒玩過的朋友先別給他們看。</p>
        <div class="grid grid-cols-2 gap-2 w-full max-w-[440px] mx-auto">
          <button type="button" class="min-h-[50px] rounded-2xl border-[1.5px] border-white font-bold" data-test="award-close" @click="emit('close')">關閉</button>
          <button type="button" class="min-h-[50px] rounded-2xl bg-[#E6B422] text-[#2E2C29] font-bold disabled:opacity-50" :disabled="!file" data-test="award-save" @click="save">{{ file ? iphone ? '分享或存圖' : '存成圖片' : failed ? '圖片做不出來' : '圖片準備中' }}</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, shallowRef } from 'vue'
import { useDynamicZIndex } from '../../../composables/useZIndex'
import { useNotificationStore } from '../../../stores/notification'
import type { FilmFact, TicketFact } from '../../../utils/secretAward'
import { scriptOf } from '../../../utils/secretScript'
import { deviceKind } from '../../../services/calendarFeed'
import { downloadFiles, shareFiles } from '../../../utils/shareFiles'
import AwardArt from './AwardArt.vue'

const props = defineProps<{ film?: FilmFact; ticket?: TicketFact }>()
const emit = defineEmits<{ close: [] }>()
const { zIndex } = useDynamicZIndex(ref(true)), notify = useNotificationStore()
const box = ref<HTMLElement | null>(null), file = shallowRef<File | null>(null), failed = ref(false), iphone = deviceKind() === 'iphone'
const title = computed(() => props.film ? `${scriptOf({ sc: props.film.s }).t}的海報` : '偵探任務的票根')
onMounted(async () => {
  box.value?.focus({ preventScroll: true })
  // 先做好，按下去才能馬上打開分享選單
  try { file.value = await (await import('./saveAward')).awardFile(props) } catch (e) { console.warn('[award]', e); failed.value = true }
})
async function save() {
  if (!file.value) return
  // Android 的分享選單沒有「存到相簿」，直接下載
  if (!iphone) { downloadFiles([file.value]); notify.add('圖片存好了', 'success'); return }
  const error = await shareFiles([file.value], title.value)
  if (error) notify.add(error, 'error')
}
</script>
