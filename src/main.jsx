import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import { ensureCrmApiTargetHealthy } from './crmApiTarget.js'

async function boot() {
  // Keep the saved CRM DB target so a saved switch still points at that DB after reload.
  await ensureCrmApiTargetHealthy()

  ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  )
}

boot()
