<template>
  <!-- 東西放哪：停好車、放好行李時記一下 -->
  <TodaySheet :isOpen="parkSheet.open" title="東西放哪" scope="me" data-test="park-sheet" @close="close">
    <div class="flex gap-2" role="radiogroup" aria-label="放了什麼">
      <button v-for="k in PARKED_KINDS" :key="k.id" type="button" role="radio" :aria-checked="kind === k.id" class="flex-1 h-12 rounded-2xl font-bold flex items-center justify-center gap-2" :class="kind === k.id ? 'bg-[#2E2C29] text-white' : 'bg-[#F3ECDA]'" :data-test="`park-kind-${k.id}`" @click="kind = k.id">
        <font-awesome-icon :icon="k.icon" />{{ k.label }}
      </button>
    </div>

    <div class="mt-4 text-sm font-bold">拍一張，回來好找</div>
    <label class="mt-1.5 relative block rounded-2xl overflow-hidden border-2 cursor-pointer focus-within:outline-3 focus-within:outline-[#2E2C29]" :class="photo ? 'border-transparent' : 'border-dashed border-[#CFC4A6] bg-white'">
      <img v-if="photo" :src="photo" alt="剛拍的照片" class="w-full h-48 object-cover" data-test="park-photo" />
      <span v-else class="h-28 flex flex-col items-center justify-center gap-1.5 text-[#55504A]"><font-awesome-icon :icon="reading ? 'fa-solid fa-spinner' : 'fa-solid fa-camera'" :spin="reading" class="text-2xl" />柱子編號、櫃號或旁邊的店</span>
      <span v-if="photo" class="absolute right-2 bottom-2 h-9 px-3 rounded-full bg-[#2E2C29]/90 text-white text-sm font-bold flex items-center">換一張</span>
      <input type="file" accept="image/*" capture="environment" class="sr-only" data-test="park-file" @change="pick" />
    </label>

    <label class="mt-4 block text-sm font-bold" for="park-note">樓層、櫃號</label>
    <input id="park-note" v-model="note" maxlength="60" class="mt-1.5 w-full h-12 px-4 rounded-2xl border border-[#D8CFBA] bg-white text-base" :placeholder="kindOfParked(kind).hint" data-test="park-note" />

    <div class="mt-4 text-sm font-bold">幾點前要拿</div>
    <div class="mt-1.5 flex items-center gap-2">
      <input v-model="due" type="time" class="h-12 px-3 rounded-2xl border border-[#D8CFBA] bg-white text-base" aria-label="幾點前要拿" data-test="park-due" />
      <button v-if="due" type="button" class="h-12 px-3 text-sm font-bold text-[#6E695F]" @click="due = ''">不用</button>
      <span v-else class="text-sm text-[#6E695F]">沒有時間限制就不用填</span>
    </div>

    <p v-if="error" class="mt-3 text-sm font-bold text-[#B5473A]" role="alert" data-test="park-error">{{ error }}</p>
    <button type="button" class="mt-4 w-full h-14 rounded-2xl bg-[#E6B422] font-black text-[17px] flex items-center justify-center gap-2 disabled:opacity-60" :disabled="busy || reading" data-test="park-save" @click="save">
      <font-awesome-icon :icon="busy ? 'fa-solid fa-spinner' : 'fa-solid fa-location-dot'" :spin="busy" />{{ busy ? '找現在的位置…' : '記下現在的位置' }}
    </button>
    <p class="mt-3 text-[13px] leading-relaxed text-[#6E695F]">位置和照片只存在這台裝置，旅伴看不到。地下室定位會偏，照片最有用。</p>
  </TodaySheet>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { addParked, parked, parkSheet, whereNow } from '../../services/parked'
import { shrinkImageDataUrl } from '../../utils/imageResize'
import { dueAt, kindOfParked, PARKED_KINDS, type ParkedKind } from '../../utils/parked'
import TodaySheet from '../today/TodaySheet.vue'

const router = useRouter()
const kind = ref<ParkedKind>('car'), note = ref(''), due = ref(''), photo = ref(''), error = ref('')
const busy = ref(false), reading = ref(false)
/** 每次打開都換一號，等照片或定位時關掉的就不算 */
let turn = 0
watch(() => parkSheet.open, open => {
  turn++
  if (!open) return
  // 車子已經記了，多半是要記行李
  kind.value = parked.list.some(p => p.kind === 'car') ? 'bag' : 'car'
  note.value = due.value = photo.value = error.value = ''
  busy.value = reading.value = false
}, { immediate: true })
const close = () => { parkSheet.open = false }

async function pick(e: Event) {
  const input = e.target as HTMLInputElement, file = input.files?.[0], mine = turn
  input.value = ''
  if (!file) return
  reading.value = true
  error.value = ''
  try {
    const url = await new Promise<string>((ok, no) => {
      const r = new FileReader()
      r.onload = () => ok(r.result as string)
      r.onerror = () => no(r.error)
      r.readAsDataURL(file)
    })
    const small = await shrinkImageDataUrl(url)
    if (mine === turn) photo.value = small
  } catch { if (mine === turn) error.value = '這張照片打不開，再拍一次' }
  finally { if (mine === turn) reading.value = false }
}

async function save() {
  const mine = turn, now = new Date()
  busy.value = true
  error.value = ''
  const pos = await whereNow()
  if (mine !== turn) return
  if (!pos && !photo.value && !note.value.trim()) {
    busy.value = false
    error.value = '抓不到現在的位置。拍張照片或寫樓層、櫃號，就能先記下來'
    return
  }
  try {
    await addParked({ kind: kind.value, note: note.value.trim(), ...(due.value ? { due: dueAt(due.value, now) } : {}), ...(pos ? { pos } : {}), ...(photo.value ? { photo: photo.value } : {}) })
    if (mine === turn) close()
    if (router.currentRoute.value.path !== '/today') void router.push('/today')
  } catch (e) {
    if (mine !== turn) return
    error.value = (e as Error).message
    busy.value = false
  }
}
</script>
