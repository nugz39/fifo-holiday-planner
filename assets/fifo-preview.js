(function(){
'use strict';
const $=id=>document.getElementById(id);
const day=86400000;
function today(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function dayNumber(s){if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))throw Error('Choose a valid roster date.');const v=Date.parse(s+'T00:00:00Z');if(!Number.isFinite(v)||new Date(v).toISOString().slice(0,10)!==s)throw Error('Choose a valid roster date.');return v/day}
const iso=n=>new Date(n*day).toISOString().slice(0,10);
function integer(value,min,max,label){const n=Number(value);if(value===''||value===null||!Number.isInteger(n)||n<min||n>max)throw Error('Check '+label+'.');return n}
// Preview only: one exact-duration window, minimum leave, earliest tie. No paid report or checkout in public code.
function preview(input,now){
 const on=integer(input.on,1,90,'days on'),off=integer(input.off,1,90,'days off'),nights=integer(input.nights,1,30,'holiday nights'),maxLeave=integer(input.leave,0,30,'available leave'),anchor=dayNumber(input.anchor),current=dayNumber(now);
 if(anchor<current-366||anchor>current+366)throw Error('Choose a roster start within one year of today.');
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(input.month))throw Error('Choose a travel month.');
 const month=dayNumber(input.month+'-01'),monthEnd=Date.UTC(Number(input.month.slice(0,4)),Number(input.month.slice(5)),1)/day-1;
 if(monthEnd<current||month>current+366)throw Error('Choose a travel month within the next year.');
 const first=Math.max(month,current+1,anchor+1),last=monthEnd-nights;
 let best=null;
 for(let start=first;start<=last;start++){
  let leave=0;
  for(let n=start-1;n<=start+nights+1;n++)if((n-anchor)%(on+off)<on)leave++;
  if(leave<=maxLeave&&(!best||leave<best.leave))best={depart:iso(start),returnDate:iso(start+nights),nights,leave};
 }
 return best;
}
if(typeof module!=='undefined'&&module.exports){module.exports={preview};return}
const form=$('fifoPreviewForm');if(!form)return;
const start=$('previewAnchor'),month=$('previewMonth'),result=$('previewResult'),error=$('previewError');
const now=today();month.min=now.slice(0,7);month.max=new Date((dayNumber(now)+366)*day).toISOString().slice(0,7);
start.min=iso(dayNumber(now)-366);start.max=iso(dayNumber(now)+366);
function toggleCustom(){const custom=$('previewRoster').value==='custom';$('previewCustom').hidden=!custom;$('previewOn').required=custom;$('previewOff').required=custom}
toggleCustom();
form.addEventListener('input',()=>{result.hidden=true;error.textContent='';toggleCustom()});
function pretty(v){return new Intl.DateTimeFormat('en-AU',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(v+'T00:00:00Z'))}
form.addEventListener('submit',e=>{e.preventDefault();result.hidden=true;error.textContent='';try{
 const pattern=$('previewRoster').value==='custom'?[$('previewOn').value,$('previewOff').value]:$('previewRoster').value.split(',');
 const p=preview({on:pattern[0],off:pattern[1],anchor:start.value,month:month.value,nights:$('previewNights').value,leave:$('previewLeave').value},today());
 if(!p){error.textContent='No dates fit those settings. Try fewer nights, more available leave or another month.';return}
 $('previewDates').textContent=pretty(p.depart)+' – '+pretty(p.returnDate);
 $('previewResultNights').textContent=p.nights+' '+(p.nights===1?'night':'nights')+' away';
 $('previewResultLeave').textContent=p.leave===0?'No annual leave shifts':p.leave+' annual leave '+(p.leave===1?'shift':'shifts');
 result.hidden=false;result.focus({preventScroll:true});result.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
}catch(err){error.textContent=err.message}});
})();