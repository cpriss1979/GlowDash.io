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
      res.setHeader("Content-Type",file.endsWith(".js")?"text/javascript":file.endsWith(".css")?"text/css":file.endsWith(".html")?"text/html":"application/octet-stream");
      res.end(body);
    }catch{res.statusCode=404;res.end("Not found");}
  });
  await new Promise(r=>server.listen(0,"127.0.0.1",r));url="http://127.0.0.1:"+server.address().port;
  browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),...(process.env.PLAYWRIGHT_CHANNEL?{channel:process.env.PLAYWRIGHT_CHANNEL}:{}),args:["--no-sandbox"]});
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
    state.dashboardAppearanceV2={};state.redesignAppearance={};state.redesignLayouts={};
    go("Overview");
  });
  return {page,context,errors};
}
const settle=page=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
test("automatic contrast follows light, dark, and transparent nested surfaces",async()=>{
 const {page,context}=await open();try{
  await page.evaluate(()=>{
    const box=document.createElement("section");box.id="contrastFixture";box.style.cssText="background:#fff!important;padding:20px";box.innerHTML="<span style='color:pink!important'>Readable text</span>";document.getElementById("content").append(box);
  });await settle(page);
  assert.equal(await page.locator("#contrastFixture span").evaluate(el=>getComputedStyle(el).color),"rgb(0, 0, 0)");
  await page.locator("#contrastFixture").evaluate(el=>el.style.setProperty("background","#101010","important"));await settle(page);
  assert.equal(await page.locator("#contrastFixture span").evaluate(el=>getComputedStyle(el).color),"rgb(255, 255, 255)");
  await page.locator("#contrastFixture span").evaluate(el=>el.style.setProperty("background","#fff","important"));await settle(page);
  assert.equal(await page.locator("#contrastFixture span").evaluate(el=>getComputedStyle(el).color),"rgb(0, 0, 0)");
 }finally{await context.close();}
});
test("obsolete text overrides stay stored but automatic contrast controls text",async()=>{
 const {page,context}=await open();try{
  await page.evaluate(()=>{
    state.redesignAppearance={regions:{Time:{color:"#abcdef"},Date:{color:"#fedcba"}}};
    state.dashboardPersonalization??={};state.dashboardPersonalization.clockColors={digitalClock:"#abcdef"};render();DashboardThemes.open();
  });await settle(page);
  assert.equal(await page.locator("#digitalClock").count(),0);
  assert.equal(await page.evaluate(()=>state.dashboardPersonalization.clockColors.digitalClock),"#abcdef");
  assert.equal(await page.getByRole("dialog",{name:"Theme Studio"}).count(),1);
  assert.equal(await page.locator('.ts-dialog').getByLabel(/text color/i).count(),0);
 }finally{await context.close();}
});
test("Planner keeps stored images and layouts without showing customization tools",async()=>{
 const {page,context}=await open();try{
  for(const route of ["Daily priorities","Calendar","Projects","Quick notes"]){
    const snapshot=await page.evaluate(route=>{
      const c=document.createElement("canvas");
      state.dashboardAppearanceV2={images:{[route]:{mode:"custom",src:c.toDataURL(),overlay:true}},layouts:{[route]:{card:{x:25,y:50}}}};
      const before=JSON.stringify(state.dashboardAppearanceV2);
      go(route);DashboardAppearance.open();return before;
    },route);
    assert.equal(await page.locator(".gd-page-tools,.gd-layout-item,.gd-image-area,.gd-appearance-dialog").count(),0);
    assert.equal(await page.evaluate(()=>JSON.stringify(state.dashboardAppearanceV2)),snapshot);
  }
 }finally{await context.close();}
});
test("main pages still render without appearance runtime errors",async()=>{
 const {page,context,errors}=await open();try{
  for(const route of ["Calendar","Projects","Quick notes","Finances","Journal","Blog","Overview"]){
    await page.evaluate(route=>go(route),route);await settle(page);
    assert.equal(await page.locator(".gd-page-tools").count(),0);
    if(["Projects","Quick notes","Finances"].includes(route))
      assert.equal(await page.locator(".archive-launcher").isVisible(),true,route+" archive launcher");
  }
  await page.evaluate(()=>go("Finances"));await settle(page);
  await page.locator(".archive-launcher").click();
  assert.equal(await page.locator("#appPageTitle").innerText(),"Archive");
  assert.deepEqual(errors.filter(e=>!/firebase|Failed to fetch|network|fetch/i.test(e)),[]);
 }finally{await context.close();}
});

test("Planner actions use isolated records and preserve unrelated data", async()=>{
 const {page:p,context,errors}=await open();
 p.setDefaultTimeout(3500);
 p.on("dialog",d=>d.accept());
 const l=s=>p.locator(s), click=s=>l(s).first().click(), route=n=>p.evaluate(n=>go(n),n);
 const action=async name=>{
   const menu=l(".mr-row:visible .mr-menu").first();
   await menu.evaluate(node=>{node.open=true});
   await menu.getByRole("button",{name,exact:true}).press("Enter");
 };
 const submit=()=>click(".mr-dialog[open] [type=submit]");
 try{
  const before=await p.evaluate(()=>JSON.stringify(state.cashFlow));
  await route("Daily priorities");
  const task=l(".bre-quadrant-add input").first();
  await task.fill("Task one");await task.press("Enter");
  await click(".bre-task-title");
  await l("#form [name=title]").fill("Changed");
  await p.evaluate(()=>form.requestSubmit());
  await click(".bre-task-menu summary");
  await l(".bre-task-menu select").selectOption("schedule");
  assert.equal(await l('[data-quadrant=schedule] .bre-task-title').innerText(),"Changed");
  await click(".bre-task input");await click(".bre-board-heading input");
  await click(".bre-task-menu summary");await click(".pl-actions button");
  assert.equal(await p.evaluate(()=>state.priorities.length),0);
  await route("Projects");
  for(const category of ["Work","Church","Technology","Home","Personal","Learning","Uncategorized"]){
    await l('.wp-tools select').selectOption(category);
    await click(".wp-tools .primary");
    assert.equal(await l(".mr-dialog [name=category]").inputValue(),category);
    await l(".mr-dialog [name=title]").fill(category);await submit();
    await click(".wp-detail-heading .mr-menu summary");
    await l(".wp-detail-heading .mr-menu").getByRole("button",{name:"Edit",exact:true}).click();
    await l(".mr-dialog [name=progress]").fill("45");await submit();
    assert.equal(await l(".wp-project-row[aria-pressed=true] progress").getAttribute("value"),"45");
  }
  await l(".wp-tools select").selectOption("");
  await click(".wp-detail-heading .mr-menu summary");
  await l(".wp-detail-heading .mr-menu").getByRole("button",{name:"Archive",exact:true}).click();
  await click(".archive-launcher");
  await click(".archive-dialog .mr-disclosure .mr-menu summary");
  await click(".mr-menu[open] button:text-is('Restore')");
  assert.equal(await p.evaluate(()=>state.projects.filter(x=>!x.archived).length),7);
  await click(".archive-dialog-heading button");
  await route("Quick notes");await settle(p);
  for(const t of ["First","Second"]){
    await l(".pl-editor input").fill(t);await l(".pl-editor textarea").fill("A thought");await click(".pl-editor [type=submit]");
  }
  await click(".pl-notes .pl-tone2");
  for(const s of await l(".mr-row .mr-menu summary").all())await s.click();
  assert.equal(await l(".mr-menu[open]").count(),1);
  await p.keyboard.press("Escape");
  await action("Open");await click("dialog[open] button");
  await action("Edit");await l(".pl-editor textarea").fill("Edited");await click(".pl-editor [type=submit]");
  await l(".pl-notes input[type=search]").fill("Edited");
  assert.equal(await l(".mr-row").count(),1);
  for(const a of ["Pin","Unpin","Archive"])await action(a);
  await click(".archive-launcher");
  await click(".archive-dialog .mr-menu summary");
  await click(".archive-dialog .mr-menu[open] button:text-is('Restore')");
  await click(".archive-dialog-heading button");
  await action("Delete");
  assert.equal(await p.evaluate(()=>state.notes.length),1);
  await click(".pl-editor .mr-page-undo");assert.equal(await p.evaluate(()=>state.notes.length),2);
  await route("Calendar");
  assert.equal(await p.evaluate(()=>state.events.length),0);
  const mode=n=>p.getByRole("button",{name:n,exact:true}).first().click();
  await mode("Year");await l(".pl-date input").fill("2028");await p.keyboard.press("Tab");
  assert.equal(await l(".pl-year>button").count(),12);
  await l(".pl-year>button").nth(1).click();
  assert.equal(await l(".pl-month button").count(),29);
  await l(".pl-month button").last().click();
  await click(".pl-tools .primary");await l(".mr-dialog [name=title]").fill("Leap day");await submit();
  await click(".pl-event");await l(".mr-dialog [name=allDay]").uncheck();
  await l(".mr-dialog [name=time]").fill("09:00");await l(".mr-dialog [name=repeat]").selectOption("weekly");await submit();
  await mode("Week");await click("[aria-label='Next week']");
  assert.match(await l(".pl-event").innerText(),/Leap day/);
  await click(".pl-calendar .mr-disclosure>summary");await action("Delete");
  assert.equal(await p.evaluate(()=>state.events.length),0);
  await click(".pl-tools .mr-page-undo");assert.equal(await p.evaluate(()=>state.events.length),1);
  assert.equal(await p.evaluate(()=>JSON.stringify(state.cashFlow)),before);
  assert.deepEqual(errors,[]);
 }finally{await context.close()}
});

test("Task colors survive theme changes and Planner fits a narrow screen",async()=>{
 const {page:p,context}=await open();
 try{
  await p.evaluate(()=>go("Daily priorities"));
  const colors=()=>p.locator(".bre-quadrant").evaluateAll(els=>els.map(n=>getComputedStyle(n).backgroundImage));
  const original=await colors();
  assert.equal(new Set(original).size,4);
  await p.evaluate(()=>DashboardThemes.open());
  for(const name of ["Iridescent Dream","Close Theme Studio"])await p.getByRole("button",{name,exact:true}).click();
  assert.deepEqual(await colors(),original);
  await p.locator(".sticky-launcher").click();
  await p.locator(".sticky-tray[open]").waitFor();
  await p.keyboard.press("Escape");
  await p.setViewportSize({width:390,height:844});
  assert.equal(await p.locator('#railToggle').count(),0);
  for(const name of ["Daily priorities","Projects","Quick notes","Calendar"]){
    await p.evaluate(n=>go(n),name);await settle(p);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name);
  }
 }finally{await context.close()}
});

test("Shared titles, transparent text and protected menu interactions",async()=>{
 const {page:p,context,errors}=await open();
 try{
  for(const name of ["Wish List","Bookmarks","Projects","Quick notes","Calendar","Finances"]){
   await p.evaluate(n=>go(n),name);await settle(p);
   const title=await p.locator("#appPageTitle").innerText();
   assert.ok(title);
   assert.ok(!(await p.locator("#content h1:visible,#content h2:visible").allInnerTexts()).includes(title));
  }
  await p.locator('.finance-main-tabs button').filter({hasText:'Transactions'}).click();
  await p.locator(".finance-add-menu summary").click();
  await p.getByRole("button",{name:"Choose month",exact:true}).press("Enter");
  assert.equal(await p.locator(".finance-add-menu[open]").count(),0);
  await p.locator(".finance-add-menu summary").press("Enter");
  await settle(p);
  assert.equal(await p.locator(".coastal-calendar").count(),0);
  await p.keyboard.press("Escape");
  await p.evaluate(()=>{
   go("Projects");
   const box=document.createElement("div");
   box.style.background="linear-gradient(90deg,#000,#fff)";
   box.innerHTML="<span id='mixedSample'>Readable</span>";
   document.querySelector("#content").append(box);
  });
  await settle(p);
  const sample=await p.locator("#mixedSample").evaluate(n=>[getComputedStyle(n).backgroundColor,getComputedStyle(n).textShadow]);
  assert.equal(sample[0],"rgba(0, 0, 0, 0)");
  assert.notEqual(sample[1],"none");
  await p.locator(".pl-tools .primary").click();
  await p.locator("dialog[open] .gd-dismiss").click();
  assert.equal(await p.locator(".mr-dialog[open]").count(),0);
  assert.equal(await p.evaluate(()=>state.projects.length),0);
  assert.deepEqual(errors,[]);
 }finally{await context.close()}
});

test("Scripture fills the safe viewport without covering corner navigation",async()=>{
 const {page:p,context}=await open();
 try{
  await p.evaluate(()=>{
   state.bible={translation:"KJV",readChapters:[],favorites:[],plan:{start:localDate(new Date()),mode:"straight"},study:{"Genesis 1":{text:"Sample study note"}}};
  });
  await p.getByRole("button",{name:"Page navigation"}).click();
  await p.locator('.book-navigation-menu [data-route="Bible"]').click();
  for(const [width,height] of [[2048,1287],[1440,900],[1366,768],[3440,1440],[390,844]]){
   await p.setViewportSize({width,height});await settle(p);
   const g=await p.evaluate(()=>{
    const rect=s=>document.querySelector(s).getBoundingClientRect();
    const host=document.querySelector("#content");
    const content=rect("#content"),root=rect(".sanctuary"),books=rect(".book-stack-trigger"),notes=rect(".sticky-launcher");
    return {gap:Math.min(books.top,notes.top)-content.bottom,root:root.height,host:host.clientHeight,scroll:host.scrollHeight,width:document.documentElement.scrollWidth,
     mainBottom:rect(".sn-topics").bottom,sideBottom:rect(".sn-verse").bottom,top:content.top,bottom:content.bottom};
   });
   assert.ok(g.gap>=-1,JSON.stringify({width,height,...g}));
   assert.ok(g.width<=width+1,JSON.stringify({width,height,...g}));
   if(width>900)assert.ok(g.root>=g.host-2,JSON.stringify({width,height,...g}));
   if(width>=1440&&height>=900){
    assert.ok(g.scroll<=g.host+2,JSON.stringify({width,height,...g}));
    assert.ok(Math.min(g.mainBottom,g.sideBottom)>=g.bottom-32,JSON.stringify({width,height,...g}));
   }
   await fs.mkdir(path.join(root,"storybook-review"),{recursive:true});
   await p.screenshot({path:path.join(root,"storybook-review",`scripture-${width}x${height}.png`)});
   // On short or narrow screens, controls remain reachable within the scrolling area.
   await p.getByRole("button",{name:"Promises",exact:true}).click();
   await p.locator(".sn-dialog[open]").waitFor();
   await p.getByRole("button",{name:"Close",exact:true}).click();
   await p.locator(".sn-notes>.sn-primary").click();
   await p.locator(".sn-dialog[open]").waitFor();
   await p.getByRole("button",{name:"Close",exact:true}).click();
  }
  await p.getByRole("button",{name:"Page navigation"}).click();
  await p.locator('.book-navigation-menu [data-route="Overview"]').click();
  assert.equal(await p.locator(".sanctuary").count(),0);
 }finally{await context.close()}
});

test("shared woodland parchment matches Calendar only on the approved interior routes",async()=>{
 const {page:p,context}=await open();
 const included=["Daily priorities","Projects","Habit Tracker","Chores","Quick notes","Brain Dump","Packing Checklist","Wish List","Gift Planner","Meal Planner","Recipes","Exercise","Blog","Time for You","Collections","Badges"];
 const excluded=["Overview","Finances","Calendar","Bible","Journal","Games","Focus timer","Shopping List","Bookmarks","Sharing"];
 const navigate=async route=>{
  await p.getByRole("button",{name:"Page navigation"}).click();
  await p.locator('.book-navigation-menu [data-route="'+route+'"]').click();
  await p.waitForFunction(route=>document.body.dataset.glowPage===route,route);
  await settle(p);
 };
 const snapshot=()=>p.evaluate(()=>{
  const read=el=>{const s=getComputedStyle(el);return [s.backgroundImage,s.backgroundColor,s.backgroundPosition,s.backgroundSize,s.backgroundRepeat,s.backgroundAttachment]};
  const main=document.querySelector("body > main"),content=document.querySelector("#content");
  return {body:read(document.body),main:read(main),content:read(content),
   canvasRoots:[...content.querySelectorAll(":scope > :is(.habit-glass,.ocean-thoughts,.my-glow,.fu-palace)")].map(el=>getComputedStyle(el).backgroundImage),
   bounds:{left:main.getBoundingClientRect().left,right:main.getBoundingClientRect().right,bottom:main.getBoundingClientRect().bottom,viewport:innerHeight}};
 });
 const setEnabled=enabled=>p.evaluate(enabled=>{
  document.querySelector('link[href*="woodland-parchment.css"]').disabled=!enabled;
 },enabled);
 try{
  for(const size of [{width:1440,height:1000},{width:1920,height:1080},{width:390,height:844}]){
   await p.setViewportSize(size);
   await navigate("Calendar");
   const reference=await snapshot();
   for(const corner of ["upper-left","upper-right","lower-left","lower-right"]){
    assert.ok(reference.main[0].includes(corner+".webp"),corner);
   }
   for(const route of included){
    await navigate(route);
    const actual=await snapshot();
    assert.deepEqual(actual.body,reference.body,route+" body");
    assert.deepEqual(actual.main,reference.main,route+" canvas");
    assert.equal(actual.content[0],"none",route+" content image");
    assert.equal(actual.content[1],"rgba(0, 0, 0, 0)",route+" content color");
    assert.ok(actual.canvasRoots.every(image=>image==="none"),route+" old canvas");
    assert.ok(actual.bounds.left<=1&&actual.bounds.right>=size.width-1&&actual.bounds.bottom>=actual.bounds.viewport-1,route+" viewport");
    await p.getByRole("button",{name:"Page navigation"}).waitFor({state:"visible"});
    await p.locator(".sticky-launcher").waitFor({state:"visible"});
   }
   for(const route of excluded){
    await navigate(route);
    const enabled=await snapshot();
    await setEnabled(false);await settle(p);
    assert.deepEqual(await snapshot(),enabled,route+" must remain unchanged");
    await setEnabled(true);await settle(p);
   }
  }
 }finally{await context.close()}
});

test("Woodland Tasks keeps illustrated equal panels and independent scrolling on desktop and mobile",async()=>{
 const {page:p,context}=await open();
 try{
  await p.evaluate(()=>{state.priorities=[];go("Daily priorities")});await settle(p);
  const panels=p.locator(".bre-quadrant");
  assert.equal(await panels.count(),4);
  assert.equal(await p.locator(".bre-task").count(),0);
  assert.equal(await p.locator(".bre-board-heading .fairy-related button[aria-current=page]").innerText(),"Tasks");
  await p.waitForFunction(()=>[...document.querySelectorAll(".bre-quadrant img")].length===8 && [...document.querySelectorAll(".bre-quadrant img")].every(i=>i.complete&&i.naturalWidth>0));
  const sizes=await panels.evaluateAll(els=>els.map(el=>({w:el.offsetWidth,h:el.offsetHeight})));
  assert.ok(sizes.every(s=>Math.abs(s.w-sizes[0].w)<=1&&Math.abs(s.h-sizes[0].h)<=1));
  const doPanel=panels.first(),input=doPanel.locator(".bre-quadrant-add input");
  for(let i=0;i<18;i++){await input.fill("Task "+i+" "+"long text ".repeat(12));await input.press("Enter")}
  assert.ok(await doPanel.locator(".bre-quadrant-items").evaluate(el=>el.scrollHeight>el.clientHeight&&getComputedStyle(el).overflowY==="auto"));
  assert.ok(await doPanel.locator(".bre-quadrant-add").isVisible());
  assert.equal(JSON.parse(await p.evaluate(()=>window.savedAppearance)).priorities.length,18);
  await p.getByRole("button",{name:"Projects",exact:true}).first().click();
  await p.getByRole("button",{name:"Tasks",exact:true}).first().click();await settle(p);
  assert.equal(await p.locator(".bre-task").count(),18);
  await p.setViewportSize({width:390,height:844});await settle(p);
  assert.ok(await panels.evaluateAll(els=>els.every((el,i)=>i===0||el.getBoundingClientRect().top>els[i-1].getBoundingClientRect().top)));
  assert.equal(await p.locator(".bre-quadrant-axis:visible").count(),4);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await panels.last().locator(".bre-quadrant-add input").fill("Mobile task");
  await panels.last().locator(".bre-quadrant-add input").press("Enter");
  assert.equal(await panels.last().locator(".bre-task-title").innerText(),"Mobile task");
 }finally{await context.close()}
});


test("Woodland Projects empty state, selected detail, checklist, search and responsive layout",async()=>{
 const {page:p,context}=await open();try{
  await p.evaluate(()=>{state.projects=[];go("Projects")});await settle(p);
  assert.equal(await p.locator(".wp-project-row").count(),0);
  assert.equal(await p.locator(".wp-empty h3").innerText(),"No projects yet");
  await p.waitForFunction(()=>[...document.querySelectorAll(".woodland-projects img")].every(i=>i.complete&&i.naturalWidth>0));
  await p.locator(".wp-tools .primary").click();
  await p.locator(".mr-dialog [name=title]").fill("Test project");
  await p.locator(".mr-dialog [name=notes]").fill("Existing notes");
  await p.locator(".mr-dialog [name=progress]").fill("20");
  await p.locator(".mr-dialog [type=submit]").click();
  assert.equal(await p.locator(".wp-detail-heading h2").innerText(),"Test project");
  for(const title of ["First step","Second step","Third step"]){
   await p.locator(".wp-add-step").click();
   await p.locator(".mr-dialog [name=title]").fill(title);
   await p.locator(".mr-dialog [type=submit]").click();
  }
  await p.getByRole("checkbox",{name:"Complete First step"}).check();
  assert.equal(await p.locator(".wp-detail-progress progress").getAttribute("value"),"33");
  assert.equal(await p.evaluate(()=>state.projects[0].progress),20);
  assert.equal(await p.locator(".wp-notes").innerText(),"Existing notes");
  await p.getByRole("searchbox",{name:"Search projects"}).fill("missing");
  assert.equal(await p.locator(".wp-empty h3").innerText(),"No matching projects");
  await p.getByRole("searchbox",{name:"Search projects"}).fill("");
  await p.setViewportSize({width:390,height:844});await settle(p);
  assert.ok(await p.locator(".wp-grid").evaluate(el=>el.children[1].getBoundingClientRect().top>el.children[0].getBoundingClientRect().top));
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.equal(await p.locator(".wp-step input:checked").count(),1);
 }finally{await context.close()}
});
