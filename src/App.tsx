import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, CheckCircle2, Ellipsis, LayoutGrid, Pencil, Settings, ShieldCheck, Trash2, Wallet } from 'lucide-react'
import { deleteEntry, deletePerson, loadLedger, settle } from './db'
import { EntryForm, errorMessage, PersonForm } from './forms'
import type { Write } from './forms'
import { amountColor, amountLabel, balances, emptyLedger, relationship, sortedEntries, VERSION } from './model'
import type { Entry, Person } from './model'
import { SettingsPage } from './settings'
import type { OfflineStatus, StorageState } from './settings'
import { Avatar, Brand, Dialog, EntryList, Home, WriteError } from './ui'

type Overlay =
  | { type: 'new' }
  | { type: 'person'; person: Person }
  | { type: 'entry'; entry: Entry }
  | { type: 'delete-entry'; entry: Entry }
  | { type: 'delete-person'; person: Person; balance: bigint }
  | { type: 'settle'; person: Person; balance: bigint }

function getRoute() {
  return location.hash.slice(1) || '/'
}

export default function App() {
  const [route, setRoute] = useState(getRoute)
  const [ledger, setLedger] = useState(emptyLedger)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [overlay, setOverlay] = useState<Overlay | null>(null)
  const [busy, setBusy] = useState(false)
  const guard = useRef(false)
  const channel = useRef<BroadcastChannel | null>(null)
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null)
  const [storage, setStorage] = useState<StorageState>('pending')
  const [sw, setSw] = useState<OfflineStatus>(null)
  const [menu, setMenu] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  async function refresh() {
    try {
      setLedger(await loadLedger())
      setState('ready')
    } catch {
      setState('failed')
    }
  }

  useEffect(() => {
    void refresh()
    const onFocus = () => { if (!guard.current) void refresh() }
    window.addEventListener('focus', onFocus)
    const onRoute = () => {
      setRoute(getRoute())
      setOverlay(null)
      setMenu(false)
      setMessage(null)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onRoute)
    if ('BroadcastChannel' in window) {
      channel.current = new BroadcastChannel('ohana-ledger')
      channel.current.onmessage = onFocus
    }
    return () => {
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('hashchange', onRoute)
      channel.current?.close()
    }
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = ledger.theme
    const preference = matchMedia('(prefers-color-scheme: dark)')
    function setThemeColor() {
      const dark = ledger.theme === 'dark' || (ledger.theme === 'system' && preference.matches)
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#111815' : '#f7f8f3')
    }
    setThemeColor()
    preference.addEventListener('change', setThemeColor)
    return () => preference.removeEventListener('change', setThemeColor)
  }, [ledger.theme])

  useEffect(() => {
    if (!message || message.error) return
    const timer = window.setTimeout(() => setMessage(null), 3200)
    return () => window.clearTimeout(timer)
  }, [message])

  useEffect(() => {
    if (!menu) return
    function outside(event: PointerEvent) {
      if (!menuRef.current?.contains(event.target as Node)) setMenu(false)
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMenu(false)
        menuRef.current?.querySelector('button')?.focus()
      }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [menu])

  useEffect(() => {
    if (state !== 'ready') return
    let active = true
    async function requestPersistence() {
      let granted = false
      try { granted = Boolean(await navigator.storage?.persisted?.() || await navigator.storage?.persist?.()) } catch { /* Standard storage remains. */ }
      if (active) setStorage(granted ? 'granted' : 'standard')
    }
    void requestPersistence()
    return () => { active = false }
  }, [state])

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
    const workers = navigator.serviceWorker
    let active = true
    void workers.register(import.meta.env.BASE_URL + 'sw.js').then(registration => {
      if (!active) return
      if (registration.waiting && workers.controller) setSw('update')
      registration.addEventListener('updatefound', () => {
        const installing = registration.installing
        installing?.addEventListener('statechange', () => {
          if (!active) return
          if (installing.state === 'installed' && workers.controller) setSw('update')
          if (installing.state === 'redundant' && !workers.controller) setSw('error')
        })
      })
      return workers.ready.then(() => { if (active) setSw(value => value ?? 'ready') })
    }).catch(() => { if (active) setSw('error') })
    return () => { active = false }
  }, [])

  const write: Write = async (operation, success, onCommit) => {
    if (guard.current) return false
    guard.current = true
    setBusy(true)
    setMessage(null)
    try {
      await operation()
      onCommit?.()
      setMessage({ text: success, error: false })
      channel.current?.postMessage('saved')
      await refresh()
      return true
    } catch (error) {
      setMessage({ text: errorMessage(error), error: true })
      await refresh()
      return false
    } finally {
      guard.current = false
      setBusy(false)
    }
  }

  function go(path: string) {
    setOverlay(null)
    setMessage(null)
    if (getRoute() !== path) {
      history.pushState(null, '', '#' + path)
      setRoute(path)
      window.scrollTo(0, 0)
    }
  }

  function show(next: Overlay | null) {
    setMessage(null)
    setMenu(false)
    setOverlay(next)
  }

  const amounts = useMemo(() => balances(ledger.entries), [ledger.entries])
  const people = useMemo(() => [...ledger.people].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.name.localeCompare(b.name, 'zh-TW')), [ledger.people])
  const match = /^\/people\/([a-zA-Z0-9_-]+)(\/history)?$/.exec(route)
  const person = match && people.find(item => item.id === match[1])
  const all = Boolean(match?.[2])
  const records = useMemo(() => person ? sortedEntries(ledger.entries.filter(entry => entry.personId === person.id)) : [], [person, ledger.entries])
  const balance = person ? amounts.get(person.id) ?? 0n : 0n
  const settings = route === '/settings'
  const appHome = () => go('/')
  const appSettings = () => go('/settings')
  const close = () => show(null)

  return <WriteError.Provider value={message?.error ? message.text : ''}>
    <div className="shell">
      <aside className="sidebar">
        <button className="brand-link" type="button" onClick={appHome} aria-label="歐哈哪首頁"><Brand /></button>
        <nav aria-label="主選單">
          <button className={!settings ? 'active' : ''} onClick={appHome} aria-current={!settings ? 'page' : undefined}><LayoutGrid size={20} />總覽</button>
          <button className={settings ? 'active' : ''} onClick={appSettings} aria-current={settings ? 'page' : undefined}><Settings size={20} />設定</button>
        </nav>
        <div className="side-foot"><div className="side-private"><ShieldCheck size={18} /><span>本機儲存</span></div><span>OHANA · v{VERSION}</span></div>
      </aside>
      <main className={'main ' + (person ? 'person-page' : '')}>
        {sw === 'update' && <div className="notice" role="status">新版本已就緒。關閉所有歐哈哪視窗後重新開啟，即可使用新版。</div>}
        {sw === 'error' && <div className="notice" role="status">離線快取尚未完成。請連線後重新開啟歐哈哪。</div>}
        {state === 'loading' && <p className="notice" role="status">正在讀取本機資料…</p>}
        {state === 'failed' && <div className="notice" role="alert">無法讀取本機資料。請確認瀏覽器允許網站存取儲存空間。
          <button className="button secondary" onClick={() => { setState('loading'); void refresh() }}>重試</button></div>}
        {state === 'ready' && (settings ? <>
          <button className="back text-button" onClick={appHome}><ArrowLeft size={19} />返回總覽</button>
          <SettingsPage theme={ledger.theme} write={write} busy={busy} storage={storage} offline={sw} />
        </> : person ? <>
          <header className="detail-nav">
            <button className="back text-button" onClick={() => go(all ? '/people/' + person.id : '/')}><ArrowLeft size={19} />{all ? '返回人物' : '返回總覽'}</button>
            {!all && <div className="menu-wrap" ref={menuRef}>
              <button className="icon-button" aria-label="更多功能" aria-expanded={menu} onClick={() => setMenu(value => !value)}><Ellipsis size={23} /></button>
              {menu && <div className="menu">
                <button onClick={() => show({ type: 'person', person })}><Pencil size={17} />編輯人物</button>
                <button className="danger-text" onClick={() => show({ type: 'delete-person', person, balance })}><Trash2 size={17} />刪除人物</button>
              </div>}
            </div>}
          </header>
          {all ? <section aria-label="全部交易">
            <header className="page-head subpage-head"><div><span className="wordmark">交易紀錄</span><h1>{person.name}</h1><p>全部 {records.length} 筆交易</p></div></header>
            <EntryList records={records} open={entry => show({ type: 'entry', entry })} />
          </section> : <>
            <section className="profile-card">
              <div className="profile-person"><Avatar person={person} large /><h1>{person.name}</h1></div>
              <div className="profile-balance">
                <span className="muted">{relationship(balance)}</span>
                <strong data-testid="person-balance" className={amountColor(balance)}>{amountLabel(balance, true)}</strong>
                <button className="button secondary" disabled={!balance || busy} onClick={() => show({ type: 'settle', person, balance })}><CheckCircle2 size={17} />結清欠款</button>
              </div>
            </section>
            <div className="detail-grid">
              <section className="transaction-card"><h2><Wallet size={19} />新增交易</h2>
                <EntryForm key={person.id} personId={person.id} write={write} busy={busy} />
              </section>
              <section className="history-card">
                <div className="section-head"><div><h2>近期交易</h2><p>最近 {Math.min(20, records.length)} 筆</p></div>
                  <button className="text-button view-all" onClick={() => go('/people/' + person.id + '/history')}>查看全部<ArrowRight size={16} /></button></div>
                <EntryList records={records.slice(0, 20)} open={entry => show({ type: 'entry', entry })} />
              </section>
            </div>
          </>}
        </> : route !== '/' ? <div className="notice"><p>找不到這個頁面或人物。</p><button className="button secondary" onClick={appHome}>返回總覽</button></div>
          : <Home people={people} byPerson={amounts} add={() => show({ type: 'new' })} open={id => go('/people/' + id)} settings={appSettings} />)}
      </main>
      {message && <div className={'toast' + (message.error ? ' error' : '')} role={message.error ? 'alert' : 'status'}>
        {!message.error && <CheckCircle2 size={19} />}{message.text}{message.error && <button onClick={() => setMessage(null)} type="button" aria-label="關閉錯誤">×</button>}
      </div>}
    </div>
    {overlay?.type === 'new' && <PersonForm write={write} busy={busy} close={close} />}
    {overlay?.type === 'person' && <PersonForm person={overlay.person} write={write} busy={busy} close={close} />}
    {overlay?.type === 'entry' && <Dialog title="編輯交易" close={close} busy={busy}>
      <EntryForm personId={overlay.entry.personId} entry={overlay.entry} write={write} busy={busy} close={close}
        remove={() => show({ type: 'delete-entry', entry: overlay.entry })} />
    </Dialog>}
    {overlay?.type === 'delete-entry' && <Dialog title="刪除交易" close={close} busy={busy}
      description={'確定刪除「' + overlay.entry.title + '」？刪除後會重新計算餘額，此操作無法直接復原。'}>
      <div className="dialog-actions"><button className="button secondary" disabled={busy} onClick={() => show({ type: 'entry', entry: overlay.entry })}>取消</button>
        <button className="button danger" disabled={busy} onClick={() => void write(() => deleteEntry(overlay.entry.id), '已刪除交易', close)}>確認刪除</button></div>
    </Dialog>}
    {overlay?.type === 'delete-person' && <Dialog title="刪除人物" close={close} busy={busy}
      description={'刪除「' + overlay.person.name + '」也會刪除這位人物的所有交易紀錄。此操作無法直接復原。'}>
      {overlay.balance !== 0n && <p className="field-error">此人物仍有未結清金額 {amountLabel(overlay.balance, true)}（{relationship(overlay.balance)}）。</p>}
      <div className="dialog-actions"><button className="button secondary" disabled={busy} onClick={close}>取消</button>
        <button className="button danger" disabled={busy} onClick={() => void write(() => deletePerson(overlay.person.id), '已刪除人物與交易', appHome)}>確認刪除</button></div>
    </Dialog>}
    {overlay?.type === 'settle' && <Dialog title="結清欠款" close={close} busy={busy}
      description={relationship(overlay.balance) + ' ' + amountLabel(overlay.balance < 0n ? -overlay.balance : overlay.balance) +
        '。確認後會新增一筆 ' + amountLabel(-overlay.balance, true) + ' 的結清交易，餘額將變為 NT$ 0。'}>
      <div className="dialog-actions"><button className="button secondary" disabled={busy} onClick={close}>取消</button>
        <button className="button primary" disabled={busy} onClick={() => void write(async () => {
          if (!await settle(overlay.person.id, overlay.balance)) throw new Error('目前餘額已結清。')
        }, '已結清欠款', close)}>確認結清</button></div>
    </Dialog>}
  </WriteError.Provider>
}
