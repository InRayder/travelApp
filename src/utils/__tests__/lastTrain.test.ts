import { describe, it, expect } from 'vitest'
import { cleanLastTrain, lastStopOf, lastTrainText, normalizeHm } from '../lastTrain'
import { parseLastTrain } from '../../services/lastTrainAi'

describe('末班車資料', () => {
    it('時間格式整理，不合格的不存', () => {
        expect(normalizeHm('9:05')).toBe('09:05')
        expect(normalizeHm('24:10')).toBe('')
        expect(cleanLastTrain({ time: '23:41', line: ' 空港線 ', from: '' })).toEqual({ time: '23:41', line: '空港線' })
        expect(cleanLastTrain({ time: '晚上' })).toBeUndefined()
        expect(lastTrainText({ time: '23:41', line: '空港線', from: '天神' })).toBe('23:41 空港線（天神上車）')
    })
    it('AI 回傳 found=false 或時間不對就當查不到', () => {
        expect(parseLastTrain({ found: false, time: '23:41' })).toBeNull()
        expect(parseLastTrain({ found: true, time: '', line: 'x' })).toBeNull()
        expect(parseLastTrain({ found: true, time: '0:12', line: '西鐵', from: '天神', note: '' })).toEqual({ time: '00:12', line: '西鐵', from: '天神' })
    })
    it('起點是這天最晚、不是住宿的站', () => {
        const day = { dateStr: '', events: [
            { title: 'B', location: 'b', category: 'food', time: '20:00' },
            { title: '飯店', category: 'stay', time: '22:00' },
            { title: 'A', location: 'a', category: 'fun', time: '10:00' },
        ] } as never
        expect(lastStopOf(day)?.title).toBe('B')
    })
})
