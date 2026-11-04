<template>
  <VlogSheet :open="open" :dark="dark" @close="emit('close')">
    <h3 class="font-bold">{{ shot ? `附到：${shot.desc.slice(0, 16)}…` : '快速速記' }}</h3>
    <p class="text-[11px] text-zinc-500 mt-0.5">🕓 {{ now }} · {{ place ? `📍 ${place}` : '📍 位置會自動記錄（如果允許定位）' }}</p>

    <label class="mt-4 block rounded-2xl border border-dashed p-4 text-center cursor-pointer" :class="dark ? 'border-white/20' : 'border-zinc-300'">
      <input type="file" accept="image/*,video/*" class="hidden" @change="pick" />
      <img v-if="preview" :src="preview" class="mx-auto max-h-40 rounded-xl" alt="縮圖預覽" />
      <div v-else class="text-zinc-400 text-sm">{{ busy ? '產生縮圖中…' : '📷 選照片 / 影片' }}<br /><span class="text-[11px] text-zinc-500">只存一張小縮圖，不會複製原始檔案</span></div>
    </label>

    <div v-if="!shot" class="flex gap-2 mt-4 flex-wrap">
      <button v-for="t in NOTE_TAGS" :key="t" type="button" class="text-xs px-3 py-1.5 rounded-full border" :class="tag === t ? 'bg-orange-500/20 border-orange-400' : (dark ? 'border-white/10' : 'border-zinc-200')" @click="tag = t">{{ t }}</button>
    </div>

    <textarea v-model="text" rows="3" placeholder="一句話記下當下感受 → 之後會變成旁白素材" class="w-full mt-4 border rounded-2xl p-3 text-sm outline-none focus:border-orange-400" :class="dark ? 'bg-white/5 border-white/10' : 'bg-zinc-50 border-zinc-200'"></textarea>
    <button type="button" class="w-full mt-4 py-3.5 rounded-2xl bg-gradient-to-r from-rose-500 to-orange-500 text-white font-bold" :disabled="busy" @click="save">{{ shot ? '儲存並標記拍好了' : '儲存' }}</button>
  </VlogSheet>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import VlogSheet from './VlogSheet.vue'
import type { VlogShot } from '../../stores/trip'
import { useVlogStore } from '../../stores/vlog'
import { NOTE_TAGS } from '../../data/vlog/meta'
import { makeThumbnail, saveThumb } from '../../services/vlogMedia'
import { vlogToast } from '../../composables/useVlogUi'

const props = defineProps<{ open: boolean; projectId: string; shot?: VlogShot | null; place?: string; dark?: boolean }>()
const emit = defineEmits<{ close: [] }>()
const vlog = useVlogStore()

const preview = ref<string | null>(null)
const blob = ref<Blob | null>(null)
const busy = ref(false)
const tag = ref(NOTE_TAGS[0])
const text = ref('')
const now = ref('')
const coords = ref<{ lat: number; lng: number } | null>(null)

watch(() => props.open, o => {
  if (!o) return
  preview.value && URL.revokeObjectURL(preview.value)
  preview.value = null; blob.value = null; text.value = props.shot?.note || ''; tag.value = NOTE_TAGS[0]; coords.value = null
  now.value = new Date().toTimeString().slice(0, 5)
  navigator.geolocation?.getCurrentPosition(p => { coords.value = { lat: p.coords.latitude, lng: p.coords.longitude } }, () => undefined, { timeout: 5000, maximumAge: 60000 })
})

async function pick(e: globalThis.Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  busy.value = true
  try {
    blob.value = await makeThumbnail(file)
    preview.value = URL.createObjectURL(blob.value)
  } catch (err) {
    vlogToast(err instanceof Error ? err.message : '無法讀取這個檔案', 'error')
  } finally {
    busy.value = false
  }
}

async function save() {
  busy.value = true
  try {
    const thumbId = blob.value ? await saveThumb(blob.value) : undefined
    if (props.shot) {
      vlog.updateShot(props.projectId, props.shot.id, { ...(thumbId ? { thumbId } : {}), note: text.value.trim() || undefined, status: 'done', doneAt: new Date().toISOString() })
    } else {
      vlog.addNote(props.projectId, {
        id: crypto.randomUUID(), tag: tag.value, text: text.value.trim(), thumbId, time: now.value, place: props.place,
        lat: coords.value?.lat, lng: coords.value?.lng, createdAt: new Date().toISOString(),
      })
    }
    vlogToast('已儲存')
    emit('close')
  } catch {
    vlogToast('儲存失敗，請再試一次', 'error')
  } finally {
    busy.value = false
  }
}
</script>
