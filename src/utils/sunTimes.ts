/**
 * 離線計算日出、日落、黃金時段、藍調時刻（不需網路）
 * 演算法參考 NOAA 太陽位置公式（與 SunCalc 相同的簡化版本）
 */
const rad = Math.PI / 180
const dayMs = 86400000
const J1970 = 2440588
const J2000 = 2451545
const e = rad * 23.4397
const J0 = 0.0009

const toJulian = (date: Date) => date.valueOf() / dayMs - 0.5 + J1970
const fromJulian = (j: number) => new Date((j + 0.5 - J1970) * dayMs)
const toDays = (date: Date) => toJulian(date) - J2000
const solarMeanAnomaly = (d: number) => rad * (357.5291 + 0.98560028 * d)
const eclipticLongitude = (M: number) => {
    const C = rad * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M))
    return M + C + rad * 102.9372 + Math.PI
}
const declination = (l: number) => Math.asin(Math.sin(e) * Math.sin(l))
const julianCycle = (d: number, lw: number) => Math.round(d - J0 - lw / (2 * Math.PI))
const approxTransit = (Ht: number, lw: number, n: number) => J0 + (Ht + lw) / (2 * Math.PI) + n
const solarTransitJ = (ds: number, M: number, L: number) => J2000 + ds + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L)
const hourAngle = (h: number, phi: number, d: number) => Math.acos((Math.sin(h) - Math.sin(phi) * Math.sin(d)) / (Math.cos(phi) * Math.cos(d)))

/** 太陽高度角為 angleDeg 時的上升（早上）與下降（傍晚）時間；極區無法計算時回傳 null */
function timesForAngle(date: Date, lat: number, lng: number, angleDeg: number) {
    const lw = rad * -lng
    const phi = rad * lat
    const d = toDays(date)
    const n = julianCycle(d, lw)
    const ds = approxTransit(0, lw, n)
    const M = solarMeanAnomaly(ds)
    const L = eclipticLongitude(M)
    const dec = declination(L)
    const Jnoon = solarTransitJ(ds, M, L)
    const w = hourAngle(angleDeg * rad, phi, dec)
    if (Number.isNaN(w)) return null
    const a = approxTransit(w, lw, n)
    const Jset = solarTransitJ(a, M, L)
    const Jrise = Jnoon - (Jset - Jnoon)
    return { rise: fromJulian(Jrise), set: fromJulian(Jset) }
}

export interface SunTimes {
    sunrise: Date
    sunset: Date
    /** 早上黃金時段結束（太陽高度 6°） */
    morningGoldenEnd: Date
    /** 傍晚黃金時段開始（太陽高度 6°） */
    eveningGoldenStart: Date
    /** 傍晚藍調時刻結束（太陽高度 -6°） */
    blueHourEnd: Date
    /** 早上藍調時刻開始（太陽高度 -6°） */
    blueHourStart: Date
}

export function getSunTimes(date: Date, lat: number, lng: number): SunTimes | null {
    // 以當地正午附近計算，避免跨日誤差
    const noon = new Date(date)
    noon.setHours(12, 0, 0, 0)
    const sun = timesForAngle(noon, lat, lng, -0.833)
    const golden = timesForAngle(noon, lat, lng, 6)
    const blue = timesForAngle(noon, lat, lng, -6)
    if (!sun || !golden || !blue) return null
    return {
        sunrise: sun.rise,
        sunset: sun.set,
        morningGoldenEnd: golden.rise,
        eveningGoldenStart: golden.set,
        blueHourEnd: blue.set,
        blueHourStart: blue.rise,
    }
}

/** 以「目的地當地時間」格式化。沒有時區資料時，用經度估算時差（每 15° 一小時） */
export function formatLocalTime(d: Date, lng: number): string {
    const offsetMin = Math.round(lng / 15) * 60
    const local = new Date(d.getTime() + offsetMin * 60000)
    return `${String(local.getUTCHours()).padStart(2, '0')}:${String(local.getUTCMinutes()).padStart(2, '0')}`
}

export function hhmmToMin(t: string): number | null {
    const m = /^(\d{1,2}):(\d{2})/.exec(t || '')
    return m ? Number(m[1]) * 60 + Number(m[2]) : null
}

export interface DayLight {
    sunrise: string
    sunset: string
    goldenMorningEnd: string
    goldenEveningStart: string
    blueEnd: string
}

export function getDayLight(date: Date, lat: number, lng: number): DayLight | null {
    const t = getSunTimes(date, lat, lng)
    if (!t) return null
    return {
        sunrise: formatLocalTime(t.sunrise, lng),
        sunset: formatLocalTime(t.sunset, lng),
        goldenMorningEnd: formatLocalTime(t.morningGoldenEnd, lng),
        goldenEveningStart: formatLocalTime(t.eveningGoldenStart, lng),
        blueEnd: formatLocalTime(t.blueHourEnd, lng),
    }
}

/** 判斷某個時間是否落在黃金時段（早上日出～黃金結束，或傍晚黃金開始～日落） */
export function lightHint(time: string, light: DayLight | null): { golden: boolean; text: string } {
    const t = hhmmToMin(time)
    if (!light || t === null) return { golden: false, text: '依現場光線調整' }
    const [sr, ge, gs, ss, be] = [light.sunrise, light.goldenMorningEnd, light.goldenEveningStart, light.sunset, light.blueEnd].map(hhmmToMin) as number[]
    if (t >= sr - 20 && t <= ge) return { golden: true, text: `🌅 早上黃金時段（日出 ${light.sunrise}），光線柔和、遊客少` }
    if (t >= gs && t <= ss) return { golden: true, text: `🌇 黃金時段 ${light.goldenEveningStart}–${light.sunset}，逆光最美` }
    if (t > ss && t <= be + 5) return { golden: true, text: `🌌 藍調時刻（~${light.blueEnd}），適合夜景和收尾` }
    if (t >= 11 * 60 && t <= 14 * 60) return { golden: false, text: '☀️ 中午頂光，拍人避開正上方的光，多拍環境或室內' }
    if (t > be) return { golden: false, text: '🌙 夜間，找有燈光的地方，手要穩' }
    return { golden: false, text: `一般光線（黃金時段 ${light.goldenEveningStart} 開始）` }
}
