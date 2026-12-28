<template>
  <!-- 玩完劇本殺、偵探任務，當場拿到的海報或票根 -->
  <section v-if="film || ticket" class="night rounded-[18px] p-4 text-center" data-test="award-card">
    <h2 class="text-xl font-black">{{ film ? film.ok === 2 ? '滿分！拿到手繪版海報' : '拿到一張電影海報' : '拿到一張票根' }}</h2>
    <button type="button" class="block mt-3 mx-auto w-full" :class="film ? 'max-w-[250px] ring-4 ring-[#FFF9EA]' : 'max-w-[460px]'" :aria-label="film ? '放大海報' : '放大票根'" data-test="award-open" @click="big = true"><AwardArt :film="film" :ticket="ticket" /></button>
    <p class="mt-3 text-[15px] text-balance">{{ secret.kind === 'demo' ? '點一下放大，可以存成圖片。試玩的不會收進圖鑑。' : '點一下放大，可以存成圖片。之後在「旅行護照 → 圖鑑 → 海報」都看得到。' }}</p>
    <AwardSheet v-if="big" :film="film" :ticket="ticket" @close="big = false" />
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { actual } from '../../../services/actual'
import { cityName, secret } from '../../../services/secret'
import { useTripStore } from '../../../stores/trip'
import { stopNames } from '../../../utils/collection'
import type { SecretDay } from '../../../utils/secret'
import { filmOf, ticketOf } from '../../../utils/secretAward'
import AwardArt from './AwardArt.vue'
import AwardSheet from './AwardSheet.vue'

const props = defineProps<{ day: SecretDay }>()
const store = useTripStore(), big = ref(false), city = computed(() => cityName(store.settings.destination?.city))
const film = computed(() => filmOf(props.day, { days: Object.values(secret.days), city: city.value, stops: dates => stopNames({ days: store.days, startDate: store.startDate, actual: actual.stops }, dates) }) || undefined)
const ticket = computed(() => ticketOf(props.day, city.value) || undefined)
</script>
