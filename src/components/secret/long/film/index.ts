import type { LongPlay } from '../../../../../shared/longBook'
import { lengthOf, type LongFilm } from './engine'
import { innFilm } from './innFilm'
import { madeFilm } from './madeFilm'
import { photoFilm } from './photoFilm'

const made = new WeakMap<LongPlay, LongFilm>()
export function filmFor(b: LongPlay): LongFilm {
  let f = made.get(b)
  if (!f) { f = b.id === 'photo' ? photoFilm(b) : b.id === 'inn' ? innFilm(b) : madeFilm(b); made.set(b, f) }
  return f
}
export const filmSeconds = (b: LongPlay, id: string) => Math.round(lengthOf(filmFor(b), id))
