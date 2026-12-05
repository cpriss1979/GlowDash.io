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
  browser=await chromium.launch({args:["--no-sandbox"]});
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
test("the four named text colors remain customizable and general text picker is absent",async()=>{
 const {page,context}=await open();try{
  await page.evaluate(()=>{
    state.redesignAppearance={regions:{Text:{color:"#ff0000"},"Dashboard title":{color:"#123456"},Username:{color:"#654321"},Time:{color:"#abcdef"},Date:{color:"#fedcba"}}};
    state.dashboardPersonalization??={};state.dashboardPersonalization.clockColors={};
    render();DashboardThemes.open();
  });await settle(page);
  assert.equal(await page.locator("#appPageTitle").evaluate(el=>getComputedStyle(el).color),"rgb(18, 52, 86)");
  assert.equal(await page.locator("#dashboardGreeting").evaluate(el=>getComputedStyle(el).color),"rgb(101, 67, 33)");
  assert.equal(await page.locator("#digitalClock").evaluate(el=>getComputedStyle(el).color),"rgb(171, 205, 239)");
  assert.equal(await page.locator("#date").evaluate(el=>getComputedStyle(el).color),"rgb(254, 220, 186)");
  assert.equal(await page.getByRole("button",{name:"Change text color",exact:true}).count(),0);
  assert.equal(await page.getByRole("button",{name:"Change username color",exact:true}).count(),1);
  await page.locator(".mr-theme-editor").getByRole("button",{name:"Close",exact:true}).click();
  await page.evaluate(()=>DashboardLayout.openPalette());
  assert.equal(await page.locator('[data-region="Text"]').count(),0);
 }finally{await context.close();}
});
test("no empty image area for color-only pages; real images can be behind containers",async()=>{
 const {page,context}=await open();try{
  await page.evaluate(()=>{state.dashboardAppearanceV2.images={Overview:{mode:"none"}};render();});
  assert.equal(await page.locator(".gd-image-area").count(),0);
  assert.equal(await page.locator(".mr-home-artwork").isVisible(),false);
  await page.evaluate(()=>{
    const c=document.createElement("canvas");c.width=2;c.height=2;
    state.dashboardAppearanceV2.images.Overview={mode:"custom",src:c.toDataURL("image/jpeg"),overlay:true,height:450};render();
  });await settle(page);
  assert.equal(await page.locator(".gd-image-area").count(),1);
  assert.equal(await page.locator(".mr-home-page").evaluate(el=>el.classList.contains("gd-has-overlay")),true);
  assert.equal(await page.locator(".gd-image-area").evaluate(el=>Math.round(el.getBoundingClientRect().height)),450);
  await page.evaluate(()=>{state.dashboardAppearanceV2.images.Overview.overlay=false;render();});
  assert.equal(await page.locator(".mr-home-page").evaluate(el=>el.classList.contains("gd-has-overlay")),false);
 }finally{await context.close();}
});
test("Home preserves intentional overlaps, sizes and layers after rendering and narrow screens",async()=>{
 const {page,context}=await open();try{
  await page.evaluate(()=>{
    state.redesignLayouts.home={"Shopping List":{x:20,y:30,w:240,h:120,z:4,cw:1000},"Wish List":{x:20,y:30,w:240,h:120,z:2,cw:1000}};render();
  });
  const cards=page.locator(".mr-home-grid>.mr-shortcut");
  assert.equal(await cards.nth(0).evaluate(el=>el.style.top),"30px");
  assert.equal(await cards.nth(1).evaluate(el=>el.style.top),"30px");
  assert.equal(await cards.nth(0).evaluate(el=>el.style.zIndex),"4");
  const saved=await page.evaluate(()=>JSON.stringify(state.redesignLayouts));
  await page.setViewportSize({width:390,height:844});await page.waitForTimeout(350);
  assert.equal(await page.evaluate(()=>JSON.stringify(state.redesignLayouts)),saved);
  assert.ok(await cards.nth(0).evaluate(el=>el.getBoundingClientRect().width<=el.parentElement.clientWidth+1));
 }finally{await context.close();}
});
test("Home exact position editor saves size, overlap and front-to-back order",async()=>{
 const {page,context}=await open();try{
  await page.evaluate(()=>{const c=document.querySelector('[data-arrange-control="home"]');c.closest("details").open=true;c.click();});
  await page.locator(".mr-shortcut .mr-position").first().click();
  const d=page.getByRole("dialog",{name:/Arrange Shopping List/});
  await d.locator('[name="x"]').fill("25");await d.locator('[name="y"]').fill("40");
  await d.locator('[name="w"]').fill("210");await d.locator('[name="h"]').fill("100");await d.locator('[name="z"]').fill("6");
  await d.getByRole("button",{name:"Save",exact:true}).click();
  const saved=await page.evaluate(()=>state.redesignLayouts.home["Shopping List"]);
  assert.equal(saved.x,25);assert.equal(saved.y,40);assert.equal(saved.w,210);assert.equal(saved.h,100);assert.equal(saved.z,6);
 }finally{await context.close();}
});
test("other page containers support keyboard movement, size controls and account isolation",async()=>{
 const {page,context}=await open();try{
  await page.evaluate(()=>go("Projects"));
  await page.locator(".gd-page-tools").getByRole("button",{name:"Arrange containers",exact:true}).click();
  assert.ok(await page.locator(".gd-layout-handle").count());
  const handle=page.locator(".gd-layout-handle").first();
  await handle.focus();await handle.press("ArrowDown");
  let saved=await page.evaluate(()=>Object.values(state.dashboardAppearanceV2.layouts.Projects)[0]);
  assert.ok(saved.y>=10);
  await page.locator(".gd-layout-position").first().click();
  const d=page.getByRole("dialog",{name:/Size & position/});
  await d.getByLabel("Width (px)",{exact:true}).fill("300");
  await d.getByLabel("Height (px)",{exact:true}).fill("230");
  await d.getByRole("button",{name:"Apply",exact:true}).click();
  saved=await page.evaluate(()=>Object.values(state.dashboardAppearanceV2.layouts.Projects)[0]);
  assert.equal(saved.w,300);assert.equal(saved.h,230);
  await page.evaluate(()=>render());
  assert.equal(await page.locator(".gd-layout-item").first().evaluate(el=>el.style.width),"300px");
  await page.evaluate(()=>{window.dispatchEvent(new Event("dashboard:account-changing"));state.dashboardAppearanceV2={};state.redesignAppearance={};render();});
  assert.equal(await page.locator(".gd-layout-item").first().evaluate(el=>el.hasAttribute("data-gd-sized")),false);
  assert.equal(await page.locator(".gd-layout-editing").count(),0);
 }finally{await context.close();}
});
test("main pages still render without appearance runtime errors",async()=>{
 const {page,context,errors}=await open();try{
  for(const route of ["Calendar","Projects","Quick notes","Finances","Journal","Blog","Overview"]){
    await page.evaluate(route=>go(route),route);await settle(page);
    assert.equal(await page.locator(".gd-page-tools").count(),1);
  }
  assert.deepEqual(errors.filter(e=>!/firebase|Failed to fetch|network|fetch/i.test(e)),[]);
 }finally{await context.close();}
});

test("image settings save through the existing pipeline and leave page content intact",async()=>{
 const {page,context}=await open();try{
  const before=await page.evaluate(()=>({projects:state.projects,notes:state.notes,cashFlow:state.cashFlow}));
  await page.locator(".gd-page-tools").getByRole("button",{name:"Page image & layout",exact:true}).click();
  const d=page.getByRole("dialog",{name:"Page image & layout",exact:true});
  await d.getByLabel("Image",{exact:true}).selectOption("none");
  await d.getByRole("button",{name:"Save image settings",exact:true}).click();
  assert.equal(await page.evaluate(()=>JSON.parse(window.savedAppearance).dashboardAppearanceV2.images.Overview.mode),"none");
  assert.deepEqual(await page.evaluate(()=>({projects:state.projects,notes:state.notes,cashFlow:state.cashFlow})),before);
  await page.evaluate(()=>{state=JSON.parse(window.savedAppearance);render();});
  assert.equal(await page.locator(".gd-image-area").count(),0);
 }finally{await context.close();}
});
test("failed layout save rolls back its preferences",async()=>{
 const {page,context}=await open();try{
  await page.evaluate(()=>go("Projects"));
  await page.locator(".gd-page-tools").getByRole("button",{name:"Arrange containers",exact:true}).click();
  await page.evaluate(()=>{save=()=>{throw Error("Test storage full");};});
  const messages=[];page.on("dialog",async d=>{messages.push(d.message());await d.accept();});
  const handle=page.locator(".gd-layout-handle").first();await handle.focus();await handle.press("ArrowDown");
  assert.equal(await page.evaluate(()=>Boolean(state.dashboardAppearanceV2.layouts?.Projects)),false);
  assert.match(messages[0],/could not be saved/);
 }finally{await context.close();}
});
test("pointer dragging moves Home cards and survives rerender",async()=>{
 const {page,context}=await open();try{
  await page.evaluate(()=>{const c=document.querySelector('[data-arrange-control="home"]');c.closest("details").open=true;c.click();});
  const handle=page.locator(".mr-home-grid .mr-move").first();
  await handle.scrollIntoViewIfNeeded();
  const box=await handle.boundingBox();
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();
  await page.mouse.move(box.x+box.width/2+35,box.y+box.height/2+45,{steps:6});await page.mouse.up();
  const saved=await page.evaluate(()=>state.redesignLayouts.home["Shopping List"]);
  assert.ok(saved.x>=30);assert.ok(saved.y>=40);
  await page.evaluate(()=>render());
  assert.equal(await page.locator(".mr-home-grid>.mr-shortcut").first().evaluate(el=>parseFloat(el.style.top)),saved.y);
 }finally{await context.close();}
});
