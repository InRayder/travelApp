<template>
  <!-- 請 Claude 寫一本新的劇本：連好 Claude 的複製一句話就好；沒連的複製規則、貼回來 -->
  <button v-if="!open" type="button" class="btn line" data-test="script-ask-open" @click="start">請 Claude 寫一本新的</button>
  <section v-else class="box flex flex-col gap-3" data-test="script-ask">
    <h3 class="text-lg font-black">請 Claude 寫一本新的</h3>
    <p class="text-[15px] text-[#6A645A]">劇情不會先給你看，只有程式會檢查，所以你也能一起玩。</p>
    <div class="grid gap-2">
      <b>哪一種？</b>
      <div class="grid grid-cols-2 gap-2" role="group" aria-label="哪一種"><button v-for="k in KINDS" :key="k.id" type="button" class="chip !min-h-[64px] leading-tight" :aria-pressed="kind === k.id" :data-test="`script-kind-${k.id}`" @click="kind = k.id">{{ KIND_NAMES[k.id] }}<small class="block font-normal">{{ k.d }}</small></button></div>
      <template v-if="kind === 'truth'"><b>幾個人？</b><div class="grid grid-cols-5 gap-2" role="group" aria-label="幾個人"><button v-for="x in [2, 3, 4, 5, 6]" :key="x" type="button" class="chip" :aria-pressed="n === x" :data-test="`script-n-${x}`" @click="n = x">{{ x }} 人</button></div></template>
      <b>氣氛</b><div class="grid grid-cols-3 gap-2" role="group" aria-label="氣氛"><button v-for="x in MOOD_NAMES" :key="x" type="button" class="chip" :aria-pressed="mood === x" @click="mood = x">{{ x }}</button></div>
      <b>難度</b><div class="grid grid-cols-3 gap-2" role="group" aria-label="難度"><button v-for="x in LEVEL_NAMES" :key="x" type="button" class="chip" :aria-pressed="lv === x" :data-test="`script-lv-${x}`" @click="lv = x">{{ x }}</button></div>
    </div>

    <div v-if="link === 'ready'" data-test="script-linked">
      <p class="font-bold"><font-awesome-icon icon="fa-solid fa-circle-check" class="mr-1.5 text-[#4B7A3A]" />已經連接 Claude</p>
      <p class="text-[15px] text-[#6A645A]">複製下面這句，貼到 Claude 聊天送出。寫好、檢查過，就會自己出現在上面的清單。</p>
      <p class="mt-2 rounded-xl bg-[#FBF8EF] p-3" data-test="script-say">{{ say }}</p>
      <button type="button" class="btn mt-2" data-test="script-copy-say" @click="copyText(say)">複製這句</button>
    </div>
    <p v-else class="text-[15px] text-[#6A645A]" data-test="script-unlinked">{{ link === 'old' ? '你的 Claude 是以前連的，還不能寫劇本。先中斷，再重新連接一次就可以。' : '連接 Claude 之後，在聊天說一句就好，不用貼來貼去。' }}<button type="button" class="min-h-9 font-bold underline underline-offset-2" @click="trip.setSettingsOpen(true, 'services')">{{ link === 'old' ? '去重新連接' : '去連接' }}</button></p>

    <button v-if="link === 'ready' && !byHand" type="button" class="min-h-11 self-start text-[15px] font-bold underline underline-offset-2" data-test="script-by-hand" @click="byHand = true">改用複製規則、貼回來</button>
    <div v-else class="grid gap-2">
      <h4 class="font-black">一、把規則交給 Claude</h4>
      <button type="button" class="btn line" data-test="script-copy" @click="copyText(rules)">複製規則</button>
      <h4 class="mt-1 font-black">二、把它寫的整段貼回來</h4>
      <textarea v-model="code" rows="3" spellcheck="false" autocapitalize="off" class="w-full rounded-xl border border-[#B9AF99] px-3 py-2" placeholder="貼在這裡，先不要看內容" aria-label="Claude 寫的劇本" data-test="script-code"></textarea>
      <button type="button" class="btn line" :disabled="!code.trim()" data-test="script-check" @click="check">檢查能不能玩</button>
      <div v-if="list.length" class="rounded-2xl bg-[#F6DCD6] px-4 py-3" role="alert" data-test="script-problems"><b>還不能玩，有 {{ list.length }} 個地方要改</b><p v-for="x in list" :key="x" class="mt-1 text-[15px] leading-snug">{{ x }}</p><button type="button" class="btn mt-2" @click="copyText(fixPrompt(list))">複製問題，請 Claude 改</button></div>
      <div v-if="book" class="rounded-2xl bg-[#E3ECD6] px-4 py-3 grid gap-2" data-test="script-ok">
        <b>「{{ book.title }}」可以玩</b>
        <p class="text-[15px]">{{ book.roles.length }} 個角色。格式、線索、推理和難度都檢查過了。</p>
        <details class="text-[15px]"><summary class="min-h-9 font-bold cursor-pointer">再請另一個 Claude 試解一次（可不做）</summary>
          <p class="mt-1">程式看不懂句子的意思。開一個新的對話，讓它不看答案解一次，順便挑出不好讀的句子。</p>
          <button type="button" class="btn line mt-2" data-test="script-blind" @click="copyText(blindPrompt(book))">複製試解題目</button>
          <textarea v-model="ans" rows="2" class="mt-2 w-full rounded-xl border border-[#B9AF99] bg-white px-3 py-2" placeholder="把它回的兩行貼在這裡" aria-label="試解的結果" data-test="script-ans"></textarea>
          <template v-if="blind"><p data-test="script-blind-say">{{ blind.right < 0 ? '找不到三個答案，請把兩行都貼上來。' : `${blind.right === 3 ? '三題答案都一樣。' : `有 ${3 - blind.right} 題不一樣，建議請 Claude 重寫。`}${blind.rough ? '有些句子不好讀，先改過再玩。' : '每一句都好讀。'}` }}</p><button v-if="blind.rough" type="button" class="btn line mt-2" @click="copyText(smoothPrompt(blind.rough))">複製，請原本的 Claude 改順</button></template>
        </details>
        <button type="button" class="btn" :disabled="busy" data-test="script-add" @click="add">放進劇本清單</button>
      </div>
    </div>
    <textarea v-if="manual" :value="manual" readonly rows="4" class="w-full rounded-xl border border-[#B9AF99] bg-white p-3 text-xs" aria-label="要貼給 Claude 的字" @focus="($event.target as HTMLTextAreaElement).select()"></textarea>
    <button type="button" class="btn line" @click="open = false">先不寫了</button>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { blindPrompt, bookProblems, canPlay, fixPrompt, KIND_NAMES, LEVEL_NAMES, MOOD_NAMES, parseBook, playersOf, readBlind, scriptRules, smoothPrompt, type BookKind, type LevelName, type MoodName, type ScriptBook } from '../../../shared/scriptBook'
import { addScript } from '../../services/scriptBooks'
import { useNotificationStore } from '../../stores/notification'
import { useTripStore } from '../../stores/trip'
import { useClaudeLink } from '../connector/useClaudeLink'
import { useAct } from './useAct'

const props = defineProps<{ players: number }>()
const emit = defineEmits<{ added: [id: string] }>()
const trip = useTripStore(), notify = useNotificationStore(), { busy, run } = useAct()
const KINDS: { id: BookKind; d: string }[] = [{ id: 'truth', d: '2 到 6 人一起拼' }, { id: 'crime', d: '剛好 4 人，有共犯' }]
const open = ref(false), kind = ref<BookKind>('truth'), n = ref(3), mood = ref<MoodName>('溫馨'), lv = ref<LevelName>('普通')
const start = () => { n.value = playersOf('truth', props.players); open.value = true }
const link = useClaudeLink(), byHand = ref(false), manual = ref('')
const want = computed(() => ({ kind: kind.value, n: playersOf(kind.value, n.value), mood: mood.value, lv: lv.value }))
const say = computed(() => `幫我在 Easy Trip 寫一本新的劇本殺：${want.value.n} 個人玩，類型「${KIND_NAMES[kind.value]}」，氣氛${mood.value}，難度${lv.value}。寫好直接存進去，不要告訴我劇情。`)
const rules = computed(() => scriptRules(want.value))

const code = ref(''), list = ref<string[]>([]), book = ref<ScriptBook>(), ans = ref('')
const blind = computed(() => book.value && ans.value.trim() ? readBlind(book.value, ans.value) : undefined)
watch([code, want], () => { list.value = []; book.value = undefined; ans.value = '' })
function check() {
  const b = parseBook(code.value)
  list.value = bookProblems(b, want.value)
  book.value = !list.value.length && canPlay(b) ? b : undefined
}
const add = () => run(async () => {
  const id = await addScript(book.value!, want.value)
  open.value = false
  code.value = ''
  notify.add('放進劇本清單了', 'success', 3500)
  emit('added', id)
})
async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    manual.value = ''
    notify.add('複製好了，貼到 Claude 送出就可以', 'success', 3500)
  } catch {
    manual.value = text
    notify.add('不能自動複製，請點最下面那格全選後複製', 'info', 5000)
  }
}
</script>

<style scoped>
.chip { min-height: 44px; padding: 4px 6px; border-radius: 14px; border: 2px solid #E6DDC8; background: #fff; font-weight: 700; }
.chip[aria-pressed='true'] { border-color: #E6B422; background: #FBF0CB; }
</style>
