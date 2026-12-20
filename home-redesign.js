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
  function reset(){const ui=dialog('Restore Default Layout');ui.d.classList.add('gh-reset-dialog');const note=el('div',undefined,'gh-reset-note');note.append(el('h3','Reset your Home preferences?'),el('p','Your sections, card order, appearance, and card artwork will return to their defaults.'));const keep=el('div',undefined,'gh-preserve-note');keep.append(el('strong','Your content stays safe'),el('p','Your banner image, global theme, and all dashboard content—including Finance—will stay.'));ui.add(note);ui.add(keep);ui.footer.append(btn('Restore Default Layout',()=>{if(commit(ui.owner,()=>{write(base());state.redesignHomeSections=[...defaults];if(state.redesignLayouts)delete state.redesignLayouts.home;if(state.dashboardAppearanceV2.layouts)delete state.dashboardAppearanceV2.layouts.Overview;}))ui.d.close();}));}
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

    function populate(){
      menu.replaceChildren();
      const seen=new Set();
      function link(source,parent){
        const route=source.dataset.page;
        if(!route||seen.has(route)||source.hidden||window.DashboardNavigation?.isHidden(route))return;
        seen.add(route);
        parent.append(btn(source.title||source.textContent.trim(),()=>{
          menu.hidePopover();
          source.click();
        }));
      }
      const nav=document.querySelector('body > aside nav');
      for(const item of nav.children){
        if(item.matches('button'))link(item,menu);
        if(!item.matches('details'))continue;
        const group=el('details'),summary=item.querySelector('summary');
        const links=el('div');
        item.querySelectorAll('button[data-page]').forEach(n=>link(n,links));
        if(!links.childElementCount)continue;
        const heading=el('summary',summary.title||summary.textContent.trim());
        group.append(heading,links);
        group.name='gh-fairy-sections';
        let hovered=false;
        heading.onpointerenter=e=>{
          if(e.pointerType==='mouse'&&!group.open&&!menu.querySelector(':focus-visible')){
            group.open=true;
            hovered=true;
          }
        };
        heading.onclick=e=>{
          if(hovered&&e.detail) e.preventDefault();
          hovered=false;
        };
        group.ontoggle=()=>{
          if(group.open&&menu.matches(':popover-open')){
            const overflow=links.getBoundingClientRect().bottom-menu.getBoundingClientRect().bottom;
            if(overflow>0)menu.scrollTop+=overflow+12;
          }
        };
        menu.append(group);
      }
      nav.querySelectorAll('.approved-shortcuts button').forEach(n=>link(n,menu));
    }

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
  function renderHome(root){const p=prefs(),page=el('section',undefined,'gh-home');
    // Explicit theme surfaces take precedence over the scene and crystal faces.
    const appearanceSettings=state.redesignAppearance;
    const regions=appearanceSettings?.studio?.regions || appearanceSettings?.regions || {};
    if(!regions.Body) page.classList.add('gh-palace');
    if(!regions.Containers) page.classList.add('gh-gems');
    const head=el('div',undefined,'gh-heading');
    const menu=el('details',undefined,'gh-menu');
    const trigger=el('summary');
    trigger.setAttribute('aria-label','Customize Home');
    trigger.append(el('span','Customize Home','gh-tip'));
    menu.append(trigger);
    const items=el('div');for(const [label,fn] of [['Banner & Appearance',banner],['Choose Sections',choose],['Arrange Cards',arrange],['Card Appearance',appearance],['Restore Default Layout',reset]])items.append(btn(label,()=>{menu.open=false;fn();}));menu.append(items);menu.onkeydown=e=>{if(e.key==='Escape'){menu.open=false;menu.querySelector('summary').focus();}};head.append(menu);const hero=el('div',undefined,'gh-banner');paintBanner(hero,p.banner,state.dashboardAppearanceV2?.images?.Overview||{});const grid=el('div',undefined,'gh-grid');grid.dataset.size=p.size;grid.classList.toggle('gh-detailed',p.descriptions||p.live);grid.dataset.hover=p.hover;for(const r of ordered()){const s=find(r),a=el('a',undefined,'gh-card');a.href='#'+encodeURIComponent(r);a.dataset.route=r;a.onclick=e=>{e.preventDefault();go(r);};const text=el('div',undefined,'gh-card-copy');text.append(el('h3',s[1]));if(p.descriptions)text.append(el('p',s[4]));const live=p.live?summary(r):'';if(live)text.append(el('small',live));a.append(art(s,p),text);grid.append(a);}page.append(hero,grid);if(!grid.children.length){const empty=el('div',undefined,'gh-empty');empty.append(el('h2','A little space, just for you'),el('p','Choose the sections you would like to keep close.'),btn('Choose Home Sections',choose));page.append(empty);}page.append(head,homeFairy());root.append(page);}
  window.GlowHome={homeFairy,prepare,render:renderHome,choose,arrange,banner,appearance,sections,defaults};
  addEventListener('dashboard:account-changing',()=>document.querySelectorAll('.gh-dialog').forEach(d=>d.close()));
})();
