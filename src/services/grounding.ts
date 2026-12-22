/**
 * 這次開著 App 期間，各個功能最近一次搭配 Google 搜尋的來源與搜尋建議。
 * 只放在記憶體：Google 條款不允許把搜尋結果存起來或給別人看。
 */
import { reactive } from 'vue'
import type { Grounding } from '../../shared/grounding'

export const groundings = reactive<Record<string, Grounding>>({})

export function setGrounding(feature: string, g: Grounding | null | undefined): void {
    if (g) groundings[feature] = g
    else delete groundings[feature]
}
