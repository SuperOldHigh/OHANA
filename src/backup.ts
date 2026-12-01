import { balances, cleanText, MAX_AVATAR_LENGTH, MAX_NAME, MAX_TITLE, requireSafeBalance } from './model'
import type { Entry, Ledger, Person, Theme } from './model'

const FORMAT = 'OHANA'
const FORMAT_VERSION = 1

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('備份資料格式不正確。')
  return value as Record<string, unknown>
}

function string(value: unknown): string {
  if (typeof value !== 'string') throw new Error('備份缺少必要的文字欄位。')
  return value
}

function id(value: unknown) {
  const text = string(value)
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(text)) throw new Error('備份包含無效的資料識別碼。')
  return text
}

function date(value: unknown) {
  const text = string(value)
  const parsed = new Date(text)
  if (!Number.isFinite(+parsed) || parsed.toISOString() !== text) throw new Error('備份包含無效的日期。')
  return text
}

export function validPhoto(value: unknown): string | null {
  if (value === null) return null
  const text = string(value)
  const prefix = 'data:image/jpeg;base64,'
  const encoded = text.slice(prefix.length)
  if (text.length > MAX_AVATAR_LENGTH || !text.startsWith(prefix) ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded) || encoded.length % 4 !== 0) {
    throw new Error('備份包含無效的照片。')
  }
  const bytes = atob(encoded)
  if (!bytes.startsWith('\xff\xd8\xff') || !bytes.endsWith('\xff\xd9')) throw new Error('備份包含無效的照片。')
  return text
}

function dates(row: Record<string, unknown>) {
  const createdAt = date(row.createdAt)
  const updatedAt = date(row.updatedAt)
  if (updatedAt < createdAt) throw new Error('備份包含不一致的日期。')
  return { createdAt, updatedAt }
}

function unique(ids: Set<string>, value: string) {
  if (ids.has(value)) throw new Error('備份包含重複的資料識別碼。')
  ids.add(value)
  return value
}

export function isTheme(value: unknown): value is Theme {
  return value === 'system' || value === 'light' || value === 'dark'
}

export function serializeBackup(ledger: Ledger) {
  return JSON.stringify({ format: FORMAT, version: FORMAT_VERSION, exportedAt: new Date().toISOString(),
    people: ledger.people, entries: ledger.entries, settings: { theme: ledger.theme } }, null, 2)
}

export function parseBackup(raw: string): Ledger {
  let decoded: unknown
  try {
    decoded = JSON.parse(raw)
  } catch {
    throw new Error('檔案不是有效的 JSON 備份。')
  }
  const data = object(decoded)
  if (data.format !== FORMAT || data.version !== FORMAT_VERSION) throw new Error('此檔案並非支援的 OHANA 備份版本。')
  date(data.exportedAt)
  const { theme } = object(data.settings)
  if (!isTheme(theme) || !Array.isArray(data.people) || !Array.isArray(data.entries)) {
    throw new Error('備份缺少人物、交易或外觀設定。')
  }
  const peopleIds = new Set<string>()
  const entryIds = new Set<string>()
  const people: Person[] = data.people.map((value: unknown) => {
    const row = object(value)
    return { id: unique(peopleIds, id(row.id)), name: cleanText(string(row.name), MAX_NAME, '姓名'),
      avatar: validPhoto(row.avatar), ...dates(row) }
  })
  const entries: Entry[] = data.entries.map((value: unknown) => {
    const row = object(value)
    const personId = id(row.personId)
    if (!peopleIds.has(personId)) throw new Error('備份包含沒有對應人物的交易。')
    const amount = row.amountInCents
    if (typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount === 0) {
      throw new Error('備份包含無效的交易金額。')
    }
    return { id: unique(entryIds, id(row.id)), personId, title: cleanText(string(row.title), MAX_TITLE, '項目名稱'),
      amountInCents: amount, ...dates(row) }
  })
  for (const balance of balances(entries).values()) requireSafeBalance(balance)
  return { people, entries, theme }
}

export function backupFilename(now = new Date()) {
  const parts = [now.getFullYear(), now.getMonth() + 1, now.getDate(), now.getHours(), now.getMinutes(), now.getSeconds()]
    .map(part => String(part).padStart(2, '0'))
  return 'OHANA-backup-' + parts.slice(0, 3).join('-') + '_' + parts.slice(3).join('') + '.json'
}
