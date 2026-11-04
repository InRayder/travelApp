/**
 * Vlog Studio 狀態
 * - 每趟旅程可以有多個 Vlog 專案，存在 localStorage `easy_trip_vlog_v1_<tripId>`
 * - 器材與導演模式是跨旅程的個人偏好，存在 `easy_trip_vlog_prefs_v1`
 * - 縮圖存在 IndexedDB（services/vlogMedia.ts），這裡只存 thumbId
 * - 延伸版本會沿用相同的鏡頭 id，打勾、縮圖會同步到同一趟旅程的所有版本
 */
import { defineStore } from 'pinia'
import type { VlogGear, VlogNote, VlogProject, VlogShot } from './types'
import { deleteThumb } from '../services/vlogMedia'

const PREFS_KEY = 'easy_trip_vlog_prefs_v1'
const projectsKey = (tripId: string) => `easy_trip_vlog_v1_${tripId}`

interface VlogPrefs {
    gear: VlogGear[]
    gearModel: Partial<Record<VlogGear, string>>
    gearRemembered: boolean
    directorMode: boolean
    /** 拍攝頁的 🌙 夜間／戶外模式（暗色） */
    shootDark: boolean
}

const DEFAULT_PREFS: VlogPrefs = { gear: ['phone'], gearModel: {}, gearRemembered: false, directorMode: false, shootDark: false }

/** 同步到其他版本的欄位（拍攝成果），其餘欄位（秒數、是否保留）各版本獨立 */
const SHARED_SHOT_FIELDS: (keyof VlogShot)[] = ['status', 'thumbId', 'note', 'doneAt']

export const useVlogStore = defineStore('vlog', {
    state: () => ({
        tripId: '',
        projects: [] as VlogProject[],
        prefs: { ...DEFAULT_PREFS } as VlogPrefs,
    }),
    getters: {
        projectById: (state) => (id: string) => state.projects.find(p => p.id === id),
    },
    actions: {
        load(tripId: string) {
            this.tripId = tripId
            try {
                const raw = localStorage.getItem(projectsKey(tripId))
                this.projects = raw ? JSON.parse(raw) : []
            } catch (e) {
                console.error('Vlog data load failed', e)
                this.projects = []
            }
            try {
                const p = localStorage.getItem(PREFS_KEY)
                this.prefs = p ? { ...DEFAULT_PREFS, ...JSON.parse(p) } : { ...DEFAULT_PREFS }
            } catch {
                this.prefs = { ...DEFAULT_PREFS }
            }
        },
        save() {
            if (!this.tripId) return
            localStorage.setItem(projectsKey(this.tripId), JSON.stringify(this.projects))
        },
        savePrefs() {
            localStorage.setItem(PREFS_KEY, JSON.stringify(this.prefs))
        },
        setGear(gear: VlogGear[], gearModel: Partial<Record<VlogGear, string>>) {
            this.prefs.gear = gear.length ? gear : ['phone']
            this.prefs.gearModel = gearModel
            this.prefs.gearRemembered = true
            this.savePrefs()
        },
        setShootDark(on: boolean) {
            this.prefs.shootDark = on
            this.savePrefs()
        },
        setDirectorMode(on: boolean) {
            this.prefs.directorMode = on
            this.savePrefs()
        },
        addProject(p: VlogProject) {
            this.projects.push(p)
            this.save()
        },
        deleteProject(id: string) {
            const gone = this.projects.find(p => p.id === id)
            this.projects = this.projects.filter(p => p.id !== id)
            this.save()
            if (!gone) return
            // 延伸版本共用縮圖：只刪除其他版本沒有用到的
            const thumbsOf = (p: VlogProject) => [...p.notes.map(n => n.thumbId), ...p.chapters.flatMap(c => c.scenes.flatMap(s => s.shots.map(sh => sh.thumbId)))].filter((t): t is string => !!t)
            const stillUsed = new Set(this.projects.flatMap(thumbsOf))
            thumbsOf(gone).filter(t => !stillUsed.has(t)).forEach(t => deleteThumb(t).catch(() => undefined))
        },
        touch(projectId: string) {
            const p = this.projects.find(x => x.id === projectId)
            if (p) p.updatedAt = new Date().toISOString()
            this.save()
        },
        findShot(projectId: string, shotId: string) {
            const p = this.projects.find(x => x.id === projectId)
            if (!p) return null
            for (const c of p.chapters) for (const s of c.scenes) {
                const shot = s.shots.find(x => x.id === shotId)
                if (shot) return { project: p, chapter: c, scene: s, shot }
            }
            return null
        },
        /** 更新鏡頭；拍攝成果會同步到同一趟旅程中有同一顆鏡頭的其他版本 */
        updateShot(projectId: string, shotId: string, patch: Partial<VlogShot>) {
            const found = this.findShot(projectId, shotId)
            if (!found) return
            Object.assign(found.shot, patch)
            const shared = Object.fromEntries(Object.entries(patch).filter(([k]) => SHARED_SHOT_FIELDS.includes(k as keyof VlogShot)))
            if (Object.keys(shared).length) {
                for (const p of this.projects) {
                    if (p.id === projectId) continue
                    for (const c of p.chapters) for (const s of c.scenes) for (const sh of s.shots) {
                        if (sh.id === shotId) Object.assign(sh, shared)
                    }
                }
            }
            this.touch(projectId)
        },
        addNote(projectId: string, note: VlogNote) {
            const p = this.projects.find(x => x.id === projectId)
            if (!p) return
            p.notes.push(note)
            this.touch(projectId)
        },
    },
})
