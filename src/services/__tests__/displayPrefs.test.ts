import { beforeEach, describe, expect, it } from 'vitest'
import { displayPrefs, reloadDisplay, seedDisplay, setDisplay, setVoice, voiceFor } from '../displayPrefs'

beforeEach(() => {
    localStorage.clear()
    reloadDisplay()
})

describe('displayPrefs', () => {
    it('第一次沿用行程原本的，之後打開別趟不會再變', () => {
        seedDisplay({ timeFormat: '12h', mapStyle: 'osm' as never })
        expect(displayPrefs).toMatchObject({ timeFormat: '12h', mapStyle: 'osm' })
        seedDisplay({ timeFormat: '24h' })
        expect(displayPrefs.timeFormat).toBe('12h')
    })

    it('自己改過就留著，重新打開還在', () => {
        setDisplay({ timeFormat: '12h' })
        reloadDisplay()
        expect(displayPrefs.timeFormat).toBe('12h')
    })

    it('語音每種語言各記各的；沒選過用行程的，選「預設」就是預設', () => {
        expect(voiceFor('ja-JP', '行程的')).toBe('行程的')
        setVoice('ja-JP', 'ja1')
        expect(voiceFor('ja-JP', '行程的')).toBe('ja1')
        expect(voiceFor('ko-KR', '行程的')).toBe('行程的')
        setVoice('ja-JP', '')
        expect(voiceFor('ja-JP', '行程的')).toBe('')
    })

    it('存的內容壞掉就用預設', () => {
        localStorage.setItem('easy_trip_display_v1', '{bad')
        reloadDisplay()
        expect(displayPrefs.timeFormat).toBe('24h')
    })
})
