<template>
  <!-- 印章盒：用照片做的旅遊印章 -->
  <section class="flex flex-col gap-4" data-test="stamp-box">
    <div v-if="stampBox.error" class="rounded-[18px] pp-card px-5 py-6 text-sm" role="alert">{{ stampBox.error }}</div>
    <div v-else-if="stampBox.loaded && !stampBox.list.length" class="rounded-[18px] pp-card px-5 py-8 text-center" data-test="stamp-box-empty">
      <font-awesome-icon icon="fa-solid fa-stamp" class="text-3xl pp-accent" />
      <h2 class="mt-3 font-bold">把去過的地方做成印章</h2>
      <p class="mt-1 text-sm pp-muted">選一張塔、城或鳥居的照片，就會變成線條印章。</p>
      <button type="button" class="mt-4 h-12 px-6 rounded-xl bg-[#E6B422] text-[#2E2C29] font-bold" data-tour="stamp" data-test="stamp-add" @click="making = true">做第一顆</button>
    </div>
    <template v-else-if="stampBox.loaded">
      <button type="button" class="h-12 rounded-xl bg-[#E6B422] text-[#2E2C29] font-bold" data-tour="stamp" data-test="stamp-add" @click="making = true"><font-awesome-icon icon="fa-solid fa-plus" class="mr-1.5" />做一顆印章</button>
      <!-- 顯示哪些：全部、某一趟、某個國家 -->
      <div class="flex flex-col gap-2.5" data-test="stamp-filter">
        <div class="flex p-1 rounded-2xl pp-chip" role="group" aria-label="印章怎麼分">
          <button v-for="m in MODES" :key="m.id" type="button" class="flex-1 h-10 rounded-xl text-sm font-bold" :class="mode === m.id ? 'pp-dark' : ''" :aria-pressed="mode === m.id" :data-test="`stamp-mode-${m.id}`" @click="mode = m.id">{{ m.label }}</button>
        </div>
        <div v-if="mode !== 'all'" class="flex flex-wrap gap-2" role="group" :aria-label="mode === 'trip' ? '選行程' : '選國家'">
          <button v-for="g in groups" :key="g.key" type="button" class="max-w-full h-10 px-3.5 rounded-full text-sm font-bold flex items-center gap-1.5" :class="g === group ? 'pp-dark' : 'pp-chip'" :aria-pressed="g === group" data-test="stamp-group" @click="picked = g.key">
            <span v-if="g.flag" class="text-base leading-none" aria-hidden="true">{{ g.flag }}</span><span class="truncate">{{ g.label }}</span><span v-if="g.sub" class="shrink-0 text-xs font-normal opacity-75">{{ g.sub }}</span><span class="shrink-0 tabular-nums font-normal">{{ g.stamps.length }}</span>
          </button>
        </div>
        <p v-if="group.key === NO_GROUP" class="text-xs pp-muted" data-test="stamp-group-note">{{ mode === 'trip' ? '日期對不上任何行程。點開印章，可以自己選是哪一趟。' : '點開印章標上地點，或選是哪一趟，就會分到國家。' }}</p>
      </div>
      <!-- 有標地點的印章放在地圖上 -->
      <div v-if="placed.length" class="h-64 rounded-[18px] overflow-hidden pp-card" data-test="stamp-box-map"><StampMap :stamps="placed" @open="openId = $event" /></div>
      <ul class="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <li v-for="s in group.stamps" :key="s.id">
          <button type="button" class="w-full rounded-[18px] pp-card p-3 text-center" data-test="stamp-item" @click="openId = s.id">
            <img :src="s.image" alt="" class="w-full aspect-square" />
            <span class="mt-2 block text-sm font-bold truncate">{{ s.name || '沒有名字' }}</span>
            <span class="block text-xs pp-muted">{{ stampDate(s.date) || '沒有日期' }}</span>
            <span v-if="s.place?.name && s.place.name !== s.name" class="block text-xs pp-muted truncate"><font-awesome-icon icon="fa-solid fa-location-dot" class="mr-1" />{{ s.place.name }}</span>
          </button>
        </li>
      </ul>
    </template>
    <p class="text-xs pp-muted" data-test="stamp-backup">{{ backupText }}</p>
    <StampMakerModal :isOpen="making" @close="making = false" @saved="onSaved" />
    <StampDetailModal :stamp="opened" @close="openId = ''" />
  </section>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, ref, watch } from 'vue'
import StampMakerModal from './StampMakerModal.vue'
import StampDetailModal from './StampDetailModal.vue'
import { loadStamps, stampBox, type Stamp } from '../../services/stampBox'
import { useStampTrips } from '../../composables/useStampTrips'
import { groupStamps, NO_GROUP, type StampGroupMode } from '../../utils/stampGroups'
import { stampDate } from '../../utils/stampDraw'
import { useNotificationStore } from '../../stores/notification'

const StampMap = defineAsyncComponent(() => import('./StampMap.vue'))

const notify = useNotificationStore()
const making = ref(false)
const openId = ref('')

const MODES: { id: StampGroupMode; label: string }[] = [{ id: 'all', label: '全部' }, { id: 'trip', label: '行程' }, { id: 'country', label: '國家' }]
const mode = ref<StampGroupMode>('all')
const picked = ref<string | null>(null)
const { trips, activeId } = useStampTrips()
const groups = computed(() => groupStamps(stampBox.list, mode.value, trips.value, activeId.value))
/** 選的那一組空了（印章改到別趟、刪掉），就回到第一組 */
const group = computed(() => groups.value.find(g => g.key === picked.value) || groups.value[0])
watch(mode, () => { picked.value = null })

/** 新做的印章不在目前這一組的話，切回全部，才看得到 */
function onSaved(s: Stamp) {
  if (!group.value?.stamps.some(x => x.id === s.id)) mode.value = 'all'
  notify.add('印章放進印章盒了', 'success')
}

const backupText = computed(() => ({
  off: '沒有登入，印章只存在這台裝置。登入後會自動備份，換手機也看得到。',
  busy: '正在備份到你的帳號…',
  ok: '備份好了，換手機登入也看得到。旅伴看不到。',
  wait: '先存在這台裝置，稍後會再備份。',
}[stampBox.backup]))
const placed = computed(() => group.value.stamps.filter(s => s.place))
const opened = computed(() => stampBox.list.find(s => s.id === openId.value) || null)
onMounted(() => { void loadStamps() })
</script>
