/**
 * 把分享影片輸出成 mp4。先開 `npx vite --port 5199`，再：
 *   python3 scripts/intro-music.py /tmp/play.wav city play        （旅程結束後：cafe memory）
 *   node scripts/share-films/render.cjs play portrait /tmp/play.wav out.mp4
 * 一格一格定住畫面再截圖，所以每次輸出都一樣，不會掉格。
 */
const { chromium } = require('playwright')
const { spawnSync } = require('child_process')
const fs = require('fs'), os = require('os'), path = require('path')

const [, , film, side, wav, out] = process.argv
const [width, height] = side === 'portrait' ? [1080, 1920] : [1920, 1080]
const FPS = 30, JOBS = Number(process.env.JOBS) || os.cpus().length
const dir = fs.mkdtempSync(path.join(os.tmpdir(), `film-${film}-`))

;(async () => {
  const browser = await chromium.launch()
  let next = 0, total = 0, frames = Infinity
  await Promise.all(Array.from({ length: JOBS }, async () => {
    // 畫面照手機、筆電的大小排版再放大，線條和字才清楚
    const scale = side === 'portrait' ? 3 : 1.5
    const page = await browser.newPage({ viewport: { width: width / scale, height: height / scale }, deviceScaleFactor: scale })
    page.on('pageerror', e => { throw e })
    await page.goto(`http://localhost:5199/scripts/share-films/index.html?film=${film}`)
    await page.waitForFunction('window.total')
    total = await page.evaluate('total')
    frames = total * FPS
    while (next < frames) {
      const i = next++
      await page.evaluate(t => {
        window.film.at(t, false)
        for (const a of document.getAnimations()) if (a instanceof CSSAnimation) { a.pause(); a.currentTime = t * 1000 }
      }, i / FPS)
      await page.screenshot({ path: path.join(dir, `${String(i).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 95 })
    }
  }))
  await browser.close()
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', path.join(dir, '%05d.jpg'), '-i', wav, '-t', String(total),
    '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '23', '-profile:v', 'high',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    '-af', `afade=t=out:st=${total - 1}:d=1`, '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', out], { stdio: 'inherit' })
  fs.rmSync(dir, { recursive: true })
  if (r.status) process.exit(r.status)
  console.log(out, `${total} 秒`, `${(fs.statSync(out).size / 1e6).toFixed(1)} MB`)
})()
