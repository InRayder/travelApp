/** Claude 提的會話句：跟「我的對話」比對。放進去的是 stores/conversations.ts 的 putPhrases */
import { DESTINATION_PRESETS, LEGACY_PHRASE_LANG } from '../data/destinations'
import type { ConversationPhrase } from '../stores/conversations'
import type { ChangeView } from './proposalView'

export interface PhraseChange { type: 'phrase'; set: { chinese: string; local: string; lang: string } }

/** 「不好意思。」和「不好意思」是同一句 */
const norm = (s: string) => s.replace(/[\s。．.!！?？，,、~～]/g, '')
export const samePhrase = (phrases: ConversationPhrase[], p: { chinese: string; lang: string }) =>
    phrases.find(x => (x.lang || LEGACY_PHRASE_LANG) === p.lang && norm(x.chinese) === norm(p.chinese))
const langName = (lang: string) => DESTINATION_PRESETS.find(d => d.language.split('-')[0] === lang)?.languageName || lang

export function viewPhrase(phrases: ConversationPhrase[], { set }: PhraseChange): ChangeView {
    const had = samePhrase(phrases, set), name = langName(set.lang)
    return {
        type: had ? 'update' : 'add', title: set.chinese, day: -1, where: `會話：我的對話（${name}）`, about: 'phrase',
        lines: [{ label: name, from: had?.japanese || '', to: set.local }], state: had?.japanese === set.local ? 'same' : 'ok',
    }
}
