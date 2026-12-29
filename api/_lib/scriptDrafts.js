/**
 * 聊天 App（Claude）寫的劇本殺：檢查過才存，使用者在 App 開始玩劇本殺時就能選。
 * 和「我的頁面」放同一個地方 users/{uid}/pages，編號用 s_ 開頭分開；一份文件就是一本 { at, source, book }。
 * 格式和檢查見 shared/scriptBook.js（一兩天的）、shared/longBook.js（長篇，kind 是 long），App 端見 src/services/scriptBooks.ts
 */
import { randomBytes } from 'node:crypto'
import { longProblems, longRun, parseLong } from '../../shared/longBook.js'
import { SCRIPT_BOOK_ID, SCRIPT_LIMITS, bookProblems, bookScript, cleanBook } from '../../shared/scriptBook.js'

const colOf = (uid) => `users/${uid}/pages`

/** 存一本。回傳 { id, title, level }；不能玩就回傳 { problems } */
export async function saveScript(db, uid, { book: raw, kind, ...want }, now, serverTime) {
    const long = kind === 'long', given = long ? parseLong(raw) : raw
    const problems = long ? longProblems(given, want) : bookProblems(raw, { kind, ...want })
    if (problems.length) return { problems }
    const books = (await db.collection(colOf(uid)).listDocuments()).filter(r => SCRIPT_BOOK_ID.test(r.id))
    if (books.length >= SCRIPT_LIMITS.books) return { problems: [`已經存了 ${SCRIPT_LIMITS.books} 本，請使用者先在 App 刪掉玩過的。`] }
    const book = long ? given : cleanBook(raw), id = `s_${now.toString(36)}${randomBytes(4).toString('hex')}`, at = new Date(now).toISOString()
    await db.doc(`${colOf(uid)}/${id}`).set({ v: 1, at, body: JSON.stringify({ at, source: 'claude', book }), up: serverTime })
    return { id, title: book.title, level: long ? longRun(book).lv : bookScript(book).lv.pt }
}
