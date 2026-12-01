import { cleanText, MAX_NAME, MAX_TITLE, requireSafeBalance, total } from './model'
import { isTheme, validPhoto } from './backup'
import type { Entry, Ledger, Person, Theme } from './model'

const DB_NAME = 'ohana'
const DB_VERSION = 1
const stores = ['people', 'entries', 'settings']
let opening: Promise<IDBDatabase> | undefined

function database(): Promise<IDBDatabase> {
  if (opening) return opening
  opening = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    let blocked = false
    request.onupgradeneeded = ({ oldVersion }) => {
      if (oldVersion < 1) {
        const db = request.result
        db.createObjectStore('people', { keyPath: 'id' })
        db.createObjectStore('entries', { keyPath: 'id' }).createIndex('personId', 'personId')
        db.createObjectStore('settings')
      }
    }
    request.onblocked = () => {
      blocked = true
      reject(new Error('請先關閉其他歐哈哪視窗，再重新開啟。'))
    }
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const db = request.result
      if (blocked) {
        db.close()
        return
      }
      db.onversionchange = () => {
        db.close()
        opening = undefined
      }
      db.onclose = () => { opening = undefined }
      resolve(db)
    }
  }).catch((error: unknown) => {
    opening = undefined
    throw error
  })
  return opening
}

function result<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function run<T>(mode: IDBTransactionMode, action: (tx: IDBTransaction) => T | Promise<T>): Promise<T> {
  const db = await database()
  const tx = db.transaction(stores, mode)
  const finished = new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error ?? new Error('本機儲存作業已取消。'))
  })
  try {
    const data = await action(tx)
    await finished
    return data
  } catch (error) {
    try { tx.abort() } catch { /* Already closed. */ }
    await finished.catch(() => undefined)
    throw error
  }
}

function time() {
  return new Date().toISOString()
}

function newId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('')
}

function entry(personId: string, title: string, amount: number): Entry {
  const now = time()
  return { id: newId(), personId, title, amountInCents: amount, createdAt: now, updatedAt: now }
}

function checkAmount(amount: number, allowZero = false) {
  if (!Number.isSafeInteger(amount) || (!allowZero && !amount)) throw new Error('交易金額無效。')
}

async function personFrom(tx: IDBTransaction, id: string): Promise<Person> {
  const person: Person | undefined = await result(tx.objectStore('people').get(id))
  if (!person) throw new Error('找不到這位往來人物。')
  return person
}

function personEntries(tx: IDBTransaction, id: string): Promise<Entry[]> {
  return result(tx.objectStore('entries').index('personId').getAll(id))
}

export function loadLedger(): Promise<Ledger> {
  return run('readonly', async tx => {
    const [people, entries, theme] = await Promise.all([
      result<Person[]>(tx.objectStore('people').getAll()),
      result<Entry[]>(tx.objectStore('entries').getAll()),
      result<unknown>(tx.objectStore('settings').get('theme')),
    ])
    return { people, entries, theme: isTheme(theme) ? theme : 'system' }
  })
}

export function createPerson(name: string, avatar: string | null, initial: number) {
  return run('readwrite', tx => {
    checkAmount(initial, true)
    const now = time()
    const person: Person = { id: newId(), name: cleanText(name, MAX_NAME, '姓名'), avatar: validPhoto(avatar),
      createdAt: now, updatedAt: now }
    tx.objectStore('people').add(person)
    if (initial) tx.objectStore('entries').add(entry(person.id, '初始金額', initial))
    return person
  })
}

export function editPerson(id: string, name: string, avatar: string | null) {
  return run('readwrite', async tx => {
    const person = await personFrom(tx, id)
    tx.objectStore('people').put({ ...person, name: cleanText(name, MAX_NAME, '姓名'), avatar: validPhoto(avatar),
      updatedAt: time() < person.createdAt ? person.createdAt : time() })
  })
}

export function deletePerson(id: string) {
  return run('readwrite', async tx => {
    await personFrom(tx, id)
    const keys = await result(tx.objectStore('entries').index('personId').getAllKeys(id))
    for (const key of keys) tx.objectStore('entries').delete(key)
    tx.objectStore('people').delete(id)
  })
}

export function addEntry(id: string, title: string, amount: number) {
  return run('readwrite', async tx => {
    checkAmount(amount)
    await personFrom(tx, id)
    requireSafeBalance(total(await personEntries(tx, id)) + BigInt(amount))
    const record = entry(id, cleanText(title, MAX_TITLE, '項目名稱'), amount)
    tx.objectStore('entries').add(record)
    return record
  })
}

export function editEntry(id: string, title: string, amount: number) {
  return run('readwrite', async tx => {
    checkAmount(amount)
    const store = tx.objectStore('entries')
    const old: Entry | undefined = await result(store.get(id))
    if (!old) throw new Error('找不到這筆交易。')
    requireSafeBalance(total(await personEntries(tx, old.personId)) - BigInt(old.amountInCents) + BigInt(amount))
    store.put({ ...old, title: cleanText(title, MAX_TITLE, '項目名稱'), amountInCents: amount,
      updatedAt: time() < old.createdAt ? old.createdAt : time() })
  })
}

export function deleteEntry(id: string) {
  return run('readwrite', async tx => {
    const store = tx.objectStore('entries')
    const old: Entry | undefined = await result(store.get(id))
    if (!old) throw new Error('找不到這筆交易。')
    requireSafeBalance(total(await personEntries(tx, old.personId)) - BigInt(old.amountInCents))
    store.delete(id)
  })
}

export function settle(id: string, expected?: bigint) {
  return run('readwrite', async tx => {
    await personFrom(tx, id)
    const balance = total(await personEntries(tx, id))
    if (balance === 0n) return false
    if (expected !== undefined && balance !== expected) throw new Error('餘額已變更，請重新確認結清金額。')
    requireSafeBalance(balance)
    tx.objectStore('entries').add(entry(id, '結清欠款', Number(-balance)))
    return true
  })
}

export function saveTheme(theme: Theme) {
  return run('readwrite', tx => { tx.objectStore('settings').put(theme, 'theme') })
}

export function restoreLedger(ledger: Ledger) {
  return run('readwrite', tx => {
    const people = tx.objectStore('people')
    const entries = tx.objectStore('entries')
    const settings = tx.objectStore('settings')
    people.clear()
    entries.clear()
    settings.clear()
    for (const person of ledger.people) people.add(person)
    for (const entry of ledger.entries) entries.add(entry)
    settings.put(ledger.theme, 'theme')
  })
}
