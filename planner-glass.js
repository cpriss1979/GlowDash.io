window.PlannerGlass = (() => {
  const paths={
    Do:"M9 5H5V22H19V5H15 M9 3H15V7H9Z M8 14L11 17L16 11",
    Schedule:"M3 5H21V21H3Z M3 10H21 M7 3V7 M17 3V7 M8 14H9 M13 14H14 M8 17H9 M13 17H14",
    Delegate:"M16 8A4 4 0 1 1 8 8A4 4 0 1 1 16 8 M5 21V19Q5 14 12 14T19 19V21Z M5 7Q0 10 5 13 M19 7Q24 10 19 13 M4 15L1 19 M20 15L23 19",
    Delete:"M3 6H21 M9 6V3H15V6 M6 6L7 21H17L18 6 M10 10V17 M14 10V17",
    Work:"M2 7H22V21H2Z M8 7V3H16V7 M2 12H22 M10 12V15H14V12",
    Church:"M12 1V7 M10 3H14 M7 21V11L12 6L17 11V21 M7 13L2 16V21H22V16L17 13 M10 21V17Q12 14 14 17V21 M12 11V12",
    Technology:"M4 4H20V16H4Z M4 16L1 20H23L20 16 M11 18H13",
    Home:"M2 11L12 2L22 11 M5 9V21H19V9 M10 21V14H14V21",
    Pinned:"M9 3H21L18 6V12L21 15H9L12 12V6Z M15 15V22",
    Unpinned:"M5 3H21V21H5Z M3 7H7 M3 12H7 M3 17H7 M11 8H17 M11 12H17",
    Archived:"M2 4H22V9H2Z M4 9V21H20V9 M10 13H14",
    Personal:"M16 7A4 4 0 1 1 8 7A4 4 0 1 1 16 7 M4 21Q4 14 12 14T20 21Z",
    Learning:"M2 8L12 3L22 8L12 13Z M6 11V17Q12 21 18 17V11 M22 8V16",
    Uncategorized:"M2 5H10L13 8H22V20H2Z"
  };
  function decorate(el,i,name){
    el.classList.add("pl-glass","pl-tone"+i);
    const icon=document.createElementNS("http://www.w3.org/2000/svg","svg");
    icon.setAttribute("viewBox","0 0 24 24");icon.setAttribute("aria-hidden","true");
    icon.innerHTML='<path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" d="'+paths[name]+'"/>';
    el.prepend(icon);
  }
  const menus="details:is(.household-chore-row>details,.glow-overflow,.mr-menu,.bre-task-menu,.finance-add-menu,.cf-row-menu,.cf-add-menu,.gh-menu,.wb-balance-menu,.app-nav-group,.cf-month-picker,.cf-nav-menu,.finance-scope-menu)";
  function close(except){
    for(const d of document.querySelectorAll(menus+"[open]"))if(!d.contains(except))d.open=false;
  }
  document.addEventListener("pointerdown",e=>close(e.target),true);
  document.addEventListener("focusin",e=>{
    if(e.target.matches("select,input[type=date],input[type=month],input[type=time]")||e.target.closest(".coastal-calendar"))close(e.target);
  });
  document.addEventListener("keydown",e=>{if(e.key==="Escape"){const current=e.target.closest(menus);close(null);current?.querySelector("summary")?.focus()}},true);
  document.addEventListener("click",e=>{
    const d=e.target.closest(menus);
    if(d&&!d.matches(".cf-month-picker")&&e.target.closest("button,a")&&!e.target.closest("summary"))d.open=false;
  });
  document.addEventListener("toggle",e=>{
    const d=e.target;
    if(!d.matches(menus)||!d.open||!d.isConnected)return;
    close(d);
    position(d);
  },true);
  function position(d){
    const box=d.querySelector(":scope>.mr-menu-items,:scope>.finance-add-options,:scope>.pl-actions,:scope>.cf-row-menu-items,:scope.gh-menu>div");

    if(!box)return;
    const r=d.querySelector("summary").getBoundingClientRect();
    box.style.setProperty("position","fixed","important");
    box.style.setProperty("inset","auto","important");
    const bottom=innerHeight-(innerWidth<=760?135:82);
    box.style.setProperty("max-width","calc(100vw - 16px)","important");
    box.style.setProperty("max-height",Math.max(80,bottom-16)+"px","important");
    box.style.setProperty("overflow","auto","important");
    const h=box.offsetHeight,w=box.offsetWidth;
    box.style.setProperty("left",Math.max(6,Math.min(innerWidth-w-8,r.right-w))+"px","important");
    box.style.setProperty("top",Math.max(6,Math.min(bottom-h-6,r.bottom+h<bottom?r.bottom:r.top-h-8))+"px","important");
  }
  addEventListener("resize",()=>close(null));
  document.addEventListener("scroll",e=>{if(!e.target.closest?.(menus))document.querySelectorAll(menus+"[open]").forEach(position)},true);
  return {decorate,close};
})();
