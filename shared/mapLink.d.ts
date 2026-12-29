/** 一站裡跟「在哪裡」有關的欄位 */
export interface MapPlace { mapUrl?: string; mapName?: string; location?: string; title?: string; lat?: number; lng?: number }
export function mapSiteUrl(v: unknown): string
export function placeQuery(e: MapPlace): string
export function stopMapUrl(e: MapPlace): string
