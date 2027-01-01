<template>
  <div class="h-full flex flex-col bg-jp-cream">
    <GuidesSplit
      v-if="!isPhone"
      ref="splitRef"
      class="flex-1 min-h-0"
      :guides="attractionGuides"
      @open-import="openImportModal"
      @add-new="addNewGuide"
      @edit="editGuide"
      @add-to-itinerary="openAddToItinerary"
      @set-status="setStatus"
      @save-notes="saveNotes"
      @plan-pool="keys => { planKeys = keys; poolPlanOpen = true }"
      @open-past="pastOpen = true"
      @suggest="suggestOpen = true"
    />
    <PhoneGuides
      v-else
      class="flex-1 min-h-0"
      :past="hasPassport"
      @open="openGuide"
      @import="openImportModal"
      @add="addNewGuide"
      @suggest="suggestOpen = true"
      @open-past="pastOpen = true"
      @plan="keys => { planKeys = keys; poolPlanOpen = true }"
    />

    <GuideModal
      :key="guideUpdateCount"
      :isOpen="guideModalOpen"
      :guide="activeGuide"
      :initialEditMode="initialEditMode"
      @close="guideModalOpen = false"
      @save="handleGuideSave"
    />

    <ImportGuideModal
      :isOpen="importModalOpen"
      :initialData="importInitialData"
      @close="importModalOpen = false"
      @save="handleImportSave"
    />

    <PoolPlanModal v-if="aiAvailable" :isOpen="poolPlanOpen" :only="planKeys" @close="poolPlanOpen = false" />

    <SuggestSheet :isOpen="suggestOpen" @close="suggestOpen = false" />

    <PastWishesModal :isOpen="pastOpen" @close="pastOpen = false" @added="onPastAdded" />

    <AddToItineraryModal
      :isOpen="addToItineraryModalOpen"
      :guide="guideToAdd"
      @close="addToItineraryModalOpen = false"
      @add="handleAddToItineraryConfirm"
    />
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useTripStore } from '../stores/trip.ts'
import { storeToRefs } from 'pinia'
import { useRoute, useRouter } from 'vue-router'
import GuideModal from '../components/GuideModal.vue'
import ImportGuideModal from '../components/ImportGuideModal.vue'
import AddToItineraryModal from '../components/AddToItineraryModal.vue'
import { useNotificationStore } from '../stores/notification'
import type { Guide } from '../stores/trip.ts'
import GuidesSplit from '../components/tablet/GuidesSplit.vue'
import { useLayoutMode } from '../composables/useLayoutMode'
import { useGuideImageAutofill } from '../composables/useGuideImageAutofill'
import PoolPlanModal from '../components/pool/PoolPlanModal.vue'
import PhoneGuides from '../components/phone/guides/PhoneGuides.vue'
import { useAiAvailable } from '../composables/useAiAvailable'
import SuggestSheet from '../components/pool/SuggestSheet.vue'
import { myCommentName, poolVisible } from '../services/ideaPool'
import PastWishesModal from '../components/passport/PastWishesModal.vue'
import { hasPassport } from '../services/experience'

const { isPhone } = useLayoutMode()
useGuideImageAutofill()
const splitRef = ref<InstanceType<typeof GuidesSplit> | null>(null)

const store = useTripStore()
const { attractionGuides } = storeToRefs(store)
const aiAvailable = useAiAvailable()
const poolPlanOpen = ref(false)
/** 只排清單上「還沒排」的，已經在行程裡的不再排一次 */
const planKeys = ref<string[]>([])
const pastOpen = ref(false)
const suggestOpen = ref(false)
/** 有旅伴時記下是誰提的，投票的卡片會寫 */
const mine = () => poolVisible.value ? { by: myCommentName() } : {}
const onPastAdded = (keys: string[]) => {
  if (keys[0]) splitRef.value?.select(keys[0])
  guideUpdateCount.value++
}

const route = useRoute()
const router = useRouter()

const activeGuide = ref<{ title: string; data: Guide } | null>(null)
const guideModalOpen = ref(false)
const guideUpdateCount = ref(0)

const importModalOpen = ref(false)
const importInitialData = ref<{ title?: string, text?: string, url?: string }>({})

const addToItineraryModalOpen = ref(false)
const guideToAdd = ref<(Guide & { title: string }) | null>(null)

const initialEditMode = ref(false)

const openGuide = (key: string | number) => {
  activeGuide.value = {
    title: String(key),
    data: attractionGuides.value[key as string]
  }
  initialEditMode.value = false
  guideModalOpen.value = true
}

const addNewGuide = () => {
  activeGuide.value = {
    title: isPhone.value ? '' : '新景點攻略',
    data: {
      id: crypto.randomUUID(),
      color: 'from-gray-400 to-gray-600',
      icon: 'fa-solid fa-location-dot',
      desc: '',
      tags: [],
      highlights: [],
      tips: '',
      original_url: '',
      thumbnail_url: '',
      media_type: 'web',
      location: { name: '' },
      user_notes: '',
      status: 'want_to_go'
    }
  }
  initialEditMode.value = true
  guideModalOpen.value = true
}

const editGuide = (key: string) => {
  openGuide(key)
  initialEditMode.value = true
}

const setStatus = (key: string, status: Guide['status']) => {
  const guide = attractionGuides.value[key]
  if (guide) store.updateGuide(key, { ...guide, status })
}

const saveNotes = (key: string, notes: string) => {
  const guide = attractionGuides.value[key]
  if (guide && (guide.user_notes || '') !== notes) store.updateGuide(key, { ...guide, user_notes: notes })
}

const handleGuideSave = (newTitle: string, data: any, oldTitle?: string) => {
  store.updateGuide(newTitle, attractionGuides.value[oldTitle || newTitle] ? data : { ...data, ...mine() }, oldTitle)
  splitRef.value?.select(newTitle)
  guideUpdateCount.value++
  guideModalOpen.value = false
}


const openImportModal = () => {
  importInitialData.value = {}
  importModalOpen.value = true
}

const handleImportSave = (title: string, data: Guide) => {
  store.updateGuide(title, { ...data, ...mine() })
  splitRef.value?.select(title)
  guideUpdateCount.value++
}

const openAddToItinerary = (key: string, guide: Guide) => {
  guideToAdd.value = { ...guide, title: key }
  addToItineraryModalOpen.value = true
}

const handleAddToItineraryConfirm = ({ dayIndex, time }: { dayIndex: number, time: string }) => {
  if (!guideToAdd.value) return

  const newEvent: any = {
    id: crypto.randomUUID(),
    title: guideToAdd.value.title,
    location: guideToAdd.value.location.name,
    category: 'fun', // Default to fun
    time: time || '09:00',
    cost: 0,
    notes: guideToAdd.value.desc || guideToAdd.value.user_notes,
    linkedGuide: guideToAdd.value.title,
    lat: guideToAdd.value.location.coordinates?.[0],
    lng: guideToAdd.value.location.coordinates?.[1]
  }

  store.addEvent(dayIndex, newEvent)
  
  // Update guide status to planned
  if (guideToAdd.value.status === 'want_to_go') {
    store.updateGuide(guideToAdd.value.title, { ...guideToAdd.value, status: 'planned' })
  }

  addToItineraryModalOpen.value = false
  guideToAdd.value = null
  
  useNotificationStore().add(`已加入第 ${dayIndex + 1} 天的行程`, 'success')
}

// 「放進來」選「攻略」過來的：直接打開匯入
if (route.query.import) {
  openImportModal()
  void router.replace({ query: {} })
}

// Check for share target params
if (route.query.title || route.query.text || route.query.url) {
  console.log('GuidesView received share params:', route.query)
  importInitialData.value = {
    title: route.query.title as string,
    text: route.query.text as string,
    url: route.query.url as string
  }
  console.log('GuidesView set importInitialData:', importInitialData.value)
  importModalOpen.value = true
  
  // Clear query params to prevent reopening on refresh
  router.replace({ query: {} })
}
</script>
