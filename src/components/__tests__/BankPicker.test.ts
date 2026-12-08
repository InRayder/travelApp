import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import BankPicker from '../BankPicker.vue'
import { searchBanks } from '../../data/twBanks'

const stubs = { 'font-awesome-icon': true }

describe('銀行選單', () => {
    it('用中文、別名或代碼篩選', () => {
        expect(searchBanks('822').map(b => b.code)).toEqual(['822'])
        expect(searchBanks('郵局').map(b => b.code)).toEqual(['700'])
        expect(searchBanks('臺灣銀行').map(b => b.code)).toContain('004')
        expect(searchBanks('台灣銀行').map(b => b.code)).toContain('004')
        expect(searchBanks('line').map(b => b.code)).toEqual(['824'])
    })
    it('打字篩選後點選，值是「代碼 名稱」', async () => {
        const w = mount(BankPicker, { props: { modelValue: '', dataTest: 'bank' }, global: { stubs } })
        const input = w.find('[data-test="bank"]')
        await input.trigger('focus')
        await input.setValue('中信')
        expect(w.findAll('[role="option"]').map(o => o.text())).toEqual(['822中國信託'])
        await w.find('[data-test="bank-option-822"]').trigger('mousedown')
        const ev = w.emitted('update:modelValue')!
        expect(ev[ev.length - 1]).toEqual(['822 中國信託'])
        expect(w.find('[role="listbox"]').exists()).toBe(false)
    })
})
