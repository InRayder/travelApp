<template>
  <!-- 管理者還沒設定 LINE 官方帳號時整塊不出現 -->
  <section v-if="lineState.ready" class="p-3 rounded-xl bg-white border border-[#EDE6D3]" data-test="line-connect">
    <div class="flex items-start gap-3">
      <span class="w-9 h-9 rounded-lg bg-[#DDF3E3] text-[#1B6B38] flex items-center justify-center shrink-0"><font-awesome-icon icon="fa-solid fa-comment" /></span>
      <div class="flex-1 min-w-0 text-xs text-gray-600 leading-relaxed">
        <div class="text-sm font-bold text-jp-dark">LINE 阿琵</div>
        <template v-if="lineState.link">
          <div data-test="line-linked">已連接{{ lineState.link.name ? `：${lineState.link.name}` : '' }}，{{ dateText(lineState.link.createdAt) }}</div>
          <div>看得到：你的雲端行程的站名、時間、地點、交通</div>
          <div>你一對一問的時候，也會給花了多少、還沒買的東西</div>
          <div>記帳：打「拉麵 1200」，你按「記下來」才會記。日記和要買的，你說了就會寫進去，可以按「復原」</div>
          <div>上次使用：{{ dateText(lineState.link.usedAt, true) }}</div>
          <button v-if="lineState.items.length" type="button" class="mt-1 min-h-9 text-sm font-bold text-[#8A6A00] underline underline-offset-2" data-test="line-items" @click="emit('share')">去看傳來的 {{ lineState.items.length }} 份</button>
        </template>
        <div v-else>在 LINE 問「今天」「下一站」「住哪」「天氣」「回飯店」「附近」，說「17:30 大廳集合」約旅伴，打「拉麵 1200」記帳、「日記 …」寫一句日記、「買 …」記要買的，或把訂單 PDF、截圖、連結傳給阿琵。</div>
      </div>
      <button v-if="lineState.link" type="button" class="h-9 px-3 rounded-lg bg-gray-100 text-sm font-bold text-gray-700 shrink-0 disabled:opacity-50" :disabled="busy" aria-label="中斷 LINE" data-test="line-unlink" @click="askUnlink">中斷</button>
    </div>

    <div v-if="lineState.link || lineState.groups.length" class="mt-3 pt-3 border-t border-[#EDE6D3] text-xs text-gray-600 leading-relaxed" data-test="line-groups">
      <div class="text-sm font-bold text-jp-dark">能問行程的群組</div>
      <p v-if="!lineState.groups.length">還沒有。在 LINE 跟阿琵一對一聊天，傳「群組」就能選。</p>
      <template v-else>
        <p>群組裡每個人都問得到站名、時間、地點、交通、天氣、末班車、住宿的當地地址、約好的集合和想去的地方。</p>
        <ul>
          <li v-for="g in lineState.groups" :key="g.id" class="mt-2 flex items-center gap-3" data-test="line-group">
            <div class="flex-1 min-w-0">
              <div class="font-bold text-jp-dark truncate">看「{{ g.trip || '我的行程' }}」的群組</div>
              <div class="truncate">{{ dateText(g.createdAt) }}開始{{ g.morning ? '，每天早上會傳早報' : '' }}</div>
              <div v-if="g.by" class="truncate" data-test="line-group-by">{{ g.by }}開的，你是這趟的擁有者，也可以取消</div>
            </div>
            <button type="button" class="h-9 px-3 rounded-lg bg-gray-100 text-sm font-bold text-gray-700 shrink-0 disabled:opacity-50" :disabled="busy" :aria-label="`取消看「${g.trip || '我的行程'}」的群組`" data-test="line-group-remove" @click="askGroup(g)">取消</button>
          </li>
        </ul>
      </template>
    </div>

    <template v-if="!lineState.link">
      <button v-if="!code" type="button" class="mt-3 w-full h-11 rounded-xl bg-[#E6B422] text-[#2E2C29] text-sm font-bold disabled:opacity-50" :disabled="busy" data-test="line-start" @click="start">{{ busy ? '準備中…' : '連接 LINE' }}</button>
      <LoginTerms v-if="!code" class="mt-2" action="連接">會存你的 LINE 名稱和帳號代號，中斷就刪。</LoginTerms>
      <div v-if="code" class="mt-3 pt-3 border-t border-[#EDE6D3] text-sm" data-test="line-steps">
        <p class="font-bold">1. 加阿琵好友</p>
        <a :href="addFriendUrl(code.botId)" target="_blank" rel="noopener" class="step" data-test="line-add">在 LINE 加好友</a>
        <p class="mt-3 font-bold">2. 把代碼傳給阿琵</p>
        <p class="mt-1 text-center text-2xl font-black tracking-widest select-all" data-test="line-code">{{ code.code }}</p>
        <a :href="sendCodeUrl(code.botId, code.code)" target="_blank" rel="noopener" class="step" data-test="line-send">打開聊天室，代碼幫你打好</a>
        <p class="mt-2 text-xs text-gray-500 leading-relaxed">電腦上請用手機 LINE 搜尋 {{ code.botId }}，再把代碼打給阿琵。代碼到 {{ clock(code.expiresAt) }} 有效，只能用一次，不要給別人。</p>
        <button type="button" class="mt-3 w-full h-11 rounded-xl bg-[#E6B422] text-[#2E2C29] font-bold disabled:opacity-50" :disabled="busy" data-test="line-check" @click="check(true)">{{ busy ? '確認中…' : '傳好了' }}</button>
        <button type="button" class="mt-1 w-full h-11 text-gray-600 font-bold" :disabled="busy" @click="start">換一個代碼</button>
      </div>
    </template>
    <p v-if="error" class="mt-2 text-sm font-bold text-[#A33D2B]" role="alert" data-test="line-error">{{ error }}</p>
  </section>
</template>

<script setup lang="ts">
import LoginTerms from '../LoginTerms.vue'
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { addFriendUrl, createCode, lineState, loadLine, removeLineGroup, sendCodeUrl, unlinkLine, type LineCode, type LineGroup } from '../../services/lineLink'
import { useNotificationStore } from '../../stores/notification'
import { useSettingsDialog } from './dialog'

const emit = defineEmits<{ share: [] }>()
const dialog = useSettingsDialog()
const notify = useNotificationStore()
const code = ref<LineCode | null>(null)
const busy = ref(false)
const error = ref('')

const dateText = (t: number, time = false) => new Date(t).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', ...(time ? { hour: '2-digit', minute: '2-digit', hour12: false } : {}) })
const clock = (t: number) => new Date(t).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit', hour12: false })
const message = (e: unknown) => e instanceof Error ? e.message : '連不上，請再試一次'

async function start() {
  error.value = ''
  busy.value = true
  try {
    code.value = await createCode()
  } catch (e) {
    error.value = message(e)
  } finally {
    busy.value = false
  }
}

/** tell：自己按「傳好了」才說還沒收到，從 LINE 切回來自動確認時不出聲 */
async function check(tell: boolean) {
  if (busy.value) return
  error.value = ''
  busy.value = true
  try {
    await loadLine()
    if (lineState.link) {
      code.value = null
      notify.add('LINE 連好了', 'success')
    } else if (tell) error.value = '還沒收到代碼。在 LINE 傳出去後，再按一次。'
  } catch (e) {
    if (tell) error.value = message(e)
  } finally {
    busy.value = false
  }
}
const onBack = () => { if (!document.hidden && code.value) void check(false) }

onMounted(() => {
  document.addEventListener('visibilitychange', onBack)
  // 讀不到就不顯示這一塊，不擋行事曆
  void loadLine().catch(e => console.warn('[line] 讀不到連接狀態', e))
})
onBeforeUnmount(() => document.removeEventListener('visibilitychange', onBack))

function askGroup(g: LineGroup) {
  dialog.open('不給這個群組看了？', `${dateText(g.createdAt)}開始看「${g.trip || '我的行程'}」的那個群組，就問不到行程了。聊天室裡之前的回覆不會消失。`, async () => {
    busy.value = true
    try {
      await removeLineGroup(g.id)
    } catch (e) {
      dialog.openAlert(`沒有取消成功：${message(e)}`)
    } finally {
      busy.value = false
    }
  })
}

function askUnlink() {
  dialog.open('中斷 LINE？', `阿琵就看不到你的行程了。${lineState.items.length ? `傳來的 ${lineState.items.length} 份檔案和連結也會清掉。` : ''}${lineState.groups.some(g => !g.by) ? '你開的群組也不能再問。' : ''}`, async () => {
    busy.value = true
    try {
      await unlinkLine()
    } catch (e) {
      dialog.openAlert(`沒有中斷成功：${message(e)}`)
    } finally {
      busy.value = false
    }
  })
}
</script>

<style scoped>
.step { margin-top: 6px; height: 44px; border-radius: 12px; border: 1px solid #E4DCC6; display: flex; align-items: center; justify-content: center; font-weight: 700; }
</style>
