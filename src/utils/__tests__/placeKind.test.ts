import { describe, expect, it } from 'vitest'
import { ICON_ARTS } from '../../data/placeIcons'
import { PLACE_KINDS } from '../../data/placeKinds'
import type { Event } from '../../stores/types'
import { aiKind, guessKind, kindOf } from '../placeKind'

const g = (title: string, category: Event['category'] = 'fun', location = '') => guessKind({ title, category, location })

describe('地點類型', () => {
    it('每一種類型都有圖示，名稱也一樣', () => {
        expect(PLACE_KINDS.map(k => `${k.id}:${k.name}`).sort()).toEqual(ICON_ARTS.map(a => `${a.k}:${a.name}`).sort())
    })

    it.each([
        ['海遊館', 'aquarium'], ['沖繩美ら海水族館', 'aquarium'], ['Xpark', 'aquarium'],
        ['上野動物園', 'zoo'], ['九州自然動物公園 African Safari', 'zoo'],
        ['門司港駅', 'station'], ['東京車站', 'station'], ['Tokyo Station', 'station'], ['嘉義火車站（舊站房）', 'station'],
        ['鵝鑾鼻燈塔', 'light'], ['角島灯台', 'light'],
        ['唐戸市場', 'market'], ['士林夜市', 'market'], ['Chatuchak Market', 'market'], ['花園夜市', 'market'],
        ['白川鄉合掌村', 'heritage'], ['Angkor Wat', 'heritage'],
        ['東京迪士尼海洋', 'park'], ['環球影城', 'park'], ['豪斯登堡', 'park'],
        ['teamLab 森林', 'art'], ['金澤 21 世紀美術館', 'art'], ['The Art Institute / Art Museum', 'art'],
        ['九州國立博物館', 'museum'], ['British Museum', 'museum'], ['國立故宮博物院', 'museum'],
        ['太宰府天滿宮', 'shrine'], ['明治神宮', 'shrine'], ['伏見稻荷大社', 'shrine'], ['宮地嶽神社', 'shrine'], ['Meiji Jingu Shrine', 'shrine'],
        ['淺草寺', 'temple'], ['清水寺 夜間參拜', 'temple'], ['大甲媽祖廟', 'temple'], ['Wat Pho', 'temple'], ['불국사', 'temple'],
        ['大浦天主堂', 'church'], ['聖家堂', 'church'], ['Westminster Cathedral', 'church'],
        ['小倉城', 'castle'], ['小倉城門票', 'castle'], ['大阪城公園', 'castle'], ['姬路城 & 好古園', 'castle'], ['Himeji Castle', 'castle'],
        ['福岡塔夜景', 'view'], ['神戶港塔', 'view'], ['東京鐵塔', 'view'], ['稻佐山展望台', 'view'], ['Tokyo Skytree', 'view'],
        ['兼六園', 'garden'], ['新宿御苑', 'garden'], ['Gardens by the Bay', 'garden'],
        ['太魯閣國家公園', 'nature'], ['Yosemite National Park', 'nature'],
        ['日歸溫泉', 'onsen'], ['城崎溫泉', 'onsen'], ['別府地獄巡禮', 'onsen'],
        ['墾丁白沙灣沙灘', 'beach'], ['Waikiki Beach', 'beach'],
        ['門司港懷舊區', 'port'], ['淡水漁人碼頭', 'port'], ['Pier 39', 'port'],
        ['九份老街', 'oldtown'], ['麗江古城', 'oldtown'], ['Hoi An Old Town', 'oldtown'],
    ])('%s → %s', (title, kind) => expect(g(title)).toBe(kind))

    it.each([
        '金鱗湖', '柳川遊船', '櫻井二見浦夫婦岩', '博多運河城', '海港城', '台北城市散步', '宮城縣散步', '香港半日遊', '港區散步', '福岡空港集合',
        '道の駅 むなかた', '清水休息站', '吉祥寺逛街', '神宮球場看棒球', '神社前集合', '塔可體驗課', '花園酒店下午茶', 'Church Street 逛街', '超級市場採買',
        '散步', '', '京都塔可',
    ])('%s 不亂猜', title => expect(g(title)).toBeNull())

    it('吃的、買的、住的不會因為名字沾到邊就算', () => {
        expect(g('清水寺旁的抹茶店', 'food')).toBeNull()
        expect(g('門司港燒咖哩', 'food')).toBeNull()
        expect(g('旦過市場', 'food')).toBe('market')
        expect(g('東京迪士尼海洋觀海景大飯店', 'stay')).toBeNull()
        expect(g('湯布院溫泉旅館', 'stay')).toBe('onsen')
        expect(g('小倉駅', 'transport')).toBeNull()
    })

    it('名稱看不出來才看地點，而且只看最後面', () => {
        expect(g('看企鵝遊行', 'fun', '旭川市 旭山動物園')).toBe('zoo')
        expect(g('散步', 'fun', '明治神宮前駅旁')).toBeNull()
    })

    it('自己選的優先，選「不算」就沒有類型', () => {
        const e = { title: '小倉城', category: 'fun' as const }
        expect(kindOf(e)).toBe('castle')
        expect(kindOf({ ...e, kind: 'view' })).toBe('view')
        expect(kindOf({ ...e, kind: 'none' })).toBeNull()
        expect(kindOf({ ...e, kind: '亂填' as any })).toBe('castle')
        expect(kindOf({ ...e, kind: 'view', category: 'transport' })).toBeNull()
    })

    it('AI 給的類型只收看得懂、而且和自動判斷不同的', () => {
        expect(aiKind('oldtown', { title: '湯之坪街道', category: 'fun' })).toEqual({ kind: 'oldtown' })
        expect(aiKind('castle', { title: '小倉城', category: 'fun' })).toEqual({})
        expect(aiKind('ramen', { title: '一蘭', category: 'food' })).toEqual({})
        expect(aiKind('station', { title: '博多', category: 'transport' })).toEqual({})
    })
})
