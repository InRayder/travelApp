<template>
  <SheetOver :title="onePhone ? `${day.names[uid]}的身分` : '我的身分'" :sec="60" @close="emit('close')">
    <p v-if="!hand" class="py-10">正在拿你的身分…沒有網路的話，連上後再看一次。</p>
    <template v-else>
      <div class="hold"><i v-html="doll(day.players.indexOf(uid))"></i></div>
      <template v-if="hand.say">
        <p class="text-lg font-bold" data-test="case-who">你是證人{{ hand.spy ? `，而且${caseOf(day).bribe}` : '' }}</p>
        <p>{{ hand.spy ? '你要說謊。輪到你作證時，照著念：' : '你要說實話。輪到你作證時，照著念：' }}</p>
        <div class="rounded-2xl bg-white text-[#2E2C29] px-4 py-3 text-left text-lg leading-relaxed"><p v-for="t in hand.say" :key="t">「{{ t }}」</p></div>
        <p v-if="hand.spy" class="leading-relaxed">這些是假的。別人問你就想辦法圓過去，但別改掉這三句。沒被過半的偵探抓到得 3 <span class="star">★</span>，沒人論破再加 1 <span class="star">★</span>。</p>
        <p v-else class="leading-relaxed">這些是真的。另一個證人在說謊，幫偵探相信你。偵探找到真相，你也有 <span class="star">★</span>。</p>
      </template>
      <template v-else>
        <p class="text-lg font-bold" data-test="case-who">你是偵探</p>
        <p class="leading-relaxed">兩個證人裡有一個說謊。{{ items.length < 4 ? '下面的東西只有你看得到，要說給大家聽，才拼得出真相。' : '證物都由你保管。' }}</p>
        <CaseItems :day="day" :uid="uid" />
      </template>
      <HowToWin :day="day" />
    </template>
  </SheetOver>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { boxOn, onePhone } from '../../services/secret'
import type { SecretDay } from '../../utils/secret'
import { holds } from '../../utils/secretCase'
import CaseItems from './CaseItems.vue'
import HowToWin from './HowToWin.vue'
import SheetOver from './SheetOver.vue'
import { doll } from './art'
import { caseOf } from './story'

const props = defineProps<{ day: SecretDay; uid: string }>()
const emit = defineEmits<{ close: [] }>()
const hand = computed(() => boxOn(props.day.date).hands[props.uid]), items = computed(() => holds(props.day, props.uid))
</script>
