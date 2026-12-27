<template>
  <!-- 愚人節影片：假裝改版成 RPG（按了才能出聲）→ 影片 → 說明是開玩笑 → 回 App。4 月 1 日打開時出現一次，連點版本號 10 次也會出現 -->
  <div ref="root" class="fools fixed inset-0" :style="{ zIndex }" role="dialog" aria-modal="true" aria-label="Easy Trip 特別影片"
    tabindex="-1" data-test="fools-film" @keydown.esc="skip">
    <img v-if="step !== 'film'" class="fools-bg" :src="`${dir}${kind}.jpg`" alt="" />

    <div v-if="step === 'cover'" class="fools-box">
      <p class="fools-tag">系統公告</p>
      <h2>Easy Trip 全新改版</h2>
      <p>從今天起，旅行就是一場 RPG。<br />阿琵和夥伴已經在等你了。</p>
      <button ref="mainBtn" type="button" class="fools-go" data-test="fools-go" @click="start(false)">開始冒險</button>
      <div class="fools-alt">
        <button type="button" data-test="fools-quiet" @click="start(true)"><font-awesome-icon icon="fa-solid fa-volume-xmark" />靜音看</button>
        <button type="button" data-test="fools-close" @click="close">直接進 App</button>
      </div>
    </div>

    <template v-if="step !== 'end'">
      <!-- 按下去的當下就要呼叫 play，瀏覽器才准出聲，所以影片在封面時就先放著 -->
      <video v-show="step === 'film'" ref="video" class="fools-video" :src="src" :muted="muted" playsinline preload="metadata"
        disablepictureinpicture data-test="fools-video" @click="toggle" @ended="end" @error="onError"
        @waiting="waiting = true" @playing="waiting = false; paused = false" @pause="paused = true"></video>
    </template>
    <div v-if="step === 'film'" class="fools-tools">
      <button type="button" :aria-label="muted ? '打開聲音' : '靜音'" data-test="fools-mute" @click="muted = !muted"><font-awesome-icon :icon="muted ? 'fa-solid fa-volume-xmark' : 'fa-solid fa-volume-high'" /></button>
      <button type="button" data-test="fools-skip" @click="skip">略過</button>
    </div>
    <p v-if="step === 'film' && waiting" class="fools-wait" role="status">載入中…</p>
    <button v-else-if="step === 'film' && paused" type="button" class="fools-play" aria-label="繼續播放" @click="toggle"><font-awesome-icon icon="fa-solid fa-play" /></button>

    <div v-if="step === 'end'" class="fools-box" data-test="fools-end">
      <p class="fools-tag">{{ egg ? '隱藏彩蛋' : '4 月 1 日' }}</p>
      <h2>{{ egg ? '被你找到了！' : '愚人節快樂！' }}</h2>
      <p>App 沒有改版，<br />你的行程都好好的。</p>
      <p class="fools-note">「使用說明」多了這支影片的介紹</p>
      <button ref="mainBtn" type="button" class="fools-go" data-test="fools-back" @click="close">回到 App</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue'
import { useDynamicZIndex } from '../../composables/useZIndex'
import '@fontsource/huninn/400.css'

/** egg：從彩蛋打開的，不一定是愚人節，結尾換一句話 */
defineProps<{ egg?: boolean }>()
/** started：按了任何一個按鈕，今年就不再出現 */
const emit = defineEmits<{ close: []; started: [] }>()
const { zIndex } = useDynamicZIndex(ref(true))

const dir = `${import.meta.env.BASE_URL}fools/`
// 打開時的畫面方向決定播哪一支；播到一半轉手機不換，免得從頭來
const kind = window.innerHeight > window.innerWidth ? 'portrait' : 'landscape'
const src = `${dir}${kind}.mp4`

const step = ref<'cover' | 'film' | 'end'>('cover')
const root = ref<HTMLElement | null>(null)
const video = ref<HTMLVideoElement | null>(null)
const mainBtn = ref<HTMLButtonElement | null>(null)
const muted = ref(false)
const waiting = ref(false)
const paused = ref(false)

function play() {
  // 被中斷或瀏覽器不准播：露出播放鍵，讓人自己按
  void video.value?.play()?.catch(() => { waiting.value = false; paused.value = true })
}

function start(quiet: boolean) {
  const v = video.value
  if (!v) return
  emit('started')
  muted.value = quiet
  v.muted = quiet
  waiting.value = true
  step.value = 'film'
  play()
  root.value?.focus()
}

function toggle() {
  if (video.value?.paused) play()
  else video.value?.pause()
}

function end() {
  step.value = 'end'
  void nextTick(() => mainBtn.value?.focus())
}

/** 略過也要看到「App 沒有改版」，不然會以為是真的 */
function skip() {
  if (step.value === 'film') end()
  else close()
}

/** 影片拿不到：封面時先不管，按了才說明是開玩笑 */
function onError() {
  if (step.value === 'film') end()
}

function close() {
  emit('started')
  emit('close')
}

onMounted(() => mainBtn.value?.focus())
</script>

<style scoped>
.fools { font-family: Huninn, "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", sans-serif; background: #0E1230; color: #FFFDF6; outline: none; user-select: none; -webkit-user-select: none; }
.fools-bg, .fools-video { position: absolute; inset: 0; width: 100%; height: 100%; }
.fools-bg { object-fit: cover; }
.fools-video { object-fit: contain; }
.fools button { cursor: pointer; }
.fools button:focus-visible { outline: 3px solid #FFE08A; outline-offset: 3px; }

/* RPG 對話框 */
.fools-box { position: absolute; left: 50%; top: 42%; transform: translate(-50%, -50%); width: min(88vw, 400px); padding: 28px 22px 20px; text-align: center; font-size: 17px; line-height: 1.6; background: linear-gradient(#1D2A5E, #10173A); border: 3px solid #E9C877; box-shadow: 0 0 0 3px #10173A, 0 12px 36px rgba(0, 0, 0, .45); }
.fools-box h2 { margin: 4px 0 10px; font-size: 27px; line-height: 1.3; color: #FFE9B0; }
.fools-tag { font-size: 14px; color: #E9C877; letter-spacing: .1em; }
.fools-note { margin-top: 8px; font-size: 14px; color: #E9C877; }
.fools-go { width: 100%; min-height: 50px; margin-top: 20px; font-size: 19px; background: #E9C877; color: #10173A; }
.fools-alt { display: flex; justify-content: center; gap: 8px; margin-top: 8px; }
.fools-alt button { display: inline-flex; align-items: center; gap: .4em; min-height: 44px; padding: 0 14px; font-size: 16px; }

.fools-tools { position: absolute; right: max(10px, env(safe-area-inset-right)); top: max(10px, env(safe-area-inset-top)); display: flex; gap: 8px; }
.fools-tools button { min-width: 44px; height: 44px; padding: 0 12px; font-size: 16px; background: rgba(16, 23, 58, .6); border-radius: 22px; }
.fools-wait { position: absolute; left: 0; right: 0; top: 50%; text-align: center; text-shadow: 0 1px 4px #000; pointer-events: none; }
.fools-play { position: absolute; left: 50%; top: 50%; width: 72px; height: 72px; margin: -36px 0 0 -36px; border-radius: 50%; font-size: 26px; background: rgba(16, 23, 58, .7); }

/* 手機橫放：高度不夠，縮緊一點 */
@media (max-height: 420px) {
  .fools-box { top: 50%; padding: 14px 20px 10px; font-size: 15px; }
  .fools-box h2 { margin: 0 0 4px; font-size: 22px; }
  .fools-go { min-height: 44px; margin-top: 10px; }
}
</style>
