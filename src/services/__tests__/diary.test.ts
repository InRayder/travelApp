import { describe, it, expect, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { nextTick } from 'vue'
import { diary, entriesOn, myEntry, saveDiary, startDiary, streak } from '../diary'
import { useTripListStore } from '../../stores/tripList'

beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
})

describe('一分鐘日記', () => {
    it('本機行程：存在裝置上，照片保留與新增，換行程分開', async () => {
        const list = useTripListStore()
        list.loadIndex()
        startDiary()
        await nextTick()
        await saveDiary('2027-01-04', { text: '  屋台好暖 ', mood: 'great', ratings: { e1: 'up' }, keep: [], add: ['data:image/jpeg;base64,AA', 'data:image/jpeg;base64,BB', 'data:image/jpeg;base64,CC', 'data:image/jpeg;base64,DD'] }, '我')
        const e = myEntry('2027-01-04')!
        expect(e).toMatchObject({ text: '屋台好暖', mood: 'great', ratings: { e1: 'up' }, uid: 'me' })
        expect(e.photos).toHaveLength(3)

        await saveDiary('2027-01-04', { text: '改', mood: '', ratings: {}, keep: e.photos.slice(0, 1), add: [] }, '我')
        expect(myEntry('2027-01-04')!.photos).toHaveLength(1)
        expect(entriesOn('2027-01-04')).toHaveLength(1)

        list.createTrip('別趟')
        await nextTick()
        expect(myEntry('2027-01-04')).toBeNull()
        list.setActiveTrip(list.trips[0].id)
        await nextTick()
        expect(myEntry('2027-01-04')!.text).toBe('改')
    })

    it('連續天數：今天沒寫就從昨天算', () => {
        diary.myId = 'u1'
        const mk = (date: string, uid = 'u1') => ({ date, uid, name: '', text: '', mood: '', ratings: {}, photos: [], updatedAt: '' })
        diary.entries = { a: mk('d1'), b: mk('d2'), c: mk('d3', 'u2'), d: mk('d4') }
        const dates = ['d1', 'd2', 'd3', 'd4', 'd5']
        expect(streak(dates, 'd2')).toBe(2)
        expect(streak(dates, 'd3')).toBe(2)
        expect(streak(dates, 'd4')).toBe(1)
        expect(streak(dates, 'd5')).toBe(1)
        expect(entriesOn('d3').map(e => e.uid)).toEqual(['u2'])
    })
})

describe('舊版範例日記的照片', () => {
    it('刪掉的 SVG 插畫換成現在的照片，沒有對應的拿掉，其他照片不動', async () => {
        const { migrateExamplePhotos } = await import('../diary')
        const e = (photos: string[]) => ({ date: '2027-01-04', uid: 'me', name: '我', text: '', mood: '', ratings: {}, updatedAt: '', photos: photos.map(url => ({ url })) })
        const out = migrateExamplePhotos({
            a: e(['/example/diary-yatai.svg']),
            b: e(['/example/diary-kaki.svg', 'data:image/jpeg;base64,AA']),
            c: e(['https://x/y.jpg']),
        })
        expect(out.a.photos).toEqual([{ url: '/example/diary-yatai.jpg' }])
        expect(out.b.photos).toEqual([{ url: 'data:image/jpeg;base64,AA' }])
        expect(out.c.photos).toEqual([{ url: 'https://x/y.jpg' }])
    })
})
