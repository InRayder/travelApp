/** 放大看、存成圖片的任何一張：svg(true) 是防爆雷版，safe 是有沒有這一版，wide 是橫的 */
export interface SheetPic { svg: (hide: boolean) => string; title: string; file: string; safe?: boolean; wide?: boolean }
