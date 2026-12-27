/**
 * 隔離框：執行「我的頁面」這種不可信任的網頁程式。
 *
 * 兩層 iframe，都沒有 allow-same-origin：
 * - 外層：frame-src 'none'，裡面那層就不能把自己跳到別的網址（網址裡可以藏資料）。
 * - 內層：不能連網，而且只有 LOADER 這一段程式能直接執行（用指紋放行），頁面的程式由它代跑。
 *
 * 為什麼頁面的 <script> 不能直接放行：WebRTC 不受 CSP 管，要靠 LOADER 先刪掉它。
 * 如果放行 'unsafe-inline'，頁面再開一個 srcdoc 小框就能拿到全新的 WebRTC，把資料傳出去。
 * 只放行 LOADER 的話，小框裡能跑的也只有 LOADER，一樣會先刪掉 WebRTC。（現在 LOADER 也不讓頁面做小框了）
 *
 * 改動前先跑 scripts/isolation-check.cjs，手機用 /isolation.html 測。
 */

/**
 * 頁面的程式執行前先跑的一段。
 *
 * WebRTC、dns-prefetch、preconnect 都不受 CSP 管（網域名稱裡就能藏資料），所以在這裡拿掉：
 * - link、meta 和各種小框都做不出來：用程式做的、用 HTML 塞的，都換成沒有作用的 x- 標籤
 * - 會繞過去的做法（document.write、XML、XSLT、繼承內建標籤、新的 HTML 寫入功能）直接拿掉
 * - Trusted Types 是第二層：以後瀏覽器多了這裡不認得的寫法，也會先經過 clean
 *
 * 頁面的程式和這段在同一個環境裡，內建功能都可能被它換掉。所以要用的先拿好，不要在函式裡直接叫 .call、.replace、展開。
 * 這段不能有 script 的結尾標籤。改了的話，下面的 LOADER_HASH 要一起換（pageFrame.test.ts 會檢查）。
 */
export const LOADER = String.raw`(()=>{
const {apply}=Reflect,def=Object.defineProperty,desc=Object.getOwnPropertyDescriptor,E=Element.prototype,D=Document.prototype
for(const k of['RTCPeerConnection','webkitRTCPeerConnection','WebTransport','XSLTProcessor'])def(window,k,{value:undefined})
const BAD=/<(?:[^\s\/<>]*:)?(link|meta|base|iframe|frame|frameset|object|embed|portal|fencedframe)(?=[\s\/>])/gi,NAME=/^(?:link|meta|base|iframe|frame|frameset|object|embed|portal|fencedframe)$/i
Object.freeze(RegExp.prototype)
const replace=String.prototype.replace,exec=RegExp.prototype.exec,nameOf=desc(E,'localName').get
const clean=s=>apply(replace,''+s,[BAD,'<x-$1'])
const keep=['innerHTML','outerHTML','insertAdjacentHTML','getHTML','createHTMLDocument','createHTML']
for(const n of Object.getOwnPropertyNames(window)){const c=desc(window,n).value;if(typeof c!=='function')continue
for(const o of[c,c.prototype])if(o)for(const k of Object.getOwnPropertyNames(o))if(/HTML/.test(k)&&!keep.includes(k)&&o!==window)delete o[k]}
for(const[o,k]of[[E,'innerHTML'],[E,'outerHTML'],[ShadowRoot.prototype,'innerHTML']]){const d=desc(o,k),set=d.set;def(o,k,{get:d.get,set(v){apply(set,this,[v===null?'':clean(v)])},enumerable:true})}
const swap=(o,k,f)=>{const old=o[k];if(old)def(o,k,{value:f(old)})}
swap(E,'insertAdjacentHTML',f=>function(at,s){return apply(f,this,[at,clean(s)])})
swap(Range.prototype,'createContextualFragment',f=>function(s){return apply(f,this,[clean(s)])})
swap(DOMParser.prototype,'parseFromString',f=>function(s){return apply(f,this,[clean(s),'text/html'])})
swap(D,'createElement',f=>function(n,o){const e=apply(f,this,[n,o]);return apply(exec,NAME,[apply(nameOf,e,[])])?apply(f,this,['x-'+apply(nameOf,e,[])]):e})
swap(D,'createElementNS',f=>function(ns,n,o){const e=apply(f,this,[ns,n,o]);return apply(exec,NAME,[apply(nameOf,e,[])])?apply(f,this,[ns,'x-'+apply(nameOf,e,[])]):e})
swap(D,'execCommand',f=>function(c,u,v){c=''+c;return apply(exec,/^inserthtml$/i,[c])?false:apply(f,this,[c,false,v])})
swap(CustomElementRegistry.prototype,'define',f=>function(n,c){return apply(f,this,[n,c])})
swap(DOMImplementation.prototype,'createDocument',()=>undefined)
for(const k of['open','write','writeln','close'])swap(D,k,()=>()=>{})
if(window.trustedTypes)trustedTypes.createPolicy('default',{createHTML:clean,createScript:s=>s,createScriptURL:s=>s})
for(const m of document.querySelectorAll('meta'))m.remove()
const run=eval
addEventListener('message',function go(e){if(e.source!==parent||!e.data||e.data.t!=='page-run')return;removeEventListener('message',go);document.body.innerHTML=e.data.html;for(const js of e.data.js)try{run(js)}catch(err){console.error(err)}})
parent.postMessage({t:'page-ready'},'*')
})()`

export const LOADER_HASH = 'J30fsBbKw083j2uOeN9T+NvxQ8CwvdZodsUb/06yKrQ='

const COMMON = "default-src 'none'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; form-action 'none'; base-uri 'none'"
// 內層會繼承外層的規則，所以外層要放行內層用得到的；真正收緊的是內層
export const OUTER_CSP = `${COMMON}; frame-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'`
export const INNER_CSP = `${COMMON}; script-src 'sha256-${LOADER_HASH}' 'unsafe-eval'; require-trusted-types-for 'script'; trusted-types default`

const head = (csp: string) => `<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="${csp}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">`
const inScript = (s: string) => JSON.stringify(s).replace(/</g, '\\u003c')

export const innerDoc = () => `${head(INNER_CSP)}</head><body><script>${LOADER}</script></body></html>`

/** 外層在 App 和內層之間轉送訊息；內層想跳到別的網址被擋時，也由外層回報（page-left） */
export const outerDoc = () => `${head(OUTER_CSP)}<style>html,body{margin:0;height:100%}iframe{display:block;border:0;width:100%;height:100%}</style></head><body><script>
const f=document.createElement('iframe');f.sandbox='allow-scripts';f.srcdoc=${inScript(innerDoc())};
addEventListener('message',e=>{if(e.source===f.contentWindow)parent.postMessage(e.data,'*');else if(e.source===parent)f.contentWindow.postMessage(e.data,'*')});
addEventListener('securitypolicyviolation',e=>parent.postMessage({t:'page-left',rule:e.effectiveDirective},'*'));
document.body.append(f)</script></body></html>`

export interface PageCode {
    /** 放進 body 的內容；裡面的 <script> 不會執行 */
    html: string
    /** 依序執行的程式 */
    js: string[]
}

/** 把頁面放進 host 執行。onMessage 收到的內容是頁面給的，一律當成不可信任 */
export function mountPage(host: HTMLElement, page: PageCode, onMessage: (data: unknown) => void) {
    const frame = document.createElement('iframe')
    frame.setAttribute('sandbox', 'allow-scripts')
    frame.srcdoc = outerDoc()
    let started = false
    const listen = (e: MessageEvent) => {
        if (e.source !== frame.contentWindow) return
        if (!started && (e.data as { t?: string } | null)?.t === 'page-ready') {
            started = true
            send({ t: 'page-run', html: page.html, js: page.js })
        } else onMessage(e.data)
    }
    const send = (data: unknown) => frame.contentWindow?.postMessage(data, '*')
    addEventListener('message', listen)
    host.append(frame)
    return {
        frame,
        send,
        destroy() {
            removeEventListener('message', listen)
            frame.remove()
        }
    }
}
