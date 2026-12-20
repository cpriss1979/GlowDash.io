import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const root=path.resolve(new URL("..",import.meta.url).pathname);
let browser,server,url;
test.before(async()=>{
  server=http.createServer(async(req,res)=>{
    try{
      const pathname=decodeURIComponent(new URL(req.url,"http://localhost").pathname);
      const file=path.resolve(root,"."+ (pathname==="/"?"/index.html":pathname));
      if(!file.startsWith(root+path.sep))throw Error("outside root");
      const body=await fs.readFile(file);
      res.setHeader("Content-Type",file.endsWith(".svg")?"image/svg+xml":file.endsWith(".js")?"text/javascript":file.endsWith(".css")?"text/css":file.endsWith(".html")?"text/html":"application/octet-stream");
      res.end(body);
    }catch{res.statusCode=404;res.end("Not found");}
  });
  await new Promise(r=>server.listen(0,"127.0.0.1",r));url="http://127.0.0.1:"+server.address().port;
  browser=await chromium.launch({...(process.env.PLAYWRIGHT_CHANNEL?{channel:process.env.PLAYWRIGHT_CHANNEL}:{}),args:["--no-sandbox"]});
});
test.after(async()=>{await browser?.close();await new Promise(r=>server?.close(r));});
async function open(){
  const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage(),errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.route("**/*",r=>new URL(r.request().url()).hostname==="127.0.0.1"?r.continue():r.abort());
  await page.goto(url);
  await page.waitForFunction(()=>Boolean(window.DashboardAppearance));
  await page.evaluate(()=>{
    document.body.classList.remove("fb-account-locked");
    document.querySelectorAll("[inert]").forEach(el=>el.inert=false);
    document.getElementById("fbAccountGate")?.remove();
    // Isolated test state. Never connect to a real account or Firestore.
    save=()=>{window.savedAppearance=JSON.stringify(state);};
    delete state.redesignHomeSections;state.dashboardAppearanceV2={};state.redesignAppearance={};state.redesignLayouts={};
    go("Overview");
  });
  return {page,context,errors};
}
const settle=page=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
const menu=async(p,name)=>{await p.locator('.gh-menu summary').click();await p.locator('.gh-menu').getByRole('button',{name,exact:true}).click();};
test('Home selection, ordering, persistence, appearance and preservation',async()=>{const {page:p,context,errors}=await open();try{
 const d=p.locator('.gh-dialog');assert.equal(await p.locator('.gh-card').count(),8);
 assert.equal(await p.locator('.gh-banner').isVisible(),false);
 assert.match(await p.locator('.gh-home').evaluate(e=>getComputedStyle(e,'::before').backgroundImage),/palace\.png/);
 assert.match(await p.locator('.gh-card').first().evaluate(e=>getComputedStyle(e).backgroundImage),/crystal\.png/);
 assert.deepEqual(await p.locator('.gh-card h3').allTextContents(),['Wish List','Little Joys','Games','Journal','Projects','Scripture','Tasks','Calendar']);
 await menu(p,'Choose Sections');assert.equal(await d.locator('input[type=checkbox]').count(),23);await d.getByRole('button',{name:'Select All',exact:true}).click();await d.getByRole('button',{name:'Save Changes'}).click();assert.equal(await p.locator('.gh-card').count(),23);
 await p.locator('.gh-card').last().scrollIntoViewIfNeeded();await p.waitForFunction(()=>[...document.querySelectorAll('.gh-card img')].every(i=>i.complete&&i.naturalWidth>0));
 await menu(p,'Choose Sections');await d.getByRole('button',{name:'Clear All'}).click();await d.getByRole('button',{name:'Cancel'}).click();assert.equal(await p.locator('.gh-card').count(),23);
 await menu(p,'Choose Sections');await d.getByRole('button',{name:'Clear All'}).click();await d.getByRole('button',{name:'Save Changes'}).click();assert.equal(await p.locator('.gh-card').count(),0);await p.evaluate(()=>{state=JSON.parse(window.savedAppearance);render();});assert.equal(await p.locator('.gh-card').count(),0);
 await menu(p,'Restore Default Layout');await d.getByRole('button',{name:'Restore Default Layout',exact:true}).click();
 await menu(p,'Arrange Cards');await d.getByRole('button',{name:'Move Wish List down',exact:true}).click();await d.getByRole('button',{name:'Save Changes'}).click();assert.equal(await p.locator('.gh-card h3').first().textContent(),'Little Joys');await p.evaluate(()=>{state=JSON.parse(window.savedAppearance);render();});assert.equal(await p.locator('.gh-card h3').first().textContent(),'Little Joys');
 await menu(p,'Arrange Cards');await d.locator('.gh-order').first().dragTo(d.locator('.gh-order').nth(3));await d.getByRole('button',{name:'Save Changes'}).click();assert.equal(await p.locator('.gh-card h3').nth(3).textContent(),'Little Joys');
 await menu(p,'Card Appearance');await d.getByLabel('Card size',{exact:true}).selectOption('Compact');await d.getByLabel('Show section descriptions').uncheck();await d.getByLabel('Show live section information').uncheck();await d.getByRole('button',{name:'Save Changes'}).click();assert.equal(await p.locator('.gh-card p,.gh-card small').count(),0);
 await menu(p,'Banner & Appearance');await d.getByLabel('Welcome title',{exact:true}).fill('Hello Crystal');await d.getByRole('group',{name:'Banner size',exact:true}).getByRole('button',{name:'Large',exact:true}).click();await d.getByRole('button',{name:'Save Changes'}).click();assert.equal(await p.locator('#content .gh-banner h2').textContent(),'Hello Crystal');
 await p.evaluate(()=>{window.imageBefore=JSON.stringify(state.dashboardAppearanceV2.images);state.cashFlow={preserve:'sentinel'};});await menu(p,'Restore Default Layout');await d.getByRole('button',{name:'Restore Default Layout',exact:true}).click();assert.equal(await p.evaluate(()=>JSON.stringify(state.dashboardAppearanceV2.images)===window.imageBefore),true);assert.equal(await p.evaluate(()=>state.cashFlow.preserve),'sentinel');
 await p.evaluate(()=>{window.firstOwner=state;state={events:[],projects:[],reminders:[],bookmarks:[],notes:[],transactions:[],priorities:[],scratch:''};render();});assert.equal(await p.locator('.gh-card').count(),8);await p.evaluate(()=>{state=window.firstOwner;render();});
 await p.screenshot({path:new URL('../audit-results/home/Home-desktop.png',import.meta.url).pathname,fullPage:true});await p.setViewportSize({width:390,height:844});assert.equal(await p.locator('#railToggle').count(),0);await settle(p);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await p.screenshot({path:new URL('../audit-results/home/Home-mobile.png',import.meta.url).pathname,fullPage:true});
 assert.deepEqual(errors,[]);
 }finally{await context.close();}});
test('All destinations and protected page toolbar',async()=>{const {page:p,context}=await open();try{const routes=await p.evaluate(()=>GlowHome.sections.map(s=>s[0]));for(const route of routes){await p.evaluate(()=>{state.redesignHomeSections=GlowHome.sections.map(s=>s[0]);go('Overview');});await p.locator('.gh-card').evaluateAll((cards,r)=>cards.find(c=>c.dataset.route===r).click(),route);assert.equal(await p.evaluate(()=>page),route);}await p.evaluate(()=>go('Finances'));assert.equal(await p.locator('.gh-home').count(),0);assert.equal(await p.locator('.gd-page-tools').count(),0);}finally{await context.close();}});
test('image uploads, restore, theme contrast, reduced motion and account guards',async()=>{const {page:p,context,errors}=await open();try{const d=p.locator('.gh-dialog');
 await menu(p,'Card Appearance');await d.getByLabel('Change image',{exact:true}).setInputFiles(path.join(root,'assets/enchanted-iridescence/wish-list.webp'));await d.getByText('Image ready. Save to apply.',{exact:true}).waitFor();await d.getByRole('button',{name:'Save Changes'}).click();assert.match(await p.evaluate(()=>state.dashboardAppearanceV2.home.art['Shopping List']),/^data:image\/jpeg/);
 await menu(p,'Card Appearance');await d.getByRole('button',{name:'Restore default artwork'}).click();await d.getByRole('button',{name:'Save Changes'}).click();assert.equal(await p.evaluate(()=>state.dashboardAppearanceV2.home.art['Shopping List']),undefined);
 await menu(p,'Banner & Appearance');await d.getByLabel('Change image',{exact:true}).setInputFiles(path.join(root,'assets/enchanted-iridescence/calendar.webp'));await d.getByText('Image ready. Save to apply.',{exact:true}).waitFor();await d.getByRole('button',{name:'Save Changes'}).click();assert.match(await p.locator('#content .gh-banner').evaluate(e=>e.style.backgroundImage),/data:image/);
 for(const bg of ['#ffffff','#101018']){await p.evaluate(bg=>{state.redesignAppearance={regions:{Containers:{background:bg}}};render();},bg);await settle(p);const colors=await p.locator('.gh-card').first().evaluate(e=>({bg:getComputedStyle(e).backgroundColor,ink:getComputedStyle(e.querySelector('h3')).color}));assert.equal(colors.ink,bg==='#ffffff'?'rgb(0, 0, 0)':'rgb(255, 255, 255)');}
 await p.screenshot({path:new URL('../audit-results/home/Home-dark.png',import.meta.url).pathname,fullPage:true});
 await p.emulateMedia({reducedMotion:'reduce'});assert.equal(await p.locator('.gh-card').first().evaluate(e=>getComputedStyle(e).transitionDuration),'0s');
 await menu(p,'Choose Sections');await p.evaluate(()=>dispatchEvent(new Event('dashboard:account-changing')));await d.waitFor({state:'detached'});assert.deepEqual(errors,[]);
 }finally{await context.close();}});
test('legacy selection survives a real browser reload',async()=>{const {page:p,context}=await open();try{
 await p.evaluate(()=>{state.redesignHomeSections=['Journal','Finances'];state.redesignLayouts={home:{Finances:{x:0,y:0},Journal:{x:100,y:0}}};render();});assert.deepEqual(await p.locator('.gh-card h3').allTextContents(),['Finance','Journal']);
 await menu(p,'Choose Sections');await p.locator('.gh-dialog').getByRole('button',{name:'Save Changes'}).click();await p.evaluate(()=>localStorage.setItem('home-test-fixture',window.savedAppearance));await p.reload();await p.waitForFunction(()=>Boolean(window.GlowHome));await p.evaluate(()=>{document.body.classList.remove('fb-account-locked');document.querySelectorAll('[inert]').forEach(e=>e.inert=false);document.getElementById('fbAccountGate')?.remove();state=JSON.parse(localStorage.getItem('home-test-fixture'));save=()=>{};go('Overview');});assert.deepEqual(await p.locator('.gh-card h3').allTextContents(),['Finance','Journal']);
 }finally{await context.close();}});
test('polished Home dialogs preserve drafts, expose controls and fit mobile screens',async()=>{const {page:p,context,errors}=await open();try{
 const d=p.locator('.gh-dialog');const before=await p.evaluate(()=>JSON.stringify({home:state.dashboardAppearanceV2,selection:state.redesignHomeSections,layouts:state.redesignLayouts,transactions:state.transactions,events:state.events,projects:state.projects}));
 for(const [name,file] of [['Banner & Appearance','Banner'],['Arrange Cards','Arrange'],['Choose Sections','Sections'],['Restore Default Layout','Restore']]){
  await menu(p,name);await settle(p);
  assert.equal(await d.locator('.gh-dialog-header').count(),1);assert.equal(await d.locator('.gh-dialog-footer').count(),1);
  if(name==='Banner & Appearance'){
   assert.deepEqual(await d.locator('.gh-setting-group h3').allTextContents(),['Banner Display','Banner Shape & Size','Text Overlay','Image Actions']);
   await d.getByRole('group',{name:'Banner size',exact:true}).getByRole('button',{name:'Compact',exact:true}).click();
   await d.getByRole('group',{name:'Corner shape',exact:true}).getByRole('button',{name:'Fully Rounded',exact:true}).click();
   assert.equal(await d.locator('.gh-banner-preview').getAttribute('data-corners'),'Fully Rounded');
   await d.getByLabel('Show banner',{exact:true}).uncheck();assert.equal(await d.locator('.gh-banner-preview').isVisible(),false);await d.getByLabel('Show banner',{exact:true}).check();
  }
  if(name==='Choose Sections'){await d.getByRole('button',{name:'Select All',exact:true}).click();assert.equal(await d.locator('.gh-option.is-selected').count(),23);await d.getByRole('button',{name:'Clear All',exact:true}).click();assert.equal(await d.locator('.gh-option.is-selected').count(),0);}
  if(name==='Choose Sections')await d.getByRole('button',{name:'Select All',exact:true}).click();await settle(p);await p.screenshot({path:new URL('../audit-results/home/Customize-'+file+'.png',import.meta.url).pathname});
  await d.getByRole('button',{name:'Cancel',exact:true}).click();await d.waitFor({state:'detached'});
 }
 assert.equal(await p.evaluate(()=>JSON.stringify({home:state.dashboardAppearanceV2,selection:state.redesignHomeSections,layouts:state.redesignLayouts,transactions:state.transactions,events:state.events,projects:state.projects})),before);
 await p.evaluate(()=>{state.redesignAppearance={regions:{Containers:{background:'#101018'}}};render();});await p.setViewportSize({width:390,height:844});
 for(const name of ['Banner & Appearance','Arrange Cards','Choose Sections','Restore Default Layout']){await p.evaluate(name=>{const functions={'Banner & Appearance':'banner','Arrange Cards':'arrange','Choose Sections':'choose'};if(functions[name])GlowHome[functions[name]]();else {document.querySelector('.gh-menu').open=true;[...document.querySelectorAll('.gh-menu button')].find(b=>b.textContent===name).click();}},name);await settle(p);assert.equal(await d.evaluate(e=>e.scrollWidth<=e.clientWidth),true);assert.equal(await d.locator('.gh-dialog-footer').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight),true);if(name==='Banner & Appearance')assert.equal(await d.getByLabel('Show banner',{exact:true}).evaluate(e=>e.getBoundingClientRect().width),38);if(name==='Banner & Appearance')await p.screenshot({path:new URL('../audit-results/home/Customize-Banner-mobile-dark.png',import.meta.url).pathname});await d.getByRole('button',{name:'Cancel',exact:true}).click();await d.waitFor({state:'detached'});}
 assert.deepEqual(errors,[]);
 }finally{await context.close();}});
