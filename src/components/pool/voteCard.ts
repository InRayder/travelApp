import type { GuideItem } from '../../composables/useGuidePlan'
import { keyLine } from '../../utils/guidePlan'
import type { VoteCard } from './VoteDeck.vue'

/** 攻略 → 投票的卡片 */
export const cardOf = ({ key, guide: g, poolId }: GuideItem): VoteCard => ({
    id: poolId, name: key, desc: keyLine(g), where: g.location?.name || '', highlights: g.highlights || [], tips: g.tips || '',
    ...(g.thumbnail_url ? { image: g.thumbnail_url, credit: g.thumbnail_credit } : {}), ...(g.by ? { by: g.by } : {}), color: g.color, icon: g.icon,
})
