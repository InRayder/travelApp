/**
 * 範例行程的回顧文字：讓新使用者看得到「AI 寫的回顧」長怎樣，不用花 AI 次數。
 * 內容要對得上範例行程（exampleTrip.ts）與範例日記（exampleDiary.ts）。
 */
import type { RecapText } from '../services/recapAi'

export const EXAMPLE_RECAP_TEXT: RecapText = {
    title: '三個人、五天、吃遍九州的冬天',
    summary: '從一蘭和中洲屋台開場，第二天在金鱗湖等到晨霧，小美在雪裡泡了這輩子最浪漫的湯。糸島自駕吃牡蠣、看夫婦岩夕陽，北九州搭五分鐘渡輪跨縣，最後在太宰府用梅枝餅收尾。唐戶市場撲空、LaLaport 普普，但牛腸鍋和大學丼都救了回來。',
    days: [
        '一下飛機就吃拉麵，晚上屋台配關東煮暖到心裡。',
        '金鱗湖的霧真的出現了，溫泉邊還飄了雪。',
        '牡蠣烤到噴汁，夫婦岩的夕陽是整趟最美。',
        '燒咖哩加渡輪跨縣，唐戶撲空但大學丼扳回一城。',
        '梅枝餅剛烤好最好吃，帶著明太子回家。',
    ],
    awards: [
        { name: '我', award: '最會找拉麵的人', reason: '第一天下飛機就直衝一蘭，還把屋台排在同一晚。' },
        { name: '小美', award: '冬季浪漫擔當', reason: '雪中露天風呂和隈研吾星巴克，都是她最先說好美。' },
        { name: '阿凱', award: '最誠實美食評審', reason: '唐戶、LaLaport 都敢投雷，但屋台和大學丼給滿分。' },
    ],
    updatedAt: '2027-01-09T12:00:00.000Z',
    updatedBy: 'me',
    edited: false,
}
