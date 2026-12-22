import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const source=await fs.readFile(process.env.FINANCE_SOURCE||new URL('../cash-flow.js',import.meta.url),'utf8');
const hooks=`window.financeTest={accountForm,transferForm,moneyForm,incomeForm,occurrenceForm,reconcileForm,deleteEvent,undoChange,workbookAccountAmounts,balanceModelOn,accountLabel,confirmDeposit,changeMonth,navigateFinance,safeAction,get model(){return m}};`;
let browser;
test.before(async()=>{browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']})});
test.after(async()=>browser?.close());
async function open(){const context=await browser.newContext({timezoneId:'America/Chicago'});const page=await context.newPage();await page.clock.install({time:new Date('2026-12-03T18:00:00Z')});await page.route('**/*',async r=>{const url=new URL(r.request().url());if(url.hostname!=='localhost')return r.abort();if(url.pathname==='/cash-flow.js')return r.fulfill({contentType:'text/javascript',body:source.replace('window.dashboardFinancePrint = {',hooks+'window.dashboardFinancePrint = {')});return r.continue()});await page.goto(process.env.FINANCE_TEST_URL||'http://localhost:3000');await page.evaluate(()=>{document.body.classList.remove('fb-account-locked');document.querySelector('main').inert=false;document.querySelector('aside').inert=false;document.getElementById('fbAccountGate')?.remove();state.cashFlow={schema:1,accounts:[{id:'checking',name:'Test Checking',type:'checking',opening:10000,asOf:'2026-11-01',cushion:0},{id:'savings',name:'Test Savings',type:'savings',opening:5000,asOf:'2026-11-01',cushion:0}],groups:[],income:[],bills:[],ledger:[],transfers:[],overrides:{}};save();go('Finances')});return {page,context};}
async function amounts(page){return page.evaluate(()=>{const f=CashFlowCore.forecast(financeTest.model,'2026-12-03',28);return [...f.accounts,...f.savings].map(a=>({balance:a.current,available:financeTest.workbookAccountAmounts(a,FinanceTools.billMonthRows(CashFlowCore.events(financeTest.model,'2026-12-31',{byDue:true}),'2026-12')).available}))})}
async function submit(page){await page.locator('#wbFinancePopup button[type=submit]').click();await page.locator('#wbFinancePopup').waitFor({state:'detached',timeout:3000});}
test('real forms: purchase, transfer, income, bill states, deletion, undo, reconciliation, refresh and selectors',async()=>{const {page,context}=await open();try{
 assert.deepEqual(await amounts(page),[{balance:10000,available:10000},{balance:5000,available:5000}]);
 await page.evaluate(()=>financeTest.moneyForm('out',null,'checking'));await page.locator('[name=name]').fill('Test purchase');await page.locator('[name=amount]').fill('10');await submit(page);assert.deepEqual(await amounts(page),[{balance:9000,available:9000},{balance:5000,available:5000}]);
 await page.evaluate(()=>financeTest.transferForm(null,{from:'checking',to:'savings'}));assert.deepEqual(await page.locator('select[name=to] option').evaluateAll(ns=>ns.map(n=>[n.value,n.textContent])),[['','Select destination account'],['checking','Test Checking'],['savings','Test Savings']]);await page.locator('[name=amount]').fill('25');await submit(page);assert.deepEqual(await amounts(page),[{balance:6500,available:6500},{balance:7500,available:7500}]);
 await page.evaluate(()=>financeTest.incomeForm(null,'once','checking'));await page.locator('[name=name]').fill('Paycheck');await page.locator('[name=amount]').fill('20');await submit(page);assert.equal((await amounts(page))[0].balance,6500);
 await page.evaluate(()=>financeTest.occurrenceForm(CashFlowCore.events(financeTest.model,'2026-12-31').find(x=>x.kind==='income')));await page.locator('[name=status]').selectOption('cleared');await page.locator('[name=posted]').evaluate(n=>{n.value='2026-12-03';n.dispatchEvent(new Event('change',{bubbles:true}))});await submit(page);assert.equal((await amounts(page))[0].balance,8500);
 await page.evaluate(()=>financeTest.safeAction('Test bill',()=>financeTest.model.bills.push({id:'bill',name:'Rent',account:'checking',amount:3000,start:'2026-12-03',frequency:'monthly',certainty:'verified'})));assert.deepEqual((await amounts(page))[0],{balance:8500,available:5500});
 await page.evaluate(()=>financeTest.occurrenceForm(CashFlowCore.events(financeTest.model,'2026-12-31').find(x=>x.kind==='bill')));await page.locator('[name=paid]').check();await submit(page);assert.deepEqual((await amounts(page))[0],{balance:8500,available:5500});
 await page.evaluate(()=>financeTest.occurrenceForm(CashFlowCore.events(financeTest.model,'2026-12-31').find(x=>x.kind==='bill')));await page.locator('[name=cleared]').check();await submit(page);assert.deepEqual((await amounts(page))[0],{balance:5500,available:5500});
 await page.evaluate(()=>financeTest.deleteEvent(CashFlowCore.events(financeTest.model,'2026-12-31').find(x=>x.kind==='transfer')));await page.locator('#financeConfirmDialog').getByRole('button',{name:'Delete',exact:true}).click();assert.equal((await amounts(page))[0].balance,8000);assert.equal((await amounts(page))[1].balance,5000);
 await page.getByRole('button',{name:'Undo last action',exact:true}).click();assert.equal((await amounts(page))[0].balance,5500);assert.equal((await amounts(page))[1].balance,7500);
 page.on('dialog',d=>d.accept());await page.evaluate(()=>financeTest.reconcileForm('checking'));await page.locator('#wbFinancePopup [name=bank]').fill('60');await submit(page);assert.equal((await amounts(page))[0].balance,6000);
 const stored=await page.evaluate(()=>JSON.parse(localStorage.getItem('myday-v1')).cashFlow);await page.reload();await page.evaluate(()=>{document.body.classList.remove('fb-account-locked');document.querySelector('main').inert=false;document.getElementById('fbAccountGate')?.remove();go('Finances')});assert.deepEqual(await page.evaluate(()=>state.cashFlow),stored);assert.equal((await amounts(page))[0].balance,6000);
 await page.evaluate(()=>financeTest.safeAction('Delete test account',()=>financeTest.model.accounts[1].deleted=true));await page.evaluate(()=>financeTest.moneyForm('out',null,'checking'));assert.deepEqual(await page.locator('select[name=account] option').evaluateAll(ns=>ns.map(n=>n.value)),['checking']);
 }finally{await context.close()}});
test('historical balances include backdated records saved today',async()=>{const {page,context}=await open();try{await page.evaluate(()=>financeTest.safeAction('Backdated income',()=>financeTest.model.ledger.push({id:'nov',account:'checking',direction:'in',amount:2000,date:'2026-11-15'})));assert.equal(await page.evaluate(()=>CashFlowCore.forecast(financeTest.balanceModelOn(financeTest.model,'2026-11-30'),'2026-11-30',0).accounts[0].current),12000)}finally{await context.close()}});
test('selector label preserves exact saved account name when name differs from type',async()=>{const {page,context}=await open();try{assert.equal(await page.evaluate(()=>financeTest.accountLabel({name:'Test Savings',type:'checking'})),'Test Savings · Checking')}finally{await context.close()}});
test('failed persistence cannot report success or mutate saved finance model',async()=>{const {page,context}=await open();try{await page.evaluate(()=>financeTest.moneyForm('out',null,'checking'));await page.locator('[name=name]').fill('Test purchase');await page.locator('[name=amount]').fill('10');await page.evaluate(()=>{window.originalSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='myday-v1')throw new DOMException('Test full storage','QuotaExceededError');return originalSet.call(this,k,v)}});page.on('dialog',d=>d.dismiss());await page.locator('#wbFinancePopup button[type=submit]').click();assert.ok(await page.locator('#wbFinancePopup .cf-error').count(),'form must remain open');assert.equal(await page.evaluate(()=>state.cashFlow.ledger.length),0);await page.evaluate(()=>Storage.prototype.setItem=originalSet)}finally{await context.close()}});
test('duplicate standalone and recurring income is blocked unless explicitly separate',async()=>{const {page,context}=await open();try{
 await page.evaluate(()=>financeTest.moneyForm('in',null,'checking'));await page.locator('[name=amount]').fill('20');await submit(page);assert.equal((await amounts(page))[0].balance,12000);
 await page.evaluate(()=>financeTest.moneyForm('in',null,'checking'));await page.locator('[name=amount]').fill('20');await page.locator('#wbFinancePopup button[type=submit]').click();assert.ok(await page.locator('#wbFinancePopup .cf-error').count(),'duplicate must keep form open');assert.match(await page.locator('#wbFinancePopup .cf-error').textContent(),/already (?:exists|has)/);assert.equal((await amounts(page))[0].balance,12000);
 await page.locator('[name=separateDeposit]').check();await submit(page);assert.equal((await amounts(page))[0].balance,14000);
 await page.evaluate(()=>financeTest.safeAction('Expected salary',()=>financeTest.model.income.push({id:'salary',account:'checking',amount:2000,name:'Salary',start:'2026-12-03',frequency:'monthly'})));
 await page.evaluate(()=>financeTest.occurrenceForm(CashFlowCore.events(financeTest.model,'2026-12-31').find(x=>x.kind==='income')));await page.locator('[name=status]').selectOption('cleared');await page.locator('[name=posted]').evaluate(n=>n.value='2026-12-03');await page.locator('#wbFinancePopup button[type=submit]').click();assert.ok(await page.locator('#wbFinancePopup .cf-error').count(),'duplicate must keep form open');assert.match(await page.locator('#wbFinancePopup .cf-error').textContent(),/already (?:exists|has)/);assert.equal((await amounts(page))[0].balance,14000);
 }finally{await context.close()}});
test('saved bank deposit can satisfy scheduled income without increasing cash twice',async()=>{const {page,context}=await open();try{
 await page.evaluate(()=>financeTest.safeAction('Setup deposit',()=>{financeTest.model.ledger.push({id:'bank',account:'checking',date:'2026-12-03',direction:'in',name:'Bank credit',amount:2000});financeTest.model.income.push({id:'salary',account:'checking',amount:2000,name:'Salary',start:'2026-12-03',frequency:'monthly'})}));assert.equal((await amounts(page))[0].balance,12000);
 await page.evaluate(()=>financeTest.confirmDeposit(CashFlowCore.events(financeTest.model,'2026-12-31').find(x=>x.kind==='income')));await page.locator('[name=source]').selectOption('bank');await submit(page);assert.equal((await amounts(page))[0].balance,12000);
 await page.getByRole('button',{name:'Undo last action',exact:true}).click();assert.equal((await amounts(page))[0].balance,12000);
 }finally{await context.close()}});
test('account creation preserves exact names, types and unique IDs',async()=>{const {page,context}=await open();try{
 await page.evaluate(()=>{state.cashFlow=CashFlowCore.init();save();render();financeTest.accountForm()});await page.locator('[name=name]').fill('Test Checking');await page.locator('[name=opening]').fill('100');await submit(page);
 await page.evaluate(()=>financeTest.accountForm(null,'savings'));await page.locator('[name=name]').fill('Test Savings');await page.locator('[name=opening]').fill('50');await submit(page);
 const accounts=await page.evaluate(()=>state.cashFlow.accounts);assert.equal(new Set(accounts.map(x=>x.id)).size,2);assert.deepEqual(accounts.map(x=>[x.name,x.type,x.opening]),[['Test Checking','checking',10000],['Test Savings','savings',5000]]);
 await page.evaluate(()=>financeTest.transferForm());assert.deepEqual(await page.locator('[name=from] option').allTextContents(),['Select source account','Test Checking','Test Savings']);await page.locator('#wbFinancePopup').getByRole('button',{name:'Cancel',exact:true}).click();
 }finally{await context.close()}});
test('failed edit can be retried without stale references or double entries',async()=>{const {page,context}=await open();try{
 await page.evaluate(()=>financeTest.accountForm(financeTest.model.accounts[0]));await page.locator('[name=name]').fill('Renamed Checking');await page.evaluate(()=>{window.originalSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='myday-v1')throw Error('Test failure');return originalSet.call(this,k,v)}});await page.locator('#wbFinancePopup button[type=submit]').click();assert.equal(await page.evaluate(()=>state.cashFlow.accounts[0].name),'Test Checking');await page.evaluate(()=>Storage.prototype.setItem=originalSet);await submit(page);assert.equal(await page.evaluate(()=>state.cashFlow.accounts[0].name),'Renamed Checking');assert.equal((await amounts(page))[0].balance,10000);
 }finally{await context.close()}});
test('Recently removed restores deleted purchases and both sides of transfers',async()=>{const {page,context}=await open();try{
 await page.evaluate(()=>financeTest.moneyForm('out',null,'checking'));await page.locator('[name=name]').fill('Test purchase');await page.locator('[name=amount]').fill('10');await submit(page);assert.equal((await amounts(page))[0].balance,9000);
 await page.evaluate(()=>financeTest.transferForm(null,{from:'checking',to:'savings'}));await page.locator('[name=amount]').fill('25');await submit(page);assert.deepEqual((await amounts(page)).map(a=>a.balance),[6500,7500]);
 for(const kind of ['money-out','transfer']){await page.evaluate(kind=>financeTest.deleteEvent(CashFlowCore.events(financeTest.model,'2026-12-31').find(x=>x.kind===kind)),kind);await page.locator('#financeConfirmDialog').getByRole('button',{name:'Delete',exact:true}).click();assert.deepEqual((await amounts(page)).map(a=>a.balance),kind==='money-out'?[7500,7500]:[10000,5000]);}
 await page.evaluate(()=>financeTest.navigateFinance('Removed'));await page.getByRole('checkbox',{name:'Select All',exact:true}).check();await page.getByRole('button',{name:'Restore',exact:true}).click();await page.locator('#financeConfirmDialog').getByRole('button',{name:'Restore',exact:true}).click();assert.deepEqual((await amounts(page)).map(a=>a.balance),[6500,7500]);
 }finally{await context.close()}});
test('pending transfers reserve once and clearing transfers conserves total funds',async()=>{const {page,context}=await open();try{
 await page.evaluate(()=>financeTest.transferForm(null,{from:'checking',to:'savings'}));await page.locator('[name=amount]').fill('25');await page.locator('[name=status]').selectOption('pending');await submit(page);assert.deepEqual(await amounts(page),[{balance:10000,available:7500},{balance:5000,available:5000}]);
 await page.evaluate(()=>financeTest.transferForm(financeTest.model.transfers[0]));await page.locator('[name=status]').selectOption('completed');await submit(page);assert.deepEqual(await amounts(page),[{balance:7500,available:7500},{balance:7500,available:7500}]);
 }finally{await context.close()}});
test('check-to-check reserves overdue bills and savings funds; later bills use the next deposit period',async()=>{const {page,context}=await open();try{
 await page.evaluate(()=>financeTest.safeAction('Reservations',()=>{const m=financeTest.model;m.bills.push({id:'old',account:'checking',name:'Overdue bill',amount:1000,start:'2026-11-15',frequency:'once',certainty:'verified'},{id:'new',account:'checking',name:'December bill',amount:2000,start:'2026-12-15',frequency:'once',certainty:'verified'});m.income.push({id:'future',account:'checking',name:'Expected',amount:99900,start:'2026-12-10',frequency:'once'});m.goals=[{id:'goal',account:'savings',reserved:1500}]}));assert.deepEqual(await amounts(page),[{balance:10000,available:9000},{balance:5000,available:3500}]);
 }finally{await context.close()}});
test('late entry, edit, delete and restore recalculate the previous month and carry forward',async()=>{const {page,context}=await open();try{
 await page.evaluate(()=>financeTest.moneyForm('out',null,'checking'));await page.locator('[name=name]').fill('Test purchase');await page.locator('[name=amount]').fill('10');await page.locator('#wbFinancePopup [name=date]').evaluate(n=>n.value='2026-11-15');await submit(page);
 const history=()=>page.evaluate(()=>CashFlowCore.forecast(financeTest.balanceModelOn(financeTest.model,'2026-11-30'),'2026-11-30',0).accounts[0].current);assert.equal(await history(),9000);assert.equal((await amounts(page))[0].balance,9000);
 await page.evaluate(()=>financeTest.moneyForm('out',financeTest.model.ledger[0]));await page.locator('[name=amount]').fill('15');await submit(page);assert.equal(await history(),8500);assert.equal((await amounts(page))[0].balance,8500);
 await page.evaluate(()=>financeTest.deleteEvent(CashFlowCore.events(financeTest.model,'2026-12-31').find(x=>x.kind==='money-out')));await page.locator('#financeConfirmDialog').getByRole('button',{name:'Delete',exact:true}).click();assert.equal(await history(),10000);assert.equal((await amounts(page))[0].balance,10000);
 await page.getByRole('button',{name:'Undo last action',exact:true}).click();assert.equal(await history(),8500);assert.equal((await amounts(page))[0].balance,8500);
 }finally{await context.close()}});
test('alternate deposit page uses the same duplicate guard',async()=>{const {page,context}=await open();try{
 await page.evaluate(()=>financeTest.navigateFinance('Deposits'));let form=page.locator('form').filter({has:page.locator('[name=account] option[value=checking]')});await form.locator('[name=amount]').fill('20');await form.locator('button[type=submit]').click();assert.equal((await amounts(page))[0].balance,12000);
 form=page.locator('form').filter({has:page.locator('[name=account] option[value=checking]')});await form.locator('[name=amount]').fill('20');await form.locator('button[type=submit]').click();assert.match(await form.locator('.cf-error').textContent(),/already (?:exists|has)/);assert.equal((await amounts(page))[0].balance,12000);
 }finally{await context.close()}});

test('Finance portal keeps account views and every section reachable',async()=>{const {page,context}=await open();try{
 await page.evaluate(()=>{state.cashFlow.groups=[{id:'rick',name:'Rick'},{id:'crystal',name:'Crystal'}];state.cashFlow.accounts=[
  {id:'rick-check',name:'Rick Checking',type:'checking',opening:10000,asOf:'2026-11-01',cushion:2000,ownerId:'rick',accent:'#dceafe'},
  {id:'rick-save',name:'Rick Savings',type:'savings',opening:5000,asOf:'2026-11-01',ownerId:'rick'},
  {id:'crystal-check',name:'Crystal Checking',type:'checking',opening:8000,asOf:'2026-11-01',ownerId:'crystal',accent:'#f7dcef'},
  {id:'crystal-save',name:'Crystal Savings',type:'savings',opening:3000,asOf:'2026-11-01',ownerId:'crystal'}];save();render()});
 assert.equal(await page.locator('.walnut-owner-grid .walnut-owner').count(),2);
 const rickSummary=await page.locator('.walnut-owner-grid .walnut-owner').first().innerText();
 assert.match(rickSummary,/Checking balance\s+\$100\.00/);
 assert.match(rickSummary,/Available before next deposit\s+\$80\.00/);
 assert.doesNotMatch(rickSummary,/Total Account Balance/);
 assert.equal(await page.locator('.walnut-owner').first().locator('.walnut-total').last().locator('strong').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(0, 116, 59)');
 for(const owner of ['Rick','Crystal']){await page.locator('.finance-user-nav button').filter({hasText:owner}).click();assert.equal(await page.locator('.walnut-owner-grid .walnut-owner').count(),1);}
 await page.locator('.finance-user-nav button').filter({hasText:'All Accounts'}).click();assert.equal(await page.locator('.walnut-owner-grid .walnut-owner').count(),2);
 for(const label of ['Recurring Income','Recurring Bills','Reconcile','Recently Deleted','Archive','Print','Accounts']){
  const card=page.locator('.finance-extra-card').filter({has:page.locator('summary').getByText(label,{exact:true})});
  assert.equal(await card.count(),1,label);
  assert.equal(await card.evaluate(n=>n.open),false);
  await card.locator(':scope > summary').click();assert.equal(await card.evaluate(n=>n.open),true);
  await card.locator(':scope > summary').click();assert.equal(await card.evaluate(n=>n.open),false);
 }
 for(const label of ['Income','Bills','Transactions','Forecast','Overview']){
  await page.locator('.finance-main-tabs button').filter({hasText:label}).click();
  assert.equal(await page.locator('.finance-main-tabs [aria-current=page]').count(),1,label);
  if(label==='Transactions')assert.ok(await page.locator('.walnut-transaction-filters').count());
  if(label==='Forecast')assert.ok(await page.locator('.walnut-forecast-totals').count());
 }
 await page.locator('.archive-launcher').click();assert.equal(await page.locator('#appPageTitle').innerText(),'Archive');
 await page.evaluate(()=>financeTest.navigateFinance('Overview'));
 await page.locator('.finance-extra-card').filter({has:page.locator('summary').getByText('Reconcile',{exact:true})}).locator(':scope > summary').click();
 await page.getByRole('button',{name:'Open Reconcile'}).click();assert.ok(await page.locator('.finance-reconcile-card').count());
 await page.evaluate(()=>financeTest.navigateFinance('Overview'));
 await page.locator('.finance-extra-card').filter({has:page.locator('summary').getByText('Recently Deleted',{exact:true})}).locator(':scope > summary').click();
 await page.getByRole('button',{name:'Open Recently Deleted'}).click();assert.ok(await page.locator('.finance-recovery-table').count());
 await page.evaluate(()=>financeTest.navigateFinance('Overview'));
 await page.locator('.finance-extra-card').filter({has:page.locator('summary').getByText('Print',{exact:true})}).locator(':scope > summary').click();
 await page.getByRole('button',{name:'Open Print'}).click();assert.ok(await page.locator('#wbFinancePopup').count());await page.locator('#wbFinancePopup .wb-popup-close').click();
 await page.locator('.finance-extra-card').filter({has:page.locator('summary').getByText('Accounts',{exact:true})}).locator(':scope > summary').click();
 await page.getByRole('button',{name:'Open Accounts'}).click();assert.ok(await page.locator('#wbFinancePopup').count());
 await page.locator('#wbFinancePopup .wb-popup-close').click();
 await page.locator('.finance-extra-card').filter({has:page.locator('summary').getByText('Recurring Income',{exact:true})}).locator(':scope > summary').click();
 await page.getByRole('button',{name:'Open Recurring Income'}).click();assert.ok(await page.locator('.wb-schedule-manager').count());
 await page.evaluate(()=>financeTest.navigateFinance('Overview'));
 await page.locator('.finance-extra-card').filter({has:page.locator('summary').getByText('Recurring Bills',{exact:true})}).locator(':scope > summary').click();
 await page.getByRole('button',{name:'Open Recurring Bills'}).click();assert.ok(await page.locator('.wb-schedule-manager').count());
 await page.evaluate(()=>financeTest.navigateFinance('Overview'));
 await page.setViewportSize({width:390,height:844});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'Finance mobile width');
 }finally{await context.close()}});
