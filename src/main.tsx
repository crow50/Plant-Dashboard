import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import Root from './Root'
import { afterUserChange } from './backup/reminder'
import { updateBackupState } from './backup/state'
import { openGardenStore } from './db/store'
import { watchForInstall } from './pwa/install'
import { registerServiceWorker } from './pwa/update'
import '@fontsource-variable/inter'
import './index.css'

watchForInstall()
registerServiceWorker()

// Opened once, outside React, so StrictMode's double mount cannot open it twice.
const opening = openGardenStore({
  onUserChange: now => updateBackupState(state => afterUserChange(state, now)),
})
// Root reports a failure. This stops the browser calling it unhandled before Root has mounted.
opening.catch(() => {})

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <Root opening={opening} />
    </BrowserRouter>
  </React.StrictMode>,
)
