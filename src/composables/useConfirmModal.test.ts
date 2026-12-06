import { describe, it, expect, vi } from 'vitest'
import { useConfirmModal } from './useConfirmModal'

describe('useConfirmModal', () => {
    it('open / close', () => {
        const m = useConfirmModal()
        m.open('標題', '內容', () => {})
        expect([m.isOpen.value, m.title.value, m.message.value, m.showCancel.value]).toEqual([true, '標題', '內容', true])
        m.close()
        expect(m.isOpen.value).toBe(false)
    })

    it('openAlert 不顯示取消按鈕', () => {
        const m = useConfirmModal()
        m.openAlert('完成')
        expect([m.title.value, m.showCancel.value]).toEqual(['提示', false])
    })

    it('確認後執行 callback，且 callback 開的提示不會被接著的 close 關掉', async () => {
        const m = useConfirmModal()
        const done = vi.fn()
        m.open('清空', '確定？', () => {
            done()
            m.openAlert('已清空')
        })
        // ConfirmModal 依序發出 confirm、close
        m.confirm()
        m.close()
        await Promise.resolve()
        expect(done).toHaveBeenCalledOnce()
        expect(m.isOpen.value).toBe(true)
        expect(m.message.value).toBe('已清空')
    })

    it('取消時不執行 callback', async () => {
        const m = useConfirmModal()
        const cb = vi.fn()
        m.open('t', 'm', cb)
        m.close()
        m.confirm()
        await Promise.resolve()
        expect(cb).not.toHaveBeenCalled()
    })
})
