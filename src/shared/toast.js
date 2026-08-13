const STYLE_ID = 'grok-toolbox-shared-styles';
const TOAST_CLASS = 'grok-toolbox-toast';

export function createUi() {
  injectStyles();

  return Object.freeze({
    toast(message, { type = 'info', duration = 3200 } = {}) {
      document.querySelector(`.${TOAST_CLASS}`)?.remove();

      const toast = document.createElement('div');
      toast.className = `${TOAST_CLASS} is-${type}`;
      toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
      toast.textContent = message;
      document.body.append(toast);

      requestAnimationFrame(() => toast.classList.add('is-visible'));
      if (duration > 0) {
        window.setTimeout(() => toast.remove(), duration);
      }
    },
  });
}

function injectStyles() {
  if (document.getElementById(STYLE_ID)) return;

  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .${TOAST_CLASS} {
      position: fixed;
      left: 50%;
      bottom: 28px;
      z-index: 2147483646;
      max-width: min(680px, calc(100vw - 32px));
      padding: 10px 14px;
      border: 1px solid rgba(127,127,127,.25);
      border-radius: 12px;
      color: var(--color-fg-primary, #fff);
      background: var(--color-surface-l4, rgba(25,25,25,.96));
      box-shadow: 0 12px 36px rgba(0,0,0,.28);
      font: 500 13px/1.5 system-ui, sans-serif;
      opacity: 0;
      transform: translate(-50%, 8px);
      transition: opacity 140ms ease, transform 140ms ease;
      white-space: pre-wrap;
    }
    .${TOAST_CLASS}.is-visible {
      opacity: 1;
      transform: translate(-50%, 0);
    }
    .${TOAST_CLASS}.is-error { border-color: rgba(239,68,68,.55); }
    .${TOAST_CLASS}.is-success { border-color: rgba(34,197,94,.55); }
    .${TOAST_CLASS}.is-warning { border-color: rgba(245,158,11,.55); }
  `;
  document.documentElement.append(style);
}
