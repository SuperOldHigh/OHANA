import { createContext, useContext, useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'
import { ArrowDownLeft, ArrowUpRight, ChevronRight, Handshake, Plus, Settings, ShieldCheck, UsersRound, Wallet, X } from 'lucide-react'
import { amountColor, amountLabel, overview, relationship } from './model'
import type { Entry, Person } from './model'

export const WriteError = createContext('')

export const mark = import.meta.env.BASE_URL + 'icon-192.png'

export function Brand() {
  return <div className="brand"><img src={mark} alt="" width="44" height="44" /><div><span>OHANA</span><small>歐哈哪</small></div></div>
}

export function Avatar({ person, large = false }: { person: Pick<Person, 'name' | 'avatar'>; large?: boolean }) {
  const initial = Array.from(person.name.trim())[0]
  return <span className={'avatar' + (large ? ' large' : '')} data-tone={(initial?.codePointAt(0) ?? 0) % 4} aria-hidden="true">
    {person.avatar ? <img src={person.avatar} alt="" /> : initial || <UsersRound size={26} />}
  </span>
}

export function Dialog({ title, children, close, busy = false, description }: {
  title: string; children: ReactNode; close: () => void; busy?: boolean; description?: string
}) {
  const error = useContext(WriteError)
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descriptionId = useId()
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return <dialog ref={ref} aria-labelledby={titleId} aria-describedby={description ? descriptionId : undefined}
    onCancel={event => { event.preventDefault(); if (!busy) close() }}>
    <header className="dialog-head"><h2 id={titleId}>{title}</h2><button type="button" className="icon-button" onClick={close} disabled={busy} aria-label="關閉"><X size={21} /></button></header>
    {description && <p className="muted dialog-description" id={descriptionId}>{description}</p>}
    {error && <p className="field-error" role="alert">{error}</p>}
    {children}
  </dialog>
}

export function AmountField({ value, setValue, optional = false }: {
  value: string; setValue: (value: string) => void; optional?: boolean
}) {
  const input = useRef<HTMLInputElement>(null)
  const id = useId()
  const negative = /^[-−]/.test(value.trim())
  function setSign(nextNegative: boolean) {
    const magnitude = value.trim().replace(/^[+−-]/, '')
    setValue(nextNegative ? '-' + magnitude : magnitude)
    input.current?.focus()
  }
  return <div className="field">
    <label htmlFor={id}>{optional ? '初始金額' : '金額'} {optional && <span className="optional">選填</span>}</label>
    <div className="money-field">
      <div className="sign-control" role="group" aria-label="金額正負方向">
        <button aria-label="正數" aria-pressed={!negative} type="button" onClick={() => setSign(false)}>+</button>
        <button aria-label="負數" aria-pressed={negative} type="button" onClick={() => setSign(true)}>−</button>
      </div>
      <span aria-hidden="true">NT$</span>
      <input id={id} ref={input} type="text" inputMode="decimal" placeholder="0" maxLength={32} value={value}
        autoComplete="off" required={!optional} aria-describedby={id + '-hint'} onChange={event => setValue(event.target.value)} />
    </div>
    <small id={id + '-hint'}>正數增加應收，負數增加應付或減少應收。</small>
  </div>
}

export function Summary({ byPerson }: { byPerson: Map<string, bigint> }) {
  const amounts = overview(byPerson)
  return <section className="summary" aria-label="金額總覽">
    <span className="summary-art" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /><i /></span>
    <div className="summary-label"><Wallet size={17} /> 目前淨餘額</div>
    <div data-testid="net" className="net-amount">{amountLabel(amounts.net)}</div>
    <div className="summary-divider" />
    <div className="summary-split">
      <div><span className="summary-mini incoming"><ArrowDownLeft size={17} /></span><div><span>總應收</span><strong data-testid="receivable">{amountLabel(amounts.receivable)}</strong></div></div>
      <div><span className="summary-mini outgoing"><ArrowUpRight size={17} /></span><div><span>總應付</span><strong data-testid="payable">{amountLabel(amounts.payable)}</strong></div></div>
    </div>
  </section>
}

export function Home({ people, byPerson, add, open, settings }: {
  people: Person[]; byPerson: Map<string, bigint>; add: () => void; open: (id: string) => void; settings: () => void
}) {
  return <>
    <header className="page-head home-head">
      <div><span className="wordmark">OHANA</span><h1>歐哈哪</h1><p>把每一筆金錢往來記清楚。</p></div>
      <div className="home-actions"><button className="icon-button mobile-settings" aria-label="設定" onClick={settings}><Settings size={21} /></button>
        <button className="button primary" onClick={add}><Plus size={19} />新增人物</button></div>
    </header>
    <Summary byPerson={byPerson} />
    <section className="people-section" aria-labelledby="people-title">
      <div className="section-head"><div className="section-title"><span className="section-icon"><UsersRound size={19} /></span><h2 id="people-title">往來人物</h2><span className="count">{people.length} 人</span></div></div>
      {people.length ? <ul className="people-list">{people.map(person => {
        const balance = byPerson.get(person.id) ?? 0n
        return <li key={person.id}><button className="person-row" onClick={() => open(person.id)}>
          <Avatar person={person} /><span className="row-text"><strong>{person.name}</strong><small>{relationship(balance)}</small></span>
          <strong className={'row-amount ' + amountColor(balance)}>{amountLabel(balance, true)}</strong>
          <ChevronRight className="chevron" size={17} />
        </button></li>
      })}</ul> : <div className="empty-people">
        <div className="empty-illustration" aria-hidden="true"><span className="orbit" /><span className="tile"><Handshake size={37} strokeWidth={1.5} /></span><span className="spark spark-one">✦</span><span className="spark spark-two">✦</span><i /></div>
        <h3>還沒有往來人物</h3><p>新增一位朋友或家人，開始記下你們的第一筆往來。</p>
        <button className="button secondary" onClick={add}><Plus size={17} />新增第一位人物</button>
      </div>}
    </section>
    <div className="privacy-note"><ShieldCheck size={15} /> 帳目與照片僅儲存在這部裝置</div>
  </>
}

const dateTime = new Intl.DateTimeFormat('zh-TW', { dateStyle: 'medium', timeStyle: 'short' })

export function EntryList({ records, open }: { records: Entry[]; open: (entry: Entry) => void }) {
  if (!records.length) return <div className="empty-history"><Wallet size={24} /><p>目前沒有交易紀錄</p></div>
  return <ul className="entry-list">{records.map(record => {
    const cents = BigInt(record.amountInCents)
    const Icon = cents > 0n ? ArrowDownLeft : ArrowUpRight
    return <li key={record.id}><button className="entry-row" onClick={() => open(record)}>
      <span className={'entry-icon ' + amountColor(cents)}><Icon size={20} /></span>
      <span className="row-text"><strong>{record.title}</strong><time dateTime={record.createdAt}>{dateTime.format(new Date(record.createdAt))}</time></span>
      <strong className={'row-amount ' + amountColor(cents)}>{amountLabel(cents, true)}</strong><ChevronRight className="chevron" size={16} />
    </button></li>
  })}</ul>
}
