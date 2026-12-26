<template>
  <div class="space-y-4" data-test="settings-services">
    <p class="text-sm text-gray-600">你讓哪些外面的服務讀行程，都在這裡。按「中斷」後它就讀不到了。</p>

    <div v-if="!auth.user" class="p-3 rounded-xl bg-white border border-[#EDE6D3] text-sm text-gray-600">
      登入後才能連接服務。
      <button type="button" class="ml-1 font-bold text-[#8A6A00] underline underline-offset-2" @click="emit('login')">去登入</button>
    </div>
    <template v-else>
      <LineConnect @share="goShare" />
      <ConnectorCard data-setting="connector" @review="goReview" />
      <div data-setting="calendar">
        <p v-if="error" class="p-3 rounded-xl bg-red-50 text-red-600 text-sm" role="alert">
          {{ error }}<button type="button" class="ml-2 font-bold underline underline-offset-2" @click="load">再試一次</button>
        </p>
        <p v-else-if="!calendarState.loaded" class="py-4 text-center text-sm text-gray-500">讀取中…</p>
        <div v-else-if="!calendarState.feeds.length" class="p-4 rounded-xl bg-white border border-[#EDE6D3] text-center">
          <p class="text-sm font-bold">還沒有訂閱行事曆</p>
          <p class="mt-1 text-xs text-gray-500">把行程訂閱到行事曆後，會列在這裡。</p>
          <button type="button" class="mt-3 h-10 px-4 rounded-xl bg-[#E6B422] text-[#2E2C29] text-sm font-bold" data-test="services-go" @click="goTakeout">去加到行事曆</button>
        </div>
        <ul v-else class="space-y-2">
          <li v-for="f in calendarState.feeds" :key="f.id" class="flex items-start gap-3 p-3 rounded-xl bg-white border border-[#EDE6D3]" data-test="service-row">
            <span class="w-9 h-9 rounded-lg bg-[#DCE9F4] text-[#23577F] flex items-center justify-center shrink-0"><font-awesome-icon icon="fa-solid fa-calendar-days" /></span>
            <div class="flex-1 min-w-0 text-xs text-gray-600 leading-relaxed">
              <div class="text-sm font-bold text-jp-dark truncate">{{ f.title }}</div>
              <div>行事曆網址，{{ dateText(f.createdAt) }}在{{ DEVICE[f.device] }}建立</div>
              <div>看得到：站名、時間、地點、交通{{ f.notes ? '、備註' : '' }}</div>
              <div>{{ f.usedAt ? `上次讀取：${dateText(f.usedAt, true)}` : '行事曆還沒讀取過' }}</div>
            </div>
            <button type="button" class="h-9 px-3 rounded-lg bg-gray-100 text-sm font-bold text-gray-700 shrink-0 disabled:opacity-50" :disabled="busy === f.id" :aria-label="`中斷 ${f.title} 的行事曆`" data-test="service-revoke" @click="ask(f)">中斷</button>
          </li>
        </ul>
      </div>
    </template>
    <p class="text-xs text-gray-500 leading-relaxed">確認碼、花費、收款帳號、信用卡、日記和票券照片，不會給任何外面的服務。</p>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { calendarState, loadFeeds, revokeFeed, type CalendarFeed } from '../../services/calendarFeed'
import ConnectorCard from './ConnectorCard.vue'
import LineConnect from './LineConnect.vue'
import { useAuthStore } from '../../stores/auth'
import { useSettingsDialog } from './dialog'

const emit = defineEmits<{ login: []; close: [] }>()
const auth = useAuthStore()
const dialog = useSettingsDialog()
const router = useRouter()

const DEVICE = { iphone: ' iPhone ', android: ' Android ', computer: '電腦' }
const error = ref('')
const busy = ref('')

const dateText = (t: number, time = false) => new Date(t).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', ...(time ? { hour: '2-digit', minute: '2-digit', hour12: false } : {}) })
const message = (e: unknown) => e instanceof Error ? e.message : '連不上，請再試一次'

async function load() {
  error.value = ''
  try {
    await loadFeeds()
  } catch (e) {
    error.value = message(e)
  }
}
onMounted(() => { if (auth.user) void load() })

function goTakeout() {
  emit('close')
  router?.push('/takeout')
}

function goReview() {
  emit('close')
  router?.push('/connect')
}

function goShare() {
  emit('close')
  router?.push('/share')
}

function ask(f: CalendarFeed) {
  dialog.open('中斷這條網址？', `「${f.title}」不會再更新到行事曆。行事曆裡已經有的，要自己到行事曆 App 刪掉。`, async () => {
    busy.value = f.id
    try {
      await revokeFeed(f.id)
    } catch (e) {
      dialog.openAlert(`沒有中斷成功：${message(e)}`)
    } finally {
      busy.value = ''
    }
  })
}
</script>
