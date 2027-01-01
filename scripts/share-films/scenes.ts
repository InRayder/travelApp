/**
 * 分享影片：在 App 裡依朋友在乎的事挑一支傳出去。這裡只拿來輸出 mp4，不會進 App。
 * 每幕只有一句重點：第一行小字、第二行大字加螢光筆（hot），第二行最多 6 個字。
 */
import QRCode from 'qrcode'
import { AP_CHEER, AP_LOST, AP_SITTING } from '../../src/components/mascot/apei'

import { line, sceneOf } from '../../src/components/intro/films'
import { photo } from '../../src/components/intro/scenesMore'
import { C, E, INK, MU, P, R, RED, T, W, at, drop, go, ground, heart, k, pal, pop, press, show, type Move, type SceneDraft } from '../../src/components/intro/kit'

const GREY = '#6B655B', BLUE = '#5B84B1', PINK = '#E58AA0'

const hot = (id: string, a: string, b: string, mark?: string): SceneDraft => ({ ...sceneOf(id), title: [a, b], sub: undefined, hot: true, mark })
const qr = (x: number, y: number, size: number) => {
  const m = QRCode.create('https://apipitrip.com', { errorCorrectionLevel: 'M' }).modules, u = size / m.size
  let d = ''
  for (let r = 0; r < m.size; r++) for (let c = 0; c < m.size; c++) if (m.get(r, c)) d += `M${(c * u).toFixed(2)} ${(r * u).toFixed(2)}h${(u + .05).toFixed(2)}v${(u + .05).toFixed(2)}h-${(u + .05).toFixed(2)}z`
  return at(x, y, 1, R(-14, -14, size + 28, size + 28, '#FFFFFF', 14) + P(d, INK))
}

const bored: SceneDraft = {
  id: 'bored', d: 4, key: 3, bg: '#D5D2CA', ink: INK, hot: true, title: ['每天照表走', '有點無聊？'],
  art() {
    const rows = ['景點', '拍照', '午餐', '景點', '拍照', '回飯店']
    return ground(440, '#BDB9AF') + k('pp', at(84, 20, 1, R(0, 0, 232, 300, W, 6) + R(0, 0, 232, 44, '#A8A49A', 6) + T(18, 30, '第 3 天 行程表', 19, W)
      + rows.map((n, i) => T(20, 80 + i * 38, `${9 + i * 2}:00`, 17, GREY) + T(92, 80 + i * 38, n, 19) + R(186, 64 + i * 38, 22, 22, 'none', 4, 'stroke="#A8A49A" stroke-width="3"') + k('ok o' + i, P(`M189 ${75 + i * 38}l7 8 13-17`, 'none', GREY, 4))).join('')))
      + k('ap', at(120, 268, .96, AP_SITTING)) + [0, 1, 2].map(i => k('zz z' + i, T(282 + i * 26, 300 - i * 34, 'z', 30 + i * 12, GREY))).join('')
  },
  moves: [drop('.pp', .2, -300, .6), ...[0, 1, 2, 3, 4, 5].map(i => show('.o' + i, .9 + i * .3, .1)), go('.ap', .4, .5, 'translateY(240px)', 'none', E.back),
    ...[0, 1, 2].map(i => pop('.z' + i, 1.9 + i * .35, .4)), ['.pp', 3.3, .5, { transform: ['none', 'translateY(460px) rotate(24deg)'] }, E.in]]
}

const lot: SceneDraft = {
  id: 'lot', d: 4, key: 3.5, bg: '#F2B8A8', ink: INK, hot: true, title: ['晚餐吃什麼？', '抽一支就好'],
  art() {
    const stick = (x: number, r: number, h: number) => at(x, 300, 1, R(-7, -h, 14, h + 20, '#E8C98A', 6) + R(-7, -h, 14, 20, RED, 6), r)
    return ground(446, '#D98F7C')
      
      + k('st', R(193, 176, 14, 128, '#E8C98A', 6) + R(193, 176, 14, 24, RED, 6))
      + k('tb', stick(168, -12, 92) + stick(186, -5, 108) + stick(206, 3, 100) + stick(226, 10, 90) + P('M138 272h124l-10 158c-1 12-11 18-22 18h-60c-11 0-21-6-22-18z', '#B5651D') + P('M138 272h124v22H138z', '#8A4A14') + R(168, 318, 64, 92, W, 6) + T(200, 358, '阿琵', 24, INK, 'middle') + T(200, 390, '抽籤', 24, RED, 'middle'))
      + k('cd', at(50, 30, 1, R(0, 0, 300, 178, W, 18) + `<svg x="18" y="18" width="110" height="110" viewBox="0 0 110 110">${R(0, 0, 110, 110, '#F6CF57', 12) + P('M18 52h74c0 30-16 42-37 42S18 82 18 52z', RED) + P('M14 52h82', 'none', INK, 6) + P('M30 46c8-10 16 4 24-6s16 4 24-4', 'none', W, 6) + C(44, 42, 8, '#FFFDF6') + C(44, 42, 4, '#F2A93B') + P('M68 44l24-30', 'none', '#7B4A3A', 4)}</svg>`
        + T(146, 46, '今晚就吃', 17, GREY) + T(146, 82, '巷口拉麵', 30) + T(146, 110, '走路 6 分', 18, '#4B6E40') + k('go', R(18, 138, 264, 30, MU, 15) + T(150, 160, '排進今天', 18, INK, 'middle'))))
      + k('p1', at(-10, 318, .74, AP_CHEER)) + k('p2', at(410, 318, .74, `<g transform="scale(-1 1)">${pal(AP_CHEER, BLUE)}</g>`))
  },
  moves: [go('.tb', .2, .45, 'translateY(260px)', 'none', E.back), ['.tb', .75, .8, { transform: ['none', 'rotate(-9deg)', 'rotate(9deg)', 'rotate(-9deg)', 'rotate(9deg)', 'none'] }, E.lin],
    ['.st', 1.45, .45, { transform: ['translateY(110px)', 'translateY(-40px) rotate(8deg)'], opacity: [0, 1, 1, 1] }, E.out], ['.st', 1.95, .2, { opacity: [1, 0] }, E.lin],
    ['.cd', 1.9, .45, { transform: ['translateY(120px) scale(.1)', 'none'], opacity: [0, 1] }, E.back], press('.go', 2.9), go('.p1', .5, .5, 'translateY(240px)', 'none', E.back), go('.p2', .65, .5, 'translateY(240px)', 'none', E.back)]
}

const solo: SceneDraft = {
  id: 'solo', d: 6, key: 5.2, bg: '#2F4A4A', ink: W, mark: RED, hot: true, title: ['一個人旅行', '有人寫信來'],
  art() {
    const tree = (x: number, s: number) => at(x, 430, s, R(-5, -40, 10, 44, '#5A4634') + P('M0-130c30 0 40 30 34 52 10 20-8 42-34 42s-44-22-34-42c-6-22 4-52 34-52z', '#3F6660'))
    return C(30, 48, 22, '#F6E7B8') + ground(430, '#3B5A4E') + tree(20, 1.2) + tree(-120, 1.5) + tree(392, 1.1) + tree(520, 1.5) + P('M150 500c10-40 60-50 110-70', 'none', '#6F8C74', 26)
      + k('lt', at(64, 20, 1, R(0, 0, 272, 250, '#FFF8E6', 6) + T(24, 44, '給今天走到這裡的你：', 18, GREY) + [['昨天我也站在這裡，', 84], ['等一班沒搭上的電車。', 116], ['幫我拍一張，', 158], ['你眼前的紅色好嗎？', 190]].map(([t, y], i) => k('ln n' + i, T(24, y as number, t as string, 22))).join('') + T(248, 228, '昨天的旅人', 16, RED, 'end')))
      + k('ev', `<svg x="96" y="190" width="208" height="150" viewBox="0 0 208 150">${R(0, 0, 208, 150, '#E8C98A', 8) + P('M0 8l104 76L208 8', 'none', '#B98F4A', 5) + P('M0 146l76-66M208 146l-76-66', 'none', '#D2AC68', 4) + C(104, 84, 22, RED) + heart(104, 84, 1.1).replace(RED, '#F2B8A8')}</svg>`)
      + k('ap', at(26, 318, .84, AP_SITTING))
      + k('gh', `<g opacity=".55">${at(372, 324, .8, `<g transform="scale(-1 1)">${pal(AP_SITTING, '#A9C4C0')}</g>`)}</g>`)
  },
  moves: [go('.ap', .2, .5, 'translate(-260px,0)', 'none', E.out), drop('.ev', .7, -320, .6), ['.ev', 1.8, .35, { transform: ['none', 'translateY(40px) scale(.5)'], opacity: [1, 0] }, E.in],
    ['.lt', 1.9, .5, { transform: ['translateY(150px) scale(.4)', 'none'], opacity: [0, 1] }, E.back], ...[0, 1, 2, 3].map((i): Move => show('.n' + i, 2.4 + i * .4, .3)), ['.gh', 4.3, .8, { opacity: [0, 1], transform: ['translateX(60px)', 'none'] }, E.out]]
}

const dusty: SceneDraft = {
  id: 'dusty', d: 4, key: 3, bg: '#D5D2CA', ink: INK, hot: true, title: ['旅行的照片', '躺在手機裡？'],
  art() {
    const n = Array.from({ length: 15 }, (_, i) => at(24 + (i % 3) * 66, 62 + Math.floor(i / 3) * 52, 1, photo((i * 5 + 1) % 6, 62, 48))).join('')
    return ground(446, '#BDB9AF') + k('ph', at(86, 20, 1, R(0, 0, 232, 404, INK, 30) + R(10, 10, 212, 384, W, 22) + T(24, 46, '相簿', 20) + T(208, 46, '1,284 張', 15, GREY, 'end') + `<g style="filter:grayscale(1) opacity(.55)">${n}</g>` + R(10, 330, 212, 64, '#EFEBDF', 0) + T(116, 370, '好久沒打開了', 18, GREY, 'middle')))
      + k('wb', P('M88 22c40 10 70 30 92 92M88 22c10 40 30 70 60 110M118 32c-2 20-12 30-26 34M146 52c-6 30-24 50-50 58M170 88c-14 26-36 42-62 48', 'none', '#FFFFFF', 3))
      + [[60, 120], [330, 90], [350, 220], [44, 260], [300, 40]].map(([x, y], i) => k('du u' + i, C(x, y, 5 + i % 3 * 2, '#FFFFFF'))).join('') + k('ap', at(236, 300, .86, AP_LOST))
  },
  moves: [go('.ph', .2, .5, 'translateY(460px)', 'none', E.out), show('.wb', 1.1, .5), ...[0, 1, 2, 3, 4].map((i): Move => ['.u' + i, .8 + i * .15, 3, { opacity: [0, .9, 0], transform: ['none', 'translate(20px,90px)'] }, E.lin]), go('.ap', .7, .5, 'translateX(240px)', 'none', E.back),
    ['.ph', 2.9, .6, { transform: ['none', 'rotate(-3deg)', 'rotate(3deg)', 'rotate(-3deg)', 'none'] }, E.lin]]
}

const actual: SceneDraft = {
  id: 'actual', d: 4, key: 3.4, bg: '#A9D3DD', ink: INK, hot: true, title: ['計畫和實際', '差了多少？'],
  art() {
    const row = (i: number, n: string, a: number, aw: number, b: number, bw: number, t: string, c: string) => at(0, 74 + i * 66, 1, T(18, 24, n, 17) + k('a a' + i, R(104 + a * .68, 6, aw * .68, 16, '#CFC6B1', 8)) + k('b b' + i, R(104 + b * .68, 28, bw * .68, 16, c, 8)) + k('t t' + i, T(358, 42, t, 14, c === '#5E8C52' ? '#4B6E40' : RED, 'end')))
    return ground(452, '#7FB2C2') + k('cd', at(12, 6, 1, R(0, 0, 376, 346, W, 18) + T(18, 38, '第 2 天', 22) + R(210, 22, 22, 14, '#CFC6B1', 7) + T(238, 35, '計畫', 14, GREY) + R(288, 22, 22, 14, '#5E8C52', 7) + T(316, 35, '實際', 14, GREY)
      + row(0, '太宰府', 0, 70, 6, 74, '準時', '#5E8C52') + row(1, '參道小吃', 76, 40, 84, 96, '多吃 1 小時', RED) + row(2, '由布院', 130, 70, 182, 48, '晚到', RED) + row(3, '溫泉旅館', 200, 40, 200, 40, '準時', '#5E8C52')))
      + k('ap', at(226, 330, .8, AP_CHEER)) + k('bb', at(24, 372, 1, R(0, 0, 196, 56, W, 16) + P('M190 20l22 10-22 10z', W) + T(98, 36, '原來都在吃', 22, INK, 'middle')))
  },
  moves: [drop('.cd', .2, -340, .5), ...[0, 1, 2, 3].map((i): Move => ['.a' + i, .7 + i * .15, .35, { transform: ['scaleX(0)', 'none'], transformOrigin: ['0 50%', '0 50%'] }, E.out]), ...[0, 1, 2, 3].map((i): Move => ['.b' + i, 1.3 + i * .25, .4, { transform: ['scaleX(0)', 'none'], transformOrigin: ['0 50%', '0 50%'] }, E.out]),
    ...[0, 1, 2, 3].map(i => show('.t' + i, 1.6 + i * .25, .15)), go('.ap', .5, .5, 'translateY(240px)', 'none', E.back), pop('.bb', 2.7, .4)]
}

const end = (id: string, title: string[], bg: string): SceneDraft => ({
  id, d: 6, key: 5, bg, ink: INK, hot: true, title,
  art: () => ground(440, '#EBCB8B') + k('cd', at(92, 14, 1, R(0, 0, 216, 290, W, 22) + qr(32, 32, 152) + T(108, 236, 'apipitrip.com', 25, INK, 'middle') + T(108, 266, '不用下載，掃了就能試', 15, GREY, 'middle')))
    + k('p1', at(-22, 318, .66, pal(AP_CHEER, PINK))) + k('p2', at(422, 318, .66, `<g transform="scale(-1 1)">${pal(AP_CHEER, BLUE)}</g>`)) + k('ap', at(114, 306, .78, AP_SITTING)),
  moves: [drop('.cd', .3, -360, .6), ['.ap', .8, .5, { transform: ['translateY(260px)', 'none'] }, E.back], go('.p1', 1.1, .5, 'translateY(260px)', 'none', E.back), go('.p2', 1.3, .5, 'translateY(260px)', 'none', E.back),
    ...[2, 3, 4].flatMap((t): Move[] => [['.p1', t, .5, { transform: ['none', 'translateY(-26px)', 'none'] }, E.io], ['.p2', t + .5, .5, { transform: ['none', 'translateY(-26px)', 'none'] }, E.io]])]
})

export const SHARE: Record<string, ReturnType<typeof line>> = {
  /** 旅途中更好玩，48 秒 */
  play: line([bored, sceneOf('logo'), hot('next', '現在該去哪', '一看就知道'), lot, hot('secret', '旅伴之中', '有一個臥底', RED), hot('story', '整趟旅行', '玩同個故事', RED), hot('games', '等車、等上菜', '拿出來玩', '#FFFDF6'), solo, hot('meet', '逛街走散了', '傳個碰面點', RED), end('end-play', ['下一趟', '玩得不一樣'], '#CFE6EE')]),
  /** 旅程結束後，42 秒 */
  memory: line([dusty, sceneOf('logo'), hot('recap', '這趟走多遠', '自動算好了', RED), actual, hot('book', '日記和照片', '變成一本書', RED), hot('collect', '去過的地方', '變成貼紙', '#FFFDF6'), hot('year', '一整年的旅行', '一次回顧'), end('end-memory', ['這趟旅行', '好好收起來'], '#F3E7CA')])
}
