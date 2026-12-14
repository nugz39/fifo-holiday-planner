'use strict';
const E=require('../assets/planning-engine.js');
const airports={ADL:'Adelaide',PER:'Perth',BNE:'Brisbane',SYD:'Sydney',MEL:'Melbourne',DRW:'Darwin',CNS:'Cairns',OOL:'Gold Coast',HBA:'Hobart',CBR:'Canberra',TSV:'Townsville',DPS:'Bali',SIN:'Singapore',HKT:'Phuket',NAN:'Fiji (Nadi)',HND:'Tokyo',ZQN:'Queenstown'};
const number=(v,min,max,label)=>{if(v===null||v===''||typeof v==='boolean'||!Number.isInteger(Number(v))||Number(v)<min||Number(v)>max)throw Error('Invalid '+label);return Number(v)};
const date=n=>E.dayISO(n);
function createPlan(input, today){
 const now=E.dayNumber(today),anchor=E.dayNumber(input.anchor),on=number(input.on,1,90,'days on'),off=number(input.off,1,90,'days off'),nights=number(input.nights,1,30,'holiday nights'),maxLeave=number(input.leave,0,30,'leave allowance');
 if(Math.abs(anchor-now)>366)throw Error('Roster anchor outside supported year');
 if(typeof input.month!=='string'||!/^\d{4}-(0[1-9]|1[0-2])$/.test(input.month))throw Error('Invalid travel month');
 const month=E.dayNumber(input.month+'-01'),end=Date.UTC(+input.month.slice(0,4),+input.month.slice(5),1)/86400000-1;
 if(end<now||month>now+366)throw Error('Travel month outside supported year');
 const origin=input.origin,destination=input.destination;
 if(!Object.hasOwn(airports,origin)||!Object.hasOwn(airports,destination)||origin===destination)throw Error('Choose distinct supported airports');
 const adults=number(input.adults,1,8,'adults');
 if(!Array.isArray(input.ages)||input.ages.length>4||adults+input.ages.length>9)throw Error('Invalid travellers');
 const ages=input.ages.map(a=>number(a,0,17,'child age'));
 if(ages.filter(a=>a<2).length>adults)throw Error('Each lap infant needs an accompanying adult');
 const roster=E.roster({start:input.anchor,on,off});
 const feasible=[];
 for(let d=Math.max(month,now+1,anchor+1);d+nights<=end;d++){
  const p=E.plan(roster,d,nights,1,1);
  if(p&&p.leave.length<=maxLeave)feasible.push(p);
 }
 feasible.sort((a,b)=>a.leave.length-b.leave.length||a.depart.localeCompare(b.depart));
 if(!feasible.length)throw Error('No matching dates for this holiday');
 const chosen=feasible[0];
 const describe=p=>{
  const depart=E.dayNumber(p.depart),back=E.dayNumber(p.returnDate);
  const calendar=[];
  for(let n=depart-1;n<=back+1;n++){
   const onShift=E.status(roster,n)==='work';
   calendar.push({date:date(n),roster:onShift?'Work':'R&R',leave:onShift,activity:n===depart-1?'Outbound buffer':n===back+1?'Return buffer':n===depart?'Depart':n===back?'Return home':'Holiday'});
  }
  return {...p,calendar};
 };
 // Alternatives are distinct departure dates for the same requested holiday.
 return {version:1,origin,destination,originName:airports[origin],destinationName:airports[destination],adults,ages,month:input.month,on,off,anchor:input.anchor,nights,maxLeave,primary:describe(chosen),alternatives:feasible.slice(1,5).map(describe)};
}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function renderReport(p,{sample=false}={}){
 const title=sample?'Sample FIFO holiday plan':'Your FIFO holiday plan';
 const dt=s=>new Intl.DateTimeFormat('en-AU',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(s+'T00:00:00Z'));
 const primary=p.primary;
 const range=x=>esc(dt(x.depart)+' – '+dt(x.returnDate));
 const leave=x=>x.leave.length?x.leave.map(dt).map(esc).join(', '):'None';
 const alternatives=p.alternatives.length?'<table><thead><tr><th>Travel dates</th><th>Leave shifts</th></tr></thead><tbody>'+p.alternatives.map(x=>'<tr><td>'+range(x)+'</td><td>'+x.leave.length+' — '+leave(x)+'</td></tr>').join('')+'</tbody></table>':'<p>No other departure dates fit these settings.</p>';
 return '<!doctype html><html lang="en-AU"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>'+title+' | SwingAway</title><style>*{box-sizing:border-box}body{font:16px/1.6 system-ui,sans-serif;background:#f7f8fa;color:#0f2942;margin:0}main{max-width:880px;margin:auto;padding:24px}header{background:#0f2942;color:white;border-radius:16px;padding:24px}h1{line-height:1.15;margin:8px 0}h2{margin:24px 0 8px}section{background:white;border:1px solid #d8e0e6;border-radius:12px;padding:20px;margin:16px 0}.metrics{display:flex;gap:20px;flex-wrap:wrap}.metrics strong{display:block;font-size:28px}.muted{color:#536575;font-size:14px}table{border-collapse:collapse;width:100%;font-size:14px;text-align:left}td,th{padding:8px 6px;border-bottom:1px solid #d8e0e6;vertical-align:top}tr.leave{background:#fff0e5}a{color:#14685f}.actions{display:flex;gap:16px;flex-wrap:wrap}button{font:inherit;background:#0f2942;color:#fff;border:0;border-radius:7px;padding:9px 14px;cursor:pointer}@media(max-width:450px){main{padding:12px}section,header{padding:14px}td,th{font-size:12px}}@media print{body{background:white}main{max-width:none;padding:0}.actions{display:none}section{break-inside:auto}tr{break-inside:avoid}header{color:#0f2942;background:white;border:1px solid #ccc}}</style></head><body><main><header><strong>SwingAway</strong><h1>'+title+'</h1><p>'+esc(p.originName)+' → '+esc(p.destinationName)+' · '+p.adults+' adults · '+p.ages.length+' children'+(p.ages.length?' (ages '+esc(p.ages.join(', '))+')':'')+'</p></header>'+(sample?'<p class="muted">Illustrative report using example dates and travellers. Not a customer booking or live quote.</p>':'')+'<section><h2>Recommended holiday</h2><div class="metrics"><div><strong>'+p.nights+'</strong>nights away</div><div><strong>'+primary.leave.length+'</strong>annual leave shifts</div></div><p><b>'+range(primary)+'</b></p><p>Request these rostered leave shifts: '+leave(primary)+'</p><p>Next scheduled work day after this break: '+esc(dt(primary.next))+'</p><p class="muted">Roster: '+p.on+' days on / '+p.off+' days off. First work swing '+esc(dt(p.anchor))+'. Maximum '+p.maxLeave+' leave shifts.</p></section><section><h2>Your day-by-day calendar</h2><table><thead><tr><th>Date</th><th>Roster</th><th>Plan</th></tr></thead><tbody>'+primary.calendar.map(x=>'<tr'+(x.leave?' class="leave"':'')+'><td>'+esc(dt(x.date))+'</td><td>'+esc(x.leave?'Annual leave':x.roster)+'</td><td>'+esc(x.activity)+'</td></tr>').join('')+'</tbody></table></section><section><h2>Alternative travel dates</h2>'+alternatives+'</section><section><h2>Booking checklist</h2><p>Confirm leave approval, flights that arrive home by the return date, accommodation check-in and check-out, transfers and travel insurance before booking.</p><div class="actions"><a href="https://www.trip.com/t/lonMXCoATX2" rel="sponsored noopener">Find flights</a><a href="https://www.trip.com/t/9UGIiIqATX2" rel="sponsored noopener">Find hotels</a><a href="https://www.trip.com/t/JRqQVquATX2" rel="sponsored noopener">Find packages</a></div><p class="muted">SwingAway may earn commission on eligible bookings. Booking partner links open their search pages; enter the dates above. No live fares or availability are guaranteed. Leave and changeovers must be confirmed with your employer.</p></section><div class="actions"><button type="button" onclick="window.print()">Print / Save as PDF</button><a href="/fifo-planner">Back to FIFO Planner</a></div></main></body></html>';
}
module.exports={createPlan,renderReport};
