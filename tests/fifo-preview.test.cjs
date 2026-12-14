const assert=require('node:assert/strict');const {preview}=require('../assets/fifo-preview.js');
const engine=require('../assets/planning-engine.js');
const base={on:14,off:7,anchor:'2027-01-04',month:'2027-01',nights:4,leave:0};
assert.deepEqual(preview(base,'2027-01-01'),{depart:'2027-01-19',returnDate:'2027-01-23',nights:4,leave:0});
assert.deepEqual(preview({...base,nights:7,leave:3},'2027-01-01'),{depart:'2027-01-16',returnDate:'2027-01-23',nights:7,leave:3});
assert.equal(preview({...base,nights:7,leave:0},'2027-01-01'),null);
assert.throws(()=>preview({...base,anchor:'2027-02-30'},'2027-01-01'));
assert.throws(()=>preview({...base,month:'2026-12'},'2027-01-01'));
for(const [on,off] of [[14,7],[14,14],[8,6],[7,7],[3,5],[28,14]])for(const nights of [3,7,10])for(const leave of [0,3,7]){
const q={...base,on,off,nights,leave};const p=preview(q,'2027-01-01');
if(p){const checked=engine.plan(engine.roster({start:q.anchor,on,off}),engine.dayNumber(p.depart),nights,1,1);assert.equal(p.leave,checked.leave.length);assert.ok(p.leave<=leave);assert.equal(p.returnDate,checked.returnDate)}
}
console.log('PASS preview calculation, custom roster, bounds, no-fit and existing engine parity');
