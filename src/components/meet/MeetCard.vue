<template>
  <!-- 約好的集合：還有幾分鐘、在哪、大家到了沒。過了一小時自動收起來 -->
  <section v-if="m" class="rounded-[22px] bg-white border border-[#EDE6D3] px-4 py-3.5" data-test="meet-card" :aria-label="`${when} 集合`">
    <div class="flex items-center gap-3.5">
      <div class="relative w-[84px] h-[84px] shrink-0">
        <svg viewBox="0 0 100 100" class="w-full h-full -rotate-90" aria-hidden="true">
          <circle cx="50" cy="50" r="44" fill="none" stroke="#F1EDE2" stroke-width="9" />
          <circle v-if="ring > 0" cx="50" cy="50" r="44" fill="none" stroke="#C8372F" stroke-width="9" stroke-linecap="round" pathLength="100" :stroke-dasharray="`${ring} 200`" />
        </svg>
        <div class="absolute inset-0 flex flex-col items-center justify-center leading-none" data-test="meet-left">
          <b class="font-black tabular-nums" :class="left.big.length > 2 ? 'text-[21px]' : 'text-[26px]'">{{ left.big }}</b><span class="mt-1 text-xs text-[#6E695F]">{{ left.small }}</span>
        </div>
      </div>
      <div class="flex-1 min-w-0">
        <h2 class="text-[21px] leading-tight font-black tabular-nums">{{ when }} 集合</h2>
        <p class="mt-0.5 text-[15px] leading-snug break-words line-clamp-3" data-test="meet-place">{{ m.place }}</p>
        <a :href="meetUrl(m)" target="_blank" rel="noopener" class="min-h-11 -mb-2 inline-flex items-center gap-1.5 text-sm font-bold text-[#7A5A00]" data-test="meet-nav"><font-awesome-icon icon="fa-solid fa-diamond-turn-right" />走過去</a>
      </div>
    </div>

    <ul class="mt-2" data-test="meet-people">
      <li v-for="p in meetPeople" :key="p.uid" class="min-h-10 flex items-center gap-2 border-t border-[#F4F0E4] text-[15px]">
        <span class="flex-1 min-w-0 truncate font-bold">{{ p.name }}</span>
        <span v-if="p.reply?.s === 'here'" class="font-bold text-[#2F6B33]"><font-awesome-icon icon="fa-solid fa-check" class="mr-1 text-xs" />到了</span>
        <span v-else-if="p.reply" class="font-bold text-[#A8501A]">會晚 {{ p.reply.min }} 分</span>
        <span v-else class="text-[#6E695F]">還沒回</span>
      </li>
    </ul>

    <div v-if="meet.missed?.length && m.by === meet.uid" class="mt-1 mb-1 pl-3.5 pr-1.5 min-h-12 rounded-[14px] bg-[#FFF1C9] flex items-center gap-2 text-sm" role="status" data-test="meet-missed">
      <span class="flex-1 min-w-0 py-2">{{ meet.missed.map(meetName).join('、') }}沒收到通知，記得說一聲</span>
      <a :href="lineUrl(m, now)" target="_blank" rel="noopener" class="shrink-0 h-11 px-3 font-black text-[#7A5A00] flex items-center" data-test="meet-line">傳到 LINE</a>
    </div>

    <template v-if="!store.isArchived">
      <div v-if="lateOpen" class="mt-2 grid grid-cols-3 gap-2" role="group" aria-label="會晚幾分鐘">
        <button v-for="n in LATE_CHOICES" :key="n" type="button" class="h-12 rounded-[14px] bg-[#F3ECDA] font-bold" :disabled="busy" :data-test="`meet-late-${n}`" @click="reply('late', n)">晚 {{ n }} 分</button>
      </div>
      <div v-else class="mt-2 grid grid-cols-2 gap-2">
        <button type="button" class="h-12 rounded-[14px] font-black" :class="mine?.s === 'here' ? 'bg-[#2F6B33] text-white' : 'bg-[#E6B422]'" :aria-pressed="mine?.s === 'here'" :disabled="busy" data-test="meet-here" @click="reply('here')">{{ mine?.s === 'here' ? '你到了' : '我到了' }}</button>
        <button type="button" class="h-12 rounded-[14px] bg-[#F3ECDA] font-bold" :disabled="busy" data-test="meet-late" @click="lateOpen = true">會晚到</button>
      </div>
      <div class="mt-1 -mb-2 flex justify-center text-sm font-bold text-[#6E695F]">
        <template v-if="askEnd">
          <button type="button" class="h-11 px-3.5 text-[#B5473A]" :disabled="busy" data-test="meet-end-yes" @click="end">確定取消</button>
          <button type="button" class="h-11 px-3.5" @click="askEnd = false">先不要</button>
        </template>
        <template v-else-if="done"><button type="button" class="h-11 px-3.5" :disabled="busy" data-test="meet-end" @click="end">收起來</button></template>
        <template v-else>
          <button type="button" class="h-11 px-3.5" data-test="meet-edit" @click="openMeet(day)">改時間或地點</button>
          <button type="button" class="h-11 px-3.5" data-test="meet-end" @click="askEnd = true">取消集合</button>
        </template>
      </div>
      <p v-if="meet.demo" class="mt-1 text-xs text-center text-[#6E695F]">範例行程，不會真的通知</p>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { activeMeet, allHere, endMeet, meet, meetName, meetPeople, openMeet, replyMeet } from '../../services/meet'
import { useNotificationStore } from '../../stores/notification'
import { useTripStore } from '../../stores/trip'
import { countdown, LATE_CHOICES, lineUrl, meetUrl, whenText } from '../../utils/meet'

/** day：今天是第幾天，改地點時拿來列附近的站 */
const props = defineProps<{ now: Date; day: number }>()
const store = useTripStore()
const m = computed(() => activeMeet(props.now))
const when = computed(() => m.value ? whenText(m.value.at, props.now) : '')
const left = computed(() => countdown(m.value?.at || 0, +props.now))
/** 圈圈：90 分鐘以上是滿的 */
const ring = computed(() => m.value ? Math.max(0, Math.min(100, (m.value.at - +props.now) / 54_000)) : 0)
const mine = computed(() => meetPeople.value.find(p => p.uid === meet.uid)?.reply)
const done = computed(() => left.value.past || allHere.value)

const busy = ref(false), lateOpen = ref(false), askEnd = ref(false)
watch(() => m.value?.id, () => { lateOpen.value = askEnd.value = false })
async function run(work: Promise<void>) {
  busy.value = true
  try { await work } catch (e) { useNotificationStore().add((e as Error).message, 'error') } finally { busy.value = false }
}
const reply = (s: 'here' | 'late', min = 0) => run(replyMeet(s, min)).then(() => { lateOpen.value = false })
const end = () => run(endMeet()).then(() => { askEnd.value = false })
</script>
