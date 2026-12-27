<template>
  <SheetOver :title="title" @close="emit('close')">
    <p v-if="!hand" class="py-10">正在拿你的任務…沒有網路的話，連上後再看一次。</p>
    <template v-else>
      <!-- 不是臥底的人，畫面和按鈕長得一樣，旁邊的人才看不出來 -->
      <div class="hold"><i v-html="doll(look, hand.spy || day.mode === 'all')"></i></div>
      <p class="rounded-2xl bg-white text-[#2E2C29] px-4 py-3 text-lg font-bold leading-snug" data-test="secret-task">{{ task ? task.t : '今天有人在演戲，注意誰怪怪的。' }}</p>
      <p v-if="task">做到得 {{ task.star }} <span class="star">★</span>，{{ task.id === 'cast' ? '演到被猜中再加 2' : day.mode === 'spy' ? '沒被抓到再加 2' : '沒被猜中再加 2' }}</p>
      <p v-else>你不是臥底。晚上猜中臥底得 2 <span class="star">★</span></p>
      <p v-if="task?.by" class="text-sm opacity-80">這是旅伴出的題目</p>
      <div v-if="role" class="rounded-2xl bg-white/10 px-4 py-3 text-left leading-relaxed"><b>{{ role.n }}</b>：{{ role.d }}<span v-for="s in role.s" :key="s" class="block">「{{ s }}」</span></div>
      <ul v-if="task?.id && HOW[task.id]" class="rounded-2xl bg-white/10 pl-8 pr-4 py-3 text-left leading-relaxed list-disc"><li v-for="h in HOW[task.id]" :key="h">{{ h }}</li></ul>
      <template v-if="open">
        <div v-if="day.mode === 'spy'" class="grid grid-cols-3 gap-2" role="group" aria-label="膽量">
          <button v-for="(l, i) in LEVELS" :key="l.name" type="button" class="min-h-[52px] rounded-2xl leading-tight" :class="hand.lv === i ? 'bg-[#E6B422] text-[#2E2C29] font-bold' : 'bg-white/15'" :aria-pressed="hand.lv === i" :disabled="busy" @click="run(() => setLevel(day.date, uid, i))">{{ l.name }}<br>★ {{ l.star }}</button>
        </div>
        <button type="button" class="btn" :disabled="!swappable || busy" data-test="secret-swap" @click="run(() => swapTask(day.date, uid))">{{ swappable ? `換一張任務（還能換 ${CN(MAX_SWAPS - hand.swap)}次）` : '不能再換了' }}</button>
      </template>
      <p v-else class="text-sm opacity-80">第一封信打開了，任務不能再換。</p>
      <p v-if="extra.length" class="rounded-2xl bg-[#DDEBD9] text-[#2E2C29] px-4 py-3 text-left"><b class="block">補給箱：別人還沒有的線索</b><span v-for="l in extra" :key="l" class="block">{{ l }}</span></p>
      <div v-if="ate" class="rounded-2xl bg-[#DDEBD9] text-[#2E2C29] px-4 py-3">
        <b>餐桌諜對諜</b><p class="text-lg leading-snug">{{ MEALS[hand.meal] }}</p><p class="text-sm">這餐偷偷騙別人做這個動作，被騙的人承認才算。吃完了，你騙到幾個人？</p>
        <div class="mt-2 grid grid-cols-3 gap-2"><button v-for="n in [0, 1, 2]" :key="n" type="button" class="min-h-11 rounded-xl border-2" :class="day.meal[uid] === n ? 'border-[#3F6B57] bg-white font-bold' : 'border-[#3F6B57]/30'" :aria-pressed="day.meal[uid] === n" :disabled="busy" @click="run(() => setMeal(day.date, uid, n))">{{ n ? `${n} 個` : '沒有' }}</button></div>
      </div>
    </template>
  </SheetOver>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { HOW, LEVELS, MEALS, ROLES } from '../../data/secretTasks'
import { boxOn, clueLines, onePhone, setLevel, setMeal, swapTask } from '../../services/secret'
import { CN, MAX_SWAPS, canSwap, taskOf, taskOpen, type SecretDay } from '../../utils/secret'
import SheetOver from './SheetOver.vue'
import { doll } from './art'
import { useAct } from './useAct'

const props = defineProps<{ day: SecretDay; uid: string; ate: boolean }>()
const emit = defineEmits<{ close: [] }>()
const { busy, run } = useAct()
const hand = computed(() => boxOn(props.day.date).hands[props.uid])
const task = computed(() => hand.value && taskOf(hand.value)), role = computed(() => task.value?.role === undefined ? undefined : ROLES[task.value.role])
const look = computed(() => props.day.players.indexOf(props.uid))
const title = computed(() => onePhone.value ? `${props.day.names[props.uid]}的任務` : '我的任務')
const open = computed(() => taskOpen(props.day))
const swappable = computed(() => !!hand.value && (props.day.mode === 'spy' && !hand.value.spy ? hand.value.swap < MAX_SWAPS : canSwap(hand.value)))
/** 補給箱：昨天星星最少的人，第一條線索打開後就先看到第二條 */
const extra = computed(() => props.day.box === props.uid && props.day.shown.includes('0') && !props.day.shown.includes('1') ? clueLines(props.day, '1') : [])
</script>
