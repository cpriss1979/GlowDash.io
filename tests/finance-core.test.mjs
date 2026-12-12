import test from 'node:test';
import assert from 'node:assert/strict';
import '../cash-flow-core.js';
import '../finance-tools.js';
const C=globalThis.CashFlowCore,T=globalThis.FinanceTools;
const fixture=()=>({...C.init(),accounts:[{id:'checking',name:'Test Checking',type:'checking',opening:10000,asOf:'2026-01-01',cushion:0},{id:'savings',name:'Test Savings',type:'savings',opening:5000,asOf:'2026-01-01',cushion:0}]});
const rule=(extra={})=>({id:'salary',account:'checking',name:'Salary',amount:2000,start:'2026-01-02',frequency:'monthly',...extra});
const balances=(m,date='2026-01-10')=>{const f=C.forecast(m,date,0);return [...f.accounts,...f.savings].map(a=>a.current)};
test('independent balance sequence: expected, received, unpaid, pending, cleared, purchases, transfer, edit, delete, restore, undo, reconciliation, carry forward, serialization',()=>{
 const m=fixture();assert.deepEqual(balances(m),[10000,5000]);
 m.income.push(rule());assert.deepEqual(balances(m),[10000,5000]);
 const income=C.events(m,'2026-01-10')[0];m.overrides[income.id]={...income,status:'cleared'};assert.deepEqual(balances(m),[12000,5000]);
 m.bills.push(rule({id:'bill',name:'Bill',amount:3000,certainty:'verified'}));assert.deepEqual(balances(m),[12000,5000]);
 const bill=C.events(m,'2026-01-10').find(x=>x.kind==='bill');T.billPayment(m,C,bill,{date:'2026-01-03',status:'pending'});assert.deepEqual(balances(m),[12000,5000]);
 T.billPayment(m,C,m.overrides[bill.id],{date:'2026-01-04',status:'cleared'});assert.deepEqual(balances(m),[9000,5000]);
 m.ledger.push({id:'purchase',account:'checking',direction:'out',date:'2026-01-05',amount:1000});assert.deepEqual(balances(m),[8000,5000]);
 C.recordTransfer(m,{id:'move',from:'checking',to:'savings',date:'2026-01-06',amount:2500,status:'completed'},'2026-01-10');assert.deepEqual(balances(m),[5500,7500]);
 C.recordTransfer(m,{...m.transfers[0],amount:2000},'2026-01-10');assert.deepEqual(balances(m),[6000,7000]);
 const before=T.copy(m);m.transfers[0].deleted=true;assert.deepEqual(balances(m),[8000,5000]);T.undo(m,{changes:T.changes(before,m)});assert.deepEqual(balances(m),[6000,7000]);
 const prior=T.copy(m);m.ledger[0].amount=500;assert.deepEqual(balances(m),[6500,7000]);T.undo(m,{changes:T.changes(prior,m)});assert.deepEqual(balances(m),[6000,7000]);
 m.ledger.push({id:'adjustment',account:'checking',direction:'in',date:'2026-01-10',amount:300,reconciliationId:'reconcile'});assert.deepEqual(balances(m),[6300,7000]);
 assert.deepEqual(balances(m,'2026-02-28'),[6300,7000]);assert.deepEqual(balances(JSON.parse(JSON.stringify(m)),'2026-02-28'),[6300,7000]);
});
test('end-of-day starting balances include same-day transfers unless explicitly repaired',()=>{const m=fixture();C.recordTransfer(m,{id:'t',from:'checking',to:'savings',date:'2026-01-01',amount:2500,status:'completed'},'2026-01-01');assert.deepEqual(balances(m),[10000,5000]);C.recordTransfer(m,{...m.transfers[0]},'2026-01-01',{repairSides:['checking','savings']});assert.deepEqual(balances(m),[7500,7500]);C.recordTransfer(m,{...m.transfers[0]},'2026-01-01',{repairSides:['checking','savings']});assert.deepEqual(balances(m),[7500,7500]);assert.throws(()=>C.recordTransfer(m,{id:'bad',from:'checking',to:'savings',date:'2025-12-31',amount:100,status:'completed'},'2026-01-01'));});
test('cleared cutoff uses posting date even if nominal date is later',()=>{const m=fixture();m.overrides.x={id:'x',kind:'income',account:'checking',date:'2026-02-02',posted:'2026-01-05',status:'cleared',amount:2000};assert.deepEqual(balances(m),[12000,5000]);});
test('repeated schedule edits preserve historical unpaid rows and deleted exceptions',()=>{const m=fixture();const r=rule();m.income.push(r);C.reviseSchedule(m,r,{start:'2026-01-05',frequency:'monthly'},'2026-02-10');C.reviseSchedule(m,r,{start:'2026-01-06',frequency:'monthly'},'2026-03-10');assert.deepEqual(C.events(m,'2026-04-30').map(x=>x.date).sort(),['2026-01-02','2026-02-05','2026-03-06','2026-04-06']);});
test('positive weekday offset can cross prior schedule month for monthly recurrence',()=>{assert.deepEqual(C.occurrences(rule({start:'2026-02-01',frequency:'monthly',rule:'weekday:0:6:6'}),'2026-05-10'),['2026-02-06','2026-03-06','2026-04-03','2026-05-01']);});
test('linked payment restores bank entry on reopen without charging twice',()=>{const m=fixture();m.ledger.push({id:'bank',account:'checking',date:'2026-01-03',amount:3000,direction:'out'});const b={id:'bill',account:'checking',kind:'bill',amount:3000,date:'2026-01-03'};T.billPayment(m,C,b,{date:b.date,status:'cleared',ledgerId:'bank'});assert.deepEqual(balances(m),[7000,5000]);assert.throws(()=>T.billPayment(m,C,{...b,id:'another'},{date:b.date,status:'cleared',ledgerId:'bank'}));});
test('recurrences cover short months, leap year, weekly and biweekly without duplicates',()=>{for(const [frequency,start,end,expected] of [['monthly','2024-01-31','2024-04-30',['2024-01-31','2024-02-29','2024-03-31','2024-04-30']],['weekly','2026-01-26','2026-02-10',['2026-01-26','2026-02-02','2026-02-09']],['biweekly','2026-01-26','2026-02-10',['2026-01-26','2026-02-09']]])assert.deepEqual(C.occurrences(rule({frequency,start}),end),expected);});
test('deleted accounts suppress planned schedules, preserving recorded history',()=>{const m=fixture();m.income.push(rule());m.accounts[0].deleted=true;assert.equal(C.events(m,'2026-03-01').length,0);assert.deepEqual(balances(m),[5000]);});
test('recurring date edits retain cleared and skipped months without extra occurrences',()=>{const m=fixture(),r=rule();m.income.push(r);const first=C.events(m,'2026-01-31')[0];m.overrides[first.id]={...first,status:'cleared'};C.reviseSchedule(m,r,{start:'2026-01-08',frequency:'monthly'},'2026-01-10');assert.equal(C.events(m,'2026-01-31').length,1);const feb=C.events(m,'2026-02-28').find(x=>x.date==='2026-02-08');m.overrides[feb.id]={...feb,deleted:true};C.reviseSchedule(m,r,{start:'2026-01-12',frequency:'monthly'},'2026-02-10');assert.deepEqual(C.events(m,'2026-03-31').map(x=>x.date).sort(),['2026-01-02','2026-03-12']);assert.deepEqual(balances(m,'2026-03-31'),[12000,5000]);});
test('bill this-and-future edit preserves posted payment and shifts future schedule once',()=>{const m=fixture(),r=rule({id:'bill',certainty:'verified'});m.bills.push(r);const all=C.events(m,'2026-03-31');m.overrides[all[1].id]={...all[1],status:'cleared',posted:'2026-02-02'};T.splitBillRule(m,C,r,all[0],{...all[0],due:'2026-01-05',preferred:'2026-01-05',date:'2026-01-05',amount:3000},'replacement');assert.deepEqual(C.events(m,'2026-03-31',{byDue:true}).map(x=>[x.due,x.amount]).sort(),[['2026-01-05',3000],['2026-02-02',2000],['2026-03-05',3000]]);assert.deepEqual(balances(m,'2026-03-31'),[8000,5000]);});
test('historical opening snapshots preserve corrected dated transactions and tombstones',()=>{const m=fixture(),old=T.copy(m.accounts[0]);m.accounts[0]={...old,opening:12000,asOf:'2026-02-01',balanceVersion:'new'};m.audit=[{changes:[{key:'accounts',id:old.id,before:old,after:T.copy(m.accounts[0])}]}];m.ledger.push({id:'jan',date:'2026-01-15',direction:'in',account:'checking',amount:2000});assert.deepEqual(balances(T.balanceModelOn(m,'2026-01-31'),'2026-01-31'),[12000,5000]);assert.deepEqual(balances(m,'2026-02-02'),[12000,5000]);m.ledger[0].deleted=true;assert.deepEqual(balances(T.balanceModelOn(m,'2026-01-31'),'2026-01-31'),[10000,5000]);});
test('failed-edit rollback preserves references and prevents partial mutations',()=>{const m=fixture(),account=m.accounts[0],before=T.copy(m);account.opening=0;m.accounts.push({id:'partial'});m.overrides.bad={id:'bad'};T.restoreModel(m,before);assert.equal(m.accounts[0],account);assert.deepEqual(m,before);});

for(const kind of ['bill','income']){
 test(kind+' starts at the original boundary across revisions, saved plans and projections',()=>{
  const m=fixture(),r=rule({id:kind,start:'2026-03-15',certainty:'verified'});
  (kind==='bill'?m.bills:m.income).push(r);
  const row={kind,ruleId:r.id,account:r.account,amount:r.amount};
  m.overrides.old={...row,id:'old',date:'2026-01-10',status:'cleared',posted:'2026-01-10'};
  m.overrides.stale={...row,id:'stale',date:'2026-02-10',scheduled:'2026-02-10',status:'planned'};
  C.reviseSchedule(m,r,{start:'2026-02-15',frequency:'monthly'},'2026-02-01');
  assert.equal(r.originalStart,'2026-03-15');
  const snapshot=JSON.stringify(m),delta=kind==='bill'?-2000:2000;
  for(const horizon of [0,41,42,73]){
   const a=C.forecast(m,'2026-02-01',horizon).accounts[0];
   assert.equal(a.current,10000+delta);
   assert.equal(a.projected,10000+delta*(horizon<42?1:horizon<73?2:3));
   assert.ok(a.planning.every(x=>x.date>=r.originalStart));
  }
  assert.equal(JSON.stringify(m),snapshot);
  assert.deepEqual(C.events(m,'2026-03-14').map(x=>x.id),['old']);
  C.reviseSchedule(m,r,{start:'2026-05-15',frequency:'monthly'},'2026-05-01');
  assert.equal(r.originalStart,'2026-03-15');
  assert.deepEqual(C.events(m,'2026-05-31').map(x=>x.date).sort(),['2026-01-10','2026-03-15','2026-04-15','2026-05-15']);
 });
}
test('early preferred payments respect first eligibility and later offsets remain intact',()=>{
 const m=fixture();
 m.bills.push(rule({start:'2026-02-01',offset:-3,certainty:'verified'}));
 assert.equal(C.forecast(m,'2026-01-15',16).accounts[0].projected,10000);
 assert.deepEqual(C.events(m,'2026-02-28').map(x=>x.date),['2026-02-01','2026-02-26']);
 const first=C.events(m,'2026-02-01')[0];
 m.overrides[first.id]={...first,date:'2026-01-29',preferred:'2026-01-29'};
 assert.equal(C.events(m,'2026-01-31').length,0);
 assert.equal(C.events(m,'2026-02-01')[0].date,'2026-02-01');
 assert.equal(m.overrides[first.id].date,'2026-01-29');
});
test('all recurring cadences reject earlier cycles without shifting cadence',()=>{
 for(const frequency of ['weekly','biweekly','monthly','bimonthly','quarterly','annually']){
  const r=rule({frequency,originalStart:'2026-03-01'});
  assert.deepEqual(C.occurrences(r,'2026-02-28'),[]);
  const dates=C.occurrences(r,'2027-12-31');
  assert.deepEqual(dates,C.occurrences({...r,originalStart:r.start},'2027-12-31').filter(d=>d>=r.originalStart));
 }
});
