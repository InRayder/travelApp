import { describe, it, expect } from 'vitest'
import { EXAMPLE_TRIP } from '../exampleTrip'
import { EXAMPLE_POOL, EXAMPLE_POOL_NAMES } from '../examplePool'
import { hasBudget } from '../../utils/budget'

describe('範例行程：想去池與預算', () => {
    it('投票和留言對到的攻略都在範例行程裡，留言的人都有名字', () => {
        const ids = new Set(Object.values(EXAMPLE_TRIP.attractionGuides || {}).map(g => g.id))
        Object.values(EXAMPLE_POOL.votes).forEach(p => Object.keys(p).forEach(id => expect(ids, id).toContain(id)))
        EXAMPLE_POOL.comments.forEach(c => {
            expect(ids).toContain(c.guideId)
            expect(c.uid === 'me' || EXAMPLE_POOL_NAMES[c.uid]).toBeTruthy()
        })
    })

    it('範例有行前預算', () => {
        expect(hasBudget(EXAMPLE_TRIP.settings?.budget)).toBe(true)
    })
})
