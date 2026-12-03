let toastContainer = null;

function ensureContainer() {
  if (typeof document === 'undefined') {
    return null;
  }
  if (toastContainer && document.body.contains(toastContainer)) {
    return toastContainer;
  }
  const el = document.createElement('div');
  el.style.cssText =
    'position:fixed;top:18px;left:50%;transform:translateX(-50%);z-index:9999;display:flex;flex-direction:column;gap:8px;pointer-events:none;max-width:92vw;';
  document.body.appendChild(el);
  toastContainer = el;
  return el;
}

function showToast(type, message) {
  const container = ensureContainer();
  if (!container || !message) {
    return;
  }

  const isError = type === 'error';
  const toast = document.createElement('div');
  toast.textContent = String(message);
  toast.style.cssText = [
    'padding:10px 16px',
    'border-radius:8px',
    'font-size:13.5px',
    'line-height:1.4',
    'box-shadow:0 8px 24px rgba(0,0,0,0.16)',
    'transition:opacity 0.2s ease, transform 0.2s ease',
    'opacity:0',
    'transform:translateY(-8px)',
    'pointer-events:auto',
    'word-break:break-word',
    isError
      ? 'background:#fef0f0;color:#c45656;border:1px solid #fab6b6'
      : 'background:#f0f9eb;color:#529b2e;border:1px solid #b3e19d'
  ].join(';');

  container.appendChild(toast);
  requestAnimationFrame(() => {
    toast.style.opacity = '1';
    toast.style.transform = 'translateY(0)';
  });

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(-8px)';
    setTimeout(() => toast.remove(), 220);
  }, 2600);
}

export function errorMsg(msg) {
  showToast('error', msg);
}

export function successMsg(msg) {
  showToast('success', msg);
}
