import { beforeEach, expect, it } from 'vitest'
import { backupFilename, parseBackup, serializeBackup } from '../src/backup'
import type { Ledger } from '../src/model'

const date = '2026-12-01T00:00:00.000Z'
const jpgMarkers = 'data:image/jpeg;base64,/9j//9k='
let ledger: Ledger

beforeEach(() => {
  ledger = {
    people: [{ id: 'abc', name: '朋友', avatar: jpgMarkers, createdAt: date, updatedAt: date }],
    entries: [{ id: 'abc1', personId: 'abc', title: '午餐', amountInCents: 12345, createdAt: date, updatedAt: date }],
    theme: 'dark',
  }
})

it('備份完整保留資料、照片和主題，有時間戳與格式版本', () => {
  const backup = serializeBackup(ledger)
  expect(parseBackup(backup)).toEqual(ledger)
  expect(JSON.parse(backup)).toMatchObject({ format: 'OHANA', version: 1 })
  expect(backupFilename(new Date(2026, 11, 1, 9, 5, 3))).toBe('OHANA-backup-2026-12-01_090503.json')
})

it.each([
  ['錯誤版本', (data: any) => { data.version = 99 }],
  ['重複人物', (data: any) => data.people.push(data.people[0])],
  ['重複交易', (data: any) => data.entries.push(data.entries[0])],
  ['無對應人物', (data: any) => { data.entries[0].personId = 'none' }],
  ['無效主題', (data: any) => { data.settings.theme = 'unknown' }],
  ['無效照片', (data: any) => { data.people[0].avatar = 'data:image/jpeg;base64,c2NhbQ==' }],
  ['無效照片類型', (data: any) => { data.people[0].avatar = 'data:image/svg+xml,<svg></svg>' }],
  ['無效日期', (data: any) => { data.entries[0].createdAt = '2026-02-30T00:00:00.000Z' }],
  ['無效金額', (data: any) => { data.entries[0].amountInCents = 12.34 }],
  ['超出安全整數', (data: any) => { data.entries[0].amountInCents = Number.MAX_SAFE_INTEGER + 1 }],
  ['非數字金額', (data: any) => { data.entries[0].amountInCents = '100' }],
  ['空白姓名', (data: any) => { data.people[0].name = ' ' }],
] as const)('拒絕%s', (_, mutate) => {
  const data = JSON.parse(serializeBackup(ledger))
  mutate(data)
  expect(() => parseBackup(JSON.stringify(data))).toThrow()
})

it('拒絕無效 JSON', () => {
  expect(() => parseBackup('{')).toThrow('JSON')
})
