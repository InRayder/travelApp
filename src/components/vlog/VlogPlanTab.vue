<template>
  <div class="px-4 pt-4 pb-28">
    <!-- 一句話故事 -->
    <button v-if="project.story" type="button" class="w-full text-left mb-3 rounded-2xl p-4 bg-gradient-to-br from-orange-50 to-rose-50 border border-orange-200" @click="feelOpen = true">
      <div class="flex justify-between"><span class="text-[11px] text-orange-600 font-bold">📝 一句話故事</span><span class="text-[11px] text-zinc-400">看拍法 ›</span></div>
      <p class="text-sm mt-1 leading-relaxed" v-html="storySentence"></p>
      <MixBar :mix="FEELS[project.story.feel].mix" class="mt-2" />
    </button>

    <div v-if="project.gen === 'template' && project.mode !== 'quick'" class="mb-3 p-3 rounded-2xl bg-gradient-to-r from-violet-50 to-orange-50 border border-orange-200 text-sm">
      <div class="flex items-center gap-2">
        <div class="flex-1"><b>✨ AI 加強</b><div class="text-[11px] text-zinc-500">讓 AI 依景點特色重新設計鏡頭（已拍、改過的鏡頭會保留）</div></div>
        <button v-if="aiConfig" type="button" class="px-3 py-2 rounded-xl bg-gradient-to-r from-rose-500 to-orange-500 text-white text-xs font-bold shrink-0" :disabled="!!busy" @click="enhanceAll">{{ busy === 'all' ? '設計中…' : '開始' }}</button>
        <button v-else type="button" class="px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs shrink-0" @click="trip.setSettingsOpen(true, 'ai')">設定 Key</button>
      </div>
    </div>

    <div v-if="undo" class="mb-3 p-2.5 rounded-xl bg-zinc-800 text-white text-xs flex items-center gap-2">
      <span class="flex-1">已{{ undo.label }}</span>
      <button type="button" class="underline" @click="doUndo">↩ 復原</button>
    </div>

    <div class="bg-white border border-zinc-200/70 rounded-2xl shadow-sm p-4">
      <div class="flex justify-between items-center">
        <h3 class="font-bold text-sm">情緒曲線</h3>
        <div class="flex gap-2"><span v-for="a in VLOG_ARC" :key="a.label" class="text-[10px] text-zinc-500 flex items-center gap-1"><i class="w-2 h-2 rounded-full inline-block" :style="{ background: a.color }"></i>{{ a.label }}</span></div>
      </div>
      <EmotionCurve :items="curve" show-labels />
      <p class="text-[11px] text-zinc-500">有起伏才好看：前面平一點，高潮才會突出。每一段的感覺可以在場景右上角改。</p>
    </div>

    <p v-if="!project.chapters.length || !allScenes.length" class="text-center text-sm text-zinc-400 py-10">
      {{ project.mode === 'quick' ? '還沒有場景。到「② 拍攝」按「📍 我到了」加入第一個地點' : '沒有場景' }}
    </p>

    <div v-for="c in project.chapters" :key="c.id" class="mt-6">
      <template v-if="c.scenes.length">
        <div class="flex items-center gap-2 mb-1">
          <i class="w-2 h-2 rounded-full inline-block" :style="{ background: VLOG_ARC[c.arc].color }"></i>
          <span class="text-[11px] text-zinc-500">Day {{ c.dayIndex + 1 }} · {{ VLOG_ARC[c.arc].label }}・{{ VLOG_ARC[c.arc].hint }}</span>
        </div>
        <h2 class="font-bold">{{ c.title }}</h2>

        <div v-for="s in c.scenes" :key="s.id" class="mt-3 bg-white border border-zinc-200/70 rounded-2xl shadow-sm overflow-hidden">
          <div class="px-4 pt-3 pb-3">
            <div class="flex justify-between items-start gap-2">
              <div class="min-w-0">
                <div class="text-[11px] text-zinc-400">{{ s.time }}<span v-if="s.fallback" class="text-amber-600"> · ⚠️ AI 沒成功，暫用模板</span></div>
                <div class="font-bold">{{ s.title }}</div>
                <div class="text-[11px] mt-0.5" :class="s.golden ? 'text-amber-600' : 'text-zinc-500'">{{ s.light }}</div>
              </div>
              <select class="text-xs px-2 py-1 rounded-full bg-orange-50 text-orange-700 border border-orange-200 shrink-0" :value="s.mood" aria-label="這一段的感覺" @change="setMood(s, ($event.target as HTMLSelectElement).value as VlogMood)">
                <option v-for="(m, k) in MOODS" :key="k" :value="k">{{ m.emoji }} {{ k }}</option>
              </select>
            </div>
            <div v-if="director && s.ask" class="mt-3 grid grid-cols-3 gap-1.5 text-[11px]">
              <div class="bg-zinc-50 rounded-lg p-2"><div class="text-zinc-400">感受</div><div class="text-zinc-700">{{ s.ask.feel }}</div></div>
              <div class="bg-zinc-50 rounded-lg p-2"><div class="text-zinc-400">交代</div><div class="text-zinc-700">{{ s.ask.tell }}</div></div>
              <div class="bg-zinc-50 rounded-lg p-2"><div class="text-zinc-400">揭示</div><div class="text-zinc-700">{{ s.ask.reveal }}</div></div>
            </div>
            <div class="mt-2 flex items-center gap-1 text-[10px]">
              <span class="text-zinc-400 mr-1">鏡頭組</span>
              <span v-for="cv in coverage(s)" :key="cv.n" class="px-1.5 py-0.5 rounded" :class="cv.ok ? 'bg-emerald-50 text-emerald-600' : 'bg-zinc-100 text-zinc-400 line-through'">{{ cv.n }}</span>
              <button type="button" class="ml-auto text-zinc-400 underline" @click="openGuide('start')">這是什麼？</button>
            </div>
          </div>
          <div class="divide-y divide-zinc-100 border-t border-zinc-100">
            <ShotRow v-for="sh in s.shots" :key="sh.id" :shot="sh" :director="director" @edit="openEdit(s, sh)" />
          </div>
          <div class="flex border-t border-zinc-100 text-[12px] text-zinc-500">
            <button type="button" class="flex-1 py-2" @click="addShot(s)">＋ 加鏡頭</button>
            <button type="button" class="flex-1 py-2 border-l border-zinc-100" :disabled="!!busy" @click="openRegen(c.dayIndex, s)">{{ busy === s.id ? '設計中…' : '🔄 換一組' }}</button>
          </div>
        </div>
      </template>
    </div>

    <!-- 主感覺說明 -->
    <VlogSheet :open="feelOpen" @close="feelOpen = false">
      <template v-if="project.story">
        <div class="text-3xl">{{ FEELS[project.story.feel].emoji }}</div>
        <h3 class="font-bold text-lg mt-1">想讓人覺得{{ FEELS[project.story.feel].say }}</h3>
        <p class="text-sm text-zinc-500">{{ FEELS[project.story.feel].think }}</p>
        <div class="mt-3 text-[11px] text-zinc-500 mb-1">鏡頭比例</div>
        <MixBar :mix="FEELS[project.story.feel].mix" />
        <div class="mt-3 space-y-1.5"><div v-for="[a, b] in FEELS[project.story.feel].how" :key="a" class="flex gap-2 text-sm"><span class="shrink-0 w-10 text-zinc-400">{{ a }}</span><span>{{ b }}</span></div></div>
        <div class="mt-3 flex gap-1.5 flex-wrap"><span v-for="x in FEELS[project.story.feel].examples" :key="x" class="text-[11px] px-2 py-1 rounded-lg bg-zinc-50 border border-zinc-200">🎬 {{ x }}</span></div>
        <SourceChip :src="['murch', '剪輯六準則：情緒優先']" class="mt-3" />
      </template>
    </VlogSheet>

    <!-- 編輯鏡頭 -->
    <VlogSheet :open="!!editing" @close="saveEdit">
      <template v-if="editing">
        <h3 class="font-bold">編輯鏡頭</h3>
        <label class="block text-xs text-zinc-500 mt-3">拍什麼、怎麼拍</label>
        <textarea v-model="editing.draft.desc" rows="3" class="w-full mt-1 bg-zinc-50 border border-zinc-200 rounded-xl p-2.5 text-sm outline-none focus:border-orange-400"></textarea>
        <div class="grid grid-cols-2 gap-2 mt-3">
          <label class="text-xs text-zinc-500">景別
            <select v-model="editing.draft.size" class="w-full mt-1 border border-zinc-200 rounded-lg px-2 py-1.5 bg-white text-sm text-zinc-800">
              <option v-for="k in enumKeys.sizes" :key="k" :value="k">{{ sizeName(k) }}</option>
            </select>
          </label>
          <label class="text-xs text-zinc-500">運鏡
            <select v-model="editing.draft.move" class="w-full mt-1 border border-zinc-200 rounded-lg px-2 py-1.5 bg-white text-sm text-zinc-800">
              <option v-for="(m, k) in MOVES" :key="k" :value="k">{{ m.name }}</option>
            </select>
          </label>
          <label class="text-xs text-zinc-500">器材
            <select v-model="editing.draft.device" class="w-full mt-1 border border-zinc-200 rounded-lg px-2 py-1.5 bg-white text-sm text-zinc-800">
              <option v-for="g in vlog.prefs.gear" :key="g" :value="g">{{ VLOG_GEAR[g].icon }} {{ vlog.prefs.gearModel[g] || VLOG_GEAR[g].name }}</option>
            </select>
          </label>
          <label class="text-xs text-zinc-500">秒數
            <input v-model.number="editing.draft.sec" type="number" min="0.5" max="30" step="0.5" class="w-full mt-1 border border-zinc-200 rounded-lg px-2 py-1.5 text-sm text-zinc-800" />
          </label>
        </div>
        <CompositionCard v-if="editing.draft.type !== 'SOUND' && editing.draft.size !== '-'" :shot="editing.draft" :ratio="project.ratio" :category="editing.scene.category" class="mt-4" />
        <div class="grid grid-cols-2 gap-2 mt-4">
          <button type="button" class="py-2.5 rounded-xl bg-zinc-100 text-sm" :disabled="!!busy || !aiConfig" @click="regenShot">{{ aiConfig ? '🔄 只換這一顆' : '🔄 需要 API Key' }}</button>
          <button type="button" class="py-2.5 rounded-xl bg-red-50 text-red-500 text-sm" @click="deleteShot">🗑️ 刪除</button>
        </div>
        <button type="button" class="w-full mt-2 py-3 rounded-2xl bg-gradient-to-r from-rose-500 to-orange-500 text-white font-bold" @click="saveEdit">完成</button>
      </template>
    </VlogSheet>

    <!-- 換一組 -->
    <VlogSheet :open="!!regen" @close="regen = null">
      <template v-if="regen">
        <h3 class="font-bold">🔄 換一組</h3>
        <p class="text-xs text-zinc-500 mt-1">已拍和你改過（✏️）的鏡頭會保留，只換其他鏡頭。</p>
        <template v-if="aiConfig">
          <div class="text-xs text-zinc-500 mt-4 mb-2">範圍</div>
          <div class="flex gap-2">
            <button v-for="[k, l] in ([['scene', '這個場景'], ['day', `Day ${regen.dayIndex + 1} 全部`]] as const)" :key="k" type="button" class="flex-1 py-2 rounded-xl border text-sm" :class="regen.scope === k ? 'border-orange-400 bg-orange-50' : 'border-zinc-200'" @click="regen.scope = k">{{ l }}</button>
          </div>
          <div class="text-xs text-zinc-500 mt-4 mb-2">想要怎麼換？</div>
          <div class="flex gap-2 flex-wrap">
            <button v-for="[k, l] in HINTS" :key="k" type="button" class="px-3 py-1.5 rounded-full border text-xs" :class="regen.hint === k ? 'border-orange-400 bg-orange-50' : 'border-zinc-200'" @click="regen.hint = k">{{ l }}</button>
          </div>
          <button type="button" class="w-full mt-5 py-3 rounded-2xl bg-gradient-to-r from-rose-500 to-orange-500 text-white font-bold" @click="runRegen">開始</button>
        </template>
        <template v-else>
          <div class="mt-4 p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-700">換一組需要 AI。設定 API Key 後就能使用；也可以直接點鏡頭手動修改。</div>
          <button type="button" class="w-full mt-3 py-3 rounded-2xl bg-zinc-100 text-sm" @click="trip.setSettingsOpen(true, 'ai')">前往設定</button>
        </template>
      </template>
    </VlogSheet>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type { VlogMood, VlogProject, VlogScene, VlogShot } from '../../stores/trip'
import { FEELS, MOODS, WHO, moodLevel } from '../../data/vlog/feelings'
import { MOVES, VLOG_ARC, VLOG_GEAR, enumKeys, sizeName } from '../../data/vlog/meta'
import { regenerateScene, type RegenHint } from '../../services/vlogAi'
import { useVlogTrip } from '../../composables/useVlogTrip'
import { escapeHtml, openGuide, vlogToast } from '../../composables/useVlogUi'
import MixBar from './MixBar.vue'
import EmotionCurve from './EmotionCurve.vue'
import ShotRow from './ShotRow.vue'
import VlogSheet from './VlogSheet.vue'
import SourceChip from './SourceChip.vue'
import CompositionCard from './CompositionCard.vue'

const props = defineProps<{ project: VlogProject; director: boolean }>()
const { trip, vlog, aiConfig, generateOptions, sceneSource } = useVlogTrip()

const HINTS: [RegenHint, string][] = [['', '隨便換'], ['simpler', '更簡單'], ['creative', '更有創意'], ['gear', '換器材'], ['shorter', '少一點']]
const feelOpen = ref(false)
const busy = ref<string | null>(null)
const undo = ref<{ label: string; data: string } | null>(null)
const editing = ref<{ scene: VlogScene; shot: VlogShot; draft: VlogShot } | null>(null)
const regen = ref<{ dayIndex: number; scene: VlogScene; scope: 'scene' | 'day'; hint: RegenHint } | null>(null)

const allScenes = computed(() => props.project.chapters.flatMap(c => c.scenes))
const peakKey = computed(() => props.project.story?.peakId)
const isPeak = (s: VlogScene) => !!peakKey.value && (s.eventId === peakKey.value || s.id === peakKey.value)
const curve = computed(() => allScenes.value.map(s => ({ emoji: MOODS[s.mood]?.emoji ?? '🎬', level: s.level, label: s.title.slice(0, 5), peak: isPeak(s) })))
const storySentence = computed(() => {
  const st = props.project.story
  if (!st) return ''
  const f = FEELS[st.feel]
  const peak = allScenes.value.find(isPeak)
  return `這是一支讓人覺得<b style="color:${f.color}">${f.say}</b>的${escapeHtml(trip.title)}影片，主角是<b>${WHO[st.who].name}</b>${peak ? `，最精彩的是<b>${escapeHtml(peak.title)}</b>` : ''}。`
})

function coverage(s: VlogScene) {
  const has = (sizes: string[]) => s.shots.some(x => sizes.includes(x.size))
  return [
    { n: '遠', ok: has(['ELS', 'LS']) }, { n: '中', ok: has(['MS']) }, { n: '近', ok: has(['CU', 'ECU']) },
    { n: '聲', ok: s.shots.some(x => x.type === 'SOUND') },
  ]
}

function setMood(s: VlogScene, m: VlogMood) {
  s.mood = m
  s.level = moodLevel(m, isPeak(s))
  if (props.project.story) {
    const key = s.eventId || s.id
    props.project.story.moods[key] = m
    props.project.story.moodsEdited = { ...(props.project.story.moodsEdited || {}), [key]: m }
  }
  vlog.touch(props.project.id)
}

function snapshot(label: string) { undo.value = { label, data: JSON.stringify(props.project.chapters) } }
function doUndo() {
  if (!undo.value) return
  props.project.chapters = JSON.parse(undo.value.data)
  undo.value = null
  vlog.touch(props.project.id)
}

function openEdit(scene: VlogScene, shot: VlogShot) { editing.value = { scene, shot, draft: JSON.parse(JSON.stringify(shot)) } }
function saveEdit() {
  const e = editing.value
  if (!e) return
  const changed = (['desc', 'size', 'move', 'device', 'sec'] as const).some(k => e.draft[k] !== e.shot[k])
  if (changed) {
    if (e.draft.size === '-' && e.draft.type !== 'SOUND') e.draft.size = 'MS'
    Object.assign(e.shot, { desc: e.draft.desc, size: e.draft.size, move: e.draft.move, device: e.draft.device, sec: Math.max(0.5, Number(e.draft.sec) || 3), edited: true })
    vlog.touch(props.project.id)
  }
  editing.value = null
}
function deleteShot() {
  const e = editing.value
  if (!e) return
  snapshot('刪除一顆鏡頭')
  e.scene.shots = e.scene.shots.filter(x => x.id !== e.shot.id)
  vlog.touch(props.project.id)
  editing.value = null
}
function addShot(s: VlogScene) {
  const shot: VlogShot = {
    id: crypto.randomUUID(), type: 'MED', size: 'MS', angle: 'eye', device: vlog.prefs.gear[0] || 'phone', lens: '1x', move: 'static', motive: 'calm',
    sec: 3, priority: 2, desc: '新的鏡頭：寫下要拍什麼', layers: { fg: '—', mg: '主體', bg: '—' }, geom: '主體放在三分點', why: '', status: 'todo', keep: true, edited: true,
  }
  s.shots.push(shot)
  vlog.touch(props.project.id)
  openEdit(s, shot)
}

function options() { return generateOptions({ style: props.project.style, ratio: props.project.ratio, length: props.project.length, story: props.project.story }) }

async function regenOne(scene: VlogScene, hint: RegenHint) {
  scene.shots = await regenerateScene(aiConfig.value!, scene, sceneSource(scene), options(), hint)
  scene.fallback = false
}

function openRegen(dayIndex: number, scene: VlogScene) { regen.value = { dayIndex, scene, scope: 'scene', hint: '' } }
async function runRegen() {
  const r = regen.value
  if (!r || !aiConfig.value) return
  regen.value = null
  const targets = r.scope === 'scene' ? [r.scene] : allScenes.value.filter(s => s.dayIndex === r.dayIndex)
  snapshot(r.scope === 'scene' ? `換掉「${r.scene.title}」的鏡頭` : `換掉 Day ${r.dayIndex + 1} 的鏡頭`)
  busy.value = r.scope === 'scene' ? r.scene.id : 'all'
  try {
    for (const s of targets) await regenOne(s, r.hint)
    vlogToast('已換一組新的鏡頭')
  } catch (e) {
    vlogToast(e instanceof Error ? e.message : 'AI 沒有成功，請再試一次', 'error')
  } finally {
    busy.value = null
    vlog.touch(props.project.id)
  }
}

async function regenShot() {
  const e = editing.value
  if (!e || !aiConfig.value) return
  editing.value = null
  snapshot('換掉一顆鏡頭')
  busy.value = e.scene.id
  try {
    // 其他鏡頭暫時視為鎖定，只換掉這一顆
    const tmp: VlogScene = { ...e.scene, shots: e.scene.shots.map(x => (x.id === e.shot.id ? { ...x, edited: false, status: 'todo' as const } : { ...x, edited: true })) }
    const result = await regenerateScene(aiConfig.value, tmp, sceneSource(e.scene), options(), 'shorter')
    const fresh = result.filter(x => !e.scene.shots.some(o => o.id === x.id))[0]
    if (fresh) e.scene.shots = e.scene.shots.map(x => (x.id === e.shot.id ? fresh : x))
    vlogToast('已換掉這一顆')
  } catch (err) {
    vlogToast(err instanceof Error ? err.message : 'AI 沒有成功，請再試一次', 'error')
  } finally {
    busy.value = null
    vlog.touch(props.project.id)
  }
}

async function enhanceAll() {
  if (!aiConfig.value) return
  snapshot('用 AI 加強所有場景')
  busy.value = 'all'
  let failed = 0
  for (const s of allScenes.value) {
    try { await regenOne(s, 'creative') } catch { failed++ }
  }
  busy.value = null
  if (failed < allScenes.value.length) props.project.gen = 'ai'
  vlog.touch(props.project.id)
  vlogToast(failed ? `完成，但有 ${failed} 個場景沒有成功` : '已用 AI 加強所有場景', failed ? 'warning' : 'success')
}
</script>
