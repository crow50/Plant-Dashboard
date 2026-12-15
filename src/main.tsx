import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import Root from './Root'
import { openGardenStore } from './db/store'
import './index.css'

// Opened once, outside React, so StrictMode's double mount cannot open it twice.
const opening = openGardenStore()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <Root opening={opening} />
    </BrowserRouter>
  </React.StrictMode>,
)
