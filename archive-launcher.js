/* Keep archive views attached to their page while presenting them from one launcher. */
(function () {
  'use strict';
  const notes = document.querySelector('.sticky-launcher');
  const content = document.getElementById('content');
  if (!notes || !content) return;

  const launcher = document.createElement('button');
  launcher.type = 'button';
  launcher.className = 'archive-launcher';
  launcher.title = 'Archive';
  launcher.setAttribute('aria-label', 'Archive');
  launcher.innerHTML = '<img src="./assets/keepsake-archive.png" alt="" aria-hidden="true">';
  notes.before(launcher);

  const dialog = document.createElement('dialog');
  dialog.className = 'archive-dialog';
  dialog.setAttribute('aria-label', 'Archive');
  const heading = document.createElement('div');
  heading.className = 'archive-dialog-heading';
  heading.innerHTML = '<h2>Archive</h2>';
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = 'Close';
  close.onclick = () => dialog.close();
  heading.append(close);
  const body = document.createElement('div');
  body.className = 'archive-dialog-body';
  dialog.append(heading, body);
  document.body.append(dialog);

  let currentPage = '';
  let archiveNodes = [];
  let scheduled = false;
  const archivePages = new Set([
    'Projects', 'Quick notes', 'Brain Dump', 'Journal', 'Blog',
    'Habit Tracker', 'Chores', 'Recipes', 'Collections',
    'Packing Checklist', 'Daily priorities', 'Finances'
  ]);
  function isArchiveView(node) {
    if (node.matches('.finance-extra-card')) return false;
    if (node.matches('.glow-project-archive,.project-archive,.rose-archive,.hg-archive,.joy-archive')) return true;
    const first = node.querySelector(':scope > summary, :scope > h2, :scope > .cardhead > h2');
    return first && /^(?:Archived?\b|Completed archive\b|Finance archive\b)/i.test(first.textContent.trim());
  }
  function findViews() {
    const candidates = [...content.querySelectorAll('details, section')].filter(isArchiveView);
    return candidates.filter(node => !candidates.some(parent => parent !== node && parent.contains(node)));
  }
  function returnViews() {
    for (const node of archiveNodes) {
      node.querySelectorAll('details.mr-menu[open]').forEach(menu => { menu.open = false; });
      if (node._archivePlaceholder?.isConnected) node._archivePlaceholder.replaceWith(node);
      node.hidden = true;
      node._archivePlaceholder = null;
    }
    archiveNodes = [];
  }
  function sync() {
    scheduled = false;
    const pageName = document.body.dataset.glowPage || window.page || '';
    if (pageName !== currentPage) {
      if (dialog.open) dialog.close();
      returnViews();
      body.replaceChildren();
      currentPage = pageName;
    }
    const views = archivePages.has(pageName) ? findViews() : [];
    launcher.hidden = pageName !== 'Finances' && !views.length && !archiveNodes.length;
    if (pageName === 'Finances') {
      content.querySelectorAll('.finance-footer a,.finance-footer button').forEach(link => {
        if (link.textContent.trim() === 'Archive') link.hidden = true;
      });
    }
    if (!dialog.open) {
      views.forEach(node => { node.hidden = true; });
      return;
    }
    // A page render replaces its archive nodes. Pick up the new nodes without
    // changing any record actions or their event listeners.
    if (views.length) {
      returnViews();
      body.replaceChildren();
      for (const node of views) {
        const placeholder = document.createComment('Archive view');
        node.before(placeholder);
        node._archivePlaceholder = placeholder;
        node.hidden = false;
        if (node.tagName === 'DETAILS') node.open = true;
        body.append(node);
      }
      archiveNodes = views;
    }
  }
  function queueSync() {
    if (!scheduled) {
      scheduled = true;
      requestAnimationFrame(sync);
    }
  }
  launcher.onclick = () => {
    if (currentPage === 'Finances') {
      window.dashboardOpenFinanceArchive?.();
      return;
    }
    dialog.showModal();
    sync();
  };
  dialog.addEventListener('close', () => { returnViews(); body.replaceChildren(); queueSync(); });
  new MutationObserver(queueSync).observe(content, { childList: true, subtree: true });
  queueSync();
})();
