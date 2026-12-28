export interface JmaBox { name: string; ne: [number, number]; sw: [number, number] }
export interface JmaShape { features?: { geometry?: { type: string; coordinates: unknown } }[] }
export interface JmaAreaTable {
    class20s?: Record<string, { name?: string; parent?: string }>
    class15s?: Record<string, { parent?: string }>
    class10s?: Record<string, { parent?: string }>
}
export interface JmaAlert {
    code: string
    /** 2 注意報、3 警報、4 危險警報、5 特別警報；0 是看不懂的新代碼 */
    level: number
    name: string
    /** 只有海上到這個等級，陸地比較輕 */
    seaOnly: boolean
    /** 發布時間，日本時間的 ISO 字串 */
    at: string
}
export declare const JMA: string
export declare const STALE_MS: number
export declare const EDGE_KM: number
export declare function nearAreas(boxes: Record<string, JmaBox>, lat: number, lng: number): string[]
export declare function areasAt(shapes: Record<string, JmaShape>, lat: number, lng: number): string[]
export declare function officeOf(area: JmaAreaTable, code: string): string
export declare function alertsIn(reports: unknown, code: string): JmaAlert[] | null
export declare function isStale(mapTime: { latestControlDatetime?: string } | null | undefined, now: number): boolean
export declare function jmaPage(office?: string): string
export interface JmaArea { code: string; name: string; office: string }
type JmaGet = <T = any>(path: string) => Promise<T>
export declare function findAreas(p: { lat: number; lng: number }, getOnce: JmaGet): Promise<JmaArea[]>
export declare function areaAlerts(areas: JmaArea[], getJson: JmaGet, now: number): Promise<{ areas: (JmaArea & { alerts: JmaAlert[] })[]; failed: boolean }>
