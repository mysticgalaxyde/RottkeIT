const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow'};
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{...headers,'Content-Type':'application/json; charset=utf-8'}});
const plain=(str,status=200)=>new Response(str,{status,headers:{...headers,'Content-Type':'text/plain; charset=utf-8'}});
const services=['PC & Laptop','Internet & WLAN','Drucker & Zubehör','Smartphone & Tablet','Gaming & Aufrüstung','Persönliche Technikhilfe','Sonstiges'];
function enabled(e){return e.BOOKING_ENABLED==='true'&&!!(e.DB&&e.TURNSTILE_SECRET&&e.TURNSTILE_SITE_KEY&&e.ACCESS_TEAM_DOMAIN&&e.ACCESS_AUD&&e.ADMIN_EMAIL)}
function sameOrigin(r,u){return r.headers.get('Origin')===u.origin && u.hostname==='it.rottke-media.com'}
function bytes(s){return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0))}
function decode(s){return JSON.parse(new TextDecoder().decode(bytes(s)))}
async function authorize(r,e){
 try{
  if(!e.ACCESS_TEAM_DOMAIN||!e.ACCESS_AUD||!e.ADMIN_EMAIL||!/^[a-z0-9-]+\.cloudflareaccess\.com$/i.test(e.ACCESS_TEAM_DOMAIN))return false;
  const token=r.headers.get('Cf-Access-Jwt-Assertion')||'';
  if(token.length>16000)return false;
  const parts=token.split('.');if(parts.length!==3)return false;
  const [a,b,c]=parts,h=decode(a),p=decode(b),issuer='https://'+e.ACCESS_TEAM_DOMAIN;
  const now=Math.floor(Date.now()/1000);
  if(h.alg!=='RS256'||typeof h.kid!=='string'||p.iss!==issuer||!Array.isArray(p.aud)||!p.aud.includes(e.ACCESS_AUD)||typeof p.exp!=='number'||p.exp<=now||(p.nbf!==undefined&&(typeof p.nbf!=='number'||p.nbf>now))||typeof p.email!=='string'||p.email.toLowerCase()!==e.ADMIN_EMAIL.toLowerCase())return false;
  const res=await fetch(issuer+'/cdn-cgi/access/certs',{cf:{cacheTtl:300,cacheEverything:true}});if(!res.ok)return false;
  const {keys}=await res.json(),jwk=keys.find(k=>k.kid===h.kid&&k.kty==='RSA');
  if(!jwk)return false;
  const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
  return await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,bytes(c),new TextEncoder().encode(a+'.'+b));
 }catch{return false}
}
async function body(r){
 if(!r.headers.get('Content-Type')?.startsWith('application/json'))throw Error('format');
 const reader=r.body?.getReader();if(!reader)throw Error('body');
 let n=0,buf='';const decoder=new TextDecoder();
 for(;;){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>10000){await reader.cancel();throw Error('size')}buf+=decoder.decode(value,{stream:true})}
 return JSON.parse(buf+decoder.decode());
}
function field(b,k,max,min=0){const s=b[k];if(typeof s!=='string'||s.trim().length<min||s.trim().length>max)throw Error('field');return s.trim()}
const adminPage='<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Rottke IT · Control Center</title><style>body{background:#101010;color:#f8f3ee;font:16px/1.5 system-ui;margin:0}main{max-width:1050px;margin:auto;padding:28px 18px}h1{color:#e0a16e}a{color:#e0a16e}article{border:1px solid #554034;background:#1a1816;border-radius:12px;padding:20px;margin:12px 0;overflow-wrap:anywhere}button,select{background:#29211c;color:#fff;border:1px solid #ad794f;border-radius:8px;padding:10px;font:inherit;margin:4px}button:disabled{opacity:.5}p{white-space:pre-wrap}small{color:#ccc}</style></head><body><main><a href="/">← Website</a><h1>Rottke IT · Control Center</h1><p>Terminanfragen verwalten. Eine Statusänderung sendet keine E-Mail; Kunden bitte separat kontaktieren.</p><label>Status <select id="filter"><option value="all">Alle</option><option value="new">Neu</option><option value="accepted">Angenommen</option><option value="rejected">Abgelehnt</option><option value="completed">Abgeschlossen</option></select></label><button id="refresh">Aktualisieren</button><button id="more" hidden>Weitere laden</button><p id="msg" role="status"></p><div id="list"></div></main><script src="/admin/app.js" defer></script></body></html>';
const adminJs=String.raw`const list=document.querySelector('#list'),msg=document.querySelector('#msg'),filter=document.querySelector('#filter'),more=document.querySelector('#more');
const names={new:'Neu',accepted:'Angenommen',rejected:'Abgelehnt',completed:'Abgeschlossen'};
let cursor='',busy=false;
function add(tag,value,parent){const n=document.createElement(tag);n.textContent=value;parent.append(n);return n}
async function api(url,opts){const r=await fetch(url,opts);if(!r.ok)throw Error('Anfrage fehlgeschlagen ('+r.status+')');return r.json()}
async function load(reset=true){if(busy)return;busy=true;more.disabled=true;if(reset){cursor='';list.replaceChildren()}msg.textContent='Lade Anfragen …';try{const q=new URLSearchParams({status:filter.value,cursor});const d=await api('/admin/api/requests?'+q);for(const x of d.items){const a=document.createElement('article');list.append(a);add('h2',x.name+' · '+names[x.status],a);add('small',x.id+' · '+new Date(x.created_at).toLocaleString('de-DE',{timeZone:'Europe/Berlin'}),a);add('p',x.service+' / '+x.mode+' · Wunschdatum: '+(x.preferred_date||'offen'),a);add('p',x.email+(x.phone?' · '+x.phone:''),a);add('p',x.description,a);const allowed=x.status==='new'?['accepted','rejected']:x.status==='accepted'?['completed','rejected']:[];for(const status of allowed){const b=add('button',names[status],a);b.onclick=async()=>{if(!confirm('Status ändern?'))return;b.disabled=true;try{await api('/admin/api/requests/'+x.id,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({status})});await load()}catch(e){msg.textContent=e.message;b.disabled=false}}} }cursor=d.next||'';more.hidden=!cursor;msg.textContent=list.children.length?list.children.length+' Anfragen angezeigt.':'Keine Anfragen vorhanden.'}catch(e){msg.textContent=e.message}finally{busy=false;more.disabled=false}}
filter.onchange=()=>load();document.querySelector('#refresh').onclick=()=>load();more.onclick=()=>load(false);load();`;
export default {async fetch(r,e){
 const u=new URL(r.url),p=u.pathname;
 try{
  if(p==='/api/config'&&r.method==='GET')return json({enabled:enabled(e),siteKey:enabled(e)?e.TURNSTILE_SITE_KEY:null});
  if(p==='/api/requests'&&r.method==='POST'){
   if(!enabled(e))return json({error:'Terminanfragen sind noch nicht freigeschaltet.'},503);
   if(!sameOrigin(r,u))return json({error:'Ungültige Herkunft.'},403);
   let b,name,email,phone,service,mode,date,description,token;
   try{b=await body(r);name=field(b,'name',100,2);email=field(b,'email',254,3);phone=field(b,'phone',40);service=field(b,'service',60,1);mode=field(b,'mode',20,1);date=field(b,'preferred_date',10);description=field(b,'description',1500,10);token=field(b,'token',2048,1);if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!services.includes(service)||!['Vor Ort','Fernwartung'].includes(mode)||(date&&!/^\d{4}-\d{2}-\d{2}$/.test(date))||b.privacy!==true)throw Error()}catch{return json({error:'Bitte prüfen Sie Ihre Angaben.'},400)}
   const verify=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',body:new URLSearchParams({secret:e.TURNSTILE_SECRET,response:token})});
   const result=await verify.json();if(!result.success||result.hostname!==u.hostname||result.action!=='booking')return json({error:'Sicherheitsprüfung fehlgeschlagen. Bitte erneut versuchen.'},400);
   const id=crypto.randomUUID();
   await e.DB.prepare('INSERT INTO requests(id,name,email,phone,service,mode,preferred_date,description) VALUES(?,?,?,?,?,?,?,?)').bind(id,name,email,phone,service,mode,date,description).run();
   return json({id,message:'Anfrage erhalten. Dies ist noch keine Terminbestätigung.'},201);
  }
  if(p==='/admin'||p.startsWith('/admin/')){
   if(u.hostname!=='it.rottke-media.com'||!await authorize(r,e))return plain('Control Center: Zugriff verweigert oder noch nicht eingerichtet.',403);
   if((p==='/admin'||p==='/admin/')&&r.method==='GET')return new Response(adminPage,{headers:{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'"}});
   if(p==='/admin/app.js'&&r.method==='GET')return new Response(adminJs,{headers:{...headers,'Content-Type':'application/javascript; charset=utf-8'}});
   if(!e.DB)return json({error:'Datenbank fehlt.'},503);
   if(p==='/admin/api/requests'&&r.method==='GET'){
    const status=u.searchParams.get('status')||'all',cursor=u.searchParams.get('cursor')||'';
    if(!['all','new','accepted','rejected','completed'].includes(status)||cursor.length>100)return json({error:'Ungültiger Filter'},400);
    const q=await e.DB.prepare("SELECT * FROM requests WHERE (?='all' OR status=?) AND (?='' OR (created_at||'|'||id)<?) ORDER BY created_at DESC,id DESC LIMIT 51").bind(status,status,cursor,cursor).all();
    const items=q.results.slice(0,50),last=items.at(-1);return json({items,next:q.results.length>50?last.created_at+'|'+last.id:null});
   }
   if(/^\/admin\/api\/requests\/[a-f0-9-]{36}$/.test(p)&&r.method==='PATCH'){
    if(!sameOrigin(r,u))return json({error:'Ungültige Herkunft'},403);
    let status;try{status=(await body(r)).status;if(!['accepted','rejected','completed'].includes(status))throw Error()}catch{return json({error:'Ungültiger Status'},400)}
    const id=p.split('/').pop();
    const q=await e.DB.prepare("UPDATE requests SET status=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND ((status='new' AND ? IN ('accepted','rejected')) OR (status='accepted' AND ? IN ('completed','rejected')))").bind(status,id,status,status).run();
    return q.meta.changes?json({ok:true}):json({error:'Nicht gefunden oder Status bereits geändert'},409);
   }
   return plain('Nicht gefunden',404);
  }
  if(p.startsWith('/api/'))return json({error:'Nicht gefunden'},404);
  return e.ASSETS.fetch(r);
 }catch{return json({error:'Dienst vorübergehend nicht verfügbar.'},503)}
}};
