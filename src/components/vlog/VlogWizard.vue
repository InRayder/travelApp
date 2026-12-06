<template>
  <div class="px-5 pt-6 pb-48">
    <template v-if="step !== 'done'">
      <div class="flex justify-between items-center">
        <button type="button" class="text-xs text-zinc-400" @click="emit('cancel')">✕ 取消</button>
        <span class="text-[11px] text-zinc-400">{{ stepIdx + 1 }} / {{ steps.length }}</span>
      </div>
      <div class="flex gap-1 mt-3">
        <div v-for="(s, i) in steps" :key="s" class="flex-1">
          <div class="h-1 rounded-full" :class="i <= stepIdx ? 'bg-gradient-to-r from-rose-500 to-orange-500' : 'bg-zinc-200'"></div>
          <div class="text-[10px] mt-1" :class="i === stepIdx ? 'text-orange-500 font-bold' : 'text-zinc-400'">{{ STEP_LABEL[s] }}</div>
        </div>
      </div>
    </template>

    <!-- ① 起點 -->
    <section v-if="step === 'source'" class="pt-5">
      <h1 class="text-2xl font-bold">從哪裡開始？</h1>
      <p class="text-sm text-zinc-500 mt-1">選一個來源，App 會用它來建立分鏡</p>
      <div class="mt-5 p-3 rounded-2xl text-sm border" :class="detect.cls">{{ detect.text }}</div>
      <div class="mt-4 space-y-2">
        <button v-for="o in sourceOptions" :key="o.id" type="button" class="w-full text-left p-4 rounded-2xl border flex gap-3 items-start"
          :class="d.source === o.id ? 'border-orange-400 bg-orange-50' : 'border-zinc-200 bg-white'" @click="pickSource(o.id, o.parentId)">
          <span class="text-2xl">{{ o.icon }}</span>
          <div class="flex-1">
            <div class="font-bold text-sm">{{ o.title }} <span v-if="o.badge" class="text-[10px] px-1.5 py-0.5 rounded bg-orange-100 text-orange-600 align-middle">{{ o.badge }}</span></div>
            <div class="text-[11px] text-zinc-500 mt-0.5">{{ o.sub }}</div>
          </div>
          <span class="w-5 h-5 rounded-full border-2 mt-1 shrink-0" :class="d.source === o.id ? 'border-orange-500 bg-orange-500' : 'border-zinc-300'"></span>
        </button>
      </div>
      <button v-if="!eventCount" type="button" class="w-full mt-3 text-sm text-zinc-500 underline" @click="router.push('/')">或先去排行程 →</button>
    </section>

    <!-- ② 想像 -->
    <section v-else-if="step === 'story'" class="pt-5">
      <h1 class="text-2xl font-bold">先想像一下 💭</h1>
      <p class="text-sm text-zinc-500 mt-1">不用懂攝影。回答 3 個問題，App 會幫你翻譯成「該怎麼拍」</p>

      <div class="mt-7 flex items-center gap-2"><span class="w-6 h-6 rounded-full bg-gradient-to-r from-rose-500 to-orange-500 text-white text-xs flex items-center justify-center font-bold">1</span><h2 class="font-bold">影片播完，你希望朋友留言什麼？</h2></div>
      <p class="text-xs text-zinc-500 mt-1 ml-8">這是整部片的「主感覺」，決定音樂、色調、節奏</p>
      <div class="grid grid-cols-2 gap-2 mt-3">
        <button v-for="(f, k) in FEELS" :key="k" type="button" class="text-left p-3 rounded-2xl border" :class="d.story.feel === k ? 'border-orange-400 bg-orange-50 ring-2 ring-orange-200' : 'border-zinc-200 bg-white'" @click="setFeel(k)">
          <div class="text-2xl">{{ f.emoji }}</div><div class="font-bold text-sm mt-1">{{ f.say }}</div><div class="text-[11px] text-zinc-500">{{ f.think.split('：')[0] }}</div>
        </button>
      </div>
      <div v-if="feel" class="mt-3 bg-white border border-zinc-200/70 rounded-2xl shadow-sm p-4 border-l-4" :style="{ borderLeftColor: feel.color }">
        <div class="text-sm font-bold">{{ feel.emoji }} 想讓人覺得{{ feel.say }}，所以要這樣拍：</div>
        <div class="text-xs text-zinc-500 mt-0.5">{{ feel.think }}</div>
        <div class="mt-3 text-[11px] text-zinc-500 mb-1">鏡頭比例</div>
        <MixBar :mix="feel.mix" />
        <div class="mt-3 space-y-1.5">
          <div v-for="[a, b] in feel.how" :key="a" class="flex gap-2 text-xs"><span class="shrink-0 w-10 text-zinc-400">{{ a }}</span><span>{{ b }}</span></div>
        </div>
        <div class="mt-3 text-[11px] text-zinc-500">例如：</div>
        <div class="flex gap-1.5 flex-wrap mt-1"><span v-for="x in feel.examples" :key="x" class="text-[11px] px-2 py-1 rounded-lg bg-zinc-50 border border-zinc-200">🎬 {{ x }}</span></div>
      </div>

      <div class="mt-7 flex items-center gap-2"><span class="w-6 h-6 rounded-full bg-gradient-to-r from-rose-500 to-orange-500 text-white text-xs flex items-center justify-center font-bold">2</span><h2 class="font-bold">誰是影片的主角？</h2></div>
      <p class="text-xs text-zinc-500 mt-1 ml-8">決定鏡頭要對著誰、拍臉還是拍背影</p>
      <div class="flex gap-2 flex-wrap mt-3">
        <button v-for="(w, k) in WHO" :key="k" type="button" class="px-3 py-2 rounded-2xl border text-sm" :class="d.story.who === k ? 'border-orange-400 bg-orange-50 ring-2 ring-orange-200' : 'border-zinc-200 bg-white'" @click="d.story.who = k">{{ w.emoji }} {{ w.name }}</button>
      </div>
      <p v-if="d.story.who" class="text-xs text-zinc-600 mt-2 ml-1">👉 {{ WHO[d.story.who].tip }}</p>

      <div class="mt-7 flex items-center gap-2"><span class="w-6 h-6 rounded-full bg-gradient-to-r from-rose-500 to-orange-500 text-white text-xs flex items-center justify-center font-bold">3</span><h2 class="font-bold">這趟你最期待哪一刻？</h2></div>
      <p class="text-xs text-zinc-500 mt-1 ml-8">它會變成影片的高潮，App 會在那裡多安排鏡頭；開場也會先放一小段當預告</p>
      <div v-if="peakOptions.length" class="flex gap-2 flex-wrap mt-3">
        <button v-for="e in peakOptions" :key="e.id" type="button" class="px-3 py-2 rounded-2xl border text-sm" :class="d.story.peakId === e.id ? 'border-orange-400 bg-orange-50 ring-2 ring-orange-200' : 'border-zinc-200 bg-white'" @click="d.story.peakId = e.id">{{ e.title }}</button>
        <button type="button" class="px-3 py-2 rounded-2xl border text-sm" :class="d.story.peakId === '' ? 'border-orange-400 bg-orange-50' : 'border-zinc-200 bg-white'" @click="d.story.peakId = ''">還不知道</button>
      </div>
      <p v-else class="text-xs text-zinc-500 mt-3 ml-8">下一步加入地點後，可以在清單裡點 ☆ 設為最期待</p>

      <div v-if="feel && moodItems.length > 1" class="mt-7">
        <div class="flex items-center gap-2"><span class="w-6 h-6 rounded-full bg-zinc-800 text-white text-xs flex items-center justify-center font-bold">＋</span><h2 class="font-bold">每一段也有自己的小感覺</h2></div>
        <p class="text-xs text-zinc-500 mt-1 ml-8 leading-relaxed">整部片的感覺是 <b :style="{ color: feel.color }">{{ feel.say }}</b>，從頭到尾都一樣。但每個地方的感覺會有高有低，就像一首歌有主歌和副歌。App 已經幫你排好，點一下可以改。</p>
        <div class="bg-white border border-zinc-200/70 rounded-2xl shadow-sm p-3 mt-3">
          <EmotionCurve :items="moodItems.map(e => ({ emoji: MOODS[moods[e.id]].emoji, level: moodLevel(moods[e.id], e.id === d.story.peakId), label: e.title, peak: e.id === d.story.peakId }))" />
          <div class="mt-2 space-y-1.5">
            <div v-for="e in moodItems" :key="e.id" class="flex items-center gap-2 text-xs">
              <span class="w-11 shrink-0 text-zinc-400">{{ e.time }}</span>
              <span class="flex-1 truncate">{{ e.title }}<span v-if="e.id === d.story.peakId" class="text-orange-500"> ★ 高潮</span></span>
              <select class="border border-zinc-200 rounded-lg px-1.5 py-1 bg-white" :value="moods[e.id]" @change="setMood(e.id, ($event.target as HTMLSelectElement).value as VlogMood)">
                <option v-for="(m, k) in MOODS" :key="k" :value="k">{{ m.emoji }} {{ k }}</option>
              </select>
            </div>
          </div>
        </div>
        <div class="mt-2 text-[11px] text-zinc-600 space-y-1 ml-1">
          <div>💡 <b>有起伏才好看</b>：全部都「哇」，觀眾反而會累。前面平一點，高潮才會更突出</div>
          <div>💡 <b>對比會放大感覺</b>：先拍熱鬧的人潮，再接安靜的竹林，「療癒」會更明顯</div>
        </div>
      </div>

      <div v-if="storyReady" class="mt-7 rounded-2xl p-4 bg-gradient-to-br from-orange-50 to-rose-50 border border-orange-200">
        <div class="text-[11px] text-orange-600 font-bold">📝 你的一句話故事</div>
        <p class="text-base mt-1 leading-relaxed" v-html="storySentence"></p>
        <div class="text-[11px] text-zinc-500 mt-3 mb-1">App 會照這個順序幫你排：</div>
        <div class="space-y-1.5">
          <div v-for="([a, b], i) in STORY_PATTERN" :key="a" class="flex gap-2 text-xs">
            <span class="w-5 h-5 shrink-0 rounded-full bg-white border border-orange-200 text-orange-600 text-[10px] flex items-center justify-center">{{ i + 1 }}</span>
            <div><b>{{ a }}</b>　<span class="text-zinc-600">{{ b }}</span></div>
          </div>
        </div>
        <p class="text-[11px] text-zinc-400 mt-3">💡 拍的時候不用照這個順序，App 會在剪輯包自動排好</p>
      </div>
    </section>

    <!-- ③ 風格與器材 -->
    <section v-else-if="step === 'style'" class="pt-5">
      <h1 class="text-2xl font-bold">{{ d.mode === 'quick' ? '隨拍設定' : '風格與器材' }}</h1>
      <p class="text-sm text-zinc-500 mt-1">{{ feel ? `已依${feel.say}幫你選好建議風格，可以再改` : '風格決定節奏、景別比例、配樂與調色' }}</p>
      <h2 class="font-bold text-sm mt-5 mb-2">Vlog 名稱</h2>
      <input v-model="d.name" class="w-full bg-white border border-zinc-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-orange-400" @input="d.nameTouched = true" />
      <h2 class="font-bold text-sm mt-6 mb-2">風格</h2>
      <div class="grid grid-cols-2 gap-3">
        <button v-for="(s, k) in VLOG_STYLES" :key="k" type="button" class="text-left p-3 rounded-2xl border" :class="d.style === k ? 'border-orange-400 bg-orange-50' : 'border-zinc-200 bg-white'" @click="d.style = k">
          <div class="text-2xl">{{ s.emoji }}</div><div class="font-bold mt-1">{{ s.name }}</div><div class="text-[11px] text-zinc-500">{{ s.desc }}</div>
        </button>
      </div>
      <h2 class="font-bold mt-7 mb-2 text-sm">你的器材 <span class="text-[11px] text-zinc-400 font-normal">{{ vlog.prefs.gearRemembered ? '✓ 已帶入上次的選擇' : '決定每顆鏡頭用什麼拍，下次會自動帶入' }}</span></h2>
      <div class="space-y-2">
        <div v-for="(g, k) in VLOG_GEAR" :key="k" class="w-full p-3 rounded-2xl border" :class="d.gear.includes(k) ? 'border-orange-400 bg-orange-50' : 'border-zinc-200 bg-white'">
          <button type="button" class="w-full flex items-center gap-3 text-left" @click="toggleGear(k)">
            <span class="text-2xl">{{ g.icon }}</span>
            <div class="flex-1"><div class="font-bold text-sm">{{ g.name }}</div><div class="text-[11px] text-zinc-500">{{ g.desc }} · 擅長：{{ g.role }}</div></div>
            <span class="w-5 h-5 rounded-md border-2 text-xs flex items-center justify-center" :class="d.gear.includes(k) ? 'bg-orange-500 border-orange-500 text-white' : 'border-zinc-300'">{{ d.gear.includes(k) ? '✓' : '' }}</span>
          </button>
          <input v-if="d.gear.includes(k)" v-model="d.gearModel[k]" :placeholder="`${g.placeholder}（選填）`" class="mt-2 w-full text-xs bg-white border border-zinc-200 rounded-lg px-2 py-1.5 outline-none focus:border-orange-400" />
        </div>
        <p class="text-[11px] text-zinc-400">沒有的器材，App 會自動換成你有的器材的替代拍法</p>
      </div>
      <h2 class="font-bold mt-7 mb-2 text-sm">發布比例</h2>
      <div class="flex gap-3">
        <button v-for="r in RATIOS" :key="r" type="button" class="flex-1 p-3 rounded-2xl border flex items-center gap-3" :class="d.ratio === r ? 'border-orange-400 bg-orange-50' : 'border-zinc-200 bg-white'" @click="d.ratio = r">
          <div :class="r === '9:16' ? 'w-5 h-9' : 'w-9 h-5'" class="border-2 border-current rounded"></div>
          <div class="text-left"><div class="font-bold">{{ r }}</div><div class="text-[11px] text-zinc-500">{{ r === '9:16' ? 'Reels / Shorts' : 'YouTube' }}</div></div>
        </button>
      </div>
      <h2 class="font-bold mt-7 mb-2 text-sm">成片長度</h2>
      <div class="flex gap-2">
        <button v-for="(l, k) in VLOG_LENGTHS" :key="k" type="button" class="flex-1 p-3 rounded-2xl border" :class="d.length === k ? 'border-orange-400 bg-orange-50' : 'border-zinc-200 bg-white'" @click="setLength(k)">
          <div class="font-bold text-sm">{{ l.label }}</div><div class="text-[10px] text-zinc-500">{{ l.sub }}</div>
        </button>
      </div>
    </section>

    <!-- ④ 挑景點 -->
    <section v-else-if="step === 'pick'" class="pt-5">
      <h1 class="text-2xl font-bold">要拍哪些地方？</h1>
      <p class="text-sm text-zinc-500 mt-1">{{ d.source === 'manual' ? '輸入想拍的地點，一個一個加入' : '已經幫你勾好適合拍的，不是每個行程都值得拍' }}</p>
      <template v-if="d.source === 'manual'">
        <div class="flex gap-2 mt-4">
          <input ref="manualInput" v-model="manualText" placeholder="例如：金閣寺、錦市場" class="flex-1 bg-white border border-zinc-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-orange-400" @keydown.enter="addManual" />
          <button type="button" class="px-4 rounded-xl bg-zinc-800 text-white text-sm" @click="addManual">加入</button>
        </div>
        <p class="text-[11px] text-zinc-400 mt-1">類別會自動判斷，可以手動改</p>
      </template>
      <p v-if="!candidates.length" class="text-center text-sm text-zinc-400 py-8">還沒有地點{{ d.source === 'manual' ? '，從上面輸入框加入' : '' }}</p>
      <div v-for="g in pickGroups" :key="g.label">
        <div v-if="g.label" class="text-xs text-zinc-400 mt-4 mb-2">{{ g.label }}</div>
        <div class="space-y-2" :class="g.label ? '' : 'mt-4'">
          <label v-for="e in g.items" :key="e.id" class="flex items-center gap-3 p-3 bg-white border border-zinc-200/70 rounded-2xl shadow-sm" :class="e.past ? 'opacity-60' : ''">
            <input v-model="d.picks[e.id]" type="checkbox" class="w-5 h-5 accent-orange-500 shrink-0" />
            <div class="flex-1 min-w-0">
              <div class="text-sm font-medium"><span v-if="e.time" class="text-zinc-400 text-xs mr-1">{{ e.time }}</span>{{ e.title }}</div>
              <div class="flex gap-1 mt-1 flex-wrap text-[10px] items-center">
                <select v-if="d.source === 'manual'" v-model="e.category" class="bg-zinc-50 border border-zinc-200 rounded px-1" @click.stop>
                  <option v-for="(v, k) in EVENT_CAT_LABEL" :key="k" :value="k">{{ v }}</option>
                </select>
                <span v-else class="px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-600">{{ EVENT_CAT_LABEL[e.category] }}</span>
                <span v-if="e.star === 'hook'" class="px-1.5 py-0.5 rounded bg-rose-100 text-rose-600">⭐ 適合開場</span>
                <span v-if="e.star === 'ending'" class="px-1.5 py-0.5 rounded bg-violet-100 text-violet-600">⭐ 適合收尾</span>
                <span v-if="goldenOf(e)" class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-700">🌇 黃金時段</span>
                <span v-if="e.past" class="px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-500">已經過去・可補拍</span>
                <span v-if="['stay', 'transport', 'flight'].includes(e.category) && !d.picks[e.id]" class="text-zinc-400">預設不拍，可當轉場</span>
              </div>
            </div>
            <button type="button" class="text-lg shrink-0" :class="d.story.peakId === e.id ? 'text-orange-500' : 'text-zinc-300'" :aria-label="d.story.peakId === e.id ? '最期待' : '設為最期待'" @click.prevent="d.story.peakId = d.story.peakId === e.id ? '' : e.id">{{ d.story.peakId === e.id ? '★' : '☆' }}</button>
          </label>
        </div>
      </div>
      <div v-if="candidates.length" class="mt-4 p-3 rounded-2xl text-xs" :class="pickOk ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'">
        已選 <b>{{ pickedCount }}</b> 個場景 · {{ VLOG_LENGTHS[d.length].label }}建議 {{ VLOG_LENGTHS[d.length].scenes[0] }}–{{ VLOG_LENGTHS[d.length].scenes[1] }} 個
        {{ pickOk ? '✓' : pickedCount < VLOG_LENGTHS[d.length].scenes[0] ? '（偏少，成片可能不夠用）' : '（偏多，可能拍不完也剪不完）' }}
      </div>
      <p class="text-[11px] text-zinc-400 mt-2">☆ 點星號可以改「最期待的那一刻」</p>
    </section>

    <!-- ⑤ 生成 -->
    <section v-else-if="step === 'gen'" class="pt-5">
      <h1 class="text-2xl font-bold">準備生成</h1>
      <div class="bg-white border border-zinc-200/70 rounded-2xl shadow-sm p-4 mt-5 text-sm space-y-1.5">
        <div class="flex justify-between"><span class="text-zinc-400">名稱</span><b>{{ d.name }}</b></div>
        <div v-if="feel" class="flex justify-between"><span class="text-zinc-400">主感覺</span><span>{{ feel.emoji }} {{ feel.say }}</span></div>
        <div class="flex justify-between"><span class="text-zinc-400">風格</span><span>{{ VLOG_STYLES[d.style].emoji }} {{ VLOG_STYLES[d.style].name }}</span></div>
        <div class="flex justify-between"><span class="text-zinc-400">比例 / 長度</span><span>{{ d.ratio }} · {{ VLOG_LENGTHS[d.length].label }}</span></div>
        <div class="flex justify-between gap-4"><span class="text-zinc-400 shrink-0">器材</span><span class="text-right">{{ d.gear.map(g => `${VLOG_GEAR[g].icon} ${d.gearModel[g] || VLOG_GEAR[g].name}`).join('、') }}</span></div>
        <div class="flex justify-between"><span class="text-zinc-400">場景</span><span>{{ d.source === 'derive' ? '沿用原本的場景' : `${pickedCount} 個` }}</span></div>
      </div>

      <div v-if="generating" class="mt-5 bg-white border border-zinc-200/70 rounded-2xl shadow-sm p-4">
        <div class="font-bold text-sm">🎬 導演構思中…</div>
        <div class="text-[11px] text-zinc-500 mt-0.5">每天分開設計，完成一天就打勾（約 10–20 秒一天）</div>
        <div class="mt-3 space-y-1.5 text-xs">
          <div v-for="day in genDays" :key="day" class="flex items-center gap-2">
            <span>{{ dayStatus(day) }}</span><span>Day {{ day + 1 }}</span>
            <span v-if="genResults.find(r => r.dayIndex === day && !r.ok)" class="text-amber-600">改用模板：{{ genResults.find(r => r.dayIndex === day)?.error }}</span>
          </div>
        </div>
      </div>
      <template v-else-if="d.source === 'derive'">
        <button type="button" class="w-full mt-5 p-4 rounded-2xl bg-gradient-to-r from-rose-500 to-orange-500 text-white text-left" @click="create('template')">
          <div class="font-bold">🔁 建立延伸版本</div><div class="text-[11px] opacity-90">沿用場景和已拍素材，依新長度自動標出可以捨棄的鏡頭</div>
        </button>
      </template>
      <template v-else-if="aiConfig">
        <button type="button" class="w-full mt-5 p-4 rounded-2xl bg-gradient-to-r from-rose-500 to-orange-500 text-white text-left" @click="create('ai')">
          <div class="font-bold">✨ AI 導演生成</div><div class="text-[11px] opacity-90">依景點特色設計故事、每顆鏡頭的構圖與等待瞬間（預計呼叫 {{ genDays.length }} 次，每天 1 次）</div>
        </button>
        <button type="button" class="w-full mt-2 p-4 rounded-2xl bg-white border border-zinc-200 text-left" @click="create('template')">
          <div class="font-bold text-sm">⚡ 用模板快速生成</div><div class="text-[11px] text-zinc-500">依景點類別套用內建鏡頭組，離線、立即完成</div>
        </button>
      </template>
      <template v-else>
        <div class="mt-5 p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-700">
          🔑 還沒設定 AI API Key。先用內建模板，之後隨時可以在規劃頁按「✨ AI 加強」。
          <button type="button" class="underline ml-1" @click="trip.setSettingsOpen(true, 'ai')">前往設定</button>
        </div>
        <button type="button" class="w-full mt-3 p-4 rounded-2xl bg-gradient-to-r from-rose-500 to-orange-500 text-white text-left" @click="create('template')">
          <div class="font-bold">⚡ 用模板生成</div><div class="text-[11px] opacity-90">依景點類別（景點、美食、購物…）套用一組遠、中、近景＋環境音</div>
        </button>
      </template>
    </section>

    <!-- 🎉 完成 -->
    <section v-else-if="step === 'done' && created" class="pt-10">
      <div class="text-center"><div class="text-6xl">🎉</div><h1 class="text-2xl font-bold mt-3">分鏡完成</h1><p class="text-sm text-zinc-500 mt-1">{{ created.gen === 'ai' ? 'AI 導演' : '模板' }}已經幫你排好了</p></div>
      <div class="grid grid-cols-3 gap-2 mt-6">
        <div v-for="[a, b] in doneStats" :key="a" class="bg-white border border-zinc-200/70 rounded-2xl shadow-sm p-3 text-center"><div class="text-xl font-bold">{{ b }}</div><div class="text-[11px] text-zinc-400">{{ a }}</div></div>
      </div>
      <div class="bg-white border border-zinc-200/70 rounded-2xl shadow-sm p-3 mt-2 text-xs text-zinc-600">📅 {{ doneByDay }}</div>
      <div v-if="genResults.some(r => !r.ok)" class="mt-2 p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-700">⚠️ 有部分天數 AI 沒有成功，已改用模板，之後可以在規劃頁按「🔄 換一組」重試。</div>
      <div class="mt-4 text-xs text-zinc-500 space-y-1.5">
        <div>👉 接下來：在 <b>① 規劃</b> 看一遍，不喜歡的場景按「🔄 換一組」</div>
        <div>👉 出發當天：切到 <b>② 拍攝</b>，照「下一顆」拍</div>
        <div v-if="created.gen === 'template'">👉 想要更有故事感：在規劃頁按「✨ AI 加強」</div>
      </div>
    </section>

    <!-- 底部按鈕 -->
    <div class="fixed left-0 right-0 max-w-md md:max-w-2xl mx-auto bg-[#f6f4f0]/95 backdrop-blur border-t border-zinc-200 p-4 flex gap-2 z-30" :class="ABOVE_NAV">
      <template v-if="step === 'done'">
        <button type="button" class="flex-1 py-3.5 rounded-2xl bg-gradient-to-r from-rose-500 to-orange-500 text-white font-bold" @click="created && emit('done', created.id)">開始 →</button>
      </template>
      <template v-else>
        <button type="button" class="px-5 py-3.5 rounded-2xl bg-white border border-zinc-200 text-sm" :disabled="generating" @click="back">‹</button>
        <button v-if="step !== 'gen'" type="button" class="flex-1 py-3.5 rounded-2xl font-bold" :class="canNext ? 'bg-gradient-to-r from-rose-500 to-orange-500 text-white' : 'bg-zinc-200 text-zinc-400'" :disabled="!canNext" @click="next">
          {{ d.mode === 'quick' && step === 'style' ? '📍 開始隨拍' : '下一步' }}
        </button>
      </template>
    </div>

    <!-- 同步到行程 -->
    <VlogSheet :open="syncOpen" @close="syncOpen = false">
      <h3 class="font-bold">要把這 {{ pickedCount }} 個地點也加入行程嗎？</h3>
      <p class="text-xs text-zinc-500 mt-1">加入後會出現在行程頁（時間先放 12:00，可以之後調整）；拍攝順序也會跟著行程的時間排。</p>
      <div class="flex gap-2 mt-4 flex-wrap">
        <button v-for="i in syncDayOptions" :key="i" type="button" class="flex-1 min-w-[4rem] py-2 rounded-xl border text-sm" :class="syncDay === i ? 'bg-gradient-to-r from-rose-500 to-orange-500 text-white border-transparent' : 'border-zinc-200'" @click="syncDay = i">Day {{ i + 1 }}</button>
      </div>
      <button type="button" class="w-full mt-3 py-3 rounded-2xl bg-gradient-to-r from-rose-500 to-orange-500 text-white font-bold" @click="finishSync(true)">加入行程，並建立 Vlog</button>
      <button type="button" class="w-full mt-2 py-3 rounded-2xl bg-zinc-100 text-sm" @click="finishSync(false)">只放在 Vlog</button>
    </VlogSheet>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import type { VlogChapter, VlogFeel, VlogGear, VlogLength, VlogMood, VlogProject, VlogRatio, VlogSource, VlogStyle, VlogWho } from '../../stores/trip'
import { EVENT_CAT_LABEL, VLOG_GEAR, VLOG_LENGTHS, VLOG_STYLES } from '../../data/vlog/meta'
import { FEELS, MOODS, STORY_PATTERN, WHO, moodLevel, suggestMoods } from '../../data/vlog/feelings'
import { buildTemplateBoard, lightFor, type SceneSource } from '../../services/vlogBuilder'
import { generateBoard, type DayResult } from '../../services/vlogAi'
import { lightHint } from '../../utils/sunTimes'
import { guessCategory, useVlogTrip } from '../../composables/useVlogTrip'
import { ABOVE_NAV, escapeHtml, scrollVlogTop, vlogToast } from '../../composables/useVlogUi'
import MixBar from './MixBar.vue'
import EmotionCurve from './EmotionCurve.vue'
import VlogSheet from './VlogSheet.vue'

type Step = 'source' | 'story' | 'style' | 'pick' | 'gen' | 'done'
const STEP_LABEL: Record<Step, string> = { source: '起點', story: '想像', style: '風格', pick: '挑景點', gen: '生成', done: '完成' }
const RATIOS: VlogRatio[] = ['9:16', '16:9']

const props = defineProps<{ mode: 'plan' | 'quick'; parentId?: string }>()
const emit = defineEmits<{ cancel: []; done: [id: string] }>()
const router = useRouter()
const { trip, vlog, onTrip, todayIndex, eventCount, itinerarySources, guideSources, aiConfig, generateOptions, addToItinerary, buildContext } = useVlogTrip()

const parent = props.parentId ? vlog.projectById(props.parentId) : undefined
const d = reactive({
  source: (props.mode === 'quick' ? 'quick' : parent ? 'derive' : eventCount.value ? 'itinerary' : '') as VlogSource | '',
  parentId: props.parentId || '',
  mode: props.mode,
  name: props.mode === 'quick' ? '旅途隨拍' : '',
  nameTouched: false,
  style: (parent?.style || 'cinematic') as VlogStyle,
  ratio: (parent ? (parent.ratio === '9:16' ? '16:9' : '9:16') : '9:16') as VlogRatio,
  length: (parent ? (parent.length === '60s' ? '8m' : '60s') : '60s') as VlogLength,
  story: { feel: (parent?.story?.feel || '') as VlogFeel | '', who: (parent?.story?.who || '') as VlogWho | '', peakId: parent?.story?.peakId ?? undefined as string | undefined, moodsEdited: { ...(parent?.story?.moodsEdited || {}) } as Record<string, VlogMood> },
  gear: [...vlog.prefs.gear] as VlogGear[],
  gearModel: { ...vlog.prefs.gearModel } as Partial<Record<VlogGear, string>>,
  picks: {} as Record<string, boolean>,
  manual: [] as SceneSource[],
})
const step = ref<Step>(props.mode === 'quick' ? 'style' : 'source')
const manualText = ref('')
const manualInput = ref<HTMLInputElement | null>(null)
const generating = ref(false)
const genResults = ref<DayResult[]>([])
const created = ref<VlogProject | null>(null)
const syncOpen = ref(false)
const syncDay = ref(0)
let pendingGen: 'ai' | 'template' = 'template'

const steps = computed<Step[]>(() => {
  if (d.mode === 'quick') return ['style']
  if (d.source === 'derive') return ['source', 'style', 'gen']
  return ['source', 'story', 'style', 'pick', 'gen']
})
const stepIdx = computed(() => Math.max(0, steps.value.indexOf(step.value)))
const feel = computed(() => (d.story.feel ? FEELS[d.story.feel] : null))

function autoName() {
  if (d.nameTouched || d.mode === 'quick') return
  // 同一趟旅程已經有同名的 Vlog 時，自動加上編號
  const base = VLOG_LENGTHS[d.length].defaultName
  const names = new Set(vlog.projects.map(p => p.name))
  let n = 1, name = base
  while (names.has(name)) name = `${base} ${++n}`
  d.name = name
}
autoName()
function setLength(k: VlogLength) { d.length = k; autoName() }
function setFeel(k: VlogFeel) { d.story.feel = k; d.style = FEELS[k].style }
function toggleGear(k: VlogGear) { d.gear = d.gear.includes(k) ? d.gear.filter(g => g !== k) : [...d.gear, k] }

// ---------- 來源 ----------
const detect = computed(() => {
  if (onTrip.value) return { cls: 'bg-sky-50 border-sky-200 text-sky-700', text: `🧳 你正在旅途中（Day ${todayIndex.value + 1}）。已經過去的行程預設不勾，可以只規劃接下來的部分` }
  if (eventCount.value) return { cls: 'bg-emerald-50 border-emerald-200 text-emerald-700', text: `✅ 偵測到行程：${trip.days.length} 天 · ${eventCount.value} 個行程，建議直接匯入` }
  return { cls: 'bg-amber-50 border-amber-200 text-amber-700', text: '📭 這趟旅程還沒有行程。沒關係，可以用下面的方式開始' }
})
const sourceOptions = computed(() => {
  const out: { id: VlogSource; icon: string; title: string; sub: string; badge?: string; parentId?: string }[] = []
  const remain = itinerarySources.value.filter(s => !s.past).length
  if (eventCount.value) out.push({ id: 'itinerary', icon: '🗓️', title: '從行程匯入', sub: onTrip.value ? `剩下 ${remain} 個行程 ＋ 可補拍已經過去的` : `${eventCount.value} 個行程，自動排好拍攝順序`, badge: '推薦' })
  out.push({ id: 'guides', icon: '⭐', title: '從攻略「想去」挑', sub: guideSources.value.length ? `你在攻略頁標記為「想去」的 ${guideSources.value.length} 個地點` : '攻略頁還沒有標記「想去」的地點', badge: !eventCount.value && guideSources.value.length ? '推薦' : undefined })
  out.push({ id: 'manual', icon: '✏️', title: '直接輸入景點名稱', sub: '還沒決定行程，先把想拍的地方打進來' })
  if (onTrip.value) out.push({ id: 'quick', icon: '📍', title: '隨拍模式', sub: '不規劃，走到哪按「我到了」，App 給你一組鏡頭' })
  const base = vlog.projects.find(p => p.mode !== 'quick')
  if (base) out.push({ id: 'derive', icon: '🔁', title: `從「${base.name}」延伸`, sub: '沿用同一批場景與已拍素材，比例和長度會自動切換', parentId: base.id })
  return out
})
function pickSource(id: VlogSource, parentId?: string) {
  d.source = id
  if (id === 'derive' && parentId) {
    const p = vlog.projectById(parentId)!
    d.parentId = parentId
    d.style = p.style; d.ratio = p.ratio === '9:16' ? '16:9' : '9:16'; d.length = p.length === '60s' ? '8m' : '60s'
    if (p.story) { d.story.feel = p.story.feel; d.story.who = p.story.who; d.story.peakId = p.story.peakId }
    autoName()
  }
  if (id === 'quick') { d.mode = 'quick'; d.name = '旅途隨拍' }
}

// ---------- 候選景點 ----------
const candidates = computed<SceneSource[]>(() => d.source === 'itinerary' ? itinerarySources.value : d.source === 'guides' ? guideSources.value : d.source === 'manual' ? d.manual : [])
watch(candidates, list => {
  list.forEach(e => { if (!(e.id in d.picks)) d.picks[e.id] = !['stay', 'transport', 'flight'].includes(e.category) && !e.past })
}, { immediate: true })
const picked = computed(() => candidates.value.filter(e => d.picks[e.id]))
let picksTouched = false
let applying = false
/** 依成片長度預先勾選：最期待 > 適合開場/收尾 > 黃金時段 > 景點 > 美食 > 購物 */
function applySmartPicks() {
  if (picksTouched || d.source === 'manual') return
  const [, hi] = VLOG_LENGTHS[d.length].scenes
  const score = (e: SceneSource) => (e.id === d.story.peakId ? 100 : 0) + (e.star ? 30 : 0) + (goldenOf(e) ? 20 : 0) + (({ fun: 10, food: 8, shop: 5 } as Record<string, number>)[e.category] || 0)
  const ranked = candidates.value.filter(e => !e.past && !['stay', 'transport', 'flight'].includes(e.category)).sort((a, b) => score(b) - score(a))
  const keep = new Set(ranked.slice(0, hi).map(e => e.id))
  applying = true
  candidates.value.forEach(e => { d.picks[e.id] = keep.has(e.id) })
}
watch(() => d.picks, () => { if (applying) { applying = false; return } if (step.value === 'pick') picksTouched = true }, { deep: true })
const pickedCount = computed(() => picked.value.length)
const pickOk = computed(() => { const [lo, hi] = VLOG_LENGTHS[d.length].scenes; return pickedCount.value >= lo && pickedCount.value <= hi })
const pickGroups = computed(() => {
  const days = [...new Set(candidates.value.map(e => e.dayIndex))]
  if (d.source !== 'itinerary') return [{ label: '', items: candidates.value }]
  return days.map(day => ({ label: `Day ${day + 1} · ${trip.days[day]?.dateStr || ''}`, items: candidates.value.filter(e => e.dayIndex === day) }))
})
const goldenOf = (e: SceneSource) => !!e.time && lightHint(e.time, lightFor(e, buildContext())).golden
function addManual() {
  const t = manualText.value.trim()
  if (!t) return
  const id = `manual-${crypto.randomUUID()}`
  d.manual.push({ id, title: t, time: '', dayIndex: Math.max(0, todayIndex.value), category: guessCategory(t) })
  d.picks[id] = true
  manualText.value = ''
  nextTick(() => manualInput.value?.focus())
}

// ---------- 想像 ----------
const storyCandidates = computed(() => candidates.value.filter(e => !e.past && d.picks[e.id] !== false))
const peakOptions = computed(() => storyCandidates.value.filter(e => !['stay', 'transport', 'flight'].includes(e.category)).slice(0, 8))
const moodItems = computed(() => storyCandidates.value.filter(e => !['stay', 'flight'].includes(e.category)).slice(0, 8))
const moods = computed<Record<string, VlogMood>>(() => d.story.feel ? { ...suggestMoods(d.story.feel, moodItems.value, d.story.peakId), ...d.story.moodsEdited } : {})
function setMood(id: string, m: VlogMood) { d.story.moodsEdited = { ...d.story.moodsEdited, [id]: m } }
const storyReady = computed(() => !!d.story.feel && !!d.story.who)
const storySentence = computed(() => {
  if (!feel.value || !d.story.who) return ''
  const peak = candidates.value.find(e => e.id === d.story.peakId)
  return `這是一支讓人覺得<b style="color:${feel.value.color}">${feel.value.say}</b>的${escapeHtml(trip.title)}影片，主角是<b>${WHO[d.story.who].name}</b>${peak ? `，最精彩的是<b>${escapeHtml(peak.title)}</b>` : ''}。`
})

// ---------- 導覽 ----------
const canNext = computed(() => {
  if (step.value === 'source') return !!d.source && !(d.source === 'guides' && !guideSources.value.length)
  if (step.value === 'story') return storyReady.value
  if (step.value === 'style') return !!d.name.trim() && d.gear.length > 0
  if (step.value === 'pick') return pickedCount.value > 0
  return true
})
function next() {
  if (!canNext.value) return
  if (d.mode === 'quick') { create('template'); return }
  const i = steps.value.indexOf(step.value)
  step.value = steps.value[i + 1]
  if (step.value === 'pick') applySmartPicks()
  scrollVlogTop()
}
function back() {
  const i = steps.value.indexOf(step.value)
  if (i <= 0) emit('cancel')
  else step.value = steps.value[i - 1]
}

// ---------- 生成 ----------
const genDays = computed(() => [...new Set(picked.value.map(e => e.dayIndex))].sort((a, b) => a - b))
function dayStatus(day: number) {
  const r = genResults.value.find(x => x.dayIndex === day)
  return r ? (r.ok ? '✅' : '⚠️') : '⏳'
}

function finalStory() {
  if (!d.story.feel || !d.story.who) return undefined
  const auto = suggestMoods(d.story.feel, picked.value.filter(e => !['stay', 'flight'].includes(e.category)), d.story.peakId)
  return { feel: d.story.feel, who: d.story.who, peakId: d.story.peakId || undefined, moods: { ...auto, ...d.story.moodsEdited }, moodsEdited: { ...d.story.moodsEdited } }
}

function create(gen: 'ai' | 'template') {
  pendingGen = gen
  if ((d.source === 'manual' || d.source === 'guides') && pickedCount.value) {
    syncDay.value = Math.max(0, todayIndex.value)
    syncOpen.value = true
    return
  }
  doCreate(gen)
}
const syncDayOptions = computed(() => Array.from({ length: Math.max(1, trip.days.length) }, (_, i) => i))
function finishSync(sync: boolean) {
  syncOpen.value = false
  picked.value.forEach(e => {
    e.dayIndex = syncDay.value
    if (sync) e.eventId = addToItinerary(syncDay.value, { title: e.title, category: e.category, lat: e.lat, lng: e.lng })
  })
  if (sync) vlogToast(`已把 ${pickedCount.value} 個地點加入行程 Day ${syncDay.value + 1}`)
  doCreate(pendingGen)
}

async function doCreate(gen: 'ai' | 'template') {
  vlog.setGear(d.gear, d.gearModel)
  const story = finalStory()
  const now = new Date().toISOString()
  const base: VlogProject = {
    id: crypto.randomUUID(), name: d.name.trim() || VLOG_LENGTHS[d.length].defaultName, style: d.style, ratio: d.ratio, length: d.length,
    mode: d.mode, gen, source: d.source as VlogSource, story, chapters: [], notes: [], ruleOfSix: {}, createdAt: now, updatedAt: now,
  }
  if (d.mode === 'quick') {
    vlog.addProject(base)
    emit('done', base.id)
    return
  }
  if (d.source === 'derive') {
    const p = vlog.projectById(d.parentId)!
    const chapters: VlogChapter[] = JSON.parse(JSON.stringify(p.chapters))
    // 長度變短時，先把「有空再拍」的鏡頭標成可以捨棄；拍攝成果（相同鏡頭 id）會和原版本同步
    const shorter = VLOG_LENGTHS[d.length].sec < VLOG_LENGTHS[p.length].sec
    chapters.forEach(c => c.scenes.forEach(s => s.shots.forEach(sh => { sh.keep = shorter ? sh.priority > 1 : true })))
    Object.assign(base, { chapters, parentId: p.id, gen: p.gen, story: p.story, notes: [] })
    vlog.addProject(base)
    finish(base)
    return
  }
  const sources = [...picked.value].sort((a, b) => a.dayIndex - b.dayIndex || (a.time || '99').localeCompare(b.time || '99'))
  const opts = generateOptions({ style: d.style, ratio: d.ratio, length: d.length, story })
  if (gen === 'ai' && aiConfig.value) {
    generating.value = true
    genResults.value = []
    try {
      const res = await generateBoard(aiConfig.value, sources, opts, r => genResults.value.push(r))
      base.chapters = res.chapters
      if (res.results.every(r => !r.ok)) { base.gen = 'template'; vlogToast('AI 沒有成功，已全部改用模板', 'warning') }
    } catch (e) {
      console.error(e)
      base.chapters = buildTemplateBoard(sources, opts)
      base.gen = 'template'
      vlogToast('AI 生成失敗，已改用模板', 'warning')
    } finally {
      generating.value = false
    }
  } else {
    base.chapters = buildTemplateBoard(sources, opts)
  }
  vlog.addProject(base)
  finish(base)
}
function finish(p: VlogProject) {
  created.value = vlog.projectById(p.id) || p
  step.value = 'done'
  scrollVlogTop()
}

const doneStats = computed(() => {
  const p = created.value
  if (!p) return []
  const shots = p.chapters.flatMap(c => c.scenes.flatMap(s => s.shots))
  return [['章節', p.chapters.length], ['鏡頭', shots.length], ['素材', `${Math.round(shots.reduce((a, s) => a + s.sec, 0))}s`]] as [string, string | number][]
})
const doneByDay = computed(() => {
  const p = created.value
  if (!p) return ''
  const days = [...new Set(p.chapters.map(c => c.dayIndex))].sort((a, b) => a - b)
  return days.map(day => `Day ${day + 1}：${p.chapters.filter(c => c.dayIndex === day).flatMap(c => c.scenes.flatMap(s => s.shots)).length} 顆`).join('　')
})

</script>
