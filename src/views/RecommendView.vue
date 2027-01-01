<template>
  <!-- 推薦給朋友：勾朋友在乎的事，挑一支介紹影片傳出去 -->
  <div class="h-full overflow-y-auto bg-[#FDFCF6] text-[#33312D]" data-test="recommend-view">
    <div class="max-w-[1080px] mx-auto px-5 pt-1 md:px-8 md:pt-[max(28px,env(safe-area-inset-top))] pb-36">
      <h1 class="hidden md:block mb-4 text-[28px] font-black">推薦給朋友</h1>

      <div class="grid gap-5 items-start lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div class="min-w-0">
          <fieldset>
            <legend class="text-lg font-black">朋友在乎什麼？</legend>
            <p class="mt-0.5 text-sm text-[#6E695F]">可以勾好幾個，會挑最適合的影片。</p>
            <div class="mt-3 flex flex-wrap gap-2">
              <label v-for="p in SHARE_POINTS" :key="p.id" class="chip" :class="picked.includes(p.id) ? 'bg-[#FFF1C2] border-[#E6B422]' : 'bg-white border-[#E4DCC6]'">
                <input v-model="picked" type="checkbox" :value="p.id" class="w-4 h-4 accent-[#8A6A00] shrink-0" :data-test="`point-${p.id}`" @change="chosen = ''">
                {{ p.label }}
              </label>
            </div>
          </fieldset>

          <h2 class="mt-6 text-lg font-black">{{ picked.length ? '適合傳這支' : '先看這幾支' }}</h2>
          <div class="mt-3 space-y-2" role="radiogroup" aria-label="選影片">
            <button
              v-for="({ film: f, hits }, i) in ranked" :key="f.id" type="button" role="radio" :aria-checked="f.id === film.id"
              class="w-full flex items-center gap-3 rounded-2xl border-2 bg-white p-2.5 text-left"
              :class="f.id === film.id ? 'border-[#E6B422]' : 'border-[#EEE8D8]'" :data-test="`film-${f.id}`" @click="chosen = f.id"
            >
              <img :src="`/share-film/${f.id}-portrait.jpg`" alt="" class="w-14 h-20 rounded-lg object-cover bg-[#F1ECDD] shrink-0">
              <span class="flex-1 min-w-0">
                <strong class="block">{{ f.title }}</strong>
                <span class="block text-sm text-[#6E695F]">{{ f.about }}</span>
                <span class="mt-1 flex flex-wrap gap-1.5 text-xs">
                  <span class="rounded-full bg-[#F1ECDD] px-2 py-0.5">{{ f.seconds }} 秒</span>
                  <span v-if="hits" class="rounded-full bg-[#E3ECD6] text-[#3D5C33] font-bold px-2 py-0.5" :data-test="`hits-${f.id}`">{{ i ? '' : '最適合，' }}講到 {{ hits }} 件</span>
                </span>
              </span>
            </button>
          </div>
        </div>

        <section class="rounded-[20px] bg-white border border-[#EEE8D8] p-4 min-w-0">
          <h2 class="text-lg font-black">{{ film.title }}</h2>
          <div class="mt-3 grid grid-cols-2 rounded-xl bg-[#F1ECDD] p-1 text-sm font-bold" role="group" aria-label="直式或橫式">
            <button v-for="s in SIDES" :key="s.id" type="button" class="min-h-11 rounded-lg px-1" :class="side === s.id ? 'bg-white shadow-sm' : 'text-[#6E695F]'" :aria-pressed="side === s.id" :data-test="`side-${s.id}`" @click="side = s.id">{{ s.name }}</button>
          </div>
          <div class="mt-3 flex justify-center rounded-xl bg-[#2E2C29] overflow-hidden">
            <video :key="src" :src="src" :poster="poster" controls playsinline preload="none" class="max-h-[56vh] w-full" :class="side === 'portrait' ? 'aspect-[9/16]' : 'aspect-video'" data-test="film-video"></video>
          </div>
          <button type="button" class="btn bg-[#E6B422]" :disabled="busy" data-test="film-share" @click="send">
            <font-awesome-icon :icon="busy ? 'fa-solid fa-spinner' : canShare ? 'fa-solid fa-paper-plane' : 'fa-solid fa-download'" :class="{ 'animate-spin': busy }" />{{ busy ? '影片準備中…' : canShare ? '分享影片' : '下載影片' }}
          </button>
          <button type="button" class="btn bg-white border border-[#DCD4BF]" data-test="film-copy" @click="copyText">
            <font-awesome-icon icon="fa-solid fa-copy" />複製介紹和網址
          </button>
          <p v-if="note" class="mt-2 text-sm font-bold" role="status" data-test="film-note">{{ note }}</p>
          <p class="mt-2 text-sm text-[#6E695F]">影片最後有 QR Code，朋友掃了就能試。影片約 {{ SIZE }}，只是介紹 App，不會帶到你的行程。</p>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { SHARE_FILMS, SHARE_POINTS, rankFilms, type FilmId } from '../data/shareFilms'
import { useNotificationStore } from '../stores/notification'
import { canShareType, shareFiles } from '../utils/shareFiles'

const SIDES = [{ id: 'portrait', name: '直式，傳 LINE、限動' }, { id: 'landscape', name: '橫式，電腦、電視' }] as const
const SIZE = '3 到 8 MB'
const SITE = 'https://apipitrip.com'
const notify = useNotificationStore()

const picked = ref<string[]>([])
/** 自己點的那支；改了勾選就照推薦的走 */
const chosen = ref<FilmId | ''>('')
const side = ref<'portrait' | 'landscape'>('portrait')
const ranked = computed(() => rankFilms(picked.value))
const film = computed(() => SHARE_FILMS.find(f => f.id === chosen.value) || ranked.value[0].film)
const src = computed(() => `/share-film/${film.value.id}-${side.value}.mp4`)
const poster = computed(() => src.value.replace('.mp4', '.jpg'))

const canShare = canShareType('a.mp4', 'video/mp4')
const busy = ref(false)
const note = ref('')
/** 下載好的影片：分享視窗要在按下去的當下打開，下載太久會被擋，再按一次就直接用這份 */
const ready = shallowRef<{ src: string; file: File } | null>(null)
watch(src, () => { note.value = '' })

async function send() {
  if (busy.value) return
  note.value = ''
  const want = src.value, name = `阿琵出發_${film.value.title.replace(/ /g, '')}.mp4`
  if (ready.value?.src !== want) {
    busy.value = true
    try {
      const res = await fetch(want)
      if (!res.ok) throw new Error(String(res.status))
      ready.value = { src: want, file: new File([await res.blob()], name, { type: 'video/mp4' }) }
    } catch {
      note.value = '影片下載不到，檢查網路再試一次。'
      return
    } finally {
      busy.value = false
    }
    // 下載時換了別支，就不要把這支傳出去
    if (src.value !== want) return
  }
  const wrong = await shareFiles([ready.value.file], film.value.title)
  note.value = wrong === '分享視窗沒打開，請再按一次' ? '影片好了，再按一次「分享影片」。' : wrong
}

async function copyText() {
  try {
    await navigator.clipboard.writeText(`阿琵出發：${film.value.about}，揪朋友一起走一趟。不用下載，打開就能試 ${SITE}`)
    notify.add('複製好了，貼給朋友就好', 'success')
  } catch {
    note.value = `複製不了，網址是 ${SITE}`
  }
}
</script>

<style scoped>
@reference "../style.css";
.chip { @apply inline-flex items-center gap-2 min-h-11 px-3.5 rounded-full border text-sm font-bold cursor-pointer; }
.chip:focus-within { outline: 2px solid #8A6A00; outline-offset: 2px; }
.btn { @apply mt-3 w-full min-h-12 rounded-xl font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60; }
</style>
