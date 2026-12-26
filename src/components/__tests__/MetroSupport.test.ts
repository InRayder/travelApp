import { flushPromises, mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import MetroSupport from '../settings/MetroSupport.vue'
import { METRO_CITIES } from '../../data/metro'
import { loadMetro } from '../../utils/metro'

it('列出每個有彩色路網的城市和它的路線', async () => {
    const w = mount(MetroSupport)
    await Promise.all(METRO_CITIES.map(loadMetro))
    await flushPromises()
    const rows = w.findAll('[data-test="metro-city"]')
    expect(rows).toHaveLength(METRO_CITIES.length)
    const fukuoka = rows.find(r => r.text().includes('福岡'))!
    for (const name of ['3 條線', '機場線', '箱崎線', '七隈線']) expect(fukuoka.text()).toContain(name)
})
