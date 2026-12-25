import { describe, expect, it } from 'vitest'
import { guessPlace, type SpotKind } from '../placeCategory'
import { normalizeSort } from '../../services/planSort'

/** 真實店名、景點名，照 Google 地圖上常見的寫法 */
const REAL: Record<SpotKind, string> = {
    food: `一蘭 本社総本店｜元祖長浜屋｜博多もつ鍋 やま中 赤坂店｜ダンデライオン・チョコレート｜鳥貴族 天神店｜スシロー 博多駅前店｜天ぷらのひらお 大名店｜資さんうどん 博多千代店｜星乃珈琲店 天神店｜REC COFFEE 薬院駅前店｜ウエスト 福重店｜牧のうどん 空港店｜明月堂 博多駅店｜The Full Full 博多｜めんたい重｜蔦｜すき焼き 今半 浅草本店｜Udon Shin｜叙々苑 新宿店｜Fuglen Tokyo｜Blue Bottle Coffee Kiyosumi｜挽肉と米 渋谷店｜弁天堂｜ねぎ焼やまもと 本店｜道頓堀 くくる 本店｜551蓬莱 本店｜明洞餃子｜광장시장 부촌육회｜鼎泰豐 信義店｜阿堂鹹粥｜Afuri 恵比寿｜極味や 博多店｜Shake Shack Shinjuku｜お茶と酒 たすき｜ShinShin 天神本店｜博多一双 博多駅東本店｜元祖博多めんたい重｜かわ屋 警固店｜焼肉ホルモン たけ田｜伊都きんぐ 天神店｜鈴懸 本店｜稚加榮 本店｜博多水炊き とり田｜吉塚うなぎ屋｜コメダ珈琲店 博多駅前店｜シロヤベーカリー 小倉店｜FUK COFFEE｜Connect Coffee｜マクドナルド 天神店｜つじ半 日本橋本店｜うなぎ 四代目菊川｜牛かつもと村 福岡天神西通り店｜麺屋武蔵｜銀座 篝｜俺のフレンチ｜Path｜bills 表参道｜かに道楽 道頓堀本店｜グリル洋食 キッチンゴン｜% ARABICA Kyoto｜辻利 祇園本店｜明洞咸興麵屋｜土俗村蔘雞湯｜永康牛肉麵｜度小月｜春水堂 創始店｜やきとりの八兵衛｜イチカバチカ`,
    shop: `キャナルシティ博多｜ドン・キホーテ 中洲店｜ヨドバシカメラ マルチメディア博多｜天神地下街｜大丸 福岡天神店｜マリノアシティ福岡｜無印良品 銀座｜Loft 渋谷店｜ユニクロ 銀座店｜ららぽーと福岡｜マツモトキヨシ 福岡天神店｜Nintendo TOKYO｜ポケモンセンターフクオカ｜BEAMS JAPAN｜PARCO 福岡｜Kiddy Land Harajuku｜Olive Young Myeongdong｜東急ハンズ 博多店｜伊勢丹 新宿店｜イオンモール福岡｜ビックカメラ 天神1号館｜岩田屋本店｜アミュプラザ博多｜三井アウトレットパーク 木更津｜Donki Shibuya｜まんだらけ 福岡店｜GU 銀座店｜Zoff 天神｜中川政七商店 渋谷店｜蔦屋書店 代官山｜Hyundai Seoul｜新光三越 台北信義新天地｜ダイソー 博多バスターミナル店｜心斎橋筋商店街｜GINZA SIX｜Onitsuka Tiger 心斎橋｜コクミンドラッグ 博多店`,
    fun: `櫛田神社｜大濠公園｜福岡塔｜太宰府天満宮｜糸島 櫻井二見浦｜門司港レトロ｜能古島アイランドパーク｜チームラボボーダレス｜渋谷スクランブル交差点｜SHIBUYA SKY｜嵐山 渡月橋｜清水寺｜道頓堀｜白糸の滝｜Senso-ji｜Gyeongbokgung Palace｜元乃隅神社｜関門トンネル人道｜海の中道海浜公園｜由布院 金鱗湖｜ベイサイドプレイス博多｜PayPayドーム｜高千穂峡｜南蔵院｜筥崎宮｜福岡城跡｜志賀島｜桜井神社｜千仏鍾乳洞｜河内藤園｜別府地獄めぐり｜明治神宮｜東京スカイツリー｜USJ｜伏見稲荷大社｜竹林の小径｜奈良公園｜大阪城｜美瑛 青い池｜N Seoul Tower｜Bukchon Hanok Village｜象山步道｜平尾台｜角島大橋｜阿蘇山 中岳火口｜小倉城庭園｜九州国立博物館`,
}

describe('照名稱分景點、吃、逛街', () => {
    it('真實名稱至少九成五分對', () => {
        const all = (Object.keys(REAL) as SpotKind[]).flatMap(k => REAL[k].split('｜').map(name => ({ k, name })))
        const wrong = all.filter(x => { const g = guessPlace(x.name); return g.kind !== x.k || !!g.other })
        expect(1 - wrong.length / all.length, wrong.map(x => x.name).join('、')).toBeGreaterThan(.95)
        // 說有把握的不能錯
        expect(wrong.filter(x => guessPlace(x.name).sure).map(x => x.name)).toEqual([])
    })
    it('容易搞混的', () => {
        for (const [name, kind] of [['ラーメン博物館', 'fun'], ['ダンデライオン・チョコレート', 'food'], ['神社前拉麵', 'food'], ['蔦屋書店 代官山', 'shop'], ['大阪城公園', 'fun']] as const) expect(guessPlace(name).kind, name).toBe(kind)
        expect(guessPlace('JR九州ホテル ブラッサム博多中央').other).toBe('stay')
        expect(guessPlace('福岡大倉飯店').other).toBe('stay')
        expect(guessPlace('福岡空港').other).toBe('transport')
    })
    it('名字看不出來才看清單名稱', () => {
        expect(guessPlace('蔦')).toMatchObject({ sure: false })
        expect(guessPlace('蔦', '東京美食')).toEqual({ kind: 'food', sure: true })
        expect(guessPlace('淺草寺', '東京美食').kind).toBe('fun')
    })
    it('AI 的分類：編號不對、放兩類的不算', () => {
        expect(normalizeSort({ food: [1, 3, 99, 0], shop: [2, 3], fun: ['4', 'x'] }, 5)).toEqual(['food', 'shop', null, 'fun', null])
        expect(normalizeSort(null, 2)).toEqual([null, null])
    })
})
