<template>
  <!-- 一張海報、票根、郵票或明信片放大看，可以存成圖片 -->
  <Teleport to="body">
    <div ref="box" class="fixed inset-0 bg-[#1D0A11]/95 text-white overflow-y-auto outline-none" :style="{ zIndex }" role="dialog" aria-modal="true" :aria-label="title" tabindex="-1" data-test="award-sheet" @keydown.esc="emit('close')" @click.self="emit('close')">
      <div class="min-h-full mx-auto flex flex-col justify-center gap-3 px-4 pt-[max(16px,env(safe-area-inset-top))] pb-[max(20px,env(safe-area-inset-bottom))]" :class="film || long || pic && !pic.wide ? 'max-w-[min(560px,64dvh)]' : 'max-w-[900px]'">
        <!-- eslint-disable-next-line vue/no-v-html -- App 自己畫的圖，使用者的字有跳脫 -->
        <span v-if="pic" class="award-pic" v-html="pic.svg(hide)"></span>
        <LongArt v-else-if="long" :fact="long.fact" :kind="long.kind" />
        <AwardArt v-else :film="film" :ticket="ticket" :hide="hide" />
        <div v-if="ticket?.ok || film?.ok === 2 || pic?.safe" class="grid grid-cols-2 gap-1 p-1 w-full max-w-[440px] mx-auto rounded-2xl bg-white/15" role="group" :aria-label="pic ? '郵票的版本' : film ? '海報的版本' : '票根的版本'">
          <button v-for="[v, t] in VERSIONS" :key="t" type="button" class="min-h-[44px] rounded-xl font-bold" :class="hide === v ? 'bg-[#FFF9EA] text-[#2E2C29]' : ''" :aria-pressed="hide === v" :data-test="v ? 'award-hide' : 'award-show'" @click="hide = v">{{ t }}</button>
        </div>
        <p v-if="long?.kind === 'fancy'" class="text-center text-sm text-balance">精美版畫的是故事裡的重要一幕，還沒玩過的朋友先別給他們看。</p>
        <p v-if="film?.ok === 2 && !hide" class="text-center text-sm text-balance">滿分版畫的是真相那一幕，還沒玩過的朋友先別給他們看。</p>
        <div class="grid grid-cols-2 gap-2 w-full max-w-[440px] mx-auto">
          <button type="button" class="min-h-[50px] rounded-2xl border-[1.5px] border-white font-bold" data-test="award-close" @click="emit('close')">關閉</button>
          <button type="button" class="min-h-[50px] rounded-2xl bg-[#E6B422] text-[#2E2C29] font-bold disabled:opacity-50" :disabled="!file" data-test="award-save" @click="save">{{ file ? iphone ? '分享或存圖' : '存成圖片' : failed ? '圖片做不出來' : '圖片準備中' }}</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, shallowRef, watch } from 'vue'
import { useDynamicZIndex } from '../../../composables/useZIndex'
import { useNotificationStore } from '../../../stores/notification'
import type { FilmFact, LongFact, TicketFact } from '../../../utils/secretAward'
import { scriptOf } from '../../../utils/secretScript'
import { deviceKind } from '../../../services/calendarFeed'
import { downloadFiles, shareFiles } from '../../../utils/shareFiles'
import LongArt from '../long/LongArt.vue'
import type { LongPic } from '../long/art'
import AwardArt from './AwardArt.vue'
import type { SheetPic } from './pic'

const props = defineProps<{ film?: FilmFact; ticket?: TicketFact; long?: { fact: LongFact; kind: LongPic }; pic?: SheetPic }>()
const emit = defineEmits<{ close: [] }>()
const { zIndex } = useDynamicZIndex(ref(true)), notify = useNotificationStore()
const box = ref<HTMLElement | null>(null), file = shallowRef<File | null>(null), failed = ref(false), iphone = deviceKind() === 'iphone'
const VERSIONS = [[false, props.pic ? '完整版' : props.film ? '手繪滿分版' : '寫上答案'], [true, '防爆雷']] as const, hide = ref(false)
const title = computed(() => props.pic ? props.pic.title : props.long ? `${props.long.fact.t}的${props.long.kind === 'sheet' ? '郵票' : '海報'}` : props.film ? `${scriptOf({ sc: props.film.s }).t}的海報` : '偵探任務的票根')
onMounted(() => box.value?.focus({ preventScroll: true }))
// 先做好，按下去才能馬上打開分享選單；換版本就重做，慢回來的舊版不算
watch(hide, async v => {
  file.value = null; failed.value = false
  try {
    const f = props.pic ? await (await import('../long/saveLong')).svgFile(props.pic.svg(v), 2, props.pic.file) : props.long ? await (await import('../long/saveLong')).longFile(props.long.fact, props.long.kind) : await (await import('./saveAward')).awardFile({ film: props.film, ticket: props.ticket, hide: v })
    if (hide.value === v) file.value = f
  } catch (e) { console.warn('[award]', e); if (hide.value === v) failed.value = true }
}, { immediate: true })
async function save() {
  if (!file.value) return
  // Android 的分享選單沒有「存到相簿」，直接下載
  if (!iphone) { downloadFiles([file.value]); notify.add('圖片存好了', 'success'); return }
  const error = await shareFiles([file.value], title.value)
  if (error) notify.add(error, 'error')
}
</script>

<style scoped>
.award-pic :deep(svg) { display: block; width: 100%; height: auto; border-radius: 6px; }
</style>
