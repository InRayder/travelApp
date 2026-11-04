<template>
  <VlogSheet :open="open" :dark="dark" @close="emit('close')">
    <h3 class="font-bold">📍 你在哪裡？</h3>
    <p class="text-[11px] text-zinc-500 mt-0.5">輸入地點名稱，App 會依地點類型給你一組鏡頭</p>
    <div v-if="suggestions.length" class="flex gap-2 mt-3 flex-wrap">
      <button v-for="s in suggestions" :key="s.id" type="button" class="text-xs px-3 py-1.5 rounded-full" :class="dark ? 'bg-white/10' : 'bg-zinc-100'" @click="pickSuggestion(s)">{{ s.title }}</button>
    </div>
    <input v-model="name" placeholder="地點名稱" class="w-full mt-3 border rounded-2xl p-3 text-sm outline-none focus:border-orange-400" :class="dark ? 'bg-white/5 border-white/10' : 'bg-zinc-50 border-zinc-200'" @input="cat = guessCategory(name)" />
    <div class="text-xs text-zinc-400 mt-4 mb-2">這是什麼地方？（決定給你哪一組鏡頭）</div>
    <div class="flex gap-2 flex-wrap">
      <button v-for="k in CATS" :key="k" type="button" class="text-xs px-3 py-1.5 rounded-full border" :class="cat === k ? 'bg-orange-500/20 border-orange-400' : (dark ? 'border-white/10' : 'border-zinc-200')" @click="cat = k">{{ EVENT_CAT_LABEL[k] }}</button>
    </div>
    <button type="button" class="w-full mt-5 py-3.5 rounded-2xl bg-gradient-to-r from-rose-500 to-orange-500 text-white font-bold" :disabled="!name.trim()" @click="save(true)">給我一組鏡頭，也加入行程</button>
    <button type="button" class="w-full mt-2 py-3 rounded-2xl text-sm" :class="dark ? 'bg-white/10' : 'bg-zinc-100'" :disabled="!name.trim()" @click="save(false)">只加入 Vlog</button>
  </VlogSheet>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import VlogSheet from './VlogSheet.vue'
import type { Event, VlogMood, VlogProject } from '../../stores/trip'
import { EVENT_CAT_LABEL } from '../../data/vlog/meta'
import { FEELS } from '../../data/vlog/feelings'
import { buildTemplateScene, type SceneSource } from '../../services/vlogBuilder'
import { guessCategory, useVlogTrip } from '../../composables/useVlogTrip'
import { vlogToast } from '../../composables/useVlogUi'

const props = defineProps<{ open: boolean; project: VlogProject; dayIndex: number; dark?: boolean }>()
const emit = defineEmits<{ close: []; added: [sceneId: string] }>()
const { vlog, itinerarySources, buildContext, addToItinerary } = useVlogTrip()
const CATS: Event['category'][] = ['fun', 'food', 'shop', 'stay', 'transport']
const name = ref('')
const cat = ref<Event['category']>('fun')
const picked = ref<SceneSource | null>(null)

// 建議：當天行程中，還沒有放進這支 Vlog 的地點
const suggestions = computed(() => {
  const used = new Set(props.project.chapters.flatMap(c => c.scenes.map(s => s.eventId)).filter(Boolean))
  return itinerarySources.value.filter(s => s.dayIndex === props.dayIndex && s.eventId && !used.has(s.eventId)).slice(0, 4)
})
watch(() => props.open, o => { if (o) { name.value = ''; cat.value = 'fun'; picked.value = null } })

function pickSuggestion(s: SceneSource) { picked.value = s; name.value = s.title; cat.value = s.category }

function defaultMood(): VlogMood {
  const f = props.project.story?.feel
  if (cat.value === 'food') return '滿足'
  if (cat.value === 'shop') return '好奇'
  if (cat.value === 'stay') return '放鬆'
  return f ? FEELS[f].sideMood : '開心'
}

function save(sync: boolean) {
  const title = name.value.trim()
  if (!title) return
  const time = new Date().toTimeString().slice(0, 5)
  let eventId = picked.value?.title === title ? picked.value.eventId : undefined
  if (sync && !eventId) eventId = addToItinerary(props.dayIndex, { title, category: cat.value, time })
  const mood = defaultMood()
  const src: SceneSource = { id: eventId || crypto.randomUUID(), eventId, title, time: picked.value?.time || time, dayIndex: props.dayIndex, category: cat.value, lat: picked.value?.lat, lng: picked.value?.lng }
  const scene = buildTemplateScene(src, { ...buildContext(props.project.story), moods: { [src.id]: mood } })
  const chapterTitle = props.project.mode === 'quick' ? `Day ${props.dayIndex + 1}・旅途隨拍` : `Day ${props.dayIndex + 1}・計畫外的驚喜`
  let chapter = props.project.chapters.find(c => c.dayIndex === props.dayIndex && c.title === chapterTitle)
  if (!chapter) {
    chapter = { id: crypto.randomUUID(), dayIndex: props.dayIndex, title: chapterTitle, arc: 'peak', scenes: [] }
    props.project.chapters.push(chapter)
    props.project.chapters.sort((a, b) => a.dayIndex - b.dayIndex)
  }
  chapter.scenes.push(scene)
  vlog.touch(props.project.id)
  vlogToast(`已加入 ${scene.shots.length} 顆鏡頭${sync ? '，也同步到行程' : ''}`)
  emit('added', scene.id)
  emit('close')
}
</script>
