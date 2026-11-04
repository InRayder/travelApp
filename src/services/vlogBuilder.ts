/**
 * Vlog 故事板組裝：把來源景點 → 場景 → 章節
 * 模板生成與 AI 生成共用同一套規則（故事段落、光線、器材替代、段落感覺）
 */
import type { Day, Event, VlogArc, VlogChapter, VlogFeel, VlogGear, VlogMood, VlogScene, VlogShot, VlogWho } from '../stores/trip'
import { GEAR_FALLBACK, VLOG_ARC } from '../data/vlog/meta'
import { FEELS, MOODS, moodLevel } from '../data/vlog/feelings'
import { PEAK_EXTRA, SHOT_TEMPLATES, type TemplateShot } from '../data/vlog/templates'
import { getDayLight, lightHint, type DayLight } from '../utils/sunTimes'

export interface SceneSource {
    id: string
    eventId?: string
    title: string
    time: string
    dayIndex: number
    category: Event['category']
    lat?: number
    lng?: number
    star?: 'hook' | 'ending'
    past?: boolean
}

export interface BuildContext {
    feel?: VlogFeel
    who?: VlogWho
    peakId?: string
    moods?: Record<string, VlogMood>
    gear: VlogGear[]
    startDate: string
    fallbackCoord?: [number, number]
}

const WHO_NAME: Record<VlogWho, string> = { me: '你', pair: '另一半', family: '孩子', friends: '朋友們', scenery: '' }

/** 行程中心點：沒有座標的事件，用整趟行程座標的平均值計算光線 */
export function tripCenter(days: Day[]): [number, number] | undefined {
    const pts = days.flatMap(d => d.events).filter(e => typeof e.lat === 'number' && typeof e.lng === 'number')
    if (!pts.length) return undefined
    return [pts.reduce((a, e) => a + (e.lat as number), 0) / pts.length, pts.reduce((a, e) => a + (e.lng as number), 0) / pts.length]
}

export function dayDate(startDate: string, dayIndex: number): Date {
    const d = startDate ? new Date(`${startDate}T12:00:00`) : new Date()
    if (Number.isNaN(d.getTime())) return new Date()
    d.setDate(d.getDate() + dayIndex)
    return d
}

export function lightFor(src: { lat?: number; lng?: number; dayIndex: number }, ctx: Pick<BuildContext, 'startDate' | 'fallbackCoord'>): DayLight | null {
    const lat = src.lat ?? ctx.fallbackCoord?.[0]
    const lng = src.lng ?? ctx.fallbackCoord?.[1]
    if (lat === undefined || lng === undefined) return null
    return getDayLight(dayDate(ctx.startDate, src.dayIndex), lat, lng)
}

/** 使用者沒有指定器材時，換成手上有的器材 */
export function resolveDevice(device: VlogGear, gear: VlogGear[]): VlogGear {
    if (!gear.length || gear.includes(device)) return device
    return GEAR_FALLBACK.find(g => gear.includes(g)) || gear[0]
}

export function arcFor(src: SceneSource, i: number, n: number, peakId?: string): VlogArc {
    if (src.id === peakId) return 'peak'
    if (src.star === 'hook') return 'hook'
    if (i === n - 1 || src.star === 'ending') return 'ending'
    if (i === 0) return 'setup'
    return src.category === 'fun' || src.category === 'food' ? 'peak' : 'setup'
}

function shotSec(t: TemplateShot, feel?: VlogFeel) {
    if (t.type === 'SOUND') return 5
    const base = feel ? FEELS[feel].sec : 3
    return Math.max(1, Math.round(base * t.w * 2) / 2)
}

function personalize(text: string, who?: VlogWho) {
    if (who === 'scenery') return text
    return text.replace(/主角/g, who ? WHO_NAME[who] : '同伴')
}

export function shotFromTemplate(t: TemplateShot, title: string, ctx: BuildContext): VlogShot {
    const device = resolveDevice(t.device, ctx.gear)
    const swapped = device !== t.device
    let desc = swapped && t.alt ? t.alt(title) : t.desc(title)
    if (t.person && ctx.who === 'scenery') desc = `空鏡：${title}的風景，讓路人自然走過`
    return {
        id: crypto.randomUUID(),
        type: t.type, size: t.size, angle: t.angle, device,
        lens: swapped ? '廣角' : t.lens,
        move: t.move, motive: t.motive,
        sec: shotSec(t, ctx.feel), priority: t.priority,
        desc: personalize(desc, ctx.who),
        alt: t.alt?.(title),
        layers: { fg: t.layers[0], mg: personalize(t.layers[1], ctx.who), bg: t.layers[2] },
        geom: t.geom, why: t.why, moment: t.moment,
        status: 'todo', keep: true,
    }
}

export function buildTemplateScene(src: SceneSource, ctx: BuildContext): VlogScene {
    const isPeak = src.id === ctx.peakId
    const mood: VlogMood = ctx.moods?.[src.id] ?? (src.category === 'food' ? '滿足' : src.category === 'transport' ? '期待' : '驚嘆')
    const light = lightHint(src.time, lightFor(src, ctx))
    const tpls = [...(SHOT_TEMPLATES[src.category] || SHOT_TEMPLATES.fun), ...(isPeak ? PEAK_EXTRA : [])]
    return {
        id: crypto.randomUUID(),
        eventId: src.eventId,
        title: src.title,
        time: src.time || '—',
        dayIndex: src.dayIndex,
        category: src.category,
        lat: src.lat, lng: src.lng,
        mood,
        level: moodLevel(mood, isPeak),
        light: light.text,
        golden: light.golden,
        ask: { feel: mood, tell: `來到${src.title}`, reveal: '先遠後近' },
        shots: tpls.map(t => shotFromTemplate(t, src.title, ctx)),
    }
}

/** 依天數與故事段落組成章節；同一天同一段落的連續場景放在同一章 */
export function assembleChapters(items: { scene: VlogScene; arc: VlogArc; chapterTitle?: string }[]): VlogChapter[] {
    const out: VlogChapter[] = []
    for (const { scene, arc, chapterTitle } of items) {
        const title = chapterTitle || `Day ${scene.dayIndex + 1}・${VLOG_ARC[arc].label}`
        const last = out[out.length - 1]
        if (last && last.dayIndex === scene.dayIndex && last.title === title) last.scenes.push(scene)
        else out.push({ id: crypto.randomUUID(), dayIndex: scene.dayIndex, title, arc, scenes: [scene] })
    }
    return out
}

export function buildTemplateBoard(sources: SceneSource[], ctx: BuildContext): VlogChapter[] {
    return assembleChapters(sources.map((s, i) => ({ scene: buildTemplateScene(s, ctx), arc: arcFor(s, i, sources.length, ctx.peakId) })))
}

export function moodEmoji(m: VlogMood) {
    return MOODS[m]?.emoji ?? '🎬'
}
