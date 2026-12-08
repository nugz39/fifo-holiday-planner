import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { brotliDecompressSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';
import chromiumBinary from '@sparticuz/chromium';
const root=path.resolve('dist');
const contentTypes={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.txt':'text/plain'};
const server=http.createServer(async(req,res)=>{try{const pathname=new URL(req.url,'http://localhost').pathname;const filename=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));if(!filename.startsWith(root+'/'))throw Error('invalid path');const data=await fs.readFile(filename);res.writeHead(200,{'Content-Type':contentTypes[path.extname(filename)]||'application/octet-stream'});res.end(data)}catch{res.writeHead(404);res.end('Not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
const bin=await chromiumBinary.executablePath();
// Vercel build hosts are not Lambda runtimes; explicitly load bundled AL2023 shared libraries.
const libRoot='/tmp/swingaway-browser-libs';await fs.mkdir(libRoot,{recursive:true});
const archive=await fs.readFile('node_modules/@sparticuz/chromium/bin/al2023.tar.br');
execFileSync('tar',['-x','-C',libRoot],{input:brotliDecompressSync(archive)});
async function libraryDirs(dir){const result=[];const entries=await fs.readdir(dir,{withFileTypes:true});if(entries.some(e=>e.name.includes('.so')))result.push(dir);for(const e of entries){if(e.isDirectory())result.push(...await libraryDirs(path.join(dir,e.name)))}return result}
const dirs=await libraryDirs(libRoot);const env={...process.env,LD_LIBRARY_PATH:[...dirs,process.env.LD_LIBRARY_PATH||''].filter(Boolean).join(':')};console.log('Chromium bundled library directories: '+dirs.join(', '));
const launch=()=>chromium.launch({executablePath:bin,args:chromiumBinary.args,headless:true,env});await fs.mkdir(root+'/qa',{recursive:true});
const errors=[];
try{
for(const [name,width,height,mobile] of [['desktop',1440,1000,false],['mobile',390,844,true]]){
const browser=await launch();try{const ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile,colorScheme:'light'});const page=await ctx.newPage();page.on('pageerror',e=>errors.push(name+': '+e.message));await page.goto(base,{waitUntil:'networkidle',timeout:30000});
await page.evaluate(async()=>{for(const img of document.images){img.loading='eager';await img.decode()}await document.fonts.ready});
const check=(ok,msg)=>{if(!ok)throw Error(name+': '+msg)};
if(await page.locator('.hero-photo').isVisible()===false)throw Error('Hero photo hidden '+name);

if(await page.locator('.hero-gallery .gallery-slide').count()!==7)throw Error('Expected seven hero slides '+name);
check(await page.locator('#discover .feature-card').count()===6,'Six discovery cards');
check(await page.locator('#discover [data-destination="DPS"]').count()===1,'One Bali card');
check(await page.locator('#discover [data-destination="HND"]').count()===1,'Tokyo card');
const pause=page.locator('.gallery-pause');
if(await pause.getAttribute('aria-label')!=='Pause slideshow')throw Error('Autoplay not enabled '+name);
await pause.click();
if(await pause.getAttribute('aria-label')!=='Play slideshow')throw Error('Pause control failed '+name);
await page.locator('.gallery-dots button[data-slide="6"]').click();
await page.waitForFunction(()=>document.querySelector('.gallery-slide.is-active')?.dataset.place==='Tokyo');
await page.locator('.gallery-slide.is-active').evaluate(img=>img.decode());
await page.locator('.gallery-dots button[data-slide="0"]').click();
await page.waitForFunction(()=>document.querySelector('.gallery-slide.is-active')?.dataset.place==='Tanah Lot, Bali');
await page.locator('.gallery-next').click();
await page.waitForFunction(()=>document.querySelector('.gallery-slide.is-active')?.dataset.place==='Ubud, Bali');
if(await page.locator('.gallery-caption strong').textContent()!=='Ubud, Bali')throw Error('Destination caption not updated '+name);
await page.locator('.gallery-prev').click();
await page.waitForFunction(()=>document.querySelector('.gallery-slide.is-active')?.dataset.place==='Tanah Lot, Bali');
await pause.click();
await page.mouse.move(0,0);
await page.locator('.hero-gallery').evaluate(el=>el.dispatchEvent(new MouseEvent('mouseleave')));
await page.waitForFunction(()=>document.querySelector('.gallery-slide.is-active')?.dataset.place==='Ubud, Bali',null,{timeout:12000});
await page.emulateMedia({reducedMotion:'reduce'});
await page.waitForFunction(()=>document.querySelector('.gallery-pause').getAttribute('aria-label')==='Play slideshow');
await page.locator('.gallery-dots button[data-slide="0"]').click();
await page.waitForFunction(()=>document.querySelector('.gallery-slide.is-active')?.dataset.place==='Tanah Lot, Bali');
await page.emulateMedia({reducedMotion:'no-preference'});
console.log('PASS '+name+' gallery seven images, pause, previous/next, captions, automatic rotation and reduced motion');

if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2))throw Error('Horizontal overflow '+name);
if(await page.locator('.advanced').getAttribute('open')!==null)throw Error('Advanced controls expanded by default');
await page.screenshot({path:root+'/qa/'+name+'.png',fullPage:true,animations:'disabled'});

const year=new Date().getUTCFullYear()+1,anchor=year+'-01-04';
check(await page.locator('#fifo').isHidden()&&await page.locator('#travelForm').isVisible(),'FIFO optional by default');
check(await page.locator('#start').inputValue()===''&&await page.locator('#airport').inputValue()==='','Unconfirmed defaults');
await page.locator('[data-destination="DPS"]').click();
check((await page.locator('#travelDestination').inputValue()).includes('Bali'),'Public destination discovery');
await page.locator('#travelOrigin').fill('Adelaide (ADL)');
await page.locator('#travelStart').fill(year+'-02-01');await page.locator('#travelEnd').fill(year+'-02-10');
const modes=[['flights','lonMXCoATX2'],['hotels','9UGIiIqATX2'],['packages','JRqQVquATX2'],['cars','1Xh1XuxATX2'],['activities','QEGliHwATX2']];
await page.route('https://www.trip.com/t/**',route=>route.fulfill({status:200,contentType:'text/html',body:'<html><body>Trip.com outbound destination test</body></html>'}));
for(const [mode,code] of modes){
await page.goto(base+'/#travel',{waitUntil:'networkidle'});
await page.locator('[data-mode="'+mode+'"]').click();
const hasCabin=mode==='flights'||mode==='packages';
check(await page.locator('#travelCabin').isVisible()===hasCabin,'Cabin visibility '+mode);
if(hasCabin){await page.locator('#travelOrigin').fill('Adelaide (ADL)');await page.locator('#travelCabin').selectOption('Business')}
await page.locator('#travelDestination').fill('Bali (DPS)');await page.locator('#travelStart').fill(year+'-02-01');if(mode!=='activities')await page.locator('#travelEnd').fill(year+'-02-10');
check(await page.locator('#fifo').isHidden(),'No roster requirement '+mode);
check(await page.locator('#travelHandoff,#travelCopy').count()===0,'No intermediary confirmation or copy button');
const target='https://www.trip.com/t/'+code;
await Promise.all([page.waitForURL(target),page.locator('#travelSubmit').click()]);
check(page.url()===target,'One-click direct tracked navigation '+mode);
}
await page.goto(base+'/#travel',{waitUntil:'networkidle'});
await page.locator('[data-mode="flights"]').click();
await page.locator('#travelOrigin').fill('Adelaide (ADL)');await page.locator('#travelDestination').fill('Bali (DPS)');
await page.locator('#travelStart').fill(year+'-02-01');await page.locator('#travelEnd').fill(year+'-02-10');await page.locator('#travelAdults').fill('2');await page.locator('#travelChildren').fill('2');await page.locator('#travelAges').fill('1,3');await page.locator('#travelCabin').selectOption('Business');
const generated=await page.evaluate(()=>googleFlightSearch({origin:'ADL',destination:'DPS',start:document.querySelector('#travelStart').value,end:document.querySelector('#travelEnd').value,adults:2,ages:[1,3],cabin:'Business'}).href);
function decodeTop(url){const b=Buffer.from(new URL(url).searchParams.get('tfs'),'base64url');let i=0;const fields=[];function v(){let n=0,shift=0;while(i<b.length){const x=b[i++];n|=(x&127)<<shift;if(!(x&128))return n;shift+=7}throw Error('invalid varint')}while(i<b.length){const key=v(),type=key&7,id=key>>>3;if(type===0)fields.push([id,v()]);else if(type===2){const len=v();fields.push([id,b.subarray(i,i+len)]);i+=len}else throw Error('invalid wire type')}return fields}
const fields=decodeTop(generated);check(JSON.stringify(fields.filter(x=>x[0]===8).map(x=>x[1]))==='[1,1,2,4]','Two adults, one child and one lap infant');check(fields.some(x=>x[0]===9&&x[1]===3),'Business cabin encoded');check(fields.filter(x=>x[0]===3).length===2,'Outbound and return legs');
await page.route('https://www.google.com/travel/flights**',route=>route.fulfill({status:200,contentType:'text/html',body:'<html><body>Google Flights outbound test</body></html>'}));
await Promise.all([page.waitForURL(generated),page.locator('#compareGoogle').click()]);
await page.goto(base+'/#travel',{waitUntil:'networkidle'});check(await page.locator('#travelAges').inputValue()==='1,3'&&await page.locator('#travelCabin').inputValue()==='Business','Travel form retained after provider navigation');
await page.locator('#travelChildren').fill('0');
console.log('PASS '+name+' Google Flights age-aware passenger encoding and travel search restoration');
await page.locator('.fifo-promo a').click();await page.locator('#planner').waitFor({state:'visible'});
await page.locator('#pattern').selectOption('14,7');
await page.locator('#start').fill(anchor);
await page.locator('#airport').selectOption('ADL');
await page.locator('#destination').selectOption('DPS');
await page.locator('#children').fill('2');await page.locator('#childAges').fill('1,4');
await page.locator('.search-submit').click();
await page.locator('#holidayResults').waitFor({state:'visible'});
const first=page.locator('.holiday-card').first();
check((await first.textContent()).includes('Bali')&&(await first.textContent()).includes('No annual leave'),'Scenario A/E');
await first.getByText('Direct Trip.com booking links',{exact:true}).click();
check(await first.getByRole('link',{name:'Find flights'}).getAttribute('href')==='https://www.trip.com/t/lonMXCoATX2','Flights affiliate URL');
check(await first.getByRole('link',{name:'Find accommodation'}).getAttribute('href')==='https://www.trip.com/t/9UGIiIqATX2','Hotels affiliate URL');
check(await first.getByRole('link',{name:'Flight + hotel'}).getAttribute('href')==='https://www.trip.com/t/JRqQVquATX2','Packages affiliate URL');
await first.getByText('Activities and car hire',{exact:true}).click();
check(await first.getByRole('link',{name:'Attractions & tours'}).getAttribute('href')==='https://www.trip.com/t/QEGliHwATX2','Activities affiliate URL');
check(await first.getByRole('link',{name:'Car hire'}).getAttribute('href')==='https://www.trip.com/t/1Xh1XuxATX2','Car hire affiliate URL');
await first.getByText('Change dates or shorten this holiday',{exact:true}).click();
await first.locator('input[type=number]').fill('2');await first.getByRole('button',{name:'Update dates'}).click();
check((await first.textContent()).includes('2 nights'),'Shorten holiday');
await first.getByRole('button',{name:'Search travel with these dates'}).click();
await page.locator('#travelForm').waitFor({state:'visible'});
check((await page.locator('#travelOrigin').inputValue()).includes('ADL')&&(await page.locator('#travelDestination').inputValue()).includes('DPS')&&await page.locator('#travelChildren').inputValue()==='2'&&await page.locator('#travelAges').inputValue()==='1,4','FIFO to travel transfer');
check(await page.evaluate(()=>{const a=document.querySelector('#travelStart').value,b=document.querySelector('#travelEnd').value;return (Date.parse(b)-Date.parse(a))/86400000===2}),'Edited FIFO dates transferred');
check(await page.locator('#travelFifoNotice').isVisible(),'Return buffer notice');
await page.screenshot({path:root+'/qa/'+name+'-results.png',fullPage:true,animations:'disabled'});
await page.locator('.fifo-promo a').click();await page.locator('#planner').waitFor({state:'visible'});
await page.reload({waitUntil:'networkidle'});
check(await page.locator('#airport').inputValue()==='ADL'&&await page.locator('#destination').inputValue()==='DPS'&&await page.locator('#childAges').inputValue()==='1,4','Scenario D preferences restored');
await page.locator('#pattern').selectOption('14,14');await page.locator('#airport').selectOption('PER');await page.locator('#destination').selectOption('HKT');await page.locator('#children').fill('0');
await page.locator('.search-submit').click();await page.locator('#holidayResults').waitFor({state:'visible'});
check((await first.textContent()).includes('Phuket')&&(await first.textContent()).includes('11 nights'),'Scenario B');
await page.locator('#pattern').selectOption('8,6');
await page.locator('#resultDuration').selectOption('10');
await page.locator('#resultLeave').fill('8');await page.locator('#resultLeave').press('Tab');
await page.locator('#holidayResults').waitFor({state:'visible'});
const expected=await page.evaluate(()=>{const E=globalThis.SwingAwayPlanner,r=E.roster({start:document.querySelector('#start').value,on:8,off:6}),a=E.dayNumber(document.querySelector('#start').value);return Math.min(...Array.from({length:14},(_,i)=>E.plan(r,a+i+1,10,1,1).leave.length))});
check((await first.textContent()).includes('10 nights')&&(await first.textContent()).includes(expected+' rostered leave shifts'),'Scenario C exact minimum leave '+expected);
check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'Results overflow');
check(await page.locator('#annualCalendar .annual-day').count()>0,'Annual calendar engine loads');
console.log('PASS '+name+' direct one-click navigation for five Trip.com links (intercepted outbound requests), FIFO handoff, roster scenarios, leave engine and persistence');
await page.locator('#themeToggle').click();
if(await page.locator('html').getAttribute('data-theme')!=='dark')throw Error('Dark mode toggle failed');
await page.locator('#planner').scrollIntoViewIfNeeded();await page.screenshot({path:root+'/qa/'+name+'-dark.png',fullPage:true,animations:'disabled'});
console.log('PASS '+name+' browser render, all visible photos, booking workflow and night mode');}finally{await browser.close().catch(()=>{});}
}
if(errors.length)throw Error(errors.join('\n'));
}finally{server.close()}
console.log('Desktop and mobile browser tests passed; screenshots saved in /qa/');
