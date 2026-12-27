/**
 * 把 App 畫每日桌布的程式打包給伺服器用（iPhone 每天自動換桌布，/api/wallpaper）。
 * 改了桌布、阿琵、背景或今天頁的圖之後重跑，產出的 api/_lib/wallpaperArt.js 要一起提交：
 *   npm run build:wallpaper
 * 忘了跑，wallpaperArt.test.js 會失敗。
 */
import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
export const OUT = `${root}api/_lib/wallpaperArt.js`

export async function bundle() {
    const { outputFiles } = await build({
        absWorkingDir: root,
        entryPoints: ['scripts/wallpaper/entry.ts'],
        inject: ['scripts/wallpaper/host.mjs'],
        external: ['@napi-rs/canvas'],
        loader: { '.css': 'empty' },
        bundle: true, format: 'esm', platform: 'node', target: 'node20', minify: true, charset: 'utf8', legalComments: 'none', write: false, outfile: OUT,
        banner: { js: '// 自動產生，不要手改：npm run build:wallpaper' },
    })
    return outputFiles[0].text
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const { writeFile } = await import('node:fs/promises')
    const code = await bundle()
    await writeFile(OUT, code)
    console.log(`api/_lib/wallpaperArt.js ${Math.round(code.length / 1024)} KB`)
}
