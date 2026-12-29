import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { LEGACY_PHRASE_LANG } from '../data/destinations'
import { samePhrase } from '../utils/phraseProposal'

export interface ConversationPhrase {
    id: string
    chinese: string
    /** 當地語言的句子（欄位名稱沿用舊版，日語以外的語言也放這裡） */
    japanese: string
    romaji?: string
    /** 語言代碼主要部分（ja、ko…）；舊資料沒有，視為日語 */
    lang?: string
    isFavorite?: boolean
    /** 什麼時候加的，換裝置才排得出一樣的順序 */
    at?: number
}

export interface ConversationCategory {
    id: string
    name: string
    icon: string
    phrases: ConversationPhrase[]
}

const DEFAULT_CATEGORIES: ConversationCategory[] = [
    // ... (keep existing default categories) ...
    {
        id: 'dining',
        name: '用餐',
        icon: 'fa-utensils',
        phrases: [
            { id: 'd1', chinese: '請問有中文菜單嗎？', japanese: '中国語のメニューはありますか？' },
            { id: 'd2', chinese: '我要這個。', japanese: 'これをください。' },
            { id: 'd3', chinese: '請問廁所在哪裡？', japanese: 'トイレはどこですか？' },
            { id: 'd4', chinese: '結帳，謝謝。', japanese: 'お会計をお願いします。' },
            { id: 'd5', chinese: '我不吃辣。', japanese: '辛いものは食べられません。' },
            { id: 'd6', chinese: '請問這道菜裡面有什麼？', japanese: 'この料理には何が入っていますか？' },
            { id: 'd7', chinese: '可以給我一杯水嗎？', japanese: 'お水をいただけますか？' },
            { id: 'd8', chinese: '非常好吃，謝謝款待。', japanese: 'とても美味しかったです。ご馳走様でした。' },
        ]
    },
    {
        id: 'convenience_store',
        name: '便利商店',
        icon: 'fa-store',
        phrases: [
            { id: 'c1', chinese: '我要加熱。', japanese: '温めてください。' },
            { id: 'c2', chinese: '我要筷子/湯匙/叉子。', japanese: 'お箸/スプーン/フォークをください。' },
            { id: 'c3', chinese: '我不需要袋子。', japanese: '袋は要りません。' },
            { id: 'c4', chinese: '可以用西瓜卡(Suica)嗎？', japanese: 'Suicaは使えますか？' },
            { id: 'c5', chinese: '我要買這個。', japanese: 'これを買います。' },
        ]
    },
    {
        id: 'transport',
        name: '交通',
        icon: 'fa-train',
        phrases: [
            { id: 't1', chinese: '請問這個車站在哪裡？', japanese: 'この駅はどこですか？' },
            { id: 't2', chinese: '我要去這裡。', japanese: 'ここに行きたいです。' },
            { id: 't3', chinese: '這班車會到新宿嗎？', japanese: 'この電車は新宿に行きますか？' },
            { id: 't4', chinese: '請載我到這個地址。', japanese: 'この住所までお願いします。' },
            { id: 't5', chinese: '請問要在哪裡轉車？', japanese: 'どこで乗り換えればいいですか？' },
        ]
    },
    {
        id: 'shopping',
        name: '購物',
        icon: 'fa-bag-shopping',
        phrases: [
            { id: 's1', chinese: '這個多少錢？', japanese: 'これはいくらですか？' },
            { id: 's2', chinese: '可以試穿嗎？', japanese: '試着してもいいですか？' },
            { id: 's3', chinese: '有免稅嗎？', japanese: '免税はできますか？' },
            { id: 's4', chinese: '有新的嗎？', japanese: '新しいものはありますか？' },
            { id: 's5', chinese: '可以用信用卡嗎？', japanese: 'クレジットカードは使えますか？' },
        ]
    },
    {
        id: 'hotel',
        name: '住宿',
        icon: 'fa-hotel',
        phrases: [
            { id: 'h1', chinese: '我要辦理入住。', japanese: 'チェックインをお願いします。' },
            { id: 'h2', chinese: '我要寄放行李。', japanese: '荷物を預かってもらえますか？' },
            { id: 'h3', chinese: '請問早餐幾點開始？', japanese: '朝食は何時からですか？' },
            { id: 'h4', chinese: '房間的Wi-Fi密碼是什麼？', japanese: '部屋のWi-Fiパスワードは何ですか？' },
            { id: 'h5', chinese: '我要退房。', japanese: 'チェックアウトをお願いします。' },
        ]
    },
    {
        id: 'general',
        name: '通用',
        icon: 'fa-comments',
        phrases: [
            { id: 'g1', chinese: '不好意思。', japanese: 'すみません。' },
            { id: 'g2', chinese: '謝謝。', japanese: 'ありがとうございます。' },
            { id: 'g3', chinese: '對不起。', japanese: 'ごめんなさい。' },
            { id: 'g4', chinese: '我不懂日文。', japanese: '日本語がわかりません。' },
            { id: 'g5', chinese: '請再說一次。', japanese: 'もう一度お願いします。' },
            { id: 'g6', chinese: '請說慢一點。', japanese: 'もっとゆっくり話してください。' },
        ]
    }
]

export const useConversationStore = defineStore('conversations', () => {
    const customPhrases = ref<ConversationPhrase[]>([])
    const favoriteIds = ref<string[]>([])
    /** 目前顯示的語言（跟著行程目的地，由畫面設定） */
    const lang = ref(LEGACY_PHRASE_LANG)
    /** 內建句子的其他語言翻譯：{ ko: { d1: '...' } }，用 AI 產生後存起來 */
    const translatedDefaults = ref<Record<string, Record<string, string>>>({})

    const setLang = (value: string) => { lang.value = value || LEGACY_PHRASE_LANG }
    const phraseLang = (p: ConversationPhrase) => p.lang || LEGACY_PHRASE_LANG

    /** 內建情境：日語用原本的句子，其他語言用翻譯過的（還沒翻譯就是空的） */
    const defaultCategoriesForLang = computed<ConversationCategory[]>(() => {
        if (lang.value === LEGACY_PHRASE_LANG) return DEFAULT_CATEGORIES
        const map = translatedDefaults.value[lang.value] || {}
        return DEFAULT_CATEGORIES.map(cat => ({
            ...cat,
            phrases: cat.phrases.filter(p => map[p.id]).map(p => ({ ...p, japanese: map[p.id], romaji: undefined, lang: lang.value }))
        }))
    })
    const hasDefaultsForLang = computed(() => lang.value === LEGACY_PHRASE_LANG || Object.keys(translatedDefaults.value[lang.value] || {}).length > 0)

    /** 要翻譯的內建句子（給 AI 一次翻完） */
    const defaultPhraseSources = () => DEFAULT_CATEGORIES.flatMap(cat => cat.phrases.map(p => ({ id: p.id, chinese: p.chinese })))
    const setTranslatedDefaults = (targetLang: string, map: Record<string, string>) => {
        translatedDefaults.value = { ...translatedDefaults.value, [targetLang]: map }
    }

    // Computed categories to include Favorites and Custom
    const categories = computed(() => {
        const allCategories = [...defaultCategoriesForLang.value]
        const visibleCustom = customPhrases.value.filter(p => phraseLang(p) === lang.value)

        // 1. Add Custom Category
        const customCategory: ConversationCategory = {
            id: 'custom',
            name: '我的對話',
            icon: 'fa-pen-to-square',
            phrases: visibleCustom.map(p => ({
                ...p,
                isFavorite: favoriteIds.value.includes(p.id)
            }))
        }
        allCategories.push(customCategory)

        // 2. Add Favorites Category (if any)
        if (favoriteIds.value.length > 0) {
            const favoritePhrases: ConversationPhrase[] = []

            // Collect from default categories
            defaultCategoriesForLang.value.forEach(cat => {
                cat.phrases.forEach(p => {
                    if (favoriteIds.value.includes(p.id)) {
                        favoritePhrases.push({ ...p, isFavorite: true })
                    }
                })
            })

            // Collect from custom phrases
            visibleCustom.forEach(p => {
                if (favoriteIds.value.includes(p.id)) {
                    // Avoid duplicates if already added (though IDs should be unique)
                    if (!favoritePhrases.find(fp => fp.id === p.id)) {
                        favoritePhrases.push({ ...p, isFavorite: true })
                    }
                }
            })

            const favoritesCategory: ConversationCategory = {
                id: 'favorites',
                name: '常用收藏',
                icon: 'fa-star',
                phrases: favoritePhrases
            }

            // Insert Favorites at the beginning
            if (favoritePhrases.length > 0) allCategories.unshift(favoritesCategory)
        }

        // 3. Map isFavorite to all phrases in other categories
        return allCategories.map(cat => {
            if (cat.id === 'favorites') return cat
            return {
                ...cat,
                phrases: cat.phrases.map(p => ({
                    ...p,
                    isFavorite: favoriteIds.value.includes(p.id)
                }))
            }
        })
    })

    const toggleFavorite = (phraseId: string) => {
        const index = favoriteIds.value.indexOf(phraseId)
        if (index === -1) {
            favoriteIds.value.push(phraseId)
        } else {
            favoriteIds.value.splice(index, 1)
        }
    }

    const addCustomPhrase = (phrase: Omit<ConversationPhrase, 'id'>) => {
        customPhrases.value.push({
            ...phrase,
            id: crypto.randomUUID(),
            at: Date.now(),
            lang: phrase.lang || lang.value
        })
    }

    const deleteCustomPhrase = (phraseId: string) => {
        const index = customPhrases.value.findIndex(p => p.id === phraseId)
        if (index !== -1) {
            customPhrases.value.splice(index, 1)
        }
        // Also remove from favorites if present
        const favIndex = favoriteIds.value.indexOf(phraseId)
        if (favIndex !== -1) {
            favoriteIds.value.splice(favIndex, 1)
        }
    }

    const updateCustomPhrase = (id: string, phrase: Omit<ConversationPhrase, 'id'>) => {
        const index = customPhrases.value.findIndex(p => p.id === id)
        if (index !== -1) {
            customPhrases.value[index] = {
                ...customPhrases.value[index],
                ...phrase
            }
        }
    }

    /** Claude 提的句子：中文一樣的換翻譯，沒有的加上去 */
    const putPhrases = (list: { chinese: string; local: string; lang: string }[]) => {
        for (const p of list) {
            const had = samePhrase(customPhrases.value, p)
            if (had) updateCustomPhrase(had.id, { chinese: had.chinese, japanese: p.local, romaji: undefined })
            else addCustomPhrase({ chinese: p.chinese, japanese: p.local, lang: p.lang })
        }
    }

    // Deprecated: addPhrase (kept for compatibility if needed, but mapped to addCustomPhrase)
    const addPhrase = (categoryId: string, phrase: Omit<ConversationPhrase, 'id'>) => {
        if (categoryId === 'custom') {
            addCustomPhrase(phrase)
        }
    }

    return {
        categories,
        lang,
        translatedDefaults,
        hasDefaultsForLang,
        setLang,
        defaultPhraseSources,
        setTranslatedDefaults,
        customPhrases,
        favoriteIds,
        toggleFavorite,
        addCustomPhrase,
        updateCustomPhrase,
        deleteCustomPhrase,
        putPhrases,
        addPhrase
    }
}, {
    persist: true
})
