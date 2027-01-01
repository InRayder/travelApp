/**
 * 設定的搜尋清單：打「匯率」「通知」就找得到在哪一頁。
 * 新增設定項目時加一筆；at 對應畫面上的 data-setting，點了會捲到那裡（那一項暫時沒顯示時就停在頁面最上面）。
 */
export type SettingsTabId = 'trip' | 'passes' | 'members' | 'who' | 'account' | 'services' | 'wallet' | 'menu' | 'prefs' | 'notify' | 'ai' | 'system'

export interface SettingEntry { tab: SettingsTabId; label: string; keywords: string; at?: string }

export const SETTINGS_INDEX: SettingEntry[] = [
  { tab: 'trip', label: '旅遊標題', keywords: '名稱 名字 改名' },
  { tab: 'trip', label: '目的地', keywords: '國家 城市 語言', at: 'destination' },
  { tab: 'trip', label: '開始日期', keywords: '出發日 時間', at: 'start-date' },
  { tab: 'trip', label: '旅伴名單', keywords: '新增旅伴 改名 同行', at: 'travelers' },
  { tab: 'trip', label: '預設幣別', keywords: '貨幣 日圓 韓元 台幣 錢', at: 'currency' },
  { tab: 'trip', label: '匯率', keywords: '換算 台幣 更新匯率 TWD', at: 'rate' },
  { tab: 'trip', label: '祕密行動', keywords: '臥底 任務 遊戲 參加 打開 關掉', at: 'secret' },
  { tab: 'passes', label: '周遊券', keywords: '交通票券 一日券 JR Pass 票價' },
  { tab: 'members', label: '成員與邀請', keywords: '共用 分享 邀請連結 權限 退出 旅伴 一起編輯' },
  { tab: 'who', label: '誰看得到', keywords: '隱私 共用 個人 旅伴 看不到 同時改 蓋掉' },
  { tab: 'account', label: '登入與登出', keywords: 'Google 帳號' },
  { tab: 'account', label: '雲端上的行程', keywords: '同步 上傳 下載', at: 'cloud-trips' },
  { tab: 'account', label: '刪除帳號', keywords: '移除 註銷', at: 'delete-account' },
  { tab: 'services', label: '連接 LINE', keywords: '阿琵 機器人 群組 中斷' },
  { tab: 'services', label: '連接 Claude', keywords: '聊天 App 連接器 MCP 中斷', at: 'connector' },
  { tab: 'services', label: '行事曆網址', keywords: 'Google 日曆 Apple 訂閱 中斷', at: 'calendar' },
  { tab: 'wallet', label: '信用卡', keywords: '回饋 手續費 刷卡', at: 'cards' },
  { tab: 'wallet', label: '收款帳號', keywords: '銀行 轉帳 結算 QR', at: 'pay' },
  { tab: 'menu', label: '編輯選單', keywords: '阿琵 快速動作 左滑 日期列 底部 選單列 導覽 排序 順序 收起來 隱藏 更多 自訂' },
  { tab: 'menu', label: '自訂連結', keywords: '捷徑 網站 網址 加入', at: 'menu-links' },
  { tab: 'menu', label: '我的頁面', keywords: 'Claude 自己做 自訂頁面 工具 小程式', at: 'menu-pages' },
  { tab: 'menu', label: '選單恢復預設', keywords: '重設 還原', at: 'menu-reset' },
  { tab: 'prefs', label: '打開 App 先看哪一頁', keywords: '今天 行程 首頁 預設頁面' },
  { tab: 'prefs', label: '時間格式', keywords: '12 小時 24 小時 上午 下午 AM PM', at: 'time-format' },
  { tab: 'prefs', label: '語音', keywords: '聲音 發音 念 日語 會話', at: 'voice' },
  { tab: 'prefs', label: '地圖樣式', keywords: '底圖 顏色 街道 OSM', at: 'map-style' },
  { tab: 'prefs', label: '地圖上看得到的捷運和鐵路', keywords: '地鐵 路線 車站 支援 城市 JR 電車', at: 'metro' },
  { tab: 'notify', label: '旅途提醒', keywords: '通知 推播 早安 出門 退房 末班車 留言' },
  { tab: 'ai', label: '開通 AI', keywords: '邀請碼 次數 助手 助理 額度 設定' },
  { tab: 'ai', label: '自己的 API Key', keywords: 'Gemini 金鑰 Google AI Studio', at: 'api-key' },
  { tab: 'ai', label: 'AI 模型', keywords: 'Model Gemini Flash Pro', at: 'ai-model' },
  { tab: 'ai', label: '自訂 AI 提示詞', keywords: 'Prompt 指令', at: 'ai-prompt' },
  { tab: 'ai', label: 'Google 即時搜尋', keywords: '上網 查資料', at: 'ai-search' },
  { tab: 'ai', label: '參考我過去的旅行', keywords: '經驗 踩雷 偏好', at: 'ai-experience' },
  { tab: 'system', label: '匯出備份', keywords: '下載 JSON 資料' },
  { tab: 'system', label: '匯入備份', keywords: '還原 JSON 資料', at: 'import' },
  { tab: 'system', label: '載入範例行程', keywords: '福岡 九州', at: 'example' },
  { tab: 'system', label: '重看開場影片、操作導覽', keywords: '帶我走一圈 教學', at: 'tour' },
  { tab: 'system', label: '推薦給朋友', keywords: '介紹影片 分享 App 傳給朋友', at: 'recommend' },
  { tab: 'system', label: '清空這趟的內容', keywords: '清空所有資料 刪除 重來 重設', at: 'reset' },
]

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, '')

/** 找設定；名稱符合的排在只有關鍵字符合的前面 */
export function searchSettings(query: string): SettingEntry[] {
  const q = norm(query)
  if (!q) return []
  const byLabel = SETTINGS_INDEX.filter(e => norm(e.label).includes(q))
  return [...byLabel, ...SETTINGS_INDEX.filter(e => !byLabel.includes(e) && norm(e.keywords).includes(q))]
}
