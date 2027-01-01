<template>
  <div class="space-y-4">
    <div class="space-y-2">
      <label class="block text-xs font-bold text-gray-500">資料管理</label>
      
      <!-- Export Section -->
      <div class="space-y-2">
        <button @click="showExportOptions = !showExportOptions" class="w-full py-3 rounded-xl bg-gray-50 border border-gray-200 text-gray-700 font-bold hover:bg-gray-100 flex items-center justify-center gap-2 text-sm">
          <font-awesome-icon icon="fa-solid fa-file-export" /> 匯出備份 (JSON)
          <font-awesome-icon :icon="showExportOptions ? 'fa-solid fa-chevron-up' : 'fa-solid fa-chevron-down'" class="text-xs text-gray-400 ml-1" />
        </button>
        
        <transition name="fade">
          <div v-if="showExportOptions" class="bg-gray-50 rounded-xl p-3 border border-gray-200 space-y-3">
            <div class="grid grid-cols-2 gap-2">
              <button @click="handleExportFile" class="py-2 bg-white border border-gray-200 text-jp-dark rounded-lg text-xs font-bold hover:bg-gray-50 transition-colors flex items-center justify-center gap-2">
                <font-awesome-icon icon="fa-solid fa-download" /> 下載檔案
              </button>
              <button @click="handleExportCopy" class="py-2 bg-jp-dark text-white rounded-lg text-xs font-bold hover:bg-gray-700 transition-colors flex items-center justify-center gap-2">
                <font-awesome-icon icon="fa-solid fa-copy" /> {{ exportCopyStatus }}
              </button>
            </div>
          </div>
        </transition>
      </div>

      <!-- Import Section -->
      <div class="space-y-2">
        <button @click="showImportOptions = !showImportOptions" data-setting="import" class="w-full py-3 rounded-xl bg-gray-50 border border-gray-200 text-gray-700 font-bold hover:bg-gray-100 flex items-center justify-center gap-2 text-sm">
          <font-awesome-icon icon="fa-solid fa-file-import" /> 匯入備份 (JSON)
          <font-awesome-icon :icon="showImportOptions ? 'fa-solid fa-chevron-up' : 'fa-solid fa-chevron-down'" class="text-xs text-gray-400 ml-1" />
        </button>
        
        <transition name="fade">
          <div v-if="showImportOptions" class="bg-gray-50 rounded-xl p-3 border border-gray-200 space-y-3">
            <div class="flex gap-2 border-b border-gray-200 pb-2">
              <button 
                @click="importMode = 'file'" 
                class="flex-1 py-1 text-xs font-bold rounded transition-colors"
                :class="importMode === 'file' ? 'bg-white shadow text-jp-dark' : 'text-gray-400 hover:text-gray-600'"
              >
                檔案匯入
              </button>
              <button 
                @click="importMode = 'text'" 
                class="flex-1 py-1 text-xs font-bold rounded transition-colors"
                :class="importMode === 'text' ? 'bg-white shadow text-jp-dark' : 'text-gray-400 hover:text-gray-600'"
              >
                文字貼上
              </button>
            </div>

            <!-- File Import Mode -->
            <div v-if="importMode === 'file'" class="text-center py-2">
              <button @click="triggerFileImport" class="px-4 py-2 bg-jp-dark text-white rounded-lg text-xs font-bold hover:bg-gray-700 transition-colors flex items-center gap-2 mx-auto">
                <font-awesome-icon icon="fa-solid fa-folder-open" /> 選擇 JSON 檔案
              </button>
              <p class="text-[10px] text-gray-400 mt-2">支援 .json 格式備份檔</p>
            </div>

            <!-- Text Import Mode -->
            <div v-else class="space-y-2">
              <textarea 
                v-model="importText"
                class="w-full h-24 p-2 rounded border border-gray-300 bg-white text-[10px] font-mono leading-tight resize-none focus:outline-none focus:border-jp-mustard"
                placeholder="在此貼上 JSON 內容..."
              ></textarea>
              <button 
                @click="handleTextImport" 
                class="w-full py-2 bg-jp-mustard text-white rounded-lg text-xs font-bold hover:bg-yellow-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                :disabled="!importText"
              >
                確認匯入
              </button>
            </div>
          </div>
        </transition>
      </div>

      <div class="space-y-2">
        <label class="block text-xs font-bold text-gray-500">載入範例行程</label>
        <button @click="handleLoadExample()" data-setting="example" class="w-full py-3 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 font-bold hover:bg-blue-100 flex items-center justify-center gap-2 text-sm">
          <font-awesome-icon icon="fa-solid fa-book-open" /> 載入福岡 (九州) 範例行程
        </button>

      </div>
      <button @click="openOnboarding" data-setting="tour" class="w-full py-3 rounded-xl bg-orange-50 border border-orange-100 text-orange-600 font-bold hover:bg-orange-100 flex items-center justify-center gap-2 text-sm">
        <font-awesome-icon icon="fa-solid fa-circle-play" /> 重看開場影片
      </button>
      <button @click="startTour" class="w-full py-3 rounded-xl bg-orange-50 border border-orange-100 text-orange-600 font-bold hover:bg-orange-100 flex items-center justify-center gap-2 text-sm" data-test="settings-tour">
        <font-awesome-icon icon="fa-solid fa-flag" /> 帶我走一圈（操作導覽）
      </button>
      <button @click="openRecommend" data-setting="recommend" class="w-full py-3 rounded-xl bg-orange-50 border border-orange-100 text-orange-600 font-bold hover:bg-orange-100 flex items-center justify-center gap-2 text-sm" data-test="settings-recommend">
        <font-awesome-icon icon="fa-solid fa-gift" /> 推薦給朋友（傳介紹影片）
      </button>
      <button @click="showAiHelper = !showAiHelper" class="w-full py-3 rounded-xl bg-gradient-to-r from-purple-50 to-blue-50 border border-purple-100 text-purple-700 font-bold hover:from-purple-100 hover:to-blue-100 flex items-center justify-center gap-2 text-sm">
        <font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" /> AI 行程轉換助手
      </button>
    </div>

    <!-- AI Helper Content -->
    <div v-if="showAiHelper" class="bg-gray-50 rounded-xl p-4 border border-gray-200 text-xs space-y-3">
      <p class="font-bold text-gray-700">使用說明：</p>
      <ol class="list-decimal list-inside text-gray-600 space-y-1 ml-1">
        <li>複製下方的 Prompt 指令</li>
        <li>開啟 ChatGPT / Gemini 等 AI 工具</li>
        <li>貼上指令，{{ selectedAiMode === 'excel' ? '並附上您的 Excel 行程文字' : '告訴 AI 您想去哪裡、旅遊天數與喜好' }}</li>
        <li>將 AI 產生的 JSON 貼回上方的「匯入備份」</li>
      </ol>

      <!-- Mode Switcher -->
      <div class="flex bg-gray-200 rounded-lg p-1 gap-1 mb-2">
        <button 
          @click="selectedAiMode = 'excel'" 
          class="flex-1 py-1.5 text-xs font-bold rounded-md transition-all flex items-center justify-center gap-1"
          :class="selectedAiMode === 'excel' ? 'bg-white shadow text-jp-dark' : 'text-gray-500 hover:text-gray-700'"
        >
          <font-awesome-icon icon="fa-solid fa-file-excel" /> Excel 轉行程
        </button>
        <button 
          @click="selectedAiMode = 'pro'" 
          class="flex-1 py-1.5 text-xs font-bold rounded-md transition-all flex items-center justify-center gap-1"
          :class="selectedAiMode === 'pro' ? 'bg-white shadow text-jp-dark' : 'text-gray-500 hover:text-gray-700'"
        >
          <font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" /> AI 智能規劃
        </button>
      </div>
      <div class="relative">
        <textarea 
          readonly 
          class="w-full h-32 p-2 rounded border border-gray-300 bg-white text-[10px] font-mono leading-tight resize-none focus:outline-none"
          :value="displayedPrompt"
        ></textarea>
        <button @click="copyPrompt" class="absolute top-2 right-2 bg-jp-dark text-white px-2 py-1 rounded text-[10px] hover:bg-gray-700 transition-colors">
          {{ copyStatus }}
        </button>
      </div>
    </div>

    <hr class="border-gray-100 mb-3">

    <button @click="handleReset" data-setting="reset" class="w-full py-3 rounded-xl bg-red-50 text-red-500 font-bold hover:bg-red-100 flex items-center justify-center gap-2 text-sm">
      <font-awesome-icon icon="fa-solid fa-trash-can" /> 清空這趟的內容
    </button>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { flattenLists } from '../../utils/listSplit'
import { useTripStore, getTripStorageKey } from '../../stores/trip'
import { LEGACY_TRIP_ID, useTripListStore } from '../../stores/tripList'
import { keepCopyInTrash, TRASH_DAYS } from '../../services/trash'
import { EXCEL_PROMPT, PRO_PLANNER_PROMPT } from '../../data/tripImportPrompts'
import { backupFileName, formatTripBackup, prepareBackupForImport } from '../../utils/tripBackup'
import { useSettingsDialog } from './dialog'

const emit = defineEmits<{ close: [] }>()

const store = useTripStore()
const tripList = useTripListStore()
const dialog = useSettingsDialog()

// ============================================
// 清空 / 範例資料
// ============================================
const handleReset = () => {
  if (!store.guardEdit()) return
  const shared = (tripList.activeTrip?.memberCount || 1) > 1 ? '這是共用行程，旅伴看到的也會清空。\n' : ''
  dialog.open('清空這趟的內容', `「${store.title}」的行程、記帳、攻略、票券、旅伴名單和行程設定都會清空，其他趟不受影響。\n${shared}清空前的內容會留一份在「我的行程」的回收桶，${TRASH_DAYS} 天內可以還原。`, () => {
    try {
      keepCopyInTrash(store.id || LEGACY_TRIP_ID)
    } catch (e) {
      console.warn('[trash] 清空前沒有留到一份', e)
      dialog.openAlert('這台裝置的空間不夠，沒辦法先留一份，所以沒有清空。可以先匯出備份，再到回收桶永久刪除不要的行程。')
      return
    }
    store.clearData()
    dialog.openAlert('已清空。要拿回來，到「我的行程 → 回收桶」按還原')
    emit('close')
  })
}

const handleLoadExample = () => {
  dialog.open('載入範例', '會新增一趟福岡範例行程並打開它，你現在的行程不會變。', () => {
    // 新的一趟還沒有內容，loadData 會放進範例
    store.loadData(tripList.createTrip('範例行程'))
    dialog.openAlert('範例行程已新增。要回到原本的，到「我的行程」切換')
    emit('close')
  })
}

const startTour = () => {
  store.startTour()
  emit('close')
}

const router = useRouter()
const openRecommend = () => {
  emit('close')
  void router?.push('/recommend')
}

const openOnboarding = () => {
  store.openOnboarding()
  emit('close')
}

// ============================================
// 匯出
// ============================================
const showExportOptions = ref(false)
const exportCopyStatus = ref('複製內容')

/** 分成兩份的清單，匯出時合成一份（只有自己拿得到這個檔案） */
const getFormattedData = () => {
  const text = formatTripBackup(localStorage.getItem(getTripStorageKey(store.id)))
  if (!text || !store.listsSplit) return text
  const { settings: { sharedPrep: _p, ...settings }, ...trip } = JSON.parse(text)
  return JSON.stringify({ ...trip, settings, checklists: flattenLists(store.checklists) }, null, 2)
}

const handleExportFile = () => {
  const formatted = getFormattedData()
  if (!formatted) {
    dialog.openAlert('無資料可匯出')
    return
  }

  try {
    const blob = new Blob([formatted], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = backupFileName()
    a.click()
    URL.revokeObjectURL(url)
  } catch (e) {
    console.error('Export failed', e)
    dialog.openAlert('匯出失敗')
  }
}

const handleExportCopy = () => {
  const formatted = getFormattedData()
  if (!formatted) {
    dialog.openAlert('無資料可匯出')
    return
  }

  navigator.clipboard.writeText(formatted).then(() => {
    exportCopyStatus.value = '已複製！'
    setTimeout(() => {
      exportCopyStatus.value = '複製內容'
    }, 2000)
  }).catch(() => {
    dialog.openAlert('複製失敗')
  })
}

// ============================================
// 匯入
// ============================================
const showImportOptions = ref(false)
const importMode = ref<'file' | 'text'>('file')
const importText = ref('')

const processImportData = (jsonString: string) => {
  if (!store.guardArchived()) return
  try {
    localStorage.setItem(getTripStorageKey(store.id), prepareBackupForImport(jsonString))
    store.loadData()
    if (store.myLists) store.splitMyLists(true)
    dialog.openAlert('資料匯入成功')
    emit('close')
    showImportOptions.value = false
    importText.value = ''
  } catch (err) {
    dialog.openAlert('匯入失敗：格式錯誤')
    console.error(err)
  }
}

const triggerFileImport = () => {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.json'
  input.onchange = (e) => {
    const file = (e.target as HTMLInputElement).files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (res) => processImportData(res.target?.result as string)
    reader.readAsText(file)
  }
  input.click()
}

const handleTextImport = () => {
  if (!importText.value) return
  processImportData(importText.value)
}

// ============================================
// AI 行程轉換助手
// ============================================
const showAiHelper = ref(false)
const copyStatus = ref('複製')
const selectedAiMode = ref<'excel' | 'pro'>('excel')

const displayedPrompt = computed(() => selectedAiMode.value === 'excel' ? EXCEL_PROMPT : PRO_PLANNER_PROMPT)

const copyPrompt = () => {
  navigator.clipboard.writeText(displayedPrompt.value).then(() => {
    copyStatus.value = '已複製！'
    setTimeout(() => {
      copyStatus.value = '複製'
    }, 2000)
  })
}
</script>
