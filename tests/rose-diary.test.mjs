import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');

// Run against a static server. No sign-in, external requests or real storage.
test('Journal entries, preferences, calendar, gratitude, private photos and themes',async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
 const p=await browser.newPage({viewport:{width:1672,height:940},timezoneId:'America/Chicago'});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.setDefaultTimeout(4500);
 const url=process.env.DIARY_URL||'http://localhost:3000';
 await p.route('**/*',r=>new URL(r.request().url()).origin===url?r.continue():r.abort());
 await p.goto(url);
 await p.evaluate(()=>{
  document.body.classList.remove('fb-account-locked');
  document.querySelectorAll('[inert]').forEach(n=>n.inert=false);
  document.querySelector('#fbAccountGate')?.remove();
  save=()=>{window.snapshot=JSON.stringify(state)};
  state.journal=[{id:'old',title:'Old',date:'2024-02-01',text:'Old text',pinned:true,archived:true}];
  state.journalWriting={fontSize:'20px',color:'#502242'};
  go('Journal');
 });
 const l=s=>p.locator(s), label=name=>p.getByLabel(name,{exact:true});
 const shot=async name=>{
  await p.evaluate(()=>document.fonts.ready);
  await p.screenshot({path:path.resolve(process.env.DIARY_SHOTS||'audit-results/rose',name+'.png'),fullPage:true});
 };
 const select=async key=>{await label('Entry date').fill(key);if(await label('Entry date').inputValue()===key)await label('Entry date').dispatchEvent('change')};
 const reload=async()=>p.evaluate(()=>{state=JSON.parse(snapshot);render()});
 assert.equal(await label('Writing').evaluate(n=>getComputedStyle(n).fontSize),'20px');
 await shot('desktop');
 await select('2024-02-29');
 assert.equal(await l('.rose-days button').count(),29);
 await label('Next month').click();assert.equal(await l('.rose-days button').count(),31);
 await label('Previous month').click();await l('.rose-days button').last().click();
 for(const name of ['A quiet morning','Evening']){
  await l('.rose-new').click();
  await label('Entry title').fill(name);await label('Writing').fill('A page of my own.');
  await label('Feeling').selectOption('Calm');
  await l('.rose-writing [type=submit]').click();
 }
 await l('.rose-days button').last().click();
 assert.equal(await l('.rose-list>.mr-row').count(),2);
 await l('.rose-list>.mr-row .mr-copy button').first().click();
 await label('Writing').fill('Time to slow down and enjoy the morning light.');
 await label('Font').selectOption('serif');
 await label('Size').selectOption('24px');
 await label('Spacing').selectOption('2');
 await label('Writing color').fill('#234567');
 await label('Writing color').dispatchEvent('change');
 await l('.rose-writing [type=submit]').click();
 await label('Gratitude 1').fill('A walk in the sunshine');await label('Check gratitude 1').check();
 await l('.rose-thanks button').click();
 const upload=async (i,name)=>{
  const buffer=Buffer.from(await p.evaluate(color=>{
   const canvas=document.createElement('canvas');const ctx=canvas.getContext('2d');
   ctx.fillStyle=color;ctx.fillRect(0,0,300,150);return canvas.toDataURL().split(',')[1];
  },name),'base64');
  await label('Replace diary photo '+i).setInputFiles({name:'sample.png',mimeType:'image/png',buffer});
 };
 await upload(1,'red');await l('.rose-strip img').waitFor();
 const old=await l('.rose-strip img').getAttribute('src');
 await upload(1,'blue');await p.waitForFunction(old=>document.querySelector('.rose-strip img').src!==old,old);
 await upload(4,'green');await l('.rose-left>.rose-photo img').waitFor();
 await reload();
 assert.equal(await l('.rose-photo img').count(),2);
 assert.deepEqual(await label('Writing').evaluate(el=>[el.style.fontFamily,el.style.fontSize,el.style.lineHeight,el.style.color]),['serif','24px','2','rgb(35, 69, 103)']);
 assert.notEqual(await l('.rose-strip img').getAttribute('src'),old);
 await select('2024-02-29');
 await l('.rose-days button').last().click();
 assert.equal(await label('Gratitude 1').inputValue(),'A walk in the sunshine');
 assert.ok(await label('Check gratitude 1').isChecked());
 await l('.rose-list>.mr-row .mr-copy button').first().click();
 assert.match(await label('Writing').inputValue(),/slow down/);
 assert.equal(await label('Feeling').inputValue(),'Calm');
 const scenes=['japanese-garden','tulip-garden','glandieu-falls','rincon-beach'];
 for(const [i,scene] of scenes.entries()){
  const slot=l('.rose-photo').nth(i);
  const before=await slot.evaluate(el=>el.querySelector('img')?.src||'');
  await label('Replace diary photo '+(i+1)).setInputFiles(path.resolve('assets/memory-places/'+scene+'.jpg'));
  await p.waitForFunction(([i,before])=>{
   const src=document.querySelectorAll('.rose-photo')[i].querySelector('img')?.src;
   return src && src!==before;
  },[i,before]);
 }
 await p.evaluate(()=>scrollTo(0,0));
 await shot('writing');
 await l('.rose-access').click();
 await shot('entries');
 await l('.rose-archive>summary').click();
 assert.match(await l('.rose-archive').innerText(),/♥ Old/);
 const action=async (s,name)=>{
  await l(s+' .mr-menu summary').first().click();
  await l('.rose-diary .mr-menu[open]').getByRole('button',{name,exact:true}).click();
 };
 await action('.rose-archive','Restore');
 await action('.rose-list>.mr-row:has-text("A quiet morning")','Pin');
 await action('.rose-list>.mr-row:has-text("A quiet morning")','Archive');
 await action('.rose-archive','Restore');
 p.once('dialog',d=>d.accept());await action('.rose-list>.mr-row:has-text("A quiet morning")','Delete');
 assert.equal(await p.evaluate(()=>state.journal.length),2);
 const surface=()=>l('.rose-left').evaluate(n=>getComputedStyle(n).backgroundImage);
 const paper=await surface();assert.match(paper,/satin.webp/);
 await l('.rose-list').getByText('Close',{exact:true}).click();
 await p.evaluate(()=>{state.redesignAppearance={studio:GlowThemeStudio.preset('iridescent-dream')};GlowThemeStudio.apply();render()});
 assert.equal(await surface(),paper);
 await p.evaluate(()=>scrollTo(0,0));
 await shot('theme');
 await p.setViewportSize({width:390,height:844});await l('#railToggle').click();
 await shot('mobile');
 await l('.rose-days button').last().click();
 assert.equal(await label('Entry title').inputValue(),'Evening');
 await label('Writing').fill('A quiet evening.');
 await l('.rose-writing [type=submit]').click();
 await reload();
 await select('2024-02-29');
 await l('.rose-days button').last().click();
 assert.equal(await label('Writing').inputValue(),'A quiet evening.');
 await l('.rose-access').click();
 await l('.rose-list>.mr-row:has-text("Old") .mr-copy button').click();
 assert.equal(await label('Writing').inputValue(),'Old text');
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
});
