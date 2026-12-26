<template>
  <section class="p-3 rounded-xl bg-white border border-[#EDE6D3]" data-test="claude-connect">
    <div class="flex items-start gap-3">
      <span class="w-9 h-9 rounded-lg bg-[#F6E3D6] text-[#8A4B1E] flex items-center justify-center shrink-0"><font-awesome-icon icon="fa-solid fa-comments" /></span>
      <div class="flex-1 min-w-0 text-xs text-gray-600 leading-relaxed">
        <div class="text-sm font-bold text-jp-dark">Claude</div>
        <p>跟 Claude 聊天時，它可以查你的行程、提出修改。你看過、按「套用」才會改。</p>
      </div>
    </div>

    <button v-if="claudeState.waiting" type="button" class="mt-3 w-full h-11 rounded-xl bg-[#E6B422] text-[#2E2C29] text-sm font-bold" data-test="claude-review" @click="emit('review')">看 Claude 提的 {{ claudeState.waiting }} 份修改</button>

    <ul v-if="claudeState.grants.length" class="mt-3 border-t border-[#EDE6D3] divide-y divide-[#EDE6D3]">
      <li v-for="g in claudeState.grants" :key="g.id" class="flex items-start gap-3 py-3" data-test="claude-grant">
        <div class="flex-1 min-w-0 text-xs text-gray-600 leading-relaxed">
          <div class="text-sm font-bold text-jp-dark">{{ NAME[g.kind] }}</div>
          <div>{{ dateText(g.createdAt) }} 連接，上次使用 {{ dateText(g.usedAt, true) }}</div>
          <div>看得到：站名、時間、地點、交通{{ g.notes ? '、備註' : '' }}</div>
          <div>{{ g.scopes.includes(SCOPES.propose) ? '可以提出修改' : '不能提出修改' }}</div>
        </div>
        <button type="button" class="h-9 px-3 rounded-lg bg-gray-100 text-sm font-bold text-gray-700 shrink-0 disabled:opacity-50" :disabled="busy" :aria-label="`中斷 ${NAME[g.kind]}`" data-test="claude-revoke" @click="ask(g)">中斷</button>
      </li>
    </ul>

    <details v-if="claudeState.loaded" class="group mt-2" :open="opened" data-test="claude-steps" @toggle="opened = ($event.target as HTMLDetailsElement).open">
      <summary class="min-h-11 flex items-center gap-2 text-sm font-bold text-[#7A5D00] cursor-pointer list-none [&::-webkit-details-marker]:hidden">
        <font-awesome-icon icon="fa-solid fa-chevron-right" class="text-xs transition-transform group-open:rotate-90" />{{ claudeState.grants.length ? '重新連接，或改它能看什麼' : '怎麼連接' }}
      </summary>
      <ol class="pl-5 list-decimal text-sm leading-relaxed space-y-1.5">
        <li>
          複製這個網址
          <span class="mt-1 flex items-center gap-2 rounded-xl bg-[#FBF8EF] pl-3 pr-1 py-1">
            <code class="flex-1 min-w-0 break-all text-xs select-all" data-test="claude-url">{{ url }}</code>
            <button type="button" class="shrink-0 h-9 px-3 rounded-lg bg-[#E6B422] text-[#2E2C29] font-bold" data-test="claude-copy" @click="copy">複製</button>
          </span>
        </li>
        <li>打開 <a href="https://claude.ai/customize/connectors" target="_blank" rel="noopener" class="font-bold text-[#7A5D00] underline underline-offset-2">Claude 的連接器設定</a>，選「新增自訂連接器」（Add custom connector），貼上網址</li>
        <li>按「連接」（Connect），會回到這裡問你要不要允許</li>
      </ol>
      <p class="mt-2 text-xs text-gray-500 leading-relaxed">Claude 免費版可以加一個自訂連接器。{{ claudeState.grants.length ? '要改它能看什麼，在 Claude 中斷這個連接器，再連一次。' : '加好後手機和電腦的 Claude 都能用。' }}</p>
    </details>
    <p v-else-if="!error" class="mt-2 text-xs text-gray-500">讀取中…</p>
    <p v-if="error" class="mt-2 text-sm font-bold text-[#A33D2B]" role="alert" data-test="claude-connect-error">{{ error }}<button v-if="!claudeState.loaded" type="button" class="ml-2 underline underline-offset-2" @click="load">再試一次</button></p>
  </section>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { SCOPES } from '../../../shared/claude'
import { claudeState, connectorUrl, loadClaude, revokeClaude, type ClaudeGrant } from '../../services/claudeLink'
import { useNotificationStore } from '../../stores/notification'
import { useSettingsDialog } from './dialog'

const emit = defineEmits<{ review: [] }>()
const dialog = useSettingsDialog()
const notify = useNotificationStore()
const url = connectorUrl()
const busy = ref(false)
const opened = ref(false)
const error = ref('')

const NAME = { web: 'Claude（網頁、電腦版、手機）', code: 'Claude Code' }
const dateText = (t: number, time = false) => new Date(t).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', ...(time ? { hour: '2-digit', minute: '2-digit', hour12: false } : {}) })
const message = (e: unknown) => e instanceof Error ? e.message : '連不上，請再試一次'

async function load() {
  error.value = ''
  try {
    await loadClaude()
  } catch (e) {
    error.value = message(e)
  }
}
onMounted(load)

async function copy() {
  try {
    await navigator.clipboard.writeText(url)
    notify.add('網址已複製，貼到 Claude', 'success')
  } catch {
    error.value = '沒有複製成功，請長按網址自己複製'
  }
}

function ask(g: ClaudeGrant) {
  dialog.open(`中斷 ${NAME[g.kind]}？`, '它就看不到你的行程了，它提的、還沒處理的修改也會清掉。已經聊過的內容還會留在 Claude。', async () => {
    busy.value = true
    try {
      await revokeClaude(g.id)
    } catch (e) {
      dialog.openAlert(`沒有中斷成功：${message(e)}`)
    } finally {
      busy.value = false
    }
  })
}
</script>
