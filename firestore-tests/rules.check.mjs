// Firestore 存取規則測試：在模擬器上驗證邀請、加入、權限、退出。
// 執行：npm run test:rules（需要 Java；第一次會下載 Firestore 模擬器）
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing'
import { readFileSync } from 'fs'
import { doc, setDoc, updateDoc, getDoc, deleteDoc, collection, query, where, getDocs, arrayUnion, arrayRemove, deleteField, Timestamp, writeBatch } from 'firebase/firestore'

const env = await initializeTestEnvironment({ projectId: 'demo-easytrip', firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'), host: '127.0.0.1', port: 8080 } })
let pass = 0, fail = 0
async function t(name, p) { try { await p; pass++; console.log('ok  ', name) } catch (e) { fail++; console.log('FAIL', name, e.message?.slice(0, 200)) } }

const owner = env.authenticatedContext('u1').firestore()
const bob = env.authenticatedContext('u2').firestore()
const eve = env.authenticatedContext('u3').firestore()
const cat = env.authenticatedContext('u4').firestore()
const now = new Date().toISOString()
const tripDoc = { title: 'T', startDate: '2026-09-10', settings: { a: 1 }, travelers: ['我'], currencies: {}, backups: [], ownerId: 'u1', memberIds: ['u1'], members: { u1: { role: 'owner', name: 'A' } }, createdAt: now, updatedAt: now, updatedBy: 'u1', schemaVersion: 1 }

await t('owner create trip', assertSucceeds(setDoc(doc(owner, 'trips/t1'), tripDoc)))
await t('owner write day', assertSucceeds(setDoc(doc(owner, 'trips/t1/days/d000'), { x: 1 })))
await t('stranger cannot read', assertFails(getDoc(doc(bob, 'trips/t1'))))
await t('stranger cannot create invite', assertFails(setDoc(doc(bob, 'invites/bad'), { tripId: 't1', canEdit: true, canExpense: true, createdBy: 'u2', revoked: false, expiresAt: Timestamp.fromMillis(Date.now() + 1e8) })))
const inv = { tripId: 't1', tripTitle: 'T', canEdit: false, canExpense: true, createdBy: 'u1', createdByName: 'A', createdAt: now, expiresAt: Timestamp.fromMillis(Date.now() + 1e8), revoked: false }
await t('owner create invite', assertSucceeds(setDoc(doc(owner, 'invites/inv1'), inv)))
await t('owner list invites', assertSucceeds(getDocs(query(collection(owner, 'invites'), where('createdBy', '==', 'u1'), where('tripId', '==', 't1')))))
await t('bob get invite', assertSucceeds(getDoc(doc(bob, 'invites/inv1'))))
await t('bob cannot list invites', assertFails(getDocs(query(collection(bob, 'invites'), where('tripId', '==', 't1')))))
await t('bob cannot join with more perms', assertFails(updateDoc(doc(bob, 'trips/t1'), { memberIds: arrayUnion('u2'), 'members.u2': { role: 'member', canEdit: true, canExpense: true, name: 'B', inviteCode: 'inv1' } })))
await t('bob cannot join as owner', assertFails(updateDoc(doc(bob, 'trips/t1'), { memberIds: arrayUnion('u2'), 'members.u2': { role: 'owner', canEdit: false, canExpense: true, name: 'B', inviteCode: 'inv1' } })))
await t('bob joins', assertSucceeds(updateDoc(doc(bob, 'trips/t1'), { memberIds: arrayUnion('u2'), 'members.u2': { role: 'member', canEdit: false, canExpense: true, name: 'B', photoURL: '', joinedAt: now, inviteCode: 'inv1' } })))
await t('bob reads trip', assertSucceeds(getDoc(doc(bob, 'trips/t1'))))
await t('bob reads day', assertSucceeds(getDoc(doc(bob, 'trips/t1/days/d000'))))
await t('bob writes expense', assertSucceeds(setDoc(doc(bob, 'trips/t1/expenses/e1'), { amount: 1 })))
await t('bob cannot write day', assertFails(setDoc(doc(bob, 'trips/t1/days/d000'), { x: 2 })))
await t('bob cannot edit trip content', assertFails(updateDoc(doc(bob, 'trips/t1'), { title: 'hack' })))
await t('bob cannot raise own perms', assertFails(updateDoc(doc(bob, 'trips/t1'), { 'members.u2.canEdit': true })))
await t('bob cannot add eve', assertFails(updateDoc(doc(bob, 'trips/t1'), { memberIds: arrayUnion('u3') })))
await t('bob cannot delete trip', assertFails(deleteDoc(doc(bob, 'trips/t1'))))
await t('owner grants edit', assertSucceeds(updateDoc(doc(owner, 'trips/t1'), { 'members.u2.canEdit': true })))
await t('bob edits trip content', assertSucceeds(updateDoc(doc(bob, 'trips/t1'), { title: 'B改', updatedAt: now, updatedBy: 'u2' })))
await t('bob writes day', assertSucceeds(setDoc(doc(bob, 'trips/t1/days/d000'), { x: 3 })))
await t('bob editor cannot change members', assertFails(updateDoc(doc(bob, 'trips/t1'), { title: 'x', 'members.u2.role': 'owner' })))
await t('owner content update via batch.update', assertSucceeds((async () => { const b = writeBatch(owner); b.update(doc(owner, 'trips/t1'), { title: 'O', settings: { b: 2 }, updatedAt: now, updatedBy: 'u1' }); await b.commit() })()))
// 旅伴連動
const catEntry = { role: 'member', canEdit: false, canExpense: true, name: 'C', photoURL: '', joinedAt: now, inviteCode: 'inv1' }
await t('cat cannot join adding two travelers', assertFails(updateDoc(doc(cat, 'trips/t1'), { memberIds: arrayUnion('u4'), 'members.u4': { ...catEntry, traveler: '小美' }, travelers: ['我', '小美', '多的'] })))
await t('cat cannot join adding a name other than hers', assertFails(updateDoc(doc(cat, 'trips/t1'), { memberIds: arrayUnion('u4'), 'members.u4': { ...catEntry, traveler: '小美' }, travelers: arrayUnion('別人') })))
await t('cat joins as new traveler', assertSucceeds(updateDoc(doc(cat, 'trips/t1'), { memberIds: arrayUnion('u4'), 'members.u4': { ...catEntry, traveler: '小美' }, travelers: arrayUnion('小美') })))
await t('bob claims existing traveler', assertSucceeds(updateDoc(doc(bob, 'trips/t1'), { 'members.u2.traveler': '我' })))
await t('bob cannot set cat traveler', assertFails(updateDoc(doc(bob, 'trips/t1'), { 'members.u4.traveler': '我' })))
await t('bob cannot claim and raise perms', assertFails(updateDoc(doc(bob, 'trips/t1'), { 'members.u2.traveler': '我', 'members.u2.canExpense': true, 'members.u2.role': 'owner' })))
await t('cat (no edit) cannot remove travelers', assertFails(updateDoc(doc(cat, 'trips/t1'), { 'members.u4.traveler': '我', travelers: ['我'] })))
await t('cat claims a new name', assertSucceeds(updateDoc(doc(cat, 'trips/t1'), { 'members.u4.traveler': '阿美', travelers: arrayUnion('阿美') })))
// 旅伴改名：成員只能改自己綁定的那一位；可編輯的成員也不能直接改旅伴名單
await t('cat renames herself', assertSucceeds(updateDoc(doc(cat, 'trips/t1'), { 'members.u4.traveler': '美美', travelers: ['我', '小美', '美美'] })))
await t('cat cannot rename to an existing name', assertFails(updateDoc(doc(cat, 'trips/t1'), { 'members.u4.traveler': '我', travelers: ['我', '小美', '我'] })))
await t('cat cannot rename someone else', assertFails(updateDoc(doc(cat, 'trips/t1'), { 'members.u4.traveler': '阿明', travelers: ['阿明', '小美', '美美'] })))
await t('cat cannot drop a traveler while renaming', assertFails(updateDoc(doc(cat, 'trips/t1'), { 'members.u4.traveler': '美', travelers: ['我', '美'] })))
await t('bob (editor) cannot edit travelers list', assertFails(updateDoc(doc(bob, 'trips/t1'), { travelers: ['我', '小美', '美美', '新人'], updatedAt: now })))
await t('bob (editor) cannot rename unlinked traveler', assertFails(updateDoc(doc(bob, 'trips/t1'), { travelers: ['我', '小小美', '美美'], updatedAt: now })))
await t('owner renames unlinked traveler', assertSucceeds(updateDoc(doc(owner, 'trips/t1'), { travelers: ['我', '小小美', '美美'] })))
await t('cat clears her traveler', assertSucceeds(updateDoc(doc(cat, 'trips/t1'), { 'members.u4.traveler': deleteField() })))
// 收款帳號：成員只能改自己那筆的 payment，格式要對
await t('cat sets own payments', assertSucceeds(updateDoc(doc(cat, 'trips/t1'), { 'members.u4.payments': [{ bank: '822', account: '1234567890' }, { bank: '812', account: '999' }] })))
await t('cat cannot set bob payments', assertFails(updateDoc(doc(cat, 'trips/t1'), { 'members.u2.payments': [{ bank: '822', account: '1' }] })))
await t('cat cannot sneak perms with payments', assertFails(updateDoc(doc(cat, 'trips/t1'), { 'members.u4.payments': [{ bank: '822' }], 'members.u4.canEdit': true })))
await t('cat cannot add unknown payment keys', assertFails(updateDoc(doc(cat, 'trips/t1'), { 'members.u4.payments': [{ bank: '822' }, { bank: '822', evil: 'x' }] })))
await t('cat cannot set huge payLink', assertFails(updateDoc(doc(cat, 'trips/t1'), { 'members.u4.payments': [{ payLink: 'https://' + 'a'.repeat(400) }] })))
await t('cat cannot set 6 accounts', assertFails(updateDoc(doc(cat, 'trips/t1'), { 'members.u4.payments': Array.from({ length: 6 }, () => ({ bank: '822' })) })))
await t('cat cannot set payments as a map', assertFails(updateDoc(doc(cat, 'trips/t1'), { 'members.u4.payments': { bank: '822' } })))
await t('cat clears own payments', assertSucceeds(updateDoc(doc(cat, 'trips/t1'), { 'members.u4.payments': deleteField() })))
await t('owner links cat', assertSucceeds(updateDoc(doc(owner, 'trips/t1'), { 'members.u4.traveler': '小美' })))
await t('cat leaves', assertSucceeds(updateDoc(doc(cat, 'trips/t1'), { memberIds: arrayRemove('u4'), 'members.u4': deleteField() })))
await t('owner revoke invite', assertSucceeds(updateDoc(doc(owner, 'invites/inv1'), { revoked: true })))
await t('eve cannot join revoked', assertFails(updateDoc(doc(eve, 'trips/t1'), { memberIds: arrayUnion('u3'), 'members.u3': { role: 'member', canEdit: false, canExpense: true, name: 'E', inviteCode: 'inv1' } })))
await t('owner expired invite', assertSucceeds(setDoc(doc(owner, 'invites/inv2'), { ...inv, expiresAt: Timestamp.fromMillis(Date.now() - 1000) })))
await t('eve cannot join expired', assertFails(updateDoc(doc(eve, 'trips/t1'), { memberIds: arrayUnion('u3'), 'members.u3': { role: 'member', canEdit: false, canExpense: true, name: 'E', inviteCode: 'inv2' } })))
await t('owner other trip invite', assertSucceeds(setDoc(doc(owner, 'trips/t2'), { ...tripDoc })))
await t('owner invite for t2', assertSucceeds(setDoc(doc(owner, 'invites/inv3'), { ...inv, tripId: 't2' })))
await t('eve cannot use t2 invite for t1', assertFails(updateDoc(doc(eve, 'trips/t1'), { memberIds: arrayUnion('u3'), 'members.u3': { role: 'member', canEdit: false, canExpense: true, name: 'E', inviteCode: 'inv3' } })))
await t('bob cannot remove owner', assertFails(updateDoc(doc(bob, 'trips/t1'), { memberIds: arrayRemove('u1'), 'members.u1': deleteField() })))
await t('bob leaves', assertSucceeds(updateDoc(doc(bob, 'trips/t1'), { memberIds: arrayRemove('u2'), 'members.u2': deleteField() })))
await t('bob no longer reads', assertFails(getDoc(doc(bob, 'trips/t1'))))
await t('owner cannot leave own trip by removing self', assertFails(updateDoc(doc(owner, 'trips/t1'), { memberIds: arrayRemove('u1'), 'members.u1': deleteField() })))
await t('owner deletes invite', assertSucceeds(deleteDoc(doc(owner, 'invites/inv1'))))
await t('owner deletes day & trip', assertSucceeds((async () => { await deleteDoc(doc(owner, 'trips/t1/days/d000')); await deleteDoc(doc(owner, 'trips/t1')) })()))
// App 提供的 AI：邀請碼、開通名單、用量只有伺服器（Admin SDK）能碰
for (const path of ['aiInvites/ABCD-2345', 'aiAccess/u2', 'aiUsage/2026-12-08']) {
  await t(`client cannot read ${path}`, assertFails(getDoc(doc(bob, path))))
  await t(`client cannot write ${path}`, assertFails(setDoc(doc(bob, path), { uses: 0, revoked: false, total: 0 })))
}
await t('client cannot grant self AI access', assertFails(setDoc(doc(bob, 'aiAccess/u2'), { revoked: false, dailyLimit: 9999 })))
// 個人資料 users/{uid}：只有本人能讀寫
await t('bob writes own profile', assertSucceeds(setDoc(doc(bob, 'users/u2'), { payments: [{ bank: '822', account: '123' }, { bank: '700', account: '456' }] })))
await t('bob reads own profile', assertSucceeds(getDoc(doc(bob, 'users/u2'))))
await t('bob clears profile payments', assertSucceeds(setDoc(doc(bob, 'users/u2'), { payments: [] }, { merge: true })))
await t('bob cannot write bad profile payments', assertFails(setDoc(doc(bob, 'users/u2'), { payments: [{ evil: 1 }] })))
await t('eve cannot read bob profile', assertFails(getDoc(doc(eve, 'users/u2'))))
await t('eve cannot write bob profile', assertFails(setDoc(doc(eve, 'users/u2'), { payments: [{ bank: '1' }] })))
await t('eve cannot delete bob profile', assertFails(deleteDoc(doc(eve, 'users/u2'))))
await t('bob deletes own profile', assertSucceeds(deleteDoc(doc(bob, 'users/u2'))))
await t('bob cannot add other profile fields', assertFails(setDoc(doc(bob, 'users/u2'), { isAdmin: true })))
console.log(`\n${pass} passed, ${fail} failed`)
await env.cleanup()
process.exit(fail ? 1 : 0)
