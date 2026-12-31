// Group existing routes without changing their records or bookmark names.
(() => {
  const destinations = [
    ['My Sanctuary','Overview'], ['Calendar','Calendar'], ['Finance','Finances'], ['Bible','Bible'],
    ['Tasks & Projects','Daily priorities','Projects'], ['Journal','Journal'], ['My Glow','Blog'],
    ['Brain Dump','Brain Dump'], ['Habit Tracker','Habit Tracker'], ['Chores','Chores'],
    ['Recipes, Grocery List & Meal Planner','Recipes','Shopping List','Meal Planner'],
    ['Wishes & Gifts','Wish List','Gift Planner'], ['Exercise','Exercise'],
    ['Bookmarks & Links','Bookmarks'], ['Badges','Badges'],
    ['Focus & Unwind','Focus timer','Time for You','Games'], ['Packing Checklist','Packing Checklist'],
    ['Collections','Collections'], ['Themes'], ['Settings','Sharing']
  ];
  const labels = {'Daily priorities':'Tasks','Shopping List':'Grocery List','Time for You':'Little Joys','Focus timer':'Focus & Unwind'};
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
    {id:'personal',label:'Personal',cover:null,groups:['Journal','Brain Dump','Habit Tracker','Exercise','Bookmarks & Links','Collections']},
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
    const nativePopover=typeof menu.showPopover==='function'&&typeof menu.hidePopover==='function';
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
      showBooks();
      menu.hidden=false;
      menu.dataset.open='true';
      opened=true;
      trigger.setAttribute('aria-expanded','true');
      if(nativePopover)menu.showPopover();
      place();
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
      else if(label==='Settings') DashboardMobileUI.openSettings();
      else visit(route);
    };
    const menuHeader=(title,back)=>{
      const header=document.createElement('header');
      header.className='book-menu-header';
      if(back){
        const backButton=button('Back',back);
        backButton.setAttribute('aria-label','Back to books');
        header.append(backButton);
      }
      const heading=document.createElement('h2');heading.textContent=title;
      const closeButton=button('×',()=>close(true));closeButton.setAttribute('aria-label','Close navigation');
      header.append(heading,closeButton);return header;
    };
    function showBooks(focusId){
      const grid=document.createElement('div');grid.className='book-navigation-grid';
      for(const [index,category] of categories.entries()){
        const card=button('',()=>{
          const groups=category.groups.map(groupFor);
          if(groups.length===1&&groups[0].length===2)destination(groups[0][0],groups[0][1]);
          else showGroup(category);
        });
        card.className='navigation-book';
        card.dataset.book=category.id;
        card.setAttribute('aria-label',category.label);
        card.style.setProperty('--book-order',index);
        if(active(routesFor(category)))card.setAttribute('aria-current','page');
        if(category.cover){
          const cover=document.createElement('img');
          cover.src=asset(category.cover);cover.alt='';cover.draggable=false;
          // The accessible label also remains visible if an image cannot load.
          cover.onerror=()=>{cover.remove();card.classList.add('book-cover-missing');};
          card.append(cover);
        }else card.classList.add('book-cover-missing');
        const label=document.createElement('span');label.textContent=category.label;
        card.append(label);grid.append(card);
      }
      menu.replaceChildren(menuHeader('Navigation'),grid);
      menu.dataset.view='books';
      if(focusId)grid.querySelector('[data-book="'+focusId+'"]')?.focus();
      if(opened)place();
    }
    function showGroup(category){
      const links=document.createElement('div');links.className='book-destination-list';
      for(const label of category.groups){
        const [groupLabel,...routes]=groupFor(label);
        if(routes.length<=1){
          const link=button(groupLabel,()=>destination(groupLabel,routes[0]));
          if(active(routes))link.setAttribute('aria-current','page');
          links.append(link);
        }else{
          const group=document.createElement('section');
          const heading=document.createElement('h3');heading.textContent=groupLabel;group.append(heading);
          for(const route of routes){
            const link=button(labels[route]||route,()=>destination(groupLabel,route));
            if(route===page)link.setAttribute('aria-current','page');
            group.append(link);
          }
          links.append(group);
        }
      }
      menu.replaceChildren(menuHeader(category.label,()=>showBooks(category.id)),links);
      menu.dataset.view='destinations';
      place();
      links.querySelector('[aria-current],button')?.focus();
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
