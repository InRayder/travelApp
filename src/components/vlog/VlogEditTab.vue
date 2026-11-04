<template>
  <div class="px-4 pt-4 pb-28">
    <div class="grid grid-cols-3 gap-2">
      <div v-for="[icon, v, l] in stats" :key="l" class="bg-white border border-zinc-200/70 rounded-2xl shadow-sm p-3 text-center"><div>{{ icon }}</div><div class="font-bold text-sm">{{ v }}</div><div class="text-[10px] text-zinc-400">{{ l }}</div></div>
    </div>

    <div class="mt-4 bg-white border rounded-2xl shadow-sm p-4" :class="over > 0 ? 'border-rose-200' : 'border-zinc-200/70'">
      <h3 class="font-bold text-sm">✂️ 學會捨棄</h3>
      <p class="text-[11px] text-zinc-500 mt-0.5">
        <template v-if="over > 0">素材比目標多 <b class="text-rose-500">{{ Math.round(over) }} 秒</b>。先剪掉「沒有加深情緒」的鏡頭（標示「有空再拍」的）：</template>
        <template v-else>長度剛好，節奏不拖沓 👍</template>
      </p>
      <div v-if="over > 0" class="mt-2 space-y-1.5">
        <label v-for="it in cutCandidates" :key="it.shot.id" class="flex items-center gap-2 text-xs">
          <input type="checkbox" class="accent-rose-500" :checked="!it.shot.keep" @change="setKeep(it.shot, !($event.target as HTMLInputElement).checked)" />
          <span class="flex-1 truncate">{{ it.shot.desc }}</span><span class="text-zinc-400">{{ it.shot.sec }}s</span>
        </label>
        <p v-if="!cutCandidates.length" class="text-[11px] text-zinc-400">沒有「有空再拍」的鏡頭了，可以到規劃頁縮短秒數或刪除鏡頭。</p>
      </div>
      <SourceChip :src="['murch', '捨棄的哲學']" class="mt-2" />
    </div>

    <h3 class="font-bold text-sm mt-5 mb-2">時間軸 <span class="text-[11px] text-zinc-400 font-normal">按故事順序，照著在 CapCut 排</span></h3>
    <div class="bg-white border border-zinc-200/70 rounded-2xl shadow-sm p-3 overflow-x-auto">
      <div class="flex gap-1 min-w-max">
        <div v-for="(it, i) in timeline" :key="it.key" class="shrink-0 rounded-md overflow-hidden border" :class="it.shot.status === 'done' ? 'border-zinc-300' : 'border-dashed border-amber-400'" :style="{ width: Math.max(34, it.shot.sec * 14) + 'px' }" :title="it.shot.desc">
          <div class="h-10 relative flex items-center justify-center text-[10px] text-white" :style="{ background: VLOG_ARC[it.arc].color + '99' }">
            <VlogThumb v-if="it.shot.thumbId" :id="it.shot.thumbId" img-class="absolute inset-0 w-full h-full object-cover" />
            <span class="relative">{{ it.teaser ? '預告' : i + 1 }}</span>
          </div>
          <div class="h-1" :style="{ background: VLOG_ARC[it.arc].color }"></div>
        </div>
      </div>
      <div class="h-4 mt-1 rounded bg-emerald-100 text-emerald-700 text-[9px] px-1 flex items-center" :style="{ width: total * 14 + 'px', minWidth: '100%' }">♪ {{ VLOG_STYLES[project.style].music }}</div>
      <div class="h-4 mt-1 rounded bg-indigo-100 text-indigo-700 text-[9px] px-1 flex items-center" :style="{ width: total * 14 + 'px', minWidth: '100%' }">🎧 環境音軌（J-cut：聲音比畫面早 0.5 秒進來）</div>
    </div>
    <p class="text-[11px] text-zinc-400 mt-1">虛線 = 還沒拍；色條 = 故事段落；「預告」是從最期待的那一刻借來當開場的畫面</p>

    <div class="mt-4 bg-white border border-zinc-200/70 rounded-2xl shadow-sm p-4">
      <h3 class="font-bold text-sm">🎯 下刀前的六個檢查 <span class="text-[10px] text-zinc-400 font-normal">越上面越重要</span></h3>
      <div class="mt-2 space-y-2">
        <label v-for="([n, w, q], i) in RULE_OF_SIX" :key="n" class="flex items-start gap-2 text-xs">
          <input type="checkbox" class="mt-0.5 accent-orange-500" :checked="!!project.ruleOfSix[i]" @change="project.ruleOfSix[i] = ($event.target as HTMLInputElement).checked; vlog.touch(project.id)" />
          <div class="flex-1">
            <div class="flex items-center gap-2"><b>{{ n }}</b><div class="h-1.5 rounded-full bg-orange-400" :style="{ width: parseInt(w) * 1.2 + 'px' }"></div><span class="text-zinc-400">{{ w }}</span></div>
            <div class="text-zinc-500">{{ q }}</div>
          </div>
        </label>
      </div>
      <SourceChip :src="['murch', '剪輯六準則']" class="mt-2" />
    </div>

    <div v-for="p in packs" :key="p.title" class="mt-3 bg-white border border-zinc-200/70 rounded-2xl shadow-sm">
      <div class="px-4 pt-3 font-bold text-sm flex justify-between">{{ p.title }}<span class="text-zinc-400 text-xs font-normal">✎ 可以直接改</span></div>
      <textarea v-model="texts[p.title]" rows="5" class="w-full px-4 pb-4 pt-2 text-sm text-zinc-600 bg-transparent outline-none resize-y"></textarea>
    </div>

    <button type="button" class="w-full mt-5 py-3 rounded-2xl bg-gradient-to-r from-rose-500 to-orange-500 text-white text-sm font-bold" @click="copyAll">📋 複製全部文字</button>
    <p class="text-[11px] text-zinc-400 text-center mt-2">分鏡圖卡和 PDF 匯出會在下一版推出</p>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import type { VlogArc, VlogProject, VlogShot } from '../../stores/trip'
import { MOVES, RULE_OF_SIX, VLOG_ARC, VLOG_LENGTHS, VLOG_STYLES, sizeName } from '../../data/vlog/meta'
import { FEELS } from '../../data/vlog/feelings'
import { useVlogTrip } from '../../composables/useVlogTrip'
import { vlogToast } from '../../composables/useVlogUi'
import VlogThumb from './VlogThumb.vue'
import SourceChip from './SourceChip.vue'

const props = defineProps<{ project: VlogProject }>()
const { trip, vlog } = useVlogTrip()

const flat = computed(() => props.project.chapters.flatMap(c => c.scenes.flatMap(scene => scene.shots.map(shot => ({ chapter: c, scene, shot })))))
const usable = computed(() => flat.value.filter(x => x.shot.status !== 'skipped'))
const kept = computed(() => usable.value.filter(x => x.shot.keep))
const target = computed(() => VLOG_LENGTHS[props.project.length].sec)

// 開場預告：從最期待的那一刻借一顆必拍鏡頭
const teaser = computed(() => {
  const peakId = props.project.story?.peakId
  const peak = kept.value.filter(x => peakId && (x.scene.eventId === peakId || x.scene.id === peakId))
  return peak.find(x => x.shot.priority === 3 && x.shot.type !== 'SOUND' && x.shot.type !== 'AROLL') || null
})
const timeline = computed(() => {
  const list: { key: string; shot: VlogShot; arc: VlogArc; teaser?: boolean }[] = kept.value.map(x => ({ key: x.shot.id, shot: x.shot, arc: x.chapter.arc }))
  if (teaser.value) list.unshift({ key: `teaser-${teaser.value.shot.id}`, shot: { ...teaser.value.shot, sec: Math.min(2, teaser.value.shot.sec) }, arc: 'hook', teaser: true })
  return list
})
const total = computed(() => timeline.value.reduce((a, x) => a + x.shot.sec, 0))
const over = computed(() => total.value - target.value)
const cutCandidates = computed(() => usable.value.filter(x => x.shot.priority === 1))
const stats = computed(() => [
  ['🎞️', `${kept.value.length} 顆`, '保留'],
  ['⏱️', `${Math.round(total.value)}s / ${target.value}s`, '素材 / 目標'],
  ['⚠️', `${usable.value.filter(x => x.shot.status !== 'done').length} 顆`, '還沒拍'],
] as [string, string, string][])

function setKeep(shot: VlogShot, keep: boolean) {
  vlog.updateShot(props.project.id, shot.id, { keep })
}

// ---------- 剪輯包文字 ----------
const notesBy = (tags: string[]) => props.project.notes.filter(n => n.text && tags.some(t => n.tag.includes(t))).map(n => n.text)

const narration = computed(() => {
  const lines: string[] = []
  const quotes = notesBy(['金句', '靈感'])
  const peakScene = teaser.value?.scene
  const story = props.project.story
  lines.push(`[開場] ${peakScene ? `先放一小段「${peakScene.title}」的畫面，` : ''}${story ? `一句話帶出感覺：${FEELS[story.feel].say.replace(/[「」]/g, '')}` : '用一句話說出這趟旅行最想分享的事'}`)
  props.project.chapters.forEach(c => {
    if (!c.scenes.length) return
    const s = c.scenes[0]
    const tip = c.arc === 'setup' ? `交代要去哪：${s.title}` : c.arc === 'ending' ? `收尾：這趟旅行教會我的一件事是＿＿＿＿` : `${s.title}：${s.mood}的感覺，說一句當下的感受`
    lines.push(`[${c.title}] ${tip}`)
  })
  quotes.forEach(q => lines.push(`[你的速記] ${q}`))
  return lines.join('\n')
})
const titles = computed(() => {
  const chapters = props.project.chapters.filter(c => c.scenes.length).map(c => c.title)
  return [`• 開場大字：${trip.title}（置中，淡入 0.5 秒）`, `• 章節卡：${[...new Set(chapters)].join(' / ')}`, '• 地點小字：左下角，白字 60% 透明', '• 對話或口播：開自動字幕再手動校正'].join('\n')
})
const music = computed(() => {
  const st = VLOG_STYLES[props.project.style]
  const f = props.project.story ? FEELS[props.project.story.feel] : null
  return [`• 主感覺：${f ? f.say : '依風格'}`, `• 配樂：${st.music}`, `• 卡點：開場預告結束在第一個重拍`, `• 調色：${st.color}`, `• 節奏：${st.pace}`].join('\n')
})
const transitions = computed(() => {
  const out: string[] = []
  const scenes = props.project.chapters.flatMap(c => c.scenes)
  scenes.forEach((s, i) => {
    const next = scenes[i + 1]
    if (!next) return
    if (s.shots.some(x => x.move === 'whip') && next.shots.some(x => x.move === 'whip')) out.push(`• ${s.title} 甩鏡 → ${next.title} 甩鏡（同方向接起來）`)
    if (next.shots.some(x => x.type === 'SOUND')) out.push(`• 進入「${next.title}」前，讓環境音先進來 0.5 秒（J-cut）`)
    const a = s.shots[s.shots.length - 1], b = next.shots[0]
    if (a && b && a.move === b.move && ['tilt', 'pan', 'dolly'].includes(a.move)) out.push(`• ${s.title} → ${next.title}：都是${MOVES[a.move].name}，動作接續`)
  })
  return (out.length ? out : ['• 每個場景之間用「環境音先進來」的方式銜接，最簡單也最自然']).join('\n')
})
const shotList = computed(() => timeline.value.map((x, i) => `${x.teaser ? '預告' : i}. ${sizeName(x.shot.size)}｜${MOVES[x.shot.move].name}｜${x.shot.sec}s｜${x.shot.desc}${x.shot.status === 'done' ? ' ✓' : ''}`).join('\n'))

const packs = computed(() => [
  { title: '🎙️ 旁白稿', text: narration.value },
  { title: '🔤 字幕 / 標題卡', text: titles.value },
  { title: '🎵 配樂 & 調色', text: music.value },
  { title: '🔀 轉場配對', text: transitions.value },
  { title: '🎞️ 鏡頭順序', text: shotList.value },
])
const texts = reactive<Record<string, string>>({})
const lastGenerated: Record<string, string> = {}
// 使用者改過的文字保留；沒改過的跟著最新內容更新
watch(packs, list => list.forEach(p => {
  if (texts[p.title] === undefined || texts[p.title] === lastGenerated[p.title]) texts[p.title] = p.text
  lastGenerated[p.title] = p.text
}), { immediate: true })

async function copyAll() {
  const body = `# ${props.project.name}（${trip.title}）\n\n` + packs.value.map(p => `## ${p.title}\n${texts[p.title]}`).join('\n\n')
  try {
    await navigator.clipboard.writeText(body)
    vlogToast('已複製全部文字，可以貼到記事本或 CapCut')
  } catch {
    vlogToast('瀏覽器不允許複製，請手動選取文字', 'warning')
  }
}
</script>
