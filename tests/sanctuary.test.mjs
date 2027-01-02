import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');

// Run against a static server. No sign-in, external requests or real storage.
test('Bible sanctuary and reading journey',async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
 const p=await browser.newPage({viewport:{width:1672,height:1150},timezoneId:'America/Chicago'});
 const errors=[];
 p.on('pageerror',e=>console.log(e.message)||errors.push(e.message));
 p.setDefaultTimeout(4500);
 const url=process.env.BIBLE_URL||'http://localhost:3000';
 await p.route('**/*',r=>new URL(r.request().url()).origin===url?r.continue():r.abort());
 await p.goto(url,{timeout:30000});
 await p.evaluate(()=>{
  document.body.classList.remove('fb-account-locked');
  document.querySelectorAll('[inert]').forEach(n=>n.inert=false);
  document.querySelector('#fbAccountGate')?.remove();
  save=()=>{window.snapshot=JSON.stringify(state)};
  state.bible={translation:'KJV',readChapters:['0:1','0:3'],favorites:['Romans 8:28','Philippians 4:13','Psalm 91:1'].map((ref,id)=>({ref,id})),plan:{start:localDate(new Date()),mode:'straight'},study:{'John 3:16':{text:'What does it mean to give freely?',color:'Rose'}}};
  state.redesignAppearance={studio:GlowThemeStudio.preset('iridescent-dream')};GlowThemeStudio.apply();
  go('Bible');
 });
 const l=s=>p.locator(s),click=name=>p.getByRole('button',{name,exact:true}).click();
 const shot=async name=>{
  await p.mouse.move(0,0);await p.waitForTimeout(400);await p.evaluate(()=>document.fonts.ready);
  await p.screenshot({path:path.resolve(process.env.BIBLE_SHOTS||'audit-results/sanctuary',name+'.png'),fullPage:name!=='mobile-tracking'});
 };
 await p.route('https://bible-api.com/**',r=>r.fulfill({json:{verses:[{book_name:'John',chapter:3,verse:16,text:'For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.'}]}}));
 await shot('desktop');
 assert.equal(await l('.sn-journey progress').evaluate(e=>e.value),2);
 for(const topic of ['Faith','Prayer','Hope','Love','Healing','Wisdom','Strength','Promises']){
  await click(topic);
  assert.ok(await l('.bible-reference').count()>=3);
  await click('Close');
 }
 await click('My Reading Journey');await shot('journey');
 const reads=()=>p.evaluate(()=>state.bible.readChapters);
 await click('Continue Reading · Genesis 2');
 assert.deepEqual(await reads(),['0:1','0:3']);
 await click('← Back');await click('Next →');await click('Today');
 await click('Track chapters');await shot('chapters');
 await p.getByLabel('Choose book').selectOption('18');
 assert.equal(await l('.sn-grid .sn-chapter').count(),150);
 await p.getByLabel('Choose book').selectOption('0');
 await click('Mark Genesis 2 read');await click('Read');
 assert.equal(await l('.sn-grid .sn-read').count(),3);
 await click('Mark Genesis 2 unread');await click('Unread');
 assert.equal(await l('.sn-grid .sn-chapter').count(),48);
 await click('Close');
 await l('.sn-book input').fill('John 3:16');await click('Search');
 await l('.bible-verse-line').waitFor();await shot('reader');
 assert.deepEqual(await reads(),['0:1','0:3']);
 await click('Save to favorites');
 await p.getByLabel('Compare with').selectOption('WEB');
 await l('.bible-verse-line').nth(1).waitFor();
 await l('.bible-verse-line button').first().click();
 assert.equal(await l('.bible-verse-line[data-highlight]').count(),0);
 assert.equal(await p.evaluate(()=>state.bible.study['John 3:16'].color),'');
 await click('Mark chapter read');assert.equal((await reads()).length,3);
 await click('Mark chapter unread');
 await click('Close');await l('.sn-notes button').first().click();await shot('notebook');
 await l('dialog textarea').fill('A saved study note');
 await click('Save study note');await click('Close');
 assert.equal(await p.evaluate(()=>JSON.parse(snapshot).bible.study['John 3:16'].text),'A saved study note');
 await click('Topics');await l('dialog').getByRole('button',{name:'Growth',exact:true}).click();assert.ok(await l('.bible-reference').count()>=3);await click('Close');
 await click('Manage favorites');await p.getByLabel('Note for John 3:16').fill('Reflection');
 await l('.bible-study').last().getByText('Save note').click();
 await click('Close');await l('.sn-links button').click();
 assert.equal(await p.evaluate(()=>state.bible.favorites.length),5);
 const art=()=>l('.sanctuary img').evaluateAll(els=>els.map(e=>({src:e.getAttribute('src'),loaded:e.complete&&e.naturalWidth>0})));
 const before=await art();assert.equal(before.length,14);assert.ok(before.every(e=>e.loaded&&e.src.includes('/scripture/')));
 assert.match(before[0].src,/open-bible.webp/);
 assert.equal(await l('.sn-topics button').count(),8);
 assert.ok(await l('.sn-notebook-art').isVisible());
 assert.ok(await l('.sn-ornament').evaluateAll(els=>els.every(e=>getComputedStyle(e).pointerEvents==='none')));
 await p.evaluate(()=>{state.redesignAppearance={};GlowThemeStudio.apply();render()});
 assert.deepEqual(await art(),before);
 await p.waitForTimeout(2700);await shot('alternate');
 await p.evaluate(()=>{state.redesignAppearance={studio:GlowThemeStudio.preset('iridescent-dream')};GlowThemeStudio.apply();render()});
 await p.setViewportSize({width:390,height:844});assert.equal(await p.locator('#railToggle').count(),0);await shot('mobile');
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await click('My Reading Journey');await click('Track chapters');
 assert.ok(await l('.sn-dialog').evaluate(d=>d.scrollWidth<=d.clientWidth));
 await shot('mobile-tracking');
 await click('Close');
 await click('My Reading Journey');await l('.sn-body summary').first().click();
 await l('.bible-plan-settings select').selectOption('mixed');await click('Save plan settings');
 assert.equal(await p.evaluate(()=>state.bible.plan.mode),'mixed');
 assert.deepEqual(await reads(),['0:1','0:3']);
 assert.ok(await p.evaluate(()=>Object.keys(state.bible.awards).length>0));
 await click('Close');
 await l('.sn-book input').fill('John 3:16');await click('Search');
 await p.getByLabel('Compare with').selectOption('');
 for(const name of ['WEB','ASV','BSB','BBE','KJV','NLT','NIV','NKJV']){
  await p.getByLabel('Reading translation').selectOption(name);
  assert.ok((await l('#biblePassage a').first().getAttribute('href')).includes(name));
  if(!['NLT','NIV','NKJV'].includes(name))await l('.bible-verse-line').waitFor();
 }
 await p.route('https://rest.api.bible/**',r=>r.fulfill({json:{data:r.request().url().endsWith('/bibles')?[{abbreviation:'NKJV',id:'test'}]:{passages:[{reference:'John 3:16',content:'Test passage'}]}}}));
 await l('.bible-connection summary').click();await l('.bible-connection input').fill('isolated-test');
 await click('Connect NKJV');await p.getByText(/NKJV connected/).waitFor();
 await l('.bible-search button').click();await p.getByText('Test passage').waitFor();
 await l('.bible-connection summary').click();await click('Remove connection');
 await click('Close');
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
});
