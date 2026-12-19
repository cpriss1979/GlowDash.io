import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(new URL('..',import.meta.url).pathname);let browser,server,url;
test.before(async()=>{server=http.createServer(async(req,res)=>{try{const p=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname.replace(/\/$/,'/index.html'));if(!p.startsWith(root+path.sep))throw Error();res.setHeader('Content-Type',p.endsWith('.js')?'text/javascript':p.endsWith('.css')?'text/css':p.endsWith('.html')?'text/html':p.endsWith('.webp')?'image/webp':'application/octet-stream');res.end(await fs.readFile(p));}catch{res.statusCode=404;res.end();}});await new Promise(r=>server.listen(0,'127.0.0.1',r));url='http://127.0.0.1:'+server.address().port;browser=await chromium.launch({...(process.env.PLAYWRIGHT_CHANNEL?{channel:process.env.PLAYWRIGHT_CHANNEL}:{}),headless:true});});
test.after(async()=>{await browser?.close();await new Promise(r=>server?.close(r));});
async function open(viewport={width:1366,height:768}){const context=await browser.newContext({viewport}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());await page.goto(url);await page.waitForFunction(()=>window.GlowThemeStudio&&window.DashboardAppearance);await page.evaluate(()=>{document.body.classList.remove('fb-account-locked');document.querySelectorAll('[inert]').forEach(n=>n.inert=false);document.querySelector('#fbAccountGate')?.remove();DashboardSyncBridge.onChange=null;go('Overview');});return {page,context,errors};}
const settle=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
async function studio(p){await p.evaluate(()=>DashboardThemes.open());}
async function apply(p,name){await studio(p);await p.getByRole('button',{name,exact:true}).click();await p.getByRole('button',{name:'Apply Entire Theme',exact:true}).click();await settle(p);}
const appearance=p=>p.evaluate(()=>JSON.stringify(state.redesignAppearance||{}));
test('11 choices, supplied art, desktop fit and keyboard tabs',async()=>{const {page:p,context:c,errors}=await open();try{await studio(p);assert.equal(await p.locator('.ts-theme').count(),11);await p.getByRole('button',{name:'Iridescent Dream',exact:true}).click();await settle(p);assert.equal(await p.locator('.ts-theme img').evaluateAll(a=>a.every(i=>i.complete&&i.naturalWidth>0)),true);assert.equal(await p.locator('.ts-panel').evaluate(e=>e.scrollHeight<=e.clientHeight+1),true);await p.getByRole('tab',{name:'Themes',exact:true}).focus();await p.keyboard.press('ArrowRight');assert.equal(await p.getByRole('tab',{name:'Customize'}).getAttribute('aria-selected'),'true');for(const name of ['Images','Effects','Themes'])await p.getByRole('tab',{name,exact:true}).click();assert.deepEqual(errors,[]);}finally{await c.close();}});
test('nine presets apply corresponding repeating body and hero artwork',async()=>{const {page:p,context:c}=await open();try{const list=await p.evaluate(()=>GlowThemeStudio.choices.slice(1,10).map(x=>[x[0],x[1]]));for(const [id,name] of list){await apply(p,name);const r=await p.evaluate(()=>({body:getComputedStyle(document.querySelector('body>main')).backgroundImage,repeat:getComputedStyle(document.querySelector('body>main')).backgroundRepeat,hero:document.querySelector('.gh-banner').style.backgroundImage,size:getComputedStyle(document.querySelector('.gh-banner')).backgroundSize}));assert.match(r.body,new RegExp('themes/'+id+'/body-tile.webp'));assert.match(r.repeat,/repeat/);assert.match(r.hero,new RegExp('themes/'+id+'/hero.webp'));assert.equal(r.size,'cover');}}finally{await c.close();}});
test('Cancel and Escape discard drafts',async()=>{const {page:p,context:c}=await open();try{const before=await appearance(p);await studio(p);await p.getByRole('button',{name:'Rose Romance',exact:true}).click();await p.getByRole('tab',{name:'Customize'}).click();await p.getByLabel('Surface color',{exact:true}).fill('#112233');await p.getByRole('button',{name:'Cancel',exact:true}).click();assert.equal(await appearance(p),before);await studio(p);await p.keyboard.press('Escape');assert.equal(await appearance(p),before);}finally{await c.close();}});
test('custom gradients and partial application preserve unselected areas',async()=>{const {page:p,context:c}=await open();try{await apply(p,'Iridescent Dream');const before=await p.evaluate(()=>structuredClone(state.redesignAppearance.studio));await studio(p);await p.getByRole('tab',{name:'Customize'}).click();await p.locator('.ts-area-chips').getByRole('button',{name:'Sidebar',exact:true}).click();await p.getByLabel('Surface color',{exact:true}).fill('#123456');await p.getByLabel('Second color',{exact:true}).fill('#234567');await p.getByRole('button',{name:'Clear All',exact:true}).click();await p.locator('.ts-scope-chips').getByRole('button',{name:'Sidebar',exact:true}).click();await p.getByRole('button',{name:'Apply to Selected Areas',exact:true}).click();const after=await p.evaluate(()=>structuredClone(state.redesignAppearance.studio));assert.equal(after.regions.Sidebar.base,'#123456');for(const a of Object.keys(before.regions).filter(a=>a!=='Sidebar'))assert.deepEqual(after.regions[a],before.regions[a]);assert.deepEqual(after.images,before.images);assert.match(await p.locator('body>aside').evaluate(e=>getComputedStyle(e).backgroundImage),/18, 52, 86/);}finally{await c.close();}});
test('legacy partial application preserves unselected computed backgrounds',async()=>{const {page:p,context:c}=await open();try{await p.evaluate(()=>{state.redesignAppearance={selectedTheme:'oz'};render();});const before=await p.evaluate(()=>['body>main','#appMobileHeader','.gh-card'].map(s=>getComputedStyle(document.querySelector(s)).background));await studio(p);await p.getByRole('button',{name:'Ocean Glass',exact:true}).click();await p.getByRole('button',{name:'Clear All',exact:true}).click();await p.locator('.ts-scope-chips').getByRole('button',{name:'Sidebar',exact:true}).click();await p.getByRole('button',{name:'Apply to Selected Areas',exact:true}).click();assert.deepEqual(await p.evaluate(()=>['body>main','#appMobileHeader','.gh-card'].map(s=>getComputedStyle(document.querySelector(s)).background)),before);assert.equal(await p.evaluate(()=>document.body.dataset.dashboardTheme),'oz');}finally{await c.close();}});
test('reload, sync serialization and account isolation',async()=>{const {page:p,context:c}=await open();try{await p.evaluate(()=>{DashboardSyncBridge.setScope('studio-test-a');DashboardSyncBridge.apply({state:DashboardSyncCore.blank(),extras:{}});});await apply(p,'Winter Glow');const saved=await appearance(p);assert.equal(await p.evaluate(()=>DashboardSyncCore.decode(DashboardSyncCore.nextRecord(null,0,DashboardSyncCore.encode(DashboardSyncBridge.snapshot()),'test')).bundle.state.redesignAppearance.studio.theme),'winter-glow');await p.reload();await p.waitForFunction(()=>window.DashboardAppearance);assert.equal(await appearance(p),saved);assert.match(await p.locator('body>main').evaluate(e=>getComputedStyle(e).backgroundImage),/winter-glow/);await p.evaluate(()=>{window.userA=DashboardSyncBridge.snapshot();DashboardSyncBridge.setScope('studio-test-b');DashboardSyncBridge.apply({state:DashboardSyncCore.blank(),extras:{}});});assert.equal(await p.evaluate(()=>!!state.redesignAppearance?.studio),false);assert.doesNotMatch(await p.locator('body>main').evaluate(e=>getComputedStyle(e).backgroundImage),/winter-glow/);await p.evaluate(()=>{DashboardSyncBridge.setScope('studio-test-a');DashboardSyncBridge.apply(window.userA);});assert.equal(await appearance(p),saved);}finally{await c.close();}});
test('save failure rolls back and account change closes draft',async()=>{const {page:p,context:c}=await open();try{const before=await appearance(p);await p.evaluate(()=>{save=()=>{throw Error('test full storage')};});await studio(p);await p.getByRole('button',{name:'Ocean Glass',exact:true}).click();await p.getByRole('button',{name:'Apply Entire Theme',exact:true}).click();assert.equal(await appearance(p),before);await p.locator('.ts-status').filter({hasText:'Could not save'}).waitFor();await p.evaluate(()=>dispatchEvent(new Event('dashboard:account-changing')));assert.equal(await p.locator('.ts-dialog[open]').count(),0);}finally{await c.close();}});
test('personal images retained and restored after switching to defaults',async()=>{const {page:p,context:c}=await open();try{await p.evaluate(()=>{const c=document.createElement('canvas');c.width=2;c.height=2;const src=c.toDataURL('image/jpeg');state.dashboardAppearanceV2={images:{Overview:{mode:'custom',src}}};window.personal=src;render();});await apply(p,'Rose Romance');await studio(p);await p.getByLabel('When switching themes').selectOption('theme');await p.getByRole('button',{name:'Winter Glow',exact:true}).click();await p.getByRole('button',{name:'Apply Entire Theme',exact:true}).click();assert.match(await p.locator('.gh-banner').evaluate(e=>e.style.backgroundImage),/winter-glow/);assert.equal(await p.evaluate(()=>state.dashboardAppearanceV2.images.Overview.src===window.personal),true);await studio(p);await p.getByRole('tab',{name:'Images'}).click();await p.getByLabel('Image source').selectOption('custom');await p.getByRole('button',{name:'Save Changes',exact:true}).click();assert.match(await p.locator('.gh-banner').evaluate(e=>e.style.backgroundImage),/data:image/);}finally{await c.close();}});
test('Contrast preserves gradients and photos and outlines text over mixed backgrounds',async()=>{const {page:p,context:c}=await open();try{await p.evaluate(()=>{const f=document.createElement('div');f.id='contrastCases';f.innerHTML=`<p style="background:#fff">Light</p><p style="background:#10142f">Dark</p><button style="background:linear-gradient(90deg,#000,#fff)!important">Gradient</button><p style="background-image:url('./oz-landscape.webp')">Photo</p><span class="cf-status" data-status="cleared">Cleared</span>`;document.querySelector('#content').append(f);});await settle(p);const r=await p.locator('#contrastCases>*').evaluateAll(a=>a.map(e=>({color:getComputedStyle(e).color,image:getComputedStyle(e).backgroundImage,edge:getComputedStyle(e).textShadow,ratio:GlowThemeStudio.ratio(getComputedStyle(e).color,getComputedStyle(e).backgroundColor)})));assert.ok(r.slice(0,2).every(x=>x.ratio>=4.5),JSON.stringify(r));assert.match(r[2].image,/gradient/);assert.match(r[3].image,/oz-landscape/);assert.ok(r.slice(2,4).every(x=>x.edge!=='none'));assert.notEqual(r[4].color,'rgb(0, 0, 0)');}finally{await c.close();}});
test('manual text preferences ignored and preserved; preview selects area',async()=>{const {page:p,context:c}=await open();try{await p.evaluate(()=>{state.dashboardPersonalization={clockColors:{digitalClock:'#ffeeff'}};state.redesignAppearance={regions:{Time:{color:'#ffeeff'},Username:{color:'#ffeeff'}}};render();});await settle(p);assert.notEqual(await p.locator('#digitalClock').evaluate(e=>getComputedStyle(e).color),'rgb(255, 238, 255)');assert.equal(await p.evaluate(()=>state.dashboardPersonalization.clockColors.digitalClock),'#ffeeff');await studio(p);await p.locator('.ts-preview [data-ts-area="Containers"]').first().click();assert.equal(await p.getByRole('tab',{name:'Customize'}).getAttribute('aria-selected'),'true');assert.equal(await p.locator('.ts-area-chips').getByRole('button',{name:'Containers',exact:true}).getAttribute('aria-pressed'),'true');assert.equal(await p.getByLabel(/text color/i).count(),0);}finally{await c.close();}});
test('Wizard of Oz restores exact native backgrounds',async()=>{const {page:p,context:c}=await open();try{await p.evaluate(()=>{state.redesignAppearance={selectedTheme:'oz'};render();});const before=await p.evaluate(()=>['body>aside','body>main','#appMobileHeader'].map(s=>getComputedStyle(document.querySelector(s)).background));await apply(p,'Midnight Celestial');await apply(p,'Wizard of Oz');assert.deepEqual(await p.evaluate(()=>['body>aside','body>main','#appMobileHeader'].map(s=>getComputedStyle(document.querySelector(s)).background)),before);}finally{await c.close();}});
test('effects persist and reduced motion disables animation',async()=>{const {page:p,context:c}=await open();try{await apply(p,'Iridescent Dream');await studio(p);await p.getByRole('tab',{name:'Effects'}).click();await p.getByLabel('Sparkle intensity').selectOption('full');await p.getByRole('button',{name:'Save Changes',exact:true}).click();assert.equal(await p.locator('.home-journal-sparkles .journal-magic-star').count(),56);assert.equal(await p.locator('.home-journal-sparkles').evaluate(e=>getComputedStyle(e).pointerEvents),'none');await p.emulateMedia({reducedMotion:'reduce'});assert.equal(await p.locator('.home-journal-sparkles i').first().evaluate(e=>getComputedStyle(e).animationName),'none');await p.reload();await p.waitForFunction(()=>window.DashboardAppearance);assert.equal(await p.evaluate(()=>document.body.dataset.glitterIntensity),'full');}finally{await c.close();}});
test('mobile actions accessible; Home choices and application data preserved',async()=>{const {page:p,context:c,errors}=await open({width:390,height:844});try{await p.evaluate(()=>{state.redesignHomeSections=['Projects','Journal'];state.dashboardAppearanceV2={home:{order:['Journal','Projects'],art:{}}};state.cashFlow={testSentinel:{ledger:[{id:'unchanged',amount:12345}]}};state.notes=[{id:'keep',text:'Keep me'}];window.protectedBefore=JSON.stringify([state.cashFlow,state.notes,state.redesignHomeSections,state.dashboardAppearanceV2]);render();});await studio(p);await p.getByRole('button',{name:'Golden Garden',exact:true}).click();const r=await p.locator('.ts-footer').boundingBox();assert.ok(r.y+r.height<=844);await p.getByRole('button',{name:'Apply Entire Theme',exact:true}).click();assert.equal(await p.evaluate(()=>JSON.stringify([state.cashFlow,state.notes,state.redesignHomeSections,state.dashboardAppearanceV2])===window.protectedBefore),true);assert.equal(await p.locator('.gh-card').count(),2);assert.deepEqual(errors,[]);}finally{await c.close();}});

test('Pearlescent Glass respects saved sidebars and resets independently',async()=>{
 const {page:p,context:c,errors}=await open();
 try{
  const background=()=>p.locator('body>aside').evaluate(n=>getComputedStyle(n).background);
  const pearl=await background();
  assert.match(pearl,/radial-gradient/);
  await p.evaluate(()=>{
   state.dashboardPersonalization={regions:{Journal:{Sidebar:{color:'#214365',designs:[]}}}};
   go('Journal');
  });
  assert.match(await background(),/33, 67, 101/);
  await p.evaluate(()=>go('Bible'));
  assert.equal(await background(),pearl);
  await p.evaluate(()=>{
   state.redesignAppearance={regions:{Sidebar:{background:'#213645'}}};
   render();
  });
  assert.match(await background(),/33, 54, 69/);
  await apply(p,'Midnight Celestial');
  await p.evaluate(()=>{
   const s=state.redesignAppearance.studio;
   s.images.Sidebar={mode:'custom',src:document.createElement('canvas').toDataURL()};
   render();
  });
  assert.match(await background(),/data:image/);
  const before=JSON.parse(await appearance(p)).studio;
  await studio(p);
  await p.getByRole('tab',{name:'Customize'}).click();
  await p.locator('.ts-area-chips').getByRole('button',{name:'Sidebar'}).click();
  await p.getByRole('button',{name:'Reset to default',exact:true}).click();
  assert.equal(await background(),pearl);
  const after=JSON.parse(await appearance(p)).studio;
  assert.equal(after.images.Sidebar.src,before.images.Sidebar.src);
  for(const a of Object.keys(before.regions))if(a!=='Sidebar')assert.deepEqual(after.regions[a],before.regions[a]);
  await p.reload();
  await p.waitForSelector('body[data-pearl-sidebar]');
  assert.equal(await background(),pearl);
  assert.deepEqual(errors,[]);
 }finally{await c.close()}
});

test('per-area and global resets persist on a returning customized account',async()=>{
 const {page:p,context:c,errors}=await open();
 try{
  p.setDefaultTimeout(6000);
  await p.evaluate(()=>{
   DashboardSyncBridge.setScope('theme-reset-test');
   DashboardSyncBridge.apply({state:DashboardSyncCore.blank(),extras:{}});
   state.profile={displayName:'Rowan',photo:'data:image/jpeg;base64,YQ=='};
   state.notes=[{text:'Preserve me'}];
   state.redesignAppearance={savedThemes:[{name:'My palette'}],regions:{Text:{color:'red'}}};
   state.dashboardPersonalization={clockColors:{date:'pink'},regions:{Overview:{Header:{color:'#123456'}}}};
  });
  await apply(p,'Winter Glow');
  await p.reload();
  await p.evaluate(()=>{document.body.classList.remove('fb-account-locked');document.querySelectorAll('[inert]').forEach(n=>n.inert=false);document.querySelector('#fbAccountGate')?.remove()});
  await studio(p);
  const click=name=>p.getByRole('button',{name,exact:true}).click();
  const all='Restore Default Theme';
  const before=await appearance(p);
  p.once('dialog',d=>d.dismiss());await click(all);
  assert.equal(await appearance(p),before);
  await p.getByRole('tab',{name:'Customize'}).click();
  for(const area of ['Top bar','Bottom bar','Containers','Popups','Text','Body','Buttons','Accents']){
   const prior=JSON.parse(await appearance(p)).studio.regions;
   await p.locator('.ts-area-chips').getByRole('button',{name:area,exact:true}).click();
   await click('Reset to default');
   delete prior[area];
   assert.deepEqual(JSON.parse(await appearance(p)).studio.regions,prior);
  }
  assert.equal(await p.evaluate(()=>state.dashboardPersonalization.clockColors),undefined);
  p.once('dialog',d=>d.accept());await click(all);
  const saved=await appearance(p);
  assert.deepEqual(JSON.parse(saved).studio.regions,{});
  await p.reload();assert.equal(await appearance(p),saved);
  await p.evaluate(()=>{
   const snapshot=DashboardSyncBridge.snapshot();
   DashboardSyncBridge.setScope('other-test');
   DashboardSyncBridge.apply({state:DashboardSyncCore.blank(),extras:{}});
   DashboardSyncBridge.setScope('theme-reset-test');
   DashboardSyncBridge.apply(snapshot);
  });
  assert.equal(await appearance(p),saved);
  assert.deepEqual(await p.evaluate(()=>[state.profile.displayName,state.profile.photo,state.notes[0].text,state.redesignAppearance.savedThemes[0].name,document.body.hasAttribute('data-pearl-sidebar')]),['Rowan','data:image/jpeg;base64,YQ==','Preserve me','My palette',true]);
  assert.deepEqual(errors,[]);
 }finally{await c.close()}
});

test('image and effect resets are independent, and a failed reset rolls back',async()=>{
 const {page:p,context:c}=await open();
 try{
  await apply(p,'Winter Glow');
  await p.evaluate(()=>{
   const model=state.redesignAppearance.studio;
   model.effects.intensity='full';
   model.images.Sidebar={src:document.createElement('canvas').toDataURL(),mode:'custom',opacity:70};
   render();
  });
  const before=JSON.parse(await appearance(p)).studio;
  await studio(p);
  const reset=()=>p.getByRole('button',{name:'Reset to default',exact:true}).click();
  await p.getByRole('tab',{name:'Images'}).click();
  await p.locator('.ts-image-tiles').getByRole('button',{name:'Sidebar'}).click();
  await reset();
  const model=JSON.parse(await appearance(p)).studio;
  assert.deepEqual(model.regions,before.regions);
  assert.equal(model.images.Sidebar.src,before.images.Sidebar.src);
  assert.equal(model.images.Sidebar.mode,'theme');
  assert.deepEqual(model.effects,before.effects);
  await p.getByRole('tab',{name:'Effects'}).click();
  await reset();
  assert.equal(await p.evaluate(()=>state.redesignAppearance.studio.effects.intensity===DashboardThemeCatalog.appearanceDefaults().intensity),true);
  const saved=await appearance(p);
  await p.evaluate(()=>{save=()=>{throw Error('storage full')}});
  p.once('dialog',d=>d.accept());
  await p.getByRole('button',{name:'Restore Default Theme'}).click();
  assert.equal(await appearance(p),saved);
  assert.match(await p.locator('.ts-status').innerText(),/Could not save/);
 }finally{await c.close()}
});

test('Restore Default Theme returns to Aurora Palace without changing Home choices',async()=>{
 const {page:p,context:c,errors}=await open();
 try{
  await p.evaluate(()=>{
   DashboardSyncBridge.setScope('restore-palace');
   DashboardSyncBridge.apply({state:DashboardSyncCore.blank(),extras:{}});
   state.redesignHomeSections=['Calendar','Journal'];
   state.dashboardAppearanceV2={home:{order:['Journal','Calendar'],banner:{visible:true,title:'My banner'}},
    images:{Projects:{mode:'none'}},layouts:{Projects:{test:{x:10}}}};
   state.dashboardPersonalization={colors:{Projects:{content:{background:'#112233'}}}};
   go('Overview');
  });
  await apply(p,'Winter Glow');
  await studio(p);
  await p.getByRole('tab',{name:'Customize'}).click();
  await p.locator('.ts-area-chips').getByRole('button',{name:'Containers',exact:true}).click();
  await p.getByLabel('Surface color',{exact:true}).fill('#112233');
  await p.getByRole('button',{name:'Save Changes'}).click();
  assert.equal(JSON.parse(await appearance(p)).studio.regions.Containers.base,'#112233');
  await studio(p);
  p.once('dialog',d=>d.accept());
  await p.getByRole('button',{name:'Restore Default Theme',exact:true}).click();
  async function verify(){
   await settle(p);
   assert.equal(await p.locator('body[data-pearl-sidebar]:not([data-theme-studio]) .gh-palace.gh-gems').count(),1);
   assert.match(await p.locator('.gh-home').evaluate(e=>getComputedStyle(e,'::before').backgroundImage),/palace[.]png/);
   assert.deepEqual(await p.locator('.gh-card h3').allTextContents(),['Journal','Calendar']);
   assert.equal(await p.locator('.gh-banner').evaluate(e=>e.hidden),true);
   const v=await p.evaluate(()=>state.dashboardAppearanceV2);
   assert.equal(v.home.banner.title,'My banner');
   assert.equal(v.layouts.Projects.test.x,10);
   assert.equal(v.images.Projects,undefined);
   assert.equal(await p.evaluate(()=>state.dashboardPersonalization.colors),undefined);
  }
  await verify();
  await p.reload();
  await p.evaluate(()=>go('Overview'));
  await verify();
  assert.deepEqual(errors,[]);
 }finally{await c.close()}
});
