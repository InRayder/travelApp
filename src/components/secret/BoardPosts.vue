<template>
  <!-- 案件板：大家貼出來的句子、公開的線索 -->
  <div class="grid gap-2" data-test="board-posts">
    <p v-if="!said.length && !won.length" class="text-[15px] text-[#6A645A]">還沒有人貼。打開「我的本子」，點一句話畫重點，就可以貼上來。</p>
    <section v-for="x in said" :key="x.uid" class="rounded-2xl bg-[#FFF9E8] border border-[#E6DDC8] px-3.5 py-2.5">
      <h4 class="flex items-center gap-2 font-bold text-[#A5312A]"><i class="block [&_svg]:h-10 [&_svg]:w-9" v-html="x.art"></i>{{ day.names[x.uid] }}，{{ x.role }}</h4>
      <p v-for="t in x.l" :key="t" class="mt-1.5 leading-relaxed">{{ t }}</p>
    </section>
    <section v-for="p in won" :key="p.i" class="rounded-2xl bg-[#FBF0CB] px-3.5 py-2.5"><h4 class="font-bold">{{ day.names[p.uid] }}贏了一條線索</h4><p>{{ p.pub === 'y' ? p.t ? inCity(p.t) : '信封是空的。' : p.pub ? '沒有公開。' : '還沒決定要不要公開。' }}</p></section>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { inCity } from '../../services/secret'
import type { SecretDay } from '../../utils/secret'
import { prizes, scriptOf } from '../../utils/secretScript'
import { roleArt } from './scriptArt'
import { saidBy } from './story'

const props = defineProps<{ day: SecretDay }>()
const said = computed(() => props.day.players.map((uid, r) => ({ uid, role: scriptOf(props.day).roles[r].n, art: roleArt(scriptOf(props.day).id, r), l: saidBy(props.day, r) })).filter(x => x.l.length))
const won = computed(() => prizes(props.day))
</script>
