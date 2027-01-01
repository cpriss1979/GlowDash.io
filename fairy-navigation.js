// Group existing routes without changing their records or bookmark names.
(() => {
  const destinations = [
    ['My Sanctuary','Overview'], ['Calendar','Calendar'], ['Finance','Finances'], ['Bible','Bible'],
    ['Tasks & Projects','Daily priorities','Projects'], ['Journal','Journal'], ['My Glow','Blog'],
    ['Brain Dump','Brain Dump'], ['Habit Tracker','Habit Tracker'], ['Chores','Chores'],
    ['Recipes, Grocery List & Meal Planner','Recipes','Shopping List','Meal Planner'],
    ['Wishes & Gifts','Wish List','Gift Planner'], ['Exercise','Exercise'],
    ['Bookmarks & Links','Bookmarks'], ['Notes','Quick notes'], ['Badges','Badges'],
    ['Focus & Unwind','Focus timer','Time for You','Games'], ['Packing Checklist','Packing Checklist'],
    ['Collections','Collections'], ['Themes'], ['Settings','Sharing']
  ];
  const labels = {'Overview':'Home','Finances':'Finance Workspace','Daily priorities':'Tasks','Shopping List':'Grocery List','Time for You':'Little Joys','Focus timer':'Focus Timer','Quick notes':'Notes','Blog':'My Glow / Blog','Bookmarks':'Bookmarks & Links'};
  const button = (text,action) => {
    const b=document.createElement('button');
    b.type='button';
    b.textContent=text;
    b.onclick=action;
    return b;
  };
  function visit(route){
    go(route);
    document.getElementById("content").scrollTop=0;
    window.scrollTo(0,0);
  }
  // The existing destination table is the sole source of route groups. The seven
  // covers organize it without renaming routes or changing stored page records.
  const categories = [
    {id:'sanctuary',label:'Sanctuary',cover:'sanctuary-book.webp',groups:['My Sanctuary']},
    {id:'planning',label:'Planning',cover:'planning-book.webp',groups:['Calendar','Tasks & Projects','Chores','Recipes, Grocery List & Meal Planner','Packing Checklist','Wishes & Gifts']},
    {id:'finances',label:'Finances',cover:'finances-book.webp',groups:['Finance']},
    {id:'scripture',label:'Scripture',cover:null,groups:['Bible']},
    {id:'personal',label:'Personal',cover:null,groups:['Notes','Journal','Brain Dump','Habit Tracker','Exercise','Bookmarks & Links','Collections']},
    {id:'focus-unwind',label:'Focus & Unwind',cover:null,groups:['Focus & Unwind']},
    {id:'my-glow',label:'My Glow',cover:null,groups:['My Glow','Badges','Themes','Settings']}
  ];
  const groupFor=label=>destinations.find(group=>group[0]===label);
  const routesFor=category=>category.groups.flatMap(label=>groupFor(label).slice(1));
  const asset=filename=>'./assets/enchanted-forest/'+filename;
  const active=routes=>routes.includes(page);
  function createNavigation(){
    const nav=document.createElement('div');
    nav.className='book-navigation';
    const trigger=button('',null);
    trigger.className='book-stack-trigger';
    trigger.setAttribute('aria-label','Page navigation');
    trigger.setAttribute('aria-expanded','false');
    const stack=document.createElement('img');
    stack.src=asset('book-stack.webp');
    stack.alt='';stack.setAttribute('aria-hidden','true');stack.width=1536;stack.height=1024;stack.draggable=false;
    trigger.append(stack);
    const menu=document.createElement('nav');
    menu.className='book-navigation-menu';
    menu.setAttribute('aria-label','Book navigation');
    menu.hidden=true;
    let nativePopover=typeof menu.showPopover==='function'&&typeof menu.hidePopover==='function';
    if(nativePopover)menu.popover='manual';
    menu.id='bookNavigationMenu';
    trigger.setAttribute('aria-controls',menu.id);
    let opened=false;
    function close(restoreFocus=false){
      if(!opened)return;
      opened=false;
      if(nativePopover&&menu.matches(':popover-open'))menu.hidePopover();
      menu.hidden=true;
      menu.dataset.open='false';
      trigger.setAttribute('aria-expanded','false');
      window.removeEventListener('resize',place);
      window.removeEventListener('scroll',place);
      if(restoreFocus&&trigger.isConnected)trigger.focus();
    }
    function open(){
      if(opened)return;
      document.querySelectorAll?.('.gh-menu[open]').forEach(details=>details.open=false);
      showBooks();
      menu.hidden=false;
      menu.dataset.open='true';
      opened=true;
      trigger.setAttribute('aria-expanded','true');
      if(nativePopover){
        try{menu.showPopover();}
        catch{menu.removeAttribute('popover');nativePopover=false;}
      }
      menu.scrollTop=0;
      place();
      menu.querySelector('.book-menu-header button')?.focus({preventScroll:true});
      requestAnimationFrame(()=>{if(opened)place();});
      window.addEventListener('resize',place);
      window.addEventListener('scroll',place);
    }
    // Explicit activation: no dependence on native popover-target activation.
    trigger.onclick=e=>{
      e.preventDefault();
      e.stopPropagation();
      if(opened)close();else open();
    };
    document.addEventListener('click',e=>{
      if(opened&&!trigger.contains(e.target)&&!menu.contains(e.target))close();
    },true);
    document.addEventListener('keydown',e=>{
      if(opened&&e.key==='Escape'){
        e.preventDefault();e.stopPropagation();close(true);
      }
    },true);
    const destination=(label,route)=>{
      close();
      if(label==='Themes') DashboardThemes.open();
      else if(label==='Settings'&&!route) DashboardMobileUI.openSettings();
      else visit(route);
    };
    function ornament(position){
      const decor=document.createElement('span');decor.className='woodland-ornament woodland-'+position;
      decor.setAttribute('aria-hidden','true');
      for(const type of ['leaf','leaf','leaf','flower','flower']){
        const part=document.createElement('i');part.className='woodland-'+type;decor.append(part);
      }
      return decor;
    }
    function showBooks(){
      const header=document.createElement('header');header.className='book-menu-header';
      const heading=document.createElement('h2');heading.textContent='Navigation';heading.className='book-menu-title';
      const closeButton=button('×',()=>close(true));closeButton.setAttribute('aria-label','Close navigation');
      header.append(heading,closeButton);
      const list=document.createElement('div');list.className='book-navigation-rows';
      const order=['sanctuary','finances','scripture','planning','personal','focus-unwind','my-glow'];
      for(const [index,id] of order.entries()){
        const category=categories.find(item=>item.id===id);
        const row=document.createElement('section');row.className='woodland-book-row';row.dataset.book=id;
        row.style.setProperty('--book-order',index);
        row.setAttribute('aria-labelledby','book-category-'+id);
        const title=document.createElement('div');title.className='woodland-category';
        const artwork=document.createElement('span');artwork.className='woodland-cover';
        if(category.cover){
          const cover=document.createElement('img');cover.src=asset(category.cover);cover.alt='';cover.draggable=false;
          cover.onerror=()=>{cover.remove();artwork.classList.add('book-cover-missing');};
          artwork.append(cover);
        }else artwork.classList.add('book-cover-missing');
        artwork.setAttribute('aria-hidden','true');
        const label=document.createElement('h3');label.id='book-category-'+id;label.textContent=category.label;
        title.append(artwork,label);
        const links=document.createElement('div');links.className='woodland-links';
        for(const groupLabel of category.groups){
          const [groupName,...routes]=groupFor(groupLabel);
          for(const route of routes){
            const link=button(labels[route]||route,()=>destination(groupName,route));
            link.className='woodland-link';link.dataset.route=route;
            if(route===page)link.setAttribute('aria-current','page');
            links.append(link);
          }
          if(groupName==='Themes'||groupName==='Settings'){
            const action=button(groupName,()=>destination(groupName));action.className='woodland-link';
            action.dataset.action=groupName;links.append(action);
          }
        }
        row.append(title,links);list.append(row);
      }
      menu.replaceChildren(ornament('top'),ornament('bottom'),header,list);
      menu.dataset.view='all';
    }
    function place(){
      const rect=trigger.getBoundingClientRect(),margin=10;
      const availableAbove=rect.top-margin;
      // On short landscape screens, use the full viewport rather than clipping
      // the grid. The popover scrolls internally and stays in the top layer.
      const bottom=availableAbove>=180?Math.max(margin,innerHeight-rect.top+6):margin;
      menu.style.bottom=bottom+'px';
      menu.style.maxHeight=Math.max(80,innerHeight-bottom-margin)+'px';
      const left=Math.max(margin,Math.min(rect.left,innerWidth-menu.offsetWidth-margin));
      menu.style.left=left+'px';
      menu.style.transformOrigin=(Math.max(0,rect.left+rect.width/2-left))+'px bottom';
    }
    nav.append(trigger);
    return {nav,menu,close};
  }
  function related(){
    const group=destinations.find(([, ...routes])=>routes.includes(page));
    const links=document.createElement('nav');
    links.className='fairy-related';
    links.setAttribute('aria-label','Related pages');
    if(group?.length>2 && page!=='Focus timer'){
      for(const route of group.slice(1)){
        const item=button(labels[route]||route,()=>visit(route));
        if(route===page)item.setAttribute('aria-current','page');
        links.append(item);
      }
    }
    if(page==='Time for You') links.append(button('Relaxation activities',()=>{
      visit('Games');
      document.getElementById('glowRelaxTab')?.click();
    }));
    if(links.childElementCount)document.getElementById('content').prepend(links);
  }
  window.BookNavigation={categories,destinations,routesFor,createNavigation};
  // Some older renderers use the original nodes as mounts for route metadata.
  const old=document.querySelector('body>aside');
  if(!old)return;
  old.hidden=true;
  old.inert=true;
  old.querySelectorAll("#railToggle,#mobileNavToggle,.approved-search,#dashboardFocusShortcut").forEach(control=>control.remove());
  const profile=document.createElement('div');
  profile.className='fairy-profile';
  const avatar=old.querySelector('.dashboard-profile-avatar');
  const name=button('',()=>DashboardProfile.open());
  const clock=old.querySelector('.glow-header-clock');
  // Reuse the existing live, timezone-aware profile greeting rather than
  // baking any identity or time into the decorative frame.
  const greeting=document.createElement('span');
  greeting.className='fairy-greeting';
  const greetingSource=document.getElementById('dashboardGreeting');
  function refreshGreeting(){
    const salutation=greetingSource?.textContent?.split('\n')[0]?.trim();
    greeting.textContent=salutation?salutation.replace(/,?$/,','):'Welcome,';
  }
  profile.append(avatar,name,clock,greeting);
  if(greetingSource)new MutationObserver(refreshGreeting).observe(greetingSource,{childList:true,characterData:true,subtree:true});
  refreshGreeting();
  const books=createNavigation();
  document.body.append(profile,books.nav,books.menu);
  document.body.classList.add('fairy-shell');
  function refresh(){
    refreshName();
    books.close();
    // The same trigger occupies the existing book-stack position on Home.
    // Elsewhere it is a single compact fixed launcher, never a character.
    const scene=page==='Overview'&&document.querySelector('.gh-sanctuary');
    const mount=scene||document.body;
    if(books.nav.parentNode!==mount)mount.append(books.nav);
    related();
  }
  const prior=render;
  render=function(...args){
    const result=prior.apply(this,args);
    refresh();
    return result;
  };
  addEventListener('dashboard:profile-changed',refreshName);
  addEventListener('dashboard:data-applied',refreshName);
  function refreshName(){name.title=name.textContent=DashboardProfile.displayName()||'Profile';refreshGreeting()}
  refresh();
})();
