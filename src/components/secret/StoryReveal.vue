<template>
  <div class="flex flex-col gap-3" data-test="story-reveal">
    <PhoneNeed v-if="!again" kind="table" note="大家一起看" />
    <p v-if="!loaded" class="py-10 text-center">正在打開真相…</p>
    <template v-else>
      <h2 v-if="!again" class="text-center text-2xl font-black">{{ night ? '今晚確認的事' : t && c ? c.end(c.sus[t.c][0], c.loc[t.h][0]) : '真相是這樣' }}</h2>

      <template v-if="t && c">
        <div class="hold" v-html="caseArt(day.k ?? 0)"></div>
        <section class="box"><h3 class="font-black">誰在說謊？{{ liar }}</h3><p class="my-1.5 rounded-xl bg-[#F6DCD6] px-3 py-2 line-through decoration-2 decoration-[#A5312A]">{{ c.fl[t.fl].f }}</p><p class="leading-relaxed">{{ c.fl[t.fl].why }}{{ liar }}這句是編的，其他兩句也不能信。</p><Who :l="right(a => a[2] === t!.liar)" /><p class="mt-1 text-[15px]"><b>論破：</b>{{ names(right(a => broke(day.k ?? 0, t!, a))) || '沒有人指到這個破綻' }}</p></section>
        <section class="box"><h3 class="font-black">{{ c.ask[0] }}{{ c.sus[t.c][0] }}</h3><p class="leading-relaxed">{{ honest }}說的是真的。{{ c.whoW[c.sus[t.c][2]] }}。再加上「{{ c.one[0] }}」，符合的只有{{ c.sus[t.c][0] }}。</p><Who :l="right(a => a[0] === t!.c)" /></section>
        <section class="box"><h3 class="font-black">{{ c.ask[1] }}{{ c.loc[t.h][0] }}</h3><p class="leading-relaxed">{{ c.mineW[c.loc[t.h][1]] }}。{{ honest }}那句話也說明{{ c.whereW[c.loc[t.h][2]] }}，只剩{{ c.loc[t.h][0] }}。</p><Who :l="right(a => a[1] === t!.h)" /></section>
        <p class="text-center">{{ c.last }}</p>
      </template>

      <template v-else-if="s">
        <section v-if="!night" class="night rounded-[18px] px-4 py-3.5" data-test="script-truth"><p v-for="x in s.truth" :key="x" class="my-1.5 leading-relaxed">{{ inCity(x) }}</p></section>
        <section v-for="(q, i) in list" :key="i" class="box"><h3 class="font-black">{{ q.t }}</h3><p class="text-lg">{{ q.o[q.right!] }}</p><template v-if="night"><p class="text-[15px] leading-relaxed">{{ inCity(ck[i][4]) }}</p></template><template v-else><p class="leading-relaxed">{{ inCity(s.steps[i][0]) }}</p><p class="mt-1 text-[15px] text-[#6A645A]">{{ inCity(s.steps[i][1]) }}</p></template><Who :l="right(a => a[i] === q.right)" /><p v-if="!night && day.from && !i" class="mt-1 text-[15px]" data-test="bet-hit"><b>中午就押中：</b>{{ names(early) || '沒有人押中' }}</p></section>
        <p v-if="night" class="rounded-2xl bg-[#F3ECDA] px-4 py-2.5">這{{ CN(list.length) }}件事會放進明天的公用文件，答錯也不會落後。還有{{ CN(lacking(day)) }}個角色的本子，明天會在路上一站一站撿到。</p>
        <template v-else>
          <section v-if="s.crime" class="box" data-test="reveal-crime"><h3 class="font-black">兇手和共犯</h3><p v-for="[t, r] in [['兇手', s.crime.killer], ['共犯', s.crime.helper]] as [string, number][]" :key="t" class="mt-2 flex items-center gap-2"><i class="block shrink-0 [&_svg]:h-14 [&_svg]:w-12" v-html="roleArt(s.id, r)"></i><span><b class="text-[#A5312A]">{{ t }}</b>是{{ day.names[day.players[r]] }}演的{{ s.roles[r].n }}</span></p></section>
          <section v-if="mine.length" class="box"><h3 class="font-black">你的本子裡，重要的是這 {{ mine.length }} 句</h3><p v-for="x in mine" :key="x.id" class="mt-1.5 leading-relaxed"><b class="mr-1 text-[13px]" :class="day.post?.includes(x.id) ? 'text-[#3F6B57]' : 'text-[#A5312A]'">{{ day.post?.includes(x.id) ? '貼了' : '沒貼' }}</b>{{ x.t }}</p></section>
          <section class="box"><h3 class="font-black">每個人不想說的事</h3><p v-for="(r, i) in s.roles" :key="r.n" class="mt-2 flex items-center gap-2 leading-snug"><i class="block shrink-0 [&_svg]:h-12 [&_svg]:w-10" v-html="roleArt(s.id, i)"></i><span>{{ day.players[i] ? `${day.names[day.players[i]]}，` : '' }}{{ r.n }}：{{ inCity(r.sec) }}。</span></p></section>
        </template>
      </template>
      <button v-if="!again" type="button" class="btn" :disabled="busy" data-test="secret-finish" @click="run(() => finishDay(day.date))">{{ night ? '算今天的星星' : '看結局' }}</button>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, h, onMounted, type FunctionalComponent } from 'vue'
import { boxOn, finishDay, inCity, onePhone, refreshDay, secret } from '../../services/secret'
import { CN, answers, type SecretDay } from '../../utils/secret'
import { broke, readTruth } from '../../utils/secretCase'
import { checks, faking, goesOn, keyIds, lacking, lineAt, roleAt, scriptOf } from '../../utils/secretScript'
import PhoneNeed from './PhoneNeed.vue'
import { caseArt } from './caseArt'
import { roleArt } from './scriptArt'
import { asks, caseOf, witName } from './story'
import { useAct } from './useAct'

const props = defineProps<{ day: SecretDay; /** 在劇情頁重看 */ again?: boolean }>()
const { busy, run } = useAct()
const box = computed(() => boxOn(props.day.date)), t = computed(() => props.day.mode === 'case' ? readTruth(box.value.env.z) : null)
const c = computed(() => props.day.mode === 'case' ? caseOf(props.day) : undefined), s = computed(() => props.day.mode === 'script' ? scriptOf(props.day) : undefined)
const loaded = computed(() => props.day.mode === 'case' ? !!t.value : Object.keys(box.value.hands).length >= props.day.players.length)
const night = computed(() => goesOn(props.day)), list = computed(() => asks(props.day)), ck = computed(() => props.day.mode === 'script' ? checks(props.day) : [])
const liar = computed(() => witName(props.day, t.value?.liar ?? 0)), honest = computed(() => witName(props.day, 1 - (t.value?.liar ?? 0)))
/** 騙大家的角色只是假裝作答，不列進來 */
const right = (f: (a: number[]) => boolean) => props.day.players.filter(u => answers(props.day, u) && (night.value || !s.value || !faking(props.day, u)) && f(box.value.votes[u]?.a || []))
/** 第二天中午就押中的人 */
const early = computed(() => props.day.players.filter((u, r) => r !== s.value?.bad && box.value.votes[u]?.bet === s.value?.q[0][2]))
const names = (l: string[]) => l.map(u => props.day.names[u]).join('、')
const Who: FunctionalComponent<{ l: string[] }> = p => h('p', { class: 'mt-1.5 text-[15px]' }, [h('b', '答對：'), names(p.l) || '這題沒有人答對'])
Who.props = ['l']
const mine = computed(() => { const r = onePhone.value ? -1 : roleAt(props.day, secret.uid); return s.value && !s.value.crime && r >= 0 ? keyIds(s.value, r).map(id => ({ id, t: inCity(lineAt(s.value!, id)!.t) })) : [] })
onMounted(() => { if (!loaded.value) void refreshDay(props.day.date) })
</script>
