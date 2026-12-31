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

test('one countdown follows the user through both libraries, reload and account changes',async()=>{
 const {page:p,context,errors}=await open();
 try {
  p.setDefaultTimeout(4500);
  await p.evaluate(()=>{
   DashboardSyncBridge.setScope('unwind-a');
   DashboardSyncBridge.apply({state:DashboardSyncCore.blank(),extras:{}});
   go('Focus timer');
  });
  const clock=p.locator('.fu-clock output');
  const action=name=>p.locator('.fu-controls').getByText(name,{exact:true}).click();
  await p.locator('.fu-minutes button').first().click();
  assert.equal(await clock.innerText(),'05:00');
  await p.getByLabel('Custom minutes').fill('7');
  await p.keyboard.press('Tab');
  assert.equal(await clock.innerText(),'07:00');
  await action('Start');
  await p.waitForTimeout(1150);
  await action('Pause');
  const remaining=await p.evaluate(()=>state.masterFocus.remaining);
  assert.ok(remaining<420000 && remaining>410000);
  await action('Resume');
  const end=await p.evaluate(()=>state.masterFocus.end);
  await p.locator('button.fu-frame').first().click();
  assert.match(await p.locator('#content').innerText(),/Browse ideas/);
  await p.evaluate(()=>go('Focus timer'));
  await p.locator('button.fu-frame').last().click();
  await p.locator('.glow-game-grid').first().waitFor();
  const titles=await p.locator('#content').textContent();
  for(const title of 'Bingo|Blackjack|Bowling|Break Glass|Chess|Glow Maze|Hangman|Memory Match|Milk Jug Toss|Minesweeper|Pong|Tetris|Tic-Tac-Toe|Uno|Water Sort|Bubble Wrap|Fidget Spinner|Glow Sand|Kaleidoscope|Little Wins|Quiet Clean|Ripple Pond'.split('|'))
   assert.match(titles,new RegExp(title,'i'));
  assert.equal(await p.evaluate(()=>state.masterFocus.end),end);
  await p.reload();
  await p.evaluate(()=>{
   document.body.classList.remove('fb-account-locked');
   document.querySelectorAll('[inert]').forEach(n=>n.inert=false);
   document.querySelector('#fbAccountGate')?.remove();
   go('Focus timer');
  });
  assert.equal(await p.evaluate(()=>state.masterFocus.end),end);
  assert.equal(await p.evaluate(()=>{
   const snapshot=DashboardSyncBridge.snapshot();
   const bundle=DashboardSyncCore.decode(DashboardSyncCore.nextRecord(null,0,DashboardSyncCore.encode(snapshot),'test')).bundle;
   DashboardSyncBridge.setScope('unwind-b');
   DashboardSyncBridge.apply({state:DashboardSyncCore.blank(),extras:{}});
   const isolated=!state.masterFocus?.end;
   DashboardSyncBridge.setScope('unwind-a');
   DashboardSyncBridge.apply(bundle);
   go('Focus timer');
   return isolated && state.masterFocus.end;
  }),end);
  await action('Reset');
  assert.equal(await clock.innerText(),'07:00');
  await p.getByLabel('Add a minute').click();
  assert.equal(await clock.innerText(),'08:00');
  await p.getByLabel('Subtract a minute').click();
  await action('Start');
  await p.evaluate(()=>{state.masterFocus.end=Date.now()-1});
  await p.waitForFunction(()=>state.masterFocus.sessions.length===1);
  assert.equal(await clock.innerText(),'00:00');
  assert.equal(await p.evaluate(()=>state.masterFocus.end),0);
  await action('Reset');
  assert.equal(await clock.innerText(),'07:00');
  assert.deepEqual(errors,[]);
 } finally {await context.close()}
});

test('background, books and responsive layout',async()=>{
 const {page:p,context,errors}=await open();
 try {
  p.setDefaultTimeout(5000);
  await p.locator('.book-stack-trigger').click();
  const menu=p.getByRole('navigation',{name:'Book navigation'});
  await menu.getByRole('button',{name:'Focus & Unwind',exact:true}).click();
  await menu.getByRole('button',{name:'Focus & Unwind',exact:true}).click();
  const row=p.locator('.fu-row');
  await p.evaluate(async()=>{await Promise.all([...document.querySelectorAll(".fu-page img")].map(i=>i.decode()));await document.fonts.ready});
  await settle(p);
  await p.locator(".book-stack-trigger").scrollIntoViewIfNeeded();
  const before=await row.boundingBox();
  await p.locator('.book-stack-trigger').click();
  await p.locator('.book-navigation-menu:popover-open').waitFor();
  assert.deepEqual(await row.boundingBox(),before);
  await p.keyboard.press('Escape');
  const art=()=>p.locator('.fu-row img').evaluateAll(images=>images.map(i=>[i.src,getComputedStyle(i).filter,getComputedStyle(i.parentNode,'::after').backgroundImage]));
  const original=await art();
  await apply(p,'Winter Glow');
  assert.equal(await p.locator('.fu-palace').count(),0);
  assert.deepEqual(await art(),original);
  await apply(p,'Original Glow');
  assert.equal(await p.locator('.fu-palace').count(),1);
  for(const width of [1366,820,390]){
   await p.setViewportSize({width,height:820});
   await settle(p);
   assert.ok(await row.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  }
  assert.deepEqual(errors,[]);
 } finally {await context.close()}
});

test('book destinations, profile, Settings and game categories',async()=>{
 const {page:p,context,errors}=await open();
 try {
  await p.evaluate(()=>{state.profile={displayName:'Rowan'};DashboardProfile.refresh();go('Overview')});
  const trigger=p.getByRole('button',{name:'Page navigation',exact:true});
  const menu=p.getByRole('navigation',{name:'Book navigation'});
  const bookCategories=await p.evaluate(()=>BookNavigation.categories.map(category=>({
    label:category.label,
    groups:category.groups.map(label=>BookNavigation.destinations.find(group=>group[0]===label))
  })));
  const homeSize=await trigger.locator("img").boundingBox();
  await trigger.click();
  assert.equal(await menu.locator('.navigation-book').count(),7);
  assert.equal(await menu.locator('[aria-current]').innerText(),'Sanctuary');
  await p.keyboard.press('Escape');
  for(const category of bookCategories){
   for(const [group,...routes] of category.groups){
    await trigger.click();
    await menu.getByRole('button',{name:category.label,exact:true}).click();
    if(category.groups.length!==1||routes.length!==1){
      const name=routes.length>1?({'Daily priorities':'Tasks','Shopping List':'Grocery List','Time for You':'Little Joys','Focus timer':'Focus & Unwind'}[routes[0]]||routes[0]):group;
      await menu.getByRole('button',{name,exact:true}).click();
    }
    assert.equal(await menu.isVisible(),false);
    assert.equal(await p.locator('body>aside').isVisible(),false);
    const size=await trigger.locator("img").boundingBox();
    assert.ok(size.width<=Math.max(homeSize.width,116)+1);
    assert.equal(await p.locator('main').evaluate(e=>e.getBoundingClientRect().x),0);
    if(group==='Settings'){
      assert.ok(await p.locator('#appSettings').isVisible());
      assert.match(await p.locator('#appSettings').textContent(),/Share/);
      assert.equal(await p.locator('#appSettings #fbSyncStatus').count(),1);
      await p.keyboard.press('Escape');
    }else if(group==='Themes'){
      assert.ok(await p.locator('.ts-dialog').isVisible());
      await p.locator('.ts-close').click();
    }else{
      assert.equal(await p.locator('body').getAttribute('data-glow-page'),routes[0]);
      await trigger.click();
      assert.equal(await menu.locator('.navigation-book[aria-current]').innerText(),category.label);
      await p.keyboard.press('Escape');
    }
   }
  }
  await p.locator('.dashboard-profile-avatar').click();
  assert.ok(await p.locator('#dashboardProfile').isVisible());
  await p.keyboard.press('Escape');
  await p.evaluate(()=>go('Focus timer'));
  await p.locator('button.fu-frame').last().click();
  const games=new Set();
  const categories=p.locator('.game-choices button');
  assert.equal(await categories.count(),6);
  for(const b of await categories.all()){
   await b.click();
   const titles=await p.locator('#glowPlayPuzzles .glow-game-tile:visible strong').allTextContents();
   assert.ok(titles.length,await b.innerText());
   for(const title of titles){assert.ok(!games.has(title),title);games.add(title)}
  }
  assert.equal(games.size,15);
  await p.locator('.fairy-related').getByText('Little Joys').click();
  await p.getByText('Relaxation activities',{exact:true}).click();
  assert.equal(await p.locator('#glowRelaxUnwind .glow-game-tile:visible').count(),7);
  assert.deepEqual(errors,[]);
 } finally {await context.close()}
});
