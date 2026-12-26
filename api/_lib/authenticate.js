import { RequestError } from './aiCore.js'

/** 驗證 Authorization 標頭裡的 Firebase 登入憑證，回傳 { uid, name… } */
export async function authenticate(authorization, admin) {
    const header = String(authorization || '')
    const token = header.startsWith('Bearer ') ? header.slice(7) : ''
    if (!token) throw new RequestError(401, 'unauthenticated', '請先登入')
    try {
        return await admin.verifyIdToken(token)
    } catch {
        throw new RequestError(401, 'unauthenticated', '登入已過期，請重新登入')
    }
}
