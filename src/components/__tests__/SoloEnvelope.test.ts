import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import SoloEnvelope from '../secret/solo/SoloEnvelope.vue'

vi.mock('../secret/sound', () => ({ ringLetter: vi.fn() }))
afterEach(() => { vi.useRealTimers(); document.head.innerHTML = ''; document.body.innerHTML = '' })

describe('昨天的旅人的信封', () => {
  it('點了蠟封，信紙真的會出來，看得到之後才換成信', async () => {
    // 用真的樣式：樣式沒對到的話，畫面上什麼都不會動
    document.head.innerHTML = `<style>${readFileSync('src/components/secret/secret.css', 'utf8')}</style>`
    vi.useFakeTimers()
    const w = mount({ components: { SoloEnvelope }, emits: ['open'], template: '<div class="sg"><SoloEnvelope note="神社的信" @open="$emit(\'open\')" /></div>' }, { attachTo: document.body })
    const look = (s: string) => getComputedStyle(w.find(s).element)
    expect(look('.paper').visibility).toBe('hidden')
    await w.find('[data-test="solo-unseal"]').trigger('click')
    expect(look('.paper').visibility).toBe('visible')
    expect(look('.seal .whole').display).toBe('none')
    expect(w.find('.paper').text()).toContain('神社的信')
    vi.advanceTimersByTime(1100)
    expect(w.emitted('open')).toBeUndefined()
    vi.advanceTimersByTime(1000)
    expect(w.emitted('open')).toHaveLength(1)
    w.unmount()
  })
})
