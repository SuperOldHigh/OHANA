import { useRef, useState } from 'react'
import { CircleHelp, Download, HardDrive, Monitor, Moon, Share, ShieldCheck, Smartphone, Sun, Upload } from 'lucide-react'
import { backupFilename, parseBackup, serializeBackup } from './backup'
import { loadLedger, restoreLedger, saveTheme } from './db'
import { errorMessage } from './forms'
import type { Write } from './forms'
import { VERSION } from './model'
import type { Ledger, Theme } from './model'
import { loadImage } from './photos'
import { Dialog } from './ui'

const themes = [
  { value: 'system', label: '跟隨系統', Icon: Monitor },
  { value: 'light', label: '淺色模式', Icon: Sun },
  { value: 'dark', label: '深色模式', Icon: Moon },
] as const

export type OfflineStatus = 'ready' | 'update' | 'error' | null
export type StorageState = 'pending' | 'granted' | 'standard'

export function SettingsPage({ theme, write, busy, storage, offline }: { theme: Theme; write: Write; busy: boolean; storage: StorageState; offline: OfflineStatus }) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [panel, setPanel] = useState<'install' | 'about' | null>(null)
  const [incoming, setIncoming] = useState<Ledger | null>(null)
  const [outgoing, setOutgoing] = useState<File | null>(null)
  const [fileBusy, setFileBusy] = useState(false)
  const [error, setError] = useState('')

  async function importFile(file: File) {
    setError('')
    setFileBusy(true)
    try {
      if (file.size > 100 * 1024 * 1024) throw new Error('備份檔案超過 100 MB，無法在此裝置匯入。')
      const ledger = parseBackup(await file.text())
      for (const person of ledger.people) {
        if (!person.avatar) continue
        const image = await loadImage(person.avatar)
        if (image.naturalWidth > 320 || image.naturalHeight > 320) throw new Error('備份包含尺寸不符合規格的照片。')
      }
      setIncoming(ledger)
    } catch (problem) { setError(errorMessage(problem)) }
    finally { setFileBusy(false) }
  }

  async function prepareExport() {
    setError('')
    setFileBusy(true)
    try {
      const ledger = await loadLedger()
      const file = new File([serializeBackup(ledger)], backupFilename(), { type: 'application/json' })
      setOutgoing(file)
    } catch (problem) { setError(errorMessage(problem)) }
    finally { setFileBusy(false) }
  }

  function download(file: File) {
    const url = URL.createObjectURL(file)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = file.name
    document.body.append(anchor)
    anchor.click()
    anchor.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }

  let canShare = false
  try { canShare = Boolean(outgoing && navigator.canShare?.({ files: [outgoing] })) } catch { /* Download is available. */ }

  return <>
    <header className="page-head subpage-head"><div><span className="wordmark">OHANA</span><h1>設定</h1><p>管理外觀、本機資料與備份。</p></div></header>
    <section className="settings-card"><h2><Sun size={19} />外觀設定</h2>
      <div className="theme-options" role="group" aria-label="外觀設定">{themes.map(({ value, label, Icon }) => (
        <button key={value} type="button" aria-pressed={theme === value} disabled={busy}
          onClick={() => { if (theme !== value) void write(() => saveTheme(value), '已更新外觀設定') }}><Icon size={21} />{label}</button>
      ))}</div>
    </section>
    <section className="settings-card"><h2><HardDrive size={19} />資料與備份</h2>
      <p>{offline === 'ready' || offline === 'update' ? '離線功能已就緒。' : '此頁面尚未完成離線快取。'}</p>
      <p>{storage === 'granted' ? '此裝置已啟用持久化儲存。清除網站資料仍會刪除帳目。' :
        storage === 'standard' ? '目前使用一般瀏覽器儲存。建議定期備份，尤其在更換裝置或清除網站資料前。' :
        '建議定期備份，尤其在更換裝置或清除網站資料前。'}</p>
      <div className="settings-actions">
        <button className="button secondary" disabled={busy || fileBusy} onClick={() => void prepareExport()}><Download size={18} />匯出備份</button>
        <button className="button secondary" disabled={busy || fileBusy} onClick={() => { setError(''); fileInput.current?.click() }}><Upload size={18} />匯入備份</button>
        <input hidden type="file" ref={fileInput} accept=".json,application/json" aria-label="備份檔案" onChange={event => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) void importFile(file)
        }} />
      </div>
      {fileBusy && <p role="status">正在處理備份…</p>}
      {error && <p className="field-error" role="alert">{error}</p>}
    </section>
    <section className="settings-card"><h2><CircleHelp size={19} />說明與關於</h2>
      <div className="settings-actions">
        <button className="button secondary" onClick={() => setPanel('install')}><Smartphone size={18} />iPhone 安裝說明</button>
        <button className="button secondary" onClick={() => setPanel('about')}><ShieldCheck size={18} />關於歐哈哪</button>
      </div>
      <p>版本 {VERSION}</p>
    </section>
    {incoming && <Dialog title="還原備份" description={'將匯入 ' + incoming.people.length + ' 位人物與 ' + incoming.entries.length + ' 筆交易。此操作會取代現有的全部人物、照片、交易與外觀設定。建議先匯出現有資料。'}
      close={() => setIncoming(null)} busy={busy}>
      <div className="dialog-actions"><button className="button secondary" onClick={() => setIncoming(null)} disabled={busy}>取消</button>
        <button className="button danger" disabled={busy} onClick={() => void write(() => restoreLedger(incoming), '已還原備份', () => setIncoming(null))}>確認取代</button></div>
    </Dialog>}
    {outgoing && <Dialog title="匯出備份" description="備份包含所有帳目及大頭貼，請妥善保管。iPhone 可在分享選單選擇「儲存到檔案」。" close={() => { setOutgoing(null); setError('') }}>
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="dialog-actions">
        {canShare && <button className="button secondary" onClick={() => {
          void navigator.share({ files: [outgoing] }).catch((problem: unknown) => {
            if (!(problem instanceof DOMException && problem.name === 'AbortError')) setError('分享失敗，請使用下載 JSON。')
          })
        }}><Share size={18} />分享檔案</button>}
        <button className="button primary" onClick={() => download(outgoing)}><Download size={18} />下載 JSON</button>
      </div>
    </Dialog>}
    {panel === 'install' && <Dialog title="在 iPhone 安裝歐哈哪" close={() => setPanel(null)}>
      <ol className="instructions"><li>使用 Safari 開啟歐哈哪的 HTTPS 網址。</li><li>點選「分享」，再選擇「加入主畫面」。</li><li>若看見「以網頁 App 開啟」，請啟用，然後點選「加入」。</li><li>由主畫面開啟歐哈哪，首次成功完成快取後即可離線使用。</li></ol>
      <p className="muted">若 Safari 和主畫面 App 顯示不同的帳目，請在原先使用的位置匯出備份，再於主畫面 App 還原。</p>
    </Dialog>}
    {panel === 'about' && <Dialog title="關於歐哈哪" close={() => setPanel(null)}>
      <p>歐哈哪 OHANA {VERSION}，用來記錄朋友與家人之間的代墊、借款及還款。</p>
      <p className="muted">帳目與照片存放於這部裝置的 IndexedDB。清除網站資料或更換裝置前，請先匯出備份。</p>
    </Dialog>}
  </>
}
