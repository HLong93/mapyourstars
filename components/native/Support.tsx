'use client'
import {useState} from 'react'
import {uiStringsFor} from '@/lib/ui-strings'
const u=uiStringsFor('en')
export default function Support(){const [status,set]=useState(''); const busy=status===u.sendingMessage;return <form data-shipsite-contact onSubmit={async e=>{e.preventDefault();const form=e.currentTarget;set(u.sendingMessage);try{const r=await fetch('/api/_site/contact',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...Object.fromEntries(new FormData(form)),path:location.pathname})});if(!r.ok)throw Error();form.reset();set(u.storedMessage)}catch{set(u.failedMessage)}}}><label>{u.emailField}<input name="email" type="email" required/></label><label>{u.messageField}<textarea name="message" rows={6} required/></label><button className="primary" disabled={busy} aria-busy={busy} type="submit">{busy?u.sendingMessage:u.sendMessage}</button><p data-shipsite-status role="status" aria-live="polite">{status}</p></form>}
