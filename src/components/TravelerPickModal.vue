<template>
  <div v-if="show" class="fixed inset-0 flex items-center justify-center px-4" :style="{ zIndex }">
    <div class="absolute inset-0 bg-black/40 backdrop-blur-sm" @click="later"></div>
    <div role="dialog" aria-labelledby="traveler-pick-title" class="relative z-10 w-full max-w-sm bg-[#FDFCF6] rounded-3xl shadow-xl p-6 space-y-4" data-test="traveler-pick">
      <h3 id="traveler-pick-title" class="text-xl font-black text-jp-dark">你是哪一位旅伴？</h3>
      <p class="text-sm leading-relaxed text-gray-500">選了之後，記帳時「誰付錢」會預設是你。</p>

      <div v-if="!loaded" class="py-4 text-center text-sm text-gray-400">讀取旅伴名單中…</div>
      <template v-else>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="r in store.travelerList"
            :key="r.id"
            type="button"
            class="px-3 py-1.5 rounded-full border text-sm font-bold transition-colors disabled:opacity-40"
            :class="choice === r.id ? 'bg-jp-dark text-white border-jp-dark' : 'bg-white text-jp-dark border-gray-200'"
            :disabled="!!takenBy(r.id)"
            :aria-pressed="choice === r.id"
            :title="takenBy(r.id) ? `${takenBy(r.id)} 已經選了` : ''"
            @click="choice = r.id"
          >{{ r.name }}<span v-if="takenBy(r.id)" class="font-normal">（{{ takenBy(r.id) }}）</span></button>
          <button
            type="button"
            class="px-3 py-1.5 rounded-full border border-dashed text-sm font-bold"
            :class="choice === NEW ? 'bg-jp-dark text-white border-jp-dark' : 'bg-white text-gray-600 border-gray-300'"
            :aria-pressed="choice === NEW"
            data-test="traveler-new"
            @click="choice = NEW"
          >＋ 都不是，新增我</button>
        </div>
        <input
          v-if="choice === NEW"
          v-model="newName"
          type="text"
          maxlength="40"
          class="w-full p-2.5 rounded-xl bg-white border border-gray-200 text-base outline-none focus:border-jp-mustard"
          placeholder="你的名字"
          aria-label="你的名字"
        />
        <p v-if="error" class="text-sm text-[#C2363B]">{{ error }}</p>
      </template>

      <div class="flex gap-3 pt-1">
        <button type="button" class="flex-1 py-3 rounded-xl border border-gray-200 text-gray-600 font-bold text-sm" @click="later">之後再說</button>
        <button
          type="button"
          class="flex-1 py-3 rounded-xl bg-jp-dark text-white font-bold text-sm disabled:opacity-50"
          :disabled="!canSave || saving"
          data-test="traveler-save"
          @click="save"
        >{{ saving ? '儲存中…' : '確定' }}</button>
      </div>
      <p class="text-xs text-gray-400">之後也可以在「設定 → 成員與邀請」改。</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { withWait } from '../composables/useWait'
import { useDynamicZIndex } from '../composables/useZIndex'
import { useAuthStore } from '../stores/auth'
import { useTripStore } from '../stores/trip'
import { useNotificationStore } from '../stores/notification'
import { syncState } from '../services/cloudSync'
import { setMemberTraveler, travelerPrompt } from '../services/members'
import { ownerSelfId } from '../utils/travelers'

const auth = useAuthStore()
const store = useTripStore()
const notify = useNotificationStore()

const NEW = '__new__'
const show = computed(() => !!travelerPrompt.tripId && !!auth.user)
const { zIndex } = useDynamicZIndex(show)

/** 等雲端的成員名單載入（裡面要有自己）才顯示選項，名單才是最新的 */
const loaded = computed(() => syncState.tripId === travelerPrompt.tripId
  && syncState.members.some(m => m.uid === auth.user?.uid))
const takenBy = (t: string) => syncState.members.find(m => m.uid !== auth.user?.uid && m.traveler === t)?.name
  || (t === ownerSelfId(store.travelerList, syncState.members) && syncState.members.find(m => m.role === 'owner' && m.uid !== auth.user?.uid)?.name) || ''

const choice = ref('')
const newName = ref('')
const saving = ref(false)
const error = ref('')

watch(loaded, (ok) => {
  if (!ok) return
  const mine = auth.user?.name || ''
  const current = syncState.members.find(m => m.uid === auth.user?.uid)?.traveler || ''
  newName.value = mine
  // 已經選過就帶入；名字剛好在名單上就幫他選好
  const sameName = store.travelerList.find(t => t.name === mine)?.id || ''
  choice.value = current && store.travelers.includes(current) ? current
    : sameName && !takenBy(sameName) ? sameName : ''
}, { immediate: true })

const canSave = computed(() => (choice.value === NEW ? !!newName.value.trim() : !!choice.value))

const later = () => { travelerPrompt.tripId = '' }

const save = async () => {
  if (!auth.user || !canSave.value) return
  const isNew = choice.value === NEW
  const name = isNew ? newName.value.trim() : store.nameOf(choice.value)
  // 新增時名字跟現有旅伴一樣，就當成選那一位
  const existing = isNew ? store.travelerList.find(t => t.name === name)?.id || '' : choice.value
  error.value = ''
  if (existing && takenBy(existing)) { error.value = `「${name}」已經是 ${takenBy(existing)}，請換一個名字`; return }
  saving.value = true
  try {
    const tripId = travelerPrompt.tripId, uid = auth.user.uid
    await withWait('正在儲存', () => setMemberTraveler(tripId, uid, existing ? { travelerId: existing } : { newName: name }))
    notify.add(`你在這趟行程是「${name}」`, 'success')
    travelerPrompt.tripId = ''
  } catch (e: any) {
    error.value = '儲存失敗：' + (e?.message || e)
  } finally {
    saving.value = false
  }
}
</script>
