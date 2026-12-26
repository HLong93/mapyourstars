import {SiteHeader,SiteFooter} from '../site/SiteChrome'
import type {NativeRouteProps} from './registry'
import {Faq} from '../Layout'
import {uiStringsFor} from '@/lib/ui-strings'
import {Copy,rich} from './Copy'
import Support from './Support'
export default function PrivacyPage({config,content}:NativeRouteProps){const u=uiStringsFor('en');return <><SiteHeader config={config} path="/privacy/"/><main className="reading privacy" id="main"><h1>{content.h1}</h1><p>{rich(content.heroText)}</p><aside>{content.sections?.map(s=><a key={s.id} href={"#"+s.id}>{s.title}</a>)}</aside>
{content.sections?.map(s=><Copy key={s.id} s={s} pricing={false}/>)}<Faq items={content.faq??[]}/><a href="/">{u.openMap}</a></main><SiteFooter config={config}/></>}
