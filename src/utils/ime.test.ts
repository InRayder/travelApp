import { describe, it, expect } from 'vitest'
import { isImeComposing, shouldSubmitOnEnter } from './ime'

const key = (init: KeyboardEventInit & { keyCode?: number }) => {
  const e = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true, ...init })
  if (init.keyCode !== undefined) Object.defineProperty(e, 'keyCode', { value: init.keyCode })
  return e
}

describe('isImeComposing', () => {
  it('組字中（isComposing）', () => {
    expect(isImeComposing(key({ isComposing: true }))).toBe(true)
  })
  it('Safari 選字確定（keyCode 229）', () => {
    expect(isImeComposing(key({ keyCode: 229 }))).toBe(true)
  })
  it('一般 Enter', () => {
    expect(isImeComposing(key({ keyCode: 13 }))).toBe(false)
  })
})

describe('shouldSubmitOnEnter', () => {
  it('一般 Enter 送出並擋掉預設行為', () => {
    const e = key({ keyCode: 13 })
    expect(shouldSubmitOnEnter(e)).toBe(true)
    expect(e.defaultPrevented).toBe(true)
  })
  it('選字中不送出、不擋', () => {
    const e = key({ isComposing: true })
    expect(shouldSubmitOnEnter(e)).toBe(false)
    expect(e.defaultPrevented).toBe(false)
    expect(shouldSubmitOnEnter(key({ keyCode: 229 }))).toBe(false)
  })
  it('Shift+Enter 換行', () => {
    const e = key({ shiftKey: true, keyCode: 13 })
    expect(shouldSubmitOnEnter(e, { allowShiftNewline: true })).toBe(false)
    expect(e.defaultPrevented).toBe(false)
    expect(shouldSubmitOnEnter(key({ shiftKey: true, keyCode: 13 }))).toBe(true)
  })
  it('不是 Enter', () => {
    expect(shouldSubmitOnEnter(key({ key: 'a' }))).toBe(false)
  })
})
