import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');

// Run against a static server. No sign-in, external requests or real storage.
test('Habit records, calendar, milestones and controls',async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
 const p=await browser.newPage({viewport:{width:1555,height:1160},timezoneId:'America/Chicago'});
 const errors=[];
 p.on('pageerror',e=>console.log(e.message)||errors.push(e.message));
 p.setDefaultTimeout(4500);
 const url=process.env.HABIT_URL||'http://localhost:3000';
 await p.route('**/*',r=>new URL(r.request().url()).origin===url?r.continue():r.abort());
 await p.goto(url,{timeout:30000});
 await p.evaluate(()=>{
  document.body.classList.remove('fb-account-locked');
  document.querySelectorAll('[inert]').forEach(n=>n.inert=false);
  document.querySelector('#fbAccountGate')?.remove();
  save=()=>{window.snapshot=JSON.stringify(state)};
  const date=n=>{const d=new Date();d.setDate(d.getDate()-n);return localDate(d)};
  const common={mode:'build',start:date(44),type:'Health'};
  state.habits=[
   {...common,id:'a',name:'Drink Water',checkIns:[0,1,2,3,4].map(date)},
   {...common,id:'b',name:'Exercise',checks:[0,2,4].map(date)},
   {...common,id:'c',name:'Read a chapter',checkins:[1,2,3].map(i=>({date:date(i),done:true}))},
   {...common,id:'d',name:'Fresh fruit',checks:{[date(0)]:true,[date(1)]:false}},
   {id:'e',name:'Cut back on takeout',mode:'stop',type:'Food / drinks',cost:24,period:'weekly',start:date(200),checks:[0,1,2].map(date)},
   {id:'f',name:'Less screen time',mode:'stop',type:'Personal',cost:0,start:date(14),checks:[date(1)]}
  ];
  state.redesignAppearance={studio:GlowThemeStudio.preset('iridescent-dream')};GlowThemeStudio.apply();go('Habit Tracker');
 });
 const l=s=>p.locator(s),btn=(name,scope=l('.habit-glass'))=>scope.getByRole('button',{name,exact:true}).first();
 const shot=async name=>{
  await p.evaluate(()=>{scrollTo(0,0);return document.fonts.ready});await p.mouse.move(0,0);await p.waitForTimeout(400);
  await p.screenshot({fullPage:true,path:path.resolve(process.env.HABIT_SHOTS||'audit-results/habits',name+'.png')});
 };
 await shot('tracker');
 const math=await p.evaluate(()=>{
  const api=HabitGlass, now=new Date('2026-02-28T12:00:00');
  const h={mode:'stop',start:'2026-01-31T12:00:00',cost:10,period:'monthly'};
  const s=api.stats(h,now);
  const rates=['daily','weekly','monthly'].map(period=>api.stats({...h,period},now).saved);
  api.freeze(h,'paused',now.toISOString());
  const later=new Date('2026-03-02T12:00:00'),paused=api.stats(h,later).saved;
  api.freeze(h,'paused',later.toISOString());
  if(!api.pausedDay(h,'2026-03-01')||api.pausedDay(h,'2026-03-02'))throw Error('Paused day mismatch');
  const build={mode:'build',start:'2026-02-01',checkIns:['2026-02-01','2026-02-03','2027-01-02'],
   checks:{'2026-02-04':true,'2026-02-05':false},checkins:[{date:'2026-02-06',completed:true}]};
  const progress=api.stats(build,now);api.check(build,'2026-02-04',false);
  const future=api.stats({...h,start:'2027-01-01'},now);
  return [rates,s.marks.map(x=>x[1]),paused,api.stats(h,later).saved,progress.streak,progress.best,
   api.stats(build,now).completed.size,future.saved,future.active,api.stats({...h,pausedMs:0,pauseWindows:[]},new Date('2027-01-31T12:00:00')).marks.every(m=>m[1])];
 });
 assert.deepEqual(math,[[280,40,10],[true,true,false,false],10,10,4,4,3,0,false,true]);
 const dialog=l('.hg-dialog[open]');
 const click=name=>btn(name).click();
 const read=()=>p.evaluate(()=>JSON.parse(snapshot).habits);
 const menu=async(name,action)=>{await p.getByLabel(name+' options',{exact:true}).click();await btn(action,l('.hg-row .mr-menu[open]')).click()};
 await click('Building');await shot('building');
 await click('+ Add Habit');
 await dialog.locator('[name=name]').fill('Stretch');
 await dialog.locator('[name=notes]').fill('After breakfast');
 await btn('Save habit',dialog).click();
 const today=await p.evaluate(()=>localDate(new Date()));
 const check=p.getByLabel('Stretch '+today,{exact:true});
 await check.check();assert.ok((await read()).at(-1).checks.includes(today));
 await check.uncheck();await check.check();
 await click('Previous week');assert.equal(await check.count(),0);
 await click('Next week');await click('Next week');assert.equal(await l('.hg-row input:enabled').count(),0);
 await click('Today');await menu('Stretch','Pause');assert.ok(await check.isDisabled());
 await menu('Stretch','Resume');assert.ok(await check.isEnabled());
 await menu('Stretch','Edit');await dialog.locator('[name=type]').fill('Movement');await btn('Save habit',dialog).click();
 assert.equal((await read()).at(-1).notes,'After breakfast');
 p.once('dialog',d=>d.accept());await menu('Stretch','Restart');
 assert.deepEqual((await read()).at(-1).previousChecks,[today]);
 await menu('Stretch','Archive');await l('.hg-archive>summary').click();await menu('Stretch','Restore');
 await click('Breaking');await shot('breaking');await menu('Cut back on takeout','Milestones');await shot('milestones');
 assert.equal(await dialog.locator('.earned').count(),3);await btn('Close',dialog).click();
 await click('+ Add Habit');await dialog.locator('[name=name]').fill('Avoid impulse purchases');
 await dialog.locator('[name=type]').fill('Shopping / spending');await dialog.locator('[name=cost]').fill('12.50');
 await dialog.locator('[name=period]').selectOption('weekly');await shot('add-habit');await btn('Save habit',dialog).click();
 assert.equal((await read()).at(-1).cost,12.5);
 await p.evaluate(()=>{state=JSON.parse(snapshot);render()});
 assert.ok(await btn('Avoid impulse purchases').isVisible());
 const art=()=>l('.habit-glass').evaluate(el=>getComputedStyle(el).backgroundImage);
 const before=await art();assert.match(before,/habit-glass.png/);
 await p.evaluate(()=>{state.redesignAppearance={};GlowThemeStudio.apply();render()});
 assert.equal(await art(),before);await shot('alternate');
 await p.setViewportSize({width:390,height:844});assert.equal(await p.locator('#railToggle').count(),0);await shot('mobile');
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
});
