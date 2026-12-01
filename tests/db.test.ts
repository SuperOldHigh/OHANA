import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { addEntry, createPerson, deleteEntry, deletePerson, editEntry, editPerson, loadLedger, restoreLedger, saveTheme, settle } from '../src/db'
import { balances, emptyLedger, sortedEntries } from '../src/model'

beforeEach(() => restoreLedger(emptyLedger))

describe('IndexedDB 帳本', () => {
  it('支援零餘額及同名人物，僅為非零初始額建立紀錄，讀取時保留資料', async () => {
    const first = await createPerson('  小明 ', null, 0)
    const second = await createPerson('小明', null, 50000)
    expect(first.name).toBe(second.name)
    expect(first.id).not.toBe(second.id)
    const ledger = await loadLedger()
    expect(ledger.people).toHaveLength(2)
    expect(ledger.entries).toMatchObject([{ personId: second.id, title: '初始金額', amountInCents: 50000 }])
    expect(await loadLedger()).toEqual(ledger)
  })

  it('新增、更正、刪除交易時依紀錄計算，修改保留建立時間', async () => {
    const person = await createPerson('小明', null, 50000)
    const current = async () => balances((await loadLedger()).entries).get(person.id)
    const first = await addEntry(person.id, '晚餐', 15000)
    expect(await current()).toBe(65000n)
    const second = await addEntry(person.id, '飲料', -5000)
    expect(await current()).toBe(60000n)
    await editEntry(first.id, '晚餐代墊', 20000)
    expect(await current()).toBe(65000n)
    expect((await loadLedger()).entries.find(entry => entry.id === first.id)).toMatchObject({
      title: '晚餐代墊', createdAt: first.createdAt,
    })
    await deleteEntry(second.id)
    expect(await current()).toBe(70000n)
  })

  it.each([125000, -35000])('以反向交易結清 %s，同時觸發時只建立一筆', async amount => {
    const person = await createPerson('阿哲', null, amount)
    expect(await Promise.all([settle(person.id), settle(person.id)])).toEqual([true, false])
    const { entries } = await loadLedger()
    expect(entries).toHaveLength(2)
    expect(entries.find(entry => entry.title === '結清欠款')?.amountInCents).toBe(-amount)
    expect(balances(entries).get(person.id)).toBe(0n)
  })

  it('有其他變動時要求重新確認結清金額', async () => {
    const person = await createPerson('小明', null, 1000)
    await addEntry(person.id, '新增代墊', 1000)
    await expect(settle(person.id, 1000n)).rejects.toThrow('餘額已變更')
  })

  it('保留超過 20 筆紀錄，原子刪除人物及其交易', async () => {
    const person = await createPerson('小美', null, 10)
    const other = await createPerson('其他人物', null, 30)
    await Promise.all(Array.from({ length: 21 }, (_, index) => addEntry(person.id, '紀錄' + index, 20)))
    await editPerson(person.id, '小美（已改名）', null)
    const ledger = await loadLedger()
    expect(ledger.people.find(row => row.id === person.id)?.name).toBe('小美（已改名）')
    const records = sortedEntries(ledger.entries.filter(row => row.personId === person.id))
    expect(records.slice(0, 20)).toHaveLength(20)
    expect(records).toHaveLength(22)
    await deletePerson(person.id)
    await expect(addEntry(person.id, '孤立交易', 20)).rejects.toThrow()
    const deleted = await loadLedger()
    expect(deleted.people.map(row => row.id)).toEqual([other.id])
    expect(deleted.entries.map(row => row.personId)).toEqual([other.id])
  })

  it('金額與名稱驗證失敗時維持原資料', async () => {
    const person = await createPerson('小明', null, Number.MAX_SAFE_INTEGER)
    await expect(addEntry(person.id, '溢位', 1)).rejects.toThrow('超出')
    await expect(addEntry(person.id, '空', 0)).rejects.toThrow()
    await expect(createPerson(' ', null, 0)).rejects.toThrow()
    expect((await loadLedger()).entries).toHaveLength(1)
  })

  it('匯入儲存失敗時回滾所有物件儲存區', async () => {
    const person = await createPerson('原本人', null, 25)
    await saveTheme('dark')
    const before = await loadLedger()
    await expect(restoreLedger({ people: [person, person], entries: [], theme: 'light' })).rejects.toThrow()
    expect(await loadLedger()).toEqual(before)
  })
})
