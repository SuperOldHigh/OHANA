export const VERSION = '1.0.0'
export const MAX_NAME = 60
export const MAX_TITLE = 120
export const MAX_AVATAR_LENGTH = 160_000

export type Theme = 'system' | 'light' | 'dark'
export interface Person {
  id: string
  name: string
  avatar: string | null
  createdAt: string
  updatedAt: string
}
export interface Entry {
  id: string
  personId: string
  title: string
  amountInCents: number
  createdAt: string
  updatedAt: string
}
export interface Ledger {
  people: Person[]
  entries: Entry[]
  theme: Theme
}

export const emptyLedger: Ledger = { people: [], entries: [], theme: 'system' }

const limit = BigInt(Number.MAX_SAFE_INTEGER)
const digits = new Intl.NumberFormat('zh-TW')

export function readAmount(raw: string, optional = false): number {
  const value = raw.trim().replace(/^−/, '-')
  if (!value && optional) return 0
  if (value.length > 32 || !/^[+-]?(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(value)) {
    throw new Error('請輸入有效金額，最多兩位小數。')
  }
  const [whole, fraction = ''] = value.replace(/^[+-]/, '').split('.')
  const cents = BigInt(whole || '0') * 100n + BigInt(fraction.padEnd(2, '0'))
  if (cents > limit) throw new Error('金額超出可儲存的範圍。')
  if (cents === 0n && !optional) throw new Error('交易金額須大於或小於 0。')
  return Number(value.startsWith('-') ? -cents : cents)
}

export function amountLabel(value: number | bigint, signed = false): string {
  const cents = BigInt(value)
  const abs = cents < 0n ? -cents : cents
  const sign = cents < 0n ? '−' : signed && cents > 0n ? '+' : ''
  const fraction = abs % 100n
  return sign + 'NT$ ' + digits.format(abs / 100n) + (fraction ? '.' + String(fraction).padStart(2, '0') : '')
}

export function amountInput(value: number): string {
  const cents = BigInt(value)
  const abs = cents < 0n ? -cents : cents
  const fraction = abs % 100n
  return (cents < 0n ? '-' : '') + String(abs / 100n) + (fraction ? '.' + String(fraction).padStart(2, '0') : '')
}

export function relationship(cents: bigint) {
  return cents > 0n ? '對方欠我' : cents < 0n ? '我欠對方' : '已結清'
}

export function amountColor(cents: bigint) {
  return cents > 0n ? 'positive' : cents < 0n ? 'negative' : 'neutral'
}

export function total(entries: Entry[]) {
  return entries.reduce((sum, entry) => sum + BigInt(entry.amountInCents), 0n)
}

export function balances(entries: Entry[]) {
  const byPerson = new Map<string, bigint>()
  for (const entry of entries) {
    byPerson.set(entry.personId, (byPerson.get(entry.personId) ?? 0n) + BigInt(entry.amountInCents))
  }
  return byPerson
}

export function overview(byPerson: Map<string, bigint>) {
  let receivable = 0n
  let payable = 0n
  for (const balance of byPerson.values()) {
    if (balance > 0n) receivable += balance
    else payable -= balance
  }
  return { receivable, payable, net: receivable - payable }
}

export function requireSafeBalance(cents: bigint) {
  if (cents > limit || cents < -limit) throw new Error('此操作會讓人物餘額超出可儲存的範圍。')
}

export function cleanText(value: string, max: number, label: string) {
  const clean = value.trim()
  if (!clean) throw new Error('請輸入' + label + '。')
  if (clean.length > max) throw new Error(label + '最多 ' + max + ' 個字元。')
  return clean
}

export function sortedEntries(entries: Entry[]) {
  return [...entries].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id))
}
