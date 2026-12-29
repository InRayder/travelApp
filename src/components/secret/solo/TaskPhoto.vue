<template>
  <!-- 要拍照的三種：顏色獵人、哪一塊不對、剛剛在哪裡 -->
  <div class="flex flex-col gap-3" data-test="solo-photo">
    <h2 class="text-2xl font-black">{{ task.n }}</h2>
    <div v-if="k === 'color'" class="flex items-center gap-3.5 rounded-[18px] bg-[#F3ECDA] px-3.5 py-3"><i class="w-14 h-14 rounded-2xl shrink-0" :style="{ background: color.c }"></i><span><b class="block text-lg">{{ color.n }}</b>{{ color.eg }}。別拍到人臉。</span></div>
    <template v-if="!pic">
      <p>{{ { color: '不用很會拍，讓它在照片裡大一點就好。', flip: '拍一張你想記得的風景。有招牌、窗戶、電線的最好玩。', where: '拍一張眼前的風景，越熱鬧越好玩。拍好馬上開始倒數十秒。' }[k] }}</p>
      <div class="grid gap-2">
        <label class="btn grid place-items-center cursor-pointer">拍照<input type="file" accept="image/*" capture="environment" class="sr-only" data-test="solo-camera" @change="take"></label>
        <label class="btn line grid place-items-center cursor-pointer">從相簿選<input type="file" accept="image/*" class="sr-only" data-test="solo-album" @change="take"></label>
        <button v-if="secret.kind === 'demo'" type="button" class="btn line" data-test="solo-sample" @click="use(samplePic(k === 'color' ? 'color' : 'view', color.c))">用範例照片</button>
      </div>
      <p class="text-[15px] text-[#6A645A]">照片只留在這支手機，不會上傳，也不用 AI。站到旁邊再拍，不要擋到路。</p>
    </template>

    <template v-else-if="k === 'color'">
      <button type="button" class="shot" aria-label="點一下，把圈圈移到你找到的東西上" data-test="solo-aim" @click="aim"><img :src="pic" alt="你拍的照片"><span class="ring" :style="{ left: `${pos[0] * 100}%`, top: `${pos[1] * 100}%`, width: `${RING * 200}%` }"></span></button>
      <template v-if="pct < 0"><p>點一下照片，把圈圈放在你找到的東西上。</p><button type="button" class="btn" data-test="solo-check" @click="check">看看像不像{{ color.n }}</button></template>
      <template v-else>
        <div><b>圈圈裡有 {{ pct }}% 是{{ color.n }}</b><div class="meter"><i :style="{ width: `${pct}%`, background: color.c }"></i><u style="left:35%"></u></div></div>
        <p class="note" :class="pct >= 35 ? 'y' : 'n'">{{ pct >= 70 ? '找到了！超過 70%，拿 2 顆星。' : pct >= 35 ? '找到了！拿 1 顆星，超過 70% 有 2 顆。' : '還差一點，要超過 35%。圈圈移準一點，或再找一樣。' }}</p>
        <button v-if="pct >= 35" type="button" class="btn" data-test="solo-done" @click="finish(pct >= 70 ? 2 : 1, { pct })">收好，繼續走</button>
        <button v-else type="button" class="btn" @click="pct = -1">移一下圈圈</button>
      </template>
      <button type="button" class="btn line" @click="pic = ''; pct = -1">重拍</button>
    </template>

    <template v-else-if="k === 'flip'">
      <p>{{ hit ? '翻回來了。' : '有一格被左右翻過來了。先看看眼前的風景，再點那一格。' }}</p>
      <div class="grid9" style="--n:3"><button v-for="i in 9" :key="i" type="button" :aria-label="`第 ${i} 格`" :aria-pressed="sel === i - 1" :class="hit && i - 1 === ans ? 'hit' : sel === i - 1 ? 'sel' : ''" :disabled="hit" :data-test="`solo-tile-${i - 1}`" @click="sel = i - 1"><i :style="[bg(i - 1, 3), !hit && i - 1 === ans ? { transform: 'scaleX(-1)' } : {}]"></i></button></div>
      <p v-if="!hit && tries" class="note n">這格是對的。看看有沒有線接不起來的地方。</p>
      <button v-if="!hit" type="button" class="btn" :disabled="sel < 0" data-test="solo-pick" @click="guess">就是這一格</button>
    </template>

    <template v-else>
      <template v-if="left > 0"><p class="text-lg"><b class="text-3xl tabular-nums">{{ left }}</b> 秒後蓋起來，把它背起來。</p><div class="shot"><img :src="pic" alt="你拍的照片"></div></template>
      <template v-else>
        <p>{{ hit ? '就是這裡！' : '這一小塊，剛剛在哪裡？' }}</p>
        <i v-if="!hit" class="block w-[38%] mx-auto aspect-square rounded-xl border-4 border-[#2E2C29]" :style="bg(ans, 4)" role="img" aria-label="照片裡的一小塊"></i>
        <div class="grid9" :class="{ veil: !hit }" style="--n:4"><button v-for="i in 16" :key="i" type="button" :aria-label="`第 ${Math.ceil(i / 4)} 排第 ${(i - 1) % 4 + 1} 格`" :aria-pressed="sel === i - 1" :class="hit && i - 1 === ans ? 'hit' : sel === i - 1 ? 'sel' : ''" :disabled="hit" :data-test="`solo-tile-${i - 1}`" @click="sel = i - 1"><i v-if="hit" :style="bg(i - 1, 4)"></i></button></div>
        <p v-if="!hit && tries" class="note n">{{ hint }}</p>
        <button v-if="!hit" type="button" class="btn" :disabled="sel < 0" data-test="solo-pick" @click="guess">就是這一格</button>
      </template>
    </template>
    <template v-if="hit"><p class="note y">{{ tries < 2 ? '一次就找到，拿 2 顆星。' : '找到了，拿 1 顆星。' }}</p><button type="button" class="btn" data-test="solo-done" @click="finish(tries < 2 ? 2 : 1)">收好，繼續走</button></template>
    <p v-if="error" class="note n" role="alert">{{ error }}</p>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { SOLO_COLORS, soloTask } from '../../../data/soloClues'
import { secret } from '../../../services/secret'
import type { SoloDone, SoloLetter } from '../../../utils/solo'
import { beep } from '../sound'
import { RING, pctOf, pickTile, samplePic, toSquare } from './photo'

const props = defineProps<{ l: SoloLetter }>()
const emit = defineEmits<{ done: [star: number, r: SoloDone, pic: string] }>()
const k = props.l.k as 'color' | 'flip' | 'where', task = soloTask(k), color = SOLO_COLORS[props.l.n] || SOLO_COLORS[0]
const pic = ref(''), error = ref(''), pos = ref<[number, number]>([.5, .5]), pct = ref(-1), ans = ref(-1), sel = ref(-1), tries = ref(0), hit = ref(false), hint = ref(''), left = ref(0)
let timer = 0
onBeforeUnmount(() => clearInterval(timer))
async function take(e: Event) {
  const el = e.target as HTMLInputElement, f = el.files?.[0]
  el.value = ''
  if (f) await use(f)
}
async function use(src: Blob | string) {
  error.value = ''
  try {
    const p = await toSquare(src)
    if (k !== 'color') ans.value = await pickTile(p, k === 'flip' ? 3 : 4, k === 'flip')
    Object.assign(pos, { value: [.5, .5] })
    pct.value = -1
    pic.value = p
    if (k === 'where') { left.value = 10; clearInterval(timer); timer = window.setInterval(() => { if (--left.value <= 0) clearInterval(timer) }, 1000) }
  } catch { error.value = '這張照片打不開，換一張試試。' }
}
function aim(e: MouseEvent) {
  const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
  if (!e.clientX) return
  pos.value = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]
  pct.value = -1
}
async function check() { pct.value = await pctOf(pic.value, pos.value, color.a, color.b); beep(pct.value >= 35 ? 988 : 262, .3) }
const bg = (i: number, n: number) => ({ backgroundImage: `url(${pic.value})`, backgroundSize: `${n * 100}% ${n * 100}%`, backgroundPosition: `${i % n / (n - 1) * 100}% ${Math.floor(i / n) / (n - 1) * 100}%` })
function guess() {
  tries.value++
  if (sel.value === ans.value) { hit.value = true; beep(988, .3); return }
  const dx = ans.value % 4 - sel.value % 4, dy = Math.floor(ans.value / 4) - Math.floor(sel.value / 4)
  hint.value = `不是這格，再往${dx < 0 ? '左' : dx > 0 ? '右' : ''}${dy < 0 ? '上' : dy > 0 ? '下' : ''}一點。`
  sel.value = -1
  beep(262, .3)
}
const finish = (star: number, r: SoloDone = {}) => emit('done', star, { ...r, pic: true }, pic.value)
</script>
