/* Home-only UI. All writes use the existing per-account state/save pipeline. */
(() => {
  'use strict';
  const sections = [
    ['Shopping List','Grocery List','grocery-list','Everyday','Everything you need for home'],
    ['Wish List','Wish List','wish-list','Personal','A little room for your wishes'],
    ['Time for You','Little Joys','little-joys','Personal','Small moments to brighten your day'],
    ['Habit Tracker','Habit Tracker','habit-tracker','Wellbeing','Small steps, kept over time'],
    ['Games','Games','games','Personal','Take a playful little break'],
    ['Badges','Badges','badges','Personal','Celebrate what you have achieved'],
    ['Collections','Collections','collections','Personal','Your favorite things, together'],
    ['Journal','Journal','journal','Personal','A quiet place for your thoughts'],
    ['Projects','Projects','projects','Planning','Make room for your next idea'],
    ['Bible','Scripture','scripture','Wellbeing','A moment of faith and reflection'],
    ['Finances','Finance','finance','Planning','Your personal finance workspace'],
    ['Daily priorities','Tasks','tasks','Planning','Focus on what matters today'],
    ['Quick notes','Notes','notes','Planning','Keep a thought close at hand'],
    ['Brain Dump','Brain Dump','brain-dump','Planning','Clear your mind, one thought at a time'],
    ['Calendar','Calendar','calendar','Planning','Your days, thoughtfully planned'],
    ['Blog','My Glow','blog','Personal','Stories and ideas worth sharing'],
    ['Chores','Chores','chores','Everyday','A little care for your space'],
    ['Recipes','Recipes','recipes','Everyday','Something lovely to make'],
    ['Meal Planner','Meal Planner','meal-planner','Everyday','Plan something delicious'],
    ['Packing Checklist','Packing Checklists','packing-checklists','Planning','Ready for your next adventure'],
    ['Focus timer','Focus Timer','focus-timer','Wellbeing','One peaceful stretch of focus'],
    ['Exercise','Exercise','exercise','Wellbeing','Move in a way that feels good'],
    ['Gift Planner','Gift Planner','gift-planner','Planning','Thoughtful gifts for your people']
  ];
  const defaults=['Wish List','Time for You','Games','Journal','Projects','Bible','Daily priorities','Calendar'];
  const routes=sections.map(s=>s[0]), find=r=>sections.find(s=>s[0]===r);
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
  const btn=(text,fn)=>{const b=el('button',text);b.type='button';b.onclick=fn;return b;};
  const valid=a=>[...new Set((Array.isArray(a)?a:[]).filter(r=>routes.includes(r)))];
  const base=()=>({size:'Standard',descriptions:false,live:false,hover:true,art:{},banner:{visible:false,size:'Standard',corners:'Soft Rounded',position:50,welcome:true,title:'Welcome to your little space',subtitle:'Make a little time for what matters.'}});
  function prefs(){
    const settings=state.dashboardAppearanceV2, p=settings?.home||{}, b=base();
    // Older accounts can have a personal banner image without Home settings.
    const featured=state.redesignAppearance?.studio?.images?.['Featured banner'];
    if(settings?.images?.Overview?.mode==='custom'||featured?.mode==='custom') b.banner.visible=true;
    return {...b,...p,art:{...p.art},banner:{...b.banner,...p.banner}};
  }
  function selected(){return Array.isArray(state.redesignHomeSections)?valid(state.redesignHomeSections):[...defaults];}
  function ordered(chosen=selected()){
    const saved=prefs().order;
    const legacy=state.redesignLayouts?.home;
    const order=Array.isArray(saved)?valid(saved):legacy?routes.filter(r=>legacy[r]).sort((a,b)=>(legacy[a].y-legacy[b].y)||(legacy[a].x-legacy[b].x)):[];
    return [...order.filter(r=>chosen.includes(r)),...chosen.filter(r=>!order.includes(r))];
  }
  const source=(s,p=prefs())=>p.art[s[0]]||'./assets/aurora-palace/icons.svg#'+s[2];
  function art(s,p=prefs()){const img=el('img');img.src=source(s,p);img.classList.toggle('gh-silver',!p.art[s[0]]);img.alt='';img.loading='lazy';img.width=100;img.height=100;img.onerror=()=>{if(img.dataset.fallback){img.hidden=true;return;}img.dataset.fallback='true';img.src='./assets/enchanted-iridescence/'+s[2]+'.webp';};return img;}
  function summary(r){
    const a=k=>Array.isArray(state[k])?state[k]:null, count=(k,filter,label)=>{const list=a(k);return list?list.filter(filter).length+' '+label:'';}, active=x=>!x.archived;
    switch(r){
      case 'Shopping List':return count('shoppingList',x=>active(x)&&!x.flagged&&!x.flag&&!x.purchased,'items to buy');
      case 'Projects':return count('projects',x=>active(x)&&x.status!=='Complete','active projects');
      case 'Daily priorities':return count('priorities',x=>active(x)&&!x.done,'outstanding tasks');
      case 'Journal':return a('journal')?(a('journal').some(x=>active(x)&&x.date===localDate(new Date()))?'Today’s entry is here':'A fresh page for today'):'';
      case 'Calendar':return typeof calendarEventsOn==='function'?calendarEventsOn(localDate(new Date())).length+' events today':'';
      case 'Packing Checklist':return Array.isArray(state.dashboardPlanning?.trips)?state.dashboardPlanning.trips.filter(active).length+' active packing lists':'';
      case 'Quick notes':return count('notes',x=>!x.noteArchived&&!x.archived,'saved notes');
      default:return '';
    }
  }
  function commit(owner,update){if(owner!==state)return false;const before={appearance:structuredClone(state.dashboardAppearanceV2),selection:structuredClone(state.redesignHomeSections),layouts:structuredClone(state.redesignLayouts)};try{update();save();render();return true;}catch(e){for(const [key,value] of [['dashboardAppearanceV2',before.appearance],['redesignHomeSections',before.selection],['redesignLayouts',before.layouts]]){if(value===undefined)delete state[key];else state[key]=value;}alert('Home changes could not be saved. '+e.message);return false;}}
  const write=p=>{(state.dashboardAppearanceV2??={}).home=p;};
  function dialog(title){
    const d=el('dialog',undefined,'mr-dialog gh-dialog');d.setAttribute('aria-label',title);
    const descriptions={'Banner & Appearance':'A welcoming first impression, made yours.','Arrange Cards':'Keep your favorite spaces within easy reach.','Choose Home Sections':'Choose what belongs in your little space.','Card Appearance':'The little details that make Home feel like you.','Restore Default Layout':'A fresh arrangement for your Home.'};
    const header=el('header',undefined,'gh-dialog-header'),heading=el('div');
    heading.append(el('span','YOUR HOME, YOUR WAY','gh-eyebrow'),el('h2',title),el('p',descriptions[title]||''));
    header.append(heading);d.append(header);
    const owner=state,trigger=document.activeElement;document.body.append(d);
    d.addEventListener('close',()=>{d.remove();if(trigger?.isConnected)trigger.focus();},{once:true});
    const body=el('div',undefined,'gh-dialog-body'),footer=el('div',undefined,'gh-actions gh-dialog-footer');d.append(body,footer);
    footer.append(btn('Cancel',()=>d.close()));d.showModal();return {d,owner,body,footer,add:n=>body.append(n)};
  }
  function control(ui,label,type,value,choices){
    const l=el('label',undefined,'gh-field gh-field-'+type),n=el(type==='select'?'select':'input');
    l.append(el('span',label,'gh-field-label'));n.setAttribute('aria-label',label);
    if(type==='select')choices.forEach(v=>n.add(new Option(v,v)));else n.type=type;
    if(type==='checkbox')n.checked=value;else n.value=value??'';l.append(n);ui.add(l);return n;
  }
  function group(ui,title,description){const box=el('section',undefined,'gh-setting-group');box.append(el('h3',title));if(description)box.append(el('p',description,'gh-group-note'));ui.add(box);return box;}
  function segments(select){
    const old=select.closest('label'),wrap=el('div',undefined,old.className),box=el('div',undefined,'gh-segments');wrap.append(...old.childNodes);old.replaceWith(wrap);box.setAttribute('role','group');box.setAttribute('aria-label',select.getAttribute('aria-label'));
    // Keep the original control as the source of truth for the existing save/preview handlers.
    select.hidden=true;wrap.append(box);
    const buttons=[...select.options].map(option=>{const b=btn(option.text,()=>{select.value=option.value;select.dispatchEvent(new Event('input',{bubbles:true}));update();});box.append(b);return b;});
    function update(){buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(select.value===select.options[i].value)));}
    select.addEventListener('input',update);update();
  }
  function saveButton(ui,fn){ui.footer.append(btn('Save Changes',()=>{if(ui.owner!==state){ui.d.close();return;}if(fn()!==false)ui.d.close();}));}
  function choose(){const ui=dialog('Choose Home Sections');let draft=selected();const tally=el('p',undefined,'gh-status');tally.setAttribute('role','status');ui.add(tally);const checks=[];function update(){tally.textContent=draft.length+' of 23 sections selected';checks.forEach(([r,c])=>{c.checked=draft.includes(r);c.closest('label').classList.toggle('is-selected',c.checked);});}const actions=el('div',undefined,'gh-actions');actions.append(btn('Select All',()=>{draft=[...routes];update();}),btn('Clear All',()=>{draft=[];update();}));const selectionBar=el('div',undefined,'gh-selection-bar');selectionBar.append(tally,actions);ui.add(selectionBar);
    for(const group of ['Personal','Planning','Everyday','Wellbeing']){const box=el('fieldset',undefined,'gh-choice-group');box.append(el('legend',group));for(const s of sections.filter(s=>s[3]===group)){const l=el('label',undefined,'gh-option'),c=el('input');c.type='checkbox';c.onchange=()=>{draft=c.checked?[...draft,s[0]]:draft.filter(r=>r!==s[0]);update();};l.append(art(s),el('span',s[1]),c);box.append(l);checks.push([s[0],c]);}ui.add(box);}update();saveButton(ui,()=>commit(ui.owner,()=>{const p=prefs();p.order=ordered(draft);state.redesignHomeSections=draft;write(p);}));}
  function arrange(){const ui=dialog('Arrange Cards');let draft=ordered(),dragged=null;const list=el('div',undefined,'gh-order-list');ui.add(el('p','Drag to reorder, or use the small move controls.','gh-group-note'));ui.add(list);function draw(focus){list.replaceChildren();draft.forEach((r,i)=>{const row=el('div',undefined,'gh-order');row.draggable=true;row.dataset.route=r;row.ondragstart=e=>{dragged=r;e.dataTransfer.setData('text/plain',r);};row.ondragover=e=>e.preventDefault();row.ondrop=e=>{e.preventDefault();if(!draft.includes(dragged))return;draft.splice(draft.indexOf(dragged),1);draft.splice(i,0,dragged);draw();};row.ondragend=()=>dragged=null;const move=(delta)=>{[draft[i],draft[i+delta]]=[draft[i+delta],draft[i]];draw(r);};const up=btn('⌃',()=>move(-1)),down=btn('⌄',()=>move(1));up.title='Move up';down.title='Move down';up.className=down.className='gh-move';up.disabled=i===0;down.disabled=i===draft.length-1;up.setAttribute('aria-label','Move '+find(r)[1]+' up');down.setAttribute('aria-label','Move '+find(r)[1]+' down');const handle=el('span','⠿','gh-drag-grip');handle.setAttribute('aria-hidden','true');const moves=el('div',undefined,'gh-move-controls');moves.append(up,down);row.append(handle,art(find(r)),el('span',find(r)[1],'gh-order-name'),moves);list.append(row);if(focus===r)(!up.disabled?up:down).focus();});if(!draft.length)list.append(el('p','Choose some sections to arrange.'));}draw();ui.add(btn('Restore Default Order',()=>{draft=[...defaults.filter(r=>draft.includes(r)),...routes.filter(r=>draft.includes(r)&&!defaults.includes(r))];draw();}));saveButton(ui,()=>commit(ui.owner,()=>{const p=prefs();p.order=draft;write(p);}));}
  async function prepare(file,max=16000,width=320){if(file.size>20*1024*1024)throw Error('Choose an image under 20 MB.');const url=URL.createObjectURL(file);try{const img=new Image();img.src=url;await img.decode();const scale=Math.min(1,width/Math.max(img.naturalWidth,img.naturalHeight)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.naturalWidth*scale));c.height=Math.max(1,Math.round(img.naturalHeight*scale));const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);for(const quality of [.8,.6,.4,.25]){const src=c.toDataURL('image/jpeg',quality);if(src.length<=max)return src;}throw Error('This image is too detailed to sync. Try a simpler image.');}finally{URL.revokeObjectURL(url);}}
  function uploader(ui,label,fn,max,width){const input=control(ui,label,'file','');input.accept='image/jpeg,image/png,image/webp,image/gif,image/avif';const status=el('p',undefined,'gh-status');status.setAttribute('role','status');ui.add(status);let ticket=0;input.onchange=async()=>{const file=input.files[0];if(!file)return;const t=++ticket,target=ui.imageTarget?.();ui.busy=(ui.busy||0)+1;status.textContent='Preparing image…';try{const src=await prepare(file,max,width);if(t===ticket&&ui.owner===state&&ui.d.isConnected){fn(src,target);status.textContent='Image ready. Save to apply.';}}catch(e){status.textContent=e.message;}finally{ui.busy--;}};return input;}
  function appearance(){const ui=dialog('Card Appearance'),p=prefs();const size=control(ui,'Card size','select',p.size,['Compact','Standard','Large']),desc=control(ui,'Show section descriptions','checkbox',p.descriptions),live=control(ui,'Show live section information','checkbox',p.live),hover=control(ui,'Enable subtle hover effects','checkbox',p.hover);ui.add(el('h3','Card artwork'));const label=el('label','Section'),select=el('select');sections.forEach(s=>select.add(new Option(s[1],s[0])));label.append(select);ui.add(label);const preview=el('div',undefined,'gh-art-preview');ui.add(preview);function draw(){preview.replaceChildren(art(find(select.value),{art:{}}),art(find(select.value),p));}select.onchange=draw;draw();ui.add(el('p','Default artwork on the left; your chosen artwork on the right.'));ui.imageTarget=()=>select.value;uploader(ui,'Change image',(src,target)=>{p.art[target]=src;draw();},16000,320);ui.add(btn('Restore default artwork',()=>{delete p.art[select.value];draw();}));saveButton(ui,()=>{if(ui.busy)return false;if(JSON.stringify(p.art).length>250000){alert('Custom card artwork has reached its sync limit. Restore another card’s default artwork first.');return false;}return commit(ui.owner,()=>{write({...p,size:size.value,descriptions:desc.checked,live:live.checked,hover:hover.checked});});});}
  function paintBanner(host,p,config){host.replaceChildren();host.hidden=!p.visible;host.dataset.size=p.size;host.dataset.corners=p.corners;host.style.setProperty('--gh-position','center '+p.position+'%');const image=window.DashboardAppearance?.homeImage(config)||'';host.style.backgroundImage=image||'none';if(p.welcome){const text=el('div',undefined,'gh-welcome');text.append(el('h2',p.title),el('p',p.subtitle));host.append(text);}if(!image&&!p.welcome)host.hidden=true;}
  function banner(){const ui=dialog('Banner & Appearance'),p=prefs(),config=structuredClone(state.dashboardAppearanceV2?.images?.Overview||{mode:'theme'});const preview=el('div',undefined,'gh-banner gh-banner-preview'),frame=el('section',undefined,'gh-preview-frame');frame.append(el('span','BANNER PREVIEW','gh-eyebrow'),preview);ui.add(frame);const visible=control(ui,'Show banner','checkbox',p.banner.visible),size=control(ui,'Banner size','select',p.banner.size,['Compact','Standard','Large']),corners=control(ui,'Corner shape','select',p.banner.corners,['Square','Soft Rounded','Fully Rounded']),pos=control(ui,'Image positioning','range',p.banner.position);pos.min=0;pos.max=100;const welcome=control(ui,'Show welcome message','checkbox',p.banner.welcome),title=control(ui,'Welcome title','text',p.banner.title),subtitle=control(ui,'Welcome subtitle','text',p.banner.subtitle);title.maxLength=100;subtitle.maxLength=180;function sync(){p.banner={visible:visible.checked,size:size.value,corners:corners.value,position:Number(pos.value),welcome:welcome.checked,title:title.value,subtitle:subtitle.value};paintBanner(preview,p.banner,config);}for(const n of [visible,size,corners,pos,welcome,title,subtitle])n.oninput=sync;const display=group(ui,'Banner Display');display.append(visible.closest('label'));const shape=group(ui,'Banner Shape & Size');shape.append(size.closest('label'),corners.closest('label'),pos.closest('label'));segments(size);segments(corners);const overlay=group(ui,'Text Overlay');overlay.append(welcome.closest('label'),title.closest('label'),subtitle.closest('label'));const images=group(ui,'Image Actions','Choose an image that feels like home.');const upload=uploader(ui,'Change image',src=>{config.mode='custom';config.src=src;visible.checked=true;sync();},140000,1200);const uploadLabel=upload.closest('label'),uploadStatus=uploadLabel.nextElementSibling;images.append(uploadLabel,uploadStatus);const imageActions=el('div',undefined,'gh-image-actions');imageActions.append(btn('Remove image',()=>{config.mode='none';delete config.src;sync();}),btn('Use theme image',()=>{config.mode='theme';delete config.src;sync();}));images.append(imageActions);sync();saveButton(ui,()=>{if(ui.busy)return false;sync();const images={...state.dashboardAppearanceV2?.images,Overview:config};if(JSON.stringify(images).length>350000){alert('Remove another page’s uploaded image before adding this one.');return false;}return commit(ui.owner,()=>{write(p);state.dashboardAppearanceV2.images=images;});});}
  function reset(){const ui=dialog('Restore Default Layout');ui.d.classList.add('gh-reset-dialog');const note=el('div',undefined,'gh-reset-note');note.append(el('h3','Reset your Home preferences?'),el('p','Your sections, card order, appearance, and card artwork will return to their defaults.'));const keep=el('div',undefined,'gh-preserve-note');keep.append(el('strong','Your content stays safe'),el('p','Your banner image, global theme, and all dashboard content—including Finance—will stay.'));ui.add(note);ui.add(keep);ui.footer.append(btn('Restore Default Layout',()=>{if(commit(ui.owner,()=>{write(base());state.redesignHomeSections=[...defaults];if(state.redesignLayouts){delete state.redesignLayouts.home;delete state.redesignLayouts.homeCompact;}if(state.dashboardAppearanceV2.layouts)delete state.dashboardAppearanceV2.layouts.Overview;}))ui.d.close();}));}
  function homeFairy(){
    const fairy=el('div',undefined,'gh-fairy');
    const trigger=el('button'),image=el('img');
    image.src='./assets/aurora-palace/fairy.png';
    image.alt='';
    trigger.type='button';
    trigger.setAttribute('aria-label','Page navigation');
    trigger.append(image);
    const menu=el('div',undefined,'gh-fairy-nav');
    menu.setAttribute('role','navigation');
    menu.popover='auto';
    menu.setAttribute('aria-label','Fairy navigation');
    trigger.popoverTargetElement=menu;

    function populate(){window.FairyNavigation.populate(menu)}
    // Anchor the opening motion to the butterfly in the source artwork.
    function place(){
      const rect=image.getBoundingClientRect();
      const x=rect.left+rect.width*.79,y=rect.top+rect.height*.265;
      const left=Math.min(x+18,innerWidth-menu.offsetWidth-10);
      menu.style.maxHeight=Math.min(innerHeight*.72,Math.max(160,y-24))+'px';
      const top=Math.max(10,y-menu.offsetHeight-16);
      menu.style.maxHeight=Math.max(120,Math.min(innerHeight-top-10,y-top-16))+'px';
      menu.style.left=left+'px';
      menu.style.top=top+'px';
      const active=menu.querySelector('[aria-current]');
      if(active)active.parentNode.scrollTop=Math.max(0,active.offsetTop-100);
      menu.style.transformOrigin=(x-left)+'px '+(y-top)+'px';
    }
    menu.onbeforetoggle=e=>{
      if(e.newState==='open'){
        populate();
        requestAnimationFrame(()=>{if(menu.matches(':popover-open'))place();});
        window.addEventListener('resize',place);
        window.addEventListener('scroll',place);
      }else{
        window.removeEventListener('resize',place);
        window.removeEventListener('scroll',place);
      }
    };
    fairy.append(trigger,menu);
    return fairy;
  }
  // Sanctuary uses the original per-user Home layout records (x/y/w/h/cw/z)
  // and shortcut selection. Compact screens have their own geometry, not a
  // destructive rewrite of the desktop layout. Edits stay in a draft until saved.
  const homeLayoutKeys=['home','homeCompact'];
  let layoutEditor=null, layoutObserver=null, layoutExitObserver=null;
  const finite=(value,fallback)=>typeof value==='number'&&Number.isFinite(value)?value:fallback;
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  const hexColor=(value,fallback)=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value)?value.toLowerCase():fallback;
  function shortcutStyle(value={}){
    if(!value||typeof value!=='object')value={};
    const shape=['rounded','rectangle','circle','image'].includes(value.shape)?value.shape:'rounded';
    return {
      shape,
      background:['theme','custom','transparent'].includes(value.background)?value.background:shape==='image'?'transparent':'theme',
      color:hexColor(value.color,'#e9def7'),
      opacity:Math.round(clamp(finite(value.opacity,100),0,100)),
      border:['theme','none','solid','dashed','dotted','double'].includes(value.border)?value.border:shape==='image'?'none':'theme',
      borderColor:hexColor(value.borderColor,'#b89ad9'),
      borderWidth:Math.round(clamp(finite(value.borderWidth,1),1,8))
    };
  }
  function shortcutStyles(value){
    return Object.fromEntries(routes.filter(route=>value&&Object.hasOwn(value,route)).map(route=>[route,shortcutStyle(value[route])]));
  }
  // Colors are validated before becoming CSS values. Transparency affects only
  // the surface, not the icon or title. A contrasting shadow protects labels
  // on translucent surfaces against the changing scene behind them.
  function shortcutInk(style){
    if(style.background==='theme'&&style.opacity===100)return null;
    if(style.background!=='custom'||style.opacity<80)return {ink:'#ffffff',halo:'#241936'};
    const channels=style.color.slice(1).match(/../g).map(hex=>parseInt(hex,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
    const luminance=channels[0]*.2126+channels[1]*.7152+channels[2]*.0722;
    return luminance>.179?{ink:'#171225',halo:'#ffffff'}:{ink:'#ffffff',halo:'#171225'};
  }
  function paintShortcut(wrap,style){
    wrap.dataset.shape=style.shape;wrap.dataset.background=style.background;wrap.dataset.border=style.border;
    wrap.style.setProperty('--shortcut-color',style.background==='theme'?'var(--gh-panel)':style.color);
    wrap.style.setProperty('--shortcut-opacity',style.opacity+'%');
    wrap.style.setProperty('--shortcut-border-color',style.borderColor);
    wrap.style.setProperty('--shortcut-border-width',style.borderWidth+'px');
    wrap.style.setProperty('--shortcut-border-style',style.border);
    const ink=shortcutInk(style);
    wrap.toggleAttribute('data-custom-ink',!!ink);
    if(ink){wrap.style.setProperty('--shortcut-ink',ink.ink);wrap.style.setProperty('--shortcut-halo',ink.halo);}
    else{wrap.style.removeProperty('--shortcut-ink');wrap.style.removeProperty('--shortcut-halo');}
  }
  function styleShortcut(route,initial,apply){
    const ui=dialog(find(route)[1]+' shortcut style'),style=shortcutStyle(initial);
    ui.d.classList.add('gh-shortcut-dialog');
    const shape=control(ui,'Shape','select',style.shape.charAt(0).toUpperCase()+style.shape.slice(1),['Rounded','Rectangle','Circle','Image']);
    shape.options[3].textContent='Image only';
    const background=control(ui,'Background','select',style.background.charAt(0).toUpperCase()+style.background.slice(1),['Theme','Custom','Transparent']);
    const color=control(ui,'Background color','color',style.color);
    const opacity=control(ui,'Background opacity (%)','number',style.opacity);opacity.min=0;opacity.max=100;opacity.step=1;
    const border=control(ui,'Border style','select',style.border.charAt(0).toUpperCase()+style.border.slice(1),['Theme','None','Solid','Dashed','Dotted','Double']);
    const borderColor=control(ui,'Border color','color',style.borderColor);
    const borderWidth=control(ui,'Border width (px)','number',style.borderWidth);borderWidth.min=1;borderWidth.max=8;borderWidth.step=1;
    function sync(){color.disabled=background.value!=='Custom';opacity.disabled=background.value==='Transparent';borderColor.disabled=borderWidth.disabled=['None','Theme'].includes(border.value);}
    shape.onchange=()=>{if(shape.value==='Image'){background.value='Transparent';border.value='None';}sync();};
    background.onchange=border.onchange=sync;sync();
    ui.footer.append(btn('Apply Style',()=>{
      if(ui.owner===state)apply(shortcutStyle({shape:shape.value.toLowerCase(),background:background.value.toLowerCase(),color:color.value,opacity:opacity.valueAsNumber,border:border.value.toLowerCase(),borderColor:borderColor.value,borderWidth:borderWidth.valueAsNumber}));
      ui.d.close();
    }));
  }
  const homeBounds=(rect,width,shape='rounded')=>{
    width=Math.max(1,Math.floor(width));
    const minWidth=Math.min(112,width),minHeight=84,maxHeight=1000,maxBottom=24000;
    const scale=Math.min(1,width/Math.max(1,finite(rect.cw,width)));
    let w=Math.round(clamp(finite(rect.w,220)*scale,minWidth,width));
    let h=Math.round(clamp(finite(rect.h,124),minHeight,maxHeight));
    if(shape==='circle'){w=h=Math.round(clamp(Math.min(w,h),minWidth,Math.min(width,maxHeight)));}
    return {x:Math.round(clamp(finite(rect.x,0)*scale,0,width-w)),y:Math.round(clamp(finite(rect.y,0),0,maxBottom-h)),w,h,cw:width,z:Math.round(clamp(finite(rect.z,1),1,999))};
  };
  function homeRects(chosen,saved,width,size='Standard',styles={}){
    width=Math.max(1,Math.floor(width));
    const result={}, occupied=[], gap=12;
    const [target,h]=size==='Compact'?[190,110]:size==='Large'?[260,148]:[224,124];
    const columns=Math.max(1,Math.floor((width+gap)/(target+gap)));
    const w=Math.min(width,Math.floor((width-gap*(columns-1))/columns),target+48);
    const intersects=(a,b)=>a.x<b.x+b.w+gap&&a.x+a.w+gap>b.x&&a.y<b.y+b.h+gap&&a.y+a.h+gap>b.y;
    for(const route of chosen){
      if(!saved?.[route]||typeof saved[route]!=='object')continue;
      const r=homeBounds(saved[route],width,shortcutStyle(styles[route]).shape);result[route]=r;occupied.push(r);
    }
    for(const route of chosen){
      if(result[route])continue;
      let slot=0,r;
      do{
        r=homeBounds({x:slot%columns*(w+gap),y:Math.floor(slot/columns)*(h+gap),w,h,cw:width},width,shortcutStyle(styles[route]).shape);
        slot++;
      }while(slot<15000&&r.y<24000-h&&occupied.some(other=>intersects(r,other)));
      result[route]=r;occupied.push(r);
    }
    return result;
  }
  function clearLayoutEditor(){
    layoutEditor=null;
    layoutExitObserver?.disconnect();layoutExitObserver=null;
  }
  function beginLayout(){
    if(layoutEditor?.owner===state)return;
    const owner=state;
    layoutEditor={owner,chosen:ordered(),styles:shortcutStyles(prefs().shortcutStyles),layouts:Object.fromEntries(homeLayoutKeys.map(key=>{const saved=state.redesignLayouts?.[key];return [key,saved&&typeof saved==='object'&&!Array.isArray(saved)?structuredClone(saved):{}];}))};
    layoutExitObserver?.disconnect();
    layoutExitObserver=new MutationObserver(()=>{if(page!=='Overview'||owner!==state)clearLayoutEditor();});
    const root=document.getElementById('content');
    if(root)layoutExitObserver.observe(root,{childList:true});
    render();
    requestAnimationFrame(()=>document.querySelector('.gh-layout-toolbar select')?.focus());
  }
  function mountLayout(scene,p){
    layoutObserver?.disconnect();layoutObserver=null;
    if(layoutEditor&&layoutEditor.owner!==state)clearLayoutEditor();
    const owner=state,editing=layoutEditor?.owner===owner,draft=editing?layoutEditor:null;
    const area=el('section',undefined,'gh-layout-area');
    area.setAttribute('aria-label','Home shortcuts');
    area.dataset.editing=String(editing);
    const viewport=el('div',undefined,'gh-layout-viewport'),stage=el('div',undefined,'gh-layout-stage');
    viewport.append(stage);
    let currentKey='',width=0,rects={},dragging=false,dirtyWidth=false;
    let select,add,saveButton,toolbar,findShortcut;
    const chosen=()=>editing?draft.chosen:ordered();
    const styles=()=>editing?draft.styles:shortcutStyles(p.shortcutStyles);
    const key=()=>matchMedia('(max-width:600px)').matches?'homeCompact':'home';
    const read=()=>editing?draft.layouts[currentKey]:state.redesignLayouts?.[currentKey]||{};
    function snapshot(){
      if(!editing||owner!==state||!currentKey)return;
      const records=draft.layouts[currentKey];
      for(const route of chosen())if(rects[route])records[route]={...rects[route]};
    }
    function extent(){
      stage.style.height=Math.max(viewport.clientHeight,16,...Object.values(rects).map(r=>r.y+r.h+12))+'px';
    }
    function selectOptions(){
      if(!editing)return;
      const previous=select.value,hidden=sections.filter(s=>!draft.chosen.includes(s[0]));
      select.replaceChildren(new Option(hidden.length?'Choose a shortcut':'All shortcuts are on Home',''));
      hidden.forEach(s=>select.add(new Option(s[1],s[0])));
      if(hidden.some(s=>s[0]===previous))select.value=previous;
      select.disabled=!hidden.length;add.disabled=!select.value;
      findShortcut.replaceChildren(new Option('Find shortcut',''));
      chosen().forEach(route=>findShortcut.add(new Option(find(route)[1],route)));
      findShortcut.disabled=!chosen().length;
    }
    function refresh(force=false){
      if(!area.isConnected||owner!==state)return;
      const nextWidth=Math.floor(viewport.clientWidth),nextKey=key();
      if(nextWidth<1)return;
      if(dragging){dirtyWidth=true;return;}
      if(!force&&width===nextWidth&&currentKey===nextKey){extent();return;}
      width=nextWidth;currentKey=nextKey;
      rects=homeRects(chosen(),read(),width,p.size,styles());
      stage.replaceChildren();
      for(const route of chosen())drawCard(route);
      extent();selectOptions();
    }
    function drawCard(route){
      const s=find(route),wrap=el('div',undefined,'gh-shortcut');
      wrap.dataset.route=route;
      const shortcut=btn('',()=>{if(!editing&&owner===state){go(route);document.getElementById('content').scrollTop=0;window.scrollTo(0,0);}});
      shortcut.className='gh-card';
      // Keep the existing artwork and appearance options; no shortcut owns page data.
      shortcut.setAttribute('aria-label','Open '+s[1]);
      shortcut.append(art(s,p));
      const copy=el('span',undefined,'gh-card-copy');
      copy.append(el('strong',s[1],'gh-shortcut-title'));
      if(p.descriptions)copy.append(el('small',s[4]));
      if(p.live){const text=summary(route);if(text)copy.append(el('small',text));}
      shortcut.append(copy);
      paintShortcut(wrap,shortcutStyle(styles()[route]));
      if(editing){shortcut.tabIndex=-1;shortcut.setAttribute('aria-disabled','true');}
      wrap.append(shortcut);stage.append(wrap);
      function paint(){
        const r=rects[route];
        Object.assign(wrap.style,{left:r.x+'px',top:r.y+'px',width:r.w+'px',height:r.h+'px',zIndex:String(r.z)});
      }
      function apply(start,dx,dy,sizing){
        const proposed={...start,cw:width,z:rects[route].z};
        const shape=shortcutStyle(styles()[route]).shape;
        if(sizing&&shape==='circle'){
          const delta=Math.abs(dx)>=Math.abs(dy)?dx:dy;
          proposed.w=proposed.h=clamp(start.w+delta,Math.min(112,width),Math.min(width-start.x,1000));
        }else if(sizing){proposed.w=clamp(start.w+dx,Math.min(112,width),width-start.x);proposed.h=start.h+dy;}
        else{proposed.x=start.x+dx;proposed.y=start.y+dy;}
        rects[route]=homeBounds(proposed,width,shape);paint();extent();
      }
      function bringForward(){
        rects[route].z=Math.min(999,Math.max(...Object.values(rects).map(r=>r.z))+1);
        paint();
      }
      function wire(handle,sizing){
        handle.onclick=ev=>{ev.preventDefault();ev.stopPropagation();};
        handle.onpointerdown=ev=>{
          if(!editing||owner!==state||dragging||ev.button!==0)return;
          ev.preventDefault();ev.stopPropagation();handle.focus({preventScroll:true});
          const start={...rects[route]},cx=ev.clientX,cy=ev.clientY,scroll=viewport.scrollTop;
          bringForward();dragging=true;handle.setPointerCapture(ev.pointerId);
          const pointer=ev.pointerId;
          function move(e){
            if(e.pointerId!==pointer||owner!==state||!wrap.isConnected)return;
            const bounds=viewport.getBoundingClientRect();
            if(e.clientY>bounds.bottom-24)viewport.scrollTop+=18;
            else if(e.clientY<bounds.top+24)viewport.scrollTop-=18;
            apply(start,e.clientX-cx,e.clientY-cy+viewport.scrollTop-scroll,sizing);
          }
          function end(e,cancel=false){
            if(e.pointerId!==pointer)return;
            handle.onpointermove=handle.onpointerup=handle.onpointercancel=handle.onlostpointercapture=null;
            if(cancel&&wrap.isConnected){rects[route]=start;paint();extent();}
            dragging=false;
            if(handle.hasPointerCapture(pointer))handle.releasePointerCapture(pointer);
            if(!cancel)snapshot();
            if(dirtyWidth){dirtyWidth=false;refresh(true);}
          }
          handle.onpointermove=move;handle.onpointerup=e=>end(e);
          handle.onpointercancel=e=>end(e,true);handle.onlostpointercapture=e=>end(e,true);
        };
        handle.onkeydown=e=>{
          if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)||owner!==state)return;
          e.preventDefault();e.stopPropagation();
          const step=e.shiftKey?1:16;
          bringForward();apply({...rects[route]},e.key==='ArrowLeft'?-step:e.key==='ArrowRight'?step:0,e.key==='ArrowUp'?-step:e.key==='ArrowDown'?step:0,sizing);
          snapshot();
          wrap.scrollIntoView({block:'nearest',inline:'nearest'});
        };
      }
      if(editing){
        const controls=el('div',undefined,'gh-shortcut-tools');
        const move=btn('Move',()=>{}),resize=btn('Resize',()=>{}),remove=btn('Remove',()=>{
          if(dragging||owner!==state)return;
          snapshot();draft.chosen=draft.chosen.filter(r=>r!==route);refresh(true);select.focus();
        });
        const style=btn('Style',()=>{
          if(dragging||owner!==state||layoutEditor!==draft)return;
          styleShortcut(route,styles()[route],next=>{
            if(owner!==state||layoutEditor!==draft||!wrap.isConnected)return;
            draft.styles[route]=next;
            rects[route]=homeBounds(rects[route],width,next.shape);
            paintShortcut(wrap,next);paint();extent();snapshot();
          });
        });
        style.className='gh-shortcut-style';style.setAttribute('aria-label','Style '+s[1]);
        move.className='gh-shortcut-move';resize.className='gh-shortcut-resize';
        move.setAttribute('aria-label','Move '+s[1]);resize.setAttribute('aria-label','Resize '+s[1]);remove.setAttribute('aria-label','Remove '+s[1]+' shortcut');
        move.title='Drag or use arrow keys to move';resize.title='Drag or use arrow keys to resize';
        wire(move,false);wire(resize,true);controls.append(move,remove);wrap.append(controls,style,resize);
      }
      paint();
    }
    if(editing){
      toolbar=el('div',undefined,'gh-layout-toolbar');
      toolbar.setAttribute('role','group');toolbar.setAttribute('aria-label','Edit Home layout');
      select=el('select');select.setAttribute('aria-label','Shortcut to add');
      add=btn('Add shortcut',()=>{
        const route=select.value;if(dragging||owner!==state||!routes.includes(route)||draft.chosen.includes(route))return;
        snapshot();draft.chosen.push(route);refresh(true);
        stage.querySelectorAll('.gh-shortcut').forEach(node=>{if(node.dataset.route===route)node.scrollIntoView({block:'nearest',inline:'nearest'});});
      });
      select.onchange=()=>{add.disabled=!select.value;};
      findShortcut=el('select');findShortcut.setAttribute('aria-label','Find shortcut to edit');
      findShortcut.onchange=()=>{
        const route=findShortcut.value;if(!route||dragging)return;
        const card=[...stage.querySelectorAll('.gh-shortcut')].find(node=>node.dataset.route===route);
        card?.scrollIntoView({block:'nearest',inline:'nearest'});
        card?.querySelector('.gh-shortcut-style')?.focus();
        findShortcut.value='';
      };
      const focusSettings=()=>requestAnimationFrame(()=>document.querySelector('.gh-sanctuary .gh-menu summary')?.focus());
      const cancel=btn('Cancel',()=>{clearLayoutEditor();render();focusSettings();});
      saveButton=btn('Save Layout',()=>{
        if(dragging||owner!==state)return;
        snapshot();
        clearLayoutEditor();
        if(!commit(owner,()=>{
          state.redesignHomeSections=[...draft.chosen];state.redesignLayouts??={};
          for(const k of homeLayoutKeys)state.redesignLayouts[k]=structuredClone(draft.layouts[k]);
          write({...prefs(),shortcutStyles:structuredClone(draft.styles)});
        })){
          layoutEditor=draft;render();
        }else focusSettings();
      });
      toolbar.append(select,add,findShortcut,cancel,saveButton);area.append(toolbar);
      area.onkeydown=e=>{if(e.key==='Escape'&&!dragging){e.preventDefault();clearLayoutEditor();render();focusSettings();}};
    }
    area.append(viewport);scene.append(area);
    // A resize redraws the presentation only. Saved coordinates are never
    // rewritten merely by switching devices or resizing the browser.
    const observer=new ResizeObserver(()=>{
      if(!area.isConnected){observer.disconnect();return;}
      refresh();
    });
    layoutObserver=observer;observer.observe(viewport);refresh(true);
  }
  function renderHome(root){const p=prefs(),page=el('section',undefined,'gh-home gh-sanctuary');
    const settings=state.dashboardAppearanceV2?.images?.Overview;
    if(settings?.mode==='custom'&&settings.src)page.style.setProperty('--sanctuary-image',`url(${JSON.stringify(settings.src)})`);
    page.dataset.sparkles=p.waterSparkles===false?'off':'on';
    const water=el('div',undefined,'gh-sanctuary-water');water.setAttribute('aria-hidden','true');
    // Independent decorative layers; changing wallpaper never changes their placement.
    const forestArt=(cls,filename,width,height)=>{
      const image=el('img',undefined,cls);
      image.src='./assets/enchanted-forest/'+filename;
      image.alt='';image.setAttribute('aria-hidden','true');image.draggable=false;
      image.width=width;image.height=height;
      return image;
    };
    const peter=forestArt('gh-forest-peter','peter-reading.webp',1144,1375);
    const books=forestArt('gh-forest-books','book-stack.webp',1536,1024);
    // Explicit theme surfaces take precedence over the scene and crystal faces.
    const appearanceSettings=state.redesignAppearance;
    const regions=appearanceSettings?.studio?.regions || appearanceSettings?.regions || {};
    const head=el('div',undefined,'gh-heading');
    const menu=el('details',undefined,'gh-menu');
    const trigger=el('summary');
    trigger.setAttribute('aria-label','Customize Home');
    trigger.append(el('span','Customize Home','gh-tip'));
    menu.append(trigger);
    const items=el('div');items.append(btn('Customize background',()=>{menu.open=false;banner();}),btn('Edit Layout',()=>{menu.open=false;beginLayout();}));const motion=btn(page.dataset.sparkles==='on'?'Turn off water sparkles':'Turn on water sparkles',()=>{const enabled=page.dataset.sparkles!=='on';commit(state,()=>{const next=prefs();next.waterSparkles=enabled;write(next);});});items.append(motion);menu.append(items);menu.onkeydown=e=>{if(e.key==='Escape'){menu.open=false;menu.querySelector('summary').focus();}};head.append(menu);page.append(water,peter,books,head);root.append(page);mountLayout(page,p);}
  window.GlowHome={homeFairy,prepare,render:renderHome,choose,arrange,banner,appearance,sections,defaults,layoutGeometry:{bounds:homeBounds,resolve:homeRects,style:shortcutStyle,styles:shortcutStyles,ink:shortcutInk}};
  addEventListener('dashboard:account-changing',()=>{clearLayoutEditor();layoutObserver?.disconnect();layoutObserver=null;document.querySelectorAll('.gh-dialog').forEach(d=>d.close());});
})();
