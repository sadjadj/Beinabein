import React from 'react'
import ReactDOM from 'react-dom/client'
import App from '@/App.jsx'
import '@/index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <App />
)

// After a deploy, an open tab may ask for a page file the old build named; reload to get the new one.
window.addEventListener('vite:preloadError', () => window.location.reload())

// An empty time field would open the browser's picker at the current minute (e.g. 16:33).
// On the first click, start it at the current hour on :00 instead. Goes through React's
// onChange like typing does, so every form's state stays in step.
const setInputValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
document.addEventListener('pointerdown', (e) => {
  const el = e.target
  if (!(el instanceof HTMLInputElement) || el.type !== 'time' || el.value || el.disabled || el.readOnly) return
  setInputValue.call(el, `${String(new Date().getHours()).padStart(2, '0')}:00`)
  el.dispatchEvent(new Event('input', { bubbles: true }))
}, true)
