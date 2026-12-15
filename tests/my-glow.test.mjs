import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');

// Run against a static server. No sign-in, external requests or real storage.
test('My Glow tabs, profile, photos, posts and preferences',async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
 const p=await browser.newPage({viewport:{width:1672,height:1150},timezoneId:'America/Chicago'});
 const errors=[];
 p.on('pageerror',e=>console.log(e.message)||errors.push(e.message));
 p.setDefaultTimeout(3500);
 const url=process.env.GLOW_URL||'http://localhost:3000';
 await p.route('**/*',r=>new URL(r.request().url()).origin===url?r.continue():r.abort());
 await p.goto(url);
 await p.evaluate(()=>{
  document.body.classList.remove('fb-account-locked');
  document.querySelectorAll('[inert]').forEach(n=>n.inert=false);
  document.querySelector('#fbAccountGate')?.remove();
  save=()=>{window.snapshot=JSON.stringify(state)};
  state.redesignAppearance={studio:GlowThemeStudio.preset('iridescent-dream')};GlowThemeStudio.apply();
  state.blogPosts=['An afternoon by the water','A walk through the gardens','Notes from the trail','A moment of stillness'].map((title,i)=>({title,id:'s'+i,category:'Travel',tags:['outdoors'],date:'2026-12-'+(14-i),blocks:[{type:'text',text:'I spent the afternoon watching the light change across the water. The walk back was slow and quiet, with enough time to take a few photos before sunset.'}],draft:false,custom:17}));
  go('Blog');
 });
 const l=s=>p.locator(s),btn=(name,scope=l('.my-glow'))=>scope.getByRole('button',{name,exact:true}).first();
 const tab=name=>btn(name,l('.mg-nav')).click(),dialog=l('.mg-dialog[open]');
 const shot=async name=>{
  await p.evaluate(()=>{scrollTo(0,0);return document.fonts.ready});await p.mouse.move(0,0);await p.waitForTimeout(350);
  await p.screenshot({fullPage:true,path:path.resolve(process.env.GLOW_SHOTS||'audit-results/my-glow',name+'.png')});
 };
 const fill=async obj=>{for(const [key,value] of Object.entries(obj))await dialog.locator('[name="'+key+'"]').fill(value)};
 const submit=async()=>dialog.locator('[type=submit]').click();
 const data=()=>p.evaluate(()=>JSON.parse(snapshot));
 p.on('dialog',d=>{console.log(d.message());d.accept()});
 await l('.approved-search').fill('My Glow');
 assert.equal(await l('aside [data-page="Blog"]:not(.approved-filtered)').first().innerText(),'My Glow');
 await l('.approved-search').fill('');
 const wav=Buffer.alloc(8044,128);
 wav.write('RIFF');wav.writeUInt32LE(8036,4);wav.write('WAVEfmt ',8);
 wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);
 wav.writeUInt32LE(8000,24);wav.writeUInt32LE(8000,28);wav.writeUInt16LE(1,32);wav.writeUInt16LE(8,34);
 wav.write('data',36);wav.writeUInt32LE(8000,40);
 await p.route('https://audio.example.test/song.wav',r=>r.fulfill({contentType:'audio/wav',body:wav}));

 assert.equal(await l('#title').textContent(),'My Glow');
 await btn('Edit profile').click();
 await fill({name:'Rowan',summary:'Weekend hiker, reader and photographer.',story:'I collect the little stories behind my photographs. This is where I keep them together.',things:'Old maps\nWildflowers\nQuiet cafés',values:'Curiosity\nKindness\nCreativity',quote:'There is always another bend in the trail.'});await submit();
 const paths=['japanese-garden','rincon-beach','tulip-garden','glandieu-falls'].map(x=>path.resolve('assets/memory-places/'+x+'.jpg'));
 await l('.mg-profile input').setInputFiles(paths[0]);await l('.mg-profile img').waitFor();
 await tab('Gallery');await btn('+ New album').click();await fill({name:'Day trips'});await submit();await btn('Day trips').click();
 await l('.mg-body input[type=file]').setInputFiles(paths);await l('.mg-grid img').nth(3).waitFor();
 await l('.mg-grid button').first().click();await fill({title:'Garden walk'});await dialog.locator('[name=favorite]').check();await submit();
 await btn('♥ Favorites').click();assert.equal(await l('.mg-grid img').count(),1);await btn('All photos').click();
 await tab('Interests');
 for(const [art,title,description] of [['Camera','Photography','Finding new angles on the familiar.'],['Lake','Hiking','Quiet trails and mountain lakes.'],['Painting','Sketching','Pocket-sized landscapes.'],['Books','Reading','Memoirs and travel writing.']]){
  await btn('New interest with '+art).click();await fill({title,description});await submit();
 }
 await tab('Currently Loving');
 for(const [i,title] of ['Morning playlist','Field guides','Nature documentaries','Window seats'].entries()){
  await l('.mg-heading button').nth(i).click();await fill({title});if(!i)await fill({url:'https://audio.example.test/song.wav'});await submit();
 }
 await l('.my-glow audio').evaluate(async el=>{el.muted=true;await el.play();el.pause()});
 await tab('Customize');await l('[name=palette]').selectOption('Rose');await btn('Save preferences').click();
 const saved=await data();assert.equal(saved.myGlow.photos.length,4);assert.equal(saved.myGlow.loving[3].type,'Little joys');
 await p.evaluate(()=>{state=JSON.parse(snapshot);render()});
 const names=['Home','My Blog','About Me','Interests','Gallery','Currently Loving','Customize'];
 for(const name of names){await tab(name);
  if(name==='Currently Loving')await l('.my-glow audio').evaluate(async el=>{el.muted=true;await el.play();el.pause()});
  await shot(name.replaceAll(' ','-'))}
 await tab('Gallery');await btn('Next ›').click();await btn('Edit photo').click();
 const prior=await dialog.locator('img').getAttribute('src');
 await dialog.locator('[type=file]').setInputFiles(paths[3]);
 await p.waitForFunction(src=>document.querySelector('.mg-dialog img').src!==src,prior);
 await submit();await btn('Edit photo').click();await btn('Delete photo',dialog).click();
 assert.equal((await data()).myGlow.photos.length,3);
 await tab('Interests');await l('.mg-grid button').first().click();await fill({title:'Film photography'});await submit();
 assert.equal((await data()).myGlow.interests[0].title,'Film photography');
 await tab('My Blog');await btn('+ New post').click();await fill({title:'First draft',article:'Private writing',tags:'one, two'});await submit();
 assert.ok((await data()).blogPosts.at(-1).draft);
 await l('.mr-blog-card').last().getByText('Read post →').click();await btn('Edit').click();
 await fill({title:'Edited draft'});await btn('Publish',dialog).click();
 assert.equal((await data()).blogPosts.at(-1).draft,false);
 await btn('Back to My Blog').click();
 await l('.mr-blog-card').last().locator('summary').click();await btn('Archive').click();
 assert.ok((await data()).blogPosts.at(-1).archived);
 await l('.my-glow .mr-disclosure>summary').click();
 await l('.my-glow .mr-disclosure .mr-menu summary').first().click();
 await btn('Restore').click();
 assert.equal((await data()).blogPosts.at(-1).archived,false);
 await l('.mr-blog-card').first().getByText('Read post →').click();await btn('Edit').click();
 await fill({title:'Edited original'});await dialog.locator('[type=submit]').click();
 const original=(await data()).blogPosts[0];
 assert.equal(original.category,'Travel');assert.deepEqual(original.tags,['outdoors']);assert.equal(original.custom,17);
 await tab('Home');
 await p.evaluate(()=>{state.redesignAppearance={};GlowThemeStudio.apply();render()});
 assert.equal(await l('.my-glow').getAttribute('data-palette'),'Rose');
 await p.setViewportSize({width:390,height:844});await l('#railToggle').click();
 for(const name of names){await tab(name);if(name==='Home')await shot('mobile');assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name)}
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
});
