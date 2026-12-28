<template>
  <!-- 小書的一頁，固定 297 × 420（4 = 1mm）。只放字和圖，沒有按鈕 -->
  <div v-if="page === 'cover'" class="pg cover">
    <div class="back" v-html="art.back"></div>
    <div class="plate"><strong :style="{ fontSize: titleSize }">{{ book.title }}</strong>{{ book.range }}<br>{{ me.name }}的口袋書<template v-if="volume">{{ volume }}</template></div>
    <div class="doll" v-html="art.doll"></div>
  </div>

  <div v-else-if="page === 'back'" class="pg last">
    <p class="big">行程有改？<br>掃這裡打開 App</p>
    <div class="qr" v-html="qr"></div>
    <p v-if="book.stays[0]" class="lost">撿到這本的話，請交給<br>{{ book.stays[0].name }}</p>
    <div class="sit" v-html="SIT"></div>
  </div>

  <div v-else class="pg">
    <template v-if="dayPage">
      <section v-for="b in dayPage.blocks" :key="b.index" class="day" :class="{ dense: dayPage.dense }">
        <h4><i>{{ b.date }}{{ b.week ? ` ${b.week}` : '' }}</i>第 {{ b.index + 1 }} 天</h4>
        <ul>
          <li v-for="(s, i) in b.stops" :key="i"><span>{{ s.time }}</span><b>{{ s.title }}</b><u></u></li>
          <li v-if="!b.stops.length"><span></span><b>還沒排，隨便走走</b></li>
          <li v-if="b.more"><span></span><b>還有 {{ b.more }} 站，看 App</b></li>
        </ul>
      </section>
    </template>

    <template v-else-if="page === 'help'">
      <h4>手機沒電時看這頁</h4>
      <div class="sos"><div class="amb"><strong class="num">{{ sos?.ambulance || '＿＿＿' }}</strong>救護車</div><div class="pol"><strong class="num">{{ sos?.police || '＿＿＿' }}</strong>警察</div></div>
      <div class="say"><span>給司機看：請載我到這裡</span><b :lang="book.dest.language">{{ book.taxi }}</b>
        <p v-for="s in book.stays" :key="s.name" class="addr" :lang="book.dest.language"><span class="nm">{{ s.name }}</span><small v-if="s.addr">{{ s.addr }}</small></p>
        <p v-if="!book.stays.length" class="fill"></p>
      </div>
      <div v-for="s in book.words.help.slice(book.stays.length > 1 ? 1 : 0)" :key="s.local" class="say"><span v-if="s.zh">{{ s.zh }}</span><b :lang="book.dest.language">{{ s.local }}</b></div>
      <p class="own"><span>血型</span><i></i><span>過敏</span><i class="wide"></i></p>
      <p class="own"><span>緊急聯絡人</span><i class="wide"></i></p>
    </template>

    <template v-else-if="page === 'bingo'">
      <h4>旅途賓果</h4>
      <p class="s">看到、做到就打叉。先連成一線的人，今天不用拿行李。</p>
      <div class="bingo"><div v-for="(t, i) in bingo" :key="i" :class="{ free: t === null }">{{ t ?? '阿琵送你一格' }}</div></div>
    </template>

    <template v-else-if="page === 'mission'">
      <h4>祕密任務</h4>
      <p class="s">{{ book.people.length > 1 ? `只有${me.name}的這本有寫。做到了先別說，回程再公布。` : '做到一個就打勾，三個都完成請自己吃甜點。' }}</p>
      <div v-for="t in missions" :key="t" class="task">{{ t }}<u></u></div>
      <div class="foot" v-html="CHEER"></div>
    </template>

    <template v-else-if="page === 'say'">
      <h4>指給店員看</h4>
      <div v-for="s in book.food" :key="s.local" class="say"><span v-if="s.zh">{{ s.zh }}</span><b :lang="book.dest.language">{{ s.local }}</b></div>
    </template>

    <template v-else-if="page === 'diet'">
      <h4>不能吃的</h4>
      <!-- 飲食卡只有自己的；印在旅伴的書裡會害人點錯，所以留空給他寫 -->
      <template v-if="!me.mine"><p class="s">{{ me.name }}自己寫</p><div v-for="i in 5" :key="i" class="line"></div></template>
      <template v-for="lv in (['allergy', 'avoid'] as const)" :key="lv">
        <div v-if="me.mine && book.diet[lv].length" class="food" :class="lv">
          <b :lang="book.dietLang">{{ book.dietText[lv] }}</b>
          <div :class="{ two: book.diet.allergy.length + book.diet.avoid.length > 8 }"><p v-for="f in book.diet[lv]" :key="f.id"><strong :lang="book.dietLang">{{ f[book.dietLang] }}</strong>{{ f[book.dietLang] === f.zh ? '' : f.zh }}</p></div>
        </div>
      </template>
      <div class="say"><span>這道菜裡有嗎？高湯和醬料也算。</span><b :lang="book.dietLang">{{ book.dietText.ask }}<br>{{ book.dietText.also }}</b></div>
    </template>

    <template v-else-if="page === 'stamp'">
      <h4>蓋章的地方</h4>
      <p class="s">車站、景點的紀念章蓋這裡</p>
      <div class="stamps"><div v-for="i in 4" :key="i">{{ book.stamps[i - 1] }}</div></div>
    </template>

    <template v-else-if="page === 'color'"><h4>幫阿琵上色</h4><div class="line-art one" v-html="art.doll"></div></template>

    <template v-else-if="page === 'gift'">
      <h4>買給誰</h4>
      <div class="gift head"><span>送誰</span><span>買什麼</span><span>買了</span></div>
      <div v-for="i in 9" :key="i" class="gift"><i></i><i></i><u></u></div>
    </template>

    <template v-else-if="page === 'list'">
      <h4>還沒準備的</h4>
      <ul class="pack"><li v-for="(t, i) in book.list.slice(0, 15)" :key="i"><u></u><b>{{ t }}</b></li></ul>
      <p v-if="book.list.length > 15" class="s">還有 {{ book.list.length - 15 }} 樣，看 App</p>
    </template>

    <template v-else-if="page === 'note'">
      <h4>今天最好笑的事</h4>
      <div v-for="(d, i) in book.dateNames.slice(0, 8)" :key="i" class="line"><span>{{ dateText(d) }}</span></div>
      <div class="gap"></div>
    </template>

    <MadePage v-else-if="made" :page="made" />

    <div v-else class="dots"></div>
    <span class="no" :class="no % 2 ? 'r' : 'l'">{{ no || '' }}</span>
  </div>
</template>

<script setup lang="ts">
import { computed, inject } from 'vue'
import { AP_CHEER, AP_SITTING } from '../mascot/apei'
import { bingoCard, EMERGENCY, isMade, missionsOf, type InnerPage } from '../../utils/booklet'
import { dateText } from '../../utils/dayLabel'
import { coverBack, dollArt, poseArt } from './bookArt'
import MadePage from './MadePage.vue'
import { BOOK } from './useBook'

const props = withDefaults(defineProps<{ page: 'cover' | 'back' | InnerPage; who: number; no?: number; volume?: string; qr?: string }>(), { no: 0 })
const book = inject(BOOK)!
const SIT = poseArt(AP_SITTING), CHEER = poseArt(AP_CHEER)
const me = computed(() => book.value.people[props.who] || book.value.people[0] || { id: '', name: '我', outfit: {}, bg: 'sky', mine: true })
const dayPage = computed(() => (props.page.startsWith('day:') ? book.value.dayPages[Number(props.page.slice(4))] : undefined))
const made = computed(() => (isMade(props.page) ? book.value.made.find(p => p.id === props.page)?.cur?.page : undefined))
const art = computed(() => ({ back: props.page === 'cover' ? coverBack(me.value.bg) : '', doll: props.page === 'cover' || props.page === 'color' ? dollArt(me.value.outfit) : '' }))
const sos = computed(() => EMERGENCY[book.value.dest.id])
const bingo = computed(() => (props.page === 'bingo' ? bingoCard(book.value.pool, `${book.value.seed}:${me.value.id}`) : []))
const missions = computed(() => (props.page === 'mission' ? missionsOf(book.value.people, props.who, book.value.seed) : []))
const titleSize = computed(() => { const n = Array.from(book.value.title).reduce((s, c) => s + (c.charCodeAt(0) < 256 ? 0.55 : 1), 0); return `${n <= 9 ? 26 : n <= 18 ? 21 : 16}px` })
</script>

<style scoped>
.pg { width: 297px; height: 420px; padding: 22px 22px 16px; background: #FFFEFA; color: #2E2C29; position: relative; overflow: hidden; display: flex; flex-direction: column; font-size: 12px; line-height: 1.35; text-align: left; font-weight: 500; }
h4 { margin: 0 0 6px; font-size: 18px; line-height: 1.2; font-weight: 900; }
.s { font-size: 11.5px; color: #5F5A51; }
.no { position: absolute; bottom: 9px; font-size: 11px; color: #7A7468; } .no.l { left: 18px; } .no.r { right: 18px; }
u { text-decoration: none; display: block; width: 12px; height: 12px; border: 1.2px solid #2E2C29; border-radius: 2px; }
.day { border-top: 2px solid #2E2C29; padding-top: 5px; margin-bottom: 7px; }
.day h4 { font-size: 13px; line-height: 20px; margin: 0; height: 22px; } .day h4 i { font-style: normal; background: #2E2C29; color: #fff; border-radius: 4px; padding: 1px 6px; margin-right: 7px; }
.day li { display: grid; grid-template-columns: 38px minmax(0, 1fr) 14px; gap: 4px; align-items: center; height: 22px; } .dense li { height: 18px; }
.day li span { font-variant-numeric: tabular-nums; color: #5F5A51; } .day li b, .pack b { font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.say { border-bottom: 1px solid #DAD3C1; padding: 6px 0; } .say span { display: block; font-size: 11.5px; color: #5F5A51; } .say > b { display: block; font-size: 14.5px; line-height: 1.35; }
.addr { font-size: 13px; font-weight: 700; margin-top: 3px; line-height: 1.3; } .addr { display: grid; } .addr small { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-size: 11px; font-weight: 500; } .fill { height: 24px; border-bottom: 1px solid #2E2C29; }
.say .addr .nm { font-size: 13px; color: inherit; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.two { display: grid; grid-template-columns: 1fr 1fr; gap: 0 8px; } .two strong { font-size: 12px; margin-right: 4px; } .two p { font-size: 10.5px; line-height: 1.25; margin-top: 3px; }
.sos { flex-shrink: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin: 9px 0 4px; } .sos div { border-radius: 8px; padding: 6px 10px; display: flex; align-items: baseline; gap: 6px; } .sos .num { font-size: 22px; font-weight: 900; line-height: 1.2; } .amb { background: #F9DEDC; } .pol { background: #DEE9F2; }
.own { display: flex; align-items: end; gap: 6px; height: 25px; } .own i { flex: 1; border-bottom: 1px solid #8A8478; } .own i.wide { flex: 3; }
.bingo { margin-top: 8px; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); grid-auto-rows: 68px; border: 1.5px solid #2E2C29; } .bingo div { border: 0.75px solid #2E2C29; display: grid; place-items: center; text-align: center; padding: 2px 3px; font-size: 11.5px; line-height: 1.25; overflow: hidden; overflow-wrap: anywhere; } .bingo .free { background: #F7DFA0; }
.task { border: 1.5px dashed #8A8478; border-radius: 8px; padding: 10px 12px; margin-top: 10px; font-size: 13.5px; display: grid; grid-template-columns: minmax(0, 1fr) 14px; gap: 8px; align-items: center; }
.foot { margin: auto auto 0; } .foot :deep(svg) { height: 88px; width: 92px; display: block; }
.stamps { flex: 1; display: grid; grid-template-columns: 1fr 1fr; place-items: center; } .stamps div { width: 118px; height: 118px; padding: 12px; border: 1.5px dashed #8A8478; border-radius: 50%; display: grid; place-items: center; text-align: center; color: #7A7468; line-height: 1.3; }
.one { flex: 1; min-height: 0; display: grid; place-items: center; } .one :deep(svg) { width: 246px; height: 310px; }
.gift { display: grid; grid-template-columns: 1fr 1fr 34px; gap: 8px; height: 35px; } .gift i { border-bottom: 1px solid #A39C8C; } .gift u { align-self: end; justify-self: center; } .gift.head { height: auto; color: #5F5A51; }
.pack li { display: grid; grid-template-columns: 14px minmax(0, 1fr); gap: 8px; align-items: center; height: 21px; }
.line { flex: 1; border-bottom: 1px solid #A39C8C; color: #5F5A51; font-size: 11.5px; padding-top: 3px; } .gap { height: 16px; }
.food { border-radius: 8px; padding: 8px 12px; margin-top: 4px; margin-bottom: 6px; } .food.allergy { background: #F9DEDC; } .food.avoid { background: #F6EFDF; } .food > b { font-size: 15px; font-weight: 900; } .food strong { font-size: 13.5px; margin-right: 6px; }
.dots { position: absolute; inset: 20px 20px 28px; background: radial-gradient(#BDB6A5 0.9px, transparent 1.1px) 0 0 / 16px 16px; }
.cover { padding: 0; } .back :deep(svg) { position: absolute; inset: 0; width: 100%; height: 100%; }
.plate { position: absolute; left: 20px; right: 20px; top: 22px; background: #FFFEFA; border-radius: 4px; padding: 12px 14px; font-size: 13px; line-height: 1.5; } .plate strong { display: block; font-weight: 900; line-height: 1.2; margin-bottom: 4px; overflow-wrap: anywhere; }
.doll { position: absolute; left: 0; right: 0; bottom: 20px; display: grid; justify-items: center; } .doll :deep(svg) { height: 186px; width: auto; max-width: 250px; }
.last { background: #F3E3B4; align-items: center; text-align: center; } .big { font-size: 17px; font-weight: 700; margin-top: 18px; } .qr { width: 128px; height: 128px; margin-top: 14px; padding: 10px; background: #fff; } .qr :deep(svg) { width: 108px; height: 108px; display: block; } .lost { margin-top: 14px; font-size: 12.5px; } .sit { margin-top: auto; margin-bottom: -10px; } .sit :deep(svg) { height: 114px; width: 119px; display: block; }
</style>
