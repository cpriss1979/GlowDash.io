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
    assert.match(await page.locator('main').evaluate(element=>getComputedStyle(element).backgroundImage),/dolphin-bay\/sanctuary-background\.webp/);
    assert.ok(Math.abs((await page.locator('.fairy-profile').boundingBox()).width-306)<1);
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

test('Dolphin Bay artwork stays independent of wallpapers and fits the Home guide area',async()=>{
  const {context,page,errors}=await open();
  const character=page.locator('.gh-bay-character');
  const fairy=page.locator('.fairy-global');
  try{
    for(const [width,height] of [[1440,900],[3440,1440],[390,844],[600,400]]){
      await page.setViewportSize({width,height});
      await character.evaluate(el=>el.decode());
      const scene=await page.locator('.gh-sanctuary').boundingBox();
      const art=await character.boundingBox(),nav=await fairy.boundingBox();
      assert.equal(await character.evaluate(el=>el.naturalWidth),640);
      assert.equal(await character.evaluate(el=>el.naturalHeight),361);
      assert.equal(await character.evaluate(el=>getComputedStyle(el).pointerEvents),'none');
      assert.ok(Math.abs(art.width/art.height-640/361)<.03);
      assert.ok(Math.abs(art.x-scene.x)<2);
      assert.ok(Math.abs(art.y+art.height-scene.y-scene.height)<2);
      assert.ok(nav.width<=81);
      assert.ok(nav.x>=art.x+art.width*.73);
      assert.ok(nav.x+nav.width<=width+1);
    }
    await page.setViewportSize({width:1440,height:900});
    const before=await character.boundingBox();
    await page.evaluate(()=>{
      const canvas=document.createElement('canvas');canvas.width=canvas.height=32;
      canvas.getContext('2d').fillRect(0,0,32,32);
      state.dashboardAppearanceV2??={};
      state.dashboardAppearanceV2.images??={};
      state.dashboardAppearanceV2.images.Overview={mode:'custom',src:canvas.toDataURL('image/png')};
      go('Overview');
    });
    assert.match(await page.locator('.gh-sanctuary').evaluate(el=>getComputedStyle(el).backgroundImage),/data:image/);
    const after=await character.boundingBox();
    for(const key of ['x','y','width','height'])assert.ok(Math.abs(after[key]-before[key])<2);
    await page.evaluate(()=>go('Calendar'));
    assert.equal(await character.count(),0);
    assert.ok((await fairy.boundingBox()).width>81);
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

test('Gemstone plaque uses live saved identity and opens the profile editor',async()=>{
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
    assert.match(await profile.evaluate(el=>getComputedStyle(el).backgroundImage),/iridescent-gemstone\.webp/);
    assert.ok(Math.abs((await profile.boundingBox()).width-Math.min(250,390*.64)*.85)<1);
    assert.match(await profile.locator('.fairy-greeting').innerText(),/^Good (morning|afternoon|evening),$/);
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

test('Home layout edits save, cancel, reload, and keep other page data intact',async()=>{
  const {context,page,errors}=await open();
  try{
    const stateKey='test-home-layout-snapshot';
    const original=await page.evaluate(key=>{
      state.redesignHomeSections=['Calendar','Finances'];
      state.redesignLayouts={home:{},blog:{test:{x:12,y:20}}};
      save=()=>localStorage.setItem(key,JSON.stringify(state));
      go('Overview');
      return JSON.stringify({events:state.events,notes:state.notes,transactions:state.transactions,blog:state.redesignLayouts.blog});
    },stateKey);
    const edit=async()=>{
      await page.getByLabel('Customize Home').click();
      await page.getByRole('button',{name:'Edit Layout',exact:true}).click();
    };
    const calendar=page.locator('.gh-shortcut[data-route="Calendar"]');
    await calendar.waitFor();
    assert.equal(await page.locator('.gh-shortcut').count(),2);
    assert.equal(await page.getByRole('button',{name:'Move Calendar',exact:true}).count(),0);
    const geometry=()=>calendar.evaluate(el=>[el.style.left,el.style.top,el.style.width,el.style.height]);
    const initial=await geometry();
    await edit();
    await page.getByRole('button',{name:'Move Calendar',exact:true}).press('ArrowDown');
    await page.getByRole('button',{name:'Resize Calendar',exact:true}).press('ArrowDown');
    assert.notDeepEqual(await geometry(),initial);
    await page.getByRole('button',{name:'Cancel',exact:true}).click();
    assert.deepEqual(await geometry(),initial);
    await edit();
    const handle=page.getByRole('button',{name:'Move Calendar',exact:true});
    const box=await handle.boundingBox();
    await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
    await page.mouse.down();
    await page.mouse.move(box.x+box.width/2+24,box.y+box.height/2+36,{steps:5});
    await page.mouse.up();
    await page.getByRole('button',{name:'Resize Calendar',exact:true}).press('ArrowDown');
    await page.getByRole('button',{name:'Remove Finance shortcut',exact:true}).click();
    await page.getByLabel('Shortcut to add').selectOption('Quick notes');
    await page.getByRole('button',{name:'Add shortcut',exact:true}).click();
    const changed=await geometry();
    assert.notDeepEqual(changed,initial);
    await page.getByRole('button',{name:'Save Layout',exact:true}).click();
    assert.equal(await page.locator('.gh-layout-area').getAttribute('data-editing'),'false');
    assert.deepEqual(await page.evaluate(()=>state.redesignHomeSections),['Calendar','Quick notes']);
    assert.equal(await page.evaluate(()=>JSON.stringify({events:state.events,notes:state.notes,transactions:state.transactions,blog:state.redesignLayouts.blog})),original);
    await page.reload();
    await page.evaluate(key=>{
      document.body.classList.remove('fb-account-locked');
      document.querySelectorAll('[inert]').forEach(el=>el.inert=false);
      document.getElementById('fbAccountGate')?.remove();
      state=JSON.parse(localStorage.getItem(key));save=()=>{};go('Overview');
    },stateKey);
    await calendar.waitFor();
    assert.deepEqual(await geometry(),changed);
    assert.equal(await page.locator('.gh-shortcut[data-route="Finances"]').count(),0);
    assert.equal(await page.locator('.gh-shortcut[data-route="Quick notes"]').count(),1);
    await page.setViewportSize({width:390,height:844});
    await edit();
    await page.getByRole('button',{name:'Resize Calendar',exact:true}).press('ArrowDown');
    await page.getByRole('button',{name:'Save Layout',exact:true}).click();
    assert.ok(await page.evaluate(()=>state.redesignLayouts.homeCompact.Calendar));
    await page.setViewportSize({width:1440,height:900});
    await page.waitForFunction(top=>document.querySelector('.gh-shortcut[data-route="Calendar"]')?.style.top===top,changed[1]);
    assert.deepEqual(await geometry(),changed);
    await calendar.getByRole('button',{name:'Open Calendar',exact:true}).click();
    assert.equal(await page.locator('body').getAttribute('data-glow-page'),'Calendar');
    assert.deepEqual(errors,[]);
  }finally{await context.close()}
});

test('Sanctuary diamond and independent shortcut style settings stay local to Home',async()=>{
  const {context,page,errors}=await open();
  try{
    const snapshotKey='test-home-style-snapshot';
    await page.evaluate(key=>{
      state.redesignHomeSections=['Calendar','Finances'];
      state.redesignLayouts={home:{}};
      state.dashboardAppearanceV2={...state.dashboardAppearanceV2,home:{...state.dashboardAppearanceV2?.home,shortcutStyles:{}}};
      save=()=>localStorage.setItem(key,JSON.stringify(state));
      go('Overview');
    },snapshotKey);
    const diamond=page.getByLabel('Customize Home');
    const diamondBox=await diamond.boundingBox();
    const visualSize=await diamond.evaluate(el=>getComputedStyle(el,'::before').width);
    assert.equal(visualSize,'38px');
    assert.ok(1440-(diamondBox.x+diamondBox.width)<25);
    const edit=async()=>{await diamond.click();await page.getByRole('button',{name:'Edit Layout',exact:true}).click()};
    const calendar=page.locator('.gh-shortcut[data-route="Calendar"]');
    const finance=page.locator('.gh-shortcut[data-route="Finances"]');
    await edit();
    await page.getByRole('button',{name:'Style Calendar',exact:true}).click();
    let dialog=page.locator('.gh-shortcut-dialog[open]');
    await dialog.getByLabel('Shape',{exact:true}).selectOption('Circle');
    await dialog.getByLabel('Background',{exact:true}).selectOption('Custom');
    await dialog.getByLabel('Background color',{exact:true}).fill('#efb9df');
    await dialog.getByLabel('Background opacity (%)',{exact:true}).fill('55');
    await dialog.getByLabel('Border style',{exact:true}).selectOption('Dashed');
    await dialog.getByLabel('Border color',{exact:true}).fill('#815bbb');
    await dialog.getByLabel('Border width (px)',{exact:true}).fill('3');
    await dialog.getByRole('button',{name:'Apply Style',exact:true}).click();
    assert.equal(await calendar.getAttribute('data-shape'),'circle');
    assert.equal(await calendar.getAttribute('data-border'),'dashed');
    assert.equal(await calendar.evaluate(el=>el.style.getPropertyValue('--shortcut-opacity')),'55%');
    const rect=await calendar.boundingBox();assert.ok(Math.abs(rect.width-rect.height)<1);
    assert.equal(await finance.getAttribute('data-shape'),'rounded');
    assert.equal(await page.evaluate(()=>Object.keys(state.dashboardAppearanceV2.home.shortcutStyles).length),0);
    await page.getByRole('button',{name:'Style Finance',exact:true}).click();
    dialog=page.locator('.gh-shortcut-dialog[open]');
    await dialog.getByLabel('Shape',{exact:true}).selectOption('Image');
    await dialog.getByRole('button',{name:'Apply Style',exact:true}).click();
    assert.equal(await finance.getAttribute('data-background'),'transparent');
    assert.equal(await finance.getAttribute('data-border'),'none');
    await page.getByRole('button',{name:'Save Layout',exact:true}).click();
    assert.equal(await page.evaluate(()=>state.dashboardAppearanceV2.home.shortcutStyles.Calendar.shape),'circle');
    assert.equal(await page.evaluate(()=>state.dashboardAppearanceV2.home.shortcutStyles.Finances.shape),'image');
    assert.equal(await finance.locator('.gh-card-copy').isVisible(),false);
    assert.equal(await finance.getByRole('button',{name:'Open Finance',exact:true}).count(),1);
    await page.reload();
    await page.evaluate(key=>{
      document.body.classList.remove('fb-account-locked');
      document.querySelectorAll('[inert]').forEach(el=>el.inert=false);
      document.getElementById('fbAccountGate')?.remove();
      state=JSON.parse(localStorage.getItem(key));save=()=>{};go('Overview');
    },snapshotKey);
    assert.equal(await calendar.getAttribute('data-border'),'dashed');
    assert.equal(await finance.getAttribute('data-shape'),'image');
    await page.setViewportSize({width:390,height:844});
    assert.equal(await calendar.getAttribute('data-shape'),'circle');
    await edit();
    await page.getByLabel('Find shortcut to edit').selectOption('Calendar');
    await page.getByRole('button',{name:'Style Calendar',exact:true}).click();
    dialog=page.locator('.gh-shortcut-dialog[open]');
    assert.equal(await dialog.getByLabel('Background opacity (%)',{exact:true}).inputValue(),'55');
    await dialog.getByLabel('Shape',{exact:true}).selectOption('Rectangle');
    await dialog.getByRole('button',{name:'Apply Style',exact:true}).click();
    await page.getByRole('button',{name:'Cancel',exact:true}).click();
    assert.equal(await calendar.getAttribute('data-shape'),'circle');
    await page.evaluate(()=>go('Calendar'));
    assert.equal(await page.locator('.gh-shortcut').count(),0);
    assert.deepEqual(errors,[]);
  }finally{await context.close()}
});
