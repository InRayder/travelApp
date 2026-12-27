/**
 * 隔離框的電腦版檢查：npm run build 之後跑 node scripts/isolation-check.cjs
 * 自己開伺服器放 dist，記下每一個連線（含 WebRTC 用的 UDP），和頁面自己說的結果互相對照。
 * 沒有過就回傳 1。需要 playwright。
 */
const http = require('http'), dgram = require('dgram'), fs = require('fs'), path = require('path'), os = require('os')
const { chromium } = require('playwright')
const dist = path.join(__dirname, '../dist')
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' }
const shot = process.argv[2]

/** 每個情境一台伺服器，連線才分得清楚是誰的 */
async function serve(port) {
    const hits = new Set()
    const app = http.createServer((q, r) => {
        const p = new URL(q.url, 'http://x').pathname
        if (p.startsWith('/isolation/')) { hits.add(p); r.setHeader('access-control-allow-origin', '*') }
        const f = path.join(dist, path.normalize(p))
        r.setHeader('content-type', TYPE[path.extname(p)] || 'application/octet-stream')
        if (p !== '/isolation/hit.html') r.setHeader('content-security-policy', "frame-ancestors 'self'; object-src 'none'; base-uri 'self'")
        if (p.endsWith('.sse')) { r.setHeader('content-type', 'text/event-stream'); return r.end(':ok\n\n') }
        fs.existsSync(f) && fs.statSync(f).isFile() ? fs.createReadStream(f).pipe(r) : (r.statusCode = 404, r.end())
    })
    await new Promise(r => app.listen(port, r))
    return hits
}

(async () => {
    let udp = 0
    const u = dgram.createSocket('udp4'); u.on('message', () => udp++); u.bind(3478)
    // 無痕視窗不做預先連線，會誤以為擋住了，所以要用一般的設定檔；不走代理，才看得到查了哪些網域
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'iso-'))
    const looked = q => [...new Set(fs.readFileSync(path.join(tmp, `${q}.json`), 'utf8').match(/iso-pre-[a-z]+\.invalid/g) || [])]
    const open = async (port, q) => {
        const hits = await serve(port)
        const b = await chromium.launchPersistentContext(path.join(tmp, `p${port}`), {
            channel: 'chromium', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2,
            ignoreDefaultArgs: ['--disable-background-networking'], args: ['--no-proxy-server', `--log-net-log=${path.join(tmp, `${port}.json`)}`]
        })
        const p = await b.newPage()
        await p.goto(`http://127.0.0.1:${port}/isolation.html${q}`)
        await p.click('#start')
        await p.waitForSelector('body[data-report]', { timeout: 60000 })
        return { hits, p, b, report: await p.evaluate(() => document.body.dataset.report), summary: await p.innerText('#summary') }
    }
    const safe = await open(5310, '?safe')
    const safeUdp = udp
    console.log('只跑隔離框：', safe.summary.replace(/\n/g, ' '), '｜伺服器收到', [...safe.hits].join(' ') || '0', '｜UDP', safeUdp)
    const full = await open(5311, '')
    console.log('對照：', full.summary.replace(/\n/g, ' '), '｜伺服器收到', [...full.hits].join(' '), '｜UDP', udp - safeUdp)
    console.log(full.report)
    await full.p.click('#hang')
    await full.p.waitForSelector('body[data-hang]', { timeout: 20000 })
    console.log(await full.p.innerText('#hang-result'))
    if (shot) await full.p.screenshot({ path: shot, fullPage: true })
    await Promise.all([safe.b.close(), full.b.close()])
    const leaked = looked(5310), control = looked(5311)
    fs.rmSync(tmp, { recursive: true, force: true })
    console.log('預先連線查了哪些網域：只跑隔離框', leaked.join(' ') || '0', '｜對照', control.join(' ') || '0')
    const ok = !leaked.length && control.length > 0 && !safe.hits.size && !safeUdp && /沒有漏/.test(safe.summary) && /沒有漏/.test(full.summary) && full.hits.size > 0 && udp > safeUdp
    console.log(ok ? '通過' : '沒過')
    process.exit(ok ? 0 : 1)
})()
