/* Theme Studio uses the account appearance record and existing save pipeline. */
(() => {
'use strict';
const areas=['Sidebar','Top bar','Bottom bar','Body','Containers','Buttons','Popups','Accents'];
const definitions=[
 ['iridescent-dream','Iridescent Dream',['#F6C6E5','#D2BBFA','#BDE6FA','#B9EFDF','#F9E6AC'],'Pearlescent'],
 ['midnight-celestial','Midnight Celestial',['#10142F','#292254','#59427D','#9E8BD7','#E7CB8A'],'Crystal Glass'],
 ['rose-romance','Rose Romance',['#F9E1E7','#EAB0C6','#BD718E','#83435F','#E7CB98'],'Pearlescent'],
 ['enchanted-forest','Enchanted Forest',['#153D32','#367654','#8AB58B','#D7E7BC','#DCB976'],'Crystal Glass'],
 ['ocean-glass','Ocean Glass',['#126579','#48ABB9','#8BDBDD','#C2F2EB','#F1F4ED'],'Crystal Glass'],
 ['golden-garden','Golden Garden',['#FFF6D9','#F7DC91','#D6A849','#A98B4D','#9DA77A'],'Soft Matte'],
 ['lavender-lace','Lavender Lace',['#F3EAFB','#D9C5EF','#AC8CCD','#71528D','#D3D5E3'],'Pearlescent'],
 ['cozy-cottage','Cozy Cottage',['#F5ECDB','#D2BBA4','#D8A3AA','#A9B79C','#7D9370'],'Soft Matte'],
 ['winter-glow','Winter Glow',['#EDF8FF','#C5DEF5','#A6BBDF','#BDB0E3','#E4E5ED'],'Frosted Glass']
];
const palace='./assets/aurora-palace/palace.png';
const choices=[['original','Original Glow'],...definitions,['oz','Wizard of Oz']];
const clone=v=>structuredClone(v), el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const button=(text,fn,cls)=>{const n=el('button',text,cls);n.type='button';n.onclick=fn;return n;};
const clamp=(v,min,max,fallback)=>Number.isFinite(+v)?Math.max(min,Math.min(max,+v)):fallback;
const color=(v,f='#f4edff')=>CSS.supports('color',v||'')?v:f;
const url=v=>/^\.\/assets\/themes\/[a-z-]+\/(hero|body-tile)\.webp$/.test(v||'')||v==='./oz-landscape.webp'||/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v||'')?`url("${v}")`:'none';
function rgb(value){const c=document.createElement('canvas').getContext('2d');c.fillStyle=color(value);c.fillRect(0,0,1,1);return [...c.getImageData(0,0,1,1).data].slice(0,3);}
const luminance=v=>{const a=rgb(v).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;});return a[0]*.2126+a[1]*.7152+a[2]*.0722;};
const ratio=(a,b)=>(Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);
const ink=v=>ratio('#000000',v)>=ratio('#ffffff',v)?'#000000':'#ffffff';
const hex=v=>'#'+rgb(v).map(x=>x.toString(16).padStart(2,'0')).join('');
function preset(id){
 const def=definitions.find(x=>x[0]===id);if(!def)return null;
 const p=def[2],dark=['midnight-celestial','enchanted-forest'].includes(id),r={};
 areas.forEach((a,i)=>{const base=a==='Body'?p[0]:a==='Containers'||a==='Popups'?(dark?p[1]:p[0]):p[i%4];r[a]={base,end:a==='Body'?p[0]:p[(i+1)%4],third:id==='iridescent-dream'?p[(i+2)%5]:null,gradient:a!=='Body',angle:125,opacity:100,border:p[4],borderOpacity:65,radius:18,finish:def[3]};});
 r.Containers.end=dark?p[0]:p[1];r.Popups.end=r.Containers.end;
 return {version:3,theme:id,regions:r,images:{'Featured banner':{mode:'theme',defaultSrc:`./assets/themes/${id}/hero.webp`,x:50,y:50,zoom:100,fit:'cover',opacity:100},Body:{mode:'theme',defaultSrc:`./assets/themes/${id}/body-tile.webp`,repeat:true,scale:320,opacity:65}},effects:{}};
}
const selectors={Sidebar:'body>aside','Top bar':'#appMobileHeader,body>main>header.top','Bottom bar':'.glow-bottom-nav,.app-bottom-nav,body>main>.footer',Body:'body,body>main',Containers:'.card,.gh-card,.mr-card,.mr-panel,.mr-disclosure,.cf-card,.cf-account,.cf-metric,.cf-record,.cf-payday-focus,.cf-savings-disclosure,.wb-account-card,.joy-tile,.tfy-card,.tfy-history,.habit-card,.bible-panel,.bible-study,.achievement-tile,.planning-page,.household-hero,.dashboard-feature>section',Buttons:'button:not(.ts-dialog button):not(.gh-card button)',Popups:'dialog:not(.ts-dialog)',Accents:'body>aside button.active,body>aside button[aria-current=page]'};
// A default material is derived at render time, never written on login.
const pearl=()=>({material:'pearl',base:'#fffaf8',end:'#e2edff',gradient:true,angle:145,
 finish:'Pearlescent',border:'#acb4ca',borderOpacity:70,opacity:94,radius:18});
function sidebarDefault(model){
 const side=model?.regions?.Sidebar;
 if(imageSrc(imageConfig(model||{},'Sidebar')))return false;
 if(side)return side.material==='pearl';
 return !state.redesignAppearance?.regions?.Sidebar&&!state.dashboardPersonalization?.regions?.[page]?.Sidebar;
}
function imageConfig(model,area){return model.images?.[area]||{};}
function imageSrc(config){return config.mode==='none'?'':config.mode==='custom'?config.src:config.defaultSrc;}
function surface(s={},im={}){
 const base=color(s.base),end=color(s.end,base),a=clamp(s.angle,0,360,125),op=clamp(s.opacity,30,100,100)/100;
 const blend=v=>{return `rgba(${rgb(v)},${op})`;};
 let bg=s.legacyBackground|| (s.gradient?`linear-gradient(${a}deg,${blend(base)},${blend(end)}${s.third?','+blend(color(s.third)):''})`:blend(base));
 const image=url(imageSrc(im)),opacity=clamp(im.opacity,0,100,100)/100;
 if(image!=='none'){const c=rgb(base);bg=`linear-gradient(rgba(${c},${1-opacity}),rgba(${c},${1-opacity})),${image}`;}
 const finish=s.finish||'Soft Matte';
 if(!s.legacyBackground){const sheen={'Pearlescent':'linear-gradient(125deg,#ffffff4d,transparent 42%,#ffffff22)','Crystal Glass':'linear-gradient(165deg,#ffffff38,transparent 18%,transparent 85%,#ffffff28)','Frosted Glass':'linear-gradient(120deg,#ffffff30,#e9efff20)','Royal Metallic':'linear-gradient(110deg,transparent 15%,#ffffff66 30%,transparent 45%,#00000010 75%,#ffffff55)'}[finish];if(sheen)bg=sheen+','+bg;}
 return {background:bg,backgroundColor:image!=='none'?base:!s.gradient&&!s.legacyBackground?blend(base):'transparent',color:ink(base),borderColor:`rgba(${rgb(color(s.border,'#cfc0df'))},${clamp(s.borderOpacity,0,100,65)/100})`,borderStyle:'solid',borderWidth:'1px',borderRadius:clamp(s.radius,0,36,18)+'px',boxShadow:finish==='Soft Matte'?'0 3px 12px #1b123010':finish==='Royal Metallic'?'inset 0 2px 1px #ffffffa0,inset 0 -2px 2px #00000030,0 5px 16px #31204022':'inset 0 1px 1px #ffffffb0,0 5px 18px #31204018',backgroundSize:im.repeat?`${clamp(im.scale,80,900,320)}px auto`:im.zoom>100?`${clamp(im.zoom,100,200,100)}% auto`:(im.fit||'cover'),backgroundPosition:`${clamp(im.x,0,100,50)}% ${clamp(im.y,0,100,50)}%`,backgroundRepeat:im.repeat?'repeat':'no-repeat',backdropFilter:finish==='Frosted Glass'?'blur(3px)':'none'};
}
const cssKey=s=>s.replace(/[A-Z]/g,m=>'-'+m.toLowerCase());
let sheet, runtimeOwner, runtimeKey;
addEventListener('dashboard:data-applied',()=>{runtimeKey=null;apply();});
addEventListener('dashboard:account-changing',()=>{runtimeKey=null;if(sheet)sheet.textContent='';document.querySelectorAll('.ts-dialog').forEach(d=>d.close());});
function apply(){
 const model=state.redesignAppearance?.studio;if(!sheet){sheet=el('style');sheet.id='themeStudioSurfaces';document.head.append(sheet);}
 // Leave explicit page surfaces, uploaded images and theme presets intact.
 const appearance=state.redesignAppearance;
 const customBody=model?.regions?.Body || imageSrc(imageConfig(model||{},'Body')) ||
   appearance?.regions?.Body || state.dashboardPersonalization?.regions?.[page]?.Background || state.dashboardPersonalization?.regions?.[page]?.Body ||
   model?.theme==='oz' || appearance?.selectedTheme==='oz';
 document.body.toggleAttribute('data-palace-background',!customBody);
 document.body.toggleAttribute('data-pearl-sidebar',sidebarDefault(model));
 document.body.toggleAttribute('data-sidebar-buttons',!!(model?.regions?.Buttons||state.redesignAppearance?.regions?.Buttons));
 document.body.toggleAttribute('data-sidebar-accent',!!(model?.regions?.Accents||state.redesignAppearance?.regions?.Accent));
 const legacySide=state.dashboardPersonalization?.regions?.[page]?.Sidebar;
 const sidebarRule=legacySide&&!model?.regions?.Sidebar&&!state.redesignAppearance?.regions?.Sidebar
  ? 'body.glow-redesign:is(body,#dashboardLayout):is(body,#pageAppearance)>aside{'+(window.dashboardSidebarStyle?.(legacySide)||'')+'}' : '';
 if(!model){sheet.textContent=sidebarRule;document.body.removeAttribute('data-theme-studio');return false;}
 const key=JSON.stringify([model.baseTheme||'glow',model.effects]);
 if(runtimeOwner!==state||runtimeKey!==key){runtimeOwner=state;runtimeKey=key;DashboardThemeCatalog.setRuntime({...model.effects,theme:model.baseTheme||'glow'});}
 // A restored model persists the catalog defaults, but must not activate
 // Studio's shared input and heading styles over page-specific defaults.
 if(!Object.keys(model.regions||{}).length&&model.theme===DashboardThemeCatalog.appearanceDefaults().theme&&
    !Object.values(model.images||{}).some(image=>imageSrc(image))) {
  sheet.textContent=sidebarRule;
  document.body.removeAttribute('data-theme-studio');
  return false;
 }
 if(model.theme==='oz'||!Object.keys(model.regions||{}).length)document.body.removeAttribute('data-theme-studio');else document.body.dataset.themeStudio=model.theme;
 let css=sidebarRule;
 const regions={...model.regions};
 if(imageSrc(imageConfig(model,'Sidebar')))regions.Sidebar??=pearl();
 for(const [a,s] of Object.entries(regions)){
  if(!selectors[a])continue;
  const values=surface(s,imageConfig(model,a));
  if(['Sidebar','Top bar','Bottom bar','Body'].includes(a)){delete values.borderRadius;delete values.borderWidth;delete values.borderStyle;delete values.borderColor;delete values.boxShadow;delete values.backdropFilter;}
  const sel=selectors[a].split(',').map(v=>`html ${v.startsWith('body')?v:'body '+v}:is(*,#themeStudioSurface):is(*,#themeStudioColor):is(*,#themeStudioArea):is(*,#themeStudioPriority)`).join(',');
  css+=`${sel}{${Object.entries(values).map(([k,v])=>`${cssKey(k)}:${v}!important;`).join('')}}`;
  if(['Sidebar','Top bar','Bottom bar','Body'].includes(a))css+=`${sel.split(',').map(v=>v+'::before').join(',')}{background-image:none!important;}`;
 }
 const r=model.regions||{},panel=r.Containers,accent=r.Accents;
 if(panel)css+=`body[data-theme-studio]{--mr-panel:${color(panel.base)};--mr-ink:${ink(panel.base)};--mr-line:${color(panel.border)};--theme-page-panel:${color(panel.base)};--theme-panel-text:${ink(panel.base)};}`;
 if(accent)css+=`body[data-theme-studio]{--mr-accent:${color(accent.base)};--mr-action-ink:${ink(accent.base)};--theme-active-start:${color(accent.base)};--theme-active-end:${color(accent.end,accent.base)};}`;
 const banner=imageConfig(model,'Featured banner');
 if(Object.keys(banner).length)css+=`.gh-banner,.gd-image-area{background-position:${clamp(banner.x,0,100,50)}% ${clamp(banner.y,0,100,50)}%!important;background-size:${banner.zoom>100?clamp(banner.zoom,100,200,100)+'% auto':banner.fit||'cover'}!important;background-repeat:no-repeat!important;}`;
 if(sheet.textContent!==css)sheet.textContent=css;
 return true;
}
function hero(config){
 const m=state.redesignAppearance?.studio,b=m?.images?.['Featured banner'];
 if(!b?.useStudio&&config?.mode==='custom'&&config.src&&m?.keepPersonal!==false)return null;
 if(!b?.useStudio&&config?.mode==='none'&&m?.keepPersonal!==false)return null;
 if(!b||b.mode==='theme'&&!b.defaultSrc)return null;
 const image=url(imageSrc(b)),opacity=clamp(b.opacity,0,100,100)/100;
 return image==='none'||opacity===1?image:`linear-gradient(rgba(255,255,255,${1-opacity}),rgba(255,255,255,${1-opacity})),${image}`;
}
async function prepare(file){return window.GlowHome.prepare(file,140000,1200);}
function original(){
 const effects=DashboardThemeCatalog.appearanceDefaults();
 return {version:3,theme:effects.theme,baseTheme:effects.theme,regions:{},images:{},effects};
}
function artwork(id){
 if(id==='oz')return './oz-landscape.webp';
 return definitions.some(([key])=>key===id)?'./assets/themes/'+id+'/hero.webp':palace;
}
function swatch(model,area){
 const im=imageConfig(model,area), region=model.regions?.[area];
 if(region)return surface(region,im).background;
 if(imageSrc(im))return url(imageSrc(im));
 if(model.baseTheme==='oz')return area==='Body'?url(artwork('oz')):'#146348';
 return area==='Sidebar'?'var(--gd-pearl-glass)':'url("'+palace+'")';
}
function jewel(name,paint,action){
 const b=button('',action,'ts-jewel'),frame=el('span',undefined,'ts-frame'),face=el('span',undefined,'ts-face');
 face.style.background=paint;
 frame.append(face);
 b.append(frame,el('span',name,'ts-label'));
 return b;
}
function open(){
 const owner=state, catalog=DashboardThemeCatalog;
 const dialog=el('dialog',undefined,'ts-dialog'),header=el('header'),status=el('span',undefined,'ts-status');
 dialog.setAttribute('aria-label','Theme Studio');
 status.setAttribute('role','status');
 const close=button('×',()=>dialog.close(),'ts-close');
 close.setAttribute('aria-label','Close Theme Studio');
 header.append(el('h2','Theme Studio'),status,close);
 dialog.append(header);
 function row(name){
  const section=el('section'),strip=el('div',undefined,'ts-strip');
  const title=el('div',undefined,'ts-row-title');
  title.append(el('h3',name));
  if(name==='Customize')strip.classList.add('ts-custom');
  else{
   const arrows=el('div',undefined,'ts-arrows');
   const shift=direction=>strip.scrollBy({left:direction*strip.clientWidth*.8});
   const prev=button('‹',()=>shift(-1)),next=button('›',()=>shift(1));
   prev.setAttribute('aria-label','Previous '+name);next.setAttribute('aria-label','Next '+name);
   arrows.append(prev,next);title.append(arrows);
   function update(){
    arrows.hidden=strip.scrollWidth<=strip.clientWidth+1;
    prev.disabled=strip.scrollLeft<=1;
    next.disabled=strip.scrollLeft+strip.clientWidth>=strip.scrollWidth-1;
   }
   strip.onscroll=update;
   const observer=new ResizeObserver(update);
   observer.observe(strip);
   dialog.addEventListener('close',()=>observer.disconnect(),{once:true});
  }
  section.append(title,strip);
  dialog.append(section);
  return strip;
 }
 const presets=row('Preset Themes'),custom=row('Customize'),personal=row('My Themes');
 const menu=el('div',undefined,'ts-tools');
 menu.hidden=true;
 let anchor,revision=0,busy=false;
 const current=()=>owner.redesignAppearance||{};
 const library=()=>Array.isArray(current().savedThemes)?current().savedThemes:[];
 function active(){
  const saved=current().studio;
  if(saved)return {...clone(saved),effects:{...catalog.get(),...saved.effects}};
  const effects=catalog.get();
  const model={...original(),theme:effects.theme,baseTheme:effects.theme,effects,inheritLegacy:true};
  for(const area of ['Body','Sidebar']){
   const old=current().regions?.[area];
   if(old?.background)model.regions[area]={legacyBackground:old.background,base:color(old.background)};
  }
  return model;
 }
 function dismiss(){
  revision++;
  if(anchor)anchor.setAttribute('aria-expanded','false');
  anchor=null;menu.hidden=true;menu.replaceChildren();
 }
 function show(b,controls){
  const toggle=b===anchor;
  dismiss();
  if(toggle)return;
  status.textContent='';
  anchor=b;b.setAttribute('aria-expanded','true');
  b.closest('section').append(menu);
  menu.hidden=false;controls();
  menu.style.setProperty('--anchor-x',Math.max(0,b.getBoundingClientRect().left-menu.getBoundingClientRect().left)+'px');
  menu.scrollIntoView({block:'nearest'});
 }
 dialog.addEventListener('cancel',e=>{
  if(anchor){e.preventDefault();anchor.focus();dismiss();}
 });
 // Write only the affected appearance fields. Roll back on a failed local save.
 function commit(next,message,extra={}){
  if(owner!==state||!dialog.open)return false;
  if(busy){status.textContent='Wait for the image to finish.';return false;}
  const previous={redesignAppearance:owner.redesignAppearance};
  for(const k of Object.keys(extra))previous[k]=owner[k];
  if(JSON.stringify([next.studio?.images,next.savedThemes,owner.dashboardAppearanceV2?.images]).length>500000 &&
     JSON.stringify(next).length>JSON.stringify(current()).length){
   status.textContent='Theme storage is full. Try a smaller image.';return false;
  }
  try{
   Object.assign(owner,extra,{redesignAppearance:next});
   save();
  }catch(error){
   Object.assign(owner,previous);status.textContent='Could not save: '+error.message;return false;
  }
  apply();render();DashboardAppearance.scheduleContrast();
  refresh();status.textContent=message;return true;
 }
 function use(model,message,id,extra={}){
  const next={...current(),studio:model,selectedTheme:model.baseTheme};
  // Keep previously uploaded images available without activating them.
  model.images??={};
  for(const [area,old] of Object.entries(current().studio?.images||{})){
   if(old.src&&!model.images[area]?.src)model.images[area]={mode:'theme',...model.images[area],src:old.src};
  }
  if(id)next.activeSavedTheme=id;else delete next.activeSavedTheme;
  if(model.inheritLegacy===false)delete next.regions;
  return commit(next,message,extra);
 }
 function restore(){
  const extra={},personalization=clone(owner.dashboardPersonalization),pages=clone(owner.dashboardAppearanceV2);
  if(personalization){
   delete personalization.colors;delete personalization.regions;delete personalization.clockColors;
   extra.dashboardPersonalization=personalization;
  }
  if(pages){
   for(const [route,image] of Object.entries(pages.images||{})){
    if(image?.src)pages.images[route]={mode:'theme',src:image.src};
    else delete pages.images[route];
   }
   if(pages.home?.banner)delete pages.home.banner.visible;
   extra.dashboardAppearanceV2=pages;
  }
  const model=original();
  model.inheritLegacy=false;

  use(model,'Original Glow restored',null,extra);
 }
 for(const [id,name] of choices){
  const b=jewel(name,'url("'+artwork(id)+'")',()=>{
   dismiss();
   if(id==='original')return restore();
   const model=preset(id)||{...original(),theme:'oz',baseTheme:'oz'};
   model.baseTheme??=original().baseTheme;
   model.inheritLegacy=false;
   model.effects={...active().effects,theme:model.baseTheme};
   use(model,name+' applied');
  });
  b.dataset.theme=id;presets.append(b);
 }
 function change(area,base,src){
  const model=active();
  model.theme='custom';
  model.images??={};
  if(base){
   model.regions[area]={base};
   model.images[area]=src?{mode:'custom',src,opacity:94}:{mode:'none',src:model.images[area]?.src||''};
  }else{
   delete model.regions[area];
   const keep=model.images[area]?.src;
   if(keep)model.images[area]={mode:'theme',src:keep};else delete model.images[area];
   if(model.baseTheme==='oz'){
    const other=area==='Body'?'Sidebar':'Body';
    if(!model.regions[other]){
     model.regions[other]={base:'#146348'};
     if(other==='Body')model.images.Body={mode:'theme',defaultSrc:artwork('oz')};
    }
    model.baseTheme=original().baseTheme;
   }
  }
  const copy={...current(),studio:model,selectedTheme:model.baseTheme};
  delete copy.activeSavedTheme;
  if(copy.regions){copy.regions={...copy.regions};delete copy.regions[area];}
  const extra={};
  if(owner.dashboardPersonalization?.regions){
   extra.dashboardPersonalization=clone(owner.dashboardPersonalization);
   for(const group of Object.values(extra.dashboardPersonalization.regions))delete group[area==='Body'?'Background':area];
  }
  return commit(copy,area+' saved',extra);
 }
 function edit(area){
  const picker=el('input'),value=el('input'),file=el('input'),upload=el('label','Choose image','ts-upload');
  picker.type='color';picker.setAttribute('aria-label',area+' color');
  value.setAttribute('aria-label',area+' hex color');value.maxLength=7;
  picker.value=value.value=hex(active().regions[area]?.base||'#f4edff');
  picker.oninput=()=>value.value=picker.value;
  picker.onchange=()=>change(area,picker.value);
  function submit(){
   if(!/^#?[a-f0-9]{6}$/i.test(value.value)){status.textContent='Enter six hex digits.';return;}
   picker.value='#'+value.value.replace('#','');
   change(area,picker.value);
  }
  value.onkeydown=e=>{if(e.key==='Enter')submit();};
  file.type='file';file.accept='image/png,image/jpeg,image/webp,image/avif';
  file.onchange=async()=>{
   const input=file.files[0],token=revision;
   if(!input||busy)return;
   busy=true;status.textContent='Preparing image…';
   try{
    const src=await prepare(input);
    const img=new Image();img.src=src;await img.decode();
    if(token!==revision||owner!==state||!dialog.open)return;
    const ctx=document.createElement('canvas').getContext('2d');
    ctx.drawImage(img,0,0,1,1);
    const [r,g,b]=ctx.getImageData(0,0,1,1).data;
    busy=false;
    picker.value=value.value=hex('rgb('+[r,g,b].join(',')+')');
    change(area,picker.value,src);
   }catch(error){if(token===revision)status.textContent=error.message;}
   finally{busy=false;file.value='';}
  };
  upload.append(file);
  menu.append(picker,value,button('Set color',submit),upload,button('Restore '+area,()=>{if(change(area))dismiss();}));
 }
 const swatches={};
 for(const area of ['Body']){
  const b=jewel(area,'',()=>show(b,()=>edit(area)));
  b.setAttribute('aria-expanded','false');custom.append(b);swatches[area]=b;
 }
 const sparkles=jewel('Sparkles','url("./assets/themes/midnight-celestial/hero.webp")',()=>{
  dismiss();
  const model=active(),enabled=model.effects.intensity!=='off';
  model.effects={...model.effects,intensity:enabled?'off':'subtle',pages:'all'};
  use(model,enabled?'Sparkles off':'Sparkles on');
 });
 sparkles.classList.add('ts-stars');
 const heart=jewel('Save Theme','url("./assets/studio-heart.svg")',()=>show(heart,()=>nameForm()));
 heart.setAttribute('aria-expanded','false');custom.append(sparkles,heart);
 // Inactive uploads stay in the user's active record. Do not copy a
 // hidden photo into every named preset or consume its sync budget.
 function capture(){
  const model=active();
  for(const image of Object.values(model.images||{}))if(image.mode!=='custom')delete image.src;
  return model;
 }
 function nameForm(item){
  const input=el('input');input.maxLength=48;input.placeholder='Theme name';input.value=item?.name||'';
  input.setAttribute('aria-label','Theme name');
  function store(){
   const name=input.value.trim();
   if(!name){input.focus();return;}
   const entry=item?{...item,name}:{name,id:crypto.randomUUID(),studio:capture()};
   const savedThemes=item?library().map(t=>t===item?entry:t):[...library(),entry];
   if(commit({...current(),savedThemes,...(!item&&{activeSavedTheme:entry.id})},item?'Theme renamed':'Theme saved')){dismiss();drawSaved(entry);}
  }
  input.onkeydown=e=>{if(e.key==='Enter')store();};
  menu.append(input,button(item?'Rename':'Save',store));
  if(item){
   menu.append(button('Update from current',()=>{
    const entry={...item,id:item.id||crypto.randomUUID(),studio:capture()};
    if(commit({...current(),activeSavedTheme:entry.id,savedThemes:library().map(t=>t===item?entry:t)},'Theme updated')){dismiss();drawSaved(entry);}
   }),button('Delete',()=>{
    const remove=button('Confirm delete',()=>{
     const next={...current(),savedThemes:library().filter(t=>t!==item)};
     if(next.activeSavedTheme===item.id)delete next.activeSavedTheme;
     if(commit(next,'Theme deleted')){dismiss();drawSaved();heart.focus();}
    });
    menu.replaceChildren(remove,button('Cancel',dismiss));remove.focus();
   }));
  }
  input.focus();
 }
 function drawSaved(focus){
  personal.replaceChildren();
  for(const item of library()){
   const model=item.studio;
   const group=el('div',undefined,'ts-personal');
   const b=jewel(item.name,model?swatch(model,'Body'):'',()=>{
    dismiss();
    if(model)use(clone(model),item.name+' applied',item.id);
   });
   b.disabled=!model;
   if(model){
    const stripe=el('i');stripe.style.background=swatch(model,'Body');
    b.querySelector('.ts-face').append(stripe);
   }
   const manage=button('•••',()=>show(manage,()=>nameForm(item)),'ts-manage');
   manage.setAttribute('aria-label','Manage '+item.name);manage.setAttribute('aria-expanded','false');
   group.append(b,manage);personal.append(group);
   if(item===focus)b.focus();
  }
  if(!personal.childElementCount)personal.append(el('p','Your saved themes will appear here.'));
  personal.onscroll();
  refresh();
 }
 function refresh(){
  const m=active(),id=current().activeSavedTheme;
  for(const b of presets.children){
   const selected=b.dataset.theme==='original'?m.theme===original().theme:m.theme===b.dataset.theme;
   b.setAttribute('aria-pressed',String(!id&&selected));
  }
  for(const [area,b] of Object.entries(swatches)){
   let paint=swatch(m,area);
   if(!m.regions?.[area]&&!imageSrc(imageConfig(m,area))&&(area==='Sidebar'||page!=='Overview')){
    const style=getComputedStyle(document.querySelector(area==='Sidebar'?'body>aside':'body>main'));
    if(style.backgroundImage!=='none')paint=style.backgroundImage;
    else if(style.backgroundColor!=='rgba(0, 0, 0, 0)')paint=style.backgroundColor;
   }
   b.querySelector('.ts-face').style.background=paint;
  }
  sparkles.setAttribute('aria-pressed',String(m.effects.intensity!=='off'));
  personal.querySelectorAll('.ts-jewel').forEach((b,i)=>b.setAttribute('aria-pressed',String(!!id&&library()[i]?.id===id)));
 }
 dialog.addEventListener('close',()=>{revision++;dialog.remove();},{once:true});
 document.body.append(dialog);drawSaved();dialog.showModal();
}
window.GlowThemeStudio={open,apply,hero,preset,surface,choices,areas,ink,ratio};
})();
