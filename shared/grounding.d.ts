export interface GroundingSource {
    /** Google 給的轉址網址，點開才會到真正的網頁 */
    url: string
    title: string
}

export interface Grounding {
    sources: GroundingSource[]
    /** Google 搜尋建議的 HTML，要原樣顯示 */
    suggestions: string
}

export function groundingOf(result: unknown): Grounding | null
