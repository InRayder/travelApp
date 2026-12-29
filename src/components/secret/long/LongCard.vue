<template>
  <!-- 今天頁籤裡的入口：還沒玩就介紹，玩到一半就說到哪裡 -->
  <button v-if="!l" type="button" class="night w-full rounded-[18px] px-4 py-3 flex items-center gap-3 text-left disabled:opacity-50" :disabled="store.isArchived" data-test="long-new" @click="emit('shelf')"><span class="flex-1"><b class="block text-lg">長篇劇本殺</b><span class="block text-[15px] opacity-85">整趟玩同一本，三到六天。一個人也能玩。</span></span><span class="shrink-0 h-10 px-3.5 rounded-xl bg-[#E6B422] text-[#2E2C29] font-bold flex items-center">挑一本</span></button>
  <section v-else class="night rounded-[18px] p-4 grid gap-2.5" data-test="long-card">
      <small class="text-[#F2C94C]">長篇劇本殺{{ l.g.phase === 'done' ? '，玩完了' : '' }}</small>
      <b class="text-xl leading-snug">{{ book?.t || '本子下載中…' }}</b>
      <p class="leading-relaxed">{{ line }}</p>
      <button v-if="inLong(l.g)" type="button" class="btn" data-test="long-enter" @click="emit('open')">{{ l.g.phase === 'done' && !fresh ? '回來看' : started ? '繼續' : '翻開本子' }}<em v-if="fresh && started" class="nw ml-1">新</em></button>
      <div class="flex flex-wrap gap-x-5">
        <button v-if="l.g.phase === 'done'" type="button" class="min-h-11 font-bold underline underline-offset-4" data-test="long-new" @click="emit('shelf')">再玩一本</button>
        <button v-else-if="mayQuit" type="button" class="min-h-11 text-[15px] underline underline-offset-4 opacity-85" data-test="long-quit" @click="quit">{{ sure ? '大家的進度都會停在這裡，真的不玩了？再按一次' : '不玩這本了' }}</button>
      </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { bookOf, clocked, inLong, longFresh, longHere, longNow, quitLong } from '../../../services/longGame'
import { secret } from '../../../services/secret'
import { useTripStore } from '../../../stores/trip'
import { CHAPTERS as Z, clock, dayIndex, openCount, packsOf } from '../../../utils/longGame'
import { useAct } from '../useAct'

const props = defineProps<{ now: Date }>()
const emit = defineEmits<{ open: []; shelf: [] }>()
const store = useTripStore(), { run } = useAct(), sure = ref(false)
const l = longNow, book = computed(() => l.value && bookOf(l.value.g)), fresh = computed(() => longFresh(props.now)), started = computed(() => !!l.value && longHere(l.value.doc).i > 0)
const mayQuit = computed(() => !!l.value && !store.isArchived && inLong(l.value.g))
const quit = () => { if (sure.value) void run(() => quitLong(l.value!.doc)); else sure.value = true }
const line = computed(() => {
  const g = l.value?.g
  if (!g) return ''
  if (!inLong(g)) return `${g.players.map(u => g.names[u]).join('、')}在玩，一起坐的時候可以跟他們一組。`
  if (g.phase === 'done') return `大問題答對 ${g.end?.ok ?? 0} 題。郵票和海報都收好了。`
  const packs = packsOf(g.days), n = openCount(g, props.now, clocked()), p = packs[n], d = dayIndex(g, props.now)
  if (clocked() && d < 0) return `${+g.start.slice(5, 7)}/${+g.start.slice(8)} 開始，可以先看開場影片和自己的角色。`
  const at = `第 ${(packs[n - 1]?.d ?? 0) + 1} 天，第${Z[packs[n - 1]?.cs[0] ?? 0]}章。`
  return fresh.value ? `${at}有還沒看的內容。` : !p ? `${at}最後一晚，等大家說出真相。` : secret.kind === 'demo' ? at : `${at}下一包${p.d > d ? '明天' : '今天'} ${clock(p.at)} 打開。`
})
</script>
