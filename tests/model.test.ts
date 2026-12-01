import { describe, expect, it } from 'vitest'
import { amountInput, amountLabel, overview, readAmount } from '../src/model'

describe('整數金額', () => {
  it('正確處理正負、小數與選填金額', () => {
    expect(readAmount(' 500 ')).toBe(50000)
    expect(readAmount('−.50')).toBe(-50)
    expect(readAmount('+150.4')).toBe(15040)
    expect(readAmount('', true)).toBe(0)
    expect(readAmount('-0', true)).toBe(0)
    expect(readAmount('0.1') + readAmount('0.2')).toBe(30)
  })
  it.each(['', ' ', '-', '0', '0.000', '1e5', '1,001', 'Infinity', '0.101', '90071992547409.92', '1'.repeat(33)])('拒絕無效或超出範圍的金額 %j', raw => {
    expect(() => readAmount(raw)).toThrow()
  })
  it('精確顯示安全整數上限，以及超出安全整數的總覽加總', () => {
    const maximum = Number.MAX_SAFE_INTEGER
    expect(readAmount(amountInput(maximum))).toBe(maximum)
    expect(amountLabel(maximum)).toBe('NT$ 90,071,992,547,409.91')
    expect(amountLabel(BigInt(maximum) * 2n)).toBe('NT$ 180,143,985,094,819.82')
    expect(amountLabel(-1n, true)).toBe('−NT$ 0.01')
    expect(amountLabel(15000n, true)).toBe('+NT$ 150')
  })
  it('加總各人物的實際應收、應付與淨額', () => {
    expect(overview(new Map([['a', 125000n], ['b', -35000n], ['c', 62000n], ['d', 0n]]))).toEqual({
      receivable: 187000n, payable: 35000n, net: 152000n,
    })
  })
})
