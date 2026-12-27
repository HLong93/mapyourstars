import {Copy,rich} from "./Copy";import {Faq} from "../Layout"
import {SiteHeader,SiteFooter} from '../site/SiteChrome'
import type {NativeRouteProps} from './registry'
import {HeroTool} from '../Layout'
import {uiStringsFor} from '@/lib/ui-strings'
import Calculator from './Calculator'
export default function HomePage({config,content}:NativeRouteProps){return <><SiteHeader config={config} path="/"/><main id="main"><HeroTool id="tool" title={content.h1}><Calculator u={uiStringsFor('en')}/></HeroTool><div className="reading"><p>{rich(content.heroText)}</p>{content.sections?.map(s=><Copy key={s.id} s={s}/>)}<Faq items={content.faq??[]}/><a href="#tool">{uiStringsFor("en").run}</a></div></main><SiteFooter config={config}/></>}
