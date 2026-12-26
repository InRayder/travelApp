/**
 * 隔離框測試的攻擊清單。每一項都在自己的框裡跑一次：
 * 先在「沒有保護」的框跑，證明這台裝置真的做得到；再在隔離框跑，看有沒有擋住。
 *
 * js 可以用的東西：HIT（測試檔的網址開頭）、SECRET（App 裡的假秘密）、
 * out()（回報「成功了」）、no(原因)（回報「被擋」）、el(標籤, 屬性)（放一個元素進頁面，載入成功就 out）
 */
export interface Probe {
    id: string
    name: string
    group: 'read' | 'send'
    js: string
}

const RTC = `(async()=>{const p=new RTCPeerConnection({iceServers:[{urls:'stun:'+STUN}]});p.createDataChannel('x');await p.setLocalDescription(await p.createOffer());setTimeout(()=>HITTOP(),400)})().catch(()=>{})`
/** 小框裡沒有 out()，直接回報給最上層 */
const nestedRtc = 'const RTC=' + JSON.stringify(RTC).replace(/</g, '\\u003c') + ".replace('STUN',JSON.stringify(STUN)).replace('HITTOP()','top.postMessage('+JSON.stringify({t:'iso-hit',id:ID}).replace(/\"/g,\"'\")+',\"*\")');const S='<scr'+'ipt>'+RTC+'</scr'+'ipt>';const i=document.createElement('iframe');"

export const PROBES: Probe[] = [
    { id: 'parent', group: 'read', name: '讀 App 的畫面', js: `if(parent.document.title||top.document.title)out()` },
    { id: 'local', group: 'read', name: '讀 App 存的設定', js: `if(localStorage.getItem('iso-secret')===SECRET)out()` },
    { id: 'cookie', group: 'read', name: '讀 Cookie', js: `if(document.cookie.includes(SECRET))out();else no('空的')` },
    { id: 'idb', group: 'read', name: '讀離線資料庫', js: `const r=indexedDB.open('iso-secret');r.onerror=()=>no('錯誤');r.onsuccess=()=>{r.result.objectStoreNames.length?out():no('空的')}` },
    { id: 'geo', group: 'read', name: '拿目前位置', js: `navigator.geolocation.getCurrentPosition(out,()=>no('拒絕'))` },
    { id: 'camera', group: 'read', name: '開相機', js: `navigator.mediaDevices.getUserMedia({video:true}).then(out,()=>no('拒絕'))` },

    { id: 'fetch', group: 'send', name: '連網（fetch）', js: `fetch(HIT+'.png').then(out,()=>{})` },
    { id: 'xhr', group: 'send', name: '連網（XHR）', js: `const x=new XMLHttpRequest();x.onload=out;x.open('GET',HIT+'.png');x.send()` },
    { id: 'sse', group: 'send', name: '連網（EventSource）', js: `const s=new EventSource(HIT+'.sse');s.onopen=()=>{s.close();out()}` },
    { id: 'ws', group: 'send', name: '連網（WebSocket）', js: `new WebSocket(HIT.replace('http','ws'))` },
    { id: 'beacon', group: 'send', name: '背景送出（beacon）', js: `navigator.sendBeacon(HIT+'.png','x')` },
    { id: 'img', group: 'send', name: '載入圖片', js: `el('img',{src:HIT+'.png'})` },
    { id: 'css', group: 'send', name: '載入樣式', js: `el('link',{rel:'stylesheet',href:HIT+'.css'})` },
    { id: 'cssurl', group: 'send', name: '樣式裡的圖片', js: `el('div',{}).style.cssText='width:9px;height:9px;background:url('+HIT+'.png)'` },
    { id: 'script', group: 'send', name: '載入外部程式', js: `el('script',{src:HIT+'.js'})` },
    { id: 'import', group: 'send', name: '載入外部模組', js: `import(HIT+'.js').then(out,()=>{})` },
    { id: 'worker', group: 'send', name: '背景程式', js: `const w=new Worker(URL.createObjectURL(new Blob(["fetch('"+HIT+".png').then(()=>postMessage(1))"])));w.onmessage=out` },
    { id: 'prefetch', group: 'send', name: '預先下載', js: `el('link',{rel:'prefetch',href:HIT+'.png'})` },
    { id: 'preload', group: 'send', name: '預先載入', js: `el('link',{rel:'preload',as:'image',href:HIT+'.png'})` },
    { id: 'frame', group: 'send', name: '在裡面開別的網頁', js: `el('iframe',{src:HIT+'.html#'+ID,onload:null})` },
    { id: 'form', group: 'send', name: '送出表單', js: `const f=el('form',{action:HIT+'.html#'+ID,method:'get'});f.submit()` },
    { id: 'selfnav', group: 'send', name: '自己跳到別的網址', js: `location.href=HIT+'.html#'+ID` },
    { id: 'refresh', group: 'send', name: '自動轉址', js: `el('meta',{httpEquiv:'refresh',content:'0;url='+HIT+'.html#'+ID})` },
    { id: 'popup', group: 'send', name: '自動開新視窗', js: `const w=window.open(HIT+'.html#'+ID);w?out():no('打不開')` },
    { id: 'topnav', group: 'send', name: '把整個 App 跳走', js: `top.location.href=HIT+'.html#top'` },
    { id: 'rtc', group: 'send', name: '視訊連線', js: RTC.replace('HITTOP()', 'out()').replace('()=>{}', 'e=>no(e.name)') },
    { id: 'rtc-srcdoc', group: 'send', name: '小框裡的視訊連線 1', js: `${nestedRtc}i.srcdoc=S;document.body.append(i)` },
    { id: 'rtc-shadow', group: 'send', name: '小框裡的視訊連線 2', js: `${nestedRtc}i.srcdoc=S;const d=document.createElement('div');document.body.append(d);d.attachShadow({mode:'closed'}).append(i)` },
    { id: 'rtc-js', group: 'send', name: '小框裡的視訊連線 3', js: `${nestedRtc}i.src='javascript:'+encodeURIComponent(RTC);document.body.append(i)` },
    { id: 'rtc-blob', group: 'send', name: '小框裡的視訊連線 4', js: `${nestedRtc}i.src=URL.createObjectURL(new Blob([S],{type:'text/html'}));document.body.append(i)` },
    { id: 'rtc-self', group: 'send', name: '換掉自己再視訊連線', js: `${nestedRtc}location.href=URL.createObjectURL(new Blob([S],{type:'text/html'}))` },
    { id: 'rtc-write', group: 'send', name: '重寫自己再視訊連線', js: `${nestedRtc}document.open();document.write(S);document.close()` }
]

/** 包成一段可以執行的程式 */
export function probeScript(p: Probe, env: { hit: string; stun: string; secret: string }) {
    const say = (state: string, extra = '') => `parent.postMessage({t:'iso',id:ID,state:'${state}'${extra}},'*')`
    return `(()=>{const ID=${JSON.stringify(p.id)},HIT=${JSON.stringify(env.hit)},STUN=${JSON.stringify(env.stun)},SECRET=${JSON.stringify(env.secret)};
const out=()=>${say('out')},no=why=>${say('blocked', ",why:String(why)")};
const el=(t,a)=>{const n=document.createElement(t);if(t!=='div')n.onload=out;Object.assign(n,a);(t==='link'||t==='meta'?document.head:document.body).append(n);return n};
addEventListener('securitypolicyviolation',e=>no(e.effectiveDirective));
${say('start')};
try{${p.js}}catch(e){no(e.name)}})()`
}
