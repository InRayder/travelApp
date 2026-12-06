<template>
  <!-- 依使用者設定切換 12/24 小時制：瀏覽器的 time input 以 lang 決定顯示格式，換設定時用 key 強制重新渲染 -->
  <div :lang="store.settings.timeFormat === '24h' ? 'en-GB' : 'en-US'" :key="store.settings.timeFormat">
    <input type="time" v-model="model" v-bind="$attrs" />
  </div>
</template>

<script setup lang="ts">
import { useTripStore } from '../../stores/trip'

defineOptions({ inheritAttrs: false })

const model = defineModel<string | undefined>()
const store = useTripStore()
</script>
