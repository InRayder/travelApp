<template>
  <!-- 請 Claude 寫一本長篇：連好 Claude 的複製一句話；沒連的複製規則、貼回來 -->
  <div class="flow" data-test="long-ask">
    <h2>請 Claude 寫一本長篇</h2>
    <p class="m">四個角色、六章，每個角色都有人設。劇情不會先給你看，只有程式會檢查，所以你也能一起玩。</p>
    <h3>長度</h3><div class="opts"><button v-for="x in SIZES" :key="x" type="button" :aria-pressed="size === x" :data-test="`long-size-${x}`" @click="size = x">{{ x }}<small>{{ x === '長一點' ? '每人約 3000 到 5000 字' : '每人約 1000 到 2000 字' }}</small></button></div>
    <h3>氣氛</h3><div class="opts three"><button v-for="x in LONG_MOODS" :key="x" type="button" :aria-pressed="mood === x" @click="mood = x">{{ x }}</button></div>
    <h3>難度</h3><div class="opts three"><button v-for="x in LEVELS" :key="x" type="button" :aria-pressed="lv === x" @click="lv = x">{{ x }}</button></div>
    <p class="m">隨便看看的隊伍，每 100 隊大約有 {{ LONG_LEVELS[lv][0] }} 到 {{ LONG_LEVELS[lv][1] - 1 }} 隊過不了關。</p>
    <h3>故事發生在哪裡？</h3>
    <div class="opts one">
      <button type="button" :aria-pressed="fit" :disabled="!anySpot" data-test="long-fit" @click="fit = true">貼合旅程景點<small>{{ anySpot ? '每一章都發生在那天會去的地方。臨時改行程也玩得下去。' : '這幾天還沒排景點，先不能選。' }}</small></button>
      <button type="button" :aria-pressed="!fit" data-test="long-nofit" @click="fit = false">不用貼合<small>去哪裡玩都說得通，換個城市還能再玩。</small></button>
    </div>
    <div v-if="fit && split" class="who" data-test="long-split"><b>六章會這樣分</b><p class="m">讀你們第 {{ from + 1 }} 到第 {{ from + days }} 天的行程。只給 Claude 景點名稱和第幾天。</p><ol class="mt-1"><li v-for="(l, c) in split" :key="c">第{{ Z[c] }}章：{{ l.length ? l.join('、') : '自由發揮' }}</li></ol></div>

    <div v-if="link === 'ready'" class="flow" data-test="long-linked"><h3>交給 Claude</h3><p>複製下面這句，貼到 Claude 聊天送出。寫好、檢查過，就會自己出現在書架上。長篇字很多，會寫一陣子。</p><p class="who" data-test="long-say">{{ say }}</p><button type="button" class="go" data-test="long-copy-say" @click="copyText(say)">複製這句</button></div>
    <p v-else>{{ link === 'old' ? '你的 Claude 是以前連的，還不能寫劇本。先中斷，再重新連接一次就可以。' : '連接 Claude 之後，在聊天說一句就好，不用貼來貼去。' }}<button type="button" class="lk !text-[#F2B91D]" @click="trip.setSettingsOpen(true, 'services')">{{ link === 'old' ? '去重新連接' : '去連接' }}</button></p>

    <button v-if="link === 'ready' && !byHand" type="button" class="lk" data-test="long-by-hand" @click="byHand = true">改用複製規則、貼回來</button>
    <template v-else>
      <h3>一、把規則交給 Claude</h3><button type="button" class="tg" data-test="long-copy" @click="copyText(longRules(want))">複製規則</button>
      <h3>二、把它寫的整段貼回來</h3>
      <textarea v-model="code" rows="3" spellcheck="false" autocapitalize="off" placeholder="貼在這裡，先不要看內容" aria-label="Claude 寫的長篇" data-test="long-code"></textarea>
      <button type="button" class="tg" :disabled="!code.trim()" data-test="long-check-book" @click="check">檢查能不能玩</button>
      <div v-if="list.length" class="sheet !bg-[#F6DCD6] !font-sans" role="alert" data-test="long-problems"><b>還不能玩，有 {{ list.length }} 個地方要改</b><p v-for="x in list" :key="x" class="!mt-1 text-[16px]">{{ x }}</p><button type="button" class="go mt-3" @click="copyText(longFix(list))">複製問題，請 Claude 改</button></div>
      <div v-if="made" class="sheet !bg-[#E3ECD6] !font-sans" role="status" data-test="long-ok"><b>「{{ made.t }}」可以玩</b><p class="text-[16px]">難度 {{ made.lv }}。格式、景點、線索、推理、好不好讀都檢查過了。</p><button type="button" class="go mt-3" :disabled="busy" data-test="long-add" @click="add">放到書架上</button></div>
    </template>
    <textarea v-if="manual" :value="manual" readonly rows="4" aria-label="要貼給 Claude 的字" @focus="($event.target as HTMLTextAreaElement).select()"></textarea>
    <button type="button" class="lk" @click="emit('close')">先不寫了</button>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { LONG_LEVELS, LONG_MOODS, LONG_SIZES, longFix, longProblems, longRules, parseLong, spotsByChapter, toPlay, type LongPlay, type LongSize } from '../../../../shared/longBook'
import type { LevelName, MoodName } from '../../../../shared/scriptBook'
import { addLong } from '../../../services/scriptBooks'
import { useNotificationStore } from '../../../stores/notification'
import { useTripStore } from '../../../stores/trip'
import { CHAPTERS as Z } from '../../../utils/longGame'
import { useClaudeLink } from '../../connector/useClaudeLink'
import { useAct } from '../useAct'
import { tripSpots } from './tripSpots'

const props = defineProps<{ /** 從第幾天開始，從 0 算 */ from: number; days: number }>()
const emit = defineEmits<{ close: []; added: [id: string] }>()
const trip = useTripStore(), notify = useNotificationStore(), { busy, run } = useAct()
const SIZES = Object.keys(LONG_SIZES) as LongSize[], LEVELS = Object.keys(LONG_LEVELS) as LevelName[]
const mood = ref<MoodName>('溫馨'), lv = ref<LevelName>('普通'), size = ref<LongSize>('長一點')
const spots = computed(() => tripSpots(trip.days, props.from, props.days)), anySpot = computed(() => spots.value.some(l => l.length)), fit = ref(anySpot.value)
const split = computed(() => spotsByChapter(spots.value))
const want = computed(() => ({ mood: mood.value, lv: lv.value, size: size.value, spots: fit.value ? spots.value : null }))
const link = useClaudeLink(), byHand = ref(false), manual = ref('')
const say = computed(() => `幫我在 Easy Trip 寫一本新的長篇劇本殺：${size.value}，氣氛${mood.value}，難度${lv.value}。${fit.value ? `要貼合景點。${spots.value.map((l, d) => l.length ? `第 ${d + 1} 天去${l.join('、')}。` : `第 ${d + 1} 天沒有景點。`).join('')}` : '不用貼合景點。'}寫好直接存進去，不要告訴我劇情。`)

const code = ref(''), list = ref<string[]>([]), raw = ref<unknown>(), made = computed((): LongPlay | undefined => raw.value ? toPlay(raw.value) : undefined)
watch([code, want], () => { list.value = []; raw.value = undefined })
function check() {
  const b = parseLong(code.value)
  list.value = longProblems(b, want.value)
  raw.value = list.value.length ? undefined : b
}
const add = () => run(async () => { const id = await addLong(raw.value, want.value); notify.add('放到書架上了', 'success', 3500); emit('added', id) })
async function copyText(text: string) {
  try { await navigator.clipboard.writeText(text); manual.value = ''; notify.add('複製好了，貼到 Claude 送出就可以', 'success', 3500) } catch { manual.value = text; notify.add('不能自動複製，請點最下面那格全選後複製', 'info', 5000) }
}
</script>
