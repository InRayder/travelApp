<template>
  <div class="px-5 pt-6 pb-28">
    <p class="text-[11px] text-zinc-400 tracking-widest">VLOG STUDIO</p>
    <div class="flex justify-between items-center">
      <h1 class="text-2xl font-bold">🎬 我的 Vlog</h1>
      <button type="button" class="text-xs px-3 py-1.5 rounded-full bg-white border border-zinc-200" @click="openGuide()">📖 小百科</button>
    </div>
    <p class="text-sm text-zinc-500">{{ trip.title }} · {{ subtitle }}</p>

    <template v-if="!vlog.projects.length">
      <div class="mt-6 bg-white border border-zinc-200/70 rounded-2xl shadow-sm p-6 text-center">
        <div class="text-5xl">🎞️</div>
        <h2 class="text-lg font-bold mt-3">為這趟旅程拍一支 Vlog</h2>
        <p class="text-sm text-zinc-500 mt-1">1 分鐘設定，App 幫你把行程變成分鏡表</p>
        <div class="text-left text-xs text-zinc-600 mt-5 space-y-2">
          <div>🗂️ <b>規劃</b>：每個景點該拍哪幾顆、怎麼拍</div>
          <div>🎥 <b>拍攝</b>：到現場照著清單拍，按一下打勾</div>
          <div>✂️ <b>剪輯包</b>：回家照著時間軸在 CapCut 排片</div>
        </div>
        <button type="button" class="w-full mt-6 py-3.5 rounded-2xl bg-gradient-to-r from-rose-500 to-orange-500 text-white font-bold" @click="emit('create')">＋ 建立第一支 Vlog</button>
        <template v-if="onTrip">
          <button type="button" class="w-full mt-2 py-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 text-sm font-bold" @click="emit('quick')">📍 現在就開拍（隨拍模式）</button>
          <p class="text-[11px] text-zinc-400 mt-1">已經在旅途中？不用先規劃，走到哪拍到哪</p>
        </template>
      </div>
      <button type="button" class="w-full mt-3 bg-white border border-zinc-200/70 rounded-2xl shadow-sm p-3 text-left flex items-center gap-3" @click="openGuide('start')">
        <span class="text-2xl">🔰</span>
        <div class="flex-1"><div class="text-sm font-bold">第一次拍 Vlog？</div><div class="text-[11px] text-zinc-500">3 分鐘看懂新手六原則與 App 標籤</div></div>
        <span class="text-zinc-300">›</span>
      </button>
    </template>

    <div v-else class="mt-5 space-y-3">
      <button v-for="p in vlog.projects" :key="p.id" type="button" class="w-full text-left bg-white border border-zinc-200/70 rounded-2xl shadow-sm p-4" @click="emit('open', p.id)">
        <div class="flex justify-between items-start">
          <div>
            <div class="font-bold">{{ p.name }}</div>
            <div class="text-[11px] text-zinc-500 mt-0.5">
              {{ VLOG_STYLES[p.style].emoji }} {{ VLOG_STYLES[p.style].name }} · {{ p.ratio }} · {{ VLOG_LENGTHS[p.length].label }} · {{ p.gen === 'ai' ? 'AI' : '模板' }}{{ p.mode === 'quick' ? ' · 隨拍' : '' }}
            </div>
            <div v-if="p.story" class="text-[11px] mt-1" :style="{ color: FEELS[p.story.feel].color }">{{ FEELS[p.story.feel].emoji }} {{ FEELS[p.story.feel].say }}</div>
          </div>
          <span class="text-zinc-300 text-xl">›</span>
        </div>
        <div class="mt-3 flex items-center gap-2">
          <div class="flex-1 h-1.5 bg-zinc-100 rounded-full overflow-hidden"><div class="h-full bg-gradient-to-r from-rose-500 to-orange-500" :style="{ width: progress(p).pct + '%' }"></div></div>
          <span class="text-[11px] text-zinc-400">{{ progress(p).done }}/{{ progress(p).total }} 鏡頭</span>
        </div>
        <div v-if="p.parentId" class="text-[10px] text-sky-600 mt-2">🔗 和「{{ vlog.projectById(p.parentId)?.name || '已刪除的版本' }}」共用已拍素材</div>
      </button>
      <button type="button" class="w-full py-3 rounded-2xl border border-dashed border-zinc-300 text-sm text-zinc-500" @click="emit('create')">＋ 新增另一個版本</button>
      <p class="text-[11px] text-zinc-400 text-center">例如同一趟旅程做 60 秒 Reels ＋ 8 分鐘 YouTube</p>
      <button v-if="onTrip" type="button" class="w-full py-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 text-sm font-bold" @click="emit('quick')">📍 隨拍模式</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { VlogProject } from '../../stores/trip'
import { VLOG_LENGTHS, VLOG_STYLES } from '../../data/vlog/meta'
import { FEELS } from '../../data/vlog/feelings'
import { openGuide } from '../../composables/useVlogUi'
import { useVlogTrip } from '../../composables/useVlogTrip'

const emit = defineEmits<{ create: []; quick: []; open: [id: string] }>()
const { trip, vlog, onTrip, todayIndex, eventCount } = useVlogTrip()

const subtitle = computed(() => {
  if (onTrip.value) return `旅途中 Day ${todayIndex.value + 1}`
  if (!eventCount.value) return '尚未排行程'
  return `${trip.days.length} 天 · ${eventCount.value} 個行程`
})

function progress(p: VlogProject) {
  const shots = p.chapters.flatMap(c => c.scenes.flatMap(s => s.shots))
  const done = shots.filter(s => s.status === 'done').length
  return { done, total: shots.length, pct: shots.length ? (done / shots.length) * 100 : 0 }
}
</script>
