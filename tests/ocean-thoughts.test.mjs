import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');

// Run against a static server. No sign-in, external requests or real storage.
test('Brain Dump and Notes isolation',async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
 const p=await browser.newPage({viewport:{width:1500,height:1120},timezoneId:'America/Chicago'});
 const errors=[];
 p.on('pageerror',e=>console.log(e.message)||errors.push(e.message));
 p.setDefaultTimeout(4500);
 const url=process.env.OCEAN_URL||'http://localhost:3000';
 await p.route('**/*',r=>new URL(r.request().url()).origin===url?r.continue():r.abort());
 await p.goto(url,{timeout:30000});
 await p.evaluate(()=>{
  document.body.classList.remove('fb-account-locked');
  document.querySelectorAll('[inert]').forEach(n=>n.inert=false);
  document.querySelector('#fbAccountGate')?.remove();
  save=()=>{window.snapshot=JSON.stringify(state)};
  state.notes=[
   {id:'note',title:'A planner note',text:'Leave this alone',notePinned:true},
   {id:'pin',title:'Weekend',text:'Take a slow walk by the lake.',noteSection:'brain-dump',noteUpdated:'2026-12-10',notePinned:true},
   {id:'arch',text:'Find the sketchbook.',noteSection:'brain-dump',date:'2026-12-09',noteArchived:true}
  ];
  go('Quick notes');
 });
 const l=s=>p.locator(s),writing=l('.ocean-thoughts textarea'),saved=l('.ocean-saved');
 const noteLayout=()=>l('.pl-notes').evaluate(e=>[e.innerText,getComputedStyle(e.querySelector('.pl-editor')).backgroundImage]);
 const before=await noteLayout();
 const shot=async name=>{
  await p.mouse.move(0,0);await p.evaluate(()=>{scrollTo(0,0);return document.fonts.ready});
  await p.waitForTimeout(350);
  await p.screenshot({path:path.resolve(process.env.OCEAN_SHOTS||'audit-results/ocean',name+'.png'),fullPage:true});
 };
 const visit=()=>p.evaluate(()=>go('Brain Dump'));
 const open=()=>l('.ocean-saved>summary').click();
 const thought=name=>l('.ocean-saved article').filter({hasText:name}).first();
 const action=async (text,name)=>{
  const row=thought(text);await row.locator('summary').click();
  await row.getByRole('button',{name,exact:true}).click();
 };
 const snapshot=()=>p.evaluate(()=>JSON.parse(snapshot));
 await visit();
 assert.ok(await writing.evaluate(el=>document.activeElement===el));
 assert.equal(await saved.evaluate(el=>el.open),false);
 await shot('writing');
 await p.keyboard.type('Make time to watch the sunset.');
 await p.evaluate(()=>{state=JSON.parse(snapshot);render()});
 assert.equal(await writing.inputValue(),'Make time to watch the sunset.');
 await l('.ocean-save button').click();
 assert.equal(await writing.inputValue(),'');
 assert.ok(!(await snapshot()).brainDumpDraft);
 await open();assert.equal(await l('.ocean-saved article').count(),3);
 await shot('expanded');
 await p.setViewportSize({width:1500,height:1600});await p.waitForTimeout(250);
 await thought('sunset').locator('summary').click();
 await p.waitForTimeout(500);await p.screenshot({path:path.resolve(process.env.OCEAN_SHOTS||'audit-results/ocean','actions.png')});assert.ok(await l('.ocean-saved .mr-menu-items').nth(1).isVisible());await p.keyboard.press('Escape');
 await p.setViewportSize({width:1500,height:1120});
 await l('.ocean-tools input').fill('sketch');
 assert.equal(await l('.ocean-saved article').count(),1);
 await l('.ocean-tools input').fill('');
 await l('.ocean-tools select').selectOption('Pinned');
 assert.equal(await l('.ocean-saved article').count(),1);
 await l('.ocean-tools select').selectOption('All');
 await writing.fill('Separate unfinished thought');
 await action('sunset','Edit');
 await l('.mr-dialog[open] textarea').fill('Evening walk');
 await l('.mr-dialog[open] [type=submit]').click();
 assert.equal(await writing.inputValue(),'Separate unfinished thought');
 await action('Evening walk','Archive');await action('Evening walk','Restore');
 await action('Evening walk','Pin');await action('Evening walk','Unpin');
 p.once('dialog',d=>d.accept());await action('Evening walk','Delete');
 assert.equal((await snapshot()).notes.length,3);
 await p.evaluate(()=>{state=JSON.parse(snapshot);go('Quick notes')});assert.deepEqual(await noteLayout(),before);
 await visit();assert.equal(await saved.evaluate(el=>el.open),false);
 await open();await action('sketchbook','Convert to Note');
 await action('slow walk','Convert to Task');
 const data=await snapshot();
 assert.equal(data.notes.at(-1).noteArchived,false);assert.equal(data.notes.at(-1).noteSection,undefined);
 assert.equal(data.priorities.at(-1).title,'Take a slow walk by the lake.');
 assert.equal(data.notes[0].text,'Leave this alone');
 const surface=()=>l('.ocean-thoughts').evaluate(el=>getComputedStyle(el).backgroundImage);
 const first=await surface();assert.match(first,/ocean-thoughts/);
 await p.evaluate(()=>{state.redesignAppearance={studio:GlowThemeStudio.preset('iridescent-dream')};GlowThemeStudio.apply();render()});
 assert.equal(await surface(),first);
 p.once('dialog',d=>d.accept());await l('.ocean-tools').getByText('Clear draft').click();
 await shot('alternate');
 await p.setViewportSize({width:390,height:844});assert.equal(await p.locator('#railToggle').count(),0);
 await shot('mobile-expanded');
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await open();await shot('mobile');
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
});
