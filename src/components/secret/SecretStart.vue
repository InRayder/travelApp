<template>
  <!-- 早上：選玩法、選誰玩 -->
  <div class="flex flex-col gap-3" data-test="secret-start">
    <PhoneNeed kind="table" note="一個人選，大家都看得到" />
    <h2 class="text-xl font-black">今天玩哪一種？</h2>
    <div class="opt">
      <button v-for="m in MODES" :key="m.id" type="button" :aria-pressed="mode === m.id" :disabled="people.length < m.min" :class="people.length < m.min ? 'opacity-50' : ''" :data-test="`secret-mode-${m.id}`" @click="mode = m.id">
        <b class="text-lg">{{ m.name }}</b><span class="float-right text-sm text-[#6A645A]">{{ CN(m.min) }}個人以上</span><span class="block text-[15px] text-[#6A645A]">{{ m.desc }}</span>
      </button>
    </div>
    <button v-if="people.length > 2" type="button" class="btn line" data-test="secret-random" @click="mode = MODES[Math.floor(Math.random() * MODES.length)].id">幫我們隨機抽</button>

    <h3 class="mt-1 font-black">今天誰要玩？</h3>
    <div class="faces" role="group" aria-label="今天誰要玩">
      <button v-for="(p, i) in people" :key="p.uid" type="button" class="face" :aria-pressed="picked.includes(p.uid)" :disabled="must === p.uid" :class="must === p.uid ? '!opacity-100' : ''" @click="toggle(p.uid)"><i v-html="doll(i)"></i><span>{{ p.name }}</span></button>
    </div>
    <p v-if="waitingJoin.length" class="text-[15px] text-[#6A645A]">還沒回答要不要參加：{{ waitingJoin.join('、') }}。他們打開 App 的「今天」頁就看得到邀請。</p>
    <p v-if="onePhone" class="text-[15px] text-[#6A645A]">少了誰？到「設定 → 行程資訊」加旅伴。</p>

    <details v-if="mode === 'all' && !onePhone" class="box" data-test="secret-custom">
      <summary class="min-h-8 font-bold cursor-pointer">自己出一個任務（可不填）</summary>
      <p class="mt-1 text-[15px] text-[#6A645A]">會隨機發給一位旅伴，不會是你。類型和關鍵字會變成線索，你猜中自己出的題不算星星。</p>
      <textarea v-model="own.t" rows="2" maxlength="40" class="mt-2 w-full rounded-xl border border-[#B9AF99] px-3 py-2" placeholder="例如：讓大家一起唱生日快樂歌" aria-label="任務"></textarea>
      <div class="mt-2 grid grid-cols-6 gap-1.5" role="group" aria-label="類型"><button v-for="k in TASK_KINDS" :key="k" type="button" class="min-h-11 rounded-xl border-2" :class="own.k === k ? 'border-[#E6B422] bg-[#FBF0CB]' : 'border-[#E6DDC8]'" :aria-pressed="own.k === k" @click="own.k = k">{{ k }}</button></div>
      <input v-model="own.w" maxlength="8" class="mt-2 w-full h-12 rounded-xl border border-[#B9AF99] px-3" placeholder="關鍵字，例如：蛋糕" aria-label="關鍵字" />
    </details>

    <button type="button" class="btn" :disabled="!!problem || busy" data-test="secret-deal" @click="go">{{ busy ? '發牌中…' : '開始發任務' }}</button>
    <p class="text-[15px] text-[#6A645A]" role="status">{{ problem || '發了之後，今天就不能換玩法。' }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { TASK_KINDS, type TaskKind } from '../../data/secretTasks'
import { onePhone, secret, secretPeople, startSecretDay, waitingJoin } from '../../services/secret'
import { CN, MAX_PLAYERS, MODES, type SecretMode } from '../../utils/secret'
import PhoneNeed from './PhoneNeed.vue'
import { doll } from './art'
import { useAct } from './useAct'

const props = defineProps<{ date: string }>()
const { busy, run } = useAct()
const people = secretPeople
const mode = ref<SecretMode>(people.value.length > 2 ? 'spy' : 'all'), picked = ref<string[]>([])
/** 每人一支手機時，發牌的人自己一定要玩 */
const must = computed(() => onePhone.value ? '' : secret.uid)
watch(people, l => { picked.value = l.map(p => p.uid).sort((a, b) => Number(b === must.value) - Number(a === must.value)).slice(0, MAX_PLAYERS) }, { immediate: true })
const toggle = (u: string) => { if (picked.value.includes(u)) picked.value = picked.value.filter(x => x !== u); else if (picked.value.length < MAX_PLAYERS) picked.value = [...picked.value, u] }
const own = reactive<{ t: string; k: TaskKind; w: string }>({ t: '', k: '說話', w: '' })
const problem = computed(() => {
  const need = MODES.find(m => m.id === mode.value)!.min
  if (picked.value.length < need) return `這個玩法要${CN(need)}個人以上`
  if (mode.value === 'all' && own.t.trim() && !own.w.trim()) return '自己出的任務還沒填關鍵字'
  return ''
})
const go = () => run(() => {
  const order = people.value.map(p => p.uid).filter(u => picked.value.includes(u))
  const custom = mode.value === 'all' && !onePhone.value && own.t.trim() ? { t: own.t.trim(), k: own.k, w: own.w.trim() } : null
  return startSecretDay(props.date, mode.value, order, custom)
})
</script>
