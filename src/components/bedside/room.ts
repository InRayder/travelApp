/** 床頭鐘的房間：晚上就是今天頁走完時的那張臥室圖，早上用同一間換成天亮的顏色，阿琵起床 */
import { AP_CHEER } from '../mascot/apei'
import { PLACE_SCENES } from '../today/placeScenes'

export const NIGHT_ROOM = PLACE_SCENES.night.art

/** 牆、窗外、遠山換成早上的顏色；月亮換太陽；星星、燈光和打呼的 Z 拿掉；阿琵坐起來 */
export const MORNING_ROOM = NIGHT_ROOM
    .replace(/(<g transform="translate\(280 )262(\) scale\(0\.84\) rotate\(0 100 190\)">)[\s\S]*?(<\/g><\/g><rect x="200" y="352")/, (_, a, b, c) => `${a}236${b}${AP_CHEER}${c}`)
    .replace(/#36416A/g, '#F3D3B0').replace(/#141C38/g, '#A9DBEA').replace(/#28345C/g, '#7FB3C4')
    .replace(/<path d="M476 104a30[^>]*>/, '<circle cx="490" cy="126" r="24" fill="#F6CF57"/>')
    .replace(/<circle cx="\d+" cy="\d+" r="[\d.]+" fill="#FFFDF6"\/>/g, '')
    .replace(/<path [^>]*td-rise[^>]*>/g, '')
    .replace(/<ellipse cx="120" cy="310"[^>]*>/, '')
