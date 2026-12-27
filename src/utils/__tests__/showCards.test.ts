import { describe, expect, it } from 'vitest'
import { cleanDiet, DIET_TEXT, dietLang, FOODS, foodsAt, nextLevel, plainTitle, taxiLine } from '../showCards'
import { DESTINATION_PRESETS } from '../../data/destinations'

describe('大字卡', () => {
  it('點三下：不吃、過敏、取消', () => {
    let d = nextLevel({}, 'egg')
    expect(d).toEqual({ egg: 'avoid' })
    d = nextLevel(d, 'egg')
    expect(foodsAt(d, 'allergy').map(f => f.zh)).toEqual(['蛋'])
    expect(nextLevel(d, 'egg')).toEqual({})
  })
  it('存壞的資料不會跑出來', () => {
    expect(cleanDiet({ egg: 'allergy', beef: 'x', ghost: 'avoid' })).toEqual({ egg: 'allergy' })
    expect(cleanDiet('壞的')).toEqual({})
  })
  it('每種食物和句子，每個語言都有', () => {
    for (const l of ['ja', 'ko', 'en', 'zh'] as const) {
      expect(FOODS.every(f => f[l])).toBe(true)
      expect(Object.values(DIET_TEXT[l]).every(Boolean)).toBe(true)
    }
    expect(dietLang('th')).toBe('en')
  })
  it('清單裡的國家都有給司機看的句子，其他用英文', () => {
    for (const p of DESTINATION_PRESETS.filter(p => !p.language.startsWith('en'))) expect(taxiLine(p.language.split('-')[0]), p.country).not.toBe(taxiLine('en'))
    expect(taxiLine('pt')).toBe(taxiLine('en'))
  })
  it('站名去掉備註', () => {
    expect(plainTitle('Hotel Hakata（寄放行李）')).toBe('Hotel Hakata')
    expect(plainTitle('午餐：博多烏龍麵')).toBe('博多烏龍麵')
    expect(plainTitle('（待定）')).toBe('（待定）')
  })
})
