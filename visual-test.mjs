import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { brotliDecompressSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';
import chromiumBinary from '@sparticuz/chromium';
const root=path.resolve('dist');
const contentTypes={'.html':'text/html; charset=utf-8','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.txt':'text/plain'};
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
if(await page.locator('.hero-photo').isVisible()===false)throw Error('Hero photo hidden '+name);

if(await page.locator('.hero-gallery .gallery-slide').count()!==5)throw Error('Expected five hero slides '+name);
const pause=page.locator('.gallery-pause');
if(await pause.getAttribute('aria-label')!=='Pause slideshow')throw Error('Autoplay not enabled '+name);
await pause.click();
if(await pause.getAttribute('aria-label')!=='Play slideshow')throw Error('Pause control failed '+name);
await page.locator('.gallery-dots button[data-slide="0"]').click();
await page.waitForFunction(()=>document.querySelector('.gallery-slide.is-active')?.dataset.place==='Nusa Dua, Bali');
await page.locator('.gallery-next').click();
await page.waitForFunction(()=>document.querySelector('.gallery-slide.is-active')?.dataset.place==='Phuket');
if(await page.locator('.gallery-caption strong').textContent()!=='Phuket')throw Error('Destination caption not updated '+name);
await page.locator('.gallery-prev').click();
await page.waitForFunction(()=>document.querySelector('.gallery-slide.is-active')?.dataset.place==='Nusa Dua, Bali');
await pause.click();
await page.mouse.move(0,0);
await page.locator('.hero-gallery').evaluate(el=>el.dispatchEvent(new MouseEvent('mouseleave')));
await page.waitForFunction(()=>document.querySelector('.gallery-slide.is-active')?.dataset.place==='Phuket',null,{timeout:12000});
await page.emulateMedia({reducedMotion:'reduce'});
await page.waitForFunction(()=>document.querySelector('.gallery-pause').getAttribute('aria-label')==='Play slideshow');
await page.locator('.gallery-dots button[data-slide="0"]').click();
await page.waitForFunction(()=>document.querySelector('.gallery-slide.is-active')?.dataset.place==='Nusa Dua, Bali');
await page.emulateMedia({reducedMotion:'no-preference'});
console.log('PASS '+name+' gallery five images, pause, previous/next, captions, automatic rotation and reduced motion');

if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2))throw Error('Horizontal overflow '+name);
if(await page.locator('.advanced').getAttribute('open')!==null)throw Error('Advanced controls expanded by default');
await page.screenshot({path:root+'/qa/'+name+'.png',fullPage:true,animations:'disabled'});
await page.locator('#pattern').selectOption('14,14');
await page.locator('#start').fill('2027-01-04');
await page.locator('#airport').selectOption('ADL');
await page.locator('.search-submit').click();
await page.locator('#results').waitFor({state:'visible'});
if(await page.locator('#windows .win').count()!==6)throw Error('Expected six windows');
if(await page.locator('#destinations .dest').count()===0)throw Error('No destinations');
await page.evaluate(async()=>{for(const img of document.images){img.loading='eager';await img.decode()}});
await page.locator('#destinations .tripbutton').first().click();
await page.locator('#tripBuilder').waitFor({state:'visible'});
await page.locator('#fare').fill('1000');await page.locator('#nightly').fill('100');await page.locator('#daily').fill('50');
if(!(await page.locator('#totalBudget').textContent()).includes('$'))throw Error('Budget output missing');
await page.locator('#themeToggle').click();
if(await page.locator('html').getAttribute('data-theme')!=='dark')throw Error('Dark mode toggle failed');
await page.locator('#planner').scrollIntoViewIfNeeded();await page.screenshot({path:root+'/qa/'+name+'-dark.png',fullPage:true,animations:'disabled'});
console.log('PASS '+name+' browser render, all visible photos, roster, trip budget and night mode');}finally{await browser.close().catch(()=>{});}
}
if(errors.length)throw Error(errors.join('\n'));
}finally{server.close()}
console.log('Desktop and mobile browser tests passed; screenshots saved in /qa/');
