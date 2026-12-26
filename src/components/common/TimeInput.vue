<template>
  <!-- 依使用者設定切換 12/24 小時制：瀏覽器的 time input 以 lang 決定顯示格式，換設定時用 key 強制重新渲染 -->
  <div :lang="displayPrefs.timeFormat === '24h' ? 'en-GB' : 'en-US'" :key="displayPrefs.timeFormat">
    <input type="time" v-model="model" v-bind="$attrs" />
  </div>
</template>

<script setup lang="ts">
import { displayPrefs } from '../../services/displayPrefs'

defineOptions({ inheritAttrs: false })

const model = defineModel<string | undefined>()
</script>
