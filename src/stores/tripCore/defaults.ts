/**
 * 行程 store 的預設值。
 * 每個函式都回傳新的物件，避免多個行程共用同一份可變資料。
 */
import { DEFAULT_AI_MODEL } from '../../services/aiModels'
import type { Category, ChecklistCategory, Currency, Settings } from '../types'

export const DEFAULT_CATEGORIES: readonly Category[] = [
    { id: 'fun', name: '景點', icon: 'fa-solid fa-torii-gate' },
    { id: 'food', name: '美食', icon: 'fa-solid fa-utensils' },
    { id: 'shop', name: '購物', icon: 'fa-solid fa-bag-shopping' },
    { id: 'stay', name: '住宿', icon: 'fa-solid fa-bed' },
    { id: 'transport', name: '交通', icon: 'fa-solid fa-train' },
    { id: 'flight', name: '航班', icon: 'fa-solid fa-plane' },
]

export function createDefaultCategories(): Category[] {
    return DEFAULT_CATEGORIES.map(c => ({ ...c }))
}

export function createDefaultSettings(apiKey = '', model: string = DEFAULT_AI_MODEL): Settings {
    return {
        currency: 'JPY',
        timeFormat: '24h',
        voiceURI: '',
        aiSettings: { apiKey, model }
    }
}

export function createDefaultCurrencies(): Record<string, Currency> {
    return {
        'TWD': { symbol: 'NT$', rate: 0.22, name: '新台幣 (台灣)' },
        'JPY': { symbol: '¥', rate: 1, name: '日圓 (日本)' }
    }
}

export function createDefaultChecklists(): ChecklistCategory[] {
    return [
        {
            id: 'pre-trip',
            name: '行前準備',
            items: [
                { id: '1', text: '檢查護照有效期', checked: false },
                { id: '2', text: '預訂機票與住宿', checked: false },
                { id: '3', text: '購買旅遊保險', checked: false },
                { id: '4', text: '申請簽證 (如需要)', checked: false },
                { id: '5', text: '兌換外幣 / 開通跨國提款', checked: false },
                { id: '6', text: '購買 SIM 卡 / 漫遊', checked: false },
            ]
        },
        {
            id: 'checkout',
            name: '退房前準備',
            items: [
                { id: '1', text: '檢查所有抽屜與衣櫃', checked: false },
                { id: '2', text: '確認充電器與轉接頭', checked: false },
                { id: '3', text: '歸還房卡 / 鑰匙', checked: false },
                { id: '4', text: '確認冰箱內物品', checked: false },
                { id: '5', text: '檢查浴室用品', checked: false },
            ]
        }
    ]
}
