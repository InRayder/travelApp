import { describe, it, expect } from 'vitest'
import { backupFileName, formatTripBackup, prepareBackupForImport } from './tripBackup'

describe('formatTripBackup', () => {
    it('縮排輸出', () => {
        expect(formatTripBackup('{"a":1}')).toBe('{\n  "a": 1\n}')
    })

    it('沒有資料或格式錯誤時回傳 null', () => {
        expect(formatTripBackup(null)).toBeNull()
        expect(formatTripBackup('{bad')).toBeNull()
    })
})

describe('backupFileName', () => {
    it('以日期命名', () => {
        expect(backupFileName(new Date('2026-12-06T10:00:00Z'))).toBe('easy_trip_backup_2026-12-06.json')
    })
})

describe('prepareBackupForImport', () => {
    it('一般物件原樣輸出', () => {
        expect(JSON.parse(prepareBackupForImport('{"title":"x"}'))).toEqual({ title: 'x' })
    })

    it('支援被字串化兩次的格式', () => {
        expect(JSON.parse(prepareBackupForImport(JSON.stringify('{"title":"x"}')))).toEqual({ title: 'x' })
    })

    it('沒有交通資料的交通類行程補上預設步行', () => {
        const out = JSON.parse(prepareBackupForImport(JSON.stringify({
            days: [{ events: [
                { category: 'transport', time: '10:00', endTime: '10:20' },
                { category: 'transport', time: '11:00', transports: [{ type: 'public' }] },
                { category: 'fun', time: '12:00' }
            ] }]
        })))
        const [a, b, c] = out.days[0].events
        expect(a.transport).toMatchObject({ type: 'walk', dep: '10:00', arr: '10:20', note: '預設步行' })
        expect(b.transport).toBeUndefined()
        expect(c.transport).toBeUndefined()
    })

    it('格式錯誤時丟出例外', () => {
        expect(() => prepareBackupForImport('nope')).toThrow()
    })
})
