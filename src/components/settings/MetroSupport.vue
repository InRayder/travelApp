<template>
  <section class="space-y-2" aria-labelledby="metro-support-label">
    <h4 id="metro-support-label" class="text-xs font-bold text-gray-500" data-setting="metro">地圖上看得到的捷運和鐵路</h4>
    <div class="rounded-xl border border-gray-200 divide-y divide-gray-100 text-xs text-gray-600 leading-relaxed">
      <div class="p-3 space-y-2.5">
        <p><b class="text-jp-dark">彩色路網</b>：分得出每條線，行程要搭的那段會沿著軌道加粗。</p>
        <div v-for="c in cities" :key="c.id" data-test="metro-city">
          <p class="font-bold text-jp-dark">{{ c.name }}<span class="font-normal text-gray-500">（{{ c.country }}）</span></p>
          <ul class="flex flex-wrap gap-1.5 mt-1">
            <li v-for="l in c.lines" :key="l.code" class="flex items-center gap-1.5 pl-2 pr-2.5 py-0.5 rounded-full border border-gray-200 bg-white text-jp-dark">
              <span class="w-2.5 h-2.5 rounded-full" :style="{ background: l.color }" aria-hidden="true"></span>{{ l.name }}<span class="text-gray-500">{{ l.stations.length }} 站</span>
            </li>
          </ul>
        </div>
      </div>
      <p class="p-3"><b class="text-jp-dark">其他城市的捷運</b>：放大地圖看得到路線和車站，全部同一個藍色；要搭的那段是直線虛線。</p>
      <p class="p-3"><b class="text-jp-dark">JR、高鐵等鐵路</b>：還沒有彩色路線，地圖上是淡淡的灰線；要搭的那段是直線虛線。</p>
    </div>
    <p class="text-[11px] text-gray-500">地圖樣式選「OSM 標準」時，其他城市看的是它原本的樣子。</p>
  </section>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { METRO_CITIES } from '../../data/metro'
import { loadMetro, type MetroLine } from '../../utils/metro'

/** 直接讀地圖用的那份資料，加了城市這裡就會跟著出現 */
const cities = ref<{ id: string; name: string; country: string; lines: MetroLine[] }[]>(METRO_CITIES.map(({ id, name, country }) => ({ id, name, country, lines: [] })))
onMounted(() => METRO_CITIES.forEach(async (c, i) => { cities.value[i].lines = await loadMetro(c) }))
</script>
