import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const base='https://viethumanizer.io.vn';
const path='/#editorial';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const os=process.argv[2]; let navigate, evaluate, tapEntry, close = async()=>{};
async function iosDriver(){
 const uri='http://127.0.0.1:4444';let session='';
 async function request(method,route,data){const r=await fetch(uri+session+route,{method,headers:{'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined});const j=await r.json();if(!r.ok)throw Error(j.value?.message||'HTTP '+r.status);return j.value;}
 const info=await request('POST','/session',{capabilities:{alwaysMatch:{browserName:'Safari',platformName:'iOS','safari:useSimulator':true,'safari:deviceUDID':process.env.IOS_UDID,pageLoadStrategy:'eager'}}});
 session='/session/'+info.sessionId;console.log('Capabilities',JSON.stringify(info.capabilities));
 close=()=>request('DELETE','');navigate=url=>request('POST','/url',{url});
 evaluate=script=>request('POST','/execute/sync',{script,args:[]});
 tapEntry=async()=>{const el=await request('POST','/element',{using:'css selector',value:'[aria-label="Chọn chức năng"] [role=tab]:last-child'});await request('POST','/element/'+Object.values(el)[0]+'/click',{});};
}
async function androidDriver(){
 const {_android}=await import('@playwright/test');
 const [dev]=await _android.devices();assert.ok(dev);
 const ctx=await dev.launchBrowser({pkg:'com.android.chrome',args:['--no-first-run','--disable-fre']});
 const p=ctx.pages()[0]||await ctx.newPage();close=async()=>{await ctx.close();await dev.close();};
 navigate=url=>p.goto(url,{waitUntil:'domcontentloaded'});evaluate=script=>p.evaluate('(()=>{'+script+'})()');
 tapEntry=()=>p.getByRole('tab',{name:'Biên tập chuyên sâu'}).tap();
}
async function wait(check,timeout=30000){const start=Date.now();while(Date.now()-start<timeout){if(await evaluate(check))return;await sleep(100);}throw Error('Timed out: '+check+' / '+await evaluate('return document.body.innerText.slice(0,500)'));}
async function click(name){const body='const el=[...document.querySelectorAll("button")].find(x=>x.offsetWidth && x.textContent.trim()==='+JSON.stringify(name)+');';await wait(body+'return !!el');await evaluate(body+'el.click();');}
async function fill(sel,text){await evaluate('const el=document.querySelector('+JSON.stringify(sel)+');el.focus(); Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set.call(el,'+JSON.stringify(text)+');el.dispatchEvent(new Event("input",{bubbles:true}));');}
try{
 await (os==='ios'?iosDriver():androidDriver());
 const entry='return !!document.querySelector(\'[aria-label="Chọn chức năng"] [role=tab]:last-child\')';
 const ready='return !!document.querySelector("textarea.ed-paper")';
 const text='Dây đai dùng để đóng kiện hàng. Biên tập viên kiểm tra nguồn và lưu bản tiếng Việt trước khi gửi duyệt.';
 const start=Date.now();await navigate(base+path);await wait(ready);
 const direct=Date.now()-start;
 const ua=await evaluate('return navigator.userAgent');assert.match(ua,os==='ios'?/iPhone.*Safari/:/Android.*Chrome/);
 await fill('textarea.ed-paper',text);await wait('return document.body.innerText.includes("Đã lưu trên trình duyệt này")');
 await navigate(base+path);await evaluate('location.reload()');await sleep(400);await wait(ready);await wait('return document.querySelector("textarea.ed-paper")?.value==='+JSON.stringify(text));
 await click('SEO Auditor');await wait('return document.body.innerText.includes("Hệ thống đề mục")');
 for(const name of ['Kế hoạch','Ảnh SEO','Duyệt bài','Bản thảo']){await click(name);assert.ok(await evaluate('return document.documentElement.scrollWidth <= innerWidth + 1'),name+' overflow');}
 await navigate(base+'/');await wait(entry);const tapped=Date.now();await tapEntry();await wait(ready);const viaTab=Date.now()-tapped;
 assert.equal(await evaluate('return document.querySelector("textarea.ed-paper").value'),text);
 const metrics=await evaluate('return {width:innerWidth,asset:performance.getEntriesByType("resource").map(e=>e.name).find(s=>s.includes("/assets/main-"))?.split("/").pop()}');
 const message=JSON.stringify({os,ua,direct,viaTab,...metrics,passed:'deep link, Vietnamese edit, IndexedDB reload, SEO audit, four panels, reopen'});
 console.log('::notice title=Native mobile QA::'+message);
} catch(e){console.error('::error title=Native mobile QA::'+String(e.message).slice(0,1200).replaceAll('\n',' '));process.exitCode=1;}
finally{await close();}

