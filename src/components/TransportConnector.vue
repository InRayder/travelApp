<template>
  <div class="my-3 flex items-center relative z-10 transition-all duration-300 transport-connector">
    <div class="absolute -left-[1.3rem] top-1/2 -translate-y-1/2 w-3 h-[2px] bg-gray-200"></div>
    <div v-if="hasTransports" data-tour="transport" @click="emit('open-transport', currentEvent, index)" 
      class="flex flex-col items-start gap-2 bg-white border border-gray-200 rounded-2xl px-3 py-2 shadow-sm text-xs cursor-pointer hover:border-jp-mustard hover:shadow-md transition-all w-full max-w-[240px]"
      :class="{ 'ring-2 ring-red-500 ring-offset-2': hasConflict }"
    >
      
      <div v-for="(transport, idx) in transports" :key="idx" class="w-full">
        <!-- Segment Connector (if not first) -->
        <div v-if="idx > 0" class="flex justify-center py-1">
          <font-awesome-icon icon="fa-solid fa-arrow-down" class="text-[10px] text-gray-300" />
        </div>

        <div class="flex flex-col gap-1 w-full">
          <div class="flex items-center gap-2 w-full">
            <font-awesome-icon :icon="getTransportIcon(transport.type)" class="text-jp-accent-blue text-sm" />
            <span class="font-bold text-jp-dark truncate flex-1">{{ getTransportTitle(transport) }}</span>
            <span v-if="getTransportBadge(transport)" class="text-[9px] bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded flex-shrink-0">{{ getTransportBadge(transport) }}</span>
            
            <!-- Pass Button -->
            <button 
              v-if="transport.passId && getPass(transport.passId)" 
              @click.stop="openPassModal(transport.passId)"
              class="text-[9px] bg-jp-mustard text-white px-1.5 py-0.5 rounded flex items-center gap-1 hover:bg-yellow-600 transition-colors"
            >
              <font-awesome-icon icon="fa-solid fa-ticket" /> 票券
            </button>
          </div>
          
          <div class="flex items-center gap-2 text-[10px] text-gray-500 pl-6 w-full">
            <div v-if="transport.type === 'taxi'" class="flex flex-col">
              <div class="flex items-center gap-1 font-mono text-jp-dark">
                <span v-if="transport.duration" class="font-bold">約 {{ transport.duration }} 分</span>
                <span v-else>-- 分</span>
              </div>
              <div v-if="transport.cost" class="text-[9px] text-gray-400 pl-0" data-test="leg-cost">
                預估 {{ fareText(transport.cost, currentEvent.currency, store) }}
              </div>
            </div>
            <div v-else-if="transport.dep" class="flex flex-col">
              <div class="flex items-center gap-1 font-mono">
                <font-awesome-icon icon="fa-regular fa-clock" /> {{ formatTime(transport.dep, displayPrefs.timeFormat) }}發
              </div>
              <div v-if="transport.distanceKm" class="text-[10px] text-gray-500 pl-4" data-test="leg-distance">{{ transport.duration }} 分・{{ formatKm(transport.distanceKm) }}</div>
              <div v-if="transport.direction" class="text-[9px] text-gray-400 pl-4">
                往 {{ transport.direction }}
              </div>
              <div v-if="transport.type === 'flight' && (transport.depAirport || transport.arrAirport)" class="text-[9px] text-gray-400 pl-4 font-mono">
                {{ transport.depAirport }} <font-awesome-icon icon="fa-solid fa-arrow-right" class="text-[8px] mx-1" /> {{ transport.arrAirport }}
              </div>
            </div>
            <div class="ml-auto" v-if="idx === transports.length - 1">
              <font-awesome-icon icon="fa-solid fa-chevron-right" class="text-[10px] text-gray-300" />
            </div>
          </div>
          
          <!-- Schedules Preview -->
          <div v-if="transport.schedules && transport.schedules.length > 0" class="w-full px-3 pb-2 space-y-1">
            <div class="h-[1px] bg-gray-100 w-full mb-1"></div>
            <div v-for="(sch, sIdx) in transport.schedules" :key="sIdx" class="flex justify-between items-center text-[9px] text-gray-400">
              <span class="font-mono">{{ formatTime(sch.dep, displayPrefs.timeFormat) }} <span v-if="sch.arr">-> {{ formatTime(sch.arr, displayPrefs.timeFormat) }}</span></span>
              <span>{{ sch.note }}</span>
            </div>
          </div>
        </div>
      </div>

    </div>

    <!-- Empty State: Add Transport Button -->
    <div v-else @click="emit('add-transport', currentEvent, index)" class="flex items-center gap-2 bg-gray-50 border border-dashed border-gray-300 rounded-2xl px-3 py-2 text-xs cursor-pointer hover:bg-white hover:border-jp-mustard hover:text-jp-mustard transition-all w-full max-w-[240px] group">
      <div class="w-6 h-6 rounded-full bg-gray-200 text-gray-400 flex items-center justify-center group-hover:bg-jp-mustard group-hover:text-white transition-colors">
        <font-awesome-icon icon="fa-solid fa-plus" class="text-[10px]" />
      </div>
      <span class="font-bold text-gray-400 group-hover:text-jp-mustard">設定交通方式</span>
    </div>

  </div>

  <PassDisplayModal 
    :isOpen="isPassModalOpen" 
    :pass="currentPass" 
    @close="isPassModalOpen = false" 
    v-if="currentPass"
  />
</template>

<script setup lang="ts">
import { displayPrefs } from '../services/displayPrefs'
import { computed, ref } from 'vue'
import type { Event, TransportPass } from '../stores/trip.ts'
import { useTripStore } from '../stores/trip.ts'
import { formatKm } from '../services/routing'
import { formatTime } from '../utils/time.ts'
import PassDisplayModal from './PassDisplayModal.vue'
import { fareText, getTransportIcon, getTransportTitle, getTransportBadge } from '../utils/transportDisplay'

const store = useTripStore()

const props = defineProps<{
  previousEvent?: Event
  currentEvent: Event
  index: number
  hasConflict?: boolean
}>()

const emit = defineEmits(['open-transport', 'add-transport'])



const transports = computed(() => props.currentEvent.transports || [])
const hasTransports = computed(() => props.currentEvent.transports && props.currentEvent.transports.length > 0)

// Pass Display Logic
const isPassModalOpen = ref(false)
const currentPass = ref<TransportPass | null>(null)

const getPass = (id: string) => {
  return store.passes.find(p => p.id === id)
}

const openPassModal = (passId: string) => {
  const pass = getPass(passId)
  if (pass) {
    currentPass.value = pass
    isPassModalOpen.value = true
  }
}
</script>
