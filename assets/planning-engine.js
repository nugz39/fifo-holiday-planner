function dayNumber(value){if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))throw Error("Choose a valid date.");const ms=Date.parse(value+"T00:00:00Z");if(!Number.isFinite(ms)||new Date(ms).toISOString().slice(0,10)!==value)throw Error("Choose a valid date.");return ms/86400000;}

function dayISO(n){return new Date(n*86400000).toISOString().slice(0,10);}

function roster(config){const anchor=dayNumber(config.start),on=Number(config.on),off=Number(config.off);if(![on,off].every(n=>Number.isInteger(n)&&n>=1&&n<=90))throw Error("Roster lengths must be 1–90 days.");return {anchor,on,off};}

function status(r,n){if(n<r.anchor)return "unknown";return (n-r.anchor)%(r.on+r.off)<r.on?"work":"off";}

function plan(r,depart,nights,out,back){if(![depart,nights,out,back].every(Number.isInteger)||nights<1||nights>90||out<0||back<0||out>30||back>30)throw Error("Check travel duration and buffers.");const first=depart-out,last=depart+nights+back;if(first<r.anchor)return null;let leave=[];for(let n=first;n<=last;n++)if(status(r,n)==="work")leave.push(dayISO(n));let start=first,end=last;while(start>r.anchor&&status(r,start-1)==="off")start--;while(status(r,end+1)==="off")end++;return {depart:dayISO(depart),returnDate:dayISO(depart+nights),leave,daysOff:end-start+1,offStart:dayISO(start),next:dayISO(end+1),nights};}

function bestPlans(r,{start,end,minNights=3,maxLeave=14,out=1,back=1,limit=8}){const a=dayNumber(start),b=dayNumber(end);if(b<a||b-a>370||!Number.isInteger(minNights)||minNights<1||minNights>90||!Number.isInteger(maxLeave)||maxLeave<0||maxLeave>90||!Number.isInteger(limit)||limit<1||limit>100)throw Error("Choose a date range of up to one year and valid leave limits.");const results=[];for(let d=Math.max(a,r.anchor+out);d+minNights<=b;d++){let best=null;for(let n=minNights;n<=Math.min(90,b-d);n++){const p=plan(r,d,n,out,back);if(p.leave.length>maxLeave)break;best=p;}if(best)results.push(best);}results.sort((x,y)=>y.nights-x.nights||x.leave.length-y.leave.length||x.depart.localeCompare(y.depart));const selected=[];for(const p of results){if(selected.some(q=>p.depart<=q.returnDate&&p.returnDate>=q.depart))continue;selected.push(p);if(selected.length>=limit)break;}return selected;}

if(typeof module!=='undefined'&&module.exports)module.exports={dayNumber,dayISO,roster,status,plan,bestPlans};
else globalThis.SwingAwayPlanner={dayNumber,dayISO,roster,status,plan,bestPlans};
