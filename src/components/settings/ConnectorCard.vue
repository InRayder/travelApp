<template>
  <section class="p-3 rounded-xl bg-white border border-[#EDE6D3]" data-test="conn-card">
    <div class="flex items-start gap-3">
      <span class="w-9 h-9 rounded-lg bg-[#F6E3D6] text-[#8A4B1E] flex items-center justify-center shrink-0"><font-awesome-icon icon="fa-solid fa-comments" /></span>
      <div class="flex-1 min-w-0 text-xs text-gray-600 leading-relaxed">
        <div class="text-sm font-bold text-jp-dark">Claude</div>
        <p>聊天時可以查你的行程和攻略、提出修改，也能幫你做「我的頁面」、口袋書的頁和劇本殺。都要你按了才會用。</p>
      </div>
    </div>

    <button v-if="connectorState.waiting" type="button" class="mt-3 w-full h-11 rounded-xl bg-[#E6B422] text-[#2E2C29] text-sm font-bold" data-test="conn-review" @click="emit('review')">看 AI 提的 {{ connectorState.waiting }} 份修改</button>

    <ul v-if="connectorState.grants.length" class="mt-3 border-t border-[#EDE6D3] divide-y divide-[#EDE6D3]">
      <li v-for="g in connectorState.grants" :key="g.id" class="flex items-start gap-3 py-3" data-test="conn-grant">
        <div class="flex-1 min-w-0 text-xs text-gray-600 leading-relaxed">
          <div class="text-sm font-bold text-jp-dark">{{ APP_NAMES[g.kind] }}</div>
          <div>{{ dateText(g.createdAt) }} 連接，上次使用 {{ dateText(g.usedAt, true) }}</div>
          <div>看得到：站名、時間、地點、交通{{ g.scopes.includes(SCOPES.guides) ? '、攻略' : '' }}{{ g.scopes.includes(SCOPES.lists) ? '、清單' : '' }}{{ g.notes ? '、備註' : '' }}</div>
          <div>{{ g.scopes.includes(SCOPES.propose) ? '可以提出修改' : '不能提出修改' }}，{{ g.scopes.includes(SCOPES.pages) ? '可以做頁面草稿' : '不能做頁面' }}</div>
        </div>
        <button type="button" class="h-9 px-3 rounded-lg bg-gray-100 text-sm font-bold text-gray-700 shrink-0 disabled:opacity-50" :disabled="busy" :aria-label="`中斷 ${APP_NAMES[g.kind]}`" data-test="conn-revoke" @click="ask(g)">中斷</button>
      </li>
    </ul>

    <template v-if="connectorState.loaded">
      <a v-if="!has('claude')" :href="claudeInstallUrl()" target="_blank" rel="noopener" class="mt-3 h-11 rounded-xl bg-[#E6B422] text-[#2E2C29] text-sm font-bold flex items-center justify-center" data-test="conn-add-claude">加到 Claude</a>
      <p v-if="!has('claude')" class="mt-2 text-xs text-gray-500 leading-relaxed">Claude 會打開新增畫面，名稱和網址都填好了。按「新增」（Add）再按「連接」（Connect）就好。用電腦連一次，手機也能用。</p>

      <div class="mt-3 flex items-center gap-2 rounded-xl bg-[#FBF8EF] pl-3 pr-1 py-1 text-sm">
        <span class="flex-1 min-w-0"><span class="block text-xs text-gray-500">連接器網址</span><code class="block break-all text-xs select-all" data-test="conn-url">{{ url }}</code></span>
        <button type="button" class="shrink-0 h-9 px-3 rounded-lg bg-white border border-[#DCD4BF] font-bold" data-test="conn-copy" @click="copy">複製</button>
      </div>
      <p v-if="connectorState.grants.length" class="mt-2 text-xs text-gray-500 leading-relaxed">要讓它看攻略或清單、改它能做什麼：先在這裡中斷，再從那個 App 重新連接一次。</p>
    </template>
    <p v-else-if="!error" class="mt-2 text-xs text-gray-500">讀取中…</p>
    <p v-if="error" class="mt-2 text-sm font-bold text-[#A33D2B]" role="alert" data-test="conn-error">{{ error }}<button v-if="!connectorState.loaded" type="button" class="ml-2 underline underline-offset-2" @click="load">再試一次</button></p>
  </section>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { APP_NAMES, SCOPES, type ClientKind } from '../../../shared/connector'
import { claudeInstallUrl, connectorState, connectorUrl, loadConnector, revokeConnection, type Connection } from '../../services/connectorLink'
import { useNotificationStore } from '../../stores/notification'
import { useSettingsDialog } from './dialog'

const emit = defineEmits<{ review: [] }>()
const dialog = useSettingsDialog()
const notify = useNotificationStore()
const url = connectorUrl()
const busy = ref(false)
const error = ref('')

const has = (kind: ClientKind) => connectorState.grants.some(g => g.kind === kind)
const dateText = (t: number, time = false) => new Date(t).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', ...(time ? { hour: '2-digit', minute: '2-digit', hour12: false } : {}) })
const message = (e: unknown) => e instanceof Error ? e.message : '連不上，請再試一次'

async function load() {
  error.value = ''
  try {
    await loadConnector()
  } catch (e) {
    error.value = message(e)
  }
}

/** 去聊天 App 按完連接再回來：自己更新，不用重新整理 */
async function onBack() {
  if (document.hidden || !connectorState.loaded || busy.value) return
  const before = connectorState.grants.map(g => g.id)
  await loadConnector().catch(() => {})
  for (const g of connectorState.grants) if (!before.includes(g.id)) notify.add(`${APP_NAMES[g.kind]} 連好了，開新對話問「我接下來有哪些旅行？」`, 'success', 8000)
}
onMounted(() => {
  document.addEventListener('visibilitychange', onBack)
  void load()
})
onBeforeUnmount(() => document.removeEventListener('visibilitychange', onBack))

async function copy() {
  try {
    await navigator.clipboard.writeText(url)
    notify.add('網址已複製', 'success')
  } catch {
    error.value = '沒有複製成功，請長按網址自己複製'
  }
}

function ask(g: Connection) {
  const name = APP_NAMES[g.kind]
  dialog.open(`中斷 ${name}？`, `它就看不到你的行程了，它提的、還沒處理的修改也會清掉；「我的頁面」會留著。已經聊過的內容還會留在 ${name}。`, async () => {
    busy.value = true
    try {
      await revokeConnection(g.id)
    } catch (e) {
      dialog.openAlert(`沒有中斷成功：${message(e)}`)
    } finally {
      busy.value = false
    }
  })
}
</script>
