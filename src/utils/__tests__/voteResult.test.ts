import { describe, expect, it } from 'vitest'
import { chosenByDefault, leftOut, needTalk } from '../voteResult'

describe('投票結果先幫忙勾哪幾個', () => {
    it('投過的人過半想去、沒有人不想去才勾；只有一個人投不算', () => {
        expect(chosenByDefault('a', [{ a: 'love' }, { a: 'must' }, { a: 'ok' }, {}])).toBe(true)
        expect(chosenByDefault('a', [{ a: 'love' }, { a: 'ok' }])).toBe(false)
        expect(chosenByDefault('a', [{ a: 'love' }, { a: 'love' }, { a: 'no' }])).toBe(false)
        expect(chosenByDefault('a', [{ a: 'love' }, {}])).toBe(false)
    })
    it('有人想去的都沒選到，先補他最想去的', () => {
        expect(leftOut({ a: 'love', b: 'must' }, ['c'], ['a', 'b', 'c'])).toBe('b')
        expect(leftOut({ a: 'love', b: 'must' }, ['a'], ['a', 'b', 'c'])).toBe('')
        expect(leftOut({ a: 'ok' }, [], ['a'])).toBe('')
        expect(leftOut({ old: 'love' }, [], ['a'])).toBe('')
    })
    it('意見不一致的要聊，只有一個人想去的不用', () => {
        expect(needTalk('a', [{ a: 'love' }, { a: 'no' }])).toBe(true)
        expect(needTalk('a', [{ a: 'must' }, { a: 'ok' }])).toBe(true)
        expect(needTalk('a', [{ a: 'love' }, { a: 'ok' }])).toBe(false)
        expect(needTalk('a', [{ a: 'no' }])).toBe(false)
    })
})
