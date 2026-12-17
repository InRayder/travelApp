/**
 * 判斷這次按鍵是不是輸入法（注音、拼音、日文…）正在選字。
 *
 * 用注音打字時，按 Enter 是「確定選字」，不是「送出」。
 * 如果這時候就送出並清空輸入框，輸入法隨後又把選好的字寫回去，就會殘留文字。
 *
 * - 多數瀏覽器：組字中 `isComposing` 為 true。
 * - macOS / iOS Safari：compositionend 比 keydown 先觸發，`isComposing` 已經是 false，
 *   但 keyCode 仍是 229，所以兩個都要看。
 */
export function isImeComposing(e: KeyboardEvent): boolean {
  return e.isComposing || e.keyCode === 229
}

/**
 * 「按 Enter 送出」的鍵盤事件處理：選字中不送出；`allowShiftNewline` 時 Shift+Enter 保留換行。
 * 回傳 true 代表該送出（已經 preventDefault）。
 */
export function shouldSubmitOnEnter(e: KeyboardEvent, opts: { allowShiftNewline?: boolean } = {}): boolean {
  if (e.key !== 'Enter') return false
  if (isImeComposing(e)) return false
  if (opts.allowShiftNewline && e.shiftKey) return false
  e.preventDefault()
  return true
}
