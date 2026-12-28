<template>
  <SheetOver :title="onePhone ? `${day.names[uid]}的身分` : '我的身分'" :sec="60" @close="emit('close')">
    <p v-if="!hand?.pin" class="py-10">正在拿你的身分…沒有網路的話，連上後再看一次。</p>
    <template v-else>
      <div class="hold"><i v-html="doll(day.players.indexOf(uid), hand.spy)"></i></div>
      <p class="text-lg font-bold" data-test="pin-who">{{ hand.spy ? '你是間諜' : '你是隊員' }}</p>
      <div class="rounded-2xl bg-white text-[#2E2C29] px-4 py-2"><small>{{ hand.spy ? '你的假 PIN，有人要換就給他' : '你的 PIN' }}</small><b class="block text-4xl tracking-[.18em] tabular-nums" data-test="pin-code">{{ hand.slot }}</b></div>
      <p class="leading-relaxed">{{ hand.spy ? '假裝是隊員，騙到一個隊員真的 PIN。你的票根是假的，有一個地方對不起來。' : `${crew > 2 ? `你有${CN(crew - 1)}個隊友` : '你有一個隊友'}，但不知道是誰。${spies > 1 ? '間諜有兩個，互相不知道對方。' : '有一個間諜在騙大家。'}跟人換 PIN 時，也可以故意給假的。` }}</p>

      <section class="card"><h3>共同祕密</h3>
        <template v-if="facts.length"><p v-for="f in facts" :key="f.t" class="mt-1 leading-relaxed"><b>{{ f.t }}</b><span class="block text-[15px] opacity-85">可以問：「{{ f.q }}」</span></p>
          <p class="mt-1.5 text-[15px] opacity-85">{{ hand.spy ? '兩個裡面只有一個是真的，不知道是哪一個。' : '別人問起來，要照這個回答。間諜只知道其中一個。' }}</p></template>
        <p v-else>第一封信打開後才會送到。</p>
      </section>
      <section class="card"><h3>對暗號：{{ open ? code.k : '還不能用' }}</h3>
        <template v-if="!open"><p>第 {{ letterNo(day, 'g') }} 封信打開後，就能找一個人對暗號、對票根。</p></template>
        <template v-else-if="hand.pin.k"><p class="leading-relaxed">挑一個人，{{ code.a }}。隊友會{{ code.b }}。</p><p class="mt-1 text-[15px] opacity-85">{{ hand.spy ? '這是你偷聽到的，隊員不知道你會。' : '有人先對你做，你也要這樣回。一天只找一個人試，間諜也可能偷聽到。' }}</p></template>
        <p v-else class="leading-relaxed">隊員之間有一組暗號，你沒有聽到怎麼回。有人對你說怪話、做怪動作，就想辦法混過去。</p>
      </section>
      <HowToWin :day="day" :uid="uid" />
      <MealBox v-if="ate" :day="day" :uid="uid" :meal="hand.meal" />
    </template>
  </SheetOver>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { boxOn, onePhone } from '../../services/secret'
import { CN, letterNo, type SecretDay } from '../../utils/secret'
import { codeOf, factsOn, spiesIn } from '../../utils/secretPin'
import HowToWin from './HowToWin.vue'
import MealBox from './MealBox.vue'
import SheetOver from './SheetOver.vue'
import { doll } from './art'

const props = defineProps<{ day: SecretDay; uid: string; ate?: boolean }>()
const emit = defineEmits<{ close: [] }>()
const hand = computed(() => boxOn(props.day.date).hands[props.uid])
const spies = computed(() => spiesIn(props.day.players.length)), crew = computed(() => props.day.players.length - spies.value)
const facts = computed(() => hand.value ? factsOn(props.day, props.uid, hand.value) : []), code = computed(() => codeOf(hand.value!.pin!.c))
const open = computed(() => props.day.shown.includes('g'))
</script>

<style scoped>
.card { border-radius: 16px; background: #ffffff1a; padding: 12px 16px; text-align: left; }
.card h3 { font-weight: 900; }
</style>
