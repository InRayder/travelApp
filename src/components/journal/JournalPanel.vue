<template>
  <!-- 手札的工具：手機在下面，寬螢幕在右邊 -->
  <div class="jp" :class="{ 'is-layer': ui.tool === 'layer' }" data-test="journal-panel">
    <div v-if="sel" class="jp-act no-scrollbar" data-test="journal-actions">
      <button v-if="sel.lk" type="button" class="jp-btn" @click="desk.toggleLock()">解鎖</button>
      <button v-for="m in MOVES" :key="m.id" type="button" class="jp-btn" :data-test="`journal-raise-${m.id}`" @click="desk.raise(m.id)">{{ m.label }}</button>
      <template v-if="!sel.lk">
        <button type="button" class="jp-btn" data-test="journal-center-x" @click="desk.center('x')">左右置中</button>
        <button type="button" class="jp-btn" data-test="journal-center-y" @click="desk.center('y')">上下置中</button>
        <button type="button" class="jp-btn" data-test="journal-copy" @click="desk.duplicate()">複製</button>
        <button v-if="sel.r" type="button" class="jp-btn" @click="desk.patch({ r: 0 })">轉正</button>
        <button v-if="sel.w || sel.h" type="button" class="jp-btn" @click="desk.resetShape()">還原形狀</button>
        <button type="button" class="jp-btn" @click="desk.toggleLock()">鎖住</button>
        <button type="button" class="jp-btn text-[#B5302A]" data-test="journal-delete" @click="desk.remove()">刪除</button>
      </template>
    </div>

    <div v-else-if="ui.group.length" class="jp-act no-scrollbar" data-test="journal-group-actions">
      <span class="self-center text-sm font-bold">選了 {{ ui.group.length }} 樣</span>
      <button type="button" class="jp-btn" data-test="journal-group-copy" @click="desk.copyGroup()">複製</button>
      <button type="button" class="jp-btn" data-test="journal-group-bigger" @click="desk.scaleGroup(1.15)">放大</button>
      <button type="button" class="jp-btn" @click="desk.scaleGroup(1 / 1.15)">縮小</button>
      <button type="button" class="jp-btn text-[#B5302A]" data-test="journal-group-delete" @click="desk.removeGroup()">刪除</button>
    </div>

    <div ref="optsEl" class="jp-opts" :class="{ 'with-act': sel || ui.group.length }">
      <JournalLayers v-if="ui.tool === 'layer'" :desk="desk" :fileUrl="fileUrl" />

      <!-- 照片 -->
      <template v-else-if="ui.tool === 'photo'">
        <template v-if="sel?.t === 'photo'">
          <div class="jp-row no-scrollbar" role="group" aria-label="相框">
            <button v-for="f in FRAMES" :key="f.id" type="button" class="jp-chip" :aria-pressed="sel.frame === f.id" @click="desk.patch({ frame: f.id })">{{ f.label }}</button>
          </div>
          <input v-if="sel.frame === 'pola'" :value="sel.cap" type="text" maxlength="14" class="jp-input" aria-label="照片下面的字" placeholder="照片下面寫一句" data-test="journal-caption" @input="typed('cap', $event)" @change="desk.commit()" />
        </template>
        <div class="jp-row no-scrollbar">
          <label class="jp-btn jp-main cursor-pointer" :class="{ 'opacity-60': busy }">{{ busy ? '放進來…' : '加我的照片' }}<input type="file" accept="image/*" multiple class="sr-only" :disabled="busy" data-test="journal-photo-file" @change="onFiles" /></label>
          <button v-for="p in mats.photos" :key="p.key" type="button" class="jp-thumb" :disabled="busy" :aria-label="`貼上${p.mine ? '我' : p.by}日記裡的照片`" data-test="journal-diary-photo" @click="emit('photo', p.url)">
            <img :src="p.url" alt="" class="w-full h-full object-cover" /><i v-if="fresh(p.key)" class="jp-new">新</i>
          </button>
        </div>
        <p v-if="!mats.photos.length" class="jp-note">{{ whole ? '日記裡的照片會列在這裡。' : '這天寫一分鐘日記時放的照片，會列在這裡。' }}</p>
      </template>

      <!-- 文字 -->
      <template v-else-if="ui.tool === 'text'">
        <template v-if="sel?.t === 'text'">
          <textarea ref="textEl" :value="sel.text" class="jp-input" rows="2" maxlength="600" aria-label="文字內容" data-test="journal-text" @input="typed('text', $event)" @change="desk.commit()"></textarea>
          <div class="jp-row no-scrollbar" role="group" aria-label="字型">
            <button v-for="f in JOURNAL_FONTS" :key="f.id" type="button" class="jp-chip" :aria-pressed="sel.font === f.id" :style="{ fontFamily: f.css, fontWeight: f.weight, fontSize: '19px' }" @click="desk.patch({ font: f.id })">{{ f.label }}</button>
          </div>
          <div class="jp-row no-scrollbar">
            <ColorDots :colors="TEXT_COLORS" :value="sel.color" @pick="desk.patch({ color: $event })" />
            <input type="range" min="20" max="110" :value="sel.size" class="jp-range" aria-label="字的大小" @input="desk.patch({ size: Number(val($event)) }, true)" @change="desk.commit()" />
          </div>
          <div class="jp-row no-scrollbar" role="group" aria-label="底">
            <button v-for="b in BACKS" :key="b.id" type="button" class="jp-chip" :aria-pressed="sel.bg === b.id" @click="desk.patch({ bg: b.id })">{{ b.label }}</button>
          </div>
        </template>
        <template v-else>
          <div class="jp-row no-scrollbar">
            <button type="button" class="jp-btn jp-main" data-test="journal-add-text" @click="write({ size: 40 })">寫一段字</button>
            <button type="button" class="jp-btn" @click="write({ size: 40, bg: 'note' })">貼一張便條</button>
            <button type="button" class="jp-btn" @click="write({ size: 72, font: 'pen' }, '標題')">加標題</button>
          </div>
          <div v-if="mats.notes.length || mats.places.length" class="jp-row no-scrollbar" role="group" aria-label="這天的日記和地點">
            <button v-for="m in mats.notes" :key="m.key" type="button" class="jp-chip" data-test="journal-note" @click="desk.add(m.draft)"><font-awesome-icon icon="fa-solid fa-feather" class="mr-1 text-xs" /><span class="max-w-[9em] truncate">{{ m.label }}</span><i v-if="fresh(m.key)" class="jp-new">新</i></button>
            <button v-for="m in mats.places" :key="m.key" type="button" class="jp-chip" data-test="journal-place" @click="desk.add(m.draft)"><font-awesome-icon icon="fa-solid fa-location-dot" class="mr-1 text-xs" />{{ m.label }}<i v-if="fresh(m.key)" class="jp-new">新</i></button>
          </div>
          <p class="jp-note">想用自己的筆跡，選「畫筆」直接寫在紙上。</p>
        </template>
      </template>

      <!-- 畫筆 -->
      <template v-else-if="ui.tool === 'pen'">
        <div class="jp-row no-scrollbar" role="group" aria-label="拿什麼">
          <button type="button" class="jp-chip" :aria-pressed="drawing" data-test="journal-hold-pen" @click="desk.setPen({ mode: lastPen })"><font-awesome-icon icon="fa-solid fa-pen" class="mr-1.5 text-sm" />筆</button>
          <button type="button" class="jp-chip" :aria-pressed="ui.pen.mode === 'erase'" data-test="journal-pen-erase" @click="desk.setPen({ mode: 'erase' })"><font-awesome-icon icon="fa-solid fa-eraser" class="mr-1.5 text-sm" />橡皮擦</button>
          <button type="button" class="jp-chip" :aria-pressed="ui.pen.mode === 'lasso'" data-test="journal-pen-lasso" @click="desk.setPen({ mode: 'lasso' })"><font-awesome-icon icon="fa-solid fa-draw-polygon" class="mr-1.5 text-sm" />套索</button>
          <button type="button" class="jp-chip" :aria-pressed="ui.ruler" data-test="journal-ruler" @click="desk.setRuler(!ui.ruler)"><font-awesome-icon icon="fa-solid fa-ruler" class="mr-1.5 text-sm" />尺</button>
        </div>
        <template v-if="ui.pen.mode === 'erase'">
          <div class="jp-row no-scrollbar" role="group" aria-label="橡皮擦怎麼擦">
            <button v-for="r in RUBS" :key="r.id" type="button" class="jp-chip" :aria-pressed="ui.pen.erase === r.id" :data-test="`journal-erase-${r.id}`" @click="desk.setPen({ erase: r.id })">{{ r.label }}</button>
            <input v-if="ui.pen.erase === 'part'" type="range" min="10" max="90" :value="ui.pen.rub" class="jp-range" aria-label="橡皮擦的大小" @input="desk.setPen({ rub: Number(val($event)) })" />
          </div>
          <p class="jp-note">{{ ui.pen.erase === 'part' ? '只擦掉碰到的地方，剩下的留著。' : '碰到的那一筆會整筆擦掉。' }}只擦筆跡，不會擦到照片和貼紙。</p>
        </template>
        <template v-else-if="ui.pen.mode === 'lasso'">
          <template v-if="ui.group.length">
            <div class="jp-row no-scrollbar"><ColorDots :colors="PEN_COLORS" value="" @pick="desk.colorGroup($event)" /></div>
            <div v-if="ui.group.length > 1" class="jp-row no-scrollbar" role="group" aria-label="排整齊">
              <button v-for="a in ALIGNS" :key="a.id" type="button" class="jp-chip" :data-test="`journal-align-${a.id}`" @click="desk.alignGroup(a.id)">{{ a.label }}</button>
            </div>
          </template>
          <p class="jp-note">{{ ui.group.length ? '按住框裡面拖曳就能一起搬。點框外面取消。' : '在紙上圈起來，可以一次搬動、放大、換色、複製或刪掉。筆跡、照片、貼紙都能圈，鎖住的不會選到。' }}</p>
        </template>
        <template v-else>
          <div class="jp-row no-scrollbar" role="group" aria-label="哪一種筆">
            <button v-for="p in PENS" :key="p.id" type="button" class="jp-pen" :aria-pressed="ui.pen.mode === p.id" :data-test="`journal-pen-${p.id}`" @click="desk.setPen({ mode: p.id })">
              <!-- eslint-disable-next-line vue/no-v-html -- App 自己畫的筆跡 -->
              <span v-if="p.id === 'tape'" class="jp-pen-tape" :class="`jn-tape${ui.pen.tape}`"></span><svg v-else viewBox="0 0 64 24" width="64" height="24" aria-hidden="true" v-html="previews[p.id]"></svg>{{ p.label }}
            </button>
          </div>
          <div v-if="ui.pen.mode === 'trail'" class="jp-row no-scrollbar" role="group" aria-label="圖案">
            <button v-for="p in PATTERNS" :key="p.id" type="button" class="jp-chip" :aria-pressed="ui.pen.pat === p.id" :data-test="`journal-pat-${p.id}`" @click="desk.setPen({ pat: p.id })">{{ p.label }}</button>
          </div>
          <div v-if="ui.pen.mode === 'tape'" class="jp-row no-scrollbar" role="group" aria-label="紙膠帶">
            <button v-for="n in TAPE_COUNT" :key="n" type="button" class="jp-thumb flex items-center" :aria-label="`紙膠帶 ${n}`" :aria-pressed="ui.pen.tape === n - 1" @click="desk.setPen({ tape: n - 1 })"><span class="block w-full h-6" :class="`jn-tape${n - 1}`"></span></button>
          </div>
          <div v-else class="jp-row no-scrollbar">
            <input v-if="ui.pen.mode !== 'hl'" type="range" min="2" max="26" :value="ui.pen.size" class="jp-range" aria-label="筆的粗細" @input="desk.setPen({ size: Number(val($event)) })" />
            <template v-if="ui.pen.mode !== 'rainbow'">
              <ColorDots :colors="PEN_COLORS" :value="ui.pen.color" @pick="desk.setPen({ color: $event })" />
              <label class="jp-color jp-any" :class="{ on: !PEN_COLORS.includes(ui.pen.color) }" :style="{ '--c': ui.pen.color }"><input type="color" :value="ui.pen.color" class="sr-only" aria-label="自己選顏色" data-test="journal-any-color" @input="desk.setPen({ color: val($event) })" /></label>
            </template>
          </div>
        </template>
        <div class="jp-row no-scrollbar" role="group" aria-label="輔助">
          <template v-if="drawing">
            <button type="button" class="jp-chip" :aria-pressed="ui.pen.hold" data-test="journal-hold" @click="desk.setPen({ hold: !ui.pen.hold })">停住變直</button>
            <button type="button" class="jp-chip" :aria-pressed="ui.pen.steady" data-test="journal-steady" @click="desk.setPen({ steady: !ui.pen.steady })">防手抖</button>
          </template>
          <button type="button" class="jp-chip" :aria-pressed="!!ui.pen.only" data-test="journal-pen-only" @click="desk.setPen({ only: !ui.pen.only })">只用觸控筆畫</button>
          <button type="button" class="jp-chip" :aria-pressed="ui.aid.grid" data-test="journal-grid" @click="desk.setAid({ grid: !ui.aid.grid })">貼齊格點</button>
        </div>
        <p v-if="drawing" class="jp-note">{{ PEN_NOTES[ui.pen.mode] || '用手指、滑鼠或觸控筆都可以寫。' }}{{ ui.pen.hold && ui.pen.mode !== 'tape' ? '畫完先別放開，停一下就變成整齊的直線、圓形或方形，再拉一拉可以調整。' : '' }}</p>
      </template>

      <!-- 印章 -->
      <template v-else-if="ui.tool === 'stamp'">
        <div class="jp-row no-scrollbar">
          <ColorDots v-if="sel?.t === 'stamp'" :colors="INK_COLORS" :value="sel.ink" @pick="desk.patch({ ink: $event })" />
          <button type="button" class="jp-chip" :aria-pressed="ui.stampAlways" data-test="journal-stamp-always" @click="ui.stampAlways = !ui.stampAlways">連續蓋：{{ ui.stampAlways ? '開' : '關' }}</button>
          <button type="button" class="jp-btn" data-test="journal-make-stamp" @click="emit('makeStamp')"><font-awesome-icon icon="fa-solid fa-plus" class="mr-1" />用照片做一顆</button>
        </div>
        <div v-if="stamps.length" class="jp-row no-scrollbar">
          <button v-for="s in stamps" :key="s.id" type="button" class="jp-thumb p-1" :aria-label="`${s.name || '沒有名字'}印章`" :aria-pressed="armed === s.id" data-test="journal-stamp" @click="emit('stamp', s)"><img :src="s.image" alt="" class="w-full h-full object-contain" /></button>
        </div>
        <p class="jp-note">{{ stamps.length ? '選一顆，再點紙上要蓋的位置。' : '印章盒還是空的。選一張塔、城或鳥居的照片，就能做成印章。' }}</p>
      </template>

      <!-- 阿琵 -->
      <template v-else-if="ui.tool === 'ap'">
        <div class="jp-row no-scrollbar">
          <button v-for="l in apLooks" :key="l.id" type="button" class="jp-ap" :aria-pressed="sel?.t === 'ap' && outfitKey(lookOf(sel)) === outfitKey(l.on)" data-test="journal-ap" @click="sel?.t === 'ap' ? desk.patch({ on: l.on, name: l.name }) : desk.add({ t: 'ap', on: l.on, name: l.name })"><span class="jp-thumb p-1.5"><JournalThumb :item="sample({ t: 'ap', on: l.on })" :fileUrl="fileUrl" /></span><span class="block truncate">{{ l.name || '現在穿的' }}</span></button>
        </div>
        <p class="jp-note">{{ sel?.t === 'ap' ? '點其他套，直接幫這隻換裝。' : looks.length ? '衣櫃裡存好的穿搭都在這裡。' : '在衣櫃存幾套穿搭，這裡就能選。' }}<RouterLink to="/wardrobe" class="ml-1 inline-block py-2 font-bold underline" data-test="journal-wardrobe">打開衣櫃</RouterLink></p>
      </template>

      <!-- 地圖 -->
      <template v-else-if="ui.tool === 'map'">
        <div v-if="sel?.t === 'map'" class="jp-row no-scrollbar" role="group" aria-label="地圖樣式">
          <button v-for="l in LOOKS" :key="l.id" type="button" class="jp-chip" :aria-pressed="sel.look === l.id" @click="desk.patch({ look: l.id })">{{ l.label }}</button>
        </div>
        <div v-if="routes.length" class="jp-row no-scrollbar">
          <button v-for="m in routes" :key="m.key" type="button" class="jp-chip" data-test="journal-route" @click="desk.add({ ...m.draft, r: -2 })">{{ m.label }}<i v-if="fresh(m.key)" class="jp-new">新</i></button>
        </div>
        <p class="jp-note">{{ routes.length ? '用行程裡的站自動畫，只表示去了哪裡，不是實際走的路。' : '行程的站有地點座標，這裡就會有路線地圖。' }}</p>
      </template>

      <!-- 貼紙 -->
      <template v-else-if="ui.tool === 'icon'">
        <div v-if="mats.tickets.length" class="jp-row no-scrollbar" role="group" aria-label="車票">
          <button v-for="m in mats.tickets" :key="m.key" type="button" class="jp-chip" data-test="journal-ticket" @click="desk.add({ ...m.draft, r: -3 })"><font-awesome-icon icon="fa-solid fa-ticket" class="mr-1 text-xs" />{{ m.label }}<i v-if="fresh(m.key)" class="jp-new">新</i></button>
        </div>
        <div v-if="stickers.length" class="jp-row no-scrollbar" role="group" aria-label="收集到的貼紙">
          <span class="text-sm font-bold">收集到的</span>
          <button v-for="s in stickers" :key="s.key" type="button" class="jp-thumb p-1" :aria-label="`${stickerLabel(s.id, s.name)}收集貼紙，${s.name}`" data-test="journal-badge" @click="desk.add({ t: 'badge', art: s.id, name: s.name, date: s.date, lv: s.lv, r: -4 })"><StickerArt :info="s" /><i v-if="fresh(`badge:${s.key}`)" class="jp-new">新</i></button>
        </div>
        <div class="jp-row no-scrollbar">
          <button v-for="n in TAPE_COUNT" :key="n" type="button" class="jp-thumb flex items-center" :aria-label="`紙膠帶 ${n}`" data-test="journal-tape" @click="desk.add({ t: 'tape', art: n - 1, r: -6 })"><span class="block w-full h-6" :class="`jn-tape${n - 1}`"></span></button>
          <button v-for="a in ICON_ARTS" :key="a.k" type="button" class="jp-thumb p-1" :aria-label="`${a.name}貼紙`" data-test="journal-icon" @click="desk.add({ t: 'icon', art: a.k })"><JournalThumb :item="sample({ t: 'icon', art: a.k })" :fileUrl="fileUrl" /></button>
        </div>
      </template>

      <!-- 紙張 -->
      <template v-else-if="ui.tool === 'paper'">
        <div class="jp-row no-scrollbar" role="group" aria-label="紙張">
          <button v-for="p in page.cover ? COVERS : PAPERS" :key="p.id" type="button" class="jp-chip" :aria-pressed="page.paper === p.id" :data-test="`journal-paper-${p.id}`" @click="desk.setPaper(p.id)">{{ p.label }}</button>
        </div>
        <template v-if="!page.cover">
          <input :value="page.name" type="text" maxlength="16" class="jp-input" aria-label="這一頁的名字" placeholder="這一頁的名字" data-test="journal-page-name" @input="desk.renamePage(val($event), true)" @change="desk.commit()" />
          <div class="jp-row no-scrollbar">
            <button type="button" class="jp-btn jp-main" :disabled="busy" data-test="journal-auto" @click="emit('auto')">自動排這一頁</button>
            <button type="button" class="jp-btn" :disabled="ui.cur < 2" @click="desk.movePage(-1)">往前移</button>
            <button type="button" class="jp-btn" :disabled="ui.cur >= count - 1" @click="desk.movePage(1)">往後移</button>
            <button type="button" class="jp-btn" :disabled="!page.items.length" data-test="journal-clear" @click="clear">清空這頁</button>
            <button type="button" class="jp-btn text-[#B5302A]" :disabled="count < 3" data-test="journal-remove-page" @click="removePage">刪掉這頁</button>
          </div>
          <p class="jp-note">自動排版不用 AI：挑這天的照片、日記、路線排好，再自己改。不喜歡可以按復原。</p>
        </template>
        <button v-if="missing" type="button" class="jp-btn self-start" data-test="journal-fill-days" @click="emit('fillDays')">補上行程裡少的 {{ missing }} 天</button>
      </template>

      <label v-if="hasFuture && ['photo', 'text', 'map', 'icon'].includes(ui.tool) && !sel" class="flex items-center gap-2 min-h-11 text-sm">
        <input type="checkbox" class="w-5 h-5 accent-[#2E2C29]" :checked="showAll" data-test="journal-show-all" @change="emit('update:showAll', ($event.target as HTMLInputElement).checked)" />還沒到的行程也列出來
      </label>
    </div>

    <nav class="jp-nav" data-tour="journal" :style="{ '--tabs': TOOLS.length }" aria-label="手札工具">
      <button v-for="t in TOOLS" :key="t.id" type="button" class="jp-tab" :aria-pressed="ui.tool === t.id" :data-test="`journal-tool-${t.id}`" @click="desk.setTool(t.id)">
        <span class="relative"><font-awesome-icon :icon="t.icon" class="text-lg" /><i v-if="dots.has(t.id)" class="jp-dot" aria-label="有新的"></i></span>{{ t.label }}
      </button>
    </nav>
  </div>
</template>

<script setup lang="ts">
import { computed, h, nextTick, ref, watch, type FunctionalComponent } from 'vue'
import { RouterLink } from 'vue-router'
import { ICON_ARTS } from '../../data/placeIcons'
import {
  COLOR_NAMES, COVERS, INK_COLORS, isDark, JOURNAL_FONTS, PAPERS, PEN_COLORS, TAPE_COUNT, TEXT_COLORS, text,
  type InkBrush, type InkPattern, type DayMaterials, type ItemOf, type JournalDraft, type JournalItem, type Material,
} from '../../utils/journal'
import { stickerLabel, type Sticker } from '../../utils/collection'
import StickerArt from '../collect/StickerArt.vue'
import type { Stamp } from '../../services/stampBox'
import { shapesBody } from '../../utils/journalDraw'
import { inkShapes, polyPath } from '../../utils/journalInk'
import type { AlignTo } from '../../utils/journalSnap'
import type { JournalDesk, JournalTool, LayerMove, PenMode } from './desk'
import { looks, wearing } from '../../services/wardrobe'
import { lookOf, outfitKey } from '../../utils/wardrobe'
import JournalLayers from './JournalLayers.vue'
import JournalThumb from './JournalThumb.vue'

const props = defineProps<{
  desk: JournalDesk; fileUrl: (id: string) => string; mats: DayMaterials; tripRoute: Material | null; stamps: Stamp[]; stickers: Sticker[]
  /** 這一頁不是某一天（封面、自己加的），素材列整趟的 */
  whole: boolean
  fresh: (key: string) => boolean; dots: Set<JournalTool>; armed: string; busy: boolean; hasFuture: boolean; showAll: boolean; missing: number
}>()
const emit = defineEmits<{
  (e: 'files', f: File[]): void; (e: 'photo', url: string): void; (e: 'stamp', s: Stamp): void; (e: 'makeStamp'): void; (e: 'auto'): void
  (e: 'fillDays'): void; (e: 'update:showAll', v: boolean): void
}>()

const TOOLS: { id: JournalTool; label: string; icon: string }[] = [
  { id: 'photo', label: '照片', icon: 'fa-solid fa-image' }, { id: 'text', label: '文字', icon: 'fa-solid fa-font' }, { id: 'pen', label: '畫筆', icon: 'fa-solid fa-pen' }, { id: 'stamp', label: '印章', icon: 'fa-solid fa-stamp' },
  { id: 'ap', label: '阿琵', icon: 'fa-solid fa-crow' }, { id: 'map', label: '地圖', icon: 'fa-solid fa-map' }, { id: 'icon', label: '貼紙', icon: 'fa-solid fa-note-sticky' }, { id: 'paper', label: '紙張', icon: 'fa-solid fa-file-lines' },
]
const MOVES: { id: LayerMove; label: string }[] = [{ id: 'top', label: '最上層' }, { id: 'up', label: '上移' }, { id: 'down', label: '下移' }, { id: 'bottom', label: '最下層' }]
const FRAMES: { id: ItemOf<'photo'>['frame']; label: string }[] = [{ id: 'pola', label: '拍立得' }, { id: 'edge', label: '白邊' }, { id: 'plain', label: '無框' }]
const BACKS: { id: ItemOf<'text'>['bg']; label: string }[] = [{ id: '', label: '沒有底' }, { id: 'note', label: '黃便條' }, { id: 'pink', label: '粉便條' }, { id: 'torn', label: '撕紙' }, { id: 'label', label: '標籤' }]
const LOOKS: { id: ItemOf<'map'>['look']; label: string }[] = [{ id: 'paper', label: '紙地圖' }, { id: 'sketch', label: '手繪線條' }]
const PENS: { id: PenMode; label: string }[] = [
  { id: 'pen', label: '原子筆' }, { id: 'fountain', label: '鋼筆' }, { id: 'pencil', label: '鉛筆' }, { id: 'hl', label: '螢光筆' }, { id: 'trail', label: '圖案' },
  { id: 'rainbow', label: '彩虹' }, { id: 'outline', label: '白邊筆' }, { id: 'dash', label: '虛線' }, { id: 'tape', label: '紙膠帶' },
]
const PATTERNS: { id: InkPattern; label: string }[] = [{ id: 'foot', label: '阿琵腳印' }, { id: 'star', label: '星星' }, { id: 'sakura', label: '櫻花' }, { id: 'heart', label: '愛心' }]
const RUBS = [{ id: 'whole', label: '整筆' }, { id: 'part', label: '部分' }] as const
const ALIGNS: { id: AlignTo; label: string }[] = [{ id: 'left', label: '靠左' }, { id: 'center', label: '左右對中' }, { id: 'right', label: '靠右' }, { id: 'top', label: '靠上' }, { id: 'middle', label: '上下對中' }, { id: 'bottom', label: '靠下' }]
const PEN_NOTES: Partial<Record<PenMode, string>> = {
  fountain: '觸控筆壓得重就粗、輕就細；手指和滑鼠是寫得快就細。', pencil: '觸控筆斜著拿會變寬，可以塗陰影。', trail: '沿著畫的線排一串圖案。', tape: '按住往旁邊拉，要多長就多長。',
}

/** 一排顏色 */
const ColorDots: FunctionalComponent<{ colors: string[]; value: string }, { pick: (c: string) => void }> = (p, { emit: send }) => p.colors.map(c => h('button', {
  type: 'button', class: 'jp-color', style: { '--c': c }, 'aria-label': `${COLOR_NAMES[c] || c}色`, 'aria-pressed': c === p.value, onClick: () => send('pick', c),
}))
ColorDots.props = ['colors', 'value']
ColorDots.emits = ['pick']

const ui = props.desk.ui
const drawing = computed(() => ui.pen.mode !== 'erase' && ui.pen.mode !== 'lasso')
/** 用完橡皮擦按「筆」，回到剛才那一種 */
const lastPen = ref<PenMode>(drawing.value ? ui.pen.mode : 'pen')
watch(() => ui.pen.mode, m => { if (drawing.value) lastPen.value = m })
/** 每種筆畫一小段給人看 */
const WAVE = Array.from({ length: 25 }, (_, i): [number, number] => [6 + i * 52 / 24, 12 + Math.sin(i / 24 * Math.PI * 2) * 6])
const previews = computed(() => Object.fromEntries(PENS.filter(p => p.id !== 'tape').map(p => {
  const b = p.id === 'pen' || p.id === 'hl' ? undefined : p.id as InkBrush, trail = b === 'trail', size = p.id === 'hl' ? 10 : trail ? 1.5 : b === 'fountain' || b === 'pencil' ? 5 : 3.4
  const ws = b === 'fountain' ? { ws: WAVE.map((_, i) => 40 + 110 * Math.sin(i / 24 * Math.PI)) } : {}
  return [p.id, `<g opacity="${p.id === 'hl' ? .5 : 1}">${shapesBody(inkShapes({ color: ui.pen.color, size, b, pat: ui.pen.pat, d: polyPath(trail ? WAVE.map(([x]) => [x, 12]) : WAVE), ...ws }))}</g>`]
})))
// 手札的內容不是響應式的，每次變動 rev 會加一，靠它重新拿一份
const sel = computed(() => { void ui.rev; const i = ui.sel ? props.desk.selected : null; return i ? { ...i } : null })
const page = computed(() => { void ui.rev; void ui.cur; return { ...props.desk.page } })
/** 現在穿的排第一；跟存好的一樣就不重複 */
const apLooks = computed(() => [
  ...(looks.value.some(l => outfitKey(l.on) === outfitKey(wearing.value.on)) ? [] : [{ id: 'now', name: '', on: wearing.value.on }]), ...looks.value,
])
const count = computed(() => { void ui.rev; return props.desk.pages.length })
const routes = computed(() => [...props.mats.routes, ...(props.tripRoute ? [props.tripRoute] : [])])
const sample = (d: JournalDraft) => ({ id: '', x: 0, y: 0, s: 1, r: 0, ...d }) as JournalItem

const val = (e: globalThis.Event) => (e.target as HTMLInputElement).value
const typed = (key: 'text' | 'cap', e: globalThis.Event) => props.desk.patch({ [key]: val(e) }, true)
const textEl = ref<HTMLTextAreaElement | null>(null), optsEl = ref<HTMLElement | null>(null)
async function write(o: Partial<ItemOf<'text'>>, words = '寫點什麼…') {
  props.desk.add(text(words, { ...(!o.bg && isDark(props.desk.page.paper) ? { color: '#FFFFFF' } : {}), ...o }))
  await nextTick()
  textEl.value?.focus()
  textEl.value?.select()
}
function onFiles(e: globalThis.Event) {
  const input = e.target as HTMLInputElement, files = [...(input.files || [])]
  input.value = ''
  if (files.length) emit('files', files)
}
function clear() { props.desk.setItems([]); props.desk.tip('清空了，按復原可以拿回來') }
function removePage() { props.desk.removePage(); props.desk.tip('刪掉了，按復原可以拿回來') }
watch(() => [ui.tool, ui.cur], () => { if (optsEl.value) optsEl.value.scrollTop = 0 })
</script>

<style>
.jp { display: flex; flex-direction: column; min-width: 0; background: #F6F2E7; color: #2E2C29; border-radius: 18px 18px 0 0; overflow: hidden; }
.jp-act { display: flex; gap: 6px; padding: 10px 12px 0; overflow-x: auto; }
.jp-act > * { flex: none; }
.jp-opts { height: 176px; padding: 12px 12px 6px; display: flex; flex-direction: column; gap: 10px; overflow-y: auto; }
.jp-opts.with-act { height: 130px; }
.jp.is-layer .jp-opts { height: 236px; }
.jp.is-layer .jp-opts.with-act { height: 190px; }
.jp-row { display: flex; align-items: center; gap: 8px; overflow-x: auto; flex: none; padding: 3px; margin: -3px; }
.jp-row > * { flex: none; }
.jp-btn, .jp-chip { display: inline-flex; align-items: center; justify-content: center; min-height: 44px; padding: 0 14px; border-radius: 12px; border: 1.5px solid #DDD6C4; background: #fff; font-size: 15px; white-space: nowrap; position: relative; }
.jp-btn:disabled { opacity: .4; }
.jp-chip[aria-pressed='true'] { background: #2E2C29; border-color: #2E2C29; color: #fff; }
.jp-main { background: #2E2C29; border-color: #2E2C29; color: #fff; font-weight: 700; }
.jp-input { width: 100%; flex: none; padding: 9px 12px; border: 1.5px solid #B9B19C; border-radius: 10px; background: #fff; font-size: 16px; resize: none; }
.jp-range { width: 140px; height: 44px; accent-color: #2E2C29; }
.jp-color { width: 40px; height: 40px; border-radius: 50%; background: var(--c); border: 4px solid #fff; box-shadow: 0 0 0 1.5px #CFC7B3; }
.jp-color[aria-pressed='true'] { box-shadow: 0 0 0 3px #2E2C29; }
.jp-any { position: relative; background: conic-gradient(#C23B3B, #E6B422, #2F7D4F, #2B6CB0, #8A4FB0, #C23B3B); cursor: pointer; }
.jp-any.on { box-shadow: 0 0 0 3px #2E2C29; background: var(--c); }
.jp-pen { width: 78px; height: 58px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; border-radius: 12px; border: 1.5px solid #DDD6C4; background: #fff; font-size: 13px; }
.jp-pen[aria-pressed='true'] { border-color: #2E2C29; box-shadow: 0 0 0 2px #2E2C29; font-weight: 700; }
.jp-pen-tape { width: 60px; height: 18px; margin: 3px 0; }
.jp-thumb { position: relative; width: 76px; height: 76px; border-radius: 12px; border: 1.5px solid #DDD6C4; background: #fff; overflow: hidden; }
.jp-ap { width: 76px; font-size: 12px; line-height: 1.5; }
.jp-ap .jp-thumb { display: block; }
.jp-thumb[aria-pressed='true'], .jp-ap[aria-pressed='true'] .jp-thumb { border-color: #2E2C29; box-shadow: 0 0 0 2px #2E2C29; }
.jp-note { font-size: 13px; line-height: 1.5; color: #6B665C; }
.jp-new { position: absolute; right: 3px; top: 3px; padding: 0 5px; border-radius: 9px; background: #C23B3B; color: #fff; font: 700 11px/18px sans-serif; }
.jp-chip .jp-new { position: static; margin-left: 6px; }
.jp-dot { position: absolute; right: -8px; top: -4px; width: 9px; height: 9px; border-radius: 50%; background: #C23B3B; }
.jp-nav { display: grid; grid-template-columns: repeat(var(--tabs), 1fr); padding: 4px 6px calc(6px + env(safe-area-inset-bottom)); border-top: 1.5px solid #DDD6C4; }
.jp-tab { min-height: 52px; border-radius: 12px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; font-size: 12px; color: #6B665C; }
.jp-tab[aria-pressed='true'] { background: #E6B422; color: #2E2C29; font-weight: 700; }
.jp :is(button, input, textarea):focus-visible, .jp label:focus-within { outline: 3px solid #2E7DD1; outline-offset: 1px; }
@media (min-width: 600px) and (max-width: 899px) {
  .jp-opts { height: 210px; padding: 16px 24px 8px; }
  .jp-opts.with-act { height: 160px; }
  .jp-act { padding: 14px 24px 0; }
  .jp-nav { padding-inline: 40px; }
  .jp-tab { font-size: 14px; min-height: 58px; }
  .jp-thumb { width: 92px; height: 92px; }
  .jp-ap { width: 92px; }
}
@media (max-height: 640px) and (max-width: 899px) {
  .jp-opts, .jp.is-layer .jp-opts { height: 128px; }
  .jp-opts.with-act, .jp.is-layer .jp-opts.with-act { height: 82px; }
}
@media (min-width: 900px) {
  .jp { border-radius: 0; height: 100%; }
  .jp-nav { order: -1; grid-template-columns: repeat(4, 1fr); gap: 4px; padding: max(10px, env(safe-area-inset-top)) 10px 10px; border-top: 0; border-bottom: 1.5px solid #DDD6C4; }
  .jp-act { flex-wrap: wrap; padding: 14px 18px 0; }
  .jp-opts, .jp-opts.with-act, .jp.is-layer .jp-opts, .jp.is-layer .jp-opts.with-act { flex: 1; height: auto; padding: 16px 18px; gap: 14px; }
  .jp-row { flex-wrap: wrap; overflow: visible; }
  textarea.jp-input { height: 110px; }
}
</style>
