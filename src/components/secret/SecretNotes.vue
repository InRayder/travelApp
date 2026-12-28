<template>
  <!-- 筆記：只存在這支手機 -->
  <div class="flex flex-col gap-3" data-test="secret-notes">
    <p class="text-[15px] text-[#6A645A]">{{ secret.kind === 'demo' ? '試玩的筆記關掉 App 就會清掉。' : `只有這支手機看得到，會自動存起來。${day.mode === 'script' ? '兩天的劇本會接著用同一份' : '每天一份'}，以前的在「劇情」看。` }}{{ tasks ? '每個人的筆記長得一樣，被看到也猜不出身分。' : '' }}</p>
    <template v-if="onePhone"><PhoneNeed kind="pass" note="大家共用這支手機，別人也看得到這裡寫的" /></template>

    <section v-if="qs.length" class="box" data-test="notes-cross">
      <h3 class="font-black">刪掉不可能的</h3><p class="text-[15px] text-[#6A645A]">點一下是 ✕，點兩下是 ○，再點就清掉。晚上作答時，選項旁邊會寫出來。</p>
      <template v-for="(q, k) in qs" :key="k"><h4 class="mt-3 font-bold">{{ q.t }}</h4>
        <div class="mt-1.5 grid grid-cols-2 gap-1.5"><button v-for="(o, i) in q.o" :key="o" type="button" class="min-h-11 rounded-xl border-2 px-2 py-1.5 flex items-center gap-1.5 text-left leading-snug" :class="n.nx[`${k}-${i}`] === 2 ? 'border-[#E6B422] bg-[#FBF0CB]' : 'border-[#E6DDC8]'" :aria-label="`${o}${['', '，刪掉了', '，圈起來了'][n.nx[`${k}-${i}`] || 0]}`" data-test="notes-x" @click="n.nx[`${k}-${i}`] = ((n.nx[`${k}-${i}`] || 0) + 1) % 3"><b class="w-5 shrink-0 text-[#A5312A]">{{ ['', '✕', '○'][n.nx[`${k}-${i}`] || 0] }}</b><span :class="n.nx[`${k}-${i}`] === 1 ? 'line-through opacity-55' : ''">{{ o }}</span></button></div>
      </template>
    </section>
    <section v-else-if="day.mode === 'script'" class="box"><h3 class="font-black">刪掉不可能的</h3><p class="text-[15px] text-[#6A645A]">{{ goesOn(day) ? '明天' : '' }}線索到齊以後，最後要回答的題目會出現在這裡。太早看到選項會被劇透。</p></section>

    <section v-if="!tasks" class="box" data-test="notes-order">
      <h3 class="font-black">排出先後順序</h3><p class="text-[15px] text-[#6A645A]">把發生的事一件一件放進來，再上下移動。</p>
      <ol v-if="n.seq.length" class="mt-2 grid gap-1.5"><li v-for="(t, i) in n.seq" :key="t" class="rounded-xl bg-[#F3ECDA] px-3 py-2 leading-snug"><b class="text-[#A5312A]">{{ i + 1 }}.</b> {{ t }}<span class="mt-1 flex justify-end gap-1.5"><button type="button" class="w-11 h-11 rounded-xl bg-white disabled:opacity-35" :disabled="!i" aria-label="往上移" @click="move(i, -1)">↑</button><button type="button" class="w-11 h-11 rounded-xl bg-white disabled:opacity-35" :disabled="i === n.seq.length - 1" aria-label="往下移" @click="move(i, 1)">↓</button><button type="button" class="w-11 h-11 rounded-xl bg-white" aria-label="拿掉" @click="n.seq.splice(i, 1)">✕</button></span></li></ol>
      <form class="mt-2 flex gap-1.5" @submit.prevent="put(own.trim()); own = ''"><input v-model="own" maxlength="60" class="flex-1 min-w-0 h-12 rounded-xl border border-[#B9AF99] bg-white px-3" placeholder="自己寫一件事" aria-label="自己寫一件事" /><button type="submit" class="btn ink !w-auto">加入</button></form>
      <details v-if="src.length" class="mt-2"><summary class="min-h-11 flex items-center font-bold cursor-pointer underline">從{{ day.mode === 'script' ? '案件板' : '案件簿' }}挑</summary><div class="grid gap-1.5"><button v-for="t in src" :key="t" type="button" class="min-h-11 rounded-xl border-2 border-[#E6DDC8] px-3 py-2 text-left leading-snug" data-test="notes-pick" @click="put(t)">{{ t }}</button></div></details>
      <p v-else class="mt-2 text-[15px] text-[#6A645A]">{{ day.mode === 'script' ? '案件板上的句子會出現在這裡讓你挑。自己本子裡的，在「我的本子」選一句按「放進筆記」。' : '證人說過的話，會出現在這裡讓你挑。' }}</p>
    </section>

    <h3 v-if="!tasks" class="font-black">每個人怪不怪</h3>
    <section v-for="p in others" :key="p.uid" class="box">
      <h3 class="font-black flex items-center gap-2"><i class="block [&_svg]:h-10 [&_svg]:w-9" v-html="face(p)"></i><span class="truncate">{{ p.name }}{{ role(p) ? `，${role(p)!.n}` : '' }}</span></h3>
      <div class="mt-2 grid grid-cols-3 gap-1.5" role="group" :aria-label="p.name"><button v-for="(f, i) in FEELS" :key="f" type="button" class="min-h-11 rounded-xl border-2" :class="of(p.uid).feel === i ? 'border-[#E6B422] bg-[#FBF0CB] font-bold' : 'border-[#E6DDC8]'" :aria-pressed="of(p.uid).feel === i" @click="of(p.uid).feel = of(p.uid).feel === i ? undefined : i">{{ f }}</button></div>
      <input v-model="of(p.uid).t" maxlength="60" class="mt-2 w-full h-12 rounded-xl border border-[#B9AF99] bg-white px-3" placeholder="他說了什麼、做了什麼" :aria-label="`${p.name}的備註`" />
    </section>
    <label class="box block font-black">隨手記<textarea v-model="n.free" rows="5" maxlength="600" class="mt-2 w-full rounded-xl border border-[#B9AF99] bg-white px-3 py-2 font-normal" placeholder="想到什麼就寫什麼"></textarea></label>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onePhone, secret } from '../../services/secret'
import { hasTasks, type SecretDay } from '../../utils/secret'
import { goesOn, scriptOf } from '../../utils/secretScript'
import { FEELS } from '../../data/secretTasks'
import PhoneNeed from './PhoneNeed.vue'
import { doll } from './art'
import { playersOf, type Player } from './players'
import { roleArt } from './scriptArt'
import { crossable, facts } from './story'
import { useNotes } from './useNotes'

const props = defineProps<{ day: SecretDay }>()
const n = useNotes(props.day), tasks = hasTasks(props.day), own = ref('')
const others = computed(() => playersOf(props.day).filter(p => onePhone.value || p.uid !== secret.uid))
for (const p of others.value) n.x[p.uid] ??= {}
const of = (u: string) => n.x[u] ??= {}
const role = (p: Player) => props.day.mode === 'script' ? scriptOf(props.day).roles[p.look] : undefined
const face = (p: Player) => props.day.mode === 'script' ? roleArt(scriptOf(props.day).id, p.look) : doll(p.look)
const qs = computed(() => crossable(props.day)), src = computed(() => facts(props.day).filter(t => !n.seq.includes(t)))
const put = (t: string) => { if (t && n.seq.length < 20 && !n.seq.includes(t)) n.seq.push(t) }
const move = (i: number, by: number) => { const l = n.seq; [l[i], l[i + by]] = [l[i + by], l[i]] }
</script>
