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
