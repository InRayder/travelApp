import type { LongPlay } from '../../../../shared/longBook'
import { ROLES } from '../../../utils/longGame'

/** 大問題的選項：[文字, 第幾個]。問「是誰」的時候，不會有自己 */
export const choices = (b: LongPlay, q: number, r: number): [string, number][] => b.finals[q].o?.map((t, i) => [t, i]) || ROLES.filter(x => x !== r).map(x => [b.roles[x], x])
