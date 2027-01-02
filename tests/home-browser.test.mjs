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
async function open(width=1440,height=900,timezoneId){
  const context=await browser.newContext({viewport:{width,height},...(timezoneId?{timezoneId}:{})});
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

test('Home scene and book navigation work without changing records',async()=>{
  const {context,page,errors}=await open();
  try{
    const before=await page.evaluate(()=>JSON.stringify({events:state.events,notes:state.notes,transactions:state.transactions}));
    assert.equal(await page.locator('.gh-sanctuary').count(),1);
    assert.match(await page.locator('main').evaluate(element=>getComputedStyle(element).backgroundImage),/enchanted-forest\/sanctuary-background\.webp/);
    assert.match(await page.locator('.fairy-profile').evaluate(el=>getComputedStyle(el).backgroundImage),/sanctuary-heart-locket\.webp/);
    const locket=await page.locator('.fairy-profile').boundingBox();
    assert.ok(Math.abs(locket.width/locket.height-1672/941)<.02);
    assert.equal(await page.getByRole('button',{name:'Quick Notes'}).count(),1);
    await page.getByRole('button',{name:'Page navigation'}).click();
    assert.equal(await page.locator('.book-navigation-menu').evaluate(element=>element.matches(':popover-open')),true);
    await page.mouse.click(1438,2);
    assert.equal(await page.locator('.book-navigation-menu').evaluate(el=>el.matches(':popover-open')),false);
    await page.getByRole('button',{name:'Page navigation'}).click();
    assert.equal(await page.locator('.woodland-book-row').count(),7);
    assert.equal(await page.locator('.storybook-left .woodland-book-row').count(),4);
    assert.equal(await page.locator('.storybook-right .woodland-book-row').count(),3);
    await page.locator('.book-navigation-menu').getByRole('button',{name:'Calendar',exact:true}).click();
    assert.equal(await page.locator('body').getAttribute('data-glow-page'),'Calendar');
    assert.equal(await page.locator('.book-navigation-menu').evaluate(element=>element.matches(':popover-open')),false);
    assert.equal(await page.evaluate(()=>JSON.stringify({events:state.events,notes:state.notes,transactions:state.transactions})),before);
    assert.deepEqual(errors,[]);
  }finally{await context.close()}
});

test('Forest artwork fits the Home guide area and stays independent of wallpaper',async()=>{
  const {context,page,errors}=await open();
  const peter=page.locator('.gh-forest-peter'),books=page.locator('.book-stack-trigger img');
  const trigger=page.locator('.book-stack-trigger');
  const boxes=async()=>Promise.all([peter.boundingBox(),books.boundingBox()]);
  try{
    for(const [width,height] of [[1440,900],[3440,1440],[390,844],[600,400]]){
      await page.setViewportSize({width,height});
      await Promise.all([peter.evaluate(el=>el.decode()),books.evaluate(el=>el.decode())]);
      const scene=await page.locator('.gh-sanctuary').boundingBox();
      const [rabbit,stack]=await boxes(),nav=await trigger.boundingBox();
      for(const [art,w,h] of [[peter,1144,1375],[books,1536,1024]]){
        assert.deepEqual(await art.evaluate(el=>[el.naturalWidth,el.naturalHeight]),[w,h]);
        assert.equal(await art.evaluate(el=>getComputedStyle(el).pointerEvents),'none');
        assert.equal(await art.getAttribute('aria-hidden'),'true');
      }
      assert.ok(Math.abs(rabbit.width/rabbit.height-1144/1375)<.03);
      assert.ok(Math.abs(stack.width/stack.height-1536/1024)<.03);
      assert.ok(Math.abs(stack.x-4)<2);
      assert.ok(rabbit.x>stack.x);
      assert.ok(Math.abs(rabbit.y+rabbit.height-scene.y-scene.height+8)<2);
      assert.ok(Math.abs(stack.y+stack.height-(height-6))<2);
      assert.ok(nav.width>=44&&Math.abs(nav.width-stack.width)<2);
      assert.ok(nav.x>=0&&nav.x+nav.width<=width+1&&nav.y>=0&&nav.y+nav.height<=height+1);
      assert.ok(rabbit.x+rabbit.width*.917<=width+1);
      assert.ok(stack.x+stack.width<=width+1);
      const navButton=page.getByRole('button',{name:'Page navigation'});
      await navButton.click();
      const popup=page.locator('.book-navigation-menu');
      assert.equal(await popup.evaluate(el=>el.matches(':popover-open')),true);
      assert.equal(await popup.locator('.woodland-book-row').count(),7);
      const bounds=await popup.boundingBox();
      assert.ok(bounds.x>=0&&bounds.y>=0&&bounds.x+bounds.width<=width+1&&bounds.y+bounds.height<=height+1);
      await page.keyboard.press('Escape');
      assert.equal(await popup.evaluate(el=>el.matches(':popover-open')),false);
    }
    await page.setViewportSize({width:1440,height:900});
    const before=await boxes();
    await page.evaluate(()=>{
      const canvas=document.createElement('canvas');canvas.width=canvas.height=32;
      canvas.getContext('2d').fillRect(0,0,32,32);
      state.dashboardAppearanceV2??={};
      state.dashboardAppearanceV2.images??={};
      state.dashboardAppearanceV2.images.Overview={mode:'custom',src:canvas.toDataURL('image/png')};
      go('Overview');
    });
    assert.match(await page.locator('.gh-sanctuary').evaluate(el=>getComputedStyle(el).backgroundImage),/data:image/);
    const after=await boxes();
    for(let i=0;i<2;i++)for(const key of ['x','y','width','height'])assert.ok(Math.abs(after[i][key]-before[i][key])<2);
    await page.evaluate(()=>go('Calendar'));
    assert.equal(await peter.count(),0);assert.equal(await books.count(),1);
    assert.equal(await page.locator('.fairy-global,.gh-fairy-nav').count(),0);
    const interior=await books.boundingBox();
    for(const key of ['x','y','width','height'])assert.ok(Math.abs(interior[key]-before[1][key])<2);
    assert.equal(await page.locator('.archive-launcher').isVisible(),false);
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

test('Sanctuary locket uses live saved identity, device time and the existing profile editor',async()=>{
  const {context,page,errors}=await open(390,844,'America/Los_Angeles');
  try{
    await page.evaluate(()=>{
      const canvas=document.createElement('canvas');canvas.width=canvas.height=32;
      canvas.getContext('2d').fillRect(0,0,32,32);
      state.profile={displayName:'Avery Test',photo:canvas.toDataURL('image/png')};
      DashboardProfile.refresh();
      dispatchEvent(new Event('dashboard:profile-changed'));
    });
    const profile=page.locator('.fairy-profile');
    assert.match(await profile.evaluate(el=>getComputedStyle(el).backgroundImage),/sanctuary-heart-locket\.webp/);
    assert.doesNotMatch(await profile.evaluate(el=>getComputedStyle(el).backgroundImage),/iridescent-gemstone/);
    assert.ok(Math.abs((await profile.boundingBox()).width-320)<1);
    assert.match(await profile.locator('.fairy-greeting').innerText(),/^Good (morning|evening|night)$/);
    assert.equal(await profile.locator(':scope > button').nth(1).innerText(),'Avery Test');
    await profile.locator('.dashboard-profile-avatar img').waitFor({state:'visible'});
    assert.match(await profile.locator('#date').innerText(),/^\w{3}, \w{3}\. \d{1,2}, \d{4}$/);
    assert.match(await profile.locator('#digitalClock').innerText(),/^\d{1,2}:\d{2}(am|pm)$/);
    await profile.locator('.dashboard-profile-avatar').click();
    assert.equal(await page.locator('#dashboardProfile').evaluate(element=>element.open),true);
    await page.locator('#dashboardProfile').evaluate(element=>element.close());
    await profile.locator(':scope > button').nth(1).click();
    assert.equal(await page.locator('#dashboardProfile').evaluate(element=>element.open),true);
    await page.locator('#dashboardProfile').evaluate(element=>element.close());
    for(const [iso,expected,date,time] of [
      ['2027-01-02T13:00:00Z','Good morning','Sat, Jan. 2, 2027','5:00am'],
      ['2027-01-02T20:00:00Z','Good evening','Sat, Jan. 2, 2027','12:00pm'],
      ['2027-01-03T06:30:00Z','Good night','Sat, Jan. 2, 2027','10:30pm']
    ]){
      await page.clock.setFixedTime(new Date(iso));
      await page.evaluate(()=>go('Overview'));
      assert.equal(await profile.locator('.fairy-greeting').innerText(),expected);
      assert.equal(await profile.locator('#date').textContent(),date);
      assert.equal(await profile.locator('#digitalClock').innerText(),time);
    }
    for(const [width,height] of [[390,844],[1440,900],[600,400]]){
      await page.setViewportSize({width,height});
      const bounds=await profile.boundingBox();
      assert.ok(Math.abs(bounds.width/bounds.height-1672/941)<.02);
      const photo=await profile.locator('.dashboard-profile-avatar').boundingBox();
      const name=await profile.locator(':scope > button').nth(1).boundingBox();
      assert.ok(photo.x+photo.width<name.x);
      if(width<=600&&height>500){
        const layout=await page.locator('.gh-layout-area').boundingBox();
        assert.ok(bounds.y+bounds.height<=layout.y+1);
      }
    }
    await page.setViewportSize({width:390,height:844});
    await page.evaluate(()=>go('Calendar'));
    assert.match(await profile.evaluate(el=>getComputedStyle(el).backgroundImage),/linear-gradient/);
    assert.match(await profile.locator('.fairy-greeting').innerText(),/^Good (morning|afternoon|evening),$/);
    assert.equal(await profile.locator('#date').textContent(),'Sun, Jan. 3, 2027');
    assert.equal(await profile.locator('#digitalClock').innerText(),'12:30am');
    assert.equal(await profile.locator(':scope > button').nth(1).innerText(),'Avery Test');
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

test('Sanctuary woodland settings and independent shortcut styles stay local to Home',async()=>{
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
    assert.doesNotMatch(await diamond.evaluate(el=>getComputedStyle(el,'::before').backgroundImage),/diamond\.svg/);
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

test('Quick Notes and account settings remain reachable in desktop and mobile local-only sessions',async()=>{
  for(const [width,height] of [[1440,900],[390,844]]){
    const {context,page,errors}=await open(width,height);
    try{
      await page.getByRole('button',{name:'Quick Notes',exact:true}).click();
      const tray=page.locator('.sticky-tray[open]');
      await tray.getByRole('button',{name:'+ New note',exact:true}).click();
      const editor=page.locator('.sticky-editor[open]');
      await editor.getByLabel('Note text').fill('Woodland review test note');
      await editor.getByRole('button',{name:'Done editing'}).click();
      assert.ok(await page.evaluate(()=>state.stickyNotes.some(note=>note.text==='Woodland review test note')));
      await page.getByRole('button',{name:'Quick Notes',exact:true}).click();
      await page.locator('.sticky-tray[open]').getByRole('button',{name:'Edit note',exact:true}).click();
      await page.locator('.sticky-editor[open]').getByLabel('Note text').fill('Woodland edited note');
      await page.locator('.sticky-editor[open]').getByRole('button',{name:'Done editing'}).click();
      assert.ok(await page.evaluate(()=>state.stickyNotes.some(note=>note.text==='Woodland edited note')));
      await page.getByRole('button',{name:'Page navigation'}).click();
      await page.locator('.book-navigation-menu [data-action="Settings"]').click();
      assert.equal(await page.locator('#appSettings[open] #fbSyncStatus').count(),1);
      await page.locator('#appSettingsClose').click();
      assert.equal(await page.locator('#appSettings').evaluate(el=>el.open),false);
      assert.deepEqual(errors,[]);
    }finally{await context.close()}
  }
});

test('Storybook links open every original destination and artwork stays scoped',async()=>{
  const {context,page,errors}=await open();
  try {
    const trigger=page.getByRole('button',{name:'Page navigation'});
    const book=page.locator('#bookNavigationMenu');
    const stack=page.locator('.book-stack-trigger img');
    const original=await page.evaluate(()=>JSON.stringify({events:state.events,notes:state.notes,transactions:state.transactions}));
    const baseline=await stack.boundingBox();
    await trigger.click();
    assert.equal(await book.locator('.woodland-cover').count(),0);
    assert.match(await book.evaluate(el=>getComputedStyle(el).backgroundImage),/open-storybook\.webp/);
    assert.doesNotMatch(await book.evaluate(el=>getComputedStyle(el,'::after').backgroundImage),/hostess/);
    const destinations=await book.locator('[data-route]').evaluateAll(els=>els.map(el=>el.dataset.route));
    assert.equal(destinations.length,new Set(destinations).size);
    assert.ok(destinations.length>=24);
    await fs.mkdir(path.join(root,'storybook-review'),{recursive:true});
    await page.screenshot({path:path.join(root,'storybook-review/navigation-desktop.png')});
    await page.keyboard.press('Escape');
    for(const route of destinations) {
      await trigger.click();
      const link=book.locator('[data-route='+JSON.stringify(route)+']');
      await link.click();
      assert.equal(await page.evaluate(()=>document.body.dataset.glowPage),route);
      assert.equal(await book.isVisible(),false);
      const box=await stack.boundingBox();
      for(const key of ['x','y','width','height'])assert.ok(Math.abs(box[key]-baseline[key])<2,route+' '+key);
    }
    await trigger.click();
    await book.locator('[data-action="Settings"]').click();
    const settings=page.locator('#appSettings[open]');
    await settings.waitFor();
    assert.match(await settings.evaluate(el=>getComputedStyle(el).backgroundImage),/settings-cottage/);
    assert.match(await settings.evaluate(el=>getComputedStyle(el,'::after').backgroundImage),/hostess/);
    await page.screenshot({path:path.join(root,'storybook-review/settings-desktop.png')});
    await settings.locator('#appSettingsClose').click();
    await page.evaluate(()=>go('Overview'));
    await page.getByRole('button',{name:'Quick Notes',exact:true}).click();
    const tray=page.locator('.sticky-tray[open]');
    await tray.waitFor();
    assert.doesNotMatch(await tray.evaluate(el=>getComputedStyle(el).backgroundImage+getComputedStyle(el,'::after').backgroundImage),/hostess|walking-peter|settings-cottage/);
    await page.screenshot({path:path.join(root,'storybook-review/notes-desktop.png')});
    await tray.evaluate(el=>el.close());
    await page.setViewportSize({width:390,height:844});
    await trigger.click();
    assert.equal(await book.locator('.woodland-book-row').count(),7);
    await page.screenshot({path:path.join(root,'storybook-review/navigation-mobile.png')});
    await book.locator('[data-action="Settings"]').click();
    await settings.waitFor();
    await page.screenshot({path:path.join(root,'storybook-review/settings-mobile.png')});
    await settings.locator('#appSettingsClose').click();
    assert.equal(await page.evaluate(()=>JSON.stringify({events:state.events,notes:state.notes,transactions:state.transactions})),original);
  }finally{await context.close()}
});
