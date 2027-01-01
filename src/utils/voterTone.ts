import { ballots, voters } from '../services/ideaPool'

const TONES = ['#2F6B33', '#A3471F', '#23567F', '#7A3E78', '#8A5A00', '#4A4E8C']
/** 照要投票的人排顏色，同一趟裡不會兩個人同色（超過六個人才會重複） */
export function voterTone(id: string): string {
    const all = [...new Set([...voters.value.map(v => v.id), ...Object.keys(ballots.value)])].sort()
    return TONES[Math.max(0, all.indexOf(id)) % TONES.length]
}
