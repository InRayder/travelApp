import type { LongPlay } from '../../../../../shared/longBook'
import { madeLook, type LongFact } from '../../../../utils/secretAward'
import { longImg } from '../images'
import { lookArt } from '../../scriptArt'
import { INN_DOLLS, innArt } from './inn'
import { bird, type LongArt } from './kit'
import { madeArt, madeHero } from './made'
import { PHOTO_DOLLS, photoArt } from './photo'

const artOf = (f: LongFact): LongArt | null => f.b === 'photo' ? photoArt : f.b === 'inn' ? innArt : f.m ? madeArt(f.m) : null
export type LongPic = 'sheet' | 'plain' | 'fancy'
/** 六章都全對，海報換成手繪的精美版 */
export const allSix = (f: LongFact) => f.got.length === 6 && f.got.every(x => x === 2)
export const longPic = (f: LongFact, kind: LongPic): string => artOf(f)?.[kind]({ got: f.got, names: f.p, city: f.c, date: f.d.replace(/-/g, '.') }) || ''
/** 人設頁的角色 */
export const longFace = (b: LongPlay, r: number) => `<svg viewBox="-4 -26 226 240" aria-hidden="true">${bird(b.id === 'photo' ? PHOTO_DOLLS[r] : b.id === 'inn' ? INN_DOLLS[r] : lookArt(b.looks?.[r] || 0), 100, 206, 1)}</svg>`
/** 封面 */
export const longCover = (b: LongPlay) => b.id === 'photo' || b.id === 'inn' ? ['b', 'f'].map(x => `<img src="${longImg(`${b.id === 'inn' ? 'o1' : 'a1'}_${x}`)}" alt="">`).join('') : madeHero(madeLook(b))
