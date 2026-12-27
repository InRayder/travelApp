/** 大字卡的句子和食物。日文、韓文是固定寫好的，沒網路也能用 */

/** 給司機看的一句話，照語言代碼主要部分 */
export const TAXI_LINE: Record<string, string> = {
  ja: 'すみません、ここまでお願いします。',
  ko: '여기로 가 주세요.',
  en: 'Please take me to this address.',
  zh: '請載我到這裡。',
  th: 'กรุณาไปส่งที่นี่',
  vi: 'Làm ơn cho tôi đến địa chỉ này.',
  ms: 'Tolong hantar saya ke alamat ini.',
  fr: 'Conduisez-moi à cette adresse, s’il vous plaît.',
  de: 'Bitte bringen Sie mich zu dieser Adresse.',
  it: 'Mi porti a questo indirizzo, per favore.',
  es: 'Lléveme a esta dirección, por favor.',
}
export const taxiLine = (lang: string) => TAXI_LINE[lang] || TAXI_LINE.en

export type DietLang = 'ja' | 'ko' | 'en' | 'zh'
export type DietLevel = 'avoid' | 'allergy'
export interface Food { id: string; icon: string; zh: string; ja: string; ko: string; en: string }

/** 日文用過敏標示常見的寫法 */
export const FOODS: Food[] = [
  { id: 'shrimp', icon: 'fa-solid fa-shrimp', zh: '蝦、蟹', ja: 'えび・かに', ko: '새우・게', en: 'Shrimp, crab' },
  { id: 'peanut', icon: 'fa-solid fa-seedling', zh: '花生', ja: '落花生・ピーナッツ', ko: '땅콩', en: 'Peanuts' },
  { id: 'nuts', icon: 'fa-solid fa-tree', zh: '堅果', ja: 'ナッツ類・くるみ', ko: '견과류・호두', en: 'Tree nuts' },
  { id: 'egg', icon: 'fa-solid fa-egg', zh: '蛋', ja: '卵', ko: '계란', en: 'Egg' },
  { id: 'milk', icon: 'fa-solid fa-glass-water', zh: '牛奶、乳製品', ja: '牛乳・乳製品', ko: '우유・유제품', en: 'Milk, dairy' },
  { id: 'wheat', icon: 'fa-solid fa-wheat-awn', zh: '小麥', ja: '小麦', ko: '밀', en: 'Wheat' },
  { id: 'soba', icon: 'fa-solid fa-bowl-food', zh: '蕎麥', ja: 'そば', ko: '메밀', en: 'Buckwheat' },
  { id: 'fish', icon: 'fa-solid fa-fish', zh: '魚', ja: '魚', ko: '생선', en: 'Fish' },
  { id: 'shell', icon: 'fa-solid fa-water', zh: '貝類', ja: '貝類', ko: '조개류', en: 'Shellfish (clams, oysters)' },
  { id: 'beef', icon: 'fa-solid fa-cow', zh: '牛肉', ja: '牛肉', ko: '소고기', en: 'Beef' },
  { id: 'pork', icon: 'fa-solid fa-bacon', zh: '豬肉', ja: '豚肉', ko: '돼지고기', en: 'Pork' },
  { id: 'alcohol', icon: 'fa-solid fa-wine-glass', zh: '酒', ja: 'お酒（アルコール）', ko: '술（알코올）', en: 'Alcohol' },
]

export const DIET_TEXT: Record<DietLang, { allergy: string; avoid: string; ask: string; also: string; yes: string; no: string; unsure: string }> = {
  ja: { allergy: 'アレルギーがあります', avoid: '食べられません', ask: 'この料理に入っていますか？', also: 'だしやソースも含めて教えてください。', yes: '入っています', no: '入っていません', unsure: 'わかりません' },
  ko: { allergy: '알레르기가 있어요', avoid: '못 먹어요', ask: '이 음식에 들어 있나요?', also: '육수나 소스도 포함해서 알려 주세요.', yes: '들어 있어요', no: '안 들어 있어요', unsure: '잘 모르겠어요' },
  en: { allergy: 'I am allergic to', avoid: 'I can’t eat', ask: 'Is it in this dish?', also: 'Please include stock and sauces.', yes: 'Yes, it is', no: 'No, it isn’t', unsure: 'Not sure' },
  zh: { allergy: '我對這些過敏', avoid: '我不能吃', ask: '這道菜裡有嗎？', also: '高湯和醬料也算。', yes: '有', no: '沒有', unsure: '不確定' },
}
/** 沒有寫好的語言用英文 */
export const dietLang = (lang: string): DietLang => (lang in DIET_TEXT ? lang as DietLang : 'en')

export type Diet = Record<string, DietLevel>
export function cleanDiet(raw: unknown): Diet {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  return Object.fromEntries(FOODS.filter(f => r[f.id] === 'avoid' || r[f.id] === 'allergy').map(f => [f.id, r[f.id] as DietLevel]))
}
/** 點一下不吃，再點過敏，第三下取消 */
export function nextLevel(d: Diet, id: string): Diet {
  const { [id]: now, ...rest } = d
  return !now ? { ...rest, [id]: 'avoid' } : now === 'avoid' ? { ...rest, [id]: 'allergy' } : rest
}
export const foodsAt = (d: Diet, level: DietLevel) => FOODS.filter(f => d[f.id] === level)

/** 站名去掉括號裡的備註：「Hotel Hakata（寄放行李）」→「Hotel Hakata」 */
export const plainTitle = (t: string) => t.replace(/[（(][^）)]*[）)]/g, '').replace(/^(早餐|午餐|晚餐|取車|還車)[：:]/, '').trim() || t
