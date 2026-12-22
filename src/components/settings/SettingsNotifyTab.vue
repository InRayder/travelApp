<template>
  <div class="space-y-4" data-test="settings-notify">
    <p class="text-sm text-gray-600">旅途中準時提醒你：早上的天氣和第一站、每站出門前、退房、末班車、預約，還有預訂期限、回國後的回顧和旅伴動態。提醒依這趟行程的日期和目的地時區自動排好。雲端行程有旅伴改了行程，你的提醒也會跟著重排，不用自己打開 App。</p>

    <div v-if="!pushSupported()" class="p-3 rounded-xl bg-amber-50 text-amber-800 text-sm">這個瀏覽器不支援推播通知。</div>
    <div v-else-if="needsInstallForPush()" class="p-3 rounded-xl bg-amber-50 text-amber-800 text-sm">
      iPhone 要先在 Safari 按分享 →「加入主畫面」，再從主畫面打開 Easy Trip，才能開啟提醒（iOS 16.4 以上）。
    </div>
    <div v-else-if="!auth.user" class="p-3 rounded-xl bg-gray-50 text-gray-600 text-sm">請先到「帳號與同步」登入，提醒才能從伺服器送出。</div>

    <div class="flex items-center gap-3 p-3 rounded-xl border border-gray-200 bg-white">
      <font-awesome-icon icon="fa-solid fa-bell" class="text-jp-mustard" />
      <div class="flex-1">
        <div class="font-bold text-sm">旅途提醒</div>
        <div class="text-xs text-gray-500">{{ statusText }}</div>
      </div>
      <button
        type="button" class="h-9 px-4 rounded-lg text-sm font-bold"
        :class="pushState.enabled ? 'bg-gray-100 text-gray-600' : 'bg-jp-dark text-white'"
        :disabled="pushState.busy || (!pushState.enabled && !canEnable)"
        data-test="notify-toggle"
        @click="toggle"
      >{{ pushState.busy ? '處理中…' : pushState.enabled ? '關閉' : '開啟' }}</button>
    </div>
    <p v-if="pushState.error" class="text-xs text-red-500">{{ pushState.error }}</p>

    <div v-if="pushState.enabled" class="space-y-2">
      <label v-for="opt in options" :key="opt.key" class="flex items-center gap-3 p-3 rounded-xl bg-gray-50" :data-test="`notify-kind-${opt.key}`">
        <input type="checkbox" :checked="pushState.prefs[opt.key]" class="w-4 h-4 accent-jp-mustard" @change="setPref(opt.key, ($event.target as HTMLInputElement).checked)" />
        <span class="flex-1">
          <span class="block text-sm font-bold">{{ opt.name }}</span>
          <span class="block text-xs text-gray-500">{{ opt.desc }}</span>
        </span>
      </label>
      <div class="flex items-center gap-2 p-3 rounded-xl bg-gray-50 text-sm">
        <span class="flex-1 font-bold">出門前幾分鐘提醒</span>
        <select :value="pushState.prefs.leaveMinutes" class="p-1.5 rounded bg-white border border-gray-200 text-sm" @change="setMinutes(($event.target as HTMLSelectElement).value)">
          <option v-for="m in [10, 15, 20, 30]" :key="m" :value="m">{{ m }} 分鐘</option>
        </select>
      </div>
      <button type="button" class="w-full h-10 rounded-xl border border-gray-200 text-sm font-bold text-gray-600" @click="test">傳一則測試通知</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useTripStore } from '../../stores/trip'
import { useAuthStore } from '../../stores/auth'
import { useNotificationStore } from '../../stores/notification'
import { syncState } from '../../services/cloudSync'
import { disablePush, enablePush, needsInstallForPush, pushState, pushSupported, sendTestPush, setPushPrefs } from '../../services/pushReminders'
import type { ReminderKind } from '../../utils/reminders'

const store = useTripStore()
const auth = useAuthStore()
const notify = useNotificationStore()

const trip = () => ({ days: store.days, startDate: store.startDate, destinationId: store.settings.destination?.id || 'jp', title: store.title, cloudId: syncState.tripId })
const canEnable = computed(() => pushSupported() && !needsInstallForPush() && !!auth.user)

type ToggleKey = ReminderKind | 'companions'
const options: { key: ToggleKey; name: string; desc: string }[] = [
  { key: 'morning', name: '早安提醒（7:30）', desc: '今天天氣、會不會下雨、第一站幾點' },
  { key: 'leave', name: '出門提醒', desc: '每站出發前提醒，附上要搭的車' },
  { key: 'checkout', name: '退房提醒', desc: '退房前 45 分鐘（沒填退房時間就 9:30），記得拿寄放的行李' },
  { key: 'lastTrain', name: '末班車提醒', desc: '回住宿那段交通有填班次時，最後一班前 40 分鐘提醒' },
  { key: 'reserve', name: '預約提醒', desc: '標「已訂」的餐廳、景點：前一天 20:00 和開始前 1 小時' },
  { key: 'deadline', name: '預訂期限', desc: '免費取消期限、還沒訂的截止日，前 3 天和前 1 天早上 9:00' },
  { key: 'evening', name: '晚上回顧（21:30）', desc: '記今天的花費、選出今天最喜歡的一站' },
  { key: 'recap', name: '旅程回顧做好了', desc: '回國隔天 20:00，點開直接看回顧' },
  { key: 'companions', name: '旅伴動態', desc: '旅伴留言、寫日記、加入行程、結算時通知；同一個人 10 分鐘內只通知一則，22:30–7:30 不吵你' },
]

const fmt = (t: number) => new Date(t).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
const statusText = computed(() => {
  if (!pushState.enabled) return '關閉中'
  if (!pushState.count) return '已開啟，這趟行程目前沒有要提醒的時間'
  return `已排好 ${pushState.count} 則提醒${pushState.next ? `，下一則 ${fmt(pushState.next)}` : ''}`
})

async function toggle() {
  try {
    if (pushState.enabled) {
      await disablePush()
      notify.add('已關閉旅途提醒', 'info')
    } else {
      await enablePush(trip())
      notify.add('已開啟旅途提醒，剛送了一則測試通知', 'success')
    }
  } catch {
    /* 錯誤訊息顯示在 pushState.error */
  }
}

async function setPref(key: ToggleKey, value: boolean) {
  await setPushPrefs({ [key]: value }, trip()).catch((e) => { pushState.error = String(e?.message || e) })
}
async function setMinutes(v: string) {
  await setPushPrefs({ leaveMinutes: Number(v) || 15 }, trip()).catch((e) => { pushState.error = String(e?.message || e) })
}
async function test() {
  try {
    await sendTestPush()
    notify.add('已送出測試通知', 'success')
  } catch (e) {
    pushState.error = e instanceof Error ? e.message : String(e)
  }
}
</script>
