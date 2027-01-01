<template>
  <!-- 有新版：點一下就換。放在通知那一疊的最上面，編輯視窗開著時會在視窗後面，不打斷 -->
  <div v-if="appUpdate.ready && !appUpdate.hidden" class="w-full max-w-sm rounded-xl shadow-lg border border-[#E6B422]/60 bg-[#FFFBEB] text-jp-dark pointer-events-auto pl-4 pr-1 py-1.5 flex items-center gap-2" role="status" data-test="update-bar">
    <span class="flex-1 min-w-0 text-sm font-bold">有新版了</span>
    <button type="button" class="shrink-0 min-h-11 px-4 rounded-lg bg-jp-dark text-white text-sm font-bold" data-test="update-now" @click="applyUpdate">更新</button>
    <button type="button" class="shrink-0 w-11 h-11 text-gray-500" aria-label="晚點再更新" data-test="update-later" @click="laterUpdate"><font-awesome-icon icon="fa-solid fa-xmark" /></button>
  </div>
</template>

<script setup lang="ts">
import { appUpdate, applyUpdate, laterUpdate } from '../services/appUpdate'
</script>
