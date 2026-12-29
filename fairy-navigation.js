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
  function populate(menu) {
    const list=document.createElement('div');
    list.className='fairy-links';
    for(const [label,...routes] of destinations){
      const link=button(label,()=>{
        menu.hidePopover();
        if(label==='Themes') DashboardThemes.open();
        else if(label==='Settings') DashboardMobileUI.openSettings();
        else visit(routes[0]);
      });
      if(routes.includes(page)) link.setAttribute('aria-current','page');
      list.append(link);
    }
    menu.replaceChildren(list);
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
  window.FairyNavigation={populate};
  // Some older renderers use the original nodes as mounts for route metadata.
  const old=document.querySelector('body>aside');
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
  // Coordinates follow the approved master image scaled to 300 x 297.
  const mask=document.createElementNS('http://www.w3.org/2000/svg','svg');
  mask.setAttribute('width','0');
  mask.setAttribute('height','0');
  mask.style.position='absolute';
  mask.innerHTML=`<defs><clipPath id="fairy-fabric" clipPathUnits="objectBoundingBox">
      <path transform="scale(.003333333 .003367003)" d="M10 0H95L110 66 90 102 79 145 58 166 0 155Z
               M189 81L221 0H300V150L226 165 213 124 219 102 254 97 259 75 236 60 216 86 197 96Z
               M0 192L68 201 89 209 118 177 143 131 133 118 150 112 157 126 156 145 166 152 167 124 175 116 194 121 200 145 209 141 213 124 224 183 280 213 300 297H0Z
               M156 169L166 161 188 182 202 190 210 204 188 201 169 187Z" clip-rule="evenodd"/>
      <path transform="scale(.003333333 .003367003)" d="M132 67Q125 86 109 101T104 132Q107 147 93 162T87 199L89 199Q79 178 95 163T106 132Q99 116 111 102T135 66Z"/>
  </clipPath></defs>`;
  document.body.append(mask);
  const fairy=GlowHome.homeFairy();
  fairy.classList.add('fairy-global');
  document.body.append(profile,fairy);
  document.body.classList.add('fairy-shell');
  function refresh(){
    refreshName();
    const menu=fairy.querySelector('.gh-fairy-nav');
    if(menu.matches(':popover-open'))menu.hidePopover();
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
