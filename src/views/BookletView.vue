<template>
  <div class="print-scroll h-full flex flex-col bg-[#FDFCF6] text-[#2E2C29]" data-test="booklet-view">
    <header class="no-print shrink-0 px-4 md:px-8 pt-1 md:pt-[max(22px,env(safe-area-inset-top))] pb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
      <button type="button" class="hidden md:grid w-11 h-11 -ml-2 rounded-full place-items-center text-[#6E695F]" aria-label="返回" @click="goBack"><font-awesome-icon icon="fa-solid fa-chevron-left" /></button>
      <div class="hidden md:block flex-1 min-w-0 -ml-3">
        <div class="flex items-center gap-2.5"><h1 class="text-2xl font-black leading-tight">口袋書</h1><ScopeMark kind="me" /></div>
        <p class="text-sm text-[#6E695F]">出發前印一本，手機沒電也能玩</p>
      </div>
      <div class="w-full sm:w-auto grid grid-cols-2 gap-1 rounded-2xl bg-[#F3ECDA] p-1" role="group" aria-label="印哪一種">
        <button v-for="k in KINDS" :key="k.id" type="button" class="h-11 px-4 rounded-xl text-sm font-bold whitespace-nowrap" :class="kind === k.id ? 'bg-white shadow-sm' : 'text-[#6E695F]'" :aria-pressed="kind === k.id" :data-test="`book-kind-${k.id}`" @click="kind = k.id">{{ k.name }}</button>
      </div>
    </header>
    <PocketBook v-if="kind === 'pocket'" />
    <A4Booklet v-else />
  </div>
</template>

<script setup lang="ts">
import ScopeMark from '../components/scope/ScopeMark.vue'
import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import A4Booklet from '../components/booklet/A4Booklet.vue'
import PocketBook from '../components/booklet/PocketBook.vue'
import { useTripStore } from '../stores/trip'
import { useTripListStore } from '../stores/tripList'

const KINDS = [{ id: 'pocket', name: '折成小書' }, { id: 'a4', name: 'A4 大本' }] as const
const kind = ref<'pocket' | 'a4'>('pocket')
const router = useRouter(), route = useRoute()
const store = useTripStore(), trips = useTripListStore()
// Claude 給的連結（?draft=…&trip=…）指到別趟行程時直接切過去；只切一次，之後使用者自己換行程不會被拉回來
let jumped = false
watch(() => trips.trips.find(t => t.id === route.query.trip)?.id, id => {
  if (!id || jumped) return
  jumped = true
  if (id === store.id) return
  trips.setActiveTrip(id)
  store.loadData(id)
}, { immediate: true })
// 看 App 自己的上一頁：history.length 會把別的網站也算進去，按返回就離開 App 了
const goBack = () => (window.history.state?.back ? router.back() : router.push('/today'))
</script>
