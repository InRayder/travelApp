/**
 * 使用說明的配圖：打開範例行程，一步一步操作並拍下手機、電腦兩種畫面，同時量出要圈起來的地方。
 *
 * 改了畫面、按鈕名稱或步驟時重跑一次：
 *   npx vite --port 5177            （另一個視窗）
 *   node scripts/help-shots.cjs     （全部）
 *   node scripts/help-shots.cjs expense settle   （只拍這幾項）
 * 要有 Playwright（這個專案沒裝；裝在全域的話先設 NODE_PATH=$(npm root -g)）。
 *
 * 輸出：public/help/*.webp、src/data/helpShots.json。拍完要自己看過一遍再提交。
 */
const fs = require('fs')
const path = require('path')
const { chromium } = require('playwright')

const BASE = process.env.BASE_URL || 'http://127.0.0.1:5177'
const ROOT = path.join(__dirname, '..')
const OUT = path.join(ROOT, 'public/help'), JSON_FILE = path.join(ROOT, 'src/data/helpShots.json')
const DEVICES = {
    phone: { viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1.6 },
    desktop: { viewport: { width: 1180, height: 760 }, deviceScaleFactor: 1.1 },
}

const T = t => p => p.locator(`[data-test="${t}"]`)
const B = name => p => p.getByRole('button', { name })
/** 兩種畫面按的不是同一個地方 */
const D = (phone, desktop) => ({ phone, desktop })
const tap = (...sels) => async (p, k) => { for (const s of sels) { await pick(p, k, s).click(); await p.waitForTimeout(700) } }
const fill = (s, text) => async (p, k) => { await pick(p, k, s).fill(text); await blur(p) }
const blur = p => p.evaluate(() => document.activeElement?.blur())
const pick = (p, k, s) => (typeof s === 'function' ? s : s[k])(p).filter({ visible: true }).first()
const toItinerary = tap(D(T('tab-itinerary'), T('nav-itinerary')))

/** 手機的卡片是左右滑的，只找正在看的那張 */
const ARRIVE = D(p => p.locator('.card:not(.ap-rest) [data-test="today-arrive"]'), T('today-arrive'))

/** 年度回顧要有結束的行程才看得到：放三趟假的 */
const place = name => ({ name, cat: 'food' })
const trip = o => ({ v: 1, liked: [], disliked: [], wishlist: [], moments: [], spotsPerDay: 4, drive: false, diaryDays: 2, expenses: 9, updatedAt: '', ...o })
const PASSPORT = {
    a: trip({ title: '台南 3 天', country: 'tw', countryName: '台灣', cities: ['台南'], start: '2026-02-14', end: '2026-02-16', days: 3, spots: 12, km: 380, path: [{ lat: 22.9971, lng: 120.2026 }], liked: [place('阿堂鹹粥')], cover: '/example/diary-yatai.jpg' }),
    b: trip({ title: '首爾 5 天', country: 'kr', countryName: '韓國', cities: ['首爾'], start: '2026-06-05', end: '2026-06-09', days: 5, spots: 15, km: 2950, path: [{ lat: 37.5796, lng: 126.977 }], liked: [place('廣藏市場')] }),
    c: trip({ title: '京阪奈賞楓 6 天', country: 'jp', countryName: '日本', cities: ['京都', '大阪', '奈良'], start: '2026-11-20', end: '2026-11-25', days: 6, spots: 20, km: 3650, path: [{ lat: 35.005, lng: 135.7649 }, { lat: 34.6687, lng: 135.5013 }, { lat: 34.6851, lng: 135.8398 }], liked: [place('錦市場')], cover: '/example/diary-kinrinko.jpg' }),
}
const WARDROBE = {
    on: { hat: 'beret', face: 'round', body: 'stripe', neck: 'bow' }, bg: 'sea', buy: { 'hat:beret': 10, 'face:round': 10, 'body:stripe': 10, 'neck:bow': 10, 'hat:cap': 10, 'body:hoodie': 10 },
    saved: [{ id: 'a', name: '海邊散步', on: { hat: 'beret', face: 'round', body: 'stripe', neck: 'bow' }, bg: 'sea' }, { id: 'b', name: '出門走走', on: { hat: 'cap', body: 'hoodie', feet: 'slip' }, bg: 'meadow' }],
}

/**
 * 一項一份食譜：id 是 helpContent.ts 的功能 id。
 * steps：[文字（兩種畫面不同就用 D）, 要圈的地方, 拍完做什麼才到下一步]。沒有動作就沿用同一張圖。
 */
const RECIPES = [
    { id: 'my-trips', open: '/today', before: toItinerary, steps: [
        [D('點最上面的行程名稱', '點左上角的阿琵頭像'), D(T('phone-trip'), T('nav-trips')), tap(D(T('phone-trip'), T('nav-trips')))],
        ['點一趟就切換過去', B(/^九州冬季 6 天/)],
        ['要開新的，按「新增行程」', T('new-trip')],
    ] },
    { id: 'custom-menu', open: '/today', steps: [
        [D('點中間的阿琵', '點左邊最下面的「編輯選單」'), D(T('quick-button'), T('nav-edit-menu')), tap(D(T('quick-button'), T('nav-edit-menu')))],
        [D('點「自訂」', '按住一項拖到想要的位置，或點它用按鈕搬'), D(T('quick-custom'), p => p.locator('[data-test="menu-bar"] li')), async (p, k) => { if (k === 'phone') await tap(T('quick-custom'))(p, k) }],
        [D('先點要換的那一格。上排是阿琵，下排是底部選單', '用不到的放到「收起來」，隨時可以拿回來'), D(T('quick-slot-1'), p => p.locator('section[aria-label="收起來"] > div')), async (p, k) => { if (k === 'phone') await tap(T('quick-slot-1'))(p, k) }],
        [D('再點要放的功能，就換好了', null), D(T('quick-put-park'), null)],
    ] },
    { id: 'today-actual', open: '/today', toast: true, steps: [
        [D('到了那一站，按黃色的「到了」', '到了那一站，按大圖下面的「到了」'), ARRIVE, async (p, k) => { await tap(ARRIVE)(p, k); await p.waitForTimeout(1500) }],
        ['第一次到這座城市，會問要不要拍一下。按錯了點「按錯了，還沒到」', T('arrive-undo')],
    ] },
    { id: 'arrive-snap', open: '/today', toast: true, steps: [
        ['第一次到一座城市，按「到了」就會跳出來。按「拍一下」', p => p.locator('label:has([data-test="arrive-snap"])'), async p => { await p.setInputFiles('[data-test="arrive-snap"]', path.join(ROOT, 'public/example/diary-yatai.jpg')); await T('arrive-end')(p).waitFor({ timeout: 40000 }); await p.waitForTimeout(1200) }],
        ['城市升起來，浮出地名。左右滑可以轉，不想看就按「跳過」', T('arrive-again')],
    ], before: async (p, k) => { await tap(ARRIVE)(p, k); await p.waitForTimeout(1800) } },
    { id: 'diary', open: '/today', steps: [
        ['在「今天」頁往下捲，找到「一分鐘日記」', T('today-diary-write'), tap(T('today-diary-write'))],
        ['選今天的心情', T('diary-mood-great')],
        ['想寫就寫一句，不寫也可以', T('diary-text'), fill(T('diary-text'), '自駕去看海，夕陽超美')],
        ['去過的地方按讚或踩雷，按「存下今天」', T('diary-save')],
    ] },
    { id: 'parked', open: '/today', steps: [
        ['停好車、放好行李，在「今天」頁按「東西放哪」', T('today-park'), tap(T('today-park'))],
        ['選放了什麼', T('park-kind-car')],
        ['拍一張照片，回來好找', p => p.locator('label:has([data-test="park-file"])')],
        ['寫樓層、柱子編號或櫃號', T('park-note'), fill(T('park-note'), 'B2 樓 C-14')],
        ['按「記下現在的位置」', T('park-save'), async (p, k) => { await tap(T('park-save'))(p, k); await p.waitForTimeout(1500) }],
        ['要拿的時候按「帶我回去」，拿到了就按「拿到了」', p => p.getByText('帶我回去')],
    ] },
    { id: 'meet', open: '/today', steps: [
        ['在「今天」頁往下捲，按「約集合」', T('today-meet'), tap(T('today-meet'))],
        ['點接下來的站，或自己寫地點', T('meet-place-input'), async (p, k) => { await tap(T('meet-place-pick'))(p, k); await fill(T('meet-place-input'), '一樓鋼彈前面')(p, k) }],
        ['選幾點，按「約好，通知旅伴」', T('meet-save'), async (p, k) => { await tap(T('meet-save'))(p, k); await p.waitForTimeout(3500) }],
        ['看得到還有幾分鐘、誰到了。到了按「我到了」', T('meet-here')],
    ] },
    { id: 'lot', open: '/today', steps: [
        ['在「今天」頁往下捲，按「阿琵抽籤」', T('today-lot'), tap(T('today-lot'), T('lot-kind-meal'))],
        ['選要抽什麼，按「抽一支」', T('lot-draw'), async (p, k) => { await tap(T('lot-draw'))(p, k); await p.waitForTimeout(900) }],
        ['決定了就排進今天', T('lot-put')],
        ['不喜歡就再抽一次', T('lot-draw')],
    ] },
    { id: 'plan-steps', open: '/plan', steps: [
        ['選「一步一步排」', T('plan-begin'), tap(T('plan-begin'))],
        ['選城市', T('plan-city-fukuoka')],
        ['選哪天出發、去幾天', p => T('plan-days')(p).locator('xpath=../..')],
        ['按下面的按鈕，去挑想去的地方', T('plan-next'), async (p, k) => { await tap(T('plan-next'))(p, k); await p.waitForTimeout(1500) }],
        ['上面看得到做到第幾步，隨時可以回去改', T('plan-step-pick')],
    ] },
    { id: 'event-edit', open: '/today', before: toItinerary, steps: [
        [D('捲到這天的最下面，按「新增一站」', '按右上角的「新增」'), D(T('phone-add'), B(/^\s*新增\s*$/)), tap(D(T('phone-add'), B(/^\s*新增\s*$/)))],
        ['選類別，寫名稱', p => p.getByPlaceholder('行程名稱'), fill(p => p.getByPlaceholder('行程名稱'), '大濠公園')],
        ['按「儲存變更」', B('儲存變更')],
    ] },
    { id: 'tickets', open: '/today', before: toItinerary, steps: [
        [D('點一站打開它，按「票券」', '在右邊的卡片按「放票券截圖」'), D(T('stop-tickets'), T('event-tickets')), tap(D(T('stop-tickets'), T('event-tickets')))],
        ['按「選截圖」，挑門票或訂房確認的截圖', p => p.getByText('選截圖')],
    ] },
    { id: 'trip-check', open: '/today', before: toItinerary, steps: [
        [D('點日期那一排的「⋯」', '點「新增」旁邊的聽診器'), D(T('day-more'), T('open-trip-check')), tap(D(T('day-more'), T('open-trip-check')))],
        [D('選「體檢」', '「問題」列出時間衝突、來不及的轉乘'), D(T('open-trip-check'), T('check-tab-issues')), async (p, k) => { if (k === 'phone') await tap(T('open-trip-check'))(p, k) }],
        ['有可以更順路的，點進去就能調整', T('check-orders')],
        ['「省錢」看票券划不划算', T('check-tab-savings')],
    ] },
    { id: 'route-order', open: '/today', before: async (p, k) => {
        await toItinerary(p, k)
        await p.waitForTimeout(800)
        await pick(p, k, D(T('day-4'), p2 => p2.getByText(/Day 5/))).click()
        await p.waitForTimeout(2200)
    }, steps: [
        ['有繞路的那天，上面會出現提示，點「看順序」', T('order-open'), async (p, k) => { await tap(T('order-open'))(p, k); await p.waitForTimeout(700) }],
        ['先看新的順序，綠色是換過位置的', p => p.locator('[data-test^="order-row-"]')],
        ['可以就按「用這個順序」', T('order-apply')],
    ] },
    { id: 'expense', open: '/accounting', steps: [
        [D('打開下面的「記帳」，按「記一筆」', '左邊選「記帳」，按右上角的「記一筆」'), T('acc-add'), tap(T('acc-add'))],
        ['填金額，旁邊可以換幣別', p => p.locator('input[inputmode="decimal"], input[type="number"]'), async (p, k) => { await pick(p, k, p2 => p2.locator('input[inputmode="decimal"], input[type="number"]')).fill('1280'); await pick(p, k, p2 => p2.getByPlaceholder('e.g. 拉麵')).fill('一蘭拉麵'); await blur(p); await p.waitForTimeout(300) }],
        ['寫買了什麼', p => p.getByPlaceholder('e.g. 拉麵')],
        ['選誰付錢、分給誰', p => p.getByText('誰付錢？').locator('xpath=..')],
        ['按「儲存支出」', B('儲存支出')],
    ] },
    { id: 'settle', open: '/accounting', steps: [
        ['在記帳頁往下捲，「結算預覽」會先算好誰該給誰', T('preview-0')],
        ['大家都記完了，按「結算」鎖定金額', T('settle-lock')],
    ] },
    { id: 'checklist-template', open: '/checklist', steps: [
        ['在清單頁按「智慧清單」', T('open-checklist-template'), tap(T('open-checklist-template'))],
        ['選有沒有帶小孩、自駕、泡溫泉', T('tpl-flag-onsen')],
        ['不需要的取消勾選', T('tpl-group-行前準備')],
        ['按「加入」，全部放進清單', T('tpl-add')],
    ] },
    { id: 'guide-add', open: '/guides', steps: [
        [D('在「還沒排」找到想去的，按「排」', '點一個攻略，按「加入行程」'), D(T('guide-put'), B('加入行程')), async (p, k) => { await tap(D(T('guide-put'), B('加入行程')))(p, k) }],
        [D('每天離多遠都列好了，點一天就排進去', '選哪一天，再按「加入行程」'), D(T('put-4'), p => B('加入行程')(p).last())],
    ] },
    { id: 'taxi-card', open: '/conversation', steps: [
        ['在會話頁按「計程車卡」', T('open-taxi'), tap(T('open-taxi'))],
        ['挑要去的那一站', T('card-stop'), async (p, k) => { await p.locator('[data-test="card-all"]').click(); await p.waitForTimeout(400); await p.locator('[data-test="card-stop"]').filter({ hasText: '櫛田神社' }).click(); await p.waitForTimeout(500) }],
        ['按「轉向對方」，畫面會倒過來給對面的人看', T('card-flip')],
        ['按「唸出來」，用當地語言唸', T('taxi-speak')],
    ] },
    { id: 'food-card', open: '/conversation', steps: [
        ['在會話頁按「飲食卡」', T('open-food'), async (p, k) => { await tap(T('open-food'), T('food-shrimp'), T('food-shrimp'), T('food-beef'))(p, k) }],
        ['點一下是「不吃」，再點一下是「過敏」', T('food-shrimp')],
        ['按「拿給店員看」', T('food-show'), tap(T('food-show'))],
        ['請店員直接點「有」或「沒有」', T('food-no')],
    ] },
    { id: 'recap-cards', open: '/recap', steps: [
        ['在旅程回顧按「分享」', T('recap-share-open'), async (p, k) => { await tap(T('recap-share-open'))(p, k); await p.waitForTimeout(10000) }],
        ['選圖卡、影片或文字', T('recap-share-mode-cards')],
        ['選喜歡的樣式', T('recap-share-theme-collage')],
        [D('按最下面的按鈕分享出去', '按最下面的按鈕下載'), T('recap-share-go')],
    ] },
    { id: 'journal-edit', open: '/journal', steps: [
        [D('先在下面選第幾頁', '先在左邊或下面選第幾頁'), T('journal-page')],
        ['要放照片，按「照片」', T('journal-tool-photo')],
        ['還有文字、印章、阿琵、地圖、貼紙可以放', T('journal-tool-stamp')],
        ['做錯了按「復原」', T('journal-undo')],
        ['按「看成品」看完整的一頁，也能存成圖片', T('journal-read')],
    ] },
    { id: 'line-share', open: '/takeout', steps: [
        ['在「帶出去」選哪一天', T('takeout-day-2')],
        ['選要傳行程，還是結算結果', T('line-day')],
        ['按按鈕傳到 LINE，或複製文字', T('line-copy')],
    ] },
    { id: 'year-recap', open: '/passport', seed: { easy_trip_passport_v1: PASSPORT }, time: '2026-12-27T15:00:00+09:00', steps: [
        ['在旅行護照點最上面的大卡片', T('year-teaser'), async (p, k) => { await tap(T('year-teaser'))(p, k); await p.waitForTimeout(5000) }],
        ['左右滑看每一張', T('year-card-cover')],
        ['按「看動畫」', T('year-film'), async (p, k) => { await tap(T('year-film'))(p, k); await p.waitForTimeout(6000); await tap(T('film-screen'))(p, k) }],
        ['按「做成影片」', T('film-make'), async p => { await p.keyboard.press('Escape'); await p.waitForTimeout(400) }],
        ['按分享按鈕', T('year-share'), async (p, k) => { await tap(T('year-share'))(p, k); await p.waitForTimeout(3500) }],
        ['一次分享全部，或只要正在看的這一張', T('year-share-all')],
    ] },
    { id: 'wardrobe-home', open: '/wardrobe', seed: { 'easy_trip_wardrobe_v1:me': WARDROBE }, steps: [
        ['換一頂帽子，或換衣服、背景', T('gear-hat:cap'), tap(T('gear-hat:cap'))],
        ['喜歡就按「放主畫面」', T('wardrobe-home'), tap(T('wardrobe-home'))],
        ['選阿琵後面的背景：天氣和地點，或衣櫃的背景', p => p.locator('[aria-labelledby="home-back"]'), async (p, k) => { await p.goto(`${BASE}/today`); await p.waitForTimeout(3000) }],
        [D('中間的阿琵和今天頁就換上了', '左上角的頭像和今天頁就換上了'), D(T('quick-button'), T('nav-trips'))],
    ] },
]

/** 天氣用假的（每次拍都一樣），警報當作沒有 */
async function mock(ctx) {
    await ctx.route('https://api.open-meteo.com/**', r => {
        const day = new URL(r.request().url()).searchParams.get('start_date') || '2027-01-06', time = Array.from({ length: 24 }, (_, i) => `${day}T${String(i).padStart(2, '0')}:00`)
        return r.fulfill({ json: { daily: { time: [day], weather_code: [1], temperature_2m_max: [11], temperature_2m_min: [4], precipitation_probability_max: [10] }, hourly: { time, temperature_2m: time.map((_, i) => 4 + Math.round(7 * Math.sin(Math.max(0, i - 6) / 15 * Math.PI))), precipitation_probability: time.map(() => 10), weather_code: time.map(() => 1) } } })
    })
    await ctx.route('https://www.jma.go.jp/**', r => r.fulfill({ json: {} }))
}

async function shoot(browser, encoder, r, k, result) {
    const ctx = await browser.newContext({ ...DEVICES[k], timezoneId: 'Asia/Tokyo', locale: 'zh-TW', serviceWorkers: 'block', ignoreHTTPSErrors: true, geolocation: { latitude: 33.5902, longitude: 130.4207, accuracy: 20 }, permissions: ['geolocation'], reducedMotion: 'reduce' })
    try {
        await mock(ctx)
        await ctx.addInitScript(seed => {
            localStorage.setItem('has_seen_onboarding_v1', 'true')
            localStorage.setItem('app_tour_v1', 'done')
            for (const [key, v] of Object.entries(seed)) if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(v))
        }, r.seed || {})
        // 只能用 install：setFixedTime 會讓時間停住，有些畫面就沒反應
        await ctx.clock.install({ time: new Date(r.time || '2027-01-06T15:10:00+09:00') })
        const p = await ctx.newPage()
        p.setDefaultTimeout(6000)
        await p.goto(BASE + r.open)
        // 小通知會蓋住要圈的地方；手機「今天」的「復原」要留著
        if (!r.toast) await p.addStyleTag({ content: '[data-test="toasts"]{display:none}' })
        await p.waitForTimeout(3500)
        if (r.before) { await r.before(p, k); await p.waitForTimeout(1500) }
        const { width: w, height: h } = DEVICES[k].viewport, list = []
        let img = '', n = 0, scroll = ''
        for (const [text, mark, then] of r.steps) {
            const words = typeof text === 'string' ? text : text[k]
            if (words) {
                const el = pick(p, k, mark)
                await el.waitFor()
                const box0 = await el.boundingBox()
                // 被導覽列蓋住或在畫面外：捲到中間
                if (box0.y < 60 || box0.y + box0.height > h - (k === 'phone' ? 130 : 20)) { await el.evaluate(e => { if (getComputedStyle(e).position !== 'fixed') e.scrollIntoView({ block: 'center' }) }); await p.waitForTimeout(500) }
                const b = await el.boundingBox(), at = `${Math.round(b.x)},${Math.round(b.y)}`
                const moved = scroll !== await p.evaluate(() => [...document.querySelectorAll('*')].map(e => e.scrollTop || '').join(''))
                if (!img || moved) {
                    img = `${r.id}-${++n}-${k}`
                    const png = await p.screenshot()
                    const webp = await encoder.evaluate(async src => { const im = new Image(); im.src = src; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d').drawImage(im, 0, 0); return c.toDataURL('image/webp', .72).split(',')[1] }, `data:image/png;base64,${png.toString('base64')}`)
                    fs.writeFileSync(path.join(OUT, `${img}.webp`), Buffer.from(webp, 'base64'))
                    scroll = await p.evaluate(() => [...document.querySelectorAll('*')].map(e => e.scrollTop || '').join(''))
                }
                const x0 = Math.max(0, b.x), y0 = Math.max(0, b.y), pct = (v, all) => +(v / all * 100).toFixed(2)
                list.push({ text: words, img, mark: [pct(x0, w), pct(y0, h), pct(Math.min(w, b.x + b.width) - x0, w), pct(Math.min(h, b.y + b.height) - y0, h)] })
                if (process.env.DEBUG) console.log(r.id, k, at)
            }
            if (then) { await then(p, k); await p.waitForTimeout(500); img = '' }
        }
        result[r.id] = { ...result[r.id], [k]: list }
        console.log('✓', r.id, k, list.length)
    } catch (e) {
        console.log('✗', r.id, k, e.message.split('\n').slice(0, 3).join(' '))
        process.exitCode = 1
    } finally { await ctx.close() }
}

;(async () => {
    const only = process.argv.slice(2), jobs = RECIPES.filter(r => !only.length || only.includes(r.id)).flatMap(r => Object.keys(DEVICES).map(k => [r, k]))
    fs.mkdirSync(OUT, { recursive: true })
    const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1,localhost' } : undefined
    const browser = await chromium.launch({ proxy, args: ['--lang=zh-TW'], env: { ...process.env, LANGUAGE: 'zh_TW', LANG: 'zh_TW.UTF-8' } }), encoder = await browser.newPage(), result = {}
    await Promise.all(Array.from({ length: 4 }, async () => { for (let j; (j = jobs.shift());) await shoot(browser, encoder, ...j, result) }))
    await browser.close()
    const old = fs.existsSync(JSON_FILE) ? JSON.parse(fs.readFileSync(JSON_FILE, 'utf8')) : {}
    const all = Object.fromEntries(RECIPES.map(r => [r.id, { ...old[r.id], ...result[r.id] }]).filter(([, v]) => v.phone && v.desktop))
    fs.writeFileSync(JSON_FILE, `${JSON.stringify(all, null, 1)}\n`)
    // 沒用到的舊圖刪掉
    const used = new Set(Object.values(all).flatMap(v => [...v.phone, ...v.desktop].map(s => `${s.img}.webp`)))
    for (const f of fs.readdirSync(OUT)) if (!used.has(f)) fs.unlinkSync(path.join(OUT, f))
})()
