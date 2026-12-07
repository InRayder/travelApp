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
console.log(`\n${pass} passed, ${fail} failed`)
await env.cleanup()
process.exit(fail ? 1 : 0)
