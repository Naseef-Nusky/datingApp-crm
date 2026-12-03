import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import { applyCrmApiTarget } from './crmApiTarget.js'

// common → website DB (5001); mobile → mobile backend DB (5002). CRM Settings can switch.
applyCrmApiTarget()

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
