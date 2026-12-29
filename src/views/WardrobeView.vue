<template>
  <!-- 阿琵的衣櫃：圖鑑收集到的裝扮和背景，換好可以存成幾套，手札也能貼 -->
  <div class="h-full overflow-y-auto bg-[#FDFCF6] text-[#33312D]" data-test="wardrobe-view">
    <div class="max-w-[1080px] mx-auto px-4 md:pt-[max(16px,env(safe-area-inset-top))] pb-[calc(120px+env(safe-area-inset-bottom))]">
      <header class="flex items-center gap-2">
        <RouterLink :to="{ path: '/passport', query: { tab: 'collect' } }" class="-ml-2 h-11 min-w-11 shrink-0 rounded-full flex items-center justify-center gap-1.5" aria-label="看圖鑑" data-test="wardrobe-back"><font-awesome-icon icon="fa-solid fa-chevron-left" /><span class="md:hidden text-sm font-bold">圖鑑</span></RouterLink>
        <div class="hidden md:flex flex-1 min-w-0 items-center gap-2.5"><h1 class="text-2xl font-black">阿琵的衣櫃</h1><ScopeMark kind="me" /></div>
        <span class="ml-auto shrink-0 text-sm text-[#6E695F] tabular-nums" data-test="wardrobe-count">收集到 {{ owned.size }} / {{ TOTAL }}</span>
      </header>

      <div class="md:mt-3 grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:gap-6 md:items-start">
        <div class="sticky top-0 z-10 -mx-1.5 px-1.5 bg-[#FDFCF6] pt-1 pb-2 md:top-4">
          <DollStage ref="stage" data-tour="wardrobe" :on="shown.on" :bg="shown.bg" class="h-[clamp(180px,32vh,300px)] md:h-auto md:aspect-[362/280] rounded-[22px]" />
          <p v-if="trial?.cost" class="mt-2 min-h-11 rounded-2xl bg-[#FFF4D2] px-3.5 py-2 text-sm flex items-center gap-2" role="status" data-test="wardrobe-trial">
            <span class="flex-1">試穿「{{ trial.name }}」。<template v-if="points >= trial.cost">換了還剩 {{ points - trial.cost }} 點</template><template v-else>要 {{ trial.cost }} 點，還差 {{ trial.cost - points }} 點</template></span>
            <button type="button" class="shrink-0 h-9 px-3 rounded-xl font-bold bg-white" data-test="wardrobe-untry" @click="trial = null">脫下</button>
            <button v-if="points >= trial.cost" type="button" class="shrink-0 h-9 px-3 rounded-xl font-bold bg-[#2E2C29] text-white" data-test="wardrobe-buy" @click="buy">用 {{ trial.cost }} 點換</button>
          </p>
          <p v-else-if="trial" class="mt-2 min-h-11 rounded-2xl bg-[#FFF4D2] px-3.5 py-2 text-sm flex items-center gap-2" role="status" data-test="wardrobe-trial">
            <span class="flex-1">試穿「{{ trial.name }}」。{{ trial.how }}就能收進衣櫃<template v-if="trial.goal > 1">，現在 {{ trial.have }} / {{ trial.goal }}</template></span>
            <button type="button" class="shrink-0 h-9 px-3 rounded-xl font-bold bg-white" data-test="wardrobe-untry" @click="trial = null">脫下</button>
          </p>
          <div v-else class="mt-2 flex gap-2">
            <button type="button" class="flex-1 min-w-0 h-11 rounded-2xl text-sm font-bold" :class="atHome ? 'bg-[#E3ECD6] text-[#3E5124]' : 'bg-[#2E2C29] text-white'" :disabled="atHome" data-test="wardrobe-home" @click="toHome"><font-awesome-icon v-if="atHome" icon="fa-solid fa-check" class="mr-1" />{{ atHome ? '在主畫面' : '放主畫面' }}</button>
            <button type="button" class="h-11 px-3 rounded-2xl border border-[#E0D8C3] bg-white text-sm font-bold" data-test="wardrobe-save" @click="save">存這一套</button>
            <button type="button" class="h-11 px-3 rounded-2xl border border-[#E0D8C3] bg-white text-sm font-bold" data-test="wardrobe-shuffle" @click="shuffle">隨便搭</button>
            <button type="button" class="h-11 px-3 rounded-2xl border border-[#E0D8C3] bg-white text-sm font-bold disabled:opacity-45" :disabled="!Object.keys(shown.on).length" data-test="wardrobe-clear" @click="change({ on: {} })">全脫掉</button>
          </div>
        </div>

        <div class="min-w-0 flex flex-col gap-4">
          <section class="rounded-2xl bg-white ring-1 ring-[#EDE6D3] px-4 py-3" data-test="wardrobe-home-card">
            <h2 class="font-bold">主畫面的阿琵</h2>
            <p class="mt-0.5 text-sm text-[#6E695F]">{{ atHome ? '跟現在這一套一樣。' : homeLook ? `還穿著「${homeLook.name}」。喜歡現在這一套，就按「放主畫面」。` : '跟著現在穿的。' }}</p>
            <div class="mt-3 text-sm font-bold" id="home-back">{{ isPhone ? '中間按鈕的背景' : '左上角頭像的背景' }}</div>
            <div class="mt-1.5 grid grid-cols-2 gap-2" role="radiogroup" aria-labelledby="home-back">
              <button v-for="b in HOME_BACKS" :key="b.id" type="button" role="radio" :aria-checked="back === b.id" class="min-h-14 px-3 py-2 rounded-xl text-left" :class="back === b.id ? 'bg-[#2E2C29] text-white' : 'bg-[#F3ECDA]'" :data-test="`home-back-${b.id}`" @click="setHomeBack(b.id)"><b class="block text-sm">{{ b.name }}</b><span class="block text-xs leading-snug" :class="back === b.id ? 'text-white/80' : 'text-[#6E695F]'">{{ b.hint }}</span></button>
            </div>
          </section>
          <section class="rounded-2xl bg-white ring-1 ring-[#EDE6D3] px-4 py-3 flex items-center gap-4" data-test="wardrobe-points">
            <p class="shrink-0 text-center"><b class="block text-[28px] leading-none font-black tabular-nums">{{ points }}</b><span class="text-xs text-[#6E695F]">點可以用</span></p>
            <p class="flex-1 min-w-0 text-sm text-[#6E695F]">圖鑑每張貼紙 {{ POINTS.sticker }} 點，每個成就 {{ POINTS.ach }} 點，拿來換生活服裝。</p>
          </section>

          <section v-if="looks.length" data-test="wardrobe-looks">
            <h2 class="mb-2 font-bold">存好的穿搭 <span class="font-normal text-sm text-[#6E695F]">{{ looks.length }} / {{ MAX_LOOKS }}，手札也能貼</span></h2>
            <div class="flex gap-2.5 overflow-x-auto no-scrollbar -mx-4 px-4 md:mx-0 md:px-0.5 py-0.5">
              <button v-for="l in looks" :key="l.id" type="button" class="relative w-[88px] shrink-0 rounded-2xl bg-white p-1 pb-1.5 ring-1" :class="same(l) ? 'ring-3 ring-[#E6B422]' : 'ring-[#EDE6D3]'" :aria-pressed="same(l)" data-test="wardrobe-look" @click="useLook(l)">
                <LookCard :on="cleanOutfit(l.on, owned)" :bg="l.bg" class="w-full rounded-xl" />
                <span class="mt-1 block text-[13px] font-bold truncate">{{ l.name }}</span>
                <span v-if="l.id === homeLook?.id" class="absolute right-2 top-2 w-6 h-6 rounded-full bg-[#2E2C29] text-white text-[11px] flex items-center justify-center" data-test="wardrobe-home-mark"><font-awesome-icon icon="fa-solid fa-house" /><span class="sr-only">放在主畫面</span></span>
              </button>
            </div>
            <form v-if="editing" class="mt-2 flex gap-2" data-test="wardrobe-edit" @submit.prevent="nameEl?.blur()">
              <input ref="nameEl" :key="editing.id" :value="editing.name" :maxlength="NAME_MAX" aria-label="這套的名字" class="flex-1 min-w-0 h-11 px-3 rounded-xl border border-[#E0D8C3] bg-white text-base" data-test="wardrobe-name" @change="renameLook(editing.id, ($event.target as HTMLInputElement).value)" />
              <button type="button" class="shrink-0 h-11 px-3.5 rounded-xl border border-[#E0D8C3] bg-white text-sm font-bold text-[#B03030]" data-test="wardrobe-delete" @click="askRemove(editing)">刪除</button>
            </form>
          </section>

          <section>
            <div class="flex gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4 md:mx-0 md:px-0 md:flex-wrap" role="tablist" aria-label="部位">
              <button v-for="t in TABS" :key="t.id" type="button" role="tab" :aria-selected="tab === t.id" class="relative shrink-0 h-11 min-w-11 px-3.5 rounded-full text-sm font-bold" :class="tab === t.id ? 'bg-[#2E2C29] text-white' : 'bg-white border border-[#EDE6D3]'" :data-test="`wardrobe-tab-${t.id}`" @click="tab = t.id">
                {{ t.name }}<i v-if="fresh(t.id)" class="absolute right-1 top-1 w-2.5 h-2.5 rounded-full bg-[#C23B3B]"><span class="sr-only">有新的</span></i>
              </button>
            </div>
            <section v-for="s in sections" :key="s.id" class="mt-4" :data-test="`wardrobe-group-${s.id}`">
              <h2 v-if="s.name" class="mb-2 font-bold">{{ s.name }} <span class="font-normal text-sm text-[#6E695F]">{{ s.hint }}</span></h2>
              <div class="grid gap-2.5" :class="tab === 'bg' || tab === 'set' ? 'grid-cols-2 lg:grid-cols-3' : 'grid-cols-3 lg:grid-cols-4'">
              <button v-for="g in s.items" :key="g.key" type="button" class="relative flex flex-col rounded-2xl bg-white p-1.5 pb-2 text-center ring-1" :class="g.on ? 'ring-3 ring-[#E6B422]' : 'ring-[#EDE6D3]'" :aria-pressed="g.on" :data-test="`gear-${g.key}`" @click="pick(g)">
                <!-- eslint-disable-next-line vue/no-v-html -- 都是 App 自己畫的圖 -->
                <span class="block rounded-xl overflow-hidden [&>svg]:w-full [&>svg]:h-full" :class="[tab === 'bg' ? 'aspect-[362/280]' : 'aspect-square p-2 bg-[#F6F1E3]', g.owned ? '' : tab === 'bg' ? 'opacity-75' : 'opacity-50']" v-html="g.art"></span>
                <b class="mt-1.5 block text-sm">{{ g.name }}</b>
                <span class="block text-xs leading-snug text-[#6E695F] text-balance tabular-nums [word-break:keep-all]">{{ g.how }}</span>
                <span v-if="g.owned && (g.need || g.cost)" class="block text-xs font-bold text-[#4C7A34]"><font-awesome-icon icon="fa-solid fa-check" class="mr-1" />{{ g.cost ? '換到了' : '已收集' }}</span>
                <span v-if="!g.owned && !g.cost && g.goal > 1" class="block text-xs text-[#6E695F] tabular-nums">{{ g.have }} / {{ g.goal }}</span>
                <i v-if="isNew(g)" class="absolute right-1.5 top-1.5 px-1.5 rounded-full bg-[#C23B3B] text-white text-xs leading-5 font-bold not-italic">新</i>
                <span v-else-if="!g.owned" class="absolute right-2 top-2 w-6 h-6 rounded-full bg-[#2E2C29]/70 text-white text-[11px] flex items-center justify-center"><font-awesome-icon icon="fa-solid fa-lock" /><span class="sr-only">還沒拿到，可以試穿</span></span>
              </button>
              </div>
            </section>
            <p class="mt-3 text-sm text-[#6E695F]">{{ tab === 'bg' ? '去的地方越多，背景越多。' : '再點一次就脫下。' }}有鎖的也可以先試，拿到後就能留著。</p>
          </section>
        </div>
      </div>
    </div>
    <ConfirmModal :isOpen="ask.isOpen.value" :title="ask.title.value" :message="ask.message.value" :showCancel="ask.showCancel.value" @confirm="ask.confirm" @close="ask.close" />
  </div>
</template>

<script setup lang="ts">
import ScopeMark from '../components/scope/ScopeMark.vue'
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import ConfirmModal from '../components/ConfirmModal.vue'
import DollStage from '../components/mascot/DollStage.vue'
import LookCard from '../components/mascot/LookCard.vue'
import { backdropThumb } from '../components/mascot/backdrop'
import { dollSvg, wearThumb } from '../components/mascot/doll'
import { useLayoutMode } from '../composables/useLayoutMode'
import { useConfirmModal } from '../composables/useConfirmModal'
import { BACKS, POINTS, SETS, SLOTS, WEARS, type Gear, type Slot } from '../data/wardrobe'
import { collection, fillPastTrips } from '../services/collection'
import { buyGear, homeLook, looks, markGearSeen, newGear, owned, points, removeLook, renameLook, saveLook, setHomeLook, wear, wearing } from '../services/wardrobe'
import { HOME_BACKS, homeBack, setHomeBack } from '../services/homeBack'
import { useNotificationStore } from '../stores/notification'
import { useTripStore } from '../stores/trip'
import { cleanOutfit, MAX_LOOKS, NAME_MAX, outfitKey, progress, setKeys, wearKey, type Outfit, type SavedLook } from '../utils/wardrobe'

type Tab = Slot | 'set' | 'bg'
const TABS: { id: Tab; name: string }[] = [{ id: 'set', name: '套裝' }, ...SLOTS, { id: 'bg', name: '背景' }]
const TOTAL = WEARS.length + BACKS.length
const ask = useConfirmModal(), notify = useNotificationStore(), store = useTripStore()
const stage = ref<InstanceType<typeof DollStage> | null>(null)
const tab = ref<Tab>('hat')

/** 還沒拿到、正在試的那一件（或一套）：只給看，不會存 */
const trial = ref<{ key: string; name: string; how: string; have: number; goal: number; cost?: number; look: { on?: Outfit; bg?: string } } | null>(null)
const shown = computed(() => ({ ...wearing.value, ...trial.value?.look }))

const items = computed(() => {
  const slot = tab.value, list: (Gear & { on?: Outfit })[] = slot === 'bg' ? BACKS : slot === 'set' ? SETS : WEARS.filter(w => w.slot === slot)
  return list.map(({ on: whole, ...g }) => {
    const p = g.need ? progress(g.need, collection.value) : { have: 0, goal: 0 }
    // 點下去會變成什麼樣子：套裝是整身換掉，其他只換那一個部位
    const look: { on?: Outfit; bg?: string } = slot === 'bg' ? { bg: g.id } : { on: whole || { ...wearing.value.on, [slot]: g.id } }
    return {
      ...g, ...p, look, slot, key: `${slot}:${g.id}`,
      owned: whole ? setKeys(whole).every(k => owned.value.has(k)) : owned.value.has(`${slot}:${g.id}`),
      on: slot === 'bg' ? shown.value.bg === g.id : whole ? outfitKey(shown.value.on) === outfitKey(whole) : shown.value.on[slot as Slot] === g.id,
      art: slot === 'bg' ? backdropThumb(g.id) : whole ? dollSvg(whole) : wearThumb(slot, g.id),
    }
  })
})
type Item = (typeof items.value)[number]
const sections = computed<{ id: string; name: string; hint: string; items: Item[] }[]>(() => {
  if (tab.value === 'bg') return [{ id: 'bg', name: '', hint: '', items: items.value }]
  if (tab.value === 'set') return [{ id: 'set', name: '全身套裝', hint: '點一下整身換上，也能拆開搭', items: items.value }]
  return [
    { id: 'special', name: '特色服裝', hint: '去過、達成了就拿到', items: items.value.filter(g => g.need) },
    { id: 'daily', name: '生活服裝', hint: '用點數換', items: items.value.filter(g => !g.need) },
  ].filter(s => s.items.length)
})
/** 用點數換正在試的那一件，換到就直接穿著 */
function buy() {
  const t = trial.value
  if (!t || !buyGear(t.key)) return
  change(t.look)
  notify.add(`換到「${t.name}」了，還剩 ${points.value} 點`, 'success')
  stage.value?.jump()
}
function change(next: { on?: Outfit; bg?: string }) { trial.value = null; wear(next) }
function pick(g: Item) {
  // 還沒拿到、只是試穿的不算看過，之後拿到才標得出「新」
  if (g.owned) markGearSeen(g.slot === 'set' && g.look.on ? setKeys(g.look.on) : [g.key])
  if (!g.owned) trial.value = g.on ? null : g
  else if (g.on && g.slot !== 'bg') {
    // 再點一次就脫下
    const on = { ...wearing.value.on }
    if (g.slot !== 'set') delete on[g.slot]
    change({ on: g.slot === 'set' ? {} : on })
  } else change(g.look)
  if (g.slot === 'bg' || g.slot === 'set') stage.value?.jump()
  else stage.value?.react(g.slot)
}
function shuffle() {
  const one = <T,>(l: T[]) => l[Math.floor(Math.random() * l.length)], on: Outfit = {}
  for (const s of SLOTS) {
    const mine = WEARS.filter(w => w.slot === s.id && owned.value.has(wearKey(w.slot, w.id)))
    // 每個部位不一定要穿，不然每次都全身
    if (mine.length && Math.random() < .7) on[s.id] = one(mine).id
  }
  if (!Object.keys(on).length) on.hat = 'bamboo'
  change({ on, bg: one(BACKS.filter(b => owned.value.has(`bg:${b.id}`))).id })
  stage.value?.jump()
}

// ---- 存好的穿搭 ----
const same = (l: SavedLook) => !trial.value && l.bg === wearing.value.bg && outfitKey(cleanOutfit(l.on, owned.value)) === outfitKey(wearing.value.on)
const editId = ref(''), nameEl = ref<HTMLInputElement | null>(null)
/** 點選中的那套可以改名字、刪除 */
const editing = computed(() => looks.value.find(l => l.id === editId.value && same(l)))
function useLook(l: SavedLook) { change({ on: l.on, bg: l.bg }); editId.value = l.id; stage.value?.jump() }
async function save() {
  const have = looks.value.find(same)
  if (have) { editId.value = have.id; return void notify.add(`這一套已經存成「${have.name}」了`, 'info') }
  const look = saveLook()
  if (!look) return void notify.add(`最多存 ${MAX_LOOKS} 套，先刪掉一套再存`, 'warning')
  editId.value = look.id
  stage.value?.jump()
  await nextTick()
  nameEl.value?.focus()
  nameEl.value?.select()
}
/** 主畫面穿的就是現在這一套；一套都沒存時，主畫面本來就跟著現在穿的 */
const atHome = computed(() => !trial.value && (!homeLook.value || same(homeLook.value)))
const { isPhone } = useLayoutMode()
/** 還沒選過時，頭像跟著天氣，手機中間的按鈕跟著衣櫃 */
const back = computed(() => homeBack.value || (isPhone.value ? 'wardrobe' : 'weather'))
/** 一次做完：還沒存過就先存起來，再放到主畫面 */
function toHome() {
  const l = looks.value.find(same) || saveLook()
  if (!l) return void notify.add(`最多存 ${MAX_LOOKS} 套，先刪掉一套再放`, 'warning')
  editId.value = l.id
  setHomeLook(l.id)
  notify.add(`主畫面的阿琵換上「${l.name}」了`, 'success')
  stage.value?.jump()
}
const askRemove = (l: SavedLook) => ask.open('刪除這一套？', `「${l.name}」會從衣櫃拿掉。已經貼在手札上的不受影響。`, () => removeLook(l.id))

const freshSet = (on: Outfit) => setKeys(on).every(k => newGear.value.has(k))
const isNew = (g: Item) => (g.slot === 'set' ? !!g.look.on && freshSet(g.look.on) : newGear.value.has(g.key))
const fresh = (t: Tab) => (t === 'set' ? SETS.some(s => freshSet(s.on)) : [...newGear.value].some(k => k.startsWith(`${t}:`)))
onMounted(() => { void fillPastTrips(); tab.value = TABS.find(t => fresh(t.id))?.id || 'hat' })
// 導覽只是路過，新拿到的還是要標「新」
onBeforeUnmount(() => store.tour || markGearSeen(owned.value))
</script>
