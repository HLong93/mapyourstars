'use client'
import {useRef, useState} from 'react'
import {useBilling} from '../billing'
import './account-nav.css'

export function AccountNav() {
  const {account,grants,credits} = useBilling()
  const panel = useRef<HTMLDialogElement>(null)
  const [error,setError] = useState(false)
  const [busy,setBusy] = useState(false)
  async function signOut(){
    setBusy(true)
    try {
      const response = await fetch('/api/pay/logout',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})
      if (!response.ok) throw Error()
      location.reload()
    } catch {
      setBusy(false)
      setError(true)
    }
  }
  const icon = <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="7.5" r="3.8"/><path d="M4.5 20.5v-1.2a7.5 7.5 0 0 1 15 0v1.2"/></svg>
  if (!account) return <a className="purchase-nav" href="/api/pay/account" title="Sign in with Google">{icon}Sign in</a>
  const summary = grants.map(s=>s==='csv'?credits+' CSV batches left':s==='pro'?'LoopBatch Pro':s.replace('_birthday',' + Birthday').replace(/^./,c=>c.toUpperCase())+' report').join(', ')
  return <>
    <button type="button" className="purchase-nav" aria-haspopup="dialog" onClick={()=>panel.current?.showModal()}>{icon}Account</button>
    <dialog className="purchase-panel" ref={panel} aria-label="Your account" onClick={e=>{if(e.target===panel.current)panel.current.close()}}>
      <div className="purchase-panel__sheet">
        <svg className="purchase-panel__art" viewBox="0 0 220 150" fill="none" aria-hidden="true">
          <circle cx="176" cy="24" r="92" stroke="currentColor" strokeOpacity=".16" strokeWidth=".9"/>
          <circle cx="176" cy="24" r="70" stroke="currentColor" strokeOpacity=".13" strokeWidth="2.8" strokeDasharray=".8 9.2"/>
          <circle cx="176" cy="24" r="52" stroke="currentColor" strokeOpacity=".18" strokeWidth=".85"/>
          <path d="M72 134C106 78 148 40 218 14" stroke="currentColor" strokeOpacity=".28" strokeWidth="1"/>
          <path d="M114 148C138 92 170 48 214 2" stroke="#e07ab2" strokeOpacity=".26" strokeWidth=".9"/>
          <circle cx="152" cy="50" r="2.2" fill="currentColor" fillOpacity=".75"/>
          <circle cx="104" cy="34" r="1.1" fill="#f4efe4" fillOpacity=".55"/>
          <circle cx="132" cy="84" r=".95" fill="#f4efe4" fillOpacity=".42"/>
          <circle cx="188" cy="96" r="1.05" fill="#b8d0f8" fillOpacity=".48"/>
        </svg>
        <div className="purchase-panel__head">
          <div className="purchase-panel__identity">
            <strong>Your account</strong>
            <p className="purchase-panel__label">{account.label}</p>
          </div>
          <button type="button" aria-label="Close account" onClick={()=>panel.current?.close()}><svg width="16" height="16" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" aria-hidden="true"><path d="M4.5 4.5l9 9M13.5 4.5l-9 9"/></svg></button>
        </div>
        <div className="purchase-panel__record">
          <h3>Purchases</h3>
          <p>{summary || 'No active purchases'}</p>
        </div>
        <div className="purchase-panel__actions">
          <a href="/api/pay/account">Restore purchases</a>
          <button type="button" disabled={busy} onClick={signOut}>Sign out</button>
        </div>
        {error && <p role="alert">Could not sign out. Try again.</p>}
      </div>
    </dialog>
  </>
}
