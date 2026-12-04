import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright-core';
import chromiumBinary from '@sparticuz/chromium';
const root=path.resolve('dist');
const contentTypes={'.html':'text/html; charset=utf-8','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.txt':'text/plain'};
const server=http.createServer(async(req,res)=>{try{const pathname=new URL(req.url,'http://localhost').pathname;const filename=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));if(!filename.startsWith(root+'/'))throw Error('invalid path');const data=await fs.readFile(filename);res.writeHead(200,{'Content-Type':contentTypes[path.extname(filename)]||'application/octet-stream'});res.end(data)}catch{res.writeHead(404);res.end('Not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;const browser=await chromium.launch({executablePath:await chromiumBinary.executablePath(),args:chromiumBinary.args,headless:true});await fs.mkdir(root+'/qa',{recursive:true});
const errors=[];
try{
for(const [name,width,height,mobile] of [['desktop',1440,1000,false],['mobile',390,844,true]]){
const ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile,colorScheme:'light'});const page=await ctx.newPage();page.on('pageerror',e=>errors.push(name+': '+e.message));await page.goto(base,{waitUntil:'networkidle',timeout:30000});
await page.evaluate(async()=>{for(const img of document.images){img.loading='eager';await img.decode()}await document.fonts.ready});
if(await page.locator('.hero-photo').isVisible()===false)throw Error('Hero photo hidden '+name);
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
await ctx.close();console.log('PASS '+name+' browser render, all visible photos, roster, trip budget and night mode');
}
if(errors.length)throw Error(errors.join('\n'));
}finally{await browser.close();server.close()}
console.log('Desktop and mobile browser tests passed; screenshots saved in /qa/');
