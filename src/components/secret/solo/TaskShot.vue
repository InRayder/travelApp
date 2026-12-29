<template>
  <!-- 也要拍照的三種：他躲在哪裡、拼回去、照題目拍 -->
  <div class="flex flex-col gap-3" data-test="solo-shot">
    <h2 class="text-2xl font-black">{{ task.n }}</h2>
    <template v-if="!pic">
      <div v-if="k === 'shoot'" class="box"><b class="block text-xl">{{ shoot.t }}</b>{{ shoot.tip }}</div>
      <p v-else>{{ k === 'hide' ? '拍一張眼前的風景，東西越多越難找。拍好，他就會躲進去。' : '拍一張眼前的風景，顏色越多越好拼。別拍一大片天空。' }}</p>
      <SoloSnap @pic="use" />
    </template>

    <template v-else-if="k === 'shoot'">
      <div class="shot"><img :src="pic" :alt="shoot.t"></div>
      <button type="button" class="btn" data-test="solo-done" @click="finish(2)">就是這張，拿 2 顆星</button>
      <button type="button" class="btn line" @click="pic = ''">重拍</button>
    </template>

    <template v-else-if="k === 'hide'">
      <p>{{ hit ? '找到你了！' : '他躲進去了，只有一個淡淡的影子。看到就點他。' }}</p>
      <button type="button" class="shot" :disabled="hit" aria-label="點一下他躲的地方" data-test="solo-find" @click="find"><img :src="pic" alt="你拍的照片，裡面躲著一個影子"><span v-if="hit" class="spot" :style="at(pos)"></span><template v-else><span v-for="(m, i) in misses" :key="i" class="miss" :style="at(m)">×</span></template></button>
      <p v-if="!hit && misses.length" class="note n">{{ misses.length < 3 ? '不是這裡，再找找。' : `他在${pos[1] < .5 ? '上' : '下'}半邊，偏${pos[0] < .5 ? '左' : '右'}。` }}</p>
      <template v-if="hit"><p class="note y">{{ misses.length < 3 ? '找到了，拿 2 顆星。' : '找到了，拿 1 顆星。點錯兩次以內有 2 顆。' }}</p><button type="button" class="btn" data-test="solo-done" @click="finish(misses.length < 3 ? 2 : 1)">收好，繼續走</button></template>
    </template>

    <template v-else>
      <p>{{ hit ? '拼回來了。' : '點一塊，再點另一塊，兩塊就會交換。放對的會鎖住。' }}</p>
      <div v-if="hit" class="shot"><img :src="pic" alt="拼好的照片"></div>
      <div v-else class="grid9" style="--n:3"><button v-for="(p, i) in tiles" :key="i" type="button" :aria-label="`第 ${i + 1} 格${p === i ? '，放對了' : ''}`" :aria-pressed="sel === i" :class="p === i ? 'ok' : sel === i ? 'sel' : ''" :disabled="p === i" :data-test="`solo-piece-${i}`" @click="swap(i)"><i :style="bg(p)"></i></button></div>
      <p v-if="!hit" class="text-center font-bold tabular-nums">換了 {{ moves }} 次</p>
      <template v-else><p class="note y">{{ moves <= GOOD ? `只換了 ${moves} 次，拿 2 顆星。` : `換了 ${moves} 次，拿 1 顆星。${GOOD} 次以內有 2 顆。` }}</p><button type="button" class="btn" data-test="solo-done" @click="finish(moves <= GOOD ? 2 : 1, { got: moves })">收好，繼續走</button></template>
    </template>
    <p v-if="error" class="note n" role="alert">{{ error }}</p>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { SOLO_SHOOTS, soloTask } from '../../../data/soloClues'
import type { SoloDone, SoloLetter } from '../../../utils/solo'
import { mixTiles } from '../../../utils/soloPlay'
import { beep } from '../sound'
import { hideHim, toSquare } from './photo'
import SoloSnap from './SoloSnap.vue'

const props = defineProps<{ l: SoloLetter }>()
const emit = defineEmits<{ done: [star: number, r: SoloDone, pic: string] }>()
/** 最多要換 8 次，多給兩次 */
const GOOD = 10
const k = props.l.k as 'hide' | 'puzzle' | 'shoot', task = soloTask(k), shoot = SOLO_SHOOTS[props.l.n] || SOLO_SHOOTS[0]
const pic = ref(''), error = ref(''), hit = ref(false), pos = ref<[number, number]>([0, 0]), misses = ref<[number, number][]>([]), tiles = ref<number[]>([]), sel = ref(-1), moves = ref(0)
const at = (p: [number, number]) => ({ left: `${p[0] * 100}%`, top: `${p[1] * 100}%` })
async function use(src: Blob | string) {
  error.value = ''
  try {
    let p = await toSquare(src)
    if (k === 'hide') { const h = await hideHim(p); p = h.url; pos.value = h.pos }
    tiles.value = mixTiles(9)
    pic.value = p
  } catch { error.value = '這張照片打不開，換一張試試。' }
}
function find(e: MouseEvent) {
  if (!e.clientX) return
  const r = (e.currentTarget as HTMLElement).getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height
  hit.value = Math.hypot(x - pos.value[0], y - pos.value[1]) < .1
  if (!hit.value) misses.value.push([x, y])
  beep(hit.value ? 988 : 262, .3)
}
const bg = (i: number) => ({ backgroundImage: `url(${pic.value})`, backgroundSize: '300% 300%', backgroundPosition: `${i % 3 * 50}% ${Math.floor(i / 3) * 50}%` })
function swap(i: number) {
  if (sel.value < 0 || sel.value === i) { sel.value = sel.value === i ? -1 : i; return }
  const t = tiles.value, j = sel.value;
  [t[i], t[j]] = [t[j], t[i]]
  moves.value++
  sel.value = -1
  hit.value = t.every((p, n) => p === n)
  beep(hit.value ? 988 : t[i] === i || t[j] === j ? 784 : 392, .15)
}
const finish = (star: number, r: SoloDone = {}) => emit('done', star, { ...r, pic: true }, pic.value)
</script>
