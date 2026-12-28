<template>
  <!-- 筆記：只存在這支手機 -->
  <div class="flex flex-col gap-3" data-test="secret-notes">
    <p class="text-[15px] text-[#6A645A]">{{ secret.kind === 'demo' ? '試玩的筆記關掉 App 就會清掉。' : '只有這支手機看得到，會自動存起來。每天一份，以前的在「劇情」看。' }}每個人的筆記長得一樣，被看到也猜不出身分。</p>
    <template v-if="onePhone"><PhoneNeed kind="pass" note="大家共用這支手機，別人也看得到這裡寫的" /></template>
    <section v-for="p in others" :key="p.uid" class="box">
      <h3 class="font-black flex items-center gap-2"><i class="block [&_svg]:h-10 [&_svg]:w-9" v-html="doll(p.look)"></i><span class="truncate">{{ p.name }}</span></h3>
      <div class="mt-2 grid grid-cols-3 gap-1.5" role="group" :aria-label="p.name"><button v-for="(f, i) in FEELS" :key="f" type="button" class="min-h-11 rounded-xl border-2" :class="of(p.uid).feel === i ? 'border-[#E6B422] bg-[#FBF0CB] font-bold' : 'border-[#E6DDC8]'" :aria-pressed="of(p.uid).feel === i" @click="of(p.uid).feel = of(p.uid).feel === i ? undefined : i">{{ f }}</button></div>
      <input v-model="of(p.uid).t" maxlength="60" class="mt-2 w-full h-12 rounded-xl border border-[#B9AF99] bg-white px-3" placeholder="他說了什麼、做了什麼" :aria-label="`${p.name}的備註`" />
    </section>
    <label class="box block font-black">隨手記<textarea v-model="n.free" rows="5" maxlength="600" class="mt-2 w-full rounded-xl border border-[#B9AF99] bg-white px-3 py-2 font-normal" placeholder="想到什麼就寫什麼"></textarea></label>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import { onePhone, readNotes, saveNotes, secret } from '../../services/secret'
import type { SecretDay } from '../../utils/secret'
import { FEELS } from '../../data/secretTasks'
import PhoneNeed from './PhoneNeed.vue'
import { doll } from './art'
import { playersOf } from './players'

const props = defineProps<{ day: SecretDay }>()
const n = reactive(readNotes(props.day.date))
const others = computed(() => playersOf(props.day).filter(p => onePhone.value || p.uid !== secret.uid))
for (const p of others.value) n.x[p.uid] ??= {}
const of = (u: string) => n.x[u] ??= {}
watch(n, () => saveNotes(props.day.date, JSON.parse(JSON.stringify(n))))
</script>
