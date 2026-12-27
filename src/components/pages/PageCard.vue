<template>
  <article class="rounded-2xl bg-white ring-1 ring-[#EDE6D3]" :data-test="`page-card-${page.id}`">
    <div class="flex items-center gap-3 p-3">
      <span class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-lg text-[#2E2C29]" :class="page.cur && !page.on ? 'opacity-50' : ''" :style="{ background: page.color }"><font-awesome-icon :icon="`fa-solid fa-${page.icon}`" /></span>
      <div class="min-w-0 flex-1">
        <h3 class="truncate font-bold text-jp-dark">{{ page.name }}</h3>
        <p class="truncate text-xs text-[#6E695F]">{{ status }}</p>
      </div>
      <RouterLink v-if="page.draft" :to="`/pages/${page.id}/draft`" class="btn bg-[#E6B422] text-[#2E2C29]" data-test="page-see-draft">看草稿</RouterLink>
      <RouterLink v-else-if="page.on" :to="`/pages/${page.id}`" class="btn bg-[#2E2C29] text-white" data-test="page-open">打開</RouterLink>
      <button v-else type="button" class="btn bg-[#2E2C29] text-white" data-test="page-on" @click="run(() => changePage(page.id, { on: true }), '放回選單了')">啟用</button>
      <button v-if="page.cur" type="button" class="-mr-1 h-11 w-9 shrink-0 text-[#6E695F]" :aria-expanded="open" :aria-label="`管理「${page.name}」`" data-test="page-manage" @click="open = !open"><font-awesome-icon :icon="open ? 'fa-solid fa-chevron-up' : 'fa-solid fa-chevron-down'" /></button>
    </div>

    <div v-if="open && page.cur" class="space-y-5 border-t border-[#EDE6D3] bg-[#FDFBF5] p-3 rounded-b-2xl">
      <div class="grid grid-cols-2 gap-2">
        <RouterLink :to="{ path: '/pages', query: { make: page.id } }" class="act" data-test="page-edit">請 Claude 改</RouterLink>
        <button v-if="page.on" type="button" class="act" data-test="page-off" @click="run(() => changePage(page.id, { on: false }), '停用了，內容和紀錄都還在')">停用</button>
      </div>
      <PageShare :page="page" />
      <PageLinkShare :page="page" />
      <section v-if="page.cur.needs.length">
        <h4 class="mb-2 text-sm font-bold text-jp-dark">它可以看</h4>
        <PageConsent :model-value="page.allow" :needs="page.cur.needs" @update:model-value="allow => run(() => changePage(page.id, { allow }))" />
      </section>
      <section>
        <PageLook v-model="look" />
        <button v-if="changed" type="button" class="mt-2 h-11 w-full rounded-xl bg-[#2E2C29] text-sm font-bold text-white" data-test="page-look-save" @click="run(() => changePage(page.id, look), '改好了')">存起來</button>
      </section>
      <section v-if="page.old.length">
        <h4 class="mb-1 text-sm font-bold text-jp-dark">以前的版本</h4>
        <div v-for="v in page.old" :key="v.hash" class="flex min-h-11 items-center justify-between gap-2 text-sm text-[#6E695F]">
          <span>{{ day(v.at) }} 做的</span>
          <button type="button" class="h-11 px-2 font-bold text-[#8A6A00]" data-test="page-restore" @click="run(() => restoreVersion(page.id, v.hash), '換回這一版了，剛才那版也還留著')">換回這一版</button>
        </div>
      </section>
      <div class="grid grid-cols-2 gap-2">
        <button type="button" class="act text-[#C2363B]" data-test="page-clear" @click="emit('ask', '清除紀錄', `「${page.name}」自己記的東西會清空，例如勾過的項目。頁面還在。`, () => run(() => clearPageData(page.id), '清空了'))">清除紀錄</button>
        <button type="button" class="act text-[#C2363B]" data-test="page-remove" @click="emit('ask', '刪除頁面', `「${page.name}」和它記的東西都會刪掉，不能復原。${linkOf(page.id) ? '給朋友的連結也會失效。' : ''}`, () => run(remove, '刪掉了'))">刪除</button>
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import PageConsent from './PageConsent.vue'
import PageLook from './PageLook.vue'
import PageLinkShare from './PageLinkShare.vue'
import PageShare from './PageShare.vue'
import { shareOfMine } from '../../services/pageShares'
import { linkOf, stopLink } from '../../services/pageLinks'
import { changePage, clearPageData, removePage, restoreVersion, type MyPage } from '../../services/myPages'
import { dropFromMenu } from '../../services/menu'
import { useNotificationStore } from '../../stores/notification'
import { useTripStore } from '../../stores/trip'

const props = defineProps<{ page: MyPage }>()
const emit = defineEmits<{ ask: [title: string, text: string, yes: () => void] }>()
const notify = useNotificationStore(), trip = useTripStore()
const open = ref(false)
const lookOf = () => ({ name: props.page.name, icon: props.page.icon, color: props.page.color })
const look = ref(lookOf())
watch(() => JSON.stringify(lookOf()), () => { look.value = lookOf() })
const changed = computed(() => JSON.stringify(look.value) !== JSON.stringify(lookOf()) && !!look.value.name.trim())

const day = (iso: string) => { const d = new Date(iso); return `${d.getMonth() + 1}/${d.getDate()}` }
const status = computed(() => props.page.draft ? (props.page.cur ? '有新版本，看過再換' : '草稿，看過再啟用') : props.page.on ? props.page.joined?.trip === trip.id ? '和這趟的旅伴一起記' : shareOfMine(props.page.id) ? '分享給這趟的旅伴了' : props.page.cur?.desc || '使用中' : '停用中，選單上看不到')
async function remove() {
  const id = props.page.id, link = linkOf(id)
  // 先收回連結：頁面刪掉後就沒有地方可以收回了
  if (link) await stopLink(link)
  await removePage(id)
  dropFromMenu(id)
}
async function run(fn: () => Promise<unknown>, done = '') {
  try { await fn(); if (done) notify.add(done, 'success', 3000) } catch (e) { notify.add((e as Error).message, 'error', 4000) }
}
</script>

<style scoped>
.btn { height: 44px; flex-shrink: 0; display: inline-flex; align-items: center; border-radius: 12px; padding: 0 16px; font-size: 14px; font-weight: 700; }
.act { min-height: 44px; display: flex; align-items: center; justify-content: center; border-radius: 12px; background: #fff; border: 1px solid #E6DDC8; font-size: 14px; font-weight: 700; }
</style>
