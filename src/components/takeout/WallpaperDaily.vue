<template>
  <!-- iPhone 每天自動換：給一條網址，讓「捷徑」每天來抓當天的桌布 -->
  <div class="mt-4 rounded-2xl border border-[#EEE8D8] bg-[#FBF8EF]" data-test="wallpaper-daily">
    <button type="button" class="w-full min-h-12 px-4 py-2 flex items-center gap-3 text-left" :aria-expanded="open" data-test="wallpaper-daily-open" @click="open = !open">
      <span class="flex-1 min-w-0"><b class="block text-[15px]">iPhone 每天自動換</b><span class="block text-[13px] text-[#6E695F]">設定一次，早上醒來就是今天的行程</span></span>
      <font-awesome-icon icon="fa-solid fa-chevron-down" class="text-xs transition-transform" :class="{ 'rotate-180': open }" />
    </button>

    <div v-if="open" class="px-4 pb-4 text-sm leading-relaxed">
      <p v-if="!iphone" class="mb-3 rounded-xl bg-white p-3 text-[#6E695F]" data-test="wallpaper-daily-android">只有 iPhone 做得到，請用 iPhone 登入自己的帳號，打開這一頁設定。Android 沒有內建的自動換桌布，要用上面的「存成桌布」。</p>

      <template v-if="!auth.user">
        <p>要先登入，行程也要在雲端，伺服器才讀得到。</p>
        <button type="button" class="btn mt-3" data-test="wallpaper-daily-login" @click="store.setSettingsOpen(true, 'account')">登入</button>
      </template>

      <template v-else-if="!url">
        <p>會給你一條專屬網址，iPhone 每天用它抓當天的桌布。行程改了，隔天的桌布也跟著改；換下一趟也不用重設。</p>
        <p class="mt-2 text-[#6E695F]">拿到網址的人，看得到你每天的時間和站名，不要傳給別人。</p>
        <p v-if="cloudless" class="mt-2 font-bold text-[#9A3B1E]" data-test="wallpaper-daily-local">現在這趟只在這台裝置，要先到「帳號與同步」上傳，才會出現在桌布上。</p>
        <button type="button" class="btn mt-3" :disabled="busy" data-test="wallpaper-daily-create" @click="create(false)">
          <font-awesome-icon :icon="busy ? 'fa-solid fa-spinner' : 'fa-solid fa-link'" :class="{ 'animate-spin': busy }" />產生我的桌布網址
        </button>
      </template>

      <template v-else>
        <div class="flex gap-3 items-center">
          <div class="relative w-[84px] shrink-0 aspect-[402/874] rounded-xl overflow-hidden bg-[#EFE8D6]">
            <img v-if="!broken" :key="stamp" :src="`${url}&t=${stamp}`" alt="iPhone 現在會抓到的桌布" class="absolute inset-0 w-full h-full object-cover" data-test="wallpaper-daily-now" @error="broken = true">
            <span v-else class="absolute inset-0 grid place-items-center p-2 text-center text-xs text-[#6E695F]">現在抓不到，行程要在雲端、有填日期</span>
          </div>
          <div class="flex-1 min-w-0">
            <p><b>iPhone 現在會抓到這張。</b>上面換款式，這裡也會跟著換。</p>
            <p class="mt-1 text-[#6E695F]">還沒出發會放第一天，回來後停在最後一天。</p>
          </div>
        </div>
        <button type="button" class="btn mt-3" data-test="wallpaper-daily-copy" @click="copy"><font-awesome-icon icon="fa-solid fa-copy" />複製我的桌布網址</button>

        <ol class="mt-4 list-decimal pl-5 space-y-2.5" data-test="wallpaper-daily-steps">
          <li><b>先放一張照片桌布</b>：iPhone 的「設定 → 背景圖片 → 加入新的背景圖片」，選「照片」，隨便一張都可以，之後會被換掉。</li>
          <li><b>做一個捷徑</b>：打開「捷徑」App 按「＋」，搜尋「取得 URL 內容」加進去，貼上剛剛的網址。</li>
          <li><b>再加「設定背景圖片照片」</b>：選剛剛那張桌布、鎖定畫面。點開箭頭，把「顯示預覽」和「裁切至主體」都關掉。</li>
          <li><b>按 ▶ 試一次</b>：問能不能連線時選「永遠允許」，再看鎖定畫面換了沒。</li>
          <li><b>設定每天幾點換</b>：「捷徑」下面的「自動化」按「＋」，選「特定時間」，設 6:00、每天、「立即執行」，再選剛剛的捷徑。</li>
        </ol>
        <p class="mt-3 text-[#6E695F]">按鈕名稱和位置會跟著 iOS 版本不一樣。旅行結束不想再換，把自動化關掉就好。</p>
        <div class="mt-2 flex flex-wrap gap-x-5">
          <button type="button" class="link" :disabled="busy" data-test="wallpaper-daily-renew" @click="dialog.open('換一條新網址？', '舊網址馬上失效，iPhone 捷徑裡的網址也要換成新的。', () => { void create(true) })">網址外流了，換一條</button>
          <button type="button" class="link" :disabled="busy" data-test="wallpaper-daily-stop" @click="dialog.open('停用桌布網址？', '網址會失效。iPhone 上的自動化要自己關掉，不然每天會跳出錯誤。', () => { void run(revokeWallpaper) })">停用</button>
        </div>
      </template>
      <p v-if="error" class="mt-2 text-red-600" role="alert" data-test="wallpaper-daily-error">{{ error }}</p>
    </div>
    <ConfirmModal :isOpen="dialog.isOpen.value" :title="dialog.title.value" :message="dialog.message.value" :showCancel="dialog.showCancel.value" @close="dialog.close" @confirm="dialog.confirm" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useConfirmModal } from '../../composables/useConfirmModal'
import { deviceKind } from '../../services/calendarFeed'
import { createWallpaperLink, loadWallpaperLinks, revokeWallpaper, setWallpaperStyle, wallpaperUrl } from '../../services/wallpaperFeed'
import { useAuthStore } from '../../stores/auth'
import { useNotificationStore } from '../../stores/notification'
import { useTripStore } from '../../stores/trip'
import { useTripListStore } from '../../stores/tripList'
import type { WallpaperStyle } from '../../utils/wallpaper'
import ConfirmModal from '../ConfirmModal.vue'

const props = defineProps<{ look: WallpaperStyle; size: { w: number; h: number } }>()
const store = useTripStore(), auth = useAuthStore(), notify = useNotificationStore(), list = useTripListStore()
const dialog = useConfirmModal()
const iphone = deviceKind() === 'iphone'
const open = ref(false), busy = ref(false), error = ref(''), broken = ref(false)
const url = computed(() => wallpaperUrl())
const cloudless = computed(() => !list.trips.find(t => t.id === list.activeTripId)?.cloud)

/** 預覽那張圖要重抓時換一個值 */
const stamp = ref(Date.now())
const refresh = () => { broken.value = false; stamp.value = Date.now() }

async function run(job: () => Promise<void>): Promise<boolean> {
  if (busy.value) return false
  busy.value = true
  error.value = ''
  try { await job(); return true } catch (e) { error.value = e instanceof Error ? e.message : '連不上，請再試一次'; return false } finally { busy.value = false }
}
async function create(renew: boolean) {
  if (!await run(() => createWallpaperLink({ style: props.look, ...props.size, renew }))) return
  refresh()
  if (renew) notify.add('已換成新網址，舊的不能用了', 'success')
}
watch(open, on => { if (on && auth.user && url.value) { refresh(); void loadWallpaperLinks().catch(() => {}) } })
watch(() => props.look, async look => {
  if (!url.value || !auth.user) return
  error.value = ''
  try { await setWallpaperStyle(look); refresh() } catch (e) { error.value = `款式沒有換成功：${e instanceof Error ? e.message : '連不上，請再試一次'}` }
})

async function copy() {
  try { await navigator.clipboard.writeText(url.value); notify.add('網址已複製', 'success') } catch { notify.add('瀏覽器不讓 App 複製，請再試一次', 'error') }
}
</script>

<style scoped>
.btn { width: 100%; min-height: 48px; padding: 0 16px; border-radius: 14px; display: flex; align-items: center; justify-content: center; gap: 8px; font-size: 15px; font-weight: 800; background: #E6B422; color: #2E2C29; }
.btn:disabled { opacity: .5; }
.link { min-height: 44px; font-weight: 700; color: #8A6A00; text-decoration: underline; text-underline-offset: 2px; }
</style>
