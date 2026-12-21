import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root=path.resolve(new URL('..',import.meta.url).pathname);
let browser,server,url;
test.before(async()=>{
  server=http.createServer(async(req,res)=>{
    try{
      const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
      const file=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
      if(!file.startsWith(root+path.sep))throw Error('outside root');
      const body=await fs.readFile(file);
      res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':file.endsWith('.html')?'text/html':'application/octet-stream');
      res.end(body);
    }catch{res.statusCode=404;res.end('Not found')}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  url='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
});
test.after(async()=>{await browser?.close();await new Promise(resolve=>server?.close(resolve))});
async function open(width=1440,height=900){
  const context=await browser.newContext({viewport:{width,height}});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
  await page.goto(url);
  await page.evaluate(()=>{
    document.body.classList.remove('fb-account-locked');
    document.querySelectorAll('[inert]').forEach(element=>element.inert=false);
    document.getElementById('fbAccountGate')?.remove();
    save=()=>{};
    go('Overview');
  });
  return {context,page,errors};
}

test('Home scene and fairy navigation work without changing records',async()=>{
  const {context,page,errors}=await open();
  try{
    const before=await page.evaluate(()=>JSON.stringify({events:state.events,notes:state.notes,transactions:state.transactions}));
    assert.equal(await page.locator('.gh-sanctuary').count(),1);
    assert.match(await page.locator('main').evaluate(element=>getComputedStyle(element).backgroundImage),/forest\.webp/);
    assert.equal(await page.getByRole('button',{name:'Quick Notes'}).count(),1);
    await page.getByRole('button',{name:'Page navigation'}).click();
    assert.equal(await page.locator('.gh-fairy-nav').evaluate(element=>element.matches(':popover-open')),true);
    await page.locator('.gh-fairy-nav').getByRole('button',{name:'Calendar',exact:true}).click();
    assert.equal(await page.locator('body').getAttribute('data-glow-page'),'Calendar');
    assert.equal(await page.locator('.gh-fairy-nav').evaluate(element=>element.matches(':popover-open')),false);
    assert.equal(await page.evaluate(()=>JSON.stringify({events:state.events,notes:state.notes,transactions:state.transactions})),before);
    assert.deepEqual(errors,[]);
  }finally{await context.close()}
});

test('Home customization menu opens the current background editor',async()=>{
  const {context,page,errors}=await open();
  try{
    const before=await page.evaluate(()=>JSON.stringify(state.dashboardAppearanceV2));
    await page.getByLabel('Customize Home').click();
    await page.getByRole('button',{name:'Customize background'}).click();
    const dialog=page.locator('.gh-dialog[open]');
    assert.equal(await dialog.count(),1);
    assert.equal(await dialog.getByLabel('Show banner',{exact:true}).count(),1);
    await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
    assert.equal(await page.evaluate(()=>JSON.stringify(state.dashboardAppearanceV2)),before);
    await page.getByLabel('Customize Home').click();
    await page.getByRole('button',{name:/Turn (off|on) water sparkles/}).click();
    assert.equal(await page.locator('.gh-sanctuary').getAttribute('data-sparkles'),'off');
    assert.deepEqual(errors,[]);
  }finally{await context.close()}
});

test('Treehouse uses live saved identity and opens the profile editor',async()=>{
  const {context,page,errors}=await open(390,844);
  try{
    await page.evaluate(()=>{
      const canvas=document.createElement('canvas');canvas.width=canvas.height=32;
      canvas.getContext('2d').fillRect(0,0,32,32);
      state.profile={displayName:'Avery Test',photo:canvas.toDataURL('image/png')};
      DashboardProfile.refresh();
      dispatchEvent(new Event('dashboard:profile-changed'));
    });
    const profile=page.locator('.fairy-profile');
    assert.equal(await profile.locator(':scope > button').nth(1).innerText(),'Avery Test');
    await profile.locator('.dashboard-profile-avatar img').waitFor({state:'visible'});
    assert.match(await profile.locator('#date').innerText(),/^\w{3}, \w{3}\. \d{1,2}, \d{4}$/);
    assert.match(await profile.locator('#digitalClock').innerText(),/^\d{1,2}:\d{2}(am|pm)$/);
    await profile.locator('.dashboard-profile-avatar').click();
    assert.equal(await page.locator('#dashboardProfile').evaluate(element=>element.open),true);
    await page.locator('#dashboardProfile').evaluate(element=>element.close());
    await profile.locator(':scope > button').nth(1).click();
    assert.equal(await page.locator('#dashboardProfile').evaluate(element=>element.open),true);
    assert.deepEqual(errors,[]);
  }finally{await context.close()}
});
