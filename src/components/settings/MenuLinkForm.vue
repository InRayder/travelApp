<template>
  <div class="max-w-xl space-y-3" data-test="link-form">
    <button type="button" class="h-11 -ml-2 px-2 text-sm font-bold text-[#6E695F]" @click="emit('done')"><font-awesome-icon icon="fa-solid fa-chevron-left" class="mr-1.5 text-xs" />回到選單</button>
    <h4 class="font-bold text-jp-dark">{{ link ? '修改連結' : '加自訂連結' }}</h4>

    <template v-if="!link">
      <div class="lbl">從常用的開始</div>
      <div class="flex flex-wrap gap-2">
        <button v-for="p in PRESETS" :key="p.name" type="button" class="chip" @click="Object.assign(f, p)">{{ p.name }}</button>
      </div>
    </template>

    <label class="lbl" for="link-url">網址</label>
    <textarea id="link-url" v-model="f.url" rows="2" inputmode="url" autocapitalize="off" spellcheck="false" placeholder="https://" class="field break-all" data-test="link-url" @change="guessName"></textarea>
    <p v-if="f.url.trim() && problem" class="text-xs text-[#C2363B]" role="alert">{{ problem }}</p>
    <p v-else-if="hasVars && !problem" class="text-xs text-[#6E695F] break-all" data-test="link-preview">這趟會打開：{{ readable }}</p>
    <div class="flex flex-wrap items-center gap-2">
      <span class="text-xs text-[#6E695F]">插入這趟的</span>
      <button v-for="v in LINK_VARS" :key="v" type="button" class="chip" :data-test="`link-var-${v}`" @click="insert(v)">{{ v }}</button>
    </div>

    <label class="lbl" for="link-name">名稱</label>
    <input id="link-name" v-model="f.name" :maxlength="LINK_NAME_MAX" placeholder="例如 租車訂單" class="field" data-test="link-name" />

    <div class="lbl">圖示和顏色</div>
    <div class="flex flex-wrap gap-2">
      <button v-for="i in LINK_ICONS" :key="i.id" type="button" class="w-11 h-11 rounded-xl text-[#2E2C29] border-2" :class="f.icon === i.id ? 'border-[#2E2C29]' : 'border-transparent'" :style="{ background: f.color }" :aria-label="`圖示：${i.label}`" :aria-pressed="f.icon === i.id" @click="f.icon = i.id"><font-awesome-icon :icon="`fa-solid fa-${i.id}`" /></button>
    </div>
    <div class="flex flex-wrap gap-2">
      <button v-for="c in LINK_COLORS" :key="c.id" type="button" class="w-11 h-11 rounded-full border-2" :class="f.color === c.id ? 'border-[#2E2C29]' : 'border-[#E6DDC8]'" :style="{ background: c.id }" :aria-label="`顏色：${c.label}`" :aria-pressed="f.color === c.id" @click="f.color = c.id"></button>
    </div>

    <div class="lbl">什麼時候顯示</div>
    <div class="grid grid-cols-2 gap-2">
      <button type="button" class="seg" :class="{ on: !f.trip }" :aria-pressed="!f.trip" @click="f.trip = ''">每一趟都顯示</button>
      <button type="button" class="seg" :class="{ on: f.trip }" :aria-pressed="!!f.trip" data-test="link-this-trip" @click="f.trip ||= store.id">{{ f.trip && f.trip !== store.id ? '只在原本那趟' : '只在這一趟' }}</button>
    </div>

    <template v-if="!link">
      <div class="lbl">放在哪裡</div>
      <div class="grid grid-cols-2 gap-2">
        <button type="button" class="seg" :class="{ on: place === 'bar' }" :aria-pressed="place === 'bar'" data-test="link-bar" @click="place = 'bar'">選單列</button>
        <button type="button" class="seg" :class="{ on: place === 'more' }" :aria-pressed="place === 'more'" @click="place = 'more'">更多</button>
      </div>
      <p v-if="place === 'bar' && pushed" class="text-xs text-[#6E695F]">手機選單列只放 {{ BAR_SIZE.phone }} 個，「{{ pushed }}」會改從「更多」打開。</p>
    </template>

    <button type="button" class="w-full h-12 rounded-xl bg-[#E6B422] text-[#2E2C29] font-bold disabled:opacity-50" :disabled="!!problem || !f.name.trim()" data-test="link-save" @click="save">存起來</button>
    <button v-if="link" type="button" class="w-full h-11 rounded-xl text-sm font-bold text-[#C2363B]" data-test="link-remove" @click="emit('remove', link.id)">刪除這個連結</button>
    <p class="text-xs text-[#6E695F]">只有你自己看得到。點了會開新分頁。</p>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { BAR_SIZE, LINK_COLORS, LINK_ICONS, type MenuLink } from '../../data/menuItems'
import { linkVars } from '../../services/menu'
import { useTripStore } from '../../stores/trip'
import { fillLink, LINK_NAME_MAX, LINK_VARS, linkProblem, nameFromUrl, type Place } from '../../utils/menuPrefs'

/** link：要修改的；沒給就是新增。pushed：放進選單列時，手機上會被換到「更多」的那一個 */
const props = defineProps<{ link?: MenuLink; pushed?: string }>()
const emit = defineEmits<{ save: [link: MenuLink, place: Place]; remove: [id: string]; done: [] }>()
const store = useTripStore()

const PRESETS = [
  { name: '找祭典', url: 'https://www.google.com/search?q={城市}+祭典+{日期}', icon: 'ticket', color: '#F6E3D6' },
  { name: '查天氣', url: 'https://www.google.com/search?q={城市}+天氣', icon: 'link', color: '#DFE8F2' },
  { name: '共用相簿', url: 'https://photos.google.com/albums', icon: 'images', color: '#F4DCE0' },
]

const f = reactive({ name: '', url: '', icon: 'link', color: LINK_COLORS[0].id, trip: '', ...props.link })
const place = ref<Place>('more')
const problem = computed(() => linkProblem(f.url))
const filled = computed(() => fillLink(f.url, linkVars()))
/** 給人看的，不編碼 */
const readable = computed(() => { try { return decodeURI(filled.value) } catch { return filled.value } })
const hasVars = computed(() => filled.value !== f.url.trim())
const guessName = () => { if (!f.name.trim()) f.name = nameFromUrl(f.url) }
const insert = (v: string) => { f.url = `${f.url.trim()}{${v}}` }

function save() {
  const { trip, ...rest } = f
  emit('save', { ...rest, id: props.link?.id || `l_${crypto.randomUUID()}`, name: f.name.trim(), url: f.url.trim(), ...(trip ? { trip } : {}) }, place.value)
}
</script>

<style scoped>
.lbl { display: block; padding-top: 4px; font-size: 12px; font-weight: 700; color: #6E695F; }
.field { width: 100%; padding: 10px 12px; border-radius: 12px; border: 1px solid #E6DDC8; background: #fff; font-size: 16px; outline: none; }
.field:focus { border-color: #E6B422; }
.chip { min-height: 40px; padding: 0 14px; border-radius: 999px; background: #F3ECDA; font-size: 14px; font-weight: 700; color: #2E2C29; }
.seg { min-height: 44px; border-radius: 12px; border: 1px solid #E6DDC8; background: #fff; font-size: 14px; font-weight: 700; color: #6E695F; }
.seg.on { background: #2E2C29; border-color: #2E2C29; color: #fff; }
</style>
