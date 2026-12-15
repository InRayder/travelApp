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
await t('legacy trip: member cannot rename by swapping names', assertFails(updateDoc(doc(cat, 'trips/t1'), { 'members.u4.traveler': '美美', travelers: ['我', '小美', '美美'] })))
await t('owner migrates to traveler ids', assertSucceeds(updateDoc(doc(owner, 'trips/t1'), { travelers: ['我', '小美', '美美'] })))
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
await env.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), 'users/u2'), { payment: { bank: '822' } }) })
await t('legacy profile field blocks merge write', assertFails(setDoc(doc(bob, 'users/u2'), { payments: [{ bank: '822' }] }, { merge: true })))
await t('overwrite clears legacy profile field', assertSucceeds(setDoc(doc(bob, 'users/u2'), { payments: [{ bank: '822' }, { bank: '700' }] })))
await t('bob deletes own profile', assertSucceeds(deleteDoc(doc(bob, 'users/u2'))))
await t('bob cannot add other profile fields', assertFails(setDoc(doc(bob, 'users/u2'), { isAdmin: true })))

// 旅伴 ID 格式：travelers 是 ID，travelerNames 是名字
const idTrip = { ...tripDoc, travelers: ['ta', 'tb', 'tc'], travelerNames: { ta: '我', tb: '小美', tc: '阿明' }, memberIds: ['u1', 'u2', 'u4'],
  members: { u1: { role: 'owner', name: 'A', travelerId: 'ta' }, u2: { role: 'member', canEdit: true, canExpense: true, name: 'B' }, u4: { role: 'member', canEdit: false, canExpense: true, name: 'C', travelerId: 'tb' } } }
await env.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), 'trips/t9'), idTrip) })
await t('id: cat renames her own traveler', assertSucceeds(updateDoc(doc(cat, 'trips/t9'), { 'travelerNames.tb': '美美', 'members.u4.travelerId': 'tb' })))
await t('id: cat cannot rename someone else', assertFails(updateDoc(doc(cat, 'trips/t9'), { 'travelerNames.tc': '明明', 'members.u4.travelerId': 'tb' })))
await t('id: cat cannot take a used name', assertFails(updateDoc(doc(cat, 'trips/t9'), { 'travelerNames.tb': '阿明', 'members.u4.travelerId': 'tb' })))
await t('id: cat cannot relink to rename another', assertFails(updateDoc(doc(cat, 'trips/t9'), { 'travelerNames.tc': '明明', 'members.u4.travelerId': 'tc' })))
await t('id: cat cannot rename and remove one', assertFails(updateDoc(doc(cat, 'trips/t9'), { 'travelerNames.tb': '小美美', 'travelerNames.tc': deleteField(), 'members.u4.travelerId': 'tb' })))
await t('id: cat cannot use empty name', assertFails(updateDoc(doc(cat, 'trips/t9'), { 'travelerNames.tb': '', 'members.u4.travelerId': 'tb' })))
await t('id: bob (editor) cannot rename via content update', assertFails(updateDoc(doc(bob, 'trips/t9'), { 'travelerNames.tc': '明明', updatedAt: now })))
await t('id: bob (unlinked) cannot rename', assertFails(updateDoc(doc(bob, 'trips/t9'), { 'travelerNames.tc': '明明', 'members.u2.travelerId': 'tc' })))
await t('id: bob claims existing traveler', assertSucceeds(updateDoc(doc(bob, 'trips/t9'), { 'members.u2.travelerId': 'tc' })))
await t('id: bob unlinks', assertSucceeds(updateDoc(doc(bob, 'trips/t9'), { 'members.u2.travelerId': deleteField() })))
await t('id: bob adds himself as new traveler', assertSucceeds(updateDoc(doc(bob, 'trips/t9'), { travelers: arrayUnion('td'), 'travelerNames.td': '阿B', 'members.u2.travelerId': 'td' })))
await t('id: bob cannot add with a used name', assertFails(updateDoc(doc(bob, 'trips/t9'), { travelers: arrayUnion('te'), 'travelerNames.te': '我', 'members.u2.travelerId': 'te' })))
await t('id: bob cannot add without a name', assertFails(updateDoc(doc(bob, 'trips/t9'), { travelers: arrayUnion('te'), 'members.u2.travelerId': 'te' })))
await t('id: bob cannot add and rename another', assertFails(updateDoc(doc(bob, 'trips/t9'), { travelers: arrayUnion('te'), 'travelerNames.te': '新', 'travelerNames.ta': '改', 'members.u2.travelerId': 'te' })))
await t('id: bob edits content with names unchanged', assertSucceeds(updateDoc(doc(bob, 'trips/t9'), { title: 'X', updatedAt: now })))
await t('id: owner renames anyone', assertSucceeds(updateDoc(doc(owner, 'trips/t9'), { 'travelerNames.tc': '明明' })))

// 人多的行程（12 位旅伴、8 位成員）也不會超過規則的運算上限
const bigIds = Array.from({ length: 12 }, (_, i) => 'b' + i)
const bigMembers = { u1: { role: 'owner', name: 'A', travelerId: 'b0', payments: [{ bank: '822', account: '1' }] }, u4: { role: 'member', canEdit: false, canExpense: true, name: 'C', travelerId: 'b1', payments: [{ bank: '822', account: '1' }, { bank: '700', account: '2' }] }, u2: { role: 'member', canEdit: true, canExpense: true, name: 'B' } }
for (let i = 5; i < 10; i++) bigMembers['x' + i] = { role: 'member', canEdit: false, canExpense: true, name: 'X' + i, travelerId: 'b' + i }
await env.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), 'trips/t10'), { ...tripDoc, travelers: bigIds, travelerNames: Object.fromEntries(bigIds.map((id, i) => [id, '旅伴' + i])), memberIds: Object.keys(bigMembers), members: bigMembers }) })
await t('big: cat renames herself', assertSucceeds(updateDoc(doc(cat, 'trips/t10'), { 'travelerNames.b1': '美美', 'members.u4.travelerId': 'b1' })))
await t('big: bob adds himself', assertSucceeds(updateDoc(doc(bob, 'trips/t10'), { travelers: arrayUnion('bz'), 'travelerNames.bz': '阿B', 'members.u2.travelerId': 'bz' })))
await t('big: cat sets payments', assertSucceeds(updateDoc(doc(cat, 'trips/t10'), { 'members.u4.payments': [{ bank: '812', account: '3' }] })))
await t('big: bob edits content', assertSucceeds(updateDoc(doc(bob, 'trips/t10'), { title: 'Y', updatedAt: now })))

// 結算鎖定：有記帳權限的人可以結算；鎖定期間不能記帳
const lockTrip = { ...tripDoc, memberIds: ['u1', 'u2', 'u4'], members: { u1: { role: 'owner', name: 'A' }, u2: { role: 'member', canEdit: false, canExpense: true, name: 'B' }, u4: { role: 'member', canEdit: false, canExpense: false, name: 'C' } } }
await env.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), 'trips/t11'), lockTrip) })
const lock = { lockedAt: now, lockedBy: 'u2', currency: 'JPY', transfers: [{ from: 'a', to: 'b', amount: 100 }], paid: {} }
await t('lock: viewer cannot settle', assertFails(updateDoc(doc(cat, 'trips/t11'), { settlement: lock })))
await t('lock: expense member writes expense before lock', assertSucceeds(setDoc(doc(bob, 'trips/t11/expenses/e1'), { amount: 1 })))
await t('lock: expense member settles', assertSucceeds(updateDoc(doc(bob, 'trips/t11'), { settlement: lock })))
await t('lock: cannot sneak other fields', assertFails(updateDoc(doc(bob, 'trips/t11'), { settlement: lock, title: 'x' })))
await t('lock: bad shape rejected', assertFails(updateDoc(doc(bob, 'trips/t11'), { settlement: { ...lock, evil: 1 } })))
await t('lock: expense write blocked while locked', assertFails(setDoc(doc(bob, 'trips/t11/expenses/e2'), { amount: 1 })))
await t('lock: owner expense write blocked too', assertFails(deleteDoc(doc(owner, 'trips/t11/expenses/e1'))))
await t('lock: mark paid', assertSucceeds(updateDoc(doc(bob, 'trips/t11'), { 'settlement.paid.0': { at: now, by: 'u2' } })))
await t('lock: viewer cannot mark paid', assertFails(updateDoc(doc(cat, 'trips/t11'), { 'settlement.paid.0': deleteField() })))
await t('lock: unlock', assertSucceeds(updateDoc(doc(bob, 'trips/t11'), { settlement: deleteField() })))
await t('lock: expense write ok after unlock', assertSucceeds(setDoc(doc(bob, 'trips/t11/expenses/e2'), { amount: 2 })))

// 想去池：只能看的成員（cat）也能投票、留言；只能寫自己的；陌生人不行
await t('pool: viewer votes', assertSucceeds(setDoc(doc(cat, 'trips/t11/votes/u4'), { picks: { g1: 'must' }, updatedAt: now })))
await t('pool: cannot vote for others', assertFails(setDoc(doc(cat, 'trips/t11/votes/u2'), { picks: { g1: 'love' } })))
await t('pool: vote bad keys rejected', assertFails(setDoc(doc(cat, 'trips/t11/votes/u4'), { picks: {}, evil: 1 })))
await t('pool: stranger cannot vote', assertFails(setDoc(doc(eve, 'trips/t11/votes/u3'), { picks: {} })))
await t('pool: member reads votes', assertSucceeds(getDocs(collection(bob, 'trips/t11/votes'))))
await t('pool: stranger cannot read votes', assertFails(getDocs(collection(eve, 'trips/t11/votes'))))
const cm = { guideId: 'g1', uid: 'u4', name: 'C', text: '想去！', createdAt: now }
await t('pool: viewer comments', assertSucceeds(setDoc(doc(cat, 'trips/t11/comments/c1'), cm)))
await t('pool: cannot comment as someone else', assertFails(setDoc(doc(cat, 'trips/t11/comments/c2'), { ...cm, uid: 'u2' })))
await t('pool: empty comment rejected', assertFails(setDoc(doc(cat, 'trips/t11/comments/c3'), { ...cm, text: '' })))
await t('pool: long comment rejected', assertFails(setDoc(doc(cat, 'trips/t11/comments/c4'), { ...cm, text: 'x'.repeat(301) })))
await t('pool: cannot edit comment', assertFails(updateDoc(doc(cat, 'trips/t11/comments/c1'), { text: '改' })))
await t('pool: others cannot delete comment', assertFails(deleteDoc(doc(bob, 'trips/t11/comments/c1'))))
await t('pool: owner deletes comment', assertSucceeds(deleteDoc(doc(owner, 'trips/t11/comments/c1'))))
await t('pool: owner deletes votes (trip delete)', assertSucceeds(deleteDoc(doc(owner, 'trips/t11/votes/u4'))))

// 旅程回顧的 AI 文字：只能看的成員（cat）也能第一次建立；之後只有能編輯的人能改；擁有者刪
const rc = (by, extra = {}) => ({ title: '標題', summary: '小結', days: ['一句'], awards: [{ name: 'A', award: '獎', reason: '因為' }], updatedAt: now, updatedBy: by, edited: false, ...extra })
await t('recap: stranger cannot create', assertFails(setDoc(doc(eve, 'trips/t11/recap/main'), rc('u3'))))
await t('recap: only main doc', assertFails(setDoc(doc(cat, 'trips/t11/recap/other'), rc('u4'))))
await t('recap: updatedBy must be me', assertFails(setDoc(doc(cat, 'trips/t11/recap/main'), rc('u1'))))
await t('recap: bad keys rejected', assertFails(setDoc(doc(cat, 'trips/t11/recap/main'), rc('u4', { evil: 1 }))))
await t('recap: long summary rejected', assertFails(setDoc(doc(cat, 'trips/t11/recap/main'), rc('u4', { summary: 'x'.repeat(401) }))))
await t('recap: viewer creates first', assertSucceeds(setDoc(doc(cat, 'trips/t11/recap/main'), rc('u4'))))
await t('recap: member reads', assertSucceeds(getDoc(doc(bob, 'trips/t11/recap/main'))))
await t('recap: stranger cannot read', assertFails(getDoc(doc(eve, 'trips/t11/recap/main'))))
await t('recap: viewer cannot overwrite', assertFails(setDoc(doc(cat, 'trips/t11/recap/main'), rc('u4', { title: '改' }))))
await t('recap: non-editor cannot overwrite', assertFails(setDoc(doc(bob, 'trips/t11/recap/main'), rc('u2', { title: '改' }))))
await t('recap: owner edits', assertSucceeds(setDoc(doc(owner, 'trips/t11/recap/main'), rc('u1', { title: '改', edited: true }))))
await t('recap: member cannot delete', assertFails(deleteDoc(doc(bob, 'trips/t11/recap/main'))))
await t('recap: owner deletes (trip delete)', assertSucceeds(deleteDoc(doc(owner, 'trips/t11/recap/main'))))

// 旅行護照：只有本人能讀寫自己的 users/{uid}/passport，欄位白名單、清單有上限
const pp = (extra = {}) => ({ v: 1, title: '九州', country: 'jp', countryName: '日本', cities: ['福岡'], start: '2027-01-04', end: '2027-01-08', days: 5, spots: 20, km: 296,
  path: [{ lat: 33.5, lng: 130.4 }], liked: [{ name: '一蘭', cat: 'food' }], disliked: [], wishlist: [{ name: '柳川', desc: '', tags: [], must: true }],
  spendTwd: 18000, perDayTwd: 3600, spotsPerDay: 4, moments: [{ date: '2027-01-04', text: '拉麵' }], drive: false, diaryDays: 5, expenses: 22, updatedAt: now, ...extra })
await t('passport: owner writes own', assertSucceeds(setDoc(doc(owner, 'users/u1/passport/t1'), pp())))
await t('passport: owner reads own', assertSucceeds(getDoc(doc(owner, 'users/u1/passport/t1'))))
await t('passport: owner lists own', assertSucceeds(getDocs(collection(owner, 'users/u1/passport'))))
await t('passport: others cannot read', assertFails(getDoc(doc(bob, 'users/u1/passport/t1'))))
await t('passport: others cannot list', assertFails(getDocs(collection(bob, 'users/u1/passport'))))
await t('passport: others cannot write', assertFails(setDoc(doc(bob, 'users/u1/passport/t2'), pp())))
await t('passport: bad keys rejected', assertFails(setDoc(doc(owner, 'users/u1/passport/t3'), pp({ evil: 1 }))))
await t('passport: long path rejected', assertFails(setDoc(doc(owner, 'users/u1/passport/t3'), pp({ path: Array.from({ length: 301 }, () => ({ lat: 1, lng: 1 })) }))))
await t('passport: long title rejected', assertFails(setDoc(doc(owner, 'users/u1/passport/t3'), pp({ title: 'x'.repeat(61) }))))
await t('passport: wrong type rejected', assertFails(setDoc(doc(owner, 'users/u1/passport/t3'), pp({ drive: 'yes' }))))
await t('passport: others cannot delete', assertFails(deleteDoc(doc(bob, 'users/u1/passport/t1'))))
await t('passport: owner deletes (account delete)', assertSucceeds(deleteDoc(doc(owner, 'users/u1/passport/t1'))))
console.log(`\n${pass} passed, ${fail} failed`)
await env.cleanup()
process.exit(fail ? 1 : 0)
