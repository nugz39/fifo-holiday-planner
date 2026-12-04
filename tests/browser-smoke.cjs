const assert=require('node:assert/strict');
const { chromium }=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost');
 if(u.pathname==='/api/travel'){const kind=u.searchParams.get('kind');res.setHeader('Content-Type','application/json');return res.end(JSON.stringify({status:'ok',source:'TEST FIXTURE ONLY',retrievedAt:new Date().toISOString(),results:[{name:kind==='flights'?'Fixture flight':'Fixture hotel',details:'Synthetic test only',price:123}]}));}
 const file=path.resolve(root,u.pathname==='/'?'index.html':'.'+u.pathname);
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.statusCode=404;return res.end();}
 res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':'text/html');res.end(fs.readFileSync(file));
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--no-sandbox']});
 try{
 const output=path.join(root,'test-screenshots');fs.mkdirSync(output,{recursive:true});
 for(const [name,width,height] of [['desktop',1440,900],['mobile',390,844]]){
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,reducedMotion:'reduce',colorScheme:'light'});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>route.request().url().startsWith('http://127.0.0.1:')?route.continue():route.abort());
 await page.goto('http://127.0.0.1:'+server.address().port);
 assert.equal(await page.locator('#annualCalendar .annual-month').count(),1);
 await page.locator('#calendarView').selectOption('year');assert.equal(await page.locator('#annualCalendar .annual-month').count(),12);
 await page.locator('#calendarView').selectOption('month');await page.locator('#calendarNext').click();assert.equal(await page.locator('#calendarPrev').isEnabled(),true);
 await page.locator('#leaveForm button[type=submit]').click();assert.ok(await page.locator('#leaveResults .leave-result').count()>0);
 await page.locator('#reverseForm button[type=submit]').click();assert.ok(await page.locator('#reverseResults .leave-result').count()>0);
 await page.locator('#pattern').selectOption('14,14');await page.locator('#form button[type=submit]').click();
 assert.equal(await page.locator('#windows .win').count(),6);
 assert.ok(await page.locator('#destinations .dest').count()>1);
 const buttons=page.locator('#destinations .tripbutton');
 await buttons.nth(0).click();await page.locator('#fare').fill('500');
 await page.locator('#findFlights').click();await page.locator('#flightResults').getByText('Fixture flight').waitFor();
 await page.locator('#findHotels').click();await page.locator('#hotelResults').getByText('Fixture hotel').waitFor();assert.equal(await page.locator('#flightResults').getByText('Fixture flight').count(),1);
 await page.locator('#closeTrip').click();await buttons.nth(1).click();assert.equal(await page.locator('#fare').inputValue(),'');
 await page.locator('#closeTrip').click();await buttons.nth(0).click();assert.equal(await page.locator('#fare').inputValue(),'500');
 await page.locator('#save').click();assert.equal(await page.evaluate(()=>!!localStorage.getItem('swingaway-roster-v1')),true);
 await page.locator('#annual').evaluate(e=>e.scrollIntoView({block:'start'}));await page.screenshot({path:path.join(output,name+'-calendar.png')});
 await page.locator('#leavePlanner').evaluate(e=>e.scrollIntoView({block:'start'}));await page.screenshot({path:path.join(output,name+'-leave.png')});
 await page.locator('#themeToggle').click();assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
 await page.locator('#annual').evaluate(e=>e.scrollIntoView({block:'start'}));await page.screenshot({path:path.join(output,name+'-dark.png')});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow: '+name);
 assert.deepEqual(errors,[]);await page.close();console.log('PASS '+name+' rendered browser interactions (mock travel provider; zero live searches)');
 }
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
