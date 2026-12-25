<template>
  <!-- 還沒選檔案：怎麼從 Google 拿到清單 -->
  <div v-if="!lists.length" class="grid gap-4 md:gap-6" :class="wide && !portrait ? 'grid-cols-2' : ''">
    <section :class="CARD" class="p-4 md:p-5">
      <h2 class="text-[17px] font-bold mb-2">先跟 Google 拿清單</h2>
      <ol class="flex flex-col">
        <li v-for="(s, i) in HOW" :key="i" class="flex gap-3 py-2.5" :class="i ? 'border-t border-[#F0EADB]' : ''">
          <span class="w-7 h-7 shrink-0 rounded-full bg-[#FAF0D2] text-[#5C4500] text-sm font-black flex items-center justify-center">{{ i + 1 }}</span><span class="text-[15px] leading-relaxed">{{ s }}</span>
        </li>
      </ol>
      <a href="https://takeout.google.com/" target="_blank" rel="noopener" :class="BTN_SUB" class="mt-2 !h-12" data-test="plan-takeout">打開 Google 匯出頁<font-awesome-icon icon="fa-solid fa-arrow-up-right-from-square" /></a>
    </section>
    <div class="flex flex-col gap-3.5">
      <label :class="BTN_MAIN" class="cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-offset-2" :aria-disabled="busy">
        <font-awesome-icon :icon="busy ? 'fa-solid fa-spinner' : 'fa-solid fa-folder-open'" :spin="busy" />{{ busy ? '正在讀' : '選下載好的檔案' }}
        <input type="file" multiple class="sr-only" accept=".zip,.csv,.json,application/zip,text/csv,text/comma-separated-values,application/json" :disabled="busy" data-test="plan-import-file" @change="read" />
      </label>
      <p v-if="error" role="alert" class="rounded-2xl bg-[#FBE8E8] text-[#9A2C31] px-4 py-3 text-sm font-semibold" data-test="plan-import-error">{{ error }}</p>
      <p class="text-sm text-[#5F5A50] leading-relaxed">壓縮檔不用解開。檔案只在這台裝置上讀，不會上傳。</p>
      <p class="text-sm text-[#5F5A50] leading-relaxed">只有自己建立的清單會在檔案裡，別人分享給你的不會。只有幾個地方的話，用「搜尋地點」比較快。</p>
    </div>
  </div>

  <!-- 讀到了：確認要加哪些 -->
  <div v-else class="grid gap-4 md:gap-6" :class="wide && !portrait ? 'grid-cols-[minmax(0,.42fr)_minmax(0,.58fr)] items-start' : ''">
    <div class="flex flex-col gap-4 min-w-0" :class="wide && !portrait ? 'sticky top-0' : ''">
      <div v-if="lists.length > 1" role="group" aria-labelledby="imp-list">
        <div class="flex items-center gap-2 mb-1.5">
          <h2 id="imp-list" class="flex-1 text-base font-bold">選這趟要用的清單</h2>
          <button type="button" class="min-h-11 px-2 text-sm font-bold text-[#7A5B00] underline underline-offset-4" data-test="plan-import-all-lists" @click="allLists">{{ use.size === lists.length ? '全部不選' : '全部選' }}</button>
        </div>
        <div class="flex flex-wrap gap-2">
          <button v-for="(l, i) in lists" :key="i" type="button" class="max-w-full truncate" :class="chip(use.has(i))" :aria-pressed="use.has(i)" data-test="plan-import-list" @click="flip(i)">{{ l.name }} {{ l.places.length }}</button>
        </div>
      </div>
      <div v-if="cities.length && !f.trip" role="group" aria-labelledby="imp-city">
        <h2 id="imp-city" class="text-base font-bold mb-2">這趟去哪裡</h2>
        <div class="flex flex-wrap gap-2">
          <button v-for="c in cities" :key="c.name" type="button" :class="chip(c.name === city?.name)" :aria-pressed="c.name === city?.name" data-test="plan-import-city" @click="pickCity(c)">{{ c.name }} {{ c.near }}</button>
        </div>
      </div>
      <section v-if="city && (lost.length || finding)" :class="CARD" class="p-4 flex flex-col gap-2.5">
        <p class="text-[15px]" role="status" data-test="plan-import-lost">{{ finding ? `正在找位置，${finding.done} / ${finding.all}` : `${lost.length} 個還沒有位置，${f.trip ? '找到了才會出現在地圖上' : '找到了才能自動分天'}。` }}</p>
        <button v-if="finding" type="button" :class="BTN_SUB" @click="stopFind">先停</button>
        <button v-else type="button" :class="BTN_SUB" data-test="plan-import-find" @click="find"><font-awesome-icon icon="fa-solid fa-magnifying-glass" />幫我找位置</button>
        <p v-if="findNote" class="text-sm text-[#5F5A50]">{{ findNote }}</p>
        <p class="text-[13px] text-[#6E695F]">一個約 1 到 3 秒，會用名稱問 <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener" class="underline">OpenStreetMap</a>。不找也能先加。</p>
      </section>
      <section v-if="aiAvailable && picked.length" :class="CARD" class="p-4 flex flex-col gap-2.5" data-test="plan-import-ai">
        <p class="text-[15px]" role="status">{{ sorting ? 'AI 正在分類' : sortNote || '景點、吃、逛街是照店名猜的，錯的點一下就能改。' }}</p>
        <button v-if="sorting" type="button" :class="BTN_SUB" @click="stopSort">先停</button>
        <button v-else type="button" :class="BTN_SUB" data-test="plan-import-sort" @click="sort"><font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" />請 AI 重新分類，用 1 次 AI</button>
      </section>
      <div class="flex flex-col gap-2" :class="wide && !portrait ? '' : 'order-last'">
        <button v-if="wide" type="button" :class="BTN_MAIN" :disabled="!chosen.length || !!finding" data-test="plan-import-add" @click="add">{{ addText }}</button>
        <button type="button" :class="BTN_SUB" @click="reset">換一個檔案</button>
      </div>
    </div>

    <div class="flex flex-col gap-4 min-w-0">
      <p v-if="!use.size" class="py-6 text-center text-[#5F5A50]" data-test="plan-import-empty">檔案裡有 {{ lists.length }} 張清單，點一張就會列出裡面的地方。</p>
      <p v-if="over" class="rounded-2xl bg-[#FAF0D2] text-[#5C4500] px-4 py-3 text-sm font-semibold">一次最多加 {{ MAX_IMPORT }} 個，先取前面的。其他的可以取消幾張清單後再匯入一次。</p>
      <section v-for="g in groups" :key="g.id" :data-test="`plan-import-${g.id}`">
        <div class="flex items-center gap-2 mb-1.5">
          <h2 class="flex-1 text-base font-bold">{{ g.title }}</h2>
          <button type="button" class="min-h-11 px-2 text-sm font-bold text-[#7A5B00] underline underline-offset-4" @click="setAll(g.rows)">{{ g.rows.every(isOn) ? '全部不加' : '全部加' }}</button>
        </div>
        <div v-if="g.id === 'unsure'" role="group" aria-label="看不出類型的，全部改成" class="flex items-center gap-2 mb-2">
          <span class="text-sm text-[#5F5A50]">全部當成</span>
          <button v-for="(n, k) in KIND_NAME" :key="k" type="button" class="flex-1" :class="chip(g.rows.every(r => r.kind === k))" :aria-pressed="g.rows.every(r => r.kind === k)" :data-test="`plan-import-as-${k}`" @click="g.rows.forEach(r => { kinds[r.key] = k })">{{ n }}</button>
        </div>
        <div :class="CARD" class="px-2">
          <div v-for="(r, i) in g.rows" :key="r.key" class="flex items-center gap-2 min-h-[60px]" :class="i ? 'border-t border-[#F0EADB]' : ''" data-test="plan-import-row">
            <button type="button" role="checkbox" :aria-checked="isOn(r)" class="flex-1 min-w-0 min-h-[60px] py-2 pl-2 flex items-center gap-3 text-left" @click="on[r.key] = !isOn(r)">
              <span class="w-6 h-6 shrink-0 rounded-lg border-2 flex items-center justify-center text-xs" :class="isOn(r) ? 'bg-[#E6B422] border-[#E6B422] text-[#2E2C29]' : 'border-[#CFC6AE] text-transparent'"><font-awesome-icon icon="fa-solid fa-check" /></span>
              <span class="min-w-0"><span class="block text-base font-bold leading-snug break-words" :class="isOn(r) ? '' : 'text-[#6E695F]'">{{ r.name }}</span><span v-if="r.sub" class="block text-[13px] text-[#5F5A50] line-clamp-2">{{ r.sub }}</span></span>
            </button>
            <button type="button" class="shrink-0 min-w-14 h-11 px-2.5 rounded-xl text-[13px] font-bold" :class="KIND_CLASS[r.kind]" :aria-label="`${r.name}，類型是${KIND_NAME[r.kind]}，點一下換`" @click="kinds[r.key] = NEXT[r.kind]">{{ KIND_NAME[r.kind] }}</button>
          </div>
        </div>
      </section>
    </div>
    <div v-if="!wide" class="sticky pt-2.5 pb-[max(16px,env(safe-area-inset-bottom))] bg-[#FDFCF6]"
      :class="f.trip ? 'bottom-[calc(-20px-env(safe-area-inset-bottom))] -mb-[calc(20px+env(safe-area-inset-bottom))] -mx-4 px-4' : 'bottom-[calc(-1*max(24px,env(safe-area-inset-bottom)))] -mb-[max(24px,env(safe-area-inset-bottom))] -mx-5 px-5'">
      <button type="button" :class="BTN_MAIN" :disabled="!chosen.length || !!finding" data-test="plan-import-add" @click="add">{{ addText }}</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref } from 'vue'
import { CITIES } from '../../data/cities'
import { useAiAvailable } from '../../composables/useAiAvailable'
import { toAiError } from '../../services/geminiClient'
import { sortPlaces } from '../../services/planSort'
import { useTripStore } from '../../stores/trip'
import { searchPlaces } from '../../services/placeSearch'
import { distanceKm } from '../../services/tripCheck'
import { MAX_IMPORT, readGmapsFiles, type GmapsList, type GmapsPlace } from '../../utils/gmapsList'
import { guessPlace } from '../../utils/placeCategory'
import type { PlanStop, Point } from '../../utils/stepPlan'
import { BTN_MAIN, BTN_SUB, CARD, chip, useListImportHost } from './planFlow'

type Kind = PlanStop['category']
interface Row extends GmapsPlace { key: string; kind: Kind; sub: string; far: boolean; /** 飯店、車站先不加 */ skip: boolean; /** 照名字看不出類型 */ unsure: boolean }
interface City extends Point { name: string; country: string; near: number }

const HOW = [
  '打開 Google 匯出頁，按「取消全選」，再只勾「已儲存」（英文介面是 Saved）。',
  '拉到最下面按「下一步」，再按「建立匯出作業」。',
  '通常幾分鐘後會收到信，點信裡的連結下載。',
  '回到這裡，選剛剛下載的檔案。',
]
const KIND_NAME: Record<Kind, string> = { fun: '景點', food: '吃', shop: '逛街' }
const NEXT: Record<Kind, Kind> = { fun: 'food', food: 'shop', shop: 'fun' }
const KIND_CLASS: Record<Kind, string> = { fun: 'bg-[#FAF0D2] text-[#6B4F00]', food: 'bg-[#FBE8E8] text-[#9A2C31]', shop: 'bg-[#EAF1E1] text-[#46572F]' }
/** 離這趟的城市多遠以內算同一趟 */
const TRIP_KM = 120

const f = useListImportHost()
const wide = computed(() => !f.layout.isPhone.value)
const portrait = computed(() => f.layout.mode.value === 'tablet-portrait')
const lists = ref<GmapsList[]>([]), busy = ref(false), error = ref('')
const use = reactive(new Set<number>()), on = reactive<Record<string, boolean>>({}), kinds = reactive<Record<string, Kind>>({}), aiKinds = reactive<Record<string, Kind>>({}), found = reactive<Record<string, Point>>({})
const city = ref<City | null>(null), cityChosen = ref(false)
const flip = (i: number) => { if (!use.delete(i)) use.add(i); guessCity() }
const allLists = () => { if (use.size === lists.value.length) use.clear(); else lists.value.forEach((_, i) => use.add(i)); guessCity() }
/** 照選到的清單猜去哪裡；自己點過城市就不再改 */
function guessCity() {
  if (cityChosen.value && city.value) return
  // 從「挑選」進來的，城市已經選好了；清單裡都沒有那附近的才換
  const here = f.center.value
  const now = here && f.importFromPick.value ? { ...here, name: f.cityName.value, country: f.country.value, near: 0 } : null
  city.value = null
  city.value = now && (!points.value.length || points.value.some(p => distanceKm(now, p)! < TRIP_KM)) ? now : cities.value[0] || null
}

async function read(e: Event) {
  const input = e.target as HTMLInputElement, files = [...(input.files || [])]
  input.value = ''
  if (!files.length) return
  busy.value = true
  error.value = ''
  try {
    const got = await readGmapsFiles(files)
    if (!got.length) { error.value = '檔案裡沒有找到地圖上的地點。確認匯出時勾的是「已儲存」，再選一次。'; return }
    lists.value = got
    // 只有一張就直接用；很多張時從空的開始點，不用一張張取消
    if (got.length === 1) use.add(0)
    guessCity()
  } catch (err) {
    console.warn('[plan] 讀不了匯出檔', err)
    error.value = typeof DecompressionStream === 'undefined' ? '這台裝置的瀏覽器不能直接打開壓縮檔，先解開再選裡面的 csv 檔。' : '這個檔案打不開，重新下載一次試試。'
  } finally {
    busy.value = false
  }
}

const points = computed(() => lists.value.flatMap((l, i) => (use.has(i) ? l.places : [])).filter((p): p is GmapsPlace & Point => p.lat != null))
/** 清單裡的地方在哪些城市，多的排前面 */
const cities = computed<City[]>(() => {
  const n = new Map<(typeof CITIES)[number], number>()
  for (const p of points.value) {
    let best: (typeof CITIES)[number] | null = null, km = 60
    for (const c of CITIES) { const k = distanceKm(p, { lat: c[2], lng: c[3] })!; if (k < km) { km = k; best = c } }
    if (best) n.set(best, (n.get(best) || 0) + 1)
  }
  // 太宰府這種就在旁邊的併進福岡，不用另外選
  const out: City[] = city.value ? [{ ...city.value, near: 0 }] : []
  for (const [c, count] of [...n].sort((a, b) => b[1] - a[1])) {
    const at = { lat: c[2], lng: c[3] }, by = out.find(x => distanceKm(x, at)! < 35)
    if (by) by.near += count
    else out.push({ name: c[0], country: c[1], ...at, near: count })
  }
  return out.sort((a, b) => b.near - a.near).slice(0, 6)
})
const pickCity = (c: City) => { city.value = c; cityChosen.value = true }

const rows = computed<Row[]>(() => {
  const seen = new Set<string>(), out: Row[] = []
  lists.value.forEach((l, i) => {
    if (!use.has(i)) return
    for (const p of l.places) {
      const key = `${p.name}|${p.lat?.toFixed(3) ?? ''}`
      if (seen.has(key)) continue
      seen.add(key)
      const guess = guessPlace(p.name, l.name), at = p.lat != null ? p : found[key]
      const kind = kinds[key] || aiKinds[key] || guess.kind
      const odd = f.trip?.has(p.name, at || {}) ? '這趟已經有了' : guess.other === 'stay' ? '看起來是住宿，先不加' : guess.other === 'transport' ? '看起來是車站或機場，先不加' : ''
      out.push({
        ...p, ...(at ? { lat: at.lat, lng: at.lng } : {}), key, kind, skip: !!odd, unsure: !guess.sure && !aiKinds[key],
        far: !!at && (f.trip ? !f.trip.near(at as Point) : !!city.value && distanceKm(city.value, at as Point)! >= TRIP_KM),
        sub: [odd && on[key] === undefined ? odd : '', at ? '' : '還沒有位置', p.note || ''].filter(Boolean).join('，'),
      })
    }
  })
  return out
})
const isOn = (r: Row) => on[r.key] ?? (!r.far && !r.skip)
const setAll = (list: Row[]) => { const to = !list.every(isOn); list.forEach(r => { on[r.key] = to }) }
const groups = computed(() => {
  const near = rows.value.filter(r => !r.far && !r.unsure), unsure = rows.value.filter(r => !r.far && r.unsure), far = rows.value.filter(r => r.far)
  return [
    { id: 'unsure', title: `看不出類型的 ${unsure.length} 個`, rows: unsure },
    { id: 'near', title: `${unsure.length ? '其他' : ''}${f.trip ? '這趟附近的' : '想去的地方'}，選了 ${near.filter(isOn).length} / ${near.length}`, rows: near },
    { id: 'far', title: `離${f.trip ? '這趟行程' : city.value?.name}太遠，先不加`, rows: far },
  ].filter(g => g.rows.length)
})
const picked = computed(() => rows.value.filter(isOn))
const chosen = computed(() => picked.value.slice(0, MAX_IMPORT))
const over = computed(() => picked.value.length > MAX_IMPORT)
const addText = computed(() => (chosen.value.length ? `${chosen.value.length} 個全部加進${f.trip ? '備案' : '想去的地方'}` : use.size ? '先選要加的地方' : '先選清單'))

// ---- 沒有位置的，用名稱找 ----
const lost = computed(() => chosen.value.filter(r => r.lat == null))
const finding = ref<{ done: number; all: number } | null>(null), findNote = ref('')
let ctl: AbortController | null = null
const stopFind = () => ctl?.abort()
onBeforeUnmount(stopFind)
async function find() {
  const todo = [...lost.value], near = city.value
  let hit = 0
  const c = ctl = new AbortController()
  findNote.value = ''
  finding.value = { done: 0, all: todo.length }
  try {
    for (const r of todo) {
      const best = (await searchPlaces(r.name, { country: near?.country, near, signal: c.signal }))[0]
      // 沒有城市可以對照時，同名的可能在別的地方，不亂猜
      if (best && near && distanceKm(near, best)! < TRIP_KM) { found[r.key] = { lat: best.lat, lng: best.lng }; hit++ }
      finding.value.done++
    }
    findNote.value = hit === todo.length ? '' : `找到 ${hit} 個，其他的查不到${f.trip ? '，加進去後可以自己改地點' : '，分天時自己選放哪天'}。`
  } catch (e) {
    if (!c.signal.aborted) { console.warn('[plan] 找位置失敗', e); findNote.value = '搜尋服務沒有回應，等一下再試，或先加進去。' }
  } finally {
    finding.value = null
  }
}

// ---- 請 AI 分類：自己改過的不動 ----
const aiAvailable = useAiAvailable(), store = useTripStore()
const sorting = ref(false), sortNote = ref('')
let sortCtl: AbortController | null = null
const stopSort = () => { sortCtl?.abort(); sortCtl = null; sorting.value = false }
onBeforeUnmount(stopSort)
async function sort() {
  const list = [...chosen.value], my = sortCtl = new AbortController()
  sorting.value = true
  sortNote.value = ''
  try {
    const out = await sortPlaces(list.map(r => r.name), { city: city.value?.name, config: store.settings.aiSettings || null, signal: my.signal })
    if (sortCtl !== my) return
    list.forEach((r, i) => { if (out[i]) aiKinds[r.key] = out[i]! })
    const left = out.filter(k => !k).length
    sortNote.value = left ? `分好了，有 ${left} 個 AI 也認不出來。` : '分好了，錯的點一下就能改。'
  } catch (e) {
    const err = toAiError(e)
    if (sortCtl === my && err.kind !== 'aborted') sortNote.value = err.message
  } finally {
    if (sortCtl === my) { sortCtl = null; sorting.value = false }
  }
}

const reset = () => {
  sortNote.value = ''
  stopFind()
  stopSort()
  lists.value = []
  use.clear()
  cityChosen.value = false
  for (const r of [on, kinds, aiKinds, found]) for (const k in r) delete r[k]
  city.value = null
  findNote.value = ''
}
const add = () => {
  const list = chosen.value.map(({ name, kind, note, lat, lng, mapUrl }) => ({ name, kind, note, mapUrl, ...(lat != null ? { lat, lng } : {}) }))
  const c = city.value
  if (!c) f.setOther('')
  else if (c.name !== f.cityName.value) f.setOther(c.name, c.country, { lat: c.lat, lng: c.lng })
  void f.go(f.importFromPick.value ? 'pick' : 'dates')
  f.addPlaces(list)
}
</script>
