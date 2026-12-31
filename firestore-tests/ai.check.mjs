// App 提供的 AI（api/ai.js）整合測試：在 Auth＋Firestore 模擬器上跑真正的 handler。
// 以 --no-experimental-require-module 執行，模擬 Vercel 不支援 require(ESM) 的環境。
// 執行：npm run test:ai（需要 Java）。Gemini 用假金鑰，所以「呼叫成功」的路徑不測，改測失敗時會退回額度。
process.env.GEMINI_API_KEY = 'fake-key-for-emulator-test'
process.env.AI_ADMIN_EMAILS = 'admin@example.com'
process.env.AI_DAILY_LIMIT_PER_USER = '2'
process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:8080'
process.env.FIREBASE_AUTH_EMULATOR_HOST ||= '127.0.0.1:9099'
process.env.GCLOUD_PROJECT ||= 'demo-easytrip'

const { default: handler } = await import('../api/ai.js')
const { getAdmin } = await import('../api/_lib/firebaseAdmin.js')
const { taipeiDayKey } = await import('../api/_lib/aiCore.js')
const { db } = getAdmin()

let pass = 0, fail = 0
function t(name, ok, detail = '') { if (ok) { pass++; console.log('ok  ', name) } else { fail++; console.log('FAIL', name, detail) } }

// 用 Auth 模擬器的 REST API 建帳號（不用 firebase-admin/auth，讓整個測試能在不支援 require(esm) 的 Node 上跑）
const AUTH = `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1`
async function post(url, body, headers = {}) {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) })
  return r.json()
}
async function tokenFor(email, emailVerified) {
  const up = await post(`${AUTH}/accounts:signUp?key=fake`, { email, password: 'secret123', returnSecureToken: true })
  if (emailVerified) {
    await post(`${AUTH}/projects/${process.env.GCLOUD_PROJECT}/accounts:update`, { localId: up.localId, emailVerified: true }, { authorization: 'Bearer owner' })
  }
  const r = await post(`${AUTH}/accounts:signInWithPassword?key=fake`, { email, password: 'secret123', returnSecureToken: true })
  return { uid: up.localId, token: r.idToken }
}

async function call(action, token, body, method = action === 'status' ? 'GET' : 'POST') {
  const res = { headers: {}, code: 0, body: null, setHeader(k, v) { this.headers[k] = v }, status(c) { this.code = c; return this }, json(b) { this.body = b; return this } }
  await handler({ query: { action }, method, headers: token ? { authorization: `Bearer ${token}` } : {}, body }, res)
  return res
}

const admin = await tokenFor('admin@example.com', true)
const bob = await tokenFor('bob@example.com', true)
const eve = await tokenFor('eve@example.com', true)
const fakeAdmin = await tokenFor('ADMIN2@example.com', false)

let r = await call('status', null)
t('沒登入 401', r.code === 401, JSON.stringify(r.body))
r = await call('status', 'garbage')
t('假憑證 401', r.code === 401)

r = await call('status', admin.token)
t('管理者不用邀請碼就開通', r.code === 200 && r.body.isAdmin && r.body.hasAccess, JSON.stringify(r.body))
t('status 不含金鑰', !JSON.stringify(r.body).includes('fake-key'))

r = await call('status', bob.token)
t('一般人沒開通', r.code === 200 && !r.body.isAdmin && !r.body.hasAccess)
r = await call('admin', bob.token, { op: 'listInvites' })
t('一般人不能管理', r.code === 403)
r = await call('generate', bob.token, { contents: 'hi' })
t('沒開通不能呼叫 AI', r.code === 403 && r.body.error === 'no_access', JSON.stringify(r.body))

r = await call('admin', admin.token, { op: 'createInvite', label: '九州', maxUses: 1, expiresInDays: 7, dailyLimit: null })
const code = r.body?.code
t('管理者產生邀請碼', r.code === 200 && /^[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(code || ''), JSON.stringify(r.body))

r = await call('redeem', bob.token, { code: 'ZZZZ-ZZZZ' })
t('不存在的邀請碼', r.code === 400 && r.body.message === '邀請碼不存在')
r = await call('redeem', bob.token, { code: code.toLowerCase().replace('-', ' ') })
t('兌換成功（容忍小寫空白）', r.code === 200, JSON.stringify(r.body))
r = await call('redeem', bob.token, { code })
t('重複兌換不扣次數', r.code === 200)
r = await call('redeem', eve.token, { code })
t('邀請碼用完了', r.code === 400 && r.body.message.includes('用完'), JSON.stringify(r.body))

r = await call('status', bob.token)
t('兌換後開通、上限 2 次', r.body.hasAccess && r.body.limit === 2, JSON.stringify(r.body))

r = await call('generate', bob.token, { contents: 'hi', model: 'evil-model', config: { tools: [{ codeExecution: {} }] } })
t('不允許的工具 400', r.code === 400)

r = await call('generate', bob.token, { contents: 'hi' })
t('金鑰無效回 503 設定有誤、不洩漏金鑰', r.code === 503 && r.body.error === 'misconfigured' && !JSON.stringify(r.body).includes('fake-key'), JSON.stringify(r.body))
let usage = (await db.doc(`aiUsage/${taipeiDayKey()}`).get()).data()
t('失敗時退回額度', (usage?.users?.[bob.uid] || 0) === 0, JSON.stringify(usage))

// 模擬今天已用完
await db.doc(`aiUsage/${taipeiDayKey()}`).set({ total: 2, users: { [bob.uid]: 2 } }, { merge: true })
r = await call('generate', bob.token, { contents: 'hi' })
t('用完每日上限 429', r.code === 429 && r.body.error === 'quota', JSON.stringify(r.body))

r = await call('admin', admin.token, { op: 'listUsers' })
t('管理者看到 bob 與今天用量', r.code === 200 && r.body.users.some(u => u.uid === bob.uid && u.usedToday === 2), JSON.stringify(r.body))
r = await call('admin', admin.token, { op: 'updateUser', uid: bob.uid, revoked: true })
r = await call('status', bob.token)
t('停用後沒有開通', r.body.hasAccess === false)
r = await call('generate', bob.token, { contents: 'hi' })
t('停用後不能呼叫', r.code === 403)

r = await call('admin', admin.token, { op: 'revokeInvite', code })
r = await call('admin', admin.token, { op: 'listInvites' })
t('作廢邀請碼', r.body.invites.find(i => i.code === code)?.revoked === true)

// 刪除：開通紀錄與邀請碼一起刪掉，之後可以用新的邀請碼重新開通（即使之前被停用）
r = await call('admin', bob.token, { op: 'deleteUser', uid: bob.uid })
t('一般人不能刪除', r.code === 403)
r = await call('admin', admin.token, { op: 'deleteUser', uid: bob.uid })
t('刪除開通紀錄', r.code === 200 && r.body.deletedInvite === code, JSON.stringify(r.body))
t('連同邀請碼刪除', !(await db.doc(`aiInvites/${code}`).get()).exists && !(await db.doc(`aiAccess/${bob.uid}`).get()).exists)
r = await call('admin', admin.token, { op: 'createInvite', label: '新額度', maxUses: 1, expiresInDays: 0, dailyLimit: 5 })
const code2 = r.body?.code
r = await call('redeem', bob.token, { code: code2 })
r = await call('status', bob.token)
t('刪除後可用新邀請碼開通、新額度', r.body.hasAccess === true && r.body.limit === 5, JSON.stringify(r.body))
t('刪除後今天用量歸零', r.body.used === 0, JSON.stringify(r.body))

r = await call('status', fakeAdmin.token)
t('信箱沒驗證不算管理者', r.body.isAdmin === false)

// ---- 旅途提醒（api/push.js）----
{
  const webpush = await import('web-push')
  const keys = webpush.generateVAPIDKeys()
  process.env.VAPID_PUBLIC_KEY = keys.publicKey
  process.env.VAPID_PRIVATE_KEY = keys.privateKey
  process.env.CRON_SECRET = 'cron-secret-test'
  const { default: push } = await import('../api/push.js')
  async function pcall(action, token, body, method = 'POST') {
    const res = { headers: {}, code: 0, body: null, setHeader(k, v) { this.headers[k] = v }, status(c) { this.code = c; return this }, json(b) { this.body = b; return this } }
    await push({ query: { action }, method, headers: token ? { authorization: `Bearer ${token}` } : {}, body }, res)
    return res
  }
  // 假的推播端點（送出會失敗，但不影響排程邏輯）
  const subscription = { endpoint: 'https://fake-endpoint.notify.windows.com/w/123456', keys: { p256dh: 'B' + 'A'.repeat(86), auth: 'a'.repeat(22) } }
  const now = Date.now()
  r = await pcall('config', null, undefined, 'GET')
  t('推播：取得公鑰', r.code === 200 && r.body.publicKey === keys.publicKey)
  r = await pcall('subscribe', null, { subscription, reminders: [] })
  t('推播：沒登入不能訂閱', r.code === 401)
  r = await pcall('subscribe', bob.token, { subscription, reminders: [
    { id: 'due', kind: 'leave', at: now + 500, title: '出門', body: 'x', url: '/today' },
    { id: 'later', kind: 'evening', at: now + 3600_000, title: '晚上', body: 'y', url: '/today' },
  ] })
  t('推播：訂閱並排好提醒', r.code === 200 && r.body.reminders === 2, JSON.stringify(r.body))
  r = await pcall('tick', null, undefined, 'GET')
  t('推播：排程要密鑰', r.code === 401)
  await new Promise(ok => setTimeout(ok, 800))
  // 帶正確密鑰呼叫排程
  const tick = async () => {
    const res = { headers: {}, code: 0, body: null, setHeader(k, v) { this.headers[k] = v }, status(c) { this.code = c; return this }, json(b) { this.body = b; return this } }
    await push({ query: { action: 'tick' }, method: 'GET', headers: { authorization: 'Bearer cron-secret-test' } }, res)
    return res
  }
  r = await tick()
  t('推播：排程送出到時間的提醒', r.code === 200 && r.body.due === 1, JSON.stringify(r.body))
  const left = await db.collection('pushReminders').where('uid', '==', bob.uid).get()
  t('推播：送過的刪掉、之後的留著', left.size === 1 && left.docs[0].data().kind === 'evening')
  r = await pcall('subscribe', bob.token, { subscription, reminders: [] })
  t('推播：重新同步會換掉舊提醒', (await db.collection('pushReminders').where('uid', '==', bob.uid).get()).size === 0)
  r = await pcall('unsubscribe', bob.token, { subscription })
  t('推播：取消訂閱', r.code === 200 && (await db.collection('pushSubs').where('uid', '==', bob.uid).get()).empty)
}

// 刪除帳號：開通紀錄和推播都清掉；被停用的只留「停用」，不能靠刪掉重來
{
  const dan = await tokenFor('dan@example.com', true)
  const ref = db.doc(`aiAccess/${dan.uid}`)
  await ref.set({ email: 'dan@example.com', name: 'Dan', code: 'ABCD2345', revoked: false })
  r = await call('forget', dan.token)
  t('刪除帳號：開通紀錄刪掉', r.code === 200 && !(await ref.get()).exists, JSON.stringify(r.body))
  await ref.set({ email: 'dan@example.com', name: 'Dan', code: 'ABCD2345', revoked: true })
  r = await call('forget', dan.token)
  const kept = (await ref.get()).data()
  t('刪除帳號：被停用的只留停用', r.code === 200 && kept?.revoked === true && !kept.email && !kept.name && !kept.code, JSON.stringify(kept))
  r = await call('forget', null)
  t('刪除帳號：沒登入不行', r.code === 401)
}

// 刪除帳號：別人放在回收桶裡的行程，旅伴自己讀不到，由伺服器清
{
  const kim = await tokenFor('kim@example.com', true), u = kim.uid
  const seed = async () => {
    const T = db.doc('trips/trash1')
    await T.set({ title: '九州', ownerId: 'own', memberIds: ['own'], members: { own: { name: 'O' }, [u]: { name: 'Kim' }, amy: { name: 'Amy' } }, archivedAt: 'x', trashed: { at: 'x', memberIds: ['own', u, 'amy'], archivedAt: null } })
    await T.collection('diary').doc(`d_${u}`).set({ uid: u, photos: [{ path: `trips/trash1/diary/${u}/a.jpg` }, { path: 'trips/trash1/diary/amy/b.jpg' }] })
    await T.collection('diary').doc('d_amy').set({ uid: 'amy' })
    for (const c of ['comments', 'pages', 'pageCode']) await T.collection(c).doc('k').set({ uid: u })
    await T.collection('comments').doc('a').set({ uid: 'amy' })
    await T.collection('votes').doc(u).set({ a: 1 })
    await db.doc('trips/trash2').set({ title: '自己的', ownerId: u, memberIds: [u], members: { [u]: { name: 'Kim' } }, trashed: { at: 'x', memberIds: [u] } })
    return T
  }
  const left = async T => (await Promise.all(['diary', 'comments', 'pages', 'pageCode', 'votes'].map(c => T.collection(c).get()))).map(s => s.size).join()
  let T = await seed()
  r = await call('leaveTrash', null, {})
  t('回收桶：沒登入不行', r.code === 401)
  r = await call('leaveTrash', kim.token, { step: 'photos' })
  t('回收桶：只給自己的照片，還沒刪東西', r.code === 200 && r.body.photos.join() === `trips/trash1/diary/${u}/a.jpg` && await left(T) === '2,2,1,1,1', JSON.stringify(r.body))
  r = await call('leaveTrash', kim.token, {})
  let d = (await T.get()).data()
  t('回收桶：選留下就只離開', r.body.left === 1 && !d.members[u] && d.trashed.memberIds.join() === 'own,amy' && await left(T) === '2,2,1,1,1', JSON.stringify(d))
  T = await seed()
  r = await call('leaveTrash', kim.token, { erase: true })
  d = (await T.get()).data()
  t('回收桶：選一起刪，只刪自己寫的', !d.members[u] && !!d.members.amy && d.trashed.memberIds.join() === 'own,amy' && await left(T) === '1,1,0,0,0', await left(T))
  t('回收桶：自己擁有的不動', (await db.doc('trips/trash2').get()).data().memberIds.join() === u)
}

console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
