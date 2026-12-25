<template>
  <!-- 看一顆印章：改字、日期、外框、印泥，存成圖片，刪除 -->
  <transition name="slide-up">
    <div v-if="stamp" class="fixed inset-0 flex items-end sm:items-center justify-center" :style="{ zIndex }" role="dialog" aria-modal="true" aria-label="印章" data-test="stamp-detail" @keydown.esc="emit('close')">
      <div class="absolute inset-0 bg-black/40" @click="emit('close')"></div>
      <div class="relative w-full sm:max-w-lg max-h-[94dvh] bg-[#FDFCF6] text-[#33312D] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        <header class="px-5 pt-4 pb-2 flex items-center shrink-0">
          <h3 class="flex-1 min-w-0 truncate text-lg font-black">{{ stamp.name || '沒有名字的印章' }}</h3>
          <button type="button" class="w-11 h-11 -mr-2 rounded-full text-[#6E695F]" aria-label="關閉" @click="emit('close')"><font-awesome-icon icon="fa-solid fa-times" /></button>
        </header>
        <div class="flex-1 overflow-y-auto px-5 pb-5 flex flex-col gap-5 [&>*]:shrink-0">
          <div class="sticky top-0 z-10 -mx-5 pb-2 bg-[#FDFCF6]">
            <canvas ref="el" width="720" height="720" class="block w-52 aspect-square mx-auto" role="img" :aria-label="`印章：${look.name}`"></canvas>
          </div>
          <button type="button" class="self-center h-10 px-4 rounded-xl bg-[#F1EDE2] text-sm font-bold" :disabled="!art" data-test="detail-retouch-open" @click="retouching = true"><font-awesome-icon icon="fa-solid fa-pen" class="mr-1.5" />細修線條</button>
          <StampLookFields v-model="look" />
          <StampPlaceField v-model="place" />
          <StampTripField v-model="trip" :date="look.date" />
          <p v-if="error" class="text-sm text-[#B4533A]" role="alert">{{ error }}</p>
          <button type="button" class="self-start h-11 text-sm font-bold text-[#B4533A]" data-test="stamp-delete" @click="confirmDelete.open('刪除這顆印章？', '刪掉就找不回來了。', remove)"><font-awesome-icon icon="fa-solid fa-trash" class="mr-1.5" />刪除印章</button>
        </div>
        <footer class="px-5 pt-3 pb-[calc(16px+env(safe-area-inset-bottom))] border-t border-[#EDE6D3] shrink-0 flex gap-3">
          <button type="button" class="flex-1 h-12 rounded-xl bg-[#F1EDE2] font-bold" data-test="stamp-export" @click="exportPng">{{ shareable ? '分享圖片' : '存成圖片' }}</button>
          <button type="button" class="flex-1 h-12 rounded-xl bg-[#E6B422] text-[#2E2C29] font-bold disabled:opacity-50" :disabled="!dirty || busy" data-test="stamp-update" @click="update">儲存修改</button>
        </footer>
      </div>
      <StampRetouchModal v-if="retouching && art" :art="art" :start="ops" :ink="look.ink" :frame="look.frame" @cancel="retouching = false" @done="applyOps" />
      <ConfirmModal :isOpen="confirmDelete.isOpen.value" :title="confirmDelete.title.value" :message="confirmDelete.message.value" type="danger" confirmText="刪除" @confirm="confirmDelete.confirm" @close="confirmDelete.close" />
    </div>
  </transition>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, shallowRef, watch } from 'vue'
import { withWait } from '../../composables/useWait'
import ConfirmModal from '../ConfirmModal.vue'
import StampLookFields from './StampLookFields.vue'
import StampRetouchModal from './StampRetouchModal.vue'
import StampPlaceField from './StampPlaceField.vue'
import StampTripField from './StampTripField.vue'
import type { StampTrip } from '../../utils/stampGroups'
import type { StampPlace } from '../../utils/stampPlace'
import { useConfirmModal } from '../../composables/useConfirmModal'
import { useDynamicZIndex } from '../../composables/useZIndex'
import { deleteStamp, saveStamp, type Stamp } from '../../services/stampBox'
import { ART_SIZE, drawOps, drawStamp, loadImage, stampFontReady, stampThumb, STAMP_INKS, STAMP_SIZE, type StampLook, type StampOp } from '../../utils/stampDraw'

const props = defineProps<{ stamp: Stamp | null }>()
const emit = defineEmits<{ (e: 'close'): void }>()
const { zIndex } = useDynamicZIndex(computed(() => !!props.stamp))
const confirmDelete = useConfirmModal()

const el = ref<HTMLCanvasElement | null>(null)
const art = shallowRef<HTMLImageElement | null>(null)
const look = ref<StampLook>({ name: '', date: '', frame: 'round', ink: STAMP_INKS[0].id })
const place = ref<StampPlace | null>(null)
/** 屬於哪一趟；undefined 是照日期自動對 */
const trip = ref<StampTrip | null>()
/** 這次的細修；存檔時才畫進線條圖 */
const ops = shallowRef<StampOp[]>([])
const retouching = ref(false)
const error = ref('')
const busy = ref(false)
/** 分享要在按下去的當下呼叫，所以圖檔先做好 */
let file: File | null = null

const spot = (p?: StampPlace | null) => (p ? `${p.lat},${p.lng}` : '')
const dirty = computed(() => !!props.stamp && !!ops.value.length || !!props.stamp && (['name', 'date', 'frame', 'ink'] as const).some(k => look.value[k] !== props.stamp![k]) || !!props.stamp && (spot(place.value) !== spot(props.stamp.place) || trip.value !== props.stamp.trip && (!trip.value || trip.value.id !== props.stamp.trip?.id)))
const shareable = (() => {
  try {
    return typeof navigator.canShare === 'function' && navigator.canShare({ files: [new File([new Blob()], 'a.png', { type: 'image/png' })] })
  } catch {
    return false
  }
})()

function finalArt(): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = c.height = ART_SIZE
  c.getContext('2d')!.drawImage(art.value!, 0, 0, ART_SIZE, ART_SIZE)
  drawOps(c, ops.value)
  return c
}
function applyOps(next: StampOp[]) {
  ops.value = next
  retouching.value = false
  draw()
}

function draw() {
  const g = el.value?.getContext('2d')
  file = null
  if (!g || !art.value) return
  g.clearRect(0, 0, STAMP_SIZE, STAMP_SIZE)
  g.drawImage(drawStamp(finalArt(), look.value), 0, 0)
  const name = `${(look.value.name || '印章').replace(/[\\/:*?"<>|]/g, '_')}.png`
  el.value!.toBlob(b => { if (b) file = new File([b], name, { type: 'image/png' }) }, 'image/png')
}

watch(() => props.stamp, async s => {
  if (!s) return
  error.value = ''
  art.value = null
  ops.value = []
  retouching.value = false
  place.value = s.place ? { ...s.place } : null
  trip.value = s.trip && { ...s.trip }
  look.value = { name: s.name, date: s.date, frame: s.frame, ink: s.ink }
  try {
    const img = await loadImage(s.art)
    await stampFontReady(s.name)
    if (props.stamp !== s) return
    art.value = img
    await nextTick()
    draw()
  } catch {
    error.value = '這顆印章的圖讀不出來'
  }
}, { immediate: true })
watch(look, () => {
  draw()
  void stampFontReady(look.value.name).then(draw)
})

async function update() {
  if (!props.stamp || !art.value || busy.value) return
  busy.value = true
  error.value = ''
  try {
    const o = { ...look.value, name: look.value.name.trim() }
    const { place: _place, trip: _trip, ...rest } = props.stamp
    await withWait('正在儲存印章', () => saveStamp({ ...rest, ...o, ...(ops.value.length ? { art: finalArt().toDataURL('image/png') } : {}), image: stampThumb(finalArt(), o), ...(place.value ? { place: { ...place.value } } : {}), ...(trip.value !== undefined ? { trip: trip.value && { ...trip.value } } : {}) }))
    emit('close')
  } catch (e) {
    error.value = (e as Error).message
  } finally {
    busy.value = false
  }
}

async function remove() {
  if (!props.stamp) return
  try {
    const id = props.stamp.id
    await withWait('正在刪除印章', () => deleteStamp(id))
    emit('close')
  } catch (e) {
    error.value = (e as Error).message
  }
}

async function exportPng() {
  error.value = ''
  if (!file) { error.value = '圖片還在準備，再按一次'; return }
  if (shareable) {
    try {
      await navigator.share({ files: [file] })
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') error.value = '分享視窗沒打開，再按一次'
    }
    return
  }
  const url = URL.createObjectURL(file), a = document.createElement('a')
  a.href = url
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}
</script>
