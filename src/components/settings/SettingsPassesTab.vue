<template>
  <div class="space-y-4">
    <div class="space-y-3">
      <label class="block text-xs font-bold text-gray-500">交通票券管理</label>
      
      <!-- Pass List -->
      <div class="space-y-2">
        <div v-for="pass in store.passes" :key="pass.id" class="flex items-center gap-3 bg-gray-50 p-2 rounded-lg border border-gray-200">
          <div class="w-10 h-10 rounded bg-gray-200 overflow-hidden flex-shrink-0">
            <img :src="pass.imageUrl" class="w-full h-full object-cover" />
          </div>
          <div class="flex-1 min-w-0">
            <div class="text-xs font-bold text-jp-dark truncate">{{ pass.name }}</div>
          </div>
          <button @click="removePass(pass.id)" class="text-gray-400 hover:text-red-500 px-2">
            <font-awesome-icon icon="fa-solid fa-trash" />
          </button>
        </div>
        <div v-if="store.passes.length === 0" class="text-center py-4 text-gray-400 text-xs">
          尚無票券
        </div>
      </div>

      <!-- Add Pass Form -->
      <div class="bg-gray-50 p-3 rounded-xl border border-dashed border-gray-300 space-y-2">
        <input 
          type="text" 
          v-model="newPassName"
          class="w-full p-2 rounded bg-white border border-gray-200 text-xs outline-none focus:border-jp-mustard"
          placeholder="票券名稱 (e.g. JR Pass)"
        >
        <div class="flex gap-2">
          <button @click="triggerPassImageUpload" class="flex-1 py-2 bg-white border border-gray-200 text-gray-500 rounded text-xs hover:bg-gray-50 truncate px-2">
            <font-awesome-icon icon="fa-solid fa-image" /> {{ newPassImage ? '已選擇圖片' : '上傳圖片' }}
          </button>
          <button 
            @click="addPass" 
            class="flex-1 py-2 bg-jp-mustard text-white rounded text-xs font-bold hover:bg-yellow-600 disabled:opacity-50 disabled:cursor-not-allowed"
            :disabled="!newPassName || !newPassImage"
          >
            新增票券
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { shrinkImageDataUrl } from '../../utils/imageResize'
import { ref } from 'vue'
import { useTripStore } from '../../stores/trip'
import { useSettingsDialog } from './dialog'

const store = useTripStore()
const dialog = useSettingsDialog()

const newPassName = ref('')
const newPassImage = ref('')

const triggerPassImageUpload = () => {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = 'image/*'
  input.onchange = (e) => {
    const file = (e.target as HTMLInputElement).files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = async (res) => {
      const raw = res.target?.result as string
      // 縮小照片：避免塞爆本機空間，也讓票券能同步到雲端
      try {
        newPassImage.value = await shrinkImageDataUrl(raw)
      } catch {
        newPassImage.value = raw
      }
    }
    reader.readAsDataURL(file)
  }
  input.click()
}

const addPass = () => {
  if (!newPassName.value || !newPassImage.value) return
  store.addPass({ name: newPassName.value, imageUrl: newPassImage.value })
  newPassName.value = ''
  newPassImage.value = ''
  dialog.openAlert('票券已新增')
}

const removePass = (id: string) => {
  dialog.open('刪除票券', '確定要刪除此票券嗎？', () => {
    store.removePass(id)
  })
}
</script>
