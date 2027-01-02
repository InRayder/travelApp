<template>
  <!-- 到了新地方：要不要拍一下 -->
  <TodaySheet :isOpen="open" :title="title" scope="me" data-test="arrive-sheet" @close="close">
    <template v-if="ask">
      <p v-if="ask.arrived" class="-mt-1 text-[15px]">{{ ask.arrived }}</p>
      <div class="mt-3 p-3 rounded-[20px] bg-[#F3ECDA] grid grid-cols-[88px_minmax(0,1fr)] gap-3.5 items-center">
        <StickerArt v-if="ask.full" :info="{ id: townId(ask.town), name: ask.town.label, date: '' }" off />
        <span v-else class="h-20 rounded-2xl bg-[#23344A] text-[#E6B422] text-3xl grid place-items-center" aria-hidden="true"><font-awesome-icon icon="fa-solid fa-mountain-sun" /></span>
        <div>
          <b class="block text-lg leading-snug font-black">{{ lead }}</b>
          <span class="block mt-0.5 text-sm text-[#55504A]">{{ ask.full ? '拍下眼前的風景，看看這是哪裡' : '拍下眼前的風景，浮出這裡的名字' }}</span>
        </div>
      </div>
      <p v-if="ask.extra" class="mt-2 text-sm text-[#55504A]">行程上沒有這裡。拍了會記成今天「臨時多去」的地方{{ ask.visit === 'new' ? '，才拿得到貼紙' : '' }}。</p>
      <p v-if="error" class="mt-3 text-sm font-bold text-[#B5473A]" role="alert">{{ error }}</p>
      <div class="mt-4 flex gap-2">
        <button type="button" class="h-14 px-5 rounded-2xl bg-[#F3ECDA] font-bold" data-test="arrive-no" @click="close">先不要</button>
        <label class="pick flex-1 h-14 rounded-2xl bg-[#E6B422] text-[17px] font-black">
          <font-awesome-icon :icon="busy ? 'fa-solid fa-spinner' : 'fa-solid fa-camera'" :spin="busy" />{{ busy ? '等一下…' : '拍一下' }}
          <input type="file" accept="image/*" capture="environment" class="sr-only" :disabled="busy" data-test="arrive-snap" @click="unlock" @change="pick" />
        </label>
      </div>
      <div class="mt-2 flex gap-2">
        <label class="pick flex-1 h-12 rounded-2xl border border-[#D8CFBA] text-sm font-bold"><font-awesome-icon icon="fa-regular fa-image" />用拍好的照片
          <input type="file" accept="image/*" class="sr-only" :disabled="busy" data-test="arrive-album" @click="unlock" @change="pick" />
        </label>
        <button v-if="ask.full && hasCamera()" type="button" class="pick flex-1 h-12 rounded-2xl border border-[#D8CFBA] text-sm font-bold" :disabled="busy" data-test="arrive-ar" @click="ar"><font-awesome-icon icon="fa-solid fa-cube" />鏡頭 AR</button>
      </div>
      <button v-if="ask.undo" type="button" class="mt-1 w-full h-11 text-sm font-bold text-[#6E695F]" data-test="arrive-undo" @click="undo">按錯了，還沒到</button>
      <p class="mt-2 text-[13px] leading-relaxed text-[#6E695F]">{{ ask.demo ? '現在是範例，照片和紀錄都不會存。' : '照片只放在這台裝置。寫今天的日記時會自動帶進去，存了日記旅伴才看得到。' }}</p>
    </template>
  </TodaySheet>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { phone } from '../../composables/usePhone'
import { arrive, dropLate, saveShot, showFor } from '../../services/arrive'
import { letterBox } from '../../services/secret'
import { soloBox } from '../../services/solo'
import { brightness, townId, visitText } from '../../utils/arrive'
import { shrinkImageDataUrl } from '../../utils/imageResize'
import StickerArt from '../collect/StickerArt.vue'
import TodaySheet from '../today/TodaySheet.vue'
import { askMotion, hasCamera } from './motion'
import { unlock } from './sound'

const ask = computed(() => arrive.ask)
const title = computed(() => { const a = ask.value; return !a ? '' : a.arrived ? `到${a.stop}了` : `拍${a.full ? a.town.label : a.stop || a.town.label}` })
const lead = computed(() => { const a = ask.value; return !a ? '' : a.full ? visitText(a.visit, a.town.label) : a.stop || a.town.label })
const busy = ref(false), error = ref(''), ready = ref(false)
// 剛按「到了」先讓阿琵跳完；祕密行動的信也先看
const open = computed(() => !!ask.value && ready.value && !letterBox.queue.length && !soloBox.open && !arrive.show)
let timer: ReturnType<typeof setTimeout> | undefined, turn = 0
watch(ask, a => {
  turn++
  clearTimeout(timer)
  busy.value = ready.value = false
  error.value = ''
  if (a) timer = setTimeout(() => { ready.value = true }, a.arrived ? 900 : 0)
}, { immediate: true })
onBeforeUnmount(() => clearTimeout(timer))
// 視窗自己有「按錯了」，下面那行提示就收起來；拍照時先把模型抓好
watch(open, on => { if (on) { phone.toast = null; if (ask.value?.full) void import('../../city3d/arrive').catch(() => {}) } })

const close = () => { arrive.ask = null }
function undo() {
  const a = ask.value
  close()
  if (!a) return
  if (!a.demo) dropLate()
  a.undo?.()
}
async function pick(e: Event) {
  const input = e.target as HTMLInputElement, file = input.files?.[0], a = ask.value, mine = turn
  input.value = ''
  if (!file || !a) return
  unlock()
  busy.value = true
  error.value = ''
  try {
    const raw = await new Promise<string>((ok, no) => {
      const r = new FileReader()
      r.onload = () => ok(r.result as string)
      r.onerror = () => no(r.error)
      r.readAsDataURL(file)
    })
    const photo = await shrinkImageDataUrl(raw, 1600, .82, 0), img = new Image()
    img.src = photo
    await img.decode()
    const show = await showFor(a, photo, brightness(img))
    if (mine !== turn) return
    arrive.show = show
    void saveShot(show)
    close()
  } catch (err) {
    console.warn('[arrive] 照片讀不出來', err)
    if (mine === turn) error.value = '這張照片打不開，換一張試試'
  } finally { if (mine === turn) busy.value = false }
}
async function ar() {
  const a = ask.value, mine = turn
  if (!a) return
  unlock()
  askMotion()
  busy.value = true
  const show = await showFor(a, '', null)
  if (mine !== turn) return
  busy.value = false
  arrive.show = { ...show, ar: true }
}
</script>

<style scoped>
.pick { display: flex; align-items: center; justify-content: center; gap: 8px; cursor: pointer; }
.pick:focus-within { outline: 3px solid #2E2C29; }
</style>
