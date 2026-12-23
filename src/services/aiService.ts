import type { Guide } from '../stores/trip';
import { generateJson, toAiError, Type, type Schema } from './geminiClient';

const guideSchema: Schema = {
    type: Type.OBJECT,
    properties: {
        title: { type: Type.STRING, description: '景點或店家名稱（繁體中文，原文不同時附在括號裡，例如「太宰府天滿宮（太宰府天満宮）」）；內容看不出來就空字串' },
        color: { type: Type.STRING, description: '適合該景點氛圍的 Tailwind CSS 漸層 class，例如 from-pink-500 to-red-600' },
        icon: { type: Type.STRING, description: 'FontAwesome 6 icon class，例如 fa-solid fa-torii-gate' },
        desc: { type: Type.STRING, description: '50 字以內的精簡介紹' },
        tags: { type: Type.ARRAY, items: { type: Type.STRING }, description: '3-5 個精簡標籤' },
        highlights: { type: Type.ARRAY, items: { type: Type.STRING }, description: '2-3 個必看重點' },
        tips: { type: Type.STRING, description: '參觀小撇步' },
        original_url: { type: Type.STRING, description: '官方網站或相關連結，若無則使用輸入的網址' },
        location: { type: Type.OBJECT, properties: { name: { type: Type.STRING } }, required: ['name'] },
        user_notes: { type: Type.STRING, description: '根據內容摘要出的個人化筆記' },
    },
    required: ['title', 'color', 'icon', 'desc', 'tags', 'highlights', 'tips', 'location'],
};

const placementSchema: Schema = {
    type: Type.OBJECT,
    properties: {
        dayIndex: { type: Type.INTEGER, description: '推薦的日期索引（0-based）' },
        reason: { type: Type.STRING, description: '推薦原因，50 字以內' },
        suggestedTime: { type: Type.STRING, description: '建議時間，HH:MM 格式' },
    },
    required: ['dayIndex', 'reason'],
};

/**
 * 根據景點描述生成旅遊景點攻略
 * @param apiKey Gemini API Key
 * @param modelName 模型名稱
 * @param text 景點描述
 * @param url 景點連結
 * @param enableGoogleSearch 是否啟用 Google 即時搜尋（預設開啟）
 * @returns 旅遊景點攻略
 */
export async function generateGuideFromContent(
    apiKey: string,
    modelName: string,
    text: string,
    url: string,
    enableGoogleSearch?: boolean
): Promise<Guide & { title: string }> {
    const prompt = `
    你是一個專業的旅遊規劃師。請根據以下提供的內容（可能包含社群貼文文字與連結），分析並整理出一份詳細的旅遊景點攻略。
    
    來源連結: ${url}
    網址: ${url}
    內容: ${text}

    請以繁體中文填寫各欄位。title 是景點或店家名稱（從貼文文字、hashtag、打卡地點找），location.name 為地點名稱（例如「福岡・太宰府」），user_notes 例如「必吃梅枝餅」。
    店名只能從內容裡找；如果只有網址、內容看不出來，title 留空字串，不要用帳號名稱或網址亂猜。
    `;

    try {
        const data = await generateJson<any>({
            config: { apiKey, model: modelName, enableGoogleSearch },
            prompt,
            schema: guideSchema,
            feature: 'guide-import',
        });

        return {
            id: crypto.randomUUID(),
            title: String(data.title || '').trim(),
            color: data.color || 'from-gray-400 to-gray-600',
            icon: data.icon || 'fa-solid fa-location-dot',
            desc: data.desc || '',
            tags: data.tags || [],
            highlights: data.highlights || [],
            tips: data.tips || '',
            original_url: data.original_url || url,
            thumbnail_url: '', // AI currently doesn't extract image
            media_type: 'web', // Default to web
            location: data.location || { name: '' },
            user_notes: data.user_notes || '',
            status: 'want_to_go'
        };
    } catch (error) {
        console.error('AI Generation Error:', error);
        throw toAiError(error);
    }
}

/**
 * 建議景點加入行程的日期和時間
 * @param apiKey Gemini API Key
 * @param modelName 模型名稱
 * @param guide 景點攻略
 * @param days 行程
 * @param enableGoogleSearch 是否啟用 Google 即時搜尋（預設開啟）
 * @returns 行程日期和時間
 */
export async function suggestItineraryPlacement(
    apiKey: string,
    modelName: string,
    guide: Guide & { title: string },
    days: any[],
    enableGoogleSearch?: boolean
): Promise<{ dayIndex: number; reason: string; suggestedTime?: string }> {
    const itinerarySummary = days.map((day, index) => {
        const events = day.events.map((e: any) => `${e.time} ${e.title} (${e.location})`).join(', ');
        return `Day ${index} (${day.dateStr}): ${events}`;
    }).join('\n');

    const prompt = `
    我有一個新的旅遊景點想要加入行程，請幫我判斷最適合放在哪一天。
    
    [新景點資訊]
    名稱: ${guide.title}
    地點: ${guide.location?.name || '未知'}
    描述: ${guide.desc}
    
    [目前行程]
    ${itinerarySummary}
    
    請分析地點順路程度與時間安排，回傳推薦的日期索引（0-based）、推薦原因（50 字以內，例如：位於 Day 2 的博多車站附近，順路）與建議時間（HH:MM，例如 14:00）。
    `;

    try {
        const data = await generateJson<{ dayIndex: number; reason: string; suggestedTime?: string }>({
            config: { apiKey, model: modelName, enableGoogleSearch },
            prompt,
            feature: 'guide-place',
            schema: placementSchema,
        });
        const dayIndex = Number.isInteger(data.dayIndex) && data.dayIndex >= 0 && data.dayIndex < days.length ? data.dayIndex : -1;
        return { dayIndex, reason: data.reason || '', suggestedTime: data.suggestedTime || '' };
    } catch (error) {
        console.error('AI Suggestion Error:', error);
        return { dayIndex: -1, reason: toAiError(error).message, suggestedTime: '' };
    }
}
