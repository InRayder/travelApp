/**
 * 範例行程的想去池：三位旅伴對攻略投的票（想去、都可以、不想去、最想去）和留言，讓新使用者看得到投票排序與留言。
 * 旅伴用固定的假 id，名字放在 names 裡（本機行程沒有雲端成員可以對）。
 */
import type { Pick, PoolComment } from '../services/ideaPool'

export const EXAMPLE_POOL_NAMES: Record<string, string> = { ex_mei: '小美', ex_kai: '阿凱' }

export const EXAMPLE_POOL: { votes: Record<string, Record<string, Pick>>; comments: PoolComment[] } = {
    votes: {
        me: { guide_yufuin: 'must', guide_yatai: 'love', guide_dazaifu: 'love', guide_itoshima: 'love' },
        ex_mei: { guide_yufuin: 'love', guide_itoshima: 'must', guide_tenjin: 'love', guide_lalaport: 'love', guide_yanagawa: 'must', guide_beppu: 'ok', guide_uminonakamichi: 'no' },
        ex_kai: { guide_yatai: 'must', guide_mojiko: 'love', guide_karato: 'must', guide_ichiran: 'love', guide_beppu: 'love', guide_yanagawa: 'love', guide_uminonakamichi: 'ok' },
    },
    comments: [
        { id: 'ex_c1', guideId: 'guide_yufuin', uid: 'ex_mei', name: '小美', text: '金鱗湖的霧要早上去才有，我們搭第一班由布院之森好不好？', createdAt: '2026-12-01T12:10:00.000Z' },
        { id: 'ex_c2', guideId: 'guide_yufuin', uid: 'me', name: '我', text: '好！順便查了日歸溫泉，三個人一起約 3,000 円。', createdAt: '2026-12-01T12:30:00.000Z' },
        { id: 'ex_c3', guideId: 'guide_itoshima', uid: 'ex_mei', name: '小美', text: '夫婦岩配夕陽一定要！我可以開車。', createdAt: '2026-12-02T09:00:00.000Z' },
        { id: 'ex_c4', guideId: 'guide_karato', uid: 'ex_kai', name: '阿凱', text: '唐戶市場週末才有握壽司攤，排在週五可能沒有，要確認。', createdAt: '2026-12-03T20:15:00.000Z' },
        { id: 'ex_c5', guideId: 'guide_yatai', uid: 'ex_kai', name: '阿凱', text: '屋台第一晚就去，我想吃明太子玉子燒。', createdAt: '2026-12-03T20:20:00.000Z' },
    ],
}
