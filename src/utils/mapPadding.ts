/** [上, 右, 下, 左] */
export type Padding = [number, number, number, number]

/** 扣掉留白後，至少留這麼大一塊放地點 */
const MIN_ROOM = 120
/** 地圖太窄時，詳細卡最高占地圖的比例（ItineraryThreePane 的卡片高度要一致） */
const CARD_SHARE = 0.55

/**
 * 對焦用的留白，不能比地圖本身還大，不然 Leaflet 會算出 NaN，整張地圖變灰。
 * 太窄放不下左邊的卡片時（例如摺疊手機打開橫拿），改成讓開下面的卡片，地點排在卡片上方。
 */
export function fitPaddingIn(size: { x: number; y: number }, [t, r, b, l]: Padding): Padding {
  if (!size.x || !size.y) return [t, r, b, l]
  if (size.x - l - r < MIN_ROOM) {
    l = r = Math.min(40, size.x / 4)
    b = Math.max(b, Math.round(size.y * CARD_SHARE) + 40)
  }
  const spare = Math.max(0, size.y - MIN_ROOM)
  if (t + b > spare) {
    const k = spare / (t + b)
    t = Math.floor(t * k)
    b = Math.floor(b * k)
  }
  return [t, r, b, l]
}
