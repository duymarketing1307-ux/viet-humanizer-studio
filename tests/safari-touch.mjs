import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
const base='https://viethumanizer.io.vn';
const path='/#editorial';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const os=process.argv[2]; console.log('Start',os); let navigate, reload, evaluate, tapEntry, command, close = async()=>{};
async function iosDriver(){
 const uri='http://127.0.0.1:4444';let session='';
 async function request(method,route,data){const r=await fetch(uri+session+route,{method,headers:{'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined});const j=await r.json();if(!r.ok)throw Error(j.value?.message||'HTTP '+r.status);return j.value;}
 let info;for(let n=0;n<3;n++){try{info=await request('POST','/session',{capabilities:{alwaysMatch:{browserName:'Safari',platformName:'iOS','safari:useSimulator':true,'safari:deviceUDID':process.env.IOS_UDID,pageLoadStrategy:'eager'}}});break;}catch(e){if(n===2)throw e;console.log('Retrying Safari connection',e.message);execFileSync('xcrun',['simctl','launch',process.env.IOS_UDID,'com.apple.mobilesafari']);await sleep(2500);}}
 session='/session/'+info.sessionId;command=request;console.log('Capabilities',JSON.stringify(info.capabilities));
 reload=()=>request('POST','/refresh',{});close=()=>request('DELETE','');navigate=url=>request('POST','/url',{url});
 evaluate=script=>request('POST','/execute/sync',{script,args:[]});
 tapEntry=async()=>{const el=await request('POST','/element',{using:'css selector',value:'[aria-label="Chọn chức năng"] [role=tab]:last-child'});await evaluate('const el=document.querySelector(\'[aria-label="Chọn chức năng"] [role=tab]:last-child\');el.scrollIntoView({block:"center",behavior:"instant"});return true'.replaceAll('INVALID',''));await sleep(500);await request('POST','/element/'+Object.values(el)[0]+'/click',{});};
}

const selector='[aria-label="Chọn chức năng"] [role=tab]:last-child';
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function examine(){
 return await evaluate(`const el=document.querySelector('${selector}');const v=visualViewport;const r=el.getBoundingClientRect();const x=Math.round(r.left+r.width/2),y=Math.round(r.top+r.height/2);const hit=document.elementFromPoint(x,y);return {x,y,hit:hit?.closest('button,a')?.textContent,tag:hit?.tagName,hash:location.hash,scale:v.scale,offset:[v.offsetLeft,v.offsetTop],screen:[innerWidth,innerHeight],events:window.__tapEvents,selected:document.querySelector('[role=tab][aria-selected=true]')?.textContent,ready:!!document.querySelector('textarea.ed-paper')}`);
}
async function inspectTap(mode){
 await evaluate(`const el=document.querySelector('${selector}');el.scrollIntoView({block:"center",behavior:"instant"});if (!window.__tapEvents){window.__tapEvents=[];for (const event of ["touchstart","touchend","pointerdown","pointerup","click"]) document.addEventListener(event,e=>{const p=e.changedTouches?.[0]??e;window.__tapEvents.push([event,e.target.tagName,e.target.closest('button,a')?.textContent,p.clientX,p.clientY]);},true);}window.__tapEvents.length=0;return true`);
 await pause(1000);
 const before=await examine();console.log('::notice title=Before '+mode+'::'+JSON.stringify(before));
 if(mode==='element')await tapEntry();
 else {await command('POST','/actions',{actions:[{type:'pointer',id:'finger',parameters:{pointerType:'touch'},actions:[{type:'pointerMove',duration:0,origin:'viewport',x:before.x,y:before.y},{type:'pointerDown',button:0},{type:'pause',duration:120},{type:'pointerUp',button:0}]}]});}
 let state;for(let i=0;i<10;i++){state=await examine();if(state.ready)break;await pause(300);}
 console.log('::notice title=After '+mode+'::'+JSON.stringify(state));
 return state.ready&&state.hash==='#editorial';
}
async function home(){
 await navigate(base+'/?qa-tap='+Date.now());
 for(let i=0;i<30;i++){if(await evaluate(`return !!document.querySelector('${selector}')`))return;await pause(400);}
 throw Error('Missing editorial tab');
}
try{
 await iosDriver();await home();await inspectTap('element');
 await home();const realTap=await inspectTap('touch');
 if(!realTap){
   await evaluate(`const el=document.querySelector('${selector}'); const style=document.createElement('style');style.textContent='.hero.anim-up,.hero .anim-up {animation:none !important;transform:none !important}';document.head.append(style);return true`);await inspectTap('touch');
   await evaluate(`const el=document.querySelector('${selector}');const link=document.createElement('a');link.href='#editorial';link.className=el.className;link.setAttribute('role','tab');link.textContent=el.textContent;el.replaceWith(link);return true`);await inspectTap('touch');
 }
 assert.ok(realTap,'Single native touch on the production tab did not open the studio');
 await evaluate(`const t=document.querySelector('textarea.ed-paper');t.focus();document.execCommand('insertText',false,'Bản thảo tiếng Việt');return true`);await pause(700);
 await navigate(base+'/');for(let i=0;i<20;i++){if(await evaluate(`return document.querySelector('[role=tab][aria-selected=true]')?.textContent.includes('Viết lại tự nhiên')`))break;await pause(250);}
 const reopened=await inspectTap('touch');assert.ok(reopened,'Trusted touch after editing and returning to the homepage');console.log('::notice title=Native touch::Opened Content Studio');
}catch(e){console.error('::error title=Native touch::'+e.message);process.exitCode=1;}finally{await close();}
