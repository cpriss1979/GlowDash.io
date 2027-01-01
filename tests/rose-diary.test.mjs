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
 await p.goto(url,{timeout:30000});
 await p.evaluate(()=>{
  document.body.classList.remove('fb-account-locked');
  document.querySelectorAll('[inert]').forEach(n=>n.inert=false);
  document.querySelector('#fbAccountGate')?.remove();
  save=()=>{window.snapshot=JSON.stringify(state)};
  state.profile={displayName:'Rowan'};
  state.journalGratitude={'2024-02-29':[{text:'Morning birdsong',checked:true},{},{},{}]};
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
 await p.evaluate(()=>document.getElementById('fbSyncStatus').textContent='Local-only mode');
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
 const notes=l('.rose-blessing');
 const add=l('.rose-add-blessing');
 const saveNote=async text=>{
  await label('Blessing').fill(text);
  await l('.rose-blessing-editor [type=submit]').click();
 };
 const original=await p.evaluate(()=>state.journal);
 for(let i=0;i<6;i++){
  await add.click();
  await saveNote('Test '+i);
 }
 assert.ok(await l('.rose-blessings').evaluate(el=>el.scrollHeight>el.clientHeight));
 assert.ok(await add.isVisible());
 for(let i=0;i<5;i++){
  await notes.last().click();
  p.once('dialog',d=>d.accept());
  await l('.rose-blessing-editor').getByText('Delete',{exact:true}).click();
 }
 await notes.last().click();
 await saveNote('A walk in the sunshine');
 assert.deepEqual(await p.evaluate(()=>state.journal),original);
 await l('.rose-days button').first().click();
 assert.equal(await notes.count(),0);
 await l('.rose-days button').last().click();
 await l('.rose-list>.mr-row .mr-copy button').first().click();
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
 await l('.rose-access').click();await p.getByRole('button',{name:'All entries'}).click();await l('.rose-extra summary').click();
 await upload(4,'green');await l('.rose-extra img').waitFor();
 await reload();
 assert.equal(await l('.rose-photo img').count(),1);
 assert.deepEqual(await label('Writing').evaluate(el=>[el.style.fontFamily,el.style.fontSize,el.style.lineHeight,el.style.color]),['serif','24px','2','rgb(35, 69, 103)']);
 assert.notEqual(await l('.rose-strip img').getAttribute('src'),old);
 await select('2024-02-29');
 await l('.rose-days button').last().click();
 assert.deepEqual(await notes.allTextContents(),['Morning birdsong','A walk in the sunshine']);
 assert.deepEqual(await p.evaluate(()=>state.journalGratitude['2024-02-29'][0]),{text:'Morning birdsong',checked:true});
 await l('.rose-list>.mr-row .mr-copy button').first().click();
 assert.match(await label('Writing').inputValue(),/slow down/);
 assert.equal(await label('Feeling').inputValue(),'Calm');
 const scenes=['japanese-garden','tulip-garden','glandieu-falls'];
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
 assert.equal(await notes.first().evaluate(n=>getComputedStyle(n).color),'rgb(35, 69, 103)');
 await label('Favorite entry').click();
 await l('.rose-access').click();
 assert.equal(await l('.rose-list>.mr-row').count(),1);
 await shot('favorites');
 await l('.rose-list>.mr-row .mr-copy button').first().click();
 assert.match(await label('Writing').inputValue(),/slow down/);
 await label('Favorite entry').click();
 await l('.rose-new').click();
 await label('Font').selectOption('RoseScript');
 await label('Size').selectOption('24px');
 await label('Spacing').selectOption('1.5');
 assert.equal(await add.evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');
 assert.equal(await l('#appMobileHeader').isVisible(),false);
 assert.ok(await l('.rose-feeling').isVisible());
 assert.ok((await l('.rose-feeling').boundingBox()).y<(await l('.rose-title').boundingBox()).y);
 assert.deepEqual(await l('.rose-title').evaluate(n=>{
  const s=getComputedStyle(n);
  return [s.textAlign,s.fontFamily,s.backgroundImage,s.boxShadow];
 }),['center','RoseScript','none','none']);
 assert.equal(await label('Writing').evaluate(n=>getComputedStyle(n,'::placeholder').fontSize),'21px');
 await shot('journal');
 const bounds=await l('.rose-book').boundingBox();
 const profileBounds=await l('.fairy-profile').boundingBox(), fairyBounds=await l('.book-navigation').boundingBox();
 assert.ok(bounds.x>=profileBounds.x+profileBounds.width || bounds.y>=profileBounds.y+profileBounds.height);
 assert.ok(bounds.x>=fairyBounds.x+fairyBounds.width || bounds.y+bounds.height<=fairyBounds.y);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollHeight),940);
 await p.setViewportSize({width:1366,height:768});
 await shot('laptop');
 await p.setViewportSize({width:1672,height:940});
 await l('.rose-access').click();
 await p.getByRole('button',{name:'All entries'}).click();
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
 const paper=await surface();assert.match(paper,/silver.png/);
 await l('.rose-list').getByText('Close',{exact:true}).click();
 await p.evaluate(()=>{state.redesignAppearance={studio:GlowThemeStudio.preset('iridescent-dream')};GlowThemeStudio.apply();render()});
 assert.equal(await surface(),paper);
 await p.evaluate(()=>scrollTo(0,0));
 await shot('theme');
 await p.setViewportSize({width:390,height:844});assert.equal(await p.locator('#railToggle').count(),0);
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
 await p.getByRole('button',{name:'All entries'}).click();
 await l('.rose-list>.mr-row:has-text("Old") .mr-copy button').click();
 assert.equal(await label('Writing').inputValue(),'Old text');
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 p.once('dialog',d=>d.accept());
 await label('Remove diary photo 1').click();
 assert.equal(await l('.rose-strip img').count(),2);
 assert.ok(await p.evaluate(()=>state.journalPhotos[3]));
 await l('.rose-new').click();
 await label('Writing').fill('Long page\n'.repeat(160));
 assert.ok(await label('Writing').evaluate(el=>el.scrollHeight>el.clientHeight));
 await label('Favorite entry').click();
 await l('.rose-writing [type=submit]').click();
 await reload();
 await l('.rose-access').click();
 assert.match(await l('.rose-list').innerText(),/Long page/);
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
});
