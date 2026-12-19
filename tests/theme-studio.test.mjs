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
async function apply(p,name){await studio(p);await p.getByRole('button',{name,exact:true}).click();await p.locator('.ts-close').click();await settle(p);}
const appearance=p=>p.evaluate(()=>JSON.stringify(state.redesignAppearance||{}));
test('nine presets apply corresponding repeating body and hero artwork',async()=>{const {page:p,context:c}=await open();try{const list=await p.evaluate(()=>GlowThemeStudio.choices.slice(1,10).map(x=>[x[0],x[1]]));for(const [id,name] of list){await apply(p,name);const r=await p.evaluate(()=>({body:getComputedStyle(document.querySelector('body>main')).backgroundImage,repeat:getComputedStyle(document.querySelector('body>main')).backgroundRepeat,hero:document.querySelector('.gh-banner').style.backgroundImage,size:getComputedStyle(document.querySelector('.gh-banner')).backgroundSize}));assert.match(r.body,new RegExp('themes/'+id+'/body-tile.webp'));assert.match(r.repeat,/repeat/);assert.match(r.hero,new RegExp('themes/'+id+'/hero.webp'));assert.equal(r.size,'cover');}}finally{await c.close();}});
test('reload, sync serialization and account isolation',async()=>{const {page:p,context:c}=await open();try{await p.evaluate(()=>{DashboardSyncBridge.setScope('studio-test-a');DashboardSyncBridge.apply({state:DashboardSyncCore.blank(),extras:{}});});await apply(p,'Winter Glow');const saved=await appearance(p);assert.equal(await p.evaluate(()=>DashboardSyncCore.decode(DashboardSyncCore.nextRecord(null,0,DashboardSyncCore.encode(DashboardSyncBridge.snapshot()),'test')).bundle.state.redesignAppearance.studio.theme),'winter-glow');await p.reload();await p.waitForFunction(()=>window.DashboardAppearance);assert.equal(await appearance(p),saved);assert.match(await p.locator('body>main').evaluate(e=>getComputedStyle(e).backgroundImage),/winter-glow/);await p.evaluate(()=>{window.userA=DashboardSyncBridge.snapshot();DashboardSyncBridge.setScope('studio-test-b');DashboardSyncBridge.apply({state:DashboardSyncCore.blank(),extras:{}});});assert.equal(await p.evaluate(()=>!!state.redesignAppearance?.studio),false);assert.doesNotMatch(await p.locator('body>main').evaluate(e=>getComputedStyle(e).backgroundImage),/winter-glow/);await p.evaluate(()=>{DashboardSyncBridge.setScope('studio-test-a');DashboardSyncBridge.apply(window.userA);});assert.equal(await appearance(p),saved);}finally{await c.close();}});
test('Contrast preserves gradients and photos and outlines text over mixed backgrounds',async()=>{const {page:p,context:c}=await open();try{await p.evaluate(()=>{const f=document.createElement('div');f.id='contrastCases';f.innerHTML=`<p style="background:#fff">Light</p><p style="background:#10142f">Dark</p><button style="background:linear-gradient(90deg,#000,#fff)!important">Gradient</button><p style="background-image:url('./oz-landscape.webp')">Photo</p><span class="cf-status" data-status="cleared">Cleared</span>`;document.querySelector('#content').append(f);});await settle(p);const r=await p.locator('#contrastCases>*').evaluateAll(a=>a.map(e=>({color:getComputedStyle(e).color,image:getComputedStyle(e).backgroundImage,edge:getComputedStyle(e).textShadow,ratio:GlowThemeStudio.ratio(getComputedStyle(e).color,getComputedStyle(e).backgroundColor)})));assert.ok(r.slice(0,2).every(x=>x.ratio>=4.5),JSON.stringify(r));assert.match(r[2].image,/gradient/);assert.match(r[3].image,/oz-landscape/);assert.ok(r.slice(2,4).every(x=>x.edge!=='none'));assert.notEqual(r[4].color,'rgb(0, 0, 0)');}finally{await c.close();}});
test('Wizard of Oz restores exact native backgrounds',async()=>{const {page:p,context:c}=await open();try{await p.evaluate(()=>{state.redesignAppearance={selectedTheme:'oz'};render();});const before=await p.evaluate(()=>['body>aside','body>main','#appMobileHeader'].map(s=>getComputedStyle(document.querySelector(s)).background));await apply(p,'Midnight Celestial');await apply(p,'Wizard of Oz');assert.deepEqual(await p.evaluate(()=>['body>aside','body>main','#appMobileHeader'].map(s=>getComputedStyle(document.querySelector(s)).background)),before);}finally{await c.close();}});
const click=(p,name)=>p.locator('.ts-dialog').getByRole('button',{name,exact:true}).click();
async function setColor(p,area,hex){
 await click(p,area);
 await p.getByLabel(area+' hex color').fill(hex);
 await click(p,'Set color');
 await settle(p);
}
test('three rows, original artwork, keyboard controls and mobile overflow',async()=>{
 const {page:p,context:c,errors}=await open({width:390,height:844});
 try{
  await studio(p);
  assert.equal(await p.locator('.ts-strip').count(),3);
  assert.equal(await p.locator('.ts-dialog [role=tab],.ts-preview').count(),0);
  assert.equal(await p.locator('.ts-jewel').first().innerText(),'Original Glow');
  assert.match(await p.locator('.ts-frame').first().evaluate(e=>getComputedStyle(e).backgroundImage),/crystal.png/);
  assert.equal(await p.locator('.ts-dialog').evaluate(e=>e.scrollWidth<=e.clientWidth),true);
  assert.equal(await p.locator('.ts-strip').first().evaluate(e=>new Set([...e.children].map(n=>n.offsetTop)).size),1);
  await click(p,'Body');await click(p,'Sidebar');
  assert.equal(await p.locator('.ts-dialog input[type=color]').count(),1);
  await p.keyboard.press('Escape');
  assert.equal(await p.locator('.ts-tools').isVisible(),false);
  assert.deepEqual(errors,[]);
 }finally{await c.close()}
});
test('independent surfaces, uploaded images, sparkles and restoration on a returning account',async()=>{
 const {page:p,context:c,errors}=await open();
 try{
  await p.evaluate(()=>{
   DashboardSyncBridge.setScope('studio-jewels');
   DashboardSyncBridge.apply({state:DashboardSyncCore.blank(),extras:{}});
   state.profile={displayName:'Rowan',photo:'data:image/jpeg;base64,YQ=='};
   state.notes=[{text:'Keep'}];state.redesignHomeSections=['Calendar','Journal'];
   state.dashboardAppearanceV2={home:{order:['Journal','Calendar'],banner:{visible:true,title:'My banner'}}};
   go('Overview');
  });
  await studio(p);
  await click(p,'Winter Glow');
  await setColor(p,'Body','#101018');
  await setColor(p,'Sidebar','#ffffff');
  const colors=()=>p.evaluate(()=>['body>main','body>aside'].map(s=>{
   const style=getComputedStyle(document.querySelector(s));return [style.backgroundColor,style.color];
  }));
  assert.deepEqual(await colors(),[['rgb(16, 16, 24)','rgb(255, 255, 255)'],['rgb(255, 255, 255)','rgb(0, 0, 0)']]);
  for(const area of ['Sidebar','Body']){
   if(area==='Body')await click(p,area);
   await p.locator('.ts-dialog input[type=file]').setInputFiles(path.join(root,'assets/themes/winter-glow/hero.webp'));
   await p.waitForFunction(area=>state.redesignAppearance.studio.images[area]?.mode==='custom',area);
   assert.match(await p.locator(area==='Body'?'body>main':'body>aside').evaluate(e=>getComputedStyle(e).backgroundImage),/data:image/);
   await click(p,'Restore '+area);
  }
  await click(p,'Sparkles');
  assert.equal(await p.evaluate(()=>document.body.hasAttribute('data-glitter-enabled')),true);
  assert.ok(await p.locator('.home-journal-sparkles .journal-magic-star').count()>0);
  await click(p,'Sparkles');
  assert.equal(await p.evaluate(()=>document.body.hasAttribute('data-glitter-enabled')),false);
  await click(p,'Save Theme');await p.getByLabel('Theme name').fill('Ice');await click(p,'Save');
  await click(p,'Original Glow');
  const saved=await appearance(p);
  await p.reload();await p.evaluate(()=>go('Overview'));await settle(p);
  assert.equal(await appearance(p),saved);
  assert.equal(await p.locator('body[data-pearl-sidebar] .gh-palace.gh-gems').count(),1);
  assert.deepEqual(await p.locator('.gh-card h3').allTextContents(),['Journal','Calendar']);
  assert.deepEqual(await p.evaluate(()=>[state.profile.displayName,state.profile.photo,state.notes[0].text,state.redesignAppearance.savedThemes[0].name,state.dashboardAppearanceV2.home.banner.title]),['Rowan','data:image/jpeg;base64,YQ==','Keep','Ice','My banner']);
  assert.deepEqual(errors,[]);
 }finally{await c.close()}
});
test('personal themes apply, rename, update, reload and delete independently',async()=>{
 const {page:p,context:c,errors}=await open();
 try{
  await p.evaluate(()=>{DashboardSyncBridge.setScope('personal');DashboardSyncBridge.apply({state:DashboardSyncCore.blank(),extras:{}})});
  await studio(p);await click(p,'Ocean Glass');await click(p,'Save Theme');
  await p.getByLabel('Theme name').fill('Blue');await click(p,'Save');
  await click(p,'Manage Blue');await p.getByLabel('Theme name').fill('Sea');await click(p,'Rename');
  await click(p,'Original Glow');await click(p,'Sea');
  assert.equal(JSON.parse(await appearance(p)).studio.theme,'ocean-glass');
  await setColor(p,'Sidebar','#142748');
  await click(p,'Manage Sea');await click(p,'Update from current');
  await click(p,'Original Glow');
  await p.reload();
  await p.evaluate(()=>{document.body.classList.remove('fb-account-locked');document.querySelectorAll('[inert]').forEach(n=>n.inert=false);document.querySelector('#fbAccountGate')?.remove()});
  await studio(p);await click(p,'Sea');
  assert.equal(JSON.parse(await appearance(p)).studio.regions.Sidebar.base,'#142748');
  await click(p,'Manage Sea');await click(p,'Delete');await click(p,'Confirm delete');
  assert.equal(JSON.parse(await appearance(p)).savedThemes.length,0);
  assert.deepEqual(errors,[]);
 }finally{await c.close()}
});
test('save failures roll back and account changes close the studio',async()=>{
 const {page:p,context:c}=await open();
 try{
  const before=await appearance(p);
  await p.evaluate(()=>{save=()=>{throw Error('Storage full')}});
  await studio(p);await click(p,'Rose Romance');
  assert.equal(await appearance(p),before);
  assert.match(await p.locator('.ts-status').innerText(),/Storage full/);
  await p.evaluate(()=>dispatchEvent(new Event('dashboard:account-changing')));
  await p.locator('.ts-dialog').waitFor({state:'detached'});
 }finally{await c.close()}
});
test('legacy page styles and personal images survive unrelated edits',async()=>{
 const {page:p,context:c}=await open();
 try{
  await p.evaluate(()=>{
   const src=document.createElement('canvas').toDataURL('image/jpeg');
   state.dashboardAppearanceV2={images:{Overview:{mode:'custom',src}}};
   state.dashboardPersonalization={regions:{Journal:{Sidebar:{color:'#214365',designs:[]}}}};
   state.redesignAppearance={regions:{Text:{color:'red'}}};
   go('Journal');
  });
  const before=await p.evaluate(()=>state.dashboardAppearanceV2.images.Overview.src);
  await studio(p);
  await setColor(p,'Body','#123456');
  assert.match(await p.locator('body>aside').evaluate(e=>getComputedStyle(e).background),/33, 67, 101/);
  await click(p,'Rose Romance');await click(p,'Original Glow');
  assert.equal(await p.evaluate(()=>state.dashboardAppearanceV2.images.Overview.src),before);
  assert.equal(await p.evaluate(()=>document.body.hasAttribute('data-pearl-sidebar')),true);
  assert.equal(await p.evaluate(()=>state.redesignAppearance.regions),undefined);
 }finally{await c.close()}
});
