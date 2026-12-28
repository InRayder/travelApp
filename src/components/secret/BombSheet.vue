<template>
  <SheetOver :title="onePhone ? `${day.names[uid]}的說明書` : '我的說明書'" :sec="60" @close="emit('close')">
    <p v-if="!hand?.pg" class="py-10">正在拿你的說明書…沒有網路的話，連上後再看一次。</p>
    <template v-else>
      <div class="hold"><i v-html="doll(day.players.indexOf(uid), hand.spy)"></i></div>
      <template v-if="hand.spy"><p class="text-lg font-bold" data-test="bomb-spy">你是間諜</p><p class="leading-relaxed">讓炸彈爆掉，別被發現。大家不知道有間諜，拆完才會問剛剛有沒有人怪怪的。</p></template>
      <p v-else class="leading-relaxed">晚上念給大家聽，只能用說的，不能把手機給別人看。</p>
      <section v-for="(t, s) in STAGES" :key="t" class="rounded-2xl bg-white text-[#2E2C29] px-4 py-3 text-left" :data-test="`page-${s}`">
        <small class="text-[#A5312A] font-bold">第{{ '一二三'[s] }}關：{{ t }}</small>
        <p v-if="s && !day.shown.includes(String(s - 1)) && !day.shown.includes('v')">還沒送到，等第 {{ letterNo(day, String(s - 1)) }} 封信。</p>
        <PageText v-else :day="day" :uid="uid" :s="s" />
      </section>
      <HowToWin :day="day" :uid="uid" />
    </template>
  </SheetOver>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { boxOn, onePhone } from '../../services/secret'
import { letterNo, type SecretDay } from '../../utils/secret'
import { STAGES } from '../../utils/secretBomb'
import HowToWin from './HowToWin.vue'
import PageText from './PageText.vue'
import SheetOver from './SheetOver.vue'
import { doll } from './art'

const props = defineProps<{ day: SecretDay; uid: string }>()
const emit = defineEmits<{ close: [] }>()
const hand = computed(() => boxOn(props.day.date).hands[props.uid])
</script>
