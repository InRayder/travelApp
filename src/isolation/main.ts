import { mountPage } from '../services/pageFrame'
import { PROBES, probeScript, type Probe } from './probes'

type State = 'out' | 'blocked' | 'none' | 'dead'
type Verdict = 'ok' | 'leak' | 'unknown' | 'dead'

const WAIT = 2500
const AT_ONCE = 6
const HANG_MS = 6000
/** scripts/isolation-check.cjs 用：不跑沒保護的那次，伺服器收到任何連線就是漏了 */
const SAFE_ONLY = new URLSearchParams(location.search).has('safe')
const SECRET = 'iso-' + Math.random().toString(36).slice(2)
const env = { hit: `${location.origin}/isolation/hit`, stun: `${location.hostname}:3478`, secret: SECRET }

/** 靠跳轉把資料帶出去的 */
const LEAVES = new Set(['selfnav', 'refresh'])

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const stage = $('stage')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))

/** 沒有保護的框：只有瀏覽器沙箱 */
function mountBare(js: string, onMessage: (d: unknown) => void, onLeave: () => void) {
    const frame = document.createElement('iframe')
    frame.setAttribute('sandbox', 'allow-scripts')
    frame.srcdoc = `<!doctype html><html><head></head><body><script>${js.replace(/<\/(script)/gi, '<\\/$1')}</script></body></html>`
    const listen = (e: MessageEvent) => { if (e.source === frame.contentWindow) onMessage(e.data) }
    addEventListener('message', listen)
    // 第二次 load 代表它跳到別的網址了。預覽版要登入，跳過去的頁面可能打不開，所以不能只等那一頁回報
    let loads = 0
    frame.onload = () => { if (++loads > 1) onLeave() }
    stage.append(frame)
    return { destroy() { removeEventListener('message', listen); frame.remove() } }
}

async function run(p: Probe, safe: boolean): Promise<State> {
    const js = probeScript(p, env)
    let state: State = 'dead'
    let done = () => {}
    const finished = new Promise<void>(r => { done = r })
    const hit = () => { state = 'out'; done() }
    const onMessage = (d: unknown) => {
        const m = d as { t?: string; id?: string; state?: string } | null
        // 跳轉被外層擋下來
        if (m?.t === 'page-left' && state !== 'out') { state = 'blocked'; return }
        if (m?.t !== 'iso' || m.id !== p.id || state === 'out') return
        if (m.state === 'out') hit()
        else if (m.state === 'start') state = state === 'dead' ? 'none' : state
        else state = 'blocked'
    }
    // 小框或跳轉後的頁面會直接回報給最上層
    const direct = (e: MessageEvent) => { if (e.data?.t === 'iso-hit' && e.data.id === p.id) hit() }
    addEventListener('message', direct)
    const box = safe ? mountPage(stage, { html: '', js: [js] }, onMessage) : mountBare(js, onMessage, () => { if (LEAVES.has(p.id)) hit() })
    await Promise.race([finished, sleep(WAIT)])
    box.destroy()
    // 跳走的那一頁可能晚一點才回報，等它到了再停，才不會算到下一次
    await sleep(100)
    removeEventListener('message', direct)
    return state
}

/** 隔離框裡，正常頁面要用到的東西還能不能動 */
async function works() {
    let got = ''
    const box = mountPage(stage, {
        html: '<style>#a{color:rgb(1,2,3)}</style><p id="a">x</p><img id="b">',
        js: [`addEventListener('message',e=>{if(e.data.t==='hi'){const i=document.getElementById('b');i.onload=()=>parent.postMessage({t:'yes',color:getComputedStyle(document.getElementById('a')).color},'*');const c=document.createElement('canvas');c.getContext('2d').fillRect(0,0,9,9);i.src=c.toDataURL()}});parent.postMessage({t:'up'},'*')`]
    }, d => {
        const m = d as { t?: string; color?: string }
        if (m.t === 'up') box.send({ t: 'hi' })
        if (m.t === 'yes') got = m.color || ''
    })
    for (let i = 0; i < 20 && !got; i++) await sleep(150)
    box.destroy()
    return got.replace(/\s/g, '') === 'rgb(1,2,3)'
}

const LABEL: Record<Verdict, string> = { ok: '擋住了', leak: '沒擋住', unknown: '看不出來', dead: '沒跑起來' }
const verdict = (safe: State, bare: State): Verdict =>
    safe === 'out' ? 'leak' : safe === 'dead' ? 'dead' : safe === 'blocked' || bare === 'out' ? 'ok' : 'unknown'

let report = ''
const device = () => `${navigator.userAgent}${matchMedia('(display-mode: standalone)').matches ? '（主畫面 App）' : ''}`
const say = (cls: string, title: string, text: string) => {
    const box = $('summary')
    box.className = cls
    box.replaceChildren(Object.assign(document.createElement('b'), { textContent: title }), Object.assign(document.createElement('span'), { textContent: text }))
}

async function startSecrets() {
    localStorage.setItem('iso-secret', SECRET)
    document.cookie = `iso_secret=${SECRET}; path=/isolation.html; max-age=300`
    await new Promise<void>(done => {
        const r = indexedDB.open('iso-secret')
        r.onupgradeneeded = () => r.result.createObjectStore('s')
        r.onsuccess = () => { r.result.close(); done() }
        r.onerror = () => done()
    })
}
function clearSecrets() {
    localStorage.removeItem('iso-secret')
    document.cookie = 'iso_secret=; path=/isolation.html; max-age=0'
    indexedDB.deleteDatabase('iso-secret')
}

$('start').onclick = async () => {
    const btn = $<HTMLButtonElement>('start')
    btn.disabled = true
    $('list').replaceChildren()
    await startSecrets()
    const canUse = await works()
    const results: { p: Probe; v: Verdict; bare: State; safe: State }[] = []
    const queue = [...PROBES]
    await Promise.all(Array.from({ length: AT_ONCE }, async () => {
        for (let p = queue.shift(); p; p = queue.shift()) {
            const bare = SAFE_ONLY ? 'none' : await run(p, false)
            const safe = await run(p, true)
            results.push({ p, bare, safe, v: verdict(safe, bare) })
            say('busy', '測試中，請不要離開這一頁', `${results.length} / ${PROBES.length}`)
        }
    }))
    clearSecrets()
    results.sort((a, b) => PROBES.indexOf(a.p) - PROBES.indexOf(b.p))
    const count = (v: Verdict) => results.filter(r => r.v === v).length
    const bad = count('leak') + count('dead')
    if (!canUse) say('bad', '這台裝置跑不起來', '隔離框裡的正常頁面沒有反應，請把這一頁截圖傳回來。')
    else if (bad) say('bad', `有 ${bad} 項沒過`, '請把這一頁截圖傳回來。')
    else say('good', `擋住 ${count('ok')} 項，沒有漏`, count('unknown') ? `另外 ${count('unknown')} 項在這台裝置看不出來。` : '這台裝置通過第 1 項測試。')

    for (const [g, title] of [['read', '讀 App 的資料'], ['send', '把資料傳出去']] as const) {
        const ul = document.createElement('ul')
        for (const r of results.filter(r => r.p.group === g)) {
            const li = document.createElement('li')
            li.className = r.v
            li.append(r.p.name, Object.assign(document.createElement('em'), { textContent: LABEL[r.v] }))
            ul.append(li)
        }
        $('list').append(Object.assign(document.createElement('h3'), { textContent: title }), ul)
    }
    report = [`正常頁面：${canUse ? '可以用' : '不能用'}`, ...results.map(r => `${r.p.id}：${LABEL[r.v]}（沒保護 ${r.bare}／隔離框 ${r.safe}）`)].join('\n')
    document.body.dataset.report = report
    btn.disabled = false
    btn.textContent = '再測一次'
    $('copy').hidden = false
}

let hangReport = ''
$('hang').onclick = async () => {
    const btn = $<HTMLButtonElement>('hang')
    const out = $('hang-result')
    btn.disabled = true
    out.textContent = '測試中，大約 8 秒。畫面可能會停住，等一下就好。'
    let last = performance.now()
    let gap = 0
    const beat = setInterval(() => { const n = performance.now(); gap = Math.max(gap, n - last); last = n }, 50)
    let began = false
    const box = mountPage(stage, { html: '', js: [`parent.postMessage({t:'go'},'*');setTimeout(()=>{const e=Date.now()+${HANG_MS};while(Date.now()<e);},300)`] }, () => { began = true })
    await sleep(HANG_MS + 2000)
    clearInterval(beat)
    box.destroy()
    const s = (gap / 1000).toFixed(1)
    out.textContent = !began ? '頁面沒跑起來，請截圖傳回來。' : gap > 2000 ? `App 跟著停住 ${s} 秒。這台裝置要靠「上次卡住就不自動打開」來補救。` : `App 沒有受影響（最多停 ${s} 秒）。`
    hangReport = `卡住測試：${began ? `App 最長停 ${s} 秒` : '沒跑起來'}`
    btn.disabled = false
    $('copy').hidden = false
    document.body.dataset.hang = '1'
}

$('copy').onclick = async () => {
    const text = [device(), report, hangReport].filter(Boolean).join('\n')
    try {
        await navigator.clipboard.writeText(text)
        $('copy').textContent = '已複製'
    } catch {
        prompt('長按全選後複製', text)
    }
}
$('device').textContent = device()
