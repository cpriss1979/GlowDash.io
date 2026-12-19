/* Theme Studio: draft -> existing redesignAppearance -> existing save/Firebase pipeline. */
(() => {
'use strict';
const areas=['Sidebar','Top bar','Bottom bar','Body','Containers','Buttons','Popups','Accents'];
const imageAreas=['Featured banner','Body','Sidebar','Top bar','Bottom bar'];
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
const choices=[['oz','Wizard of Oz',['#146348','#f4c64a','#78bdde','#c52541','#a3dfca']],...definitions,['custom','Custom',['#F6C6E5','#F9E6AC','#B9EFDF','#BDE6FA','#D2BBFA']]];
const finishes=['Soft Matte','Pearlescent','Crystal Glass','Frosted Glass','Royal Metallic'];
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
function snapshot(read){
 const captured=read(),r={};
 for(const a of areas){const old=captured[a]||captured[a==='Accents'?'Accent':'Containers']||{};const n=document.querySelector(selectors[a]);const c=n&&getComputedStyle(n);r[a]={base:color(c?.backgroundColor,'#f4edff'),legacyBackground:old.background||c?.background,border:color(old.border,'#cfc0df'),radius:18,finish:'Soft Matte',opacity:100};}
 if(sidebarDefault(state.redesignAppearance?.studio))r.Sidebar=pearl();
 return {version:3,theme:state.redesignAppearance?.selectedTheme||DashboardThemeCatalog.get().theme,regions:r,images:{'Featured banner':{mode:'theme',defaultSrc:document.body.dataset.dashboardTheme==='oz'?'./oz-landscape.webp':''}},effects:DashboardThemeCatalog.get()};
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
 return {background:bg,backgroundColor:image!=='none'?base:'transparent',color:ink(base),borderColor:`rgba(${rgb(color(s.border,'#cfc0df'))},${clamp(s.borderOpacity,0,100,65)/100})`,borderStyle:'solid',borderWidth:'1px',borderRadius:clamp(s.radius,0,36,18)+'px',boxShadow:finish==='Soft Matte'?'0 3px 12px #1b123010':finish==='Royal Metallic'?'inset 0 2px 1px #ffffffa0,inset 0 -2px 2px #00000030,0 5px 16px #31204022':'inset 0 1px 1px #ffffffb0,0 5px 18px #31204018',backgroundSize:im.repeat?`${clamp(im.scale,80,900,320)}px auto`:im.zoom>100?`${clamp(im.zoom,100,200,100)}% auto`:(im.fit||'cover'),backgroundPosition:`${clamp(im.x,0,100,50)}% ${clamp(im.y,0,100,50)}%`,backgroundRepeat:im.repeat?'repeat':'no-repeat',backdropFilter:finish==='Frosted Glass'?'blur(3px)':'none'};
}
const cssKey=s=>s.replace(/[A-Z]/g,m=>'-'+m.toLowerCase());
let sheet, runtimeOwner, runtimeKey;
addEventListener('dashboard:data-applied',()=>{runtimeKey=null;apply();});
addEventListener('dashboard:account-changing',()=>{runtimeKey=null;if(sheet)sheet.textContent='';document.querySelectorAll('.ts-dialog').forEach(d=>d.close());});
function apply(){
 const model=state.redesignAppearance?.studio;if(!sheet){sheet=el('style');sheet.id='themeStudioSurfaces';document.head.append(sheet);}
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
 if(model.theme==='oz')document.body.removeAttribute('data-theme-studio');else document.body.dataset.themeStudio=model.theme;
 let css=sidebarRule;
 const regions={...model.regions};
 if(imageSrc(imageConfig(model,'Sidebar')))regions.Sidebar??=pearl();
 for(const [a,s] of Object.entries(regions)){
  if(!selectors[a])continue;
  const values=surface(s,imageConfig(model,a));
  if(['Sidebar','Top bar','Bottom bar','Body'].includes(a)){delete values.borderRadius;delete values.borderWidth;delete values.boxShadow;delete values.backdropFilter;}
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
function nativeOz(read){
 const sheets=[document.getElementById('masterRegionStyles'),document.getElementById('themeStudioSurfaces')].filter(Boolean),flags=sheets.map(n=>n.disabled),attr=document.body.getAttribute('data-theme-studio');
 sheets.forEach(n=>n.disabled=true);document.body.removeAttribute('data-theme-studio');
 try{return DashboardThemeCatalog.preview('oz',null,()=>snapshot(read));}
 finally{sheets.forEach((n,i)=>n.disabled=flags[i]);if(attr!==null)document.body.setAttribute('data-theme-studio',attr);}
}

function open(read){
 const owner=state,catalog=DashboardThemeCatalog;
 let stored=state.redesignAppearance||{};
 let draft=clone(stored.studio||snapshot(read)),tab='Themes',active='Body',imageArea='Featured banner',busy=0,surfaceDirty=false;
 if(sidebarDefault(stored.studio))draft.regions.Sidebar=pearl();
 const personal=state.dashboardAppearanceV2?.images?.Overview;
 if(personal?.mode==='custom'&&personal.src&&draft.keepPersonal!==false&&!draft.images?.['Featured banner']?.useStudio){draft.images??={};draft.images['Featured banner']={...draft.images['Featured banner'],...clone(personal)};}
 const selected=new Set(areas);let initial=clone(draft);draft.effects={...catalog.get(),...draft.effects};
 const d=el('dialog',undefined,'ts-dialog');d.setAttribute('aria-label','Theme Studio');
 const header=el('header',undefined,'ts-header'),heading=el('div');heading.append(el('span','MAKE YOURSELF AT HOME','ts-eyebrow'),el('h2','Theme Studio'),el('p','A little color. A little wonder. Entirely yours.'));const close=button('×',()=>d.close(),'ts-close');close.setAttribute('aria-label','Close Theme Studio');header.append(heading,button('Restore Default Theme',()=>resetTheme(),'ts-reset-all'),close);
 const layout=el('div',undefined,'ts-layout'),left=el('section',undefined,'ts-preview-column'),preview=el('div',undefined,'ts-preview'),caption=el('p','Live preview · select an area to customize','ts-caption');caption.textContent='Live preview · Applied: '+(choices.find(x=>x[0]===initial.theme)?.[1]||catalog.themes.find(x=>x[0]===initial.theme)?.[1]||'Custom appearance')+' · click to customize';left.append(caption,preview);
 const right=el('section',undefined,'ts-controls'),tabs=el('div',undefined,'ts-tabs'),panel=el('div',undefined,'ts-panel');tabs.setAttribute('role','tablist');
 for(const name of ['Themes','Customize','Images','Effects']){const b=button(name,()=>{tab=name;drawControls();});b.setAttribute('role','tab');b.id='ts-tab-'+name;b.setAttribute('aria-controls','ts-panel');b.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const all=[...tabs.children],i=all.indexOf(b),n=e.key==='Home'?0:e.key==='End'?3:(i+(e.key==='ArrowRight'?1:3))%4;all[n].click();all[n].focus();};tabs.append(b);}
 panel.id='ts-panel';panel.setAttribute('role','tabpanel');right.append(tabs,panel);layout.append(left,right);
 const status=el('p','Preview changes are not saved until you apply them.','ts-status');status.setAttribute('role','status');
 const footer=el('footer',undefined,'ts-footer'),cancel=button('Cancel',()=>d.close()),partial=button('Apply to Selected Areas',()=>commit(false)),full=button('Apply Entire Theme',()=>commit(true),'ts-primary');footer.append(status,cancel,partial,full);d.append(header,layout,footer);
 function edit(region){draft.regions[active]=region;surfaceDirty=true;draft.theme='custom';delete draft.regions[active]?.legacyBackground;if(active==='Sidebar')delete draft.regions.Sidebar.material;selected.add(active);}
 function field(host,label,type,value,fn,options){const l=el('label',label),n=el(type==='select'?'select':'input');n.setAttribute('aria-label',label);if(type==='select')options.forEach(o=>n.add(new Option(Array.isArray(o)?o[1]:o,Array.isArray(o)?o[0]:o)));else n.type=type;if(type==='checkbox')n.checked=!!value;else n.value=value??'';n.oninput=()=>{fn(type==='checkbox'?n.checked:n.value);drawPreview();};l.append(n);host.append(l);return n;}
 function surfaceOn(n,area){Object.assign(n.style,surface(draft.regions[area]||previewDefaults[area],imageConfig(draft,area)));if(area==='Sidebar'&&draft.regions.Sidebar?.material==='pearl'&&!imageSrc(imageConfig(draft,area)))n.style.background='var(--gd-pearl-glass)';n.dataset.tsArea=area;n.tabIndex=0;n.setAttribute('role','button');n.setAttribute('aria-label','Customize '+area);const go=()=>{active=area;tab='Customize';drawControls();};n.onclick=e=>{e.stopPropagation();go();};n.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();go();}};return n;}
 let previewDefaults={};
 function drawPreview(){
  previewDefaults=snapshot(read).regions;
  preview.replaceChildren();const side=surfaceOn(el('div',undefined,'ts-mini-side'),'Sidebar');side.append(el('strong','✦ GlowDash'));for(const title of ['Home','Calendar','Projects','Notes','Finance']){const n=el('span',title);if(title==='Home')Object.assign(n.style,surface(draft.regions.Accents));side.append(n);}
  const main=surfaceOn(el('div',undefined,'ts-mini-main'),'Body'),top=surfaceOn(el('div',undefined,'ts-mini-top'),'Top bar');top.append(el('strong','GlowDash'),el('span',document.querySelector('#dashboardGreeting')?.textContent||'Good evening'),el('span','8:24 PM · Sunday, December 6'));
  const body=el('div',undefined,'ts-mini-content');body.append(el('h3','Home'));
  const hero=el('div',undefined,'ts-mini-hero'),im=imageConfig(draft,'Featured banner'),personal=state.dashboardAppearanceV2?.images?.Overview;
  const hsrc=!im.useStudio&&draft.keepPersonal!==false&&personal?.mode==='custom'?personal.src:imageSrc(im);const opacity=clamp(im.opacity,0,100,100)/100;hero.style.backgroundImage=opacity===1?url(hsrc):`linear-gradient(rgba(255,255,255,${1-opacity}),rgba(255,255,255,${1-opacity})),${url(hsrc)}`;hero.style.backgroundPosition=`${im.x??50}% ${im.y??50}%`;hero.style.backgroundSize=im.zoom>100?im.zoom+'% auto':im.fit||'cover';hero.append(el('strong',state.dashboardAppearanceV2?.home?.banner?.title||'Welcome to your little space'));hero.onclick=e=>{e.stopPropagation();tab='Images';imageArea='Featured banner';drawControls();};body.append(hero);
  const cards=el('div',undefined,'ts-mini-cards');for(const [slug,label] of [['calendar','Calendar'],['journal','Journal'],['little-joys','Little Joys'],['projects','Projects']]){const card=surfaceOn(el('article'),'Containers'),img=el('img');img.src='./assets/enchanted-iridescence/'+slug+'.webp';img.alt='';card.append(img,el('strong',label),el('small','A little space for what matters'));cards.append(card);}body.append(cards);
  const sample=surfaceOn(el('div',undefined,'ts-mini-popup'),'Popups');sample.append(el('strong','A moment for you'),el('span','Your plans, beautifully together.'));const action=surfaceOn(el('span','Save a little joy','ts-mini-action'),'Buttons');sample.append(action);body.append(sample);
  const bottom=surfaceOn(el('div','Home     Calendar     Notes     Settings','ts-mini-bottom'),'Bottom bar');main.append(top,body,bottom);preview.append(side,main);
  preview.dataset.sparkles=draft.effects.intensity||'off';
 }
 function drawControls(){
  [...tabs.children].forEach(b=>{const on=b.textContent===tab;b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1;});panel.setAttribute('aria-labelledby','ts-tab-'+tab);panel.replaceChildren();full.textContent=tab==='Themes'?'Apply Entire Theme':'Save Changes';partial.hidden=tab==='Images'||tab==='Effects';
  if(tab==='Themes'){
   const gallery=el('div',undefined,'ts-gallery');
   for(const [id,name,palette] of choices){const tile=button('',()=>{surfaceDirty=true;if(id==='custom'){draft.theme='custom';tab='Customize';}else if(id==='oz'){draft={...nativeOz(read),theme:'oz',images:{'Featured banner':{mode:'theme',defaultSrc:'./oz-landscape.webp'}},effects:draft.effects,keepPersonal:draft.keepPersonal};}else{const next=preset(id),old=draft;next.effects={...old.effects,glitterColor:({'midnight-celestial':'gold','rose-romance':'rose','enchanted-forest':'gold','ocean-glass':'cyan','golden-garden':'gold','lavender-lace':'silver','cozy-cottage':'gold','winter-glow':'silver'})[id]||'rainbow'};next.keepPersonal=old.keepPersonal;for(const a of imageAreas){const previous=old.images?.[a];if(previous?.src){next.images[a]={...next.images[a],src:previous.src,...(old.keepPersonal!==false?{mode:'custom'}:{})};}}draft=next;}drawControls();drawPreview();},'ts-theme');tile.dataset.theme=id;tile.setAttribute('aria-label',name);tile.setAttribute('aria-pressed',String(draft.theme===id));
    const art=el('div',undefined,'ts-theme-art');if(id==='custom')art.classList.add('ts-palette-art');else{const img=el('img');img.src=id==='oz'?'./oz-landscape.webp':`./assets/themes/${id}/hero.webp`;img.alt='';img.decoding='async';art.append(img);}const nameEl=el('strong',name);const swatches=el('span',undefined,'ts-swatches');palette.forEach(c=>{const s=el('i');s.style.background=c;swatches.append(s);});if(initial.theme===id)art.append(el('small','Applied','ts-applied'));tile.append(art,nameEl,swatches);gallery.append(tile);
   }panel.append(gallery);
   field(panel,'When switching themes','select',draft.keepPersonal===false?'theme':'keep',v=>{draft.keepPersonal=v==='keep';for(const im of Object.values(draft.images||{})){if(im.src)im.mode=v==='keep'?'custom':'theme';}},[['keep','Keep my personal images'],['theme','Use new theme artwork (keep my images saved)']]);
  }else if(tab==='Customize'){
   const chips=el('div',undefined,'ts-area-chips');[...areas,'Text'].forEach(a=>{const b=button(a,()=>{active=a;drawControls();});b.setAttribute('aria-pressed',String(a===active));chips.append(b);});panel.append(chips);
   const reset=button('Reset to default',()=>resetTheme(active),'ts-reset');
   chips.append(reset);
   if(active==='Text'){
    panel.append(el('p','Text uses automatic contrast. Reset to clear older text color overrides.'));
    return;
   }
   const s=draft.regions[active]??snapshot(read).regions[active];const controls=el('div',undefined,'ts-fields');
   field(controls,'Surface color','color',hex(s.base),v=>{edit(s);s.base=v;});field(controls,'Gradient','checkbox',s.gradient,v=>{edit(s);s.gradient=v;});field(controls,'Second color','color',hex(s.end||s.base),v=>{edit(s);s.end=v;s.third=null;});const angle=field(controls,'Gradient direction','range',s.angle??125,v=>{edit(s);s.angle=+v;});angle.min=0;angle.max=360;
   field(controls,'Surface finish','select',s.finish||'Soft Matte',v=>{edit(s);s.finish=v;},finishes);const opacity=field(controls,'Surface opacity','range',s.opacity??100,v=>{edit(s);s.opacity=+v;});opacity.min=30;opacity.max=100;
   field(controls,'Border color','color',hex(s.border),v=>{edit(s);s.border=v;});const border=field(controls,'Border strength','range',s.borderOpacity??65,v=>{edit(s);s.borderOpacity=+v;});border.min=0;border.max=100;const radius=field(controls,'Rounded corners','range',s.radius??18,v=>{edit(s);s.radius=+v;});radius.min=0;radius.max=36;panel.append(controls,el('p','Text contrast is automatic. Image and gradient text receives a readable surface when needed.','ts-help'));
   if(active==='Sidebar')panel.append(el('small','Default · Pearlescent Glass'));
  }else if(tab==='Images'){
   const tiles=el('div',undefined,'ts-image-tiles');imageAreas.forEach(a=>{const b=button(a,()=>{imageArea=a;drawControls();});b.setAttribute('aria-pressed',String(imageArea===a));const thumb=el('span');thumb.style.backgroundImage=url(imageSrc(imageConfig(draft,a)));b.prepend(thumb);tiles.append(b);});panel.append(tiles);
   draft.images??={};const im=draft.images[imageArea]??={mode:'theme'},controls=el('div',undefined,'ts-fields');
   const upload=field(controls,'Choose Custom Image','file','',()=>{});upload.accept='image/jpeg,image/png,image/webp,image/gif,image/avif';upload.onchange=async()=>{if(!upload.files[0])return;busy++;status.textContent='Preparing image…';try{const src=await prepare(upload.files[0]);if(owner!==state||!d.isConnected)return;im.src=src;im.mode='custom';im.useStudio=true;draft.keepPersonal=true;status.textContent='Image ready. Save Changes to apply.';drawControls();drawPreview();}catch(e){status.textContent=e.message;}finally{busy--;}};
   field(controls,'Image source','select',im.mode||'theme',v=>{im.mode=v;im.useStudio=true;},[['theme','Use Theme Default'],['custom','Use saved custom image'],['none','Hide image']]);
   for(const [key,label,min,max,def] of [['x','Horizontal position',0,100,50],['y','Vertical position',0,100,50],['zoom','Zoom',100,200,100],['opacity','Image opacity',0,100,100],['scale','Pattern scale',80,900,320]]){const input=field(controls,label,'range',im[key]??def,v=>im[key]=+v);input.min=min;input.max=max;}
   field(controls,'Fit or fill','select',im.fit||'cover',v=>im.fit=v,[['cover','Fill'],['contain','Fit']]);field(controls,'Repeat image','checkbox',im.repeat,v=>im.repeat=v);panel.append(controls);
   const actions=el('div',undefined,'ts-inline');actions.append(button('Remove Custom Image',()=>{im.mode='none';im.useStudio=true;drawControls();drawPreview();}),button('Reset to default',()=>resetTheme(imageArea,true)));panel.append(actions,el('p','Your uploaded image stays saved when hidden or when using theme defaults.','ts-help'));
  }else{
   panel.append(button('Reset to default',()=>resetTheme('Effects'),'ts-reset'),el('h3','A little extra shimmer'),el('p','Decorative sparkles stay behind your content and never intercept clicks.'));
   field(panel,'Sparkle intensity','select',draft.effects.intensity||'off',v=>{draft.effects.intensity=v;if(draft.effects.pages==null)draft.effects.pages=['Overview'];},[['off','Off'],['subtle','Subtle'],['dreamy','Moderate'],['full','Full Sparkle']]);field(panel,'Animate sparkles','checkbox',draft.effects.motion!==false,v=>draft.effects.motion=v);
   field(panel,'Sparkle color','select',draft.effects.glitterColor||'rainbow',v=>draft.effects.glitterColor=v,['rainbow','rose','gold','cyan','lime','violet','silver','coral']);panel.append(el('p','Reduced-motion preferences are respected. Existing sparkle page selections are preserved.','ts-help'));
  }
  if(tab==='Themes'||tab==='Customize'){const scope=el('section',undefined,'ts-scope'),label=el('div',undefined,'ts-inline');label.append(el('strong','Apply to'),button('Select All',()=>{areas.forEach(a=>selected.add(a));drawControls();}),button('Clear All',()=>{selected.clear();drawControls();}));scope.append(label);const chips=el('div',undefined,'ts-scope-chips');for(const a of areas){const b=button(a,()=>{selected.has(a)?selected.delete(a):selected.add(a);drawControls();});b.setAttribute('aria-pressed',String(selected.has(a)));chips.append(b);}scope.append(chips);panel.append(scope);}
 }
 // Resets commit the saved model directly, never unrelated preview edits.
 function resetTheme(area,onlyImage=false){
  if(owner!==state||busy){status.textContent='Wait for the current change to finish.';return;}
  const all=!area;
  if(all&&!confirm('Restore each page’s default appearance, including Aurora Palace and the Pearlescent Glass sidebar? Your saved themes, Home tile order and personal data will stay.'))return;
  const defaults=catalog.appearanceDefaults();
  const previous={redesignAppearance:state.redesignAppearance,dashboardPersonalization:state.dashboardPersonalization,dashboardAppearanceV2:state.dashboardAppearanceV2};
  const appearance=clone(stored);
  const model=appearance.studio??={version:3,theme:'custom',baseTheme:catalog.get().theme,inheritLegacy:true,regions:{},images:{},effects:catalog.get()};
  model.images??={};
  const personalization=onlyImage?previous.dashboardPersonalization:clone(previous.dashboardPersonalization);
  const pageImages=all||area==='Featured banner'?clone(previous.dashboardAppearanceV2):previous.dashboardAppearanceV2;
  const targets=all?[...areas,'Text','Featured banner','Effects']:[area];
  for(const target of targets){
   if(imageAreas.includes(target)){
    const src=model.images[target]?.src;
    if(src)model.images[target]={mode:'theme',src};
    else delete model.images[target];
    if(target==='Featured banner'&&pageImages?.images?.Overview){
     const saved=pageImages.images.Overview.src;
     if(saved)pageImages.images.Overview={mode:'theme',src:saved};
     else delete pageImages.images.Overview;
    }
   }
   if(onlyImage)continue;
   if(target==='Effects'){
    const {theme,custom,...effects}=defaults;
    model.effects={...model.effects,...effects};
    continue;
   }
   delete model.regions[target];
   const keys=target==='Text'?['Text','Time','Date','Username','Dashboard title','Shell text']:
    target==='Accents'?['Accents','Accent','Accent end']:[target];
   for(const key of keys)delete appearance.regions?.[key];
   if(target==='Text')delete personalization?.clockColors;
   const legacyKey={'Top bar':'Header',Body:'Background'}[target]||target;
   for(const regions of Object.values(personalization?.regions||{}))delete regions?.[legacyKey];
  }
  if(all){
   // Clear active overrides, including older per-page styles. Keep presets,
   // uploaded assets, layout choices and all non-theme settings.
   delete appearance.regions;
   delete personalization?.colors;
   delete personalization?.regions;
   model.regions={};
   model.effects=defaults;
   for(const [route,image] of Object.entries(pageImages?.images||{})){
    if(image?.src)pageImages.images[route]={mode:'theme',src:image.src};
    else delete pageImages.images[route];
   }
   // Let Home resolve its own banner default while retaining custom text.
   if(pageImages?.home?.banner)delete pageImages.home.banner.visible;
   appearance.selectedTheme=model.theme=model.baseTheme=defaults.theme;
   model.inheritLegacy=false;
   delete model.keepPersonal;
  }
  try{
   state.redesignAppearance=appearance;
   if(personalization)state.dashboardPersonalization=personalization;
   if(pageImages)state.dashboardAppearanceV2=pageImages;
   save();
  }catch(error){
   Object.assign(state,previous);
   status.textContent='Could not save: '+error.message;
   return;
  }
  stored=appearance;
  apply();render();
  if(all){
   draft=clone(model);initial=clone(model);surfaceDirty=false;
   caption.textContent='Live preview · Application defaults';
  }else{
   if(!onlyImage){
    if(area==='Effects')draft.effects=clone(model.effects);
    else delete draft.regions[area];
   }
   if(imageAreas.includes(area)){
    draft.images??={};
    if(model.images[area])draft.images[area]=clone(model.images[area]);
    else delete draft.images[area];
   }
  }
  if(sidebarDefault(draft))draft.regions.Sidebar=pearl();
  drawControls();drawPreview();
  status.textContent=all?'Default theme restored and saved.':area+' reset and saved.';
 }
 function commit(entire){
  if(owner!==state){status.textContent='Your account changed. Reopen Theme Studio.';return;}
  if(busy){status.textContent='Wait for the image to finish preparing.';return;}
  if(!entire&&!selected.size){status.textContent='Select at least one area.';return;}
  if(Object.values(draft.images||{}).some(im=>im.mode==='custom'&&!im.src)){status.textContent='Choose a custom image first, or use the theme default.';return;}
  const settingsOnly=entire&&!surfaceDirty&&(tab==='Images'||tab==='Effects');
  const neutral={version:3,theme:initial.theme,regions:{},images:{},effects:catalog.get(),inheritLegacy:true,baseTheme:catalog.get().theme};
  const next=clone(settingsOnly?(stored.studio||neutral):entire?draft:(stored.studio||{version:3,theme:'custom',regions:{},images:{},effects:catalog.get(),inheritLegacy:true,baseTheme:catalog.get().theme}));
  if(settingsOnly){if(tab==='Images'){next.images=clone(draft.images);next.keepPersonal=draft.keepPersonal;}else next.effects=clone(draft.effects);}
  if(entire&&!settingsOnly){next.baseTheme=draft.baseTheme||(draft.theme==='oz'?'oz':'glow');next.inheritLegacy=false;if(draft.theme==='oz')next.regions={};}
  if(!entire){for(const a of selected){if(draft.regions[a])next.regions[a]=clone(draft.regions[a]);if(draft.images?.[a]){next.images??={};next.images[a]=clone(draft.images[a]);}}next.theme='custom';}
  if(JSON.stringify(next.images||{}).length+JSON.stringify(state.dashboardAppearanceV2?.images||{}).length>500000){status.textContent='Images exceed the sync budget. Choose smaller images.';return;}
  const before=clone(state.redesignAppearance||{});
  try{
   state.redesignAppearance={...before,studio:next,selectedTheme:entire&&!settingsOnly?(next.baseTheme||'glow'):before.selectedTheme};
   save();
  }catch(e){state.redesignAppearance=before;status.textContent='Could not save: '+e.message;return;}
  // The catalog retains legacy palettes and renders effects; studio is the single surface authority.
  if(entire)catalog.setRuntime({...next.effects,theme:next.baseTheme||catalog.get().theme});
  apply();render();d.close();
 }
 d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);drawControls();drawPreview();d.showModal();
}
window.GlowThemeStudio={open,apply,hero,preset,surface,choices,areas,ink,ratio};
})();
