// 一分鐘日記的存取規則測試：Firestore（diary 文件）＋ Storage（日記照片）。
// 執行：npm run test:rules:diary（需要 Java；第一次會下載模擬器）
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing'
import { readFileSync } from 'fs'
import { doc, setDoc, getDoc, deleteDoc } from 'firebase/firestore'
import { ref, uploadString, getBytes, deleteObject } from 'firebase/storage'

const env = await initializeTestEnvironment({
    projectId: 'demo-easytrip',
    firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'), host: '127.0.0.1', port: 8080 },
    storage: { rules: readFileSync(new URL('../storage.rules', import.meta.url), 'utf8'), host: '127.0.0.1', port: 9199 },
})
let pass = 0, fail = 0
async function t(name, p) { try { await p; pass++; console.log('ok  ', name) } catch (e) { fail++; console.log('FAIL', name, e.message?.slice(0, 200)) } }

const ctx = (uid) => env.authenticatedContext(uid)
const owner = ctx('u1'), bob = ctx('u2'), eve = ctx('u3')
const now = new Date().toISOString()
await env.withSecurityRulesDisabled(async (c) => {
    await setDoc(doc(c.firestore(), 'trips/t1'), {
        title: 'T', ownerId: 'u1', memberIds: ['u1', 'u2'],
        members: { u1: { role: 'owner' }, u2: { role: 'member', canEdit: false, canExpense: false } },
    })
})

const entry = (uid, extra = {}) => ({ date: '2027-01-04', uid, name: 'B', text: '好玩', mood: 'great', ratings: { e1: 'up' }, photos: [], updatedAt: now, ...extra })
await t('viewer writes own diary', assertSucceeds(setDoc(doc(bob.firestore(), 'trips/t1/diary/2027-01-04_u2'), entry('u2'))))
await t('cannot write diary under someone else id', assertFails(setDoc(doc(bob.firestore(), 'trips/t1/diary/2027-01-04_u1'), entry('u2'))))
await t('cannot fake uid', assertFails(setDoc(doc(bob.firestore(), 'trips/t1/diary/2027-01-04_u1'), entry('u1'))))
await t('text too long rejected', assertFails(setDoc(doc(bob.firestore(), 'trips/t1/diary/2027-01-04_u2'), entry('u2', { text: 'x'.repeat(201) }))))
await t('4 photos rejected', assertFails(setDoc(doc(bob.firestore(), 'trips/t1/diary/2027-01-04_u2'), entry('u2', { photos: [1, 2, 3, 4] }))))
await t('unknown keys rejected', assertFails(setDoc(doc(bob.firestore(), 'trips/t1/diary/2027-01-04_u2'), entry('u2', { evil: 1 }))))
await t('stranger cannot write', assertFails(setDoc(doc(eve.firestore(), 'trips/t1/diary/2027-01-04_u3'), entry('u3'))))
await t('member reads others diary', assertSucceeds(getDoc(doc(owner.firestore(), 'trips/t1/diary/2027-01-04_u2'))))
await t('stranger cannot read', assertFails(getDoc(doc(eve.firestore(), 'trips/t1/diary/2027-01-04_u2'))))

const jpg = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ=='
const path = (uid) => `trips/t1/diary/${uid}/2027-01-04-abc.jpg`
await t('storage: member uploads own photo', assertSucceeds(uploadString(ref(bob.storage(), path('u2')), jpg, 'data_url', { contentType: 'image/jpeg' })))
await t('storage: cannot upload into others folder', assertFails(uploadString(ref(bob.storage(), path('u1')), jpg, 'data_url', { contentType: 'image/jpeg' })))
await t('storage: non-image rejected', assertFails(uploadString(ref(bob.storage(), 'trips/t1/diary/u2/x.txt'), 'hello', 'raw', { contentType: 'text/plain' })))
await t('storage: stranger cannot upload', assertFails(uploadString(ref(eve.storage(), path('u3')), jpg, 'data_url', { contentType: 'image/jpeg' })))
await t('storage: member reads photo', assertSucceeds(getBytes(ref(owner.storage(), path('u2')))))
await t('storage: stranger cannot read', assertFails(getBytes(ref(eve.storage(), path('u2')))))
await t('storage: owner deletes photo', assertSucceeds(deleteObject(ref(owner.storage(), path('u2')))))

await t('others cannot delete diary', assertFails(deleteDoc(doc(eve.firestore(), 'trips/t1/diary/2027-01-04_u2'))))
await t('owner deletes diary', assertSucceeds(deleteDoc(doc(owner.firestore(), 'trips/t1/diary/2027-01-04_u2'))))

console.log(`\n${pass} passed, ${fail} failed`)
await env.cleanup()
process.exit(fail ? 1 : 0)
