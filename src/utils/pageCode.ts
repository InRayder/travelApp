/** 把一份 HTML 拆成隔離框（services/pageFrame.ts）要的樣子：畫面和程式分開，先放好 ET 這組功能 */
import { KIT_CSS, kitIcons } from './pageKit'
import type { PageCode } from '../services/pageFrame'

/**
 * 在隔離框裡先跑的一段。頁面改得到它，所以這裡只是方便用，不負責安全；
 * 給不給資料、開不開網址，都由 App 那邊（PageBox.vue）決定。
 *
 * 出錯要自己接住再回報：iPhone、iPad 上沒接住的錯只剩一句「Script error.」，
 * 而且瀏覽器自己塞進來的程式（例如 Chrome 的自動填表）出錯也長這樣，不是頁面的錯，所以不報。
 */
const PRELUDE = `(()=>{
const wait=new Map(),heard=[];let n=0,seen=0,late=null
const tell=m=>{seen=m.ver;for(const f of heard)f(m.value)}
addEventListener('message',e=>{const m=e.data;if(e.source!==parent||!m)return;if(m.t==='page-data'){if(heard.length)tell(m);else late=m;return}if(m.t!=='page-answer')return;if(m.ver){seen=m.ver;if(late&&late.ver<=seen)late=null}const f=wait.get(m.id);wait.delete(m.id);if(f)f(m.value)})
const ask=(op,arg)=>new Promise((ok,no)=>{const id=++n;wait.set(id,ok);try{parent.postMessage({t:'page-ask',id,op,arg,seen},'*')}catch(e){wait.delete(id);no(e)}})
const oops=e=>parent.postMessage({t:'page-error',text:String(e&&e.message||e).slice(0,300)},'*')
addEventListener('error',e=>{if(e.error)oops(e.error)});addEventListener('unhandledrejection',e=>oops(e.reason))
const safe=f=>function(...a){try{return f.apply(this,a)}catch(e){oops(e)}}
for(const k of['setTimeout','setInterval','requestAnimationFrame']){const run=window[k];window[k]=(f,...a)=>run.call(window,typeof f==='function'?safe(f):f,...a)}
const same=new WeakMap(),wrap=f=>{if(typeof f!=='function')return f;if(!same.has(f))same.set(f,safe(f));return same.get(f)}
const P=EventTarget.prototype,add=P.addEventListener,del=P.removeEventListener
P.addEventListener=function(t,f,o){return add.call(this,t,wrap(f),o)};P.removeEventListener=function(t,f,o){return del.call(this,t,wrap(f),o)}
const icons=window.ET_ICONS||{};delete window.ET_ICONS
const draw=el=>{const k=el.dataset&&el.dataset.icon;if(k&&el.tagName==='I'&&!el.firstChild)el.innerHTML=icons[k]||icons.star||''}
window.ET={icon:k=>{const i=document.createElement('i');i.dataset.icon=k;draw(i);return i},get:k=>ask('get',String(k)),load:()=>ask('load'),save:v=>ask('save',v),onChange:f=>{heard.push(safe(f));if(late){const m=late;late=null;setTimeout(()=>tell(m))}},open:u=>ask('open',String(u))}
const mem=()=>{const m=new Map();return{getItem:k=>m.has(String(k))?m.get(String(k)):null,setItem:(k,v)=>{m.set(String(k),String(v))},removeItem:k=>{m.delete(String(k))},clear:()=>m.clear(),key:i=>[...m.keys()][i]??null,get length(){return m.size}}}
for(const k of['localStorage','sessionStorage'])try{Object.defineProperty(window,k,{value:mem()})}catch{}
addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[href]');if(!a)return;const h=a.getAttribute('href');if(/^https?:/i.test(h)){e.preventDefault();window.ET.open(h)}else if(h[0]==='#'){e.preventDefault();const t=h.length>1&&document.getElementById(decodeURIComponent(h.slice(1)));if(t)t.scrollIntoView()}})
addEventListener('submit',e=>e.preventDefault())
const wire=el=>{for(const a of [...el.attributes||[]])if(/^on/i.test(a.name)){const f=new Function('event',a.value);el.removeAttribute(a.name);el.addEventListener(a.name.slice(2).toLowerCase(),function(e){if(f.call(this,e)===false)e.preventDefault()})}}
const scan=el=>{if(el.nodeType!==1)return;try{wire(el);draw(el);el.querySelectorAll('*').forEach(e=>{wire(e);draw(e)})}catch(e){oops(e)}}
scan(document.body);new MutationObserver(l=>l.forEach(m=>m.addedNodes.forEach(scan))).observe(document.body,{childList:true,subtree:true})
window.__run=(code,attrs)=>{for(const[k,v]of attrs)document.body.setAttribute(k,v)
try{(0,eval)(code)}catch(e){if(e instanceof SyntaxError&&/\\bawait\\b/.test(code))try{(0,eval)('(async()=>{'+code+'\\n})()')}catch(e2){oops(e2)}else oops(e)}
document.dispatchEvent(new Event('DOMContentLoaded',{bubbles:true}));dispatchEvent(new Event('load'))}
})()`


export function compilePage(html: string): PageCode {
    // DOMParser 不會執行程式，也不會載入圖片
    const doc = new DOMParser().parseFromString(html, 'text/html')
    const js: string[] = []
    doc.querySelectorAll('script').forEach(s => {
        const type = (s.getAttribute('type') || '').toLowerCase()
        if (!s.src && (!type || type === 'module' || type.includes('javascript'))) js.push(s.textContent || '')
        // 放資料用的留著，頁面可能會自己讀
        if (!type.includes('json')) s.remove()
    })
    doc.querySelectorAll('link,meta,base,iframe,object,embed').forEach(e => e.remove())
    const styles = [...doc.head.querySelectorAll('style')].map(s => s.outerHTML).join('')
    const attrs = [...doc.body.attributes].filter(a => !/^on/i.test(a.name)).map(a => [a.name, a.value])
    // 合成一段：前面的 const、let 後面的程式也要用得到
    return { html: `<style>${KIT_CSS}</style>` + styles + doc.body.innerHTML, js: [`window.ET_ICONS=${JSON.stringify(kitIcons())}`, PRELUDE, `__run(${JSON.stringify(js.join('\n;\n'))},${JSON.stringify(attrs)})`] }
}
