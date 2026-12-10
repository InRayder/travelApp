import { describe, it, expect } from 'vitest'
import {
    checkQuota, inviteProblem, makeInviteCode, normalizeInviteCode, readConfig,
    redactSecrets, sanitizeGenerateRequest, taipeiDayKey, userDailyLimit, LIMITS,
    explainGeminiError,
} from '../aiCore.js'

const config = readConfig({ GEMINI_API_KEY: 'x', AI_ADMIN_EMAILS: 'Me@Example.com' })

describe('readConfig', () => {
    it('預設每人 50 次、全站 500 次、只允許穩定版模型', () => {
        expect(config.perUserLimit).toBe(50)
        expect(config.totalLimit).toBe(500)
        expect(config.models).toEqual(['gemini-3.8-flash', 'gemini-3.5-flash-lite'])
        expect(config.defaultModel).toBe('gemini-3.8-flash')
        expect(config.adminEmails).toEqual(['me@example.com'])
        expect(config.allowSearch).toBe(true)
        expect(config.hasKey).toBe(true)
    })
    it('可以用環境變數調整', () => {
        const c = readConfig({ AI_DAILY_LIMIT_PER_USER: '10', AI_DAILY_LIMIT_TOTAL: '0', AI_ALLOWED_MODELS: 'a, b', AI_DEFAULT_MODEL: 'b', AI_ALLOW_SEARCH: '0', AI_DISABLED: '1' })
        expect(c).toMatchObject({ perUserLimit: 10, totalLimit: 0, models: ['a', 'b'], defaultModel: 'b', allowSearch: false, disabled: true, hasKey: false })
    })
})

describe('taipeiDayKey', () => {
    it('以台灣時間換日', () => {
        expect(taipeiDayKey(new Date('2026-12-08T15:59:00Z'))).toBe('2026-12-08')
        expect(taipeiDayKey(new Date('2026-12-08T16:00:00Z'))).toBe('2026-12-09')
    })
})

describe('邀請碼', () => {
    it('產生 XXXX-XXXX 格式、不含易混淆字元', () => {
        const code = makeInviteCode(() => Uint8Array.from([0, 1, 2, 3, 30, 31, 200, 255]))
        expect(code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/)
        expect(code).not.toMatch(/[01OIL]/)
    })
    it('輸入時容忍小寫、空白與連字號', () => {
        expect(normalizeInviteCode(' abcd 2345 ')).toBe('ABCD-2345')
        expect(normalizeInviteCode('ABCD-2345')).toBe('ABCD-2345')
        expect(normalizeInviteCode('ABC')).toBe('')
        expect(normalizeInviteCode('../etc/pass')).toBe('')
    })
    it('檢查作廢、過期、用完', () => {
        const now = new Date('2026-12-08T00:00:00Z')
        expect(inviteProblem(null, now)).toBe('邀請碼不存在')
        expect(inviteProblem({ revoked: true }, now)).toBe('這個邀請碼已作廢')
        expect(inviteProblem({ expiresAt: '2026-12-01T00:00:00Z' }, now)).toBe('這個邀請碼已過期')
        expect(inviteProblem({ maxUses: 2, uses: 2 }, now)).toBe('這個邀請碼已經用完了')
        expect(inviteProblem({ maxUses: 0, uses: 99, expiresAt: null }, now)).toBe('')
    })
})

describe('每日上限', () => {
    it('個人設定優先，其次全站預設', () => {
        expect(userDailyLimit({ dailyLimit: 5 }, config)).toBe(5)
        expect(userDailyLimit({ dailyLimit: null }, config)).toBe(50)
        expect(userDailyLimit(null, config)).toBe(50)
    })
    it('個人或全站用完就擋下', () => {
        expect(checkQuota(null, 'u1', 2, 10)).toMatchObject({ ok: true, used: 0 })
        expect(checkQuota({ total: 3, users: { u1: 2 } }, 'u1', 2, 10)).toMatchObject({ ok: false, reason: 'user' })
        expect(checkQuota({ total: 10, users: { u1: 1 } }, 'u1', 2, 10)).toMatchObject({ ok: false, reason: 'total' })
    })
})

describe('sanitizeGenerateRequest', () => {
    it('只留下允許的欄位，模型不在白名單就改用預設', () => {
        const r = sanitizeGenerateRequest({
            model: 'gemini-3.1-pro-preview',
            contents: [{ role: 'user', parts: [{ text: 'hi' }] }],
            config: { systemInstruction: 'sys', tools: [{ googleSearch: {} }], maxOutputTokens: 999999, apiKey: 'leak', safetySettings: [] },
        }, config)
        expect(r.model).toBe('gemini-3.8-flash')
        expect(r.config).toEqual({ systemInstruction: 'sys', tools: [{ googleSearch: {} }], maxOutputTokens: LIMITS.maxOutputTokens })
    })
    it('思考深度只收 thinkingLevel，其他思考設定擋掉', () => {
        const r = sanitizeGenerateRequest({ contents: 'hi', config: { thinkingConfig: { thinkingLevel: 'low', includeThoughts: true } } }, config)
        expect(r.config.thinkingConfig).toEqual({ thinkingLevel: 'LOW' })
        expect(() => sanitizeGenerateRequest({ contents: 'hi', config: { thinkingConfig: { thinkingBudget: 99999 } } }, config)).toThrow('不支援的思考設定')
    })
    it('關閉搜尋時拿掉搜尋工具', () => {
        const r = sanitizeGenerateRequest({ contents: 'hi', config: { tools: [{ googleSearch: {} }] } }, { ...config, allowSearch: false })
        expect(r.config.tools).toBeUndefined()
    })
    it('拒絕其他工具、錯誤角色、過長內容與非圖片附件', () => {
        expect(() => sanitizeGenerateRequest({ contents: 'hi', config: { tools: [{ codeExecution: {} }] } }, config)).toThrow('不支援的工具')
        expect(() => sanitizeGenerateRequest({ contents: [{ role: 'system', parts: [{ text: 'x' }] }] }, config)).toThrow()
        expect(() => sanitizeGenerateRequest({ contents: 'x'.repeat(LIMITS.maxTextChars + 1) }, config)).toThrow('內容太長')
        expect(() => sanitizeGenerateRequest({ contents: [{ role: 'user', parts: [{ inlineData: { mimeType: 'application/pdf', data: 'AA' } }] }] }, config)).toThrow()
    })
    it('接受圖片', () => {
        const r = sanitizeGenerateRequest({ contents: [{ role: 'user', parts: [{ text: '這是什麼' }, { inlineData: { mimeType: 'image/jpeg', data: 'AAAA' } }] }] }, config)
        expect(r.contents[0].parts[1]).toEqual({ inlineData: { mimeType: 'image/jpeg', data: 'AAAA' } })
    })
})

describe('redactSecrets', () => {
    it('遮掉金鑰', () => {
        expect(redactSecrets('bad key AIzaSyA1234567890abcdefghijklmno here', [])).toBe('bad key *** here')
        expect(redactSecrets('secret-value-123 leaked', ['secret-value-123'])).toBe('*** leaked')
    })
})

describe('Gemini 錯誤分類', () => {
    const wrap = (code, status, message) => `got status: ${code}. ${JSON.stringify({ error: { code, message, status } })}`
    it('403 依 Google 說明分開判斷，不全部當成金鑰打錯', () => {
        const denied = explainGeminiError(wrap(403, 'PERMISSION_DENIED', 'Your project has been denied access. Please contact support.'))
        expect(denied.slice(0, 2)).toEqual([503, 'misconfigured'])
        expect(denied[3]).toContain('專案')
        expect(explainGeminiError(wrap(403, 'PERMISSION_DENIED', 'Your API key was reported as leaked. Please use another API key.'))[3]).toContain('外流')
        expect(explainGeminiError(wrap(403, 'PERMISSION_DENIED', 'Requests from referer <empty> are blocked.'))[3]).toContain('應用程式限制')
        expect(explainGeminiError(wrap(400, 'INVALID_ARGUMENT', 'API key not valid. Please pass a valid API key.'))[3]).toContain('無效')
        expect(explainGeminiError(wrap(403, 'PERMISSION_DENIED', 'Something new'))[3]).toContain('Something new')
        const cap = explainGeminiError(wrap(403, 'PERMISSION_DENIED', 'Spend cap breached for project: projects/1 for service: generativelanguage.googleapis.com.'))
        expect(cap.slice(0, 2)).toEqual([429, 'spend_cap'])
        expect(cap[2]).toContain('上限')
    })
    it('模型不存在、配額、其他錯誤', () => {
        expect(explainGeminiError(wrap(404, 'NOT_FOUND', 'models/gemini-x is not found'))[1]).toBe('model_not_found')
        expect(explainGeminiError(wrap(429, 'RESOURCE_EXHAUSTED', 'quota'))[0]).toBe(429)
        expect(explainGeminiError(wrap(400, 'INVALID_ARGUMENT', 'bad schema'))[1]).toBe('bad_request')
        expect(explainGeminiError('fetch failed')[1]).toBe('upstream')
    })
})
