<template>
  <!-- 把回顧內容整理成文字，貼給其他 AI 用；這裡不會呼叫 AI -->
  <div class="flex flex-col gap-4 pb-3" data-test="recap-export">
    <p class="text-sm text-[#6E695F]">把這趟的內容整理成文字，貼到 ChatGPT、Gemini、Claude 等 AI 寫成你要的樣子。不用 App 的 AI 次數。</p>

    <section>
      <h4 class="text-sm font-bold mb-2">想請 AI 寫什麼</h4>
      <div class="grid grid-cols-2 gap-2" role="radiogroup" aria-label="想請 AI 寫什麼">
        <button v-for="g in EXPORT_GOALS" :key="g.id" type="button" role="radio" :aria-checked="goal === g.id"
          class="h-11 rounded-xl border text-sm font-bold" :class="goal === g.id ? 'bg-[#2E2C29] text-white border-[#2E2C29]' : 'bg-white border-[#EDE6D3]'"
          :data-test="`recap-export-goal-${g.id}`" @click="goal = g.id">{{ g.label }}</button>
      </div>
    </section>

    <label v-if="hasOthers" class="flex items-start gap-2 text-sm">
      <input :checked="showOthers" type="checkbox" class="mt-1 w-4 h-4 accent-[#E6B422]" data-test="recap-export-others" @change="emit('update:showOthers', ($event.target as HTMLInputElement).checked)" />
      <span>也放旅伴的名字和日記<span class="block text-xs text-[#6E695F]">預設只放你自己寫的，要貼給其他 AI 前問過旅伴比較好。</span></span>
    </label>
    <label v-if="recap.spend.count" class="flex items-start gap-2 text-sm">
      <input v-model="showSpend" type="checkbox" class="mt-1 w-4 h-4 accent-[#E6B422]" data-test="recap-export-spend" />
      <span>放花費摘要<span class="block text-xs text-[#6E695F]">只有總額、每人和類別，不會列出每一筆。</span></span>
    </label>

    <section>
      <h4 class="text-sm font-bold mb-2">內容 <span class="font-normal text-[#6E695F]">可以先改再複製</span></h4>
      <textarea ref="box" v-model="draft" rows="12" aria-label="要給 AI 的內容" data-test="recap-export-text"
        class="w-full rounded-xl border border-[#EDE6D3] bg-white p-3 text-[16px] sm:text-sm leading-relaxed"></textarea>
      <p class="mt-1 text-xs text-[#6E695F]">不含住宿、航班編號、確認碼和收款資料。改了上面的選項，內容會重新整理。</p>
    </section>

    <button type="button" class="sticky bottom-2 z-10 w-full h-12 rounded-xl bg-[#E6B422] text-[#2E2C29] font-black shadow-md" data-test="recap-export-copy" @click="copy">
        <font-awesome-icon :icon="copied ? 'fa-solid fa-check' : 'fa-solid fa-copy'" class="mr-2" />{{ copied ? '複製好了，去貼給 AI' : '複製文字' }}
      </button>

    <div class="flex flex-col gap-2">
      <div class="flex gap-2">
        <button v-if="canShare" type="button" class="flex-1 h-11 rounded-xl border border-[#EDE6D3] bg-white text-sm font-bold" data-test="recap-export-share" @click="share">
          <font-awesome-icon icon="fa-solid fa-share-nodes" class="mr-1.5" />分享文字
        </button>
        <button type="button" class="flex-1 h-11 rounded-xl border border-[#EDE6D3] bg-white text-sm font-bold" data-test="recap-export-download" @click="download">
          <font-awesome-icon icon="fa-solid fa-download" class="mr-1.5" />下載文字檔
        </button>
      </div>
      <p v-if="error" role="alert" class="text-sm text-[#B5473A]">{{ error }}</p>
      <p v-if="recap.stats.photos" class="text-xs text-[#6E695F]">照片不會一起帶出去，需要的話在 AI 那邊自己附幾張。</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import type { Recap } from '../../utils/recap'
import { EXPORT_GOALS, recapExportText, type ExportGoal } from '../../utils/recapExport'

const props = defineProps<{
  recap: Recap
  travelers: string[]
  dateRange: string
  city: string
  money: (n: number) => string
  myUid: string
  showOthers: boolean
}>()
const emit = defineEmits<{ (e: 'update:showOthers', v: boolean): void }>()

const goal = ref<ExportGoal>('ig')
const showSpend = ref(true)
const box = ref<HTMLTextAreaElement | null>(null)
const copied = ref(false)
const error = ref('')
let timer: ReturnType<typeof setTimeout> | undefined

const hasOthers = computed(() => props.travelers.length > 1 || props.recap.days.some(d => d.entries.some(e => e.uid !== props.myUid)))
const text = computed(() => recapExportText(props.recap, {
  goal: goal.value, myUid: props.myUid, showOthers: props.showOthers, showSpend: showSpend.value,
  travelers: props.travelers, dateRange: props.dateRange, city: props.city, money: props.money,
}))
const draft = ref(text.value)
watch(text, v => { draft.value = v })
watch(draft, () => { copied.value = false })

const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

async function copy() {
  error.value = ''
  try {
    await navigator.clipboard.writeText(draft.value)
    copied.value = true
    clearTimeout(timer)
    timer = setTimeout(() => { copied.value = false }, 4000)
  } catch {
    box.value?.focus()
    box.value?.select()
    error.value = '瀏覽器不讓 App 自動複製。文字已經選起來了，請長按選「複製」。'
  }
}

async function share() {
  error.value = ''
  try {
    await navigator.share({ text: draft.value })
  } catch (e) {
    if ((e as Error)?.name !== 'AbortError') error.value = '分享沒有成功，改用「複製文字」試試'
  }
}

function download() {
  const url = URL.createObjectURL(new Blob([draft.value], { type: 'text/markdown;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'easytrip-recap.md'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}
onBeforeUnmount(() => clearTimeout(timer))
</script>
