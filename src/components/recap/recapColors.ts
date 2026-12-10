/** 回顧裡每天的顏色（地圖路線、每日卡片的編號），在淺色地圖上都看得清楚 */
export const DAY_COLORS = ['#D9822B', '#2F7F8F', '#B5473A', '#5B7A2E', '#6B4E9B', '#C99A12', '#2F5785', '#9A4F72']

export const dayColor = (index: number) => DAY_COLORS[index % DAY_COLORS.length]
