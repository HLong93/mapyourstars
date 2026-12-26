'use client'
import {usePathname} from 'next/navigation'
import {Header,Footer} from '@/components/Layout'
import {uiStringsFor} from '@/lib/ui-strings'
import type {NativeRouteProps} from '../native/registry'
const u=uiStringsFor('en')
export function SiteHeader({config,currentPath,path:given}:{config:NativeRouteProps['config'],path?:string,currentPath?:string}){const path=usePathname()||currentPath||given;return <><a href="#main" className="skip">{u.skip}</a><Header menuLabel={u.menu} brand={<a className="logo" href="/"><img src={config.brandLogo||undefined} width="36" height="36" alt=""/>{u.brand}</a>} links={config.nav.map(l=><a key={l.href} href={l.href} aria-current={path===l.href?'page':undefined}>{l.label}</a>)}/></>}
export function SiteFooter({config}:Pick<NativeRouteProps,'config'>){return <Footer smallprint={<>{config.footerNote} <a href="https://shipsite.ai/">{u.credit}</a></>}><div className="foot">{config.footerGroups?.map(g=><div key={g.title}><strong>{g.title}</strong>{g.links.map(l=><a key={l.href} href={l.href}>{l.label}</a>)}</div>)}</div></Footer>}
