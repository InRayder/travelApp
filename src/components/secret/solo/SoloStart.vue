<template>
  <!-- 開始：這趟想怎麼過、信要寄給誰 -->
  <div class="flex flex-col gap-3" data-test="solo-start">
    <h1 class="text-3xl font-black">昨天的旅人</h1>
    <PhoneNeed kind="solo" note="一個人的祕密行動，旅伴看不到" />
    <!-- eslint-disable-next-line vue/no-v-html -- App 自己畫的圖 -->
    <div class="solo-scene" v-html="soloScene(null, false)"></div>
    <p class="leading-relaxed">有個人昨天走過一樣的路，在每一站留了一封信給你。白天照常走行程，到一站拆一封，一天三封，每封信會請你做一件小事。晚上把信湊起來，猜一樣他身上的東西。{{ plan }}</p>
    <h2 class="font-black text-lg">這趟想怎麼過？</h2>
    <div class="opt"><button v-for="([a, b], i) in MOODS" :key="a" type="button" :aria-pressed="mood === i" :data-test="`solo-mood-${i}`" @click="mood = i"><b class="block">{{ a }}</b><span class="text-[15px] text-[#6A645A]">{{ b }}</span></button></div>
    <label class="grid gap-1 font-black text-lg">信要寄給誰？<input v-model="name" maxlength="12" class="font-normal text-base min-h-12 rounded-xl border-2 border-[#E6DDC8] bg-white px-3" data-test="solo-name"></label>
    <button type="button" class="btn" data-test="solo-go" @click="startSoloGame({ name, mood }, now)">開始</button>
    <p class="text-[15px] text-[#6A645A]">進度、照片和寫的信都只存在這支手機，不會上傳，也不用 AI；換手機就接不下去。走完的郵票和海報會收進你的圖鑑。</p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { soloName, soloToday, startSoloGame } from '../../../services/solo'
import { useTripStore } from '../../../stores/trip'
import { planOf } from '../../../utils/solo'
import { dayIsoDate } from '../../../utils/today'
import PhoneNeed from '../PhoneNeed.vue'
import { soloScene } from './soloArt'

const props = defineProps<{ now: Date }>()
const MOODS = [['安靜一點', '不用開口，自己看、自己找'], ['剛剛好', '偶爾走遠一點，繞一條小路'], ['熱鬧一點', '每天有一次，請你跟店員或路人說一句話']] as const
const mood = ref(1), name = ref(soloName()), store = useTripStore()
const plan = computed(() => { const a = soloToday(props.now), n = a ? planOf(a, dayIsoDate(store.startDate, store.days.length - 1)) : 5; return n < 5 ? `這趟剩的天數不多，會猜 ${n} 樣，最後一晚他會來見你。` : '五樣都猜完，他就會來見你。' })
</script>
