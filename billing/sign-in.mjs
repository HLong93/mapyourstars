export function render({site,landing,prices,client,nonce,route,challengeHash,sku}){
  const privacy=route==='privacy'
  const title=privacy?'Purchase privacy':sku?'Confirm your purchase':'Your purchases'
  const app=site==='audiobpmcalculator.com'?'LoopBatch':'Site Purchase Access'
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="account-version" content="3"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} | ${site}</title>
<style>
*{box-sizing:border-box}
:root{
  --sky:#050812;
  --sky-mid:#081024;
  --surface:#0c1428;
  --ivory:#f4efe4;
  --muted:rgba(244,239,228,.72);
  --soft:rgba(244,239,228,.54);
  --brass:#e4c27a;
  --brass-bright:#f1d596;
  --line:rgba(228,194,122,.22);
  --line-subtle:rgba(244,239,228,.12);
  --serif:'Iowan Old Style','Palatino Linotype','Book Antiqua',Palatino,Baskerville,'Times New Roman',Georgia,serif;
  --sans:ui-sans-serif,system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;
}
html{background:var(--sky);color-scheme:dark;overflow-x:clip}
body{
  margin:0;
  min-height:100vh;
  min-height:100svh;
  color:var(--ivory);
  background:
    radial-gradient(ellipse 68% 78% at 74% 50%,rgba(22,52,118,.34),rgba(9,20,48,.16) 46%,transparent 74%),
    radial-gradient(ellipse 52% 48% at 18% 14%,rgba(228,194,122,.05),transparent 66%),
    linear-gradient(180deg,#050813 0%,#060b18 52%,#040710 100%);
  font:400 15px/1.6 var(--sans);
  overflow-x:clip;
  -webkit-font-smoothing:antialiased;
}
.starfield{
  position:fixed;
  inset:0;
  width:100%;
  height:100%;
  pointer-events:none;
  z-index:0;
}
.page{
  position:relative;
  z-index:1;
  min-height:100vh;
  min-height:100svh;
  display:flex;
  flex-direction:column;
  width:100%;
  max-width:1360px;
  margin:0 auto;
  padding:0 clamp(22px,5vw,64px);
}
.topbar{
  display:flex;
  align-items:center;
  justify-content:space-between;
  padding:clamp(22px,3.2vw,34px) 0 0;
  position:relative;
  z-index:3;
}
.brand{
  display:inline-flex;
  align-items:center;
  gap:11px;
  color:var(--ivory);
  font:500 20px/1 var(--serif);
  letter-spacing:-.015em;
}
.brand svg{
  flex:none;
  color:var(--brass);
}
.scene{
  flex:1;
  display:grid;
  grid-template-columns:minmax(0,450px) minmax(0,1fr);
  align-items:center;
  gap:clamp(28px,5vw,72px);
  padding:clamp(28px,5vh,56px) 0 clamp(24px,4vh,42px);
}
.page--privacy .scene{
  grid-template-columns:minmax(0,560px) minmax(0,1fr);
}
main{
  position:relative;
  z-index:2;
  min-width:0;
  max-width:450px;
  overflow-wrap:anywhere;
}
.page--privacy main{
  max-width:560px;
}
.eyebrow-rule{
  display:flex;
  align-items:center;
  gap:10px;
  margin:0 0 22px;
  opacity:.72;
}
.eyebrow-rule span:first-child{
  width:6px;
  height:6px;
  background:var(--brass);
  transform:rotate(45deg);
  flex:none;
}
.eyebrow-rule span:last-child{
  width:46px;
  height:1px;
  background:linear-gradient(90deg,var(--brass),transparent);
}
h1{
  margin:0;
  color:var(--ivory);
  font:400 clamp(38px,5vw,56px)/1.06 var(--serif);
  letter-spacing:-.028em;
}
.page--privacy h1{
  font-size:clamp(34px,4.4vw,48px);
}
.sku{
  margin:18px 0 0;
  color:var(--brass);
  font:500 14px/1.5 var(--sans);
  letter-spacing:.02em;
  font-variant-numeric:tabular-nums;
}
#intro{
  margin:18px 0 0;
  max-width:40ch;
  color:var(--muted);
  font:400 clamp(16px,1.45vw,18px)/1.58 var(--serif);
  letter-spacing:-.005em;
}
#msg{
  margin:22px 0 22px;
  max-width:42ch;
  color:var(--ivory);
  font:400 14.5px/1.6 var(--sans);
  font-variant-numeric:tabular-nums;
}
[hidden],p:empty,#google:empty{display:none!important}
#google{
  display:inline-flex;
  align-items:center;
  justify-content:center;
  width:fit-content;
  max-width:100%;
  margin-top:28px;
  padding:2px 3px;
  background:#fff;
  border-radius:6px;
  line-height:0;
  color-scheme:light;
  overflow:hidden;
  box-shadow:0 14px 36px rgba(0,0,0,.48),0 0 0 1px rgba(255,255,255,.14);
}
.actions{
  display:flex;
  flex-wrap:wrap;
  align-items:center;
  gap:12px;
}
button{
  cursor:pointer;
  font:600 14px/1.2 var(--sans);
  letter-spacing:.005em;
  border-radius:999px;
  transition:background-color .18s ease,border-color .18s ease,color .18s ease,box-shadow .18s ease,transform .15s ease;
}
button:focus-visible,a:focus-visible{
  outline:2px solid var(--brass);
  outline-offset:3px;
}
#pay{
  margin:0;
  min-height:48px;
  padding:0 28px;
  border:1px solid var(--brass-bright);
  background:var(--brass);
  color:#080c16;
  box-shadow:0 10px 30px rgba(228,194,122,.22);
}
#pay:hover:not(:disabled){
  background:var(--brass-bright);
  box-shadow:0 12px 34px rgba(228,194,122,.32);
}
#out{
  margin:0;
  min-height:44px;
  padding:0 22px;
  border:1px solid rgba(228,194,122,.34);
  background:rgba(12,20,40,.66);
  color:var(--ivory);
  font-weight:500;
}
#out:hover:not(:disabled){
  border-color:var(--brass);
  background:rgba(228,194,122,.12);
  color:var(--brass-bright);
}
button:disabled{opacity:.52;cursor:default}
.prose{
  margin-top:22px;
}
.prose p{
  margin:0 0 15px;
  color:var(--muted);
  font:400 14.5px/1.68 var(--sans);
}
.prose a{
  color:var(--brass);
  text-decoration:underline;
  text-underline-offset:4px;
  text-decoration-color:rgba(228,194,122,.48);
}
.prose a:hover{
  color:var(--brass-bright);
  text-decoration-color:var(--brass-bright);
}
.back-link{
  display:inline-flex;
  align-items:center;
  min-height:42px;
  margin-top:8px;
  padding:0 20px;
  border:1px solid rgba(228,194,122,.34);
  border-radius:999px;
  background:rgba(12,20,40,.62);
  color:var(--brass);
  font:500 13.5px/1 var(--sans);
  text-decoration:none;
  transition:border-color .18s ease,background-color .18s ease,color .18s ease;
}
.back-link:hover{
  border-color:var(--brass);
  background:rgba(228,194,122,.12);
  color:var(--brass-bright);
}
footer{
  display:flex;
  flex-wrap:wrap;
  align-items:center;
  justify-content:space-between;
  gap:12px 24px;
  margin-top:clamp(36px,5vh,52px);
  padding-top:18px;
  border-top:1px solid var(--line-subtle);
  font:400 13px/1.4 var(--sans);
}
footer a{
  color:var(--brass);
  text-decoration:none;
  text-underline-offset:4px;
  transition:color .18s ease,opacity .18s ease;
}
footer a:hover{
  color:var(--brass-bright);
  text-decoration:underline;
}
footer a:last-child{
  color:var(--soft);
}
footer a:last-child:hover{
  color:var(--ivory);
}
.cosmos{
  position:relative;
  margin:0;
  display:flex;
  align-items:center;
  justify-content:center;
  pointer-events:none;
  user-select:none;
}
.cosmos svg{
  width:min(100%,690px);
  max-height:80svh;
  height:auto;
  display:block;
  overflow:visible;
  transform:translateX(3%);
}
.page--privacy .cosmos svg{
  opacity:.62;
  width:min(100%,580px);
}
@media(max-width:940px){
  body{
    background:
      radial-gradient(ellipse 96% 52% at 50% 24%,rgba(22,52,118,.34),rgba(9,20,48,.14) 52%,transparent 78%),
      linear-gradient(180deg,#050813 0%,#060b18 52%,#040710 100%);
  }
  .topbar{padding-top:clamp(18px,3svh,28px)}
  .scene,.page--privacy .scene{
    grid-template-columns:1fr;
    grid-template-rows:auto 1fr;
    align-items:stretch;
    gap:0;
    padding:clamp(8px,3svh,30px) 0 clamp(22px,3.6svh,34px);
  }
  .cosmos{
    order:-1;
    height:clamp(156px,32svh,288px);
    overflow:hidden;
    margin:0 calc(clamp(22px,5vw,64px) * -1) 8px;
    align-items:flex-start;
    -webkit-mask-image:linear-gradient(180deg,#000 62%,transparent 100%);
    mask-image:linear-gradient(180deg,#000 62%,transparent 100%);
  }
  .page--privacy .cosmos{
    height:152px;
  }
  .cosmos svg,.page--privacy .cosmos svg{
    width:min(96vw,430px);
    max-height:none;
    transform:translateY(-4%);
  }
  main,.page--privacy main{
    display:flex;
    flex-direction:column;
    max-width:520px;
    margin-top:-12px;
  }
  .eyebrow-rule{margin-bottom:clamp(14px,2.2svh,20px)}
  h1{font-size:clamp(32px,8.5vw,44px)}
  #google{
    align-self:flex-start;
    margin-top:clamp(24px,3.4svh,32px);
  }
  .actions{margin-bottom:32px}
  .back-link{
    align-self:flex-start;
    margin-bottom:32px;
  }
  footer{margin-top:auto}
}
@media(max-width:420px){
  .page{padding:0 20px}
  .brand{font-size:18px;gap:9px}
  .cosmos{
    height:clamp(156px,32svh,276px);
    margin:0 -20px 6px;
  }
  .cosmos svg{width:min(104vw,400px)}
  #pay,#out{width:100%;justify-content:center}
}
</style>
<svg class="starfield" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <g fill="#f4efe4">
    <circle cx="94" cy="118" r=".9" opacity=".52"/><circle cx="178" cy="242" r=".6" opacity=".34"/><circle cx="264" cy="84" r="1.1" opacity=".68"/>
    <circle cx="348" cy="196" r=".65" opacity=".36"/><circle cx="462" cy="112" r=".8" opacity=".46"/><circle cx="534" cy="276" r=".55" opacity=".28"/>
    <circle cx="618" cy="74" r="1.05" opacity=".62"/><circle cx="712" cy="164" r=".6" opacity=".32"/><circle cx="826" cy="92" r=".85" opacity=".48"/>
    <circle cx="964" cy="68" r=".7" opacity=".4"/><circle cx="1118" cy="108" r="1.15" opacity=".72"/><circle cx="1274" cy="86" r=".8" opacity=".54"/>
    <circle cx="1368" cy="162" r="1.0" opacity=".64"/><circle cx="1396" cy="312" r=".65" opacity=".38"/><circle cx="1334" cy="468" r=".9" opacity=".5"/>
    <circle cx="1386" cy="642" r="1.1" opacity=".62"/><circle cx="1282" cy="774" r=".75" opacity=".46"/><circle cx="1142" cy="834" r=".95" opacity=".56"/>
    <circle cx="976" cy="848" r=".6" opacity=".32"/><circle cx="784" cy="816" r=".85" opacity=".48"/><circle cx="642" cy="742" r=".6" opacity=".34"/>
    <circle cx="548" cy="838" r="1.0" opacity=".58"/><circle cx="412" cy="792" r=".7" opacity=".42"/><circle cx="276" cy="846" r=".85" opacity=".5"/>
    <circle cx="132" cy="768" r="1.05" opacity=".6"/><circle cx="64" cy="624" r=".7" opacity=".38"/><circle cx="82" cy="436" r=".6" opacity=".3"/>
    <circle cx="146" cy="348" r=".75" opacity=".4"/><circle cx="498" cy="596" r=".55" opacity=".28"/><circle cx="586" cy="458" r=".65" opacity=".32"/>
    <circle cx="678" cy="318" r=".75" opacity=".42"/><circle cx="1224" cy="212" r=".65" opacity=".36"/><circle cx="1312" cy="356" r=".55" opacity=".28"/>
    <circle cx="1248" cy="686" r=".7" opacity=".4"/><circle cx="384" cy="62" r=".55" opacity=".3"/><circle cx="892" cy="144" r=".65" opacity=".34"/>
  </g>
  <g fill="#b8d0f8">
    <circle cx="218" cy="152" r=".75" opacity=".42"/><circle cx="572" cy="146" r=".9" opacity=".52"/><circle cx="754" cy="88" r=".7" opacity=".38"/>
    <circle cx="1186" cy="148" r=".85" opacity=".48"/><circle cx="1342" cy="252" r=".75" opacity=".44"/><circle cx="1318" cy="584" r=".8" opacity=".46"/>
    <circle cx="1064" cy="812" r=".7" opacity=".38"/><circle cx="674" cy="856" r=".8" opacity=".44"/><circle cx="316" cy="726" r=".65" opacity=".35"/>
    <circle cx="78" cy="284" r=".85" opacity=".46"/><circle cx="102" cy="534" r=".7" opacity=".38"/><circle cx="446" cy="318" r=".55" opacity=".26"/>
  </g>
  <g fill="#e8c882" opacity=".75">
    <circle cx="618" cy="74" r="1.4"/><path d="M618 68v12M612 74h12" stroke="#e8c882" stroke-width=".6" opacity=".55"/>
    <circle cx="1274" cy="86" r="1.2"/><path d="M1274 81v10M1269 86h10" stroke="#e8c882" stroke-width=".55" opacity=".5"/>
    <circle cx="132" cy="768" r="1.3"/><path d="M132 763v10M127 768h10" stroke="#e8c882" stroke-width=".55" opacity=".45"/>
  </g>
</svg>
<div class="page${privacy?' page--privacy':''}">
  <header class="topbar">
    <div class="brand">
      <svg width="26" height="26" viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <circle cx="14" cy="14" r="10.6" stroke="currentColor" stroke-width="1.15" opacity=".88"/>
        <circle cx="14" cy="14" r="6.1" stroke="currentColor" stroke-width=".85" opacity=".45"/>
        <ellipse cx="14" cy="14" rx="10.6" ry="4.5" transform="rotate(-32 14 14)" stroke="currentColor" stroke-width=".95" opacity=".72"/>
        <path d="M14 1.6v3.1M14 23.3v3.1M1.6 14h3.1M23.3 14h3.1" stroke="currentColor" stroke-width="1.05" stroke-linecap="round" opacity=".78"/>
        <circle cx="14" cy="14" r="1.9" fill="currentColor"/>
        <circle cx="21.4" cy="7.6" r="1.2" fill="#f4efe4"/>
      </svg>
      <span>MapYourStars</span>
    </div>
  </header>
  <div class="scene">
    <main>
      <div class="eyebrow-rule" aria-hidden="true"><span></span><span></span></div>
      <h1 id="heading">${title}</h1>
${privacy?`      <div class="prose">
        <p>${app} provides Google sign-in for paid purchases on ${app==='LoopBatch'?site:'ArcanaPair, MapYourStars, BulkTechStack and CouchLobby'}. Free tools require no account.</p>
        <p>Google receives a sign-in request when you visit the account page. We verify your Google ID token and use a separate identifier for each site to associate orders and restore paid access. We do not store the token, your full email or profile picture. A secure first-party cookie and a masked account label identify your session for up to 30 days. Sign out to end it.</p>
        <p>We keep order references, the site-specific account identifier and payment status for access, refunds and accounting. Waffo processes payment separately. We do not send Google credentials to Waffo or use them for ads. Files and chart details stay on your device.</p>
        <p>Contact <a href="mailto:qq1411919280@gmail.com">purchase support</a> for access or deletion requests. Records required for accounting or disputes may be retained.</p>
      </div>
      <a class="back-link" href="/api/pay/account">Back to account</a>`:`      <p class="sku">${sku?sku.replaceAll('_',' ')+' · $'+(prices[sku]/100).toFixed(2)+' USD before tax':''}</p>
      <p id="intro">Sign in to buy or restore purchases. Free features are available without an account.</p>
      <p id="msg" role="status">Checking your account…</p>
      <div id="google"></div>
      <div class="actions"><button id="pay" hidden>Continue to Waffo</button><button id="out" hidden>Sign out</button></div>
<script nonce="${nonce}">
const sku=${JSON.stringify(sku)}, el=id=>document.getElementById(id)
const say=text=>el('msg').textContent=text
const seenMicroscopeAuth=new Set()
function reportMicroscope(name,extra={}){
  // First-party /api/events microscope funnel (HLO-1442): zero PII, DNT/GPC aware, auto-marks probe=1 for QA/headless.
  try{
    if(!sku || navigator.globalPrivacyControl || navigator.msDoNotTrack==='1' ||
       window.doNotTrack==='1' || ['1','yes'].includes(navigator.doNotTrack))return
    if(name==='auth_wall_hit' && typeof extra.reason==='string'){
      if(seenMicroscopeAuth.has(extra.reason))return
      seenMicroscopeAuth.add(extra.reason)
    }
    const ua=String(navigator.userAgent||'')
    const isProbe=Boolean(navigator.webdriver || /(headlesschrome|playwright|puppeteer|selenium|webdriver|phantomjs|lighthouse|\\bbot\\b|crawler|spider|curl\\/|wget\\/)/i.test(ua))
    const props={sku,surface:'account_checkout',source:'account_checkout',...extra,...(isProbe?{probe:1}:{})}
    void fetch('/api/events',{method:'POST',keepalive:true,credentials:'omit',referrerPolicy:'no-referrer',
      headers:{'Content-Type':'application/json'},body:JSON.stringify({name,path:'/api/pay/account',props})}).catch(()=>{})
  }catch{ /* Measurement must never interrupt sign-in or Waffo redirect. */ }
}
async function call(path,data,headers={}){
  const r=await fetch('/api/pay/'+path,{cache:'no-store',headers:{'Content-Type':'application/json',...headers},method:data?'POST':'GET',body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(25000)})
  if(!r.ok){
    const err=Error('request failed')
    err.status=r.status
    throw err
  }
  return r.json()
}
async function start(){
  const p=await call('plan')
  if(!p.account){
    el('heading').textContent=sku?'Sign in to continue':'Sign in with Google'
    say('Loading Google sign-in…')
    reportMicroscope('auth_wall_hit',{reason:'sign_in_prompt'})
    const script=document.createElement('script')
    script.src='https://accounts.google.com/gsi/client'
    script.onerror=()=>{
      reportMicroscope('auth_wall_hit',{reason:'google_script_error'})
      say('Google could not load. Check your connection and reload.')
    }
    script.onload=()=>{
      google.accounts.id.initialize({client_id:'${client}',nonce:'${challengeHash}',auto_select:false,callback:async ({credential})=>{
        try{await call('login',{credential});if(!(await call('plan')).account)throw Error();location.reload()}
        catch{
          reportMicroscope('auth_wall_hit',{reason:'sign_in_failed'})
          say('Sign-in failed. Allow cookies and reload to try again.')
        }
      }})
      google.accounts.id.renderButton(el('google'),{theme:'outline',size:'large',text:'continue_with'})
      say('')
    }
    document.head.append(script)
    return
  }
  el('google').hidden=true
  el('intro').hidden=true
  el('out').hidden=false
  el('out').onclick=async()=>{try{await call('logout',{});location.replace('/api/pay/account')}catch{say('Could not sign out. Please retry.')}}
  const owned=sku!=='csv'&&(p.access||p.grants).includes(sku)
  say('Signed in as '+p.account.label+'. '+(p.credits?'Batches left: '+p.credits:p.grants.length?'Active: '+p.grants.join(', '):'No active purchases.')+(owned?' You already have access. Return to the site.':''))
  if(!sku||owned||!p.products.includes(sku))return
  el('pay').hidden=false
  el('pay').onclick=async()=>{
    el('pay').disabled=true
    try{
      sessionStorage.removeItem('checkout.ref.v1')
      const {redirect,ref}=await call('checkout',{sku,confirmation:p.account.confirmation})
      const target=new URL(redirect)
      if(target.protocol !== 'https:' || target.port || target.username || target.password ||
         !['waffo.ai', 'waffo.com'].some(domain =>
           target.hostname === domain || target.hostname.endsWith('.' + domain)) ||
         !/^[a-f0-9-]{36}$/.test(ref))throw Error()
      if((await call('plan',null,{'X-Checkout-Ref':ref})).receiptStatus!=='pending')throw Error()
      sessionStorage.setItem('checkout.ref.v1',ref)
      reportMicroscope('waffo_redirect',{provider:'waffo'})
      location.assign(target.href)
    }catch(err){
      if(err&&err.status===401)reportMicroscope('auth_wall_hit',{reason:'session_expired'})
      say('Could not start checkout. Reload to check your account and purchases.')
    }
  }
}
window.onpageshow=e=>{if(e.persisted)location.reload()}
start().catch(()=>say('Account unavailable. Reload to retry.'))
</script>`}
      <footer><a href="${landing}">Return to site</a><a href="/api/pay/privacy">Privacy</a></footer>
    </main>
    <figure class="cosmos" aria-hidden="true">
      <svg viewBox="0 0 800 800" fill="none">
        <defs>
          <clipPath id="mys-globe-clip"><circle cx="400" cy="400" r="264"/></clipPath>
          <radialGradient id="mys-halo" cx="50%" cy="50%" r="50%">
            <stop offset="68%" stop-color="#295cc0" stop-opacity=".42"/>
            <stop offset="82%" stop-color="#143270" stop-opacity=".22"/>
            <stop offset="100%" stop-color="#050812" stop-opacity="0"/>
          </radialGradient>
          <radialGradient id="mys-ocean" cx="44%" cy="39%" r="60%">
            <stop offset="0%" stop-color="#16306c"/>
            <stop offset="46%" stop-color="#0c1c44"/>
            <stop offset="76%" stop-color="#091536"/>
            <stop offset="91%" stop-color="#1c428c"/>
            <stop offset="98%" stop-color="#4e86e6"/>
            <stop offset="100%" stop-color="#84b8ff"/>
          </radialGradient>
          <radialGradient id="mys-shadow" cx="26%" cy="74%" r="68%">
            <stop offset="0%" stop-color="#030612" stop-opacity=".68"/>
            <stop offset="52%" stop-color="#050b1d" stop-opacity=".22"/>
            <stop offset="100%" stop-color="#050b1d" stop-opacity="0"/>
          </radialGradient>
          <radialGradient id="mys-limb" cx="62%" cy="32%" r="64%">
            <stop offset="72%" stop-color="#5a92f0" stop-opacity="0"/>
            <stop offset="92%" stop-color="#4e88ea" stop-opacity=".24"/>
            <stop offset="100%" stop-color="#a8ceff" stop-opacity=".62"/>
          </radialGradient>
          <linearGradient id="mys-rim" x1="18%" y1="84%" x2="84%" y2="16%">
            <stop offset="0%" stop-color="#3158a4" stop-opacity=".5"/>
            <stop offset="48%" stop-color="#598ce4" stop-opacity=".78"/>
            <stop offset="100%" stop-color="#a5cbff" stop-opacity=".95"/>
          </linearGradient>
          <linearGradient id="mys-gold-arc" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#d4a857" stop-opacity=".58"/>
            <stop offset="50%" stop-color="#f3d288" stop-opacity=".98"/>
            <stop offset="100%" stop-color="#e3bc6e" stop-opacity=".78"/>
          </linearGradient>
          <linearGradient id="mys-rose-arc" x1="50%" y1="0%" x2="35%" y2="100%">
            <stop offset="0%" stop-color="#efb2d4" stop-opacity=".86"/>
            <stop offset="50%" stop-color="#e07ab2" stop-opacity=".95"/>
            <stop offset="100%" stop-color="#b45a90" stop-opacity=".58"/>
          </linearGradient>
          <radialGradient id="mys-nexus-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#fff8e1" stop-opacity=".95"/>
            <stop offset="35%" stop-color="#f2cd7e" stop-opacity=".46"/>
            <stop offset="100%" stop-color="#f2cd7e" stop-opacity="0"/>
          </radialGradient>
          <radialGradient id="mys-city-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#ffe7ad" stop-opacity=".55"/>
            <stop offset="55%" stop-color="#e4ba6a" stop-opacity=".18"/>
            <stop offset="100%" stop-color="#e4ba6a" stop-opacity="0"/>
          </radialGradient>
          <filter id="mys-cloud" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="11"/>
          </filter>
        </defs>

        <!-- Outer astrolabe & celestial armillary geometry -->
        <circle cx="400" cy="400" r="340" fill="url(#mys-halo)"/>
        <ellipse cx="400" cy="400" rx="356" ry="158" transform="rotate(-24 400 400)" stroke="#e4c27a" stroke-opacity=".09" stroke-width=".85"/>
        <circle cx="400" cy="400" r="332" stroke="#e4c27a" stroke-opacity=".11" stroke-width=".75"/>
        <circle cx="400" cy="400" r="298" stroke="#e4c27a" stroke-opacity=".22" stroke-width=".8"/>
        <circle cx="400" cy="400" r="292" stroke="#e4c27a" stroke-opacity=".24" stroke-width="3.6" stroke-dasharray=".9 11.83"/>
        <circle cx="400" cy="400" r="278" stroke="#e4c27a" stroke-opacity=".3" stroke-width=".9"/>

        <!-- Cardinal astrolabe markers -->
        <g fill="#dfb96d" font-family="ui-sans-serif,system-ui,-apple-system,sans-serif" font-size="10.5" font-weight="600" letter-spacing="1.8" text-anchor="middle">
          <path d="M400 84l3.4 3.4-3.4 3.4-3.4-3.4z" opacity=".88"/>
          <text x="400" y="72" opacity=".84">MC</text>
          <path d="M400 709.2l3.4 3.4-3.4 3.4-3.4-3.4z" opacity=".76"/>
          <text x="400" y="736" opacity=".74">IC</text>
          <path d="M87.4 396.6l3.4 3.4-3.4 3.4-3.4-3.4z" opacity=".76"/>
          <text x="61" y="403.5" opacity=".74">ASC</text>
          <path d="M712.6 396.6l3.4 3.4-3.4 3.4-3.4-3.4z" opacity=".82"/>
          <text x="740" y="403.5" opacity=".78">DSC</text>
        </g>

        <!-- Terrestrial night-blue globe interior -->
        <g clip-path="url(#mys-globe-clip)">
          <circle cx="400" cy="400" r="264" fill="url(#mys-ocean)"/>

          <!-- Subtle atmospheric cloud veils -->
          <g fill="#8ab8f8" opacity=".16" filter="url(#mys-cloud)">
            <ellipse cx="476" cy="574" rx="64" ry="26" transform="rotate(-16 476 574)"/>
            <ellipse cx="298" cy="482" rx="52" ry="18" transform="rotate(22 298 482)"/>
            <ellipse cx="352" cy="242" rx="68" ry="16" transform="rotate(-12 352 242)"/>
          </g>

          <!-- Orthographic spherical graticule -->
          <g stroke="#85aef2" stroke-opacity=".1" stroke-width=".75">
            <ellipse cx="400" cy="252" rx="212" ry="52"/>
            <ellipse cx="400" cy="342" rx="258" ry="66"/>
            <ellipse cx="400" cy="442" rx="260" ry="68"/>
            <ellipse cx="400" cy="542" rx="224" ry="56"/>
            <path d="M400 136c-76 96-114 218-92 362 12 72 44 128 92 166"/>
            <path d="M400 136c-14 102-14 228 18 368 18 74 48 124 88 160"/>
            <path d="M400 136c58 88 106 204 124 344 10 74 4 134-18 184"/>
            <path d="M400 136c-144 74-224 198-224 344"/>
          </g>

          <!-- Continental silhouettes (Europe, Scandinavia, Africa, Greenland, Eastern Americas) -->
          <g fill="#081124" stroke="#2d5298" stroke-opacity=".38" stroke-width=".95" stroke-linejoin="round">
            <!-- Greenland & Iceland -->
            <path d="M316 164c26-10 66-12 94-4 14 10 12 24-4 34-20 12-46 18-68 14-18-4-32-16-28-32z"/>
            <path d="M412 204c10-4 22-2 26 5-4 8-18 10-28 5-4-4-2-8 2-10z"/>

            <!-- British Isles -->
            <path d="M454 244c8-2 14 4 16 14 3 10 6 16 4 23-8 4-20 5-26 0 2-8 6-14 4-22-1-7 0-12 2-15z"/>
            <path d="M438 258c6-3 12 0 12 7 0 6-6 11-12 9-5-2-5-12 0-16z"/>

            <!-- Scandinavia, Continental Europe, Mediterranean & Eurasian Rim -->
            <path d="M494 172c24-8 56-4 76 12 34 18 68 46 84 82 14 32 18 70 8 106-14-4-32-8-46-2-14 6-26 10-42 8-14-2-24-12-36-18-10-4-16 4-14 14 2 8-8 12-14 4-8-10-16-22-26-26-8-4-14 2-18 8-6 10-20 16-34 14-10-2-18-10-16-22 2-10 10-18 22-22 10-4 18-12 18-22 0-10 8-18 18-22 14-4 26-10 34-22 6-10-2-20-12-16-10 4-18 12-26 8-8-4-6-18 2-28 10-14 12-32 20-48z"/>
            <!-- Italy Peninsula -->
            <path d="M510 326c8 2 18 12 24 24 5 10 10 16 6 22-5 4-12-2-18-10-7-10-14-18-16-28z"/>

            <!-- Africa & Arabian Rim -->
            <path d="M454 378c20-6 46-4 68 6 18 8 34 16 54 16 14 0 24 6 32 16 12 16 24 38 36 60 12 20 8 46-4 70-18 36-42 74-74 102-18 16-42 18-62 4-12-18-18-48-22-78-4-24-16-40-36-48-22-8-38-20-42-42-4-24 6-52 22-74 8-12 16-26 28-32z"/>
            <path d="M608 386c18-6 42-2 58 14 8 18 6 42-6 58-16-4-34-18-46-36-8-12-12-24-6-36z"/>

            <!-- North America (Western Limb) -->
            <path d="M192 224c32-18 70-26 102-16 10 8 6 26-8 38-18 16-38 28-54 48-12 16-18 34-26 52-8 16-14 34-12 52-8 8-18 6-24-4-12-20-26-34-34-56-6-42 16-86 56-114z"/>
            <path d="M196 424c12-2 26 2 34 10-4 6-18 6-30 2-6-2-8-8-4-12z"/>

            <!-- South America (Southwestern Limb) -->
            <path d="M198 486c28 2 62 16 86 40 24 24 38 56 32 88-6 26-26 42-50 48-34-14-64-44-82-80-12-30-10-68 14-96z"/>
          </g>

          <!-- Night-side spherical shading beneath city lights & planetary arcs -->
          <circle cx="400" cy="400" r="264" fill="url(#mys-shadow)"/>

          <!-- Warm Black-Marble city light halos -->
          <g fill="url(#mys-city-glow)">
            <circle cx="464" cy="276" r="14"/><circle cx="478" cy="294" r="15"/><circle cx="516" cy="276" r="13"/>
            <circle cx="534" cy="224" r="18"/><circle cx="462" cy="346" r="11"/><circle cx="518" cy="350" r="11"/>
            <circle cx="574" cy="346" r="13"/><circle cx="590" cy="414" r="15"/><circle cx="204" cy="322" r="18"/>
            <circle cx="222" cy="294" r="12"/><circle cx="294" cy="584" r="10"/>
          </g>

          <!-- Pinpoint golden city light clusters -->
          <g fill="#ffe9b5">
            <!-- UK / London / Benelux / Paris / Berlin -->
            <circle cx="464" cy="276" r="1.8"/><circle cx="460" cy="272" r="1.1" opacity=".8"/><circle cx="458" cy="264" r=".95" opacity=".7"/>
            <circle cx="474" cy="284" r="1.2" opacity=".85"/><circle cx="479" cy="293" r="1.9"/><circle cx="484" cy="296" r="1.0" opacity=".78"/>
            <circle cx="494" cy="280" r="1.3" opacity=".86"/><circle cx="502" cy="276" r="1.1" opacity=".78"/><circle cx="516" cy="276" r="1.5" opacity=".9"/>
            <circle cx="508" cy="288" r=".95" opacity=".72"/><circle cx="526" cy="286" r="1.05" opacity=".75"/>
            <!-- Scandinavia / Helsinki / Stockholm -->
            <circle cx="516" cy="232" r="1.3" opacity=".85"/><circle cx="504" cy="238" r="1.0" opacity=".74"/>
            <circle cx="534" cy="224" r="2.1"/><circle cx="542" cy="228" r="1.1" opacity=".8"/><circle cx="556" cy="238" r="1.3" opacity=".76"/>
            <!-- Iberia / Italy / Balkans / Istanbul -->
            <circle cx="462" cy="346" r="1.5" opacity=".92"/><circle cx="448" cy="352" r="1.1" opacity=".76"/><circle cx="478" cy="342" r="1.1" opacity=".8"/>
            <circle cx="508" cy="332" r="1.3" opacity=".86"/><circle cx="518" cy="350" r="1.5" opacity=".9"/><circle cx="524" cy="358" r="1.0" opacity=".76"/>
            <circle cx="574" cy="346" r="1.7" opacity=".92"/><circle cx="566" cy="356" r="1.0" opacity=".74"/><circle cx="592" cy="356" r="1.1" opacity=".76"/>
            <!-- North Africa / Nile -->
            <circle cx="456" cy="382" r="1.1" opacity=".75"/><circle cx="496" cy="382" r="1.2" opacity=".78"/><circle cx="528" cy="396" r=".95" opacity=".7"/>
            <circle cx="590" cy="414" r="1.8" opacity=".94"/><circle cx="592" cy="422" r="1.1" opacity=".82"/><circle cx="594" cy="432" r="1.0" opacity=".74"/><circle cx="595" cy="442" r=".9" opacity=".68"/>
            <!-- North America East Coast -->
            <circle cx="208" cy="316" r="1.8" opacity=".92"/><circle cx="202" cy="324" r="1.5" opacity=".86"/><circle cx="195" cy="334" r="1.3" opacity=".8"/>
            <circle cx="218" cy="304" r="1.3" opacity=".82"/><circle cx="226" cy="292" r="1.1" opacity=".72"/><circle cx="186" cy="354" r="1.1" opacity=".74"/>
            <circle cx="182" cy="384" r="1.2" opacity=".78"/><circle cx="192" cy="344" r=".95" opacity=".7"/>
            <!-- South America coastal lights -->
            <circle cx="294" cy="584" r="1.2" opacity=".76"/><circle cx="278" cy="604" r="1.0" opacity=".68"/><circle cx="242" cy="518" r="1.0" opacity=".7"/>
          </g>

          <!-- Astrocartography Planetary Arcs (glow underlays) -->
          <path d="M188 564C244 434 366 300 534 224C592 198 638 206 664 236" stroke="#f0c772" stroke-width="4.5" stroke-opacity=".2"/>
          <path d="M472 146C514 176 544 218 574 282C612 364 624 476 576 614" stroke="#ecc06a" stroke-width="4" stroke-opacity=".18"/>
          <path d="M542 154C538 206 516 286 486 382C454 484 416 582 356 662" stroke="#e480b7" stroke-width="4.2" stroke-opacity=".2"/>

          <!-- Primary Sun Gold planetary arcs -->
          <path d="M188 564C244 434 366 300 534 224C592 198 638 206 664 236" stroke="url(#mys-gold-arc)" stroke-width="1.55"/>
          <path d="M472 146C514 176 544 218 574 282C612 364 624 476 576 614" stroke="url(#mys-gold-arc)" stroke-width="1.35"/>

          <!-- Venus Rose-Gold ascendant arc -->
          <path d="M542 154C538 206 516 286 486 382C454 484 416 582 356 662" stroke="url(#mys-rose-arc)" stroke-width="1.4"/>

          <!-- Lunar & Jupiter dashed descendant arcs -->
          <path d="M214 592C276 462 390 326 534 224C578 194 616 184 648 192" stroke="#b6d0f5" stroke-opacity=".72" stroke-width="1.05" stroke-dasharray="6.5 5.5"/>
          <path d="M242 618C302 486 410 350 534 224C580 184 622 182 656 206" stroke="#dcb76d" stroke-opacity=".58" stroke-width="1" stroke-dasharray="5 6"/>

          <!-- Luminous Northern Convergence Nexus (Helsinki) -->
          <circle cx="534" cy="224" r="19" fill="url(#mys-nexus-glow)"/>
          <circle cx="534" cy="224" r="7.5" stroke="#f5d996" stroke-opacity=".68" stroke-width=".85"/>
          <circle cx="534" cy="224" r="2.7" fill="#fffaf0"/>

          <!-- Celestial harmonic transit nodes along planetary arcs -->
          <g>
            <!-- Sun ASC transit jewel -->
            <circle cx="332" cy="346" r="6.5" fill="#091124" fill-opacity=".8" stroke="#ecc77b" stroke-opacity=".75" stroke-width=".9"/>
            <circle cx="332" cy="346" r="2.1" fill="#f5d996"/>
            <!-- Venus ASC transit jewel -->
            <circle cx="464" cy="448" r="6.2" fill="#091124" fill-opacity=".8" stroke="#ea8fc1" stroke-opacity=".78" stroke-width=".9"/>
            <circle cx="464" cy="448" r="2" fill="#f3b6d8"/>
            <!-- Eastern MC transit jewel -->
            <circle cx="598" cy="378" r="6.2" fill="#091124" fill-opacity=".8" stroke="#ecc77b" stroke-opacity=".72" stroke-width=".9"/>
            <circle cx="598" cy="378" r="2" fill="#f5d996"/>
          </g>

          <!-- Luminous atmospheric Fresnel limb -->
          <circle cx="400" cy="400" r="264" fill="url(#mys-limb)"/>
        </g>

        <!-- Razor-sharp luminous atmospheric rim -->
        <circle cx="400" cy="400" r="264" stroke="url(#mys-rim)" stroke-width="1.5"/>

        <!-- Distant pinpoint stars framing the astrolabe -->
        <g fill="#f4efe4">
          <circle cx="114" cy="182" r="1.2" opacity=".72"/><circle cx="152" cy="614" r="1.0" opacity=".54"/>
          <circle cx="678" cy="166" r="1.3" opacity=".78"/><circle cx="702" cy="628" r="1.1" opacity=".6"/>
          <circle cx="242" cy="96" r=".85" opacity=".48"/><circle cx="566" cy="708" r=".9" opacity=".5"/>
        </g>
      </svg>
    </figure>
  </div>
</div>
</html>`
}
