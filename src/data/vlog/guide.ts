/**
 * Vlog 小百科內容與技巧出處
 * 規則整理自 6 本攝影 / 剪輯書籍（皆以自己的話改寫，不引用原文），加上業界常用的實務做法
 */
import type { VlogMove } from '../../stores/trip'
import { MOTIVES, SHOT_SIZE } from './meta'

export type BookKey = 'freeman' | 'bang' | 'street' | 'kenworthy' | 'mercado' | 'murch' | 'practice'

export const BOOKS: Record<Exclude<BookKey, 'practice'>, { title: string; en: string; author: string; category: string; uses: string[] }> = {
    freeman: { title: '攝影師之眼', en: "The Photographer's Eye", author: 'Michael Freeman', category: '平面構圖',
        uses: ['畫框比例（9:16 / 16:9）對構圖的影響 → 構圖卡依比例繪製', '線條、三分點、框中框、留白 → 構圖條目', '光影明暗引導視線 → 光線條目'] },
    bang: { title: '圖片如何運作', en: 'Picture This', author: 'Molly Bang', category: '視覺心理',
        uses: ['主體在畫面上方或下方帶來的情緒 → 構圖卡的主體位置', '水平、垂直、斜線的情緒 → 「線條與情緒」條目'] },
    street: { title: '街頭攝影的靈魂', en: 'Street Photography', author: 'Sophie Howarth、Stephen McLaren（布列松理論）', category: '層次與瞬間',
        uses: ['前景、中景、後景三層 → 構圖卡的前中後景', '決定性瞬間 → 「⏳ 等待瞬間」提示', '先構好圖、等主體走進來 → 新手原則 5'] },
    kenworthy: { title: '大師運鏡', en: 'Master Shots', author: 'Christopher Kenworthy', category: '運鏡調度',
        uses: ['揭示鏡頭 → 動機「揭示」', '移動產生視差 → 動機「視差」、推進、環繞', '跟隨與主觀視點 → 動機「跟隨」、第一人稱', '運鏡必須有目的 → 每顆鏡頭都標示動機'] },
    mercado: { title: '電影鏡頭語言', en: "The Filmmaker's Eye", author: 'Gustavo Mercado', category: '景別與角度',
        uses: ['五種景別與心理作用 → 景別標籤、鏡頭組檢查', '仰角、俯角的心理作用 → 角度條目', '留白方向 → 構圖卡'] },
    murch: { title: '眨眼之間', en: 'In the Blink of an Eye', author: 'Walter Murch', category: '剪輯',
        uses: ['剪輯六準則（情緒最重要）→ 剪輯包「六個檢查」、情緒曲線', '視線落點的延續 → 六個檢查第 4 項', '勇於捨棄素材 → 「學會捨棄」建議'] },
}

export type SourceRef = [BookKey, string]

export function sourceLabel([key, tech]: SourceRef): string {
    return key === 'practice' ? `🛠️ 實務經驗 · ${tech}` : `📚《${BOOKS[key].title}》· ${tech}`
}

export interface GuideItem { name: string; desc: string; key?: string; src?: SourceRef }
export interface GuideSection { id: string; title: string; short: string; items?: GuideItem[]; kind?: 'moves' | 'books'; demo?: 'size' | 'angle' }

export const GUIDE_SECTIONS: GuideSection[] = [
    { id: 'start', title: '🚀 新手入門', short: '🚀 入門', items: [
        { name: '1. 先想「感覺」', desc: '先想影片播完後，你希望朋友留言什麼（好想去、好療癒、笑死…）。之後每一顆鏡頭都為它服務。', src: ['murch', '剪輯六準則：情緒優先'] },
        { name: '2. 一個場景拍「一組」', desc: '遠景交代地點 → 中景拍動作 → 特寫拍細節 → 錄 10 秒環境音。拍齊了，剪輯就不會缺素材。', src: ['mercado', '景別系統：建立景 → 互動 → 特寫'] },
        { name: '3. 每顆多錄幾秒', desc: '至少 5 秒，開頭和結尾各停 1 秒不動，剪輯時才有地方下刀。', src: ['practice', '剪輯預留空間'] },
        { name: '4. 運鏡要有理由', desc: '想揭露 → 推進或上下搖；想立體 → 環繞；想帶觀眾一起走 → 跟拍。沒有理由就固定不動。', src: ['kenworthy', '運鏡要有目的'] },
        { name: '5. 等一下再按', desc: '好畫面常常差一個瞬間：等人走進來、等光出現、等風吹動。', src: ['street', '決定性瞬間'] },
        { name: '6. 回家先刪', desc: '捨不得、但沒有加深情緒的鏡頭，最該剪掉。', src: ['murch', '捨棄的哲學'] },
    ] },
    { id: 'size', title: '🔭 景別：主體在畫面裡有多大', short: '🔭 景別', demo: 'size', items: [
        { key: 'ELS', name: SHOT_SIZE.ELS.name, desc: '人很小、環境很大。用在開場或新地點，交代「我們在哪」，也能表現壯闊。拍法：0.5x 超廣角、站高一點。', src: ['mercado', '大遠景：人與環境的關係'] },
        { key: 'LS', name: SHOT_SIZE.LS.name, desc: '看得到人的全身和周圍環境。交代人在空間裡做什麼，例如走在石階上。', src: ['mercado', '遠景：交代空間'] },
        { key: 'MS', name: SHOT_SIZE.MS.name, desc: '腰部以上。最常用的景別，適合口播、互動、肢體動作。', src: ['mercado', '中景：肢體與互動'] },
        { key: 'CU', name: SHOT_SIZE.CU.name, desc: '臉或單一物件佔滿畫面。讓觀眾看到表情、感受情緒，例如第一口的反應。', src: ['mercado', '特寫：引導共情'] },
        { key: 'ECU', name: SHOT_SIZE.ECU.name, desc: '只拍局部：眼睛、手指、食物紋理。讓觀眾「感覺到」質地和溫度。拍法：微距或長焦靠近。', src: ['mercado', '大特寫：細節與微表情'] },
    ] },
    { id: 'angle', title: '📐 角度：相機從哪個高度拍', short: '📐 角度', demo: 'angle', items: [
        { key: 'eye', name: '平視', desc: '相機和眼睛同高，最自然、最像在現場。', src: ['mercado', '角度與觀點'] },
        { key: 'low', name: '仰角', desc: '從下往上拍，讓主體顯得高大、有力量。適合建築、鳥居、樹。', src: ['mercado', '仰視賦予力量'] },
        { key: 'high', name: '俯角', desc: '從上往下拍，呈現全貌或擺盤；拍人會顯得渺小。', src: ['mercado', '俯視削弱主體'] },
        { key: 'ground', name: '低角度', desc: '相機貼近地面，前景放大、畫面有衝勁。適合腳步、行李箱。', src: ['kenworthy', '低角度推進的張力'] },
    ] },
    { id: 'move', title: '🎥 運鏡：相機怎麼動', short: '🎥 運鏡', kind: 'moves' },
    { id: 'motive', title: '🎯 運鏡動機：為什麼要動', short: '🎯 動機', items: (Object.entries(MOTIVES) as [keyof typeof MOTIVES, (typeof MOTIVES)[keyof typeof MOTIVES]][]).map(([k, m]) => ({
        key: k, name: m.name, desc: m.desc,
        src: ({ reveal: ['kenworthy', '揭示鏡頭'], parallax: ['kenworthy', '動態視差'], follow: ['kenworthy', '跟隨鏡頭'], calm: ['practice', '固定鏡頭'],
            detail: ['mercado', '特寫讀取細節'], transition: ['practice', '轉場設計'], sound: ['practice', '環境音收錄'], moment: ['street', '決定性瞬間'] } as Record<string, SourceRef>)[k],
    })) },
    { id: 'comp', title: '🖼️ 構圖', short: '🖼️ 構圖', items: [
        { name: '三分法', desc: '畫面用兩條直線、兩條橫線分成九格，主體放在交點上，比放正中間更有張力。', src: ['freeman', '設計元素：點的位置'] },
        { name: '前 / 中 / 後景', desc: '前景（欄杆、暖簾）增加深度，中景放主體，後景交代地點。構圖卡上用三種顏色標示。', src: ['street', '三維空間層次'] },
        { name: '引導線', desc: '道路、石階、鐵軌這些線條會把視線帶向主體。', src: ['freeman', '線條引導視線'] },
        { name: '框中框', desc: '用窗框、門、鳥居把主體框起來，視線會更集中。', src: ['freeman', '畫框與邊界'] },
        { name: '留白', desc: '主體看向哪邊，那邊就多留一點空間。大量留白可以表現孤獨或不捨。', src: ['freeman', '留白與圖地關係'] },
        { name: '線條與情緒', desc: '水平線 = 平靜｜垂直線 = 穩定、莊嚴｜斜線 = 動感｜主體在上方 = 輕盈自由｜在下方 = 沉重、沉澱', src: ['bang', '形狀、位置與情緒'] },
    ] },
    { id: 'light', title: '☀️ 光線', short: '☀️ 光線', items: [
        { name: '黃金時段', desc: '日出後、日落前約 40 分鐘，光線溫暖又柔和，最有電影感。', src: ['practice', '攝影常識'] },
        { name: 'Blue hour', desc: '日落後約 20–30 分鐘，天空變成深藍，適合夜景和收尾。', src: ['practice', '攝影常識'] },
        { name: '順光 / 逆光 / 側光', desc: '順光顏色正確；逆光有輪廓光、氛圍感強；側光最有立體感。', src: ['freeman', '光影的構圖作用'] },
        { name: '避開頂光', desc: '中午光線從正上方照下來，臉上會有很深的陰影，盡量拍環境或室內。', src: ['practice', '攝影常識'] },
    ] },
    { id: 'edit', title: '✂️ 剪輯術語', short: '✂️ 剪輯', items: [
        { name: 'A-roll', desc: '對著鏡頭說話（口播），負責推進故事。', src: ['practice', 'Vlog 剪輯常用術語'] },
        { name: 'B-roll', desc: '風景、細節、空鏡，蓋在口播上方，負責營造氛圍。', src: ['practice', 'Vlog 剪輯常用術語'] },
        { name: 'J-cut', desc: '下一段的聲音比畫面早出現，例如先聽到油鍋聲，才看到廚房。', src: ['practice', '剪輯常用手法'] },
        { name: 'L-cut', desc: '上一段的聲音延續到下一個畫面。', src: ['practice', '剪輯常用手法'] },
        { name: '甩鏡轉場', desc: 'A 鏡頭甩向右結束，B 鏡頭從右邊甩進來，剪在一起像是一顆鏡頭。', src: ['practice', '剪輯常用手法'] },
        { name: '動作接續', desc: '上一顆往下搖，下一顆也往下搖，動作連起來就很順。', src: ['practice', '剪輯常用手法'] },
        { name: '卡點', desc: '切換畫面的時間對準音樂的節拍。', src: ['practice', '短影音常用手法'] },
        { name: '六個檢查', desc: '下刀前依序問自己：情緒 > 故事 > 節奏 > 視線 > 方向 > 空間。越前面越重要。', src: ['murch', '剪輯六準則'] },
    ] },
    { id: 'books', title: '📚 參考書目', short: '📚 書目', kind: 'books' },
]

export const MOVE_SRC: Record<VlogMove, SourceRef> = {
    static: ['practice', '固定鏡頭'], pan: ['practice', '基本運鏡'], tilt: ['kenworthy', '揭示鏡頭'], dolly: ['kenworthy', '推軌與視差'],
    orbit: ['kenworthy', '環繞與視差'], whip: ['practice', '轉場手法'], pov: ['kenworthy', '主觀視點'],
}
