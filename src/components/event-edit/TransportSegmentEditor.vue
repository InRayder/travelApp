<template>
  <div class="border border-jp-accent-blue/30 bg-blue-50/50 p-4 rounded-xl space-y-3 relative">
    <div class="flex justify-between items-center mb-2">
      <div class="flex items-center gap-2">
        <label class="text-xs font-bold text-jp-accent-blue flex items-center gap-1">
          <font-awesome-icon icon="fa-solid fa-route" /> 
          交通方式 {{ total > 1 ? `#${index + 1}` : '' }}
        </label>
        <button 
          v-if="canSuggest"
          @click="emit('suggest')" 
          :disabled="aiLoading"
          class="text-[10px] bg-gradient-to-r from-purple-500 to-blue-500 text-white px-2 py-0.5 rounded-full hover:shadow-md transition-all flex items-center gap-1 disabled:opacity-50"
        >
          <font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" />
          <span>AI 推薦</span>
        </button>


      </div>
      <button @click="emit('remove')" class="text-gray-400 hover:text-red-500 text-xs px-2">
        <font-awesome-icon icon="fa-solid fa-trash" />
      </button>
    </div>

    <!-- Type Selector -->
    <div>
      <select v-model="t.type" @change="t.distanceKm = undefined" class="w-full bg-white p-2 rounded-lg text-xs outline-none border border-gray-200 font-bold text-gray-700">
        <option value="walk">步行 (Walk)</option>
        <option value="public">公車/地鐵 (Bus/Subway)</option>
        <option value="express">新幹線/觀光列車 (Express)</option>
        <option value="flight">飛機 (Flight)</option>
        <option value="taxi">計程車/Uber (Taxi)</option>
        <option value="drive">自駕 (Self-drive)</option>
        <option value="ferry">船 (Ferry)</option>
      </select>
    </div>

    <!-- AI Reasoning Alert -->
    <div v-if="reasoning" class="bg-blue-50 border border-blue-200 rounded-lg p-3 relative mt-2">
      <button @click="emit('dismiss-reasoning')" class="absolute right-2 top-2 text-blue-400 hover:text-blue-600">
        <font-awesome-icon icon="fa-solid fa-times" class="text-xs" />
      </button>
      <div class="flex gap-2">
        <font-awesome-icon icon="fa-solid fa-robot" class="text-blue-500 mt-0.5" />
        <div>
          <p class="text-[10px] font-bold text-blue-600 mb-1">AI 推薦原因</p>
          <p class="text-xs text-blue-800 leading-relaxed">{{ reasoning }}</p>
        </div>
      </div>
      <SearchSuggestions feature="event-transport" class="mt-2" />
    </div>

    <!-- Walk: Simple View -->
    <div v-if="t.type === 'walk'" class="text-xs text-gray-500 text-center py-2 bg-white/50 rounded-lg">
      <font-awesome-icon icon="fa-solid fa-person-walking" /> 步行前往
    </div>

    <!-- Public: Company & Line -->
    <!-- Public: Company & Line -->
    <div v-if="t.type === 'public'" class="flex gap-2">
      <div class="flex-1">
        <label class="text-[10px] font-bold text-gray-400 block mb-1">營運公司 (Company)</label>
        <input v-model="t.company" class="w-full bg-white p-2 rounded-lg text-xs outline-none border border-gray-200" placeholder="e.g. 福岡市地鐵">
      </div>
      <div class="flex-1">
        <label class="text-[10px] font-bold text-gray-400 block mb-1">路線 (Line)</label>
        <input v-model="t.line" class="w-full bg-white p-2 rounded-lg text-xs outline-none border border-gray-200" placeholder="e.g. 機場線">
      </div>
    </div>

    <!-- Flight: Flight No, Airports -->
    <div v-if="t.type === 'flight'" class="space-y-2">
      <div class="flex gap-2">
        <div class="flex-1">
          <label class="text-[10px] font-bold text-gray-400 block mb-1">航班編號 (Flight No)</label>
          <input v-model="t.flightNo" class="w-full bg-white p-2 rounded-lg text-xs outline-none border border-gray-200" placeholder="e.g. IT240">
        </div>
        <div class="flex-1">
          <label class="text-[10px] font-bold text-gray-400 block mb-1">航空公司 (Airline)</label>
          <input v-model="t.company" class="w-full bg-white p-2 rounded-lg text-xs outline-none border border-gray-200" placeholder="e.g. 台灣虎航">
        </div>
      </div>
      <div class="flex gap-2">
        <div class="flex-1">
          <label class="text-[10px] font-bold text-gray-400 block mb-1">出發機場 (Dep Airport)</label>
          <input v-model="t.depAirport" class="w-full bg-white p-2 rounded-lg text-xs outline-none border border-gray-200 font-mono text-center" placeholder="TPE">
        </div>
        <div class="flex items-center pt-4 text-gray-300">
          <font-awesome-icon icon="fa-solid fa-plane" />
        </div>
        <div class="flex-1">
          <label class="text-[10px] font-bold text-gray-400 block mb-1">抵達機場 (Arr Airport)</label>
          <input v-model="t.arrAirport" class="w-full bg-white p-2 rounded-lg text-xs outline-none border border-gray-200 font-mono text-center" placeholder="FUK">
        </div>
      </div>
    </div>

    <!-- Express: Company, Train Name, Car, Platform -->
    <div v-if="t.type === 'express'" class="space-y-2">
      <div class="flex gap-2">
        <div class="flex-1">
          <label class="text-[10px] font-bold text-gray-400 block mb-1">營運公司 (Company)</label>
          <input v-model="t.company" class="w-full bg-white p-2 rounded-lg text-xs outline-none border border-gray-200" placeholder="e.g. JR九州">
        </div>
        <div class="flex-1">
          <label class="text-[10px] font-bold text-gray-400 block mb-1">班次名稱 (Train No.)</label>
          <input v-model="t.trainNumber" class="w-full bg-white p-2 rounded-lg text-xs outline-none border border-gray-200" placeholder="e.g. 回聲號 855">
        </div>
      </div>
      <div class="flex gap-2">
        <div class="flex-1">
          <label class="text-[10px] font-bold text-gray-400 block mb-1">車廂/座位 (Car/Seat)</label>
          <input v-model="t.car" class="w-full bg-white p-2 rounded-lg text-xs outline-none border border-gray-200" placeholder="e.g. 自由席, 5號車 3A">
        </div>
        <div class="w-1/3">
          <label class="text-[10px] font-bold text-gray-400 block mb-1">月台 (Platform)</label>
          <input v-model="t.platform" class="w-full bg-white p-2 rounded-lg text-xs outline-none border border-gray-200" placeholder="e.g. 2">
        </div>
      </div>
    </div>

    <!-- Taxi: No specific fields needed -->

    <!-- Drive: Rental Company, Car Model -->
    <div v-if="t.type === 'drive'" class="space-y-2">
      <div class="flex gap-2">
        <div class="flex-1">
          <label class="text-[10px] font-bold text-gray-400 block mb-1">租車公司 (Rental Agency)</label>
          <input v-model="t.company" class="w-full bg-white p-2 rounded-lg text-xs outline-none border border-gray-200" placeholder="e.g. Toyota Rent a Car">
        </div>
        <div class="flex-1">
          <label class="text-[10px] font-bold text-gray-400 block mb-1">車型 (Car Model)</label>
          <input v-model="t.car" class="w-full bg-white p-2 rounded-lg text-xs outline-none border border-gray-200" placeholder="e.g. Yaris">
        </div>
      </div>
    </div>

    <!-- Ferry: Company -->
    <div v-if="t.type === 'ferry'" class="space-y-2">
      <div>
        <label class="text-[10px] font-bold text-gray-400 block mb-1">船公司 (Company)</label>
        <input v-model="t.company" class="w-full bg-white p-2 rounded-lg text-xs outline-none border border-gray-200" placeholder="e.g. 關門汽船">
      </div>
    </div>

    <!-- Common: Direction -->
    <div v-if="t.type !== 'walk' && t.type !== 'taxi' && t.type !== 'flight'" class="space-y-2 pt-2 border-t border-blue-200/50">
      <div>
        <label class="text-[10px] font-bold text-gray-400 block mb-1">開往方向 (Direction)</label>
        <input v-model="t.direction" class="w-full bg-white p-2 rounded-lg text-xs outline-none border border-gray-200" placeholder="e.g. 往新宿">
      </div>
    </div>

    <!-- Common: Time -->
    <div class="space-y-2">
      <div class="grid grid-cols-3 gap-2">
        <div v-if="t.type !== 'taxi'">
          <label class="block text-[10px] font-bold text-gray-500 mb-1">出發 (Dep)</label>
          <TimeInput v-model="t.dep" class="w-full bg-white p-2 rounded-lg outline-none border border-gray-200 text-xs font-mono font-bold text-center focus:border-jp-accent-blue" @change="updateArr" />
        </div>
        <div :class="{'col-span-3': t.type === 'taxi'}">
          <label class="block text-[10px] font-bold text-gray-500 mb-1">時長 (Min)</label>
          <input 
            type="number" 
            v-model.number="t.duration" 
            class="w-full p-2 rounded-lg bg-white border border-gray-200 text-xs font-mono font-bold text-center focus:border-jp-accent-blue outline-none"
            placeholder="--"
            @input="updateArr"
          >
        </div>
        <div v-if="t.type !== 'taxi'">
          <label class="block text-[10px] font-bold text-gray-500 mb-1">抵達 (Arr)</label>
          <TimeInput v-model="t.arr" class="w-full bg-white p-2 rounded-lg outline-none border border-gray-200 text-xs font-mono font-bold text-center focus:border-jp-accent-blue" @change="updateDuration" />
        </div>
      </div>
    </div>

    <!-- Common: Cost & Pass -->
    <div v-if="t.type !== 'walk'">
       <div class="flex gap-2">
         <div class="flex-1">
           <label class="text-[10px] font-bold text-gray-400 block mb-1">車資 (Cost)</label>
           <div class="relative">
             <input v-model.number="t.cost" type="number" class="w-full bg-white p-2 pl-5 rounded-lg text-xs outline-none border border-gray-200 font-mono" :placeholder="store.currencies[currency || store.settings.currency]?.symbol" @input="t.fareAi = undefined">
           </div>
           <p v-if="t.fare" class="mt-1 text-[10px] text-gray-400">票券包含，單買 {{ t.fare.toLocaleString() }}</p>
         </div>
         <div class="flex-1" v-if="store.passes.length > 0">
           <label class="text-[10px] font-bold text-gray-400 block mb-1">使用票券 (Pass)</label>
           <select :value="t.passId || ''" @change="onPassChange" class="w-full bg-white p-2 rounded-lg text-xs outline-none border border-gray-200 text-jp-dark">
             <option value="">-- 無 (None) --</option>
             <option v-for="pass in store.passes" :key="pass.id" :value="pass.id">{{ pass.name }}</option>
           </select>
         </div>
       </div>
    </div>

    <!-- Schedules (Express & Ferry & Public) -->
    <div v-if="['express', 'ferry', 'public'].includes(t.type)" class="space-y-2 pt-2 border-t border-blue-200/50">
      <div class="flex justify-between items-center">
        <label class="text-[10px] font-bold text-gray-400 block">前後班次 (Schedules) <span class="text-[9px] font-normal">(Max 5)</span></label>
        <button v-if="!t.schedules || t.schedules.length < 5" @click="addSchedule" class="text-[10px] bg-blue-100 text-blue-600 px-2 py-0.5 rounded hover:bg-blue-200 transition-colors">
          <font-awesome-icon icon="fa-solid fa-plus" /> 新增
        </button>
      </div>

      <div v-if="t.schedules && t.schedules.length > 0" class="space-y-2">
        <div v-for="(sch, idx) in t.schedules" :key="idx" class="flex gap-2 items-center bg-white/50 p-2 rounded-lg">
          <div class="w-20">
            <TimeInput v-model="sch.dep" class="w-full bg-white p-1 rounded text-xs outline-none border border-gray-200 font-mono text-center" placeholder="Dep" />
          </div>
          <div class="w-20">
            <TimeInput v-model="sch.arr" class="w-full bg-white p-1 rounded text-xs outline-none border border-gray-200 font-mono text-center" placeholder="Arr" />
          </div>
          <div class="flex-1">
            <input v-model="sch.note" class="w-full bg-white p-1 rounded text-xs outline-none border border-gray-200" placeholder="備註">
          </div>
          <button @click="removeSchedule(idx)" class="text-gray-400 hover:text-red-400 px-1">
            <font-awesome-icon icon="fa-solid fa-xmark" />
          </button>
        </div>
      </div>
      <div v-else class="text-[10px] text-gray-400 text-center py-2 border border-dashed border-gray-200 rounded-lg">
        無前後班次資訊
      </div>
    </div>

    <!-- Common: Note -->
    <div class="space-y-2 pt-2 border-t border-blue-200/50">
      <div>
        <label class="text-[10px] font-bold text-gray-400 block mb-1">交通備註 (Note)</label>
        <input v-model="t.note" class="w-full bg-white p-2 rounded-lg text-xs outline-none border border-gray-200" placeholder="e.g. 需轉車, 步行捷徑">
      </div>
    </div>

  </div>
</template>

<script setup lang="ts">
import SearchSuggestions from '../SearchSuggestions.vue'
import { computed } from 'vue'
import type { Event as TripEvent, Transport } from '../../stores/types'
import { addMinutes } from '../../utils/time'
import { calcTransportDuration } from '../../utils/eventForm'
import { bindLeg } from '../../utils/passLegs'
import { useTripStore } from '../../stores/trip'
import TimeInput from '../common/TimeInput.vue'

/**
 * 單一交通段的編輯卡片。
 * transport 物件由父層表單持有，這裡直接編輯其欄位（與原本寫在 EditEventModal 內的行為一致）。
 */
const props = defineProps<{
  transport: Transport
  index: number
  /** 這一站的幣別，車資跟著它 */
  currency?: string
  total: number
  canSuggest: boolean
  aiLoading: boolean
  reasoning?: string | null
}>()

const emit = defineEmits<{
  remove: []
  suggest: []
  'dismiss-reasoning': []
}>()

const store = useTripStore()

// 範本中沿用 t 這個名稱，方便對照原本的程式碼。
// 用 computed 讓刪除前面的交通段（以 index 為 key 重用元件）時能跟著換成新的物件
const t = computed(() => props.transport)

/** 換票券：有票價的票券包含這段時，車資變 0，單買票價另外記著 */
const onPassChange = (e: Event) => {
  const id = (e.target as HTMLSelectElement).value
  bindLeg({ category: 'fun', transports: [] } as unknown as TripEvent, props.transport, id || undefined, store.passes)
}

const updateArr = () => {
  const t = props.transport
  if (t.dep && t.duration !== undefined && t.duration !== null) {
    t.arr = addMinutes(t.dep, t.duration)
  }
}

const updateDuration = () => {
  const t = props.transport
  if (t.dep && t.arr) t.duration = calcTransportDuration(t.dep, t.arr)
}

const addSchedule = () => {
  const t = props.transport
  if (!t.schedules) t.schedules = []
  if (t.schedules.length >= 5) return
  t.schedules.push({ dep: '', arr: '', note: '' })
}

const removeSchedule = (idx: number) => {
  props.transport.schedules?.splice(idx, 1)
}
</script>
