import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import JournalThumb from '../journal/JournalThumb.vue'
import type { JournalItem } from '../../utils/journal'

const thumb = (over: object) => mount(JournalThumb, { props: { fileUrl: () => '', item: { id: 'a', t: 'ink', x: 0, y: 0, s: 1, r: 0, d: 'M0 0L5 5', color: '#D64045', size: 3, bw: 32, bh: 32, ...over } as unknown as JournalItem } })

it('手繪線條的縮圖照原本的樣子畫', () => {
    const p = thumb({}).get('path')
    expect(p.attributes()).toMatchObject({ d: 'M0 0L5 5', stroke: '#D64045', 'stroke-width': '3' })
})

it.each(['d', 'color', 'size', 'bw', 'bh'])('%s 裡的標籤不會變成畫面上的元件', key => {
    const w = thumb({ [key]: '"/><img src=x onerror="1"><g a="' })
    expect(w.find('img').exists()).toBe(false)
    expect(w.findAll('path')).toHaveLength(1)
})
