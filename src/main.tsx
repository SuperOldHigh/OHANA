import { createRoot } from 'react-dom/client'
import './styles.css'
import App from './App'

const viewport = window.visualViewport
function setVisibleHeight() {
  if (!viewport) return
  const root = document.documentElement
  const top = Math.max(0, viewport.offsetTop)
  const bottom = Math.max(0, root.clientHeight - top - viewport.height)
  root.style.setProperty('--visible-height', Math.max(0, viewport.height - 26) + 'px')
  root.style.setProperty('--visible-top', top + 'px')
  root.style.setProperty('--visible-bottom', bottom + 'px')
}
viewport?.addEventListener('resize', setVisibleHeight)
viewport?.addEventListener('scroll', setVisibleHeight)
setVisibleHeight()

createRoot(document.getElementById('root')!).render(<App />)
