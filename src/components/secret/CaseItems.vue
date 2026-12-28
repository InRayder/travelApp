<template>
  <!-- 一個偵探保管的東西。畫面只給圖和字，不幫忙解讀 -->
  <div class="grid gap-3 text-left">
    <section v-for="x in items" :key="x.id" class="rounded-2xl bg-[#FFF9E8] text-[#2E2C29] p-3" :data-test="`item-${x.id}`">
      <h3 class="font-black text-[#A5312A]">{{ x.id === 'mine' ? '你自己看到的' : itemName(day, x.id) }}</h3>
      <p v-if="x.wait" class="text-[15px]">第 {{ x.id === 'pic' ? 1 : letterNo(day, '3') }} 封信打開後才看得到。</p>
      <template v-else>
        <div v-if="x.art" class="art mt-1.5" v-html="x.art"></div>
        <p v-for="t in x.t" :key="t" class="mt-1.5 leading-relaxed">{{ t }}</p>
      </template>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { boxOn } from '../../services/secret'
import { letterNo, type SecretDay } from '../../utils/secret'
import { holds, readClue, readSky, type Item } from '../../utils/secretCase'
import { clueArt, sceneArt } from './caseArt'
import { caseOf, envOn, itemName } from './story'

const props = defineProps<{ day: SecretDay; uid: string; /** 沒有按久一點才打開時，自己看到的不放出來 */ open?: boolean }>()
const items = computed(() => holds(props.day, props.uid).filter(x => x !== 'mine' || !props.open).map((id: Item) => {
  const d = props.day, c = caseOf(d), b = boxOn(d.date), clue = readClue(envOn(d, '0')), sky = readSky(envOn(d, '3'))
  if (id === 'pic') return { id, t: [c.one[1]], art: clue ? clueArt(d.k ?? 0, clue) : '', wait: !clue }
  if (id === 'photo') return { id, t: [c.four[1]], art: sky ? sceneArt(d.k ?? 0, sky) : '', wait: !sky }
  return { id, t: id === 'sheet' ? c.sheet : [b.hands[props.uid]?.mine || ''], art: '', wait: false }
}))
</script>
