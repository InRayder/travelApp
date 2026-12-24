/** 美食類型：圖鑑收集的 12 種。圖示在 foodIcons.ts，代號一樣 */
export const FOOD_KINDS = [
    { id: 'ramen', name: '拉麵' },
    { id: 'noodle', name: '麵食' },
    { id: 'sushi', name: '壽司' },
    { id: 'seafood', name: '海鮮' },
    { id: 'yakiniku', name: '燒肉' },
    { id: 'hotpot', name: '火鍋' },
    { id: 'fried', name: '炸物' },
    { id: 'rice', name: '飯食' },
    { id: 'izakaya', name: '居酒屋' },
    { id: 'street', name: '小吃' },
    { id: 'cafe', name: '咖啡' },
    { id: 'sweet', name: '甜點' },
] as const

export type FoodKind = (typeof FOOD_KINDS)[number]['id']

export const foodName = (id: FoodKind) => FOOD_KINDS.find(k => k.id === id)!.name
