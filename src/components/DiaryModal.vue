<template>
  <!-- 一分鐘日記：照片、一句話、心情、每站讚／雷 -->
  <transition name="slide-up">
    <div v-if="isOpen" class="fixed inset-0 flex items-end sm:items-center justify-center" :style="{ zIndex }" data-test="diary">
      <div class="absolute inset-0 bg-black/40" @click="close"></div>
      <div class="relative w-full sm:max-w-lg max-h-[94dvh] bg-[#FDFCF6] text-[#33312D] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        <header class="px-5 pt-5 pb-3 flex items-center gap-3 shrink-0">
          <span class="w-9 h-9 rounded-full bg-[#2E2C29] text-[#F3D06B] flex items-center justify-center"><font-awesome-icon icon="fa-solid fa-book-open" /></span>
          <div class="flex-1 min-w-0">
            <h3 class="text-lg font-black leading-tight">一分鐘日記</h3>
            <p class="text-xs text-[#8A8478]">Day {{ dayIndex + 1 }} · {{ day?.dateStr }}</p>
            <ScopeMark kind="seen" class="mt-1" />
          </div>
          <button type="button" class="w-9 h-9 rounded-full text-gray-400 hover:text-gray-600" aria-label="關閉" @click="close"><font-awesome-icon icon="fa-solid fa-times" /></button>
        </header>

        <div class="flex-1 overflow-y-auto px-5 py-3 flex flex-col gap-5 [&>*]:shrink-0">
          <!-- 照片 -->
          <section>
            <h4 class="text-sm font-bold mb-2">今天最喜歡的照片 <span class="font-normal text-[#8A8478]">最多 {{ MAX_PHOTOS }} 張</span></h4>
            <div class="grid grid-cols-3 gap-2">
              <div v-for="(p, i) in shownPhotos" :key="p.url" class="relative aspect-square rounded-xl overflow-hidden bg-black/5">
                <img :src="p.url" alt="日記照片" class="w-full h-full object-cover" />
                <button type="button" class="absolute top-1 right-1 w-7 h-7 rounded-full bg-black/50 text-white text-xs" aria-label="移除照片" @click="removePhoto(i)">
                  <font-awesome-icon icon="fa-solid fa-xmark" />
                </button>
              </div>
              <label v-if="shownPhotos.length < MAX_PHOTOS" class="aspect-square rounded-xl border-2 border-dashed border-[#E0D7BF] flex flex-col items-center justify-center gap-1 text-[#8A8478] cursor-pointer" data-test="diary-add-photo">
                <font-awesome-icon :icon="processing ? 'fa-solid fa-spinner' : 'fa-regular fa-image'" :spin="processing" class="text-xl" />
                <span class="text-xs font-bold">選照片</span>
                <input type="file" accept="image/*" multiple class="hidden" data-test="diary-file" @change="onFiles" />
              </label>
            </div>
            <p v-if="shots.length && newPhotos.length" class="mt-1.5 text-xs text-[#55504A]" data-test="diary-shots">抵達時拍的照片先放進來了，不要的按 ×。存了旅伴也看得到。</p>
            <p v-if="photoHint" class="mt-1.5 text-xs text-[#B4533A]">{{ photoHint }}</p>
          </section>

          <!-- 心情 -->
          <section>
            <h4 class="text-sm font-bold mb-2">今天心情</h4>
            <div class="flex gap-2">
              <button v-for="m in MOODS" :key="m.id" type="button" class="flex-1 h-16 rounded-2xl border flex flex-col items-center justify-center"
                :class="mood === m.id ? 'bg-[#2E2C29] text-white border-[#2E2C29]' : 'bg-white border-[#EDE6D3]'"
                :aria-pressed="mood === m.id" :data-test="`diary-mood-${m.id}`" @click="mood = mood === m.id ? '' : m.id">
                <span class="text-2xl leading-none">{{ m.emoji }}</span><span class="text-[11px] mt-1">{{ m.label }}</span>
              </button>
            </div>
          </section>

          <!-- 一句話 -->
          <section>
            <div class="flex items-center mb-2">
              <h4 class="flex-1 text-sm font-bold">一句話</h4>
              <button v-if="aiAvailable" type="button" class="h-8 px-3 rounded-full bg-[#2E2C29] text-[#F3D06B] text-xs font-bold disabled:opacity-50"
                :disabled="ai.loading" data-test="diary-ai" @click="askAi">
                <font-awesome-icon :icon="ai.loading ? 'fa-solid fa-spinner' : 'fa-solid fa-wand-magic-sparkles'" :spin="ai.loading" class="mr-1" />{{ ai.loading ? '想一下…' : ai.drafts.length ? '再想幾句' : 'AI 幫我寫一句' }}
              </button>
            </div>
            <textarea v-model="text" rows="2" :maxlength="MAX_TEXT" placeholder="例如：屋台的煮物好暖、天滿宮的梅花開了"
              class="w-full px-3 py-2 rounded-xl border border-[#EDE6D3] bg-white text-sm" data-test="diary-text"></textarea>
            <div v-if="ai.drafts.length" class="mt-2 flex flex-col gap-1.5" data-test="diary-ai-drafts">
              <p class="text-xs text-[#8A8478]">點一個放進去，再自己改改：</p>
              <button v-for="(d, i) in ai.drafts" :key="i" type="button" class="text-left text-sm px-3 py-2 rounded-xl border bg-white"
                :class="text === d ? 'border-[#E6B422] bg-[#FFF9E6]' : 'border-[#EDE6D3] hover:border-[#E6B422]'" :data-test="`diary-ai-draft-${i}`" @click="text = d">{{ d }}</button>
            </div>
            <p v-if="ai.error" class="mt-1.5 text-xs text-[#B4533A]">{{ ai.error }}</p>
          </section>

          <!-- 每站讚／雷 -->
          <section v-if="events.length">
            <h4 class="text-sm font-bold mb-1">今天去的地方 <span class="font-normal text-[#8A8478]">按讚或踩雷，回國後會整理成排行</span></h4>
            <ul>
              <li v-for="e in events" :key="e.id" class="py-2 flex items-center gap-2 border-b border-[#F4F0E4] last:border-0">
                <span class="w-11 text-xs tabular-nums text-[#8A8478]">{{ e.time }}</span>
                <span class="flex-1 min-w-0 truncate text-sm">{{ e.title }}</span>
                <button type="button" class="w-9 h-9 rounded-full" :class="ratings[e.id!] === 'up' ? 'bg-[#E3F0D8] text-[#3E5A28]' : 'text-[#C9BF9F]'"
                  :aria-pressed="ratings[e.id!] === 'up'" :aria-label="`讚 ${e.title}`" data-test="diary-up" @click="rate(e.id!, 'up')">
                  <font-awesome-icon icon="fa-solid fa-thumbs-up" />
                </button>
                <button type="button" class="w-9 h-9 rounded-full" :class="ratings[e.id!] === 'down' ? 'bg-[#FBE3E3] text-[#B4533A]' : 'text-[#C9BF9F]'"
                  :aria-pressed="ratings[e.id!] === 'down'" :aria-label="`踩雷 ${e.title}`" data-test="diary-down" @click="rate(e.id!, 'down')">
                  <font-awesome-icon icon="fa-solid fa-thumbs-down" />
                </button>
              </li>
            </ul>
          </section>
          <div v-if="error" class="rounded-xl bg-red-50 text-red-600 text-sm px-4 py-3" data-test="diary-error">{{ error }}</div>
        </div>

        <footer class="px-5 py-3 border-t border-[#EDE6D3] shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <ScopeSave kind="seen" class="mb-3" />
          <button type="button" class="w-full h-12 rounded-xl bg-[#E6B422] text-[#2E2C29] font-black disabled:opacity-40" :disabled="saving || processing || empty" data-test="diary-save" @click="save">
            <font-awesome-icon v-if="saving" icon="fa-solid fa-spinner" spin class="mr-2" />{{ saving ? (newPhotos.length ? '上傳照片中…' : '儲存中…') : '存下今天' }}
          </button>
        </footer>
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import ScopeMark from './scope/ScopeMark.vue'
import ScopeSave from './scope/ScopeSave.vue'
import { computed, reactive, ref, toRef, watch } from 'vue'
import { withWait } from '../composables/useWait'
import { useDynamicZIndex } from '../composables/useZIndex'
import { useTripStore } from '../stores/trip'
import { useNotificationStore } from '../stores/notification'
import { shrinkImageDataUrl } from '../utils/imageResize'
import { diary, MAX_PHOTOS, MAX_TEXT, MOODS, myEntry, saveDiary, diaryName, storageReady, type DiaryPhoto, type Rating } from '../services/diary'
import { diaryShots, doneDiary, photoOf, type Shot } from '../services/arrive'
import { getCloudUser } from '../services/cloudSync'
import { suggestDiary } from '../services/diaryAi'
import { toAiError } from '../services/geminiClient'
import { useAiAvailable } from '../composables/useAiAvailable'

const props = defineProps<{ isOpen: boolean; dayIndex: number; date: string }>()
const emit = defineEmits<{ (e: 'close'): void; (e: 'saved'): void }>()
const { zIndex } = useDynamicZIndex(toRef(props, 'isOpen'))
const store = useTripStore()
const notify = useNotificationStore()

const text = ref('')
const mood = ref('')
const ratings = ref<Record<string, Rating>>({})
const keep = ref<DiaryPhoto[]>([])
const newPhotos = ref<string[]>([])
const processing = ref(false)
const saving = ref(false)
const error = ref('')

const day = computed(() => store.days[props.dayIndex])
const aiAvailable = useAiAvailable()
const ai = reactive({ loading: false, drafts: [] as string[], error: '' })
let aiCtl: AbortController | null = null
const events = computed(() => [...(day.value?.events || [])].filter(e => e.id && e.category !== 'flight' && e.category !== 'transport').sort((a, b) => a.time.localeCompare(b.time)))
const shownPhotos = computed(() => [...keep.value, ...newPhotos.value.map(url => ({ url }))])
const empty = computed(() => !text.value.trim() && !mood.value && !shownPhotos.value.length && !Object.keys(ratings.value).length)
const photoHint = computed(() => diary.cloud && !storageReady() ? '照片儲存（Firebase Storage）還沒設定好，這次先存文字。' : '')

watch(() => props.isOpen, open => {
  if (!open) return
  const e = myEntry(props.date)
  text.value = e?.text || ''
  mood.value = e?.mood || ''
  ratings.value = { ...(e?.ratings || {}) }
  keep.value = [...(e?.photos || [])]
  newPhotos.value = []
  void bringShots()
  error.value = ''
  aiCtl?.abort()
  Object.assign(ai, { loading: false, drafts: [], error: '' })
})

// 抵達時拍的照片先放進來，不要的可以拿掉
const shots = ref<Shot[]>([])
async function bringShots() {
  shots.value = []
  const date = props.date, list = diaryShots(store.id, date).slice(0, MAX_PHOTOS - keep.value.length), side = diary.cloud ? 1600 : 800
  const pics = await Promise.all(list.map(async s => { const p = await photoOf(s); return p && shrinkImageDataUrl(p, side, 0.82, 0) })).catch(() => [])
  if (!props.isOpen || props.date !== date) return
  const room = MAX_PHOTOS - shownPhotos.value.length
  shots.value = list.filter((_, i) => pics[i]).slice(0, Math.max(0, room))
  newPhotos.value.push(...pics.filter(Boolean).slice(0, Math.max(0, room)))
}

async function askAi() {
  aiCtl?.abort()
  aiCtl = new AbortController()
  ai.loading = true
  ai.error = ''
  try {
    const drafts = await suggestDiary({
      place: store.settings.destination?.city || store.title,
      dateStr: day.value?.dateStr,
      stops: events.value.map(e => ({ id: e.id, time: e.time, title: e.title })),
      ratings: ratings.value,
      mood: mood.value,
      text: ai.drafts.includes(text.value) ? '' : text.value,
      photo: newPhotos.value[0],
    }, { config: store.settings.aiSettings || null, signal: aiCtl.signal })
    if (!drafts.length) throw new Error('AI 這次沒寫出來，再按一次試試')
    ai.drafts = drafts
  } catch (e) {
    const err = toAiError(e)
    if (err.kind !== 'aborted') ai.error = err.message
  } finally {
    ai.loading = false
  }
}

const readFile = (f: File) => new Promise<string>((resolve, reject) => {
  const r = new FileReader()
  r.onload = () => resolve(String(r.result))
  r.onerror = reject
  r.readAsDataURL(f)
})

async function onFiles(ev: globalThis.Event) {
  const input = ev.target as HTMLInputElement
  const files = Array.from(input.files || []).slice(0, MAX_PHOTOS - shownPhotos.value.length)
  input.value = ''
  if (!files.length) return
  processing.value = true
  try {
    // 雲端存 1600px；本機行程存在裝置上，縮小一點
    const side = diary.cloud ? 1600 : 800
    for (const f of files) newPhotos.value.push(await shrinkImageDataUrl(await readFile(f), side, 0.82, 0))
  } catch (e) {
    console.error(e)
    error.value = '照片讀不出來，換一張試試'
  } finally {
    processing.value = false
  }
}

const removePhoto = (i: number) => {
  if (i < keep.value.length) keep.value.splice(i, 1)
  else newPhotos.value.splice(i - keep.value.length, 1)
}

const rate = (id: string, r: Rating) => {
  const next = { ...ratings.value }
  if (next[id] === r) delete next[id]
  else next[id] = r
  ratings.value = next
}

async function save() {
  saving.value = true
  error.value = ''
  try {
    const user = getCloudUser()
    const name = diary.cloud && user ? diaryName(user.uid, user.name) : '我'
    const add = diary.cloud && !storageReady() ? [] : newPhotos.value
    await withWait(add.length ? '正在上傳照片' : '正在儲存日記', () => saveDiary(props.date, { text: text.value, mood: mood.value, ratings: ratings.value, keep: keep.value, add }, name))
    if (add.length || !newPhotos.value.length) void doneDiary(shots.value).catch(e => console.warn('[arrive]', e))
    notify.add('記下來了，明天見！', 'success')
    emit('saved')
    emit('close')
  } catch (e: any) {
    console.error(e)
    const code = String(e?.code || '')
    error.value = code.includes('unauthorized') || code.includes('permission')
      ? '沒有權限存檔：請確認已重新發布 firestore.rules 與 storage.rules'
      : e?.name === 'QuotaExceededError' ? '這台裝置的空間不夠存照片，少放一張或把行程上傳到雲端'
      : (e?.message || '存檔失敗，請稍後再試')
  } finally {
    saving.value = false
  }
}

const close = () => { if (!saving.value) { aiCtl?.abort(); emit('close') } }
</script>
