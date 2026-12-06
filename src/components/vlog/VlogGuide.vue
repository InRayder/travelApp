<template>
  <Teleport to="body">
    <Transition name="vlog-fade">
      <div v-if="vlogUi.guide.open" class="fixed inset-0 bg-[#f6f4f0] text-zinc-800 overflow-y-auto" :style="{ zIndex }" ref="scroller">
        <div class="max-w-md md:max-w-2xl mx-auto px-4 pb-16">
          <div class="sticky top-0 bg-[#f6f4f0]/95 backdrop-blur pt-5 pb-3 z-10">
            <div class="flex justify-between items-center">
              <h1 class="text-lg font-bold">📖 Vlog 小百科</h1>
              <button class="w-8 h-8 rounded-full bg-white border border-zinc-200" aria-label="關閉" @click="vlogUi.guide.open = false">✕</button>
            </div>
            <div class="flex gap-2 mt-3 overflow-x-auto no-scrollbar">
              <button
                v-for="s in GUIDE_SECTIONS" :key="s.id" type="button"
                class="shrink-0 px-3 py-1.5 rounded-full text-xs"
                :class="s.id === section.id ? 'bg-gradient-to-r from-rose-500 to-orange-500 text-white font-bold' : 'bg-white border border-zinc-200 text-zinc-600'"
                @click="go(s.id)"
              >{{ s.short }}</button>
            </div>
          </div>

          <h2 class="font-bold mt-2 mb-3">{{ section.title }}</h2>

          <button v-if="section.demo" type="button" class="w-full p-4 rounded-2xl bg-gradient-to-r from-rose-500 to-orange-500 text-white text-left mb-2" @click="openPoseSim(section.demo)">
            <div class="font-bold">🎬 互動示範</div>
            <div class="text-[11px] opacity-90">{{ section.demo === 'size' ? '在同一個 3D 場景裡切換 5 種景別，看距離和焦段怎麼改變畫面' : '在同一個 3D 場景裡切換 4 種角度，看相機高度怎麼改變感覺' }}</div>
          </button>

          <div v-if="section.kind === 'moves'" class="space-y-2">
            <button v-for="(m, k) in MOVES" :key="k" type="button" class="w-full text-left bg-white border border-zinc-200/70 rounded-2xl shadow-sm p-3" @click="openMoveSim(k)">
              <div class="font-bold text-sm">{{ m.name }}</div>
              <div class="text-xs text-zinc-600 mt-0.5">{{ m.relation }}</div>
              <SourceChip :src="MOVE_SRC[k]" class="mt-1.5" />
              <div class="text-[11px] text-orange-500 mt-1">▶ 看 3D 動畫（拍人／拍風景）</div>
            </button>
          </div>

          <div v-else-if="section.kind === 'books'" class="space-y-2">
            <p class="text-xs text-zinc-500">App 裡的規則整理自以下 6 本書（皆以自己的話改寫），再加上業界常用的實務做法。</p>
            <div v-for="(b, k) in BOOKS" :key="k" :id="`vg-${k}`" class="bg-white border border-zinc-200/70 rounded-2xl shadow-sm p-4" :class="vlogUi.guide.focus === k ? 'ring-2 ring-orange-400' : ''">
              <div class="flex justify-between items-start gap-2">
                <div><div class="font-bold">《{{ b.title }}》</div><div class="text-[11px] text-zinc-400">{{ b.en }} · {{ b.author }}</div></div>
                <span class="text-[10px] px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 whitespace-nowrap">{{ b.category }}</span>
              </div>
              <div class="text-xs text-zinc-600 mt-2 space-y-1"><div v-for="u in b.uses" :key="u">• {{ u }}</div></div>
            </div>
            <div class="bg-white border border-zinc-200/70 rounded-2xl shadow-sm p-4">
              <div class="font-bold">🛠️ 實務經驗</div>
              <div class="text-xs text-zinc-600 mt-1">黃金時段、A/B-roll、J/L-cut、卡點等業界常用做法，標示為「實務經驗」。</div>
            </div>
          </div>

          <div v-else class="space-y-2">
            <div
              v-for="it in section.items" :key="it.name" :id="`vg-${it.key || it.name}`"
              class="bg-white border border-zinc-200/70 rounded-2xl shadow-sm p-3"
              :class="vlogUi.guide.focus && vlogUi.guide.focus === it.key ? 'ring-2 ring-orange-400' : ''"
            >
              <div class="font-bold text-sm">{{ it.name }} <span v-if="section.id === 'size'" class="text-[10px] text-zinc-400 font-normal">{{ it.key }}</span></div>
              <div class="text-xs text-zinc-600 mt-0.5 leading-relaxed">{{ it.desc }}</div>
              <div class="flex flex-wrap gap-1 mt-1.5">
                <SourceChip :src="it.src" />
                <button v-if="section.demo && it.key" type="button" class="text-[10px] px-2 py-0.5 rounded bg-orange-50 text-orange-600 border border-orange-200" @click="openPoseSim(section.demo, it.key)">🎬 3D 看看</button>
              </div>
            </div>
          </div>

          <template v-if="section.id === 'start'">
            <h3 class="font-bold text-sm mt-6 mb-2">看懂 App 裡的標籤</h3>
            <div class="bg-white border border-zinc-200/70 rounded-2xl shadow-sm p-3 text-xs space-y-2">
              <div><span class="px-1.5 py-0.5 rounded bg-zinc-800 text-white font-bold text-[10px]">中景</span> 景別：主體在畫面裡多大（點一下看 3D）</div>
              <div><span class="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px]">揭示</span> 運鏡動機：為什麼這樣拍</div>
              <div><span class="px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-600 text-[10px] underline decoration-dotted">▶ 推進</span> 運鏡方式，點一下看 3D 動畫</div>
              <div>📱🔮🪖📷 用哪個器材拍</div>
              <div>🍃🤩😋… 這一段想讓觀眾感受到的情緒</div>
              <div>⏳ 等待瞬間：等到這個時刻再錄</div>
              <div>💭 拍之前先問自己的一句話</div>
              <div><b class="text-red-600">前景</b> <b class="text-sky-500">主體</b> <b class="text-violet-500">地標</b> 構圖卡：每一層放什麼</div>
              <div><span class="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-600 text-[10px]">遠</span><span class="px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-400 line-through text-[10px] ml-1">近</span> 鏡頭組檢查：這個場景還缺哪種景別</div>
            </div>
          </template>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, toRef, watch } from 'vue'
import SourceChip from './SourceChip.vue'
import { BOOKS, GUIDE_SECTIONS, MOVE_SRC } from '../../data/vlog/guide'
import { MOVES } from '../../data/vlog/meta'
import { openMoveSim, openPoseSim, vlogUi } from '../../composables/useVlogUi'
import { useDynamicZIndex } from '../../composables/useZIndex'

const { zIndex } = useDynamicZIndex(toRef(() => vlogUi.guide.open))
const scroller = ref<HTMLElement | null>(null)
const section = computed(() => GUIDE_SECTIONS.find(s => s.id === vlogUi.guide.section) || GUIDE_SECTIONS[0])

function go(id: string) {
  vlogUi.guide.section = id
  vlogUi.guide.focus = ''
  scroller.value?.scrollTo({ top: 0 })
}

watch(() => [vlogUi.guide.open, vlogUi.guide.section, vlogUi.guide.focus], async () => {
  if (!vlogUi.guide.open) return
  await nextTick()
  if (vlogUi.guide.focus) document.getElementById(`vg-${vlogUi.guide.focus}`)?.scrollIntoView({ block: 'center' })
})
</script>

<style scoped>
.vlog-fade-enter-active, .vlog-fade-leave-active { transition: opacity .2s; }
.vlog-fade-enter-from, .vlog-fade-leave-to { opacity: 0; }
.no-scrollbar::-webkit-scrollbar { display: none; }
.no-scrollbar { scrollbar-width: none; }
</style>
