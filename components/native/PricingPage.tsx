import {SiteHeader,SiteFooter} from '../site/SiteChrome'
import type {NativeRouteProps} from './registry'
import {Faq} from '../Layout'
import {uiStringsFor} from '@/lib/ui-strings'
import {Copy,rich} from './Copy'
import Support from './Support'
export default function PricingPage({config,content}:NativeRouteProps){const u=uiStringsFor('en');return <><SiteHeader config={config} path="/pricing/"/><main className="reading pricing" id="main"><h1>{content.h1}</h1><p>{rich(content.heroText)}</p><p>{u.pausedSales}</p>
{content.sections?.map(s=><Copy key={s.id} s={s} pricing={true}/>)}<Faq items={content.faq??[]}/></main><SiteFooter config={config}/></>}
