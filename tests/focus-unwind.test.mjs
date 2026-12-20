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

test('background, fairy and responsive layout',async()=>{
 const {page:p,context,errors}=await open();
 try {
  p.setDefaultTimeout(5000);
  await p.locator('#dashboardFocusShortcut').click();
  const row=p.locator('.fu-row');
  await p.evaluate(async()=>{await Promise.all([...document.querySelectorAll(".fu-page img")].map(i=>i.decode()));await document.fonts.ready});
  await settle(p);
  await p.locator(".fu-page .gh-fairy>button").scrollIntoViewIfNeeded();
  const before=await row.boundingBox();
  await p.locator('.fu-page .gh-fairy>button').click();
  await p.locator('.gh-fairy-nav:popover-open').waitFor();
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
