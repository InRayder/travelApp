/** 台灣、日本、韓國的縣市外形：縣市貼紙的圖和判斷都用這份。三張地圖比較大，用到才載入 */
import type { Region } from '../utils/collection'
import japan from './japanMap.json'
import korea from './koreaMap.json'
import taiwan from './taiwanMap.json'

export const REGIONS: Record<string, Region[]> = { tw: taiwan, jp: japan, kr: korea }
