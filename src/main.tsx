import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import Root from './Root'
import { afterUserChange } from './backup/reminder'
import { updateBackupState } from './backup/state'
import { openGardenStore } from './db/store'
import { watchForInstall } from './pwa/install'
import { setTrustedTypesPolicy } from './pwa/trustedTypes'
import { registerServiceWorker } from './pwa/update'
import { syncing, syncNow } from './sync/service'
import { readSyncState } from './sync/state'
import { startSyncTriggers } from './sync/triggers'
import { startErrorReporting } from './telemetry/errorReporting'
import '@fontsource-variable/inter'
import './index.css'

// Before anything that touches a Trusted Types sink, the service worker's registration included.
setTrustedTypesPolicy()
watchForInstall()
registerServiceWorker()
// Only if this device opted in (Settings), and only in a build made with a DSN.
void startErrorReporting()

// Opened once, outside React, so StrictMode's double mount cannot open it twice.
const opening = openGardenStore({
  onUserChange: now => updateBackupState(state => afterUserChange(state, now)),
  // A deletion the Drive has not been told of yet is kept when old tombstones are cleared (issue #84).
  lastSyncAt: () => readSyncState().lastSyncedAt,
})
// Root reports a failure. This stops the browser calling it unhandled before Root has mounted.
opening.catch(() => {})
// Drive sync runs only while the app is open (issue #84): on open, after edits, on return and when back online.
void opening.then(store =>
  startSyncTriggers({ run: () => void syncNow(store), busy: () => syncing.get(), subscribe: store.subscribe }),
)

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <Root opening={opening} />
    </BrowserRouter>
  </React.StrictMode>,
)
