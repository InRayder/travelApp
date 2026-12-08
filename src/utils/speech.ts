/**
 * 用瀏覽器語音念出當地語言。
 * 設定裡選的語音只有在語言相符時才用（例如選了日語語音，去韓國時改用韓語語音）。
 */
export function pickVoice(voices: SpeechSynthesisVoice[], language: string, preferredURI?: string): SpeechSynthesisVoice | undefined {
    const lang = language.split('-')[0].toLowerCase()
    const matches = (v: SpeechSynthesisVoice) => v.lang.toLowerCase().replace('_', '-').split('-')[0] === lang
    const preferred = preferredURI ? voices.find(v => v.voiceURI === preferredURI) : undefined
    if (preferred && matches(preferred)) return preferred
    const exact = voices.find(v => v.lang.toLowerCase().replace('_', '-') === language.toLowerCase())
    return exact || voices.find(matches)
}

export function speak(text: string, language: string, preferredURI?: string, handlers: { onstart?: () => void; onend?: () => void } = {}): boolean {
    if (typeof window === 'undefined' || !window.speechSynthesis || !text) return false
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = language
    utterance.rate = 0.9
    const voice = pickVoice(window.speechSynthesis.getVoices(), language, preferredURI)
    if (voice) utterance.voice = voice
    utterance.onstart = () => handlers.onstart?.()
    utterance.onend = () => handlers.onend?.()
    utterance.onerror = () => handlers.onend?.()
    window.speechSynthesis.speak(utterance)
    return true
}
