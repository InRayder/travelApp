<template>
  <!-- 填 Visit Japan Web：官方網站不能從外面帶入資料，所以照它的順序排好，一格一格複製 -->
  <div class="h-full overflow-y-auto bg-[#FDFCF6] text-[#33312D]" data-test="vjw-view">
    <div class="max-w-[640px] mx-auto px-4 pt-1 md:pt-[max(28px,env(safe-area-inset-top))] pb-36">
      <h1 class="max-md:hidden text-[28px] font-black">入境日本</h1>
      <p class="text-[15px] leading-relaxed text-[#55504A]">行程裡有的，都照 Visit Japan Web 的格式整理好了。打開官方網站，照順序一格一格複製過去。</p>
      <p v-if="store.destination.id !== 'jp'" class="mt-3 rounded-xl bg-[#FBE3DD] p-3 text-[15px]" data-test="vjw-not-jp">這趟的目的地是{{ store.destination.country }}。Visit Japan Web 只有去日本才要填。</p>

      <template v-else>
        <a :href="VJW_URL" target="_blank" rel="noopener" class="mt-3 h-14 rounded-2xl bg-[#E6B422] text-[#2E2C29] text-[17px] font-black flex items-center justify-center gap-2" data-test="vjw-open"><font-awesome-icon icon="fa-solid fa-arrow-up-right-from-square" class="text-sm" />打開 Visit Japan Web</a>
        <p class="mt-2 text-[13px] leading-relaxed text-[#6E695F]">第一次用要先註冊，再用相機掃護照，官方網站會自己讀。阿琵出發不會問、也不會存你的護照資料。</p>

        <section class="mt-5 rounded-[20px] bg-white border border-[#EEE8D8] px-4 py-3.5">
          <h2 class="text-lg font-black">1. 新增入境預定</h2>
          <ul class="mt-1">
            <CopyRow id="title" label="旅行名稱" :value="store.title" />
            <CopyRow id="date" label="抵達日本預定日" :value="slash" hint="跨日的航班，看一下是不是抵達那天" />
            <CopyRow id="airline" label="航空公司名稱" :value="arrival.airline" :show="`${arrival.airline} ${arrival.airlineName}`" hint="貼上代碼後，從清單選" />
            <CopyRow id="number" label="航班號" :value="arrival.number" :hint="arrival.found ? '只填數字' : '搭哪一班寫進行程的航班，這裡就會有'" />
          </ul>
        </section>

        <section class="mt-4 rounded-[20px] bg-white border border-[#EEE8D8] px-4 py-3.5" data-test="vjw-stay">
          <div class="flex items-center gap-2"><h2 class="flex-1 text-lg font-black">2. 在日本的聯絡處</h2><ScopeMark v-if="stay" :kind="shared ? 'all' : 'me'" /></div>
          <p class="text-[13px] text-[#6E695F]">填第一晚住的地方。後面的入境審查和海關申報可能會再問，回來這裡複製。</p>

          <p v-if="!stay" class="mt-3 text-[15px]" data-test="vjw-no-stay">行程裡還沒有住宿。<RouterLink to="/" class="inline-flex min-h-11 items-center font-bold underline">到行程加一站住宿</RouterLink></p>
          <template v-else-if="entry && !editing">
            <ul class="mt-1">
              <CopyRow id="zip" label="郵遞區號" :value="entry.zip" hint="貼上後用郵遞區號自動輸入，都道府縣和市區町村就會填好" />
              <CopyRow id="addr" label="町字、番地" :value="entry.addr" />
              <CopyRow id="hotel" label="住宿處、飯店名稱" :value="entry.name" />
              <CopyRow id="tel" label="在日本國內可連絡的電話號碼" :value="entry.tel" />
            </ul>
            <button type="button" class="mt-1 -mb-1 h-11 font-bold text-sm underline" data-test="vjw-edit" @click="edit">改住宿資料</button>
          </template>

          <form v-else class="mt-3" data-test="vjw-form" @submit.prevent="save">
            <p class="text-[15px]">「{{ plainTitle(stay.event.title) }}」的英文地址補一次就好。訂房確認信上通常都有。</p>
            <div class="mt-3 grid grid-cols-2 gap-2">
              <a :href="googleUrl" target="_blank" rel="noopener" class="h-12 rounded-2xl bg-[#F3ECDA] font-bold text-[15px] flex items-center justify-center gap-2" data-test="vjw-google"><font-awesome-icon icon="fa-solid fa-map-location-dot" />到 Google 地圖找</a>
              <button type="button" class="h-12 rounded-2xl bg-[#F3ECDA] font-bold flex items-center justify-center gap-2 disabled:opacity-60" :disabled="finding" data-test="vjw-find" @click="find"><font-awesome-icon :icon="finding ? 'fa-solid fa-spinner' : 'fa-solid fa-magnifying-glass'" :spin="finding" />{{ finding ? '找找看…' : '幫我找' }}</button>
            </div>
            <p class="mt-2 text-[13px] text-[#6E695F]">在 Google 地圖複製地址和電話，整段貼到下面就好。地址是中文或日文時，把 Google 地圖的語言換成英文。</p>
            <p v-if="hint" class="mt-2 text-sm font-bold text-[#7A5A00]" role="status" data-test="vjw-hint">{{ hint }}</p>
            <label class="lab" for="vjw-in-addr">地址（英文，整段貼上也可以）</label>
            <input id="vjw-in-addr" v-model="form.addr" class="inp" maxlength="160" placeholder="HAKATAEKIMAE 1-2-3" autocomplete="off" data-test="vjw-in-addr" @change="fromAddr" />
            <label class="lab" for="vjw-in-zip">郵遞區號</label>
            <input id="vjw-in-zip" v-model="form.zip" class="inp" maxlength="10" inputmode="numeric" placeholder="8120011" autocomplete="off" data-test="vjw-in-zip" />
            <label class="lab" for="vjw-in-name">飯店名稱（英文）</label>
            <input id="vjw-in-name" v-model="form.name" class="inp" maxlength="80" autocomplete="off" data-test="vjw-in-name" />
            <label class="lab" for="vjw-in-tel">飯店電話</label>
            <input id="vjw-in-tel" v-model="form.tel" class="inp" maxlength="24" type="tel" placeholder="+81 92-123-4567" autocomplete="off" data-test="vjw-in-tel" />
            <p v-if="tried && issue" class="mt-3 text-sm font-bold text-[#B5473A]" role="alert" data-test="vjw-issue">{{ issue }}</p>
            <button type="submit" class="mt-4 w-full h-12 rounded-2xl bg-[#2E2C29] text-white font-black" data-test="vjw-save">存起來</button>
            <p class="mt-2 text-[13px] text-[#6E695F]">{{ shared ? '會存在行程裡，旅伴填的時候也能用。' : '你不能改這趟行程，所以只存在這台裝置。' }}國名、城市、大小寫和電話格式會自動整理。</p>
            <button v-if="editing" type="button" class="h-11 font-bold text-sm underline" @click="editing = false">不改了</button>
          </form>
        </section>

        <section class="mt-4 rounded-[20px] bg-white border border-[#EEE8D8] px-4 py-3.5">
          <h2 class="text-lg font-black">3. 入境審查</h2>
          <label class="lab" for="vjw-in-city">你住的城市（英文）</label>
          <input id="vjw-in-city" :value="vjwMine.city" class="inp" maxlength="40" placeholder="TAIPEI" autocomplete="off" data-test="vjw-in-city" @change="saveCity" />
          <p class="mt-1 text-[13px]" :class="cityBad ? 'font-bold text-[#B5473A]' : 'text-[#6E695F]'">{{ cityBad ? '要用英文，例如 TAIPEI' : '填一次就記得，只存在這台裝置。' }}</p>
          <ul class="mt-1">
            <CopyRow v-if="vjwMine.city && !cityBad" id="city" label="現住址的城市名" :value="vjwMine.city" hint="國家名會先帶入你的國籍，住在別的國家再改" />
            <CopyRow id="purpose" label="入境目的" value="觀光" pick hint="不是去玩的，選符合的那一項" />
            <CopyRow id="flight" label="抵達航班號" :value="flight" hint="通常已經帶好，對一下就好" />
            <CopyRow id="length" label="預定停留期間" :value="arrival.nights ? String(arrival.nights) : ''" :show="`0 年 0 月 ${arrival.nights} 日`" hint="抵達和離開那天都算" />
          </ul>
        </section>

        <section class="mt-4 rounded-[20px] bg-white border border-[#EEE8D8] px-4 py-3.5">
          <h2 class="text-lg font-black">4. 海關申報</h2>
          <ul class="mt-1">
            <CopyRow id="customs-date" label="入國日" :value="slash" />
            <CopyRow id="customs-flight" label="搭乘航班名" :value="flight" />
            <CopyRow id="from" label="出發地" :value="arrival.from" hint="打字找，清單沒有就直接輸入" />
          </ul>
        </section>

        <section class="mt-4 rounded-[20px] bg-[#FFF6DC] border border-[#EBD9A0] px-4 py-3.5" data-test="vjw-self">
          <h2 class="text-lg font-black">這些要你自己答</h2>
          <p class="mt-1 text-[15px] leading-relaxed">職業，還有入境審查、海關申報的是非題，請看清楚官方的題目，照實回答。App 不會先幫你選。</p>
          <p class="mt-2 text-[15px] leading-relaxed">會問有沒有被遣返或拒絕入境、犯罪紀錄，以及有沒有帶違禁品、大量現金、要申報或另外寄送的東西。肉類製品和水果很多不能帶，不確定就先查日本海關。</p>
        </section>

        <p class="mt-4 text-[13px] leading-relaxed text-[#6E695F]">同行的朋友要用自己的帳號填；一起登錄只限家人。送出後會拿到 QR Code，先截圖存著。官方網站改版時，欄位名稱和順序可能不一樣，以官方網站為準。</p>
        <button v-if="task && !task.checked" type="button" class="mt-3 w-full h-12 rounded-2xl bg-white border border-[#E4DCC6] font-bold" data-test="vjw-done" @click="finish"><font-awesome-icon icon="fa-solid fa-check" class="mr-2" />填好了，清單打勾</button>
        <p v-else-if="task" class="mt-3 text-center font-bold text-[#2F6B3A]" data-test="vjw-checked">清單已經打勾了</p>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import ScopeMark from '../components/scope/ScopeMark.vue'
import CopyRow from '../components/vjw/CopyRow.vue'
import { taskOf, VJW_URL } from '../data/countdownTasks'
import { findEntry } from '../services/placeSearch'
import { saveVjw, stayKey, vjwMine } from '../services/visitJapan'
import { useNotificationStore } from '../stores/notification'
import { useTripStore } from '../stores/trip'
import { englishMapUrl } from '../utils/mapLink'
import { plainTitle } from '../utils/showCards'
import { arrivalOf, cleanEntry, emptyEntry, entryIssue, firstStay, isLatin, latin, tidyAddr } from '../utils/visitJapan'

const store = useTripStore(), notify = useNotificationStore()
const arrival = computed(() => arrivalOf(store.days, store.startDate))
const slash = computed(() => arrival.value.date.replace(/-/g, '/'))
const flight = computed(() => arrival.value.airline + arrival.value.number)

// ---- 住宿：能改行程的存在行程裡，旅伴一起用；不能改的存在自己的裝置 ----
const stay = computed(() => firstStay(store.days, arrival.value.date))
const googleUrl = computed(() => stay.value ? englishMapUrl(stay.value.event) : '')
const shared = computed(() => store.canEditTrip && !!stay.value?.event.id)
const entry = computed(() => stay.value ? stay.value.event.entry || vjwMine.value.stays[stayKey(stay.value.event)] || null : null)
const editing = ref(false), tried = ref(false), finding = ref(false), hint = ref('')
const form = reactive(emptyEntry())
const issue = computed(() => entryIssue(form))
let abort: AbortController | null = null
function reset() {
  abort?.abort()
  editing.value = tried.value = finding.value = false
  hint.value = ''
  Object.assign(form, entry.value || emptyEntry())
}
watch(() => [store.id, stay.value && stayKey(stay.value.event)].join(), reset, { immediate: true })
onBeforeUnmount(() => abort?.abort())
function edit() { reset(); editing.value = true }
function fromAddr() {
  const s = tidyAddr(form.addr)
  form.addr = s.addr
  form.zip ||= s.zip
}
async function find() {
  const e = stay.value?.event, mine = abort = new AbortController()
  if (!e) return
  finding.value = true
  hint.value = ''
  try {
    const hit = await findEntry(e.local?.name || plainTitle(e.title), { near: e.lat != null && e.lng != null ? { lat: e.lat, lng: e.lng } : null, signal: mine.signal })
    if (mine.signal.aborted) return
    if (!hit) { hint.value = '找不到，請從訂房確認信複製'; return }
    // 自己填好的不蓋掉
    for (const k of ['zip', 'addr', 'name', 'tel'] as const) form[k] ||= hit.entry[k]
    hint.value = hit.sure ? '找到了，門牌要自己補。其他的也跟訂房確認信對一下' : '地圖上沒有這家，先填附近的町名，其他請照訂房確認信填'
  } catch { if (!mine.signal.aborted) hint.value = '現在查不到，可以自己填' }
  finally { if (abort === mine) finding.value = false }
}
function save() {
  fromAddr()
  tried.value = true
  const s = stay.value
  if (!s || issue.value) return
  const next = cleanEntry(form)
  if (shared.value) store.updateEvent(s.day, s.event.id!, { entry: next })
  else if (!saveVjw({ stays: { ...vjwMine.value.stays, [stayKey(s.event)]: next } })) notify.add('這台裝置存不了，這次還是能用', 'error')
  editing.value = tried.value = false
}

const cityBad = computed(() => !!vjwMine.value.city && !isLatin(vjwMine.value.city))
const saveCity = (e: globalThis.Event) => { saveVjw({ city: latin((e.target as HTMLInputElement).value) }) }

// ---- 清單裡的那一項 ----
const task = computed(() => {
  for (const c of store.checklists) { const i = c.items.find(x => taskOf(x.text)?.id === 'vjw'); if (i) return { list: c.id, id: i.id, checked: i.checked } }
  return null
})
const finish = () => { if (task.value) store.toggleChecklistItem(task.value.list, task.value.id) }
</script>

<style scoped>
.lab { display: block; margin-top: 12px; font-size: 14px; font-weight: 700; }
.inp { margin-top: 4px; width: 100%; height: 48px; padding: 0 16px; border-radius: 16px; border: 1px solid #D8CFBA; background: #fff; font-size: 16px; }
</style>
