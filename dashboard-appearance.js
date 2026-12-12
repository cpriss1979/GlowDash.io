/* Per-login appearance. Uses the dashboard's existing state and save pipeline. */
(() => {
  "use strict";
  const content = document.getElementById("content");
  if (!content) return;
  const node = (tag, text) => { const el=document.createElement(tag); if(text!==undefined)el.textContent=text; return el; };
  const button = (label,fn) => {const el=node("button",label);el.type="button";el.className="secondary";el.onclick=fn;return el;};
  const prefs = () => state.dashboardAppearanceV2 || {};
  const write = () => state.dashboardAppearanceV2 ??= {};
  function commitPreferences(update) {
    const owner=state, before=owner.dashboardAppearanceV2 && structuredClone(owner.dashboardAppearanceV2);
    try { update();save();return true; }
    catch(error) {
      if(before)owner.dashboardAppearanceV2=before;else delete owner.dashboardAppearanceV2;
      alert("Your appearance changes could not be saved. "+error.message);
      return false;
    }
  }
  const number = (v,fallback=0) => Number.isFinite(Number(v)) ? Number(v) : fallback;
  const clamp = (v,min,max) => Math.max(min,Math.min(max,v));
  let generation=0, editing=false, currentPage=page, currentOwner=state, entries=[], toolbar, imageArea, raf=0, dragging=false;
  const customSelector="#digitalClock,#date,#dashboardGreeting,#appPageTitle,#title";
  const originalInk=new WeakMap();
  const colorCanvas=document.createElement('canvas');colorCanvas.width=colorCanvas.height=1;
  const colorContext=colorCanvas.getContext('2d',{willReadFrequently:true});
  function rgba(value) {
    const parts=String(value).match(/[\d.]+/g);
    if(parts && /^rgba?\(/.test(value))return [Number(parts[0]),Number(parts[1]),Number(parts[2]),parts.length>3?Number(parts[3]):1];
    if(!CSS.supports('color',value||''))return [0,0,0,0];
    colorContext.clearRect(0,0,1,1);colorContext.fillStyle=value;colorContext.fillRect(0,0,1,1);
    const data=[...colorContext.getImageData(0,0,1,1).data];data[3]/=255;return data;
  }
  function blend(front,back) {
    const a=front[3];return [0,1,2].map(i=>front[i]*a+back[i]*(1-a)).concat(1);
  }
  function inkFor(rgb) {
    const linear=rgb.slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});
    const l=linear[0]*.2126+linear[1]*.7152+linear[2]*.0722;
    return (l+.05)/.05 >= 1.05/(l+.05) ? "#000000" : "#ffffff";
  }
  // Preserve semantic colors when readable; ignore obsolete manual foreground preferences.
  const scrims=new WeakMap(), semanticInk=new WeakMap();
  const luminance=c=>{const a=c.slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});return a[0]*.2126+a[1]*.7152+a[2]*.0722;};
  const contrastRatio=(a,b)=>(Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);
  function contrast() {
    raf=0; observer.disconnect();
    try {
      const cache=new Map();
      function surface(el) {
        if(!el || el===document.documentElement)return {colors:[[255,255,255,1]],image:false};
        if(cache.has(el))return cache.get(el);
        const style=getComputedStyle(el),parent=surface(el.parentElement),fill=rgba(style.backgroundColor);
        let colors=parent.colors.map(c=>blend(fill,c)),image=fill[3]>=.99?false:parent.image;
        // Composite background layers from back to front, including modern color() values.
        // Image payloads can be large data URLs; only their presence matters for contrast.
        const background=style.backgroundImage.replace(/url\((?:"[^"]*"|'[^']*'|[^)]*)\)/g,'url(image)');
        const layers=[];let depth=0,start=0;
        for(let i=0;i<background.length;i++){const ch=background[i];if(ch==='(')depth++;else if(ch===')')depth--;else if(ch===','&&depth===0){layers.push(background.slice(start,i));start=i+1;}}
        layers.push(background.slice(start));
        for(const layer of layers.reverse()){
          if(/url\(/.test(layer)){image=true;continue;}
          if(/gradient\(/.test(layer)){
            const stops=[...layer.matchAll(/(?:rgba?|color|oklab|oklch|lab|lch)\([^)]*\)/g)].map(m=>rgba(m[0]));
            if(stops.length){colors=stops.flatMap(c=>colors.map(b=>blend(c,b))).slice(0,30);if(stops.every(c=>c[3]>=.99))image=false;}
          }
        }
        const result={colors:colors.slice(0,30),image};cache.set(el,result);return result;
      }
      for(const el of document.body.querySelectorAll('*')){
        if(el.closest('.coastal-finance,.wb-finance-popup,.coastal-calendar,svg,canvas,script,style,template,[hidden]')||el.matches('input[type=color],img,video'))continue;
        const text=[...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());
        if(!text&&!el.matches('input,textarea,select'))continue;
        if(scrims.has(el)){const old=scrims.get(el);for(const [key,value,priority] of old)value?el.style.setProperty(key,value,priority):el.style.removeProperty(key);scrims.delete(el);cache.delete(el);}
        el.dataset.autoContrast='';
        let {colors,image}=surface(el);
        const dark=Math.min(...colors.map(c=>contrastRatio([0,0,0],c))),light=Math.min(...colors.map(c=>contrastRatio([255,255,255],c)));
        let ink=dark>=light?'#000000':'#ffffff';
        // A local solid text surface guarantees contrast over arbitrary photos and opposing gradient stops.
        if(image||Math.max(dark,light)<4.5){
          const bg=ink==='#000000'?'#ffffff':'#141320';
          scrims.set(el,['background-color','background-image','box-decoration-break','-webkit-box-decoration-break'].map(k=>[k,el.style.getPropertyValue(k),el.style.getPropertyPriority(k)]));
          el.style.setProperty('background-color',bg,'important');
          if(getComputedStyle(el).backgroundImage!=='none')el.style.setProperty('background-image','none','important');
          el.style.setProperty('box-decoration-break','clone');el.style.setProperty('-webkit-box-decoration-break','clone');
          colors=ink==='#000000'?[[255,255,255,1]]:[[20,19,32,1]];cache.set(el,{colors,image:false});
        }
        if(el.matches('.cf-status,.cf-warning,.cf-error,.positive,.negative,.success,.danger,[data-status]')){
          if(!semanticInk.has(el))semanticInk.set(el,getComputedStyle(el).color);
          const original=rgba(semanticInk.get(el));
          if(Math.min(...colors.map(c=>contrastRatio(original,c)))>=4.5)ink=semanticInk.get(el);
          else {const target=ink==='#000000'?0:255;for(let t=.1;t<=1;t+=.1){const candidate=original.map((v,i)=>i===3?1:Math.round(v+(target-v)*t));if(Math.min(...colors.map(c=>contrastRatio(candidate,c)))>=4.5){ink='rgb('+candidate.slice(0,3).join(',')+')';break;}}}
        }
        if(el.style.getPropertyValue('color')!==ink||el.style.getPropertyPriority('color')!=='important')el.style.setProperty('color',ink,'important');
      }
    } finally { observe(); }
  }
  const observer=new MutationObserver(()=>scheduleContrast());
  function observe(){observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:["style","class","open","data-dashboard-theme","data-midnight-glitter"]});}
  function scheduleContrast(){if(!raf)raf=requestAnimationFrame(contrast);}
  const realImage = value => typeof value==="string" && !/svg|gradient/i.test(value) && /url\(/i.test(value) && /\.(?:png|jpe?g|webp|gif|avif)(?:["')?#]|$)|data:image\/(?:jpeg|png|webp|gif|avif);base64,/i.test(value);
  function themeImage(){
    if(document.body.dataset.dashboardTheme==="oz" && !document.body.hasAttribute("data-midnight-glitter"))return 'url("./oz-landscape.webp")';
    for(const el of [document.body,document.querySelector("#appMobileHeader"),document.querySelector("body > aside")].filter(Boolean)){
      for(const pseudo of [null,"::before"]){
        const value=getComputedStyle(el,pseudo).backgroundImage;
        if(realImage(value))return value;
      }
    }
    return "";
  }
  function imageValue(config){
    const themed=window.GlowThemeStudio?.hero(config);
    if(themed!==null && themed!==undefined)return themed==='none'?'':themed;
    if(config.mode==="none")return "";
    if(config.mode==="custom"){
      return /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(config.src||"") ? 'url("'+config.src+'")' : "";
    }
    return themeImage();
  }
  function applyImage(){
    const config=prefs().images?.[page] || {}, value=imageValue(config);
    const home=content.querySelector(".mr-home-page"), host=home||content;
    for(const old of content.querySelectorAll(".mr-home-artwork"))old.style.setProperty("display","none","important");
    for(const old of content.querySelectorAll(".gd-image-area"))old.remove();
    for(const old of [content,...content.querySelectorAll(".gd-has-overlay")])old.classList.remove("gd-has-overlay");
    imageArea=null;
    if(!value)return;
    imageArea=node("div");imageArea.className="gd-image-area";imageArea.setAttribute("aria-hidden","true");
    host.style.setProperty("--gd-image",value);
    host.style.setProperty("--gd-image-height",clamp(number(config.height,320),80,2000)+"px");
    host.classList.toggle("gd-has-overlay",Boolean(config.overlay));
    if(home)home.querySelector(".mr-home-grid").before(imageArea);
    else host.prepend(imageArea);
  }
  function dialog(title){
    const el=node("dialog");el.className="mr-dialog gd-appearance-dialog";el.setAttribute("aria-label",title);
    el.append(node("h2",title),button("Close",()=>el.close()));
    el.addEventListener("close",()=>el.remove(),{once:true});document.body.append(el);return el;
  }
  function field(host,label,type,value){
    const wrap=node("label",label),input=node("input");input.type=type;
    if(type==="checkbox")input.checked=Boolean(value);else input.value=value??"";
    wrap.append(input);host.append(wrap);return input;
  }
  function open(){
    if(page==="Overview" && window.GlowHome){window.GlowHome.banner();return;}
    const owner=state, route=page, epoch=generation, d=dialog("Page image & layout");
    const config=structuredClone(prefs().images?.[route] || {mode:"theme",height:320,overlay:false});
    d.append(node("p","Background colors and designs are chosen in Customize this page. An image is optional; text contrast is automatic."));
    const label=node("label","Image"),select=node("select");
    [["theme","Use this theme’s image, if it has one"],["none","No image — color / design only"],["custom","My uploaded image"]].forEach(([v,t])=>select.add(new Option(t,v)));
    select.setAttribute("aria-label","Image");
    select.value=config.mode||"theme";label.append(select);d.append(label);
    const upload=field(d,"Upload an image","file");upload.accept="image/jpeg,image/png,image/webp,image/gif,image/avif";
    const overlay=field(d,"Let containers sit over the image","checkbox",config.overlay);
    const height=field(d,"Image area height (px)","number",config.height||320);height.min="80";height.max="2000";
    const status=node("p");status.className="gd-status";status.setAttribute("role","status");d.append(status);
    let busy=false, ticket=0;
    upload.onchange=async()=>{
      const file=upload.files[0];if(!file)return;
      const request=++ticket;busy=true;status.textContent="Preparing image…";
      const url=URL.createObjectURL(file);
      try{
        if(file.size>20*1024*1024)throw Error("Choose an image under 20 MB.");
        const img=new Image();img.src=url;await img.decode();
        const scale=Math.min(1,1200/Math.max(img.naturalWidth,img.naturalHeight));
        const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
        const ctx=canvas.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
        let src=canvas.toDataURL("image/jpeg",.75);
        if(src.length>140000)src=canvas.toDataURL("image/jpeg",.45);
        if(src.length>140000)throw Error("This image is too detailed to sync. Choose a smaller image.");
        if(epoch!==generation || state!==owner || request!==ticket || !d.isConnected)return;
        config.src=src;select.value="custom";status.textContent="Image ready. Save to apply.";
      }catch(error){if(request===ticket && d.isConnected)status.textContent=error.message;}
      finally{URL.revokeObjectURL(url);if(request===ticket)busy=false;}
    };
    d.append(button("Save image settings",()=>{
      if(epoch!==generation || state!==owner || page!==route){d.close();return;}
      if(busy){status.textContent="Wait for your image to finish preparing.";return;}
      if(!height.reportValidity())return;
      if(select.value==="custom" && !config.src){status.textContent="Upload an image first.";return;}
      const saved={mode:select.value,overlay:overlay.checked,height:clamp(number(height.value,320),80,2000)};
      if(select.value==="custom")saved.src=config.src;
      const images={...(prefs().images||{}),[route]:saved};
      // Bound this new preference area so photos cannot exhaust the synced state document.
      if(JSON.stringify(images).length>350000){status.textContent="Remove another page’s uploaded image before adding this one.";return;}
      if(commitPreferences(()=>{write().images=images;})){d.close();render();}
    }));
    d.append(button("Arrange containers",()=>{d.close();startArranging();}));
    d.showModal();
  }
  const containerSelector=".card,.cf-card,.cf-account,.cf-metric,.cf-record,.dashboard-feature > section,.joy-tile,.achievement-tile,.journal-editor,.journal-library,.wb-account-card";
  function candidates(){
    const all=[...content.querySelectorAll(containerSelector)].filter(el=>!el.closest("dialog,.mr-canvas,.gd-page-tools") && !el.hidden);
    const chosen=all.filter(el=>!all.some(parent=>parent!==el && parent.contains(el)));
    if(chosen.length)return chosen;
    return [...content.children].filter(el=>el.matches("section,article,div") && !el.matches(".gd-image-area,.gd-page-tools,.priss-page-tools") && !el.hidden);
  }
  function identify(items){
    const counts=new Map();
    return items.map(el=>{
      const identity=el.id || el.dataset.accountId || el.dataset.homeWidget || el.dataset.inventoryId || el.dataset.id;
      const heading=el.querySelector("h1,h2,h3,legend,summary")?.textContent.trim().replace(/\s+/g," ").slice(0,100);
      const stem=identity ? "id:"+identity : el.tagName+":"+[...el.classList].filter(c=>!c.startsWith("gd-")).sort().join(".")+":"+(heading||"container");
      const count=(counts.get(stem)||0)+1;counts.set(stem,count);
      return {el,key:stem+":"+count,label:heading||identity||"Container "+count};
    });
  }
  function layoutStore(){return prefs().layouts?.[page] || {};}
  function saveEntries(){
    const values={...layoutStore()},width=content.clientWidth;
    for(const e of entries){
      if(!e.custom)continue;
      values[e.key]={x:e.x,y:e.y,w:e.w,h:e.h,z:e.z,cw:width};
    }
    return commitPreferences(()=>{(write().layouts??={})[page]=values;});
  }
  function extent(){
    content.style.minHeight=Math.max(0,...entries.filter(e=>e.custom).map(e=>e.y+e.h+24))+"px";
  }
  function place(e){
    e.el.style.transform="translate("+(e.x-e.baseX)+"px,"+(e.y-e.baseY)+"px)";
    e.el.style.zIndex=String(e.z);
    if(e.custom){e.el.style.width=e.w+"px";e.el.style.height=e.h+"px";e.el.dataset.gdSized="";}
    extent();
  }
  function positionDialog(e){
    const owner=state,route=page,epoch=generation,d=dialog("Size & position · "+e.label);
    const fields={};
    for(const [key,label,value] of [["x","Left (px)",e.x],["y","Top (px)",e.y],["w","Width (px)",e.w],["h","Height (px)",e.h],["z","Layer (higher is in front)",e.z]]){
      fields[key]=field(d,label,"number",Math.round(value));fields[key].required=true;
    }
    d.append(button("Apply",()=>{
      if(owner!==state || route!==page || epoch!==generation || !e.el.isConnected){d.close();return;}
      if(Object.values(fields).some(f=>!f.reportValidity()))return;
      e.w=clamp(number(fields.w.value),Math.min(100,content.clientWidth),content.clientWidth);
      e.h=clamp(number(fields.h.value),80,10000);
      e.x=clamp(number(fields.x.value),0,Math.max(0,content.clientWidth-e.w));
      e.y=clamp(number(fields.y.value),0,100000);
      e.z=clamp(Math.round(number(fields.z.value)),1,100);e.custom=true;
      place(e);saveEntries();d.close();setupLayout();
    }));d.showModal();
  }
  function addHandles(e){
    const move=button("Move",()=>{}),size=button("Resize",()=>{}),position=button("Size & position",()=>positionDialog(e));
    move.className="gd-layout-handle";size.className="gd-layout-size";position.className="gd-layout-position";
    move.setAttribute("aria-label","Move "+e.label);size.setAttribute("aria-label","Resize "+e.label);
    e.el.append(move,size,position);
    for(const [handle,sizing] of [[move,false],[size,true]]){
      handle.onclick=event=>{event.preventDefault();event.stopPropagation();};
      function update(dx,dy,start){
        e.custom=true;
        if(sizing){e.w=clamp(start.w+dx,Math.min(100,content.clientWidth),Math.max(Math.min(100,content.clientWidth),content.clientWidth-e.x));e.h=clamp(start.h+dy,80,10000);}
        else {e.x=clamp(start.x+dx,0,Math.max(0,content.clientWidth-e.w));e.y=clamp(start.y+dy,0,100000);}
        place(e);
      }
      handle.onpointerdown=event=>{
        if(!editing || event.button!==0)return;
        event.preventDefault();event.stopPropagation();handle.setPointerCapture(event.pointerId);dragging=true;
        const owner=state,epoch=generation,start={x:e.x,y:e.y,w:e.w,h:e.h,px:event.clientX,py:event.clientY,scroll:window.scrollY};
        handle.onpointermove=ev=>{
          if(owner!==state || epoch!==generation)return;
          if(ev.clientY>innerHeight-40)window.scrollBy(0,15);
          if(ev.clientY<40)window.scrollBy(0,-15);
          update(ev.clientX-start.px,ev.clientY-start.py+window.scrollY-start.scroll,start);
        };
        const finish=commit=>{
          dragging=false;handle.onpointermove=null;handle.onpointerup=null;handle.onpointercancel=null;
          if(owner!==state || epoch!==generation)return;
          if(commit)saveEntries();
          setupLayout();scheduleContrast();
        };
        handle.onpointerup=()=>finish(true);handle.onpointercancel=()=>finish(false);
      };
      handle.onkeydown=event=>{
        if(!editing || !["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(event.key))return;
        event.preventDefault();event.stopPropagation();
        const step=event.shiftKey?1:10;
        update(event.key==="ArrowLeft"?-step:event.key==="ArrowRight"?step:0,event.key==="ArrowUp"?-step:event.key==="ArrowDown"?step:0,{...e});
        if(!saveEntries())setupLayout();scheduleContrast();
      };
    }
  }
  function setupLayout(){
    if(page==="Overview"||page==="Finances"){content.style.minHeight="";content.classList.remove("gd-layout-editing");return;}
    if(dragging)return;
    for(const e of entries){
      e.el.querySelectorAll(":scope > .gd-layout-handle,:scope > .gd-layout-size,:scope > .gd-layout-position").forEach(n=>n.remove());
      e.el.classList.remove("gd-layout-item");e.el.style.transform="";e.el.style.zIndex="";
      e.el.style.width=e.originalWidth;e.el.style.height=e.originalHeight;delete e.el.dataset.gdSized;
    }
    entries=[];
    content.style.minHeight="";
    // Home and Blog already have canvases with their own saved placement.
    if(content.querySelector(".mr-canvas")){content.classList.remove("gd-layout-editing");return;}
    const saved=layoutStore(),width=content.clientWidth;
    entries=identify(candidates()).map(e=>{
      const prior=saved[e.key],scale=prior?.cw?Math.min(1,width/prior.cw):1;
      e.originalWidth=e.el.style.width;e.originalHeight=e.el.style.height;e.custom=Boolean(prior);
      e.el.classList.add("gd-layout-item");
      if(prior){
        e.w=clamp(number(prior.w,300)*scale,Math.min(100,width),width);e.h=clamp(number(prior.h,200),80,10000);
        e.el.style.width=e.w+"px";e.el.style.height=e.h+"px";e.el.dataset.gdSized="";
      }
      return {...e,prior,scale};
    });
    const root=content.getBoundingClientRect();
    for(const e of entries){
      const box=e.el.getBoundingClientRect();e.baseX=box.left-root.left;e.baseY=box.top-root.top;
      e.w??=box.width;e.h??=box.height;
      e.x=e.prior?clamp(number(e.prior.x)*e.scale,0,Math.max(0,width-e.w)):e.baseX;
      e.y=e.prior?Math.max(0,number(e.prior.y)):e.baseY;e.z=e.prior?clamp(number(e.prior.z,1),1,100):1;
    }
    for(const e of entries){if(e.custom)place(e);addHandles(e);}
    content.classList.toggle("gd-layout-editing",editing);extent();
  }
  function startArranging(){
    const canvas=content.querySelector(".mr-canvas");
    if(canvas){
      const control=content.querySelector("[data-arrange-control]");
      if(control){const details=control.closest("details");if(details)details.open=true;if(!canvas.classList.contains("mr-arranging"))control.click();canvas.scrollIntoView({block:"start"});}
      return;
    }
    editing=true;setupLayout();drawToolbar();
  }
  function resetLayout(){
    const owner=state,epoch=generation;
    if(!confirm("Reset container positions and sizes on this page? Your content and image will stay."))return;
    if(owner!==state || epoch!==generation)return;
    editing=false;
    MasterRedesign.change("Reset layout",()=>{
      if(page==="Overview" && state.redesignLayouts)delete state.redesignLayouts.home;
      else if(page==="Blog" && state.redesignLayouts)delete state.redesignLayouts.blog;
      if(write().layouts)delete write().layouts[page];
    });
  }
  function drawToolbar(){
    if(!toolbar?.isConnected){toolbar=node("div");toolbar.className="gd-page-tools";content.before(toolbar);}
    toolbar.replaceChildren(button("Page image & layout",open),button(editing?"Done arranging":"Arrange containers",()=>{
      if(editing){editing=false;setupLayout();drawToolbar();}else startArranging();
    }),button("Reset layout",resetLayout));
  }
  function refresh(){
    if(currentPage!==page || currentOwner!==state){editing=false;currentPage=page;currentOwner=state;}
    if(page==="Overview"||page==="Finances"){toolbar?.remove();toolbar=null;content.style.minHeight="";scheduleContrast();return;}
    applyImage();setupLayout();drawToolbar();scheduleContrast();
  }
  window.DashboardAppearance={open,refresh,scheduleContrast,homeImage:imageValue};
  const prior=render;
  render=function(){prior();refresh();};
  addEventListener("dashboard:account-changing",()=>{generation++;editing=false;dragging=false;document.querySelectorAll(".gd-appearance-dialog").forEach(d=>d.close());});
  addEventListener("dashboard:data-applied",()=>{editing=false;refresh();});
  let lastWidth=content.clientWidth,resizeTimer;
  new ResizeObserver(()=>{
    const width=content.clientWidth;if(Math.abs(width-lastWidth)<1)return;lastWidth=width;
    clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(dragging)return;if(content.querySelector(".mr-canvas"))render();else setupLayout();},160);
  }).observe(content);
  observe();refresh();
})();
