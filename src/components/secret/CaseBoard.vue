<template>
  <!-- 劇本殺的案件板、偵探任務的案件簿：祕密行動裡單獨一個頁籤 -->
  <div class="flex flex-col gap-3" data-test="secret-board">
    <PhoneNeed v-if="!onePhone" kind="own" note="這一頁大家都看得到，本子和身分只有自己看得到" />
    <MineEntry :day="day" />
    <template v-if="day.mode === 'script'">
      <h2 class="mt-1 text-lg font-black">公用文件</h2><DocList :day="day" />
      <template v-if="!scriptOf(day).crime"><h2 class="mt-1 text-lg font-black">大家貼出來的</h2><p class="-mt-2 text-[15px] text-[#6A645A]">貼出來的是本子裡的原文，一定是真的。用說的就不一定。</p></template><BoardPosts :day="day" />
    </template>
    <CaseFile v-else :day="day" />
  </div>
</template>

<script setup lang="ts">
import { onePhone } from '../../services/secret'
import type { SecretDay } from '../../utils/secret'
import { scriptOf } from '../../utils/secretScript'
import BoardPosts from './BoardPosts.vue'
import CaseFile from './CaseFile.vue'
import DocList from './DocList.vue'
import MineEntry from './MineEntry.vue'
import PhoneNeed from './PhoneNeed.vue'

defineProps<{ day: SecretDay }>()
</script>
