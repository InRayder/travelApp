import { describe, expect, it } from 'vitest'
import { FOOD_ARTS } from '../../data/foodIcons'
import { FOOD_KINDS } from '../../data/foodKinds'
import { foodOf } from '../foodKind'

describe('美食類型', () => {
    it.each([
        ['一蘭拉麵 本店', 'ramen'], ['博多一風堂', 'ramen'], ['牧のうどん', 'noodle'], ['永康牛肉麵', 'noodle'], ['咖哩烏龍麵', 'noodle'], ['鍋燒烏龍', 'noodle'],
        ['迴轉壽司 平四郎', 'sushi'], ['海鮮市場午餐', 'seafood'], ['松葉蟹吃到飽', 'seafood'], ['海鮮火鍋', 'hotpot'], ['もつ鍋 やま中', 'hotpot'], ['麻辣鍋', 'hotpot'],
        ['燒肉 きんぐ', 'yakiniku'], ['韓式烤肉', 'yakiniku'], ['大阪燒肉 双葉', 'yakiniku'], ['燒肉飯', 'rice'], ['とんかつ 新宿さぼてん', 'fried'], ['天ぷら ひらお', 'fried'], ['韓式炸雞', 'fried'],
        ['磯丸水產居酒屋', 'izakaya'], ['焼き鳥 八兵衛', 'izakaya'], ['道頓堀章魚燒', 'street'], ['大阪燒 千房', 'street'], ['鼎泰豐小籠包', 'street'], ['鍋貼大王', 'street'],
        ['鰻魚飯 名代', 'rice'], ['海老天丼', 'rice'], ['石鍋拌飯', 'rice'], ['星巴克 太宰府店', 'cafe'], ['喫茶店早餐', 'cafe'], ['抹茶聖代', 'sweet'], ['可麗露專賣', 'sweet'],
    ])('%s → %s', (title, kind) => { expect(foodOf({ title, category: 'food' })).toBe(kind) })
    it.each(['飯店早餐', '吃晚飯', '午餐', '機場隨便吃'])('%s 看不出來', title => { expect(foodOf({ title, category: 'food' })).toBeNull() })
    it('不是餐廳不算；自己選的優先，亂填的當作沒選', () => {
        expect(foodOf({ title: '拉麵博物館', category: 'fun' })).toBeNull()
        expect(foodOf({ title: '一蘭', category: 'food', dish: 'none' })).toBeNull()
        expect(foodOf({ title: '叙々苑', category: 'food', dish: 'yakiniku' })).toBe('yakiniku')
        expect(foodOf({ title: '一蘭', category: 'food', dish: 'x' as never })).toBe('ramen')
    })
    it('12 種都有圖', () => { expect(Object.keys(FOOD_ARTS)).toEqual(FOOD_KINDS.map(k => k.id)) })
})
