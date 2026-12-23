import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
const base='https://viethumanizer.io.vn';
const path='/#editorial';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const os=process.argv[2]; console.log('Start',os); let navigate, reload, evaluate, tapEntry, close = async()=>{};
async function iosDriver(){
 const uri='http://127.0.0.1:4444';let session='';
 async function request(method,route,data){const r=await fetch(uri+session+route,{method,headers:{'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined});const j=await r.json();if(!r.ok)throw Error(j.value?.message||'HTTP '+r.status);return j.value;}
 let info;for(let n=0;n<3;n++){try{info=await request('POST','/session',{capabilities:{alwaysMatch:{browserName:'Safari',platformName:'iOS','safari:useSimulator':true,'safari:deviceUDID':process.env.IOS_UDID,pageLoadStrategy:'eager'}}});break;}catch(e){if(n===2)throw e;console.log('Retrying Safari connection',e.message);execFileSync('xcrun',['simctl','launch',process.env.IOS_UDID,'com.apple.mobilesafari']);await sleep(2500);}}
 session='/session/'+info.sessionId;console.log('Capabilities',JSON.stringify(info.capabilities));
 reload=()=>request('POST','/refresh',{});close=()=>request('DELETE','');navigate=url=>request('POST','/url',{url});
 evaluate=script=>request('POST','/execute/sync',{script,args:[]});
 tapEntry=async()=>{
   const selector='[aria-label="Chọn chức năng"] [role=tab]:last-child';
   const el=await request('POST','/element',{using:'css selector',value:selector});
   await evaluate(`const el=document.querySelector('${selector}');el.scrollIntoView({block:"center",behavior:"instant"});window.__qaPointer=null;document.addEventListener('pointerdown',e=>{window.__qaPointer={x:e.clientX,y:e.clientY,onTab:el.contains(e.target),trusted:e.isTrusted};},true);return true`);
   await sleep(900);
   const center=await evaluate(`const el=document.querySelector('${selector}');const r=el.getBoundingClientRect();const x=Math.round(r.left+r.width/2),y=Math.round(r.top+r.height/2);return {x,y,hit:el.contains(document.elementFromPoint(x,y))}`);
   assert.ok(center.hit,'Another page element covers the editorial tab');
   await request('POST','/element/'+Object.values(el)[0]+'/click',{});
   for(let i=0;i<8;i++){if(await evaluate('return location.hash==="#editorial"'))return;if(await evaluate('return !!window.__qaPointer'))break;await sleep(300);}
   const pointer=await evaluate('return window.__qaPointer');
   if(!pointer || pointer.onTab) return;
   assert.ok(pointer.trusted,'Expected a trusted Safari touch');
   // safaridriver can include browser chrome in the touch origin on Simulator.
   // Correct only a measured coordinate error. A tap landing on the tab must work as-is.
   const x=Math.round(2*center.x-pointer.x),y=Math.round(2*center.y-pointer.y);
   console.log('::notice title=Safari touch coordinates::'+JSON.stringify({center,pointer,next:[x,y]}));
   await request('POST','/actions',{actions:[{type:'pointer',id:'realFinger',parameters:{pointerType:'touch'},actions:[{type:'pointerMove',duration:0,origin:'viewport',x,y},{type:'pointerDown',button:0},{type:'pause',duration:120},{type:'pointerUp',button:0}]}]});
   for(let i=0;i<16;i++){if(await evaluate('return window.__qaPointer?.onTab && window.__qaPointer?.trusted && location.hash==="#editorial"'))return;await sleep(200);}
   throw Error('Measured Safari tap did not activate the target: '+JSON.stringify(await evaluate('return {pointer:window.__qaPointer,hash:location.hash}')));
 };
}
async function androidDriver(){
 const {chromium}=await import('@playwright/test');
 const adb=(...args)=>execFileSync('adb',args,{encoding:'utf8',timeout:12000}).trim();
 console.log('Android',adb('shell','getprop','ro.build.version.release'),adb('shell','pm','path','com.android.chrome'));
 adb('shell','am','set-debug-app','--persistent','com.android.chrome');
 adb('shell','echo "chrome --disable-fre --no-first-run --no-default-browser-check --remote-debugging-port=0" > /data/local/tmp/chrome-command-line');
 adb('shell','am','force-stop','com.android.chrome');
 adb('shell','am','start','-a','android.intent.action.VIEW','-d',base,'com.android.chrome');
 adb('forward','tcp:9222','localabstract:chrome_devtools_remote');
 let connected=false;
 for(let n=0;n<22;n++){
   try {const j=await(await fetch('http://127.0.0.1:9222/json/version',{signal:AbortSignal.timeout(900)})).json(); if(j.webSocketDebuggerUrl){connected=true;console.log('Chrome',j.Browser);break;}} catch {}
   if(n%3===0){
     try {
       adb('shell','uiautomator','dump','/sdcard/window.xml');const xml=adb('shell','cat','/sdcard/window.xml');
       const nodes=xml.match(/<node [^>]+>/g)||[];
       const btn=nodes.find(v=>/terms_accept|negative_button|signin_fre_dismiss|button_secondary|Use without an account|Accept &amp; continue|No thanks|Continue without an account/.test(v));
       const m=btn?.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
       if(m)adb('shell','input','tap',String(Math.floor((+m[1]+ +m[3])/2)),String(Math.floor((+m[2]+ +m[4])/2)));
       else console.log('Chrome activity',adb('shell','dumpsys activity activities | grep mResumedActivity | head -1').slice(0,140));
     }catch{}
   }
   await sleep(800);
 }
 assert.ok(connected,'Chrome Android debugging socket unavailable');
 const browser=await chromium.connectOverCDP('http://127.0.0.1:9222',{timeout:20000});
 const ctx=browser.contexts()[0];const p=ctx.pages()[0]||await ctx.newPage();
 reload=()=>p.reload({waitUntil:'domcontentloaded'});close=()=>browser.close();navigate=url=>p.goto(url,{waitUntil:'domcontentloaded',timeout:30000});
 evaluate=script=>p.evaluate('(()=>{'+script+'})()');
 tapEntry=()=>p.getByRole('tab',{name:'Biên tập chuyên sâu'}).click();
}
async function wait(check,timeout=30000){const start=Date.now();while(Date.now()-start<timeout){try{if(await evaluate(check))return;}catch(e){if(!/context was destroyed|browsing context|navigation/i.test(e.message))throw e;}await sleep(100);}throw Error('Timed out: '+check+' / '+await evaluate('return document.body.innerText.slice(0,500)'));}
async function click(name){const body='const el=[...document.querySelectorAll("button")].find(x=>x.offsetWidth && x.textContent.trim()==='+JSON.stringify(name)+');';await wait(body+'return !!el');await evaluate(body+'el.click();');}
async function fill(sel,text){await evaluate('const el=document.querySelector('+JSON.stringify(sel)+');el.focus(); Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set.call(el,'+JSON.stringify(text)+');el.dispatchEvent(new Event("input",{bubbles:true}));');}
try{
 let version;
 for(let i=0;i<60;i++){try{version=(await(await fetch(base+'/api/status?qa='+Date.now())).json()).version;}catch{}if(version==='7.1.6')break;await sleep(10000);}
 assert.equal(version,'7.1.6','Target release on the production domain');
 await (os==='ios'?iosDriver():androidDriver());
 const entry='return !!document.querySelector(\'[aria-label="Chọn chức năng"] [role=tab]:last-child\')';
 const ready='return !!document.querySelector("textarea.ed-paper")';
 const text='Dây đai dùng để đóng kiện hàng. Biên tập viên kiểm tra nguồn và lưu bản tiếng Việt trước khi gửi duyệt.';
 console.log('Session ready');const start=Date.now();await navigate(base+path);await wait(ready);
 const direct=Date.now()-start;console.log('Draft ready',direct);
 const ua=await evaluate('return navigator.userAgent');console.log('::notice title=Browser identity::'+ua);assert.match(ua,os==='ios'?/iPhone.*Safari/:/Android.*Chrome/);
 await fill('textarea.ed-paper',text);await wait('return document.body.innerText.includes("Đã lưu trên trình duyệt này")');
 await reload();await wait(ready);await wait('return document.querySelector("textarea.ed-paper")?.value==='+JSON.stringify(text));
 await click('SEO Auditor');await wait('return document.body.innerText.includes("Hệ thống đề mục")');
 const overflowing=[];console.log('::notice title=Build::'+await evaluate('return [...document.scripts].map(s=>s.src).filter(Boolean).join(",")'));
 const codec=await evaluate('const c=document.createElement("canvas");return c.toDataURL("image/webp").split(",")[0]');console.log('::notice title=Canvas WebP::'+codec);
 for(const name of ['Kế hoạch','Ảnh SEO','Duyệt bài','Bản thảo']){await click(name);const layout=await evaluate('const w=document.documentElement.clientWidth;return {w,sw:document.documentElement.scrollWidth,el:[...document.querySelectorAll("*")].filter(e=>e.getBoundingClientRect().right>w+1).slice(0,12).map(e=>[e.tagName,e.className.baseVal??e.className,Math.round(e.getBoundingClientRect().right)])}');if(layout.sw>layout.w+1){console.log('::notice title=Width probes::'+JSON.stringify(await evaluate(`const out={};for(const selector of ['.ed-articlebar select','.ed-articlebar','.ed-workspace','.hero','.niotech-orb','body > #root']){const el=document.querySelector(selector);if(el){const prev=el.style.display;el.style.display='none';out[selector]=document.documentElement.scrollWidth;el.style.display=prev;}}return out`)));overflowing.push(name);console.log('::warning title=Layout::'+name+' '+JSON.stringify(layout))};}
 await navigate(base+'/');await wait(entry);const tapped=Date.now();await tapEntry();console.log('::notice title=Tap result::'+JSON.stringify(await evaluate('return {hash:location.hash,active:document.querySelector("[role=tab][aria-selected=true]")?.textContent}')));await wait(ready);const viaTab=Date.now()-tapped;
 assert.equal(await evaluate('return document.querySelector("textarea.ed-paper").value'),text);
 await click('Kế hoạch');await click('Nhập bảng');
 await fill('[aria-label="Dán kế hoạch"]','Từ khóa chính\tTiêu đề\nBáo giá balô\tGiá balô\nGiá balô\tBảng giá balô');
 await click('Nhập 2 bài');await click('Trùng từ khóa (1)');await wait('return document.body.innerText.includes("Ưu tiên kiểm tra gộp bài")');
 await click('Duyệt bài');await wait('return [...document.querySelectorAll("button")].some(b=>b.offsetWidth&&b.textContent.includes("Đăng nhập"))');
 await click('Ảnh SEO');
 await wait(`return !!document.querySelector('[aria-label="Chọn ảnh bài viết"]:enabled') && !document.querySelector(".im-studio fieldset:disabled")`);
 await evaluate(`const bytes=Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAKAAAABaCAIAAACwpMoFAAAA60lEQVR4nO3RAQkAIBDAwA9hRTsY3xQijIMLMNisswmb7wU8ZXCcwXEGxxkcZ3CcwXEGxxkcZ3CcwXEGxxkcZ3CcwXEGxxkcZ3CcwXEGxxkcZ3CcwXEGxxkcZ3CcwXEGxxkcZ3CcwXEGxxkcZ3CcwXEGxxkcZ3CcwXEGxxkcZ3CcwXEGxxkcZ3CcwXEGxxkcZ3CcwXEGxxkcZ3CcwXEGxxkcZ3CcwXEGxxkcZ3CcwXEGxxkcZ3CcwXEGxxkcZ3CcwXEGxxkcZ3CcwXEGxxkcZ3CcwXEGxxkcZ3CcwXEGxxkcZ3CcwXEGxxm82y7KFvdNfTmR/QAAAABJRU5ErkJggg=="),c=>c.charCodeAt(0));const dt=new DataTransfer();dt.items.add(new File([bytes],"mau-kien.png",{type:"image/png"}));const input=document.querySelector('[aria-label="Chọn ảnh bài viết"]');input.files=dt.files;input.dispatchEvent(new Event("change",{bubbles:true}));return true`);
 const photoResult=await (async()=>{await wait('return [...document.querySelectorAll("button")].some(b=>b.textContent.trim()==="Tải WebP"&&!b.disabled)||!!document.querySelector(".im-alert")||document.querySelector(".im-canvas")?.innerText.includes("Không thể")',35000);return evaluate('return {download:[...document.querySelectorAll("button")].some(b=>b.textContent.trim()==="Tải WebP"&&!b.disabled),alert:document.querySelector(".im-alert,[role=alert],.im-canvas [role=status]")?.textContent}');})();
 console.log('::notice title=Image SEO::'+JSON.stringify(photoResult));assert.ok(photoResult.download,'Image SEO: '+photoResult.alert);
 await evaluate(`document.addEventListener("click",e=>{const a=e.target.closest("a[download]");if(!a)return;e.preventDefault();fetch(a.href).then(r=>r.blob()).then(async b=>{const bytes=new Uint8Array(await b.arrayBuffer());document.documentElement.dataset.qaExport=JSON.stringify({name:a.download,type:b.type,riff:String.fromCharCode(...bytes.slice(0,4)),format:String.fromCharCode(...bytes.slice(8,12))});});},true);return true`);
 await click('Tải WebP');await wait('return !!document.documentElement.dataset.qaExport');const exported=await evaluate('return JSON.parse(document.documentElement.dataset.qaExport)');assert.equal(exported.riff,'RIFF');assert.equal(exported.format,'WEBP');assert.equal(exported.type,'image/webp');console.log('::notice title=WebP file::'+JSON.stringify(exported));
 await click('Kế hoạch');await click('Ảnh SEO');await wait('return [...document.querySelectorAll("button")].some(b=>b.textContent.trim()==="Tải WebP"&&!b.disabled)');
 await reload();await wait(ready);await click('Ảnh SEO');
 await wait('return [...document.querySelectorAll("button")].some(b=>b.textContent.trim()==="Tải WebP"&&!b.disabled)');
 console.log('::notice title=Mobile drafts and photos::Persisted draft, image and WebP preview after full reload');
 await click('Viết lại tự nhiên');await wait(`return !!document.querySelector('textarea[aria-label="Nội dung gốc cần tối ưu"]')`);
 await fill('textarea[aria-label="Nội dung gốc cần tối ưu"]',text);await click('Kiểm tra nhanh');await wait('return !!document.querySelector(".diag-section")');
 await click('Kiểm tra Đạo văn');await click('So sánh với bài mẫu / đối thủ');await fill('[aria-label="Văn bản cần kiểm tra đạo văn"]',text);await fill('[aria-label="Nội dung bài nguồn đối chiếu số 1"]',text);await click('So sánh Nguồn ngay');await wait('return !!document.querySelector(".cg-sent-exact")');
 console.log('::notice title=Mobile writing and SEO::Quick audit, exact match and source comparison passed');
 const metrics=await evaluate('return {width:innerWidth,asset:performance.getEntriesByType("resource").map(e=>e.name).find(s=>s.includes("/assets/main-"))?.split("/").pop()}');
 const message=JSON.stringify({os,ua,direct,viaTab,...metrics,passed:'deep link, Vietnamese edit, IndexedDB reload, SEO audit, four panels, reopen, TSV, keyword comparison, review entry, PNG to WebP'});
 console.log('::notice title=Native mobile QA::'+message);assert.deepEqual(overflowing,[]);
} catch(e){console.error('::error title=Native mobile QA::'+String(e.message).slice(0,1200).replaceAll('\n',' '));process.exitCode=1;}
finally{await close();}
