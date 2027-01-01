// A close affordance delegates to the dialog's own cancellation path. Leave
// confirmation-only dialogs and their return values under their owner's control.
(() => {
  function prepare(dialog) {
    if (!dialog.open || dialog.querySelector('.gd-dismiss,.wb-popup-close,[aria-label^="Close"]')) return;
    const buttons = [...dialog.querySelectorAll('button')];
    if (buttons.some(b => /^(close|done|×|✕)$/i.test(b.textContent.trim()))) return;
    const cancel = buttons.find(b => /^cancel$/i.test(b.textContent.trim()));
    if (!cancel || cancel.disabled || cancel.hidden) return;
    const close = document.createElement('button');
    close.className = 'gd-dismiss';
    close.type = 'button';
    close.textContent = '×';
    close.setAttribute('aria-label','Close dialog');
    close.onclick = () => cancel.click();
    dialog.prepend(close);
  }
  document.addEventListener('toggle', e => {
    if (e.target instanceof HTMLDialogElement && e.target.open) {
      PlannerGlass.close(null);
      prepare(e.target);
    }
  },true);
})();

/* Decorate each real native dialog at opening time, including dynamically
   created Finance forms, profile, notes, archive, themes and confirmations.
   No dialog children or form handlers are replaced. */
(() => {
  function decorate(dialog) {
    if (!(dialog instanceof HTMLDialogElement)) return;
    if (!dialog.open) {
      dialog.removeAttribute('data-berry-popup');
      dialog.style.removeProperty('--berry-content-width');
      return;
    }
    if (dialog.hasAttribute('data-berry-popup')) return;
    const width = dialog.getBoundingClientRect().width;
    if (width > 0) dialog.style.setProperty('--berry-content-width',Math.ceil(width)+'px');
    dialog.setAttribute('data-berry-popup','');
  }
  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'attributes') decorate(record.target);
      for (const node of record.addedNodes) {
        if (!(node instanceof Element)) continue;
        if (node.matches('dialog[open]')) decorate(node);
        node.querySelectorAll('dialog[open]').forEach(decorate);
      }
    }
  });
  observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open']});
  document.querySelectorAll('dialog[open]').forEach(decorate);
  document.addEventListener('toggle',event => decorate(event.target),true);
})();

/* Settings shortcuts invoke the original implementations, not new state. */
(() => {
  function settingsLinks() {
    const dialog=document.getElementById('appSettings');
    const content=document.getElementById('appSettingsContent');
    if(!dialog?.open||!content||content.querySelector('.berry-settings-links'))return;
    const links=document.createElement('div');links.className='berry-settings-links';
    const add=(label,action)=>{
      const b=document.createElement('button');b.type='button';b.textContent=label;
      b.onclick=()=>{dialog.close();requestAnimationFrame(action)};
      links.append(b);
    };
    add('Appearance',()=>window.DashboardThemes?.open());
    add('Edit Layout',()=>{
      if(document.body.dataset.glowPage!=='Overview'&&typeof go==='function')go('Overview');
      requestAnimationFrame(()=>[...document.querySelectorAll('.gh-menu button')].find(b=>b.textContent.trim()==='Edit Layout')?.click());
    });
    add('Profile',()=>window.DashboardProfile?.open());
    content.prepend(links);
  }
  document.addEventListener('toggle',event=>{if(event.target.id==='appSettings')settingsLinks()},true);
})();
