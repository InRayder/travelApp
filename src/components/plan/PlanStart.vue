<template>
  <div class="grid gap-5 md:gap-6 md:min-h-full" :class="wide ? 'landscape:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] landscape:items-center' : ''">
    <div class="flex flex-col gap-3">
      <button v-if="f.d.begun" type="button" class="w-full text-left rounded-[22px] border-2 border-[#E6B422] bg-[#FFF8E3] p-4" data-test="plan-resume" @click="resume">
        <span class="block text-lg font-black">接著排上次的</span>
        <span class="block text-sm text-[#5F5A50]">{{ f.cityName.value }} {{ f.d.days }} 天，挑了 {{ f.plan.value.P.length }} 個地方</span>
      </button>
      <button type="button" class="w-full text-left rounded-[22px] bg-[#2E2C29] text-white p-5" data-test="plan-begin" @click="f.begin('dates')">
        <span class="block text-xl font-black">一步一步排</span>
        <span class="block text-[15px] text-[#E3DCCB]">挑地方就好，分天和時間自動算。不用 AI。</span>
      </button>
      <button type="button" :class="CARD" class="w-full text-left p-4" data-test="plan-list" @click="f.begin('list')">
        <span class="block text-[17px] font-bold">我已經有清單了</span>
        <span class="block text-sm text-[#5F5A50]">貼上備忘錄，或一行打一站</span>
      </button>
      <button type="button" :class="CARD" class="w-full text-left p-4" data-test="plan-import" @click="f.begin('import')">
        <span class="block text-[17px] font-bold">匯入 Google 地圖清單</span>
        <span class="block text-sm text-[#5F5A50]">存過的地方全部變成「想去」，再來分天</span>
      </button>
      <button type="button" :class="CARD" class="w-full text-left p-4" data-test="plan-copy" @click="openCopy()">
        <span class="block text-[17px] font-bold">複製以前的行程</span>
        <span class="block text-sm text-[#5F5A50]">選新的出發日，日期自動往後排</span>
      </button>
      <button type="button" :class="CARD" class="w-full text-left p-4" data-test="open-trip-wizard" @click="$emit('ai')">
        <span class="flex items-center gap-2 text-[17px] font-bold"><font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" class="text-[#8A6A06]" />AI 幫我排一趟</span>
        <span class="block text-sm text-[#5F5A50]">回答 5 題，整趟交給 AI，會用 AI 次數</span>
      </button>
      <div v-if="isCloudConfigured" :class="CARD" class="w-full p-4" data-tour="claude" data-test="plan-claude">
        <button type="button" class="w-full text-left" data-test="plan-claude-go" @click="askClaude">
          <span class="block text-[17px] font-bold">跟 Claude 聊著排</span>
          <span class="block text-sm text-[#5F5A50]">{{ link === 'ready' ? '複製一句話貼過去，排好會送回來給你看' : link === 'old' ? '你的 Claude 不能提修改，先中斷再重新連接' : '先連接 Claude，排好會送回來給你看' }}</span>
        </button>
        <textarea v-if="manual" :value="SAY" readonly rows="3" class="mt-2 w-full rounded-xl border border-[#B9AF99] bg-white p-3 text-sm" aria-label="要貼給 Claude 的字" @focus="($event.target as HTMLTextAreaElement).select()"></textarea>
      </div>
      <button type="button" :class="CARD" class="w-full text-left p-4" data-test="plan-blank" @click="$emit('blank')">
        <span class="block text-[17px] font-bold">空白行程</span>
        <span class="block text-sm text-[#5F5A50]">自己慢慢加</span>
      </button>
      <p v-if="f.d.begun" class="text-[13px] text-[#6E695F] text-center">重新開始的話，上次排到一半的會換掉</p>
    </div>
    <div>
      <MapScene class="h-[232px] min-[480px]:h-auto min-[480px]:aspect-[490/326] rounded-[22px] overflow-hidden bg-[#CFE6EE]" />
      <p class="mt-2 text-center text-sm md:text-base text-[#5F5A50]">阿琵先把地圖打開了，一起排吧</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { SCOPES } from '../../../shared/connector'
import MapScene from '../mascot/MapScene.vue'
import { useClaudeLink } from '../connector/useClaudeLink'
import { openCopy } from '../../services/copyTrip'
import { isCloudConfigured } from '../../services/firebase'
import { useNotificationStore } from '../../stores/notification'
import { useTripStore } from '../../stores/trip'
import { CARD, usePlanFlow } from './planFlow'

defineEmits<{ ai: []; blank: [] }>()
const f = usePlanFlow()
const wide = computed(() => !f.layout.isPhone.value)
const SAY = '幫我在 Easy Trip 排一趟新的行程。先問我想去哪裡、哪幾天、幾個人、步調，和一定要去的地方，排好再送進 App 給我看。'
const link = useClaudeLink(SCOPES.propose), manual = ref(false)
async function askClaude() {
  if (link.value !== 'ready') return useTripStore().setSettingsOpen(true, 'services')
  try {
    await navigator.clipboard.writeText(SAY)
    useNotificationStore().add('複製好了，貼到 Claude 送出就可以', 'success', 5000)
  } catch {
    manual.value = true
    useNotificationStore().add('不能自動複製，請全選下面那格的字再複製', 'info', 5000)
  }
}
/** 挑過地方就回到分天，不然從日期開始 */
const resume = () => f.go(f.plan.value.P.length ? 'days' : f.d.listText ? 'list' : 'dates')
</script>
