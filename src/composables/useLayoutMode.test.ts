import { describe, it, expect } from 'vitest'
import { resolveLayoutMode } from './useLayoutMode'

describe('resolveLayoutMode', () => {
  it('窄螢幕維持手機版', () => {
    expect(resolveLayoutMode(390, 844)).toBe('phone')
    expect(resolveLayoutMode(767, 1024)).toBe('phone')
  })
  it('iPad 直向', () => {
    expect(resolveLayoutMode(820, 1180)).toBe('tablet-portrait')
  })
  it('iPad 橫向與桌面', () => {
    expect(resolveLayoutMode(1180, 820)).toBe('tablet-landscape')
    expect(resolveLayoutMode(1440, 900)).toBe('tablet-landscape')
  })
})
