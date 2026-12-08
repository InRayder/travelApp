import { describe, it, expect } from 'vitest'
import { pickVoice } from '../speech'

const v = (voiceURI: string, lang: string) => ({ voiceURI, lang, name: voiceURI } as SpeechSynthesisVoice)
const voices = [v('ja1', 'ja-JP'), v('ko1', 'ko-KR'), v('en-gb', 'en-GB'), v('en-us', 'en_US')]

describe('pickVoice', () => {
    it('設定的語音語言相符才用', () => {
        expect(pickVoice(voices, 'ja-JP', 'ja1')?.voiceURI).toBe('ja1')
        expect(pickVoice(voices, 'ko-KR', 'ja1')?.voiceURI).toBe('ko1')
    })
    it('優先完全相同的地區，其次同語言', () => {
        expect(pickVoice(voices, 'en-US')?.voiceURI).toBe('en-us')
        expect(pickVoice(voices, 'en-AU')?.voiceURI).toBe('en-gb')
        expect(pickVoice(voices, 'th-TH')).toBeUndefined()
    })
})
