import { useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Camera, Check, Plus, Trash2 } from 'lucide-react'
import { addEntry, createPerson, editEntry, editPerson } from './db'
import { amountInput, MAX_NAME, MAX_TITLE, readAmount } from './model'
import type { Entry, Person } from './model'
import { compressPhoto } from './photos'
import { AmountField, Avatar, Dialog } from './ui'

export type Write = (operation: () => Promise<unknown>, success: string, onCommit?: () => void) => Promise<boolean>
export const errorMessage = (error: unknown) => error instanceof DOMException
  ? '本機儲存作業失敗，請確認裝置有足夠的儲存空間後重試。'
  : error instanceof Error ? error.message : '發生錯誤，請稍後再試。'

export function PersonForm({ person, write, busy, close }: { person?: Person; write: Write; busy: boolean; close: () => void }) {
  const [name, setName] = useState(person?.name ?? '')
  const [amount, setAmount] = useState('')
  const [avatar, setAvatar] = useState(person?.avatar ?? null)
  const [processing, setProcessing] = useState(false)
  const [error, setError] = useState('')
  const picker = useRef<HTMLInputElement>(null)
  const nameId = useId()

  async function submit(event: FormEvent) {
    event.preventDefault()
    await write(() => person ? editPerson(person.id, name, avatar) : createPerson(name, avatar, readAmount(amount, true)),
      person ? '已更新人物資料' : '已新增人物', close)
  }
  return <Dialog title={person ? '編輯人物' : '新增人物'} close={close} busy={busy || processing}>
    <form onSubmit={submit} className="form">
      <div className="photo-picker">
        <button type="button" className="photo-button" aria-label="選擇大頭貼" disabled={processing || busy} onClick={() => picker.current?.click()}>
          <Avatar person={{ name, avatar }} large /><span><Camera size={15} /></span>
        </button>
        <input hidden ref={picker} type="file" accept="image/*" aria-label="大頭貼檔案" onChange={async event => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (!file) return
          setProcessing(true)
          setError('')
          try { setAvatar(await compressPhoto(file)) } catch (problem) { setError(errorMessage(problem)) }
          finally { setProcessing(false) }
        }} />
        <small>{processing ? '正在處理照片…' : '大頭貼（選填）'}</small>
        {avatar && <button type="button" className="text-button danger-text" onClick={() => setAvatar(null)} disabled={busy || processing}>移除照片</button>}
        {error && <p className="field-error" role="alert">{error}</p>}
      </div>
      <div className="field"><label htmlFor={nameId}>姓名</label>
        <input id={nameId} required maxLength={MAX_NAME} value={name} onChange={event => setName(event.target.value)} placeholder="輸入姓名" autoComplete="off" /></div>
      {!person && <AmountField value={amount} setValue={setAmount} optional />}
      <div className="dialog-actions">
        <button type="button" className="button secondary" onClick={close} disabled={busy || processing}>取消</button>
        <button className="button primary" disabled={busy || processing}>{person ? '儲存變更' : '新增人物'}</button>
      </div>
    </form>
  </Dialog>
}

export function EntryForm({ personId, entry, write, busy, close, remove }: {
  personId: string; entry?: Entry; write: Write; busy: boolean; close?: () => void; remove?: () => void
}) {
  const [title, setTitle] = useState(entry?.title ?? '')
  const [amount, setAmount] = useState(entry ? amountInput(entry.amountInCents) : '')
  const titleId = useId()

  async function submit(event: FormEvent) {
    event.preventDefault()
    await write(() => entry ? editEntry(entry.id, title, readAmount(amount)) : addEntry(personId, title, readAmount(amount)),
      entry ? '已更新交易紀錄' : '已新增交易紀錄', () => {
        if (close) close()
        else { setTitle(''); setAmount('') }
      })
  }
  return <form className={'form ' + (entry ? '' : 'entry-form')} onSubmit={submit}>
    <div className="field"><label htmlFor={titleId}>項目名稱</label>
      <input id={titleId} value={title} onChange={event => setTitle(event.target.value)} maxLength={MAX_TITLE} required placeholder="例如：晚餐代墊" autoComplete="off" /></div>
    <AmountField value={amount} setValue={setAmount} />
    <div className="dialog-actions">
      {remove && <button type="button" className="button danger-outline" onClick={remove} disabled={busy}><Trash2 size={17} />刪除交易</button>}
      <button className="button primary" disabled={busy}>{entry ? <Check size={17} /> : <Plus size={18} />}{entry ? '儲存變更' : '新增紀錄'}</button>
    </div>
  </form>
}
