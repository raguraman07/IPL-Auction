/**
 * Progressive Web App helper (Android Chrome Install + Service Worker + Offline Banner).
 */

let deferredInstallPrompt = null;

export function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./service-worker.js').catch((err) => {
      console.warn('[PWA] Service worker registration failed:', err);
    });
  });
}

export function initInstallPrompt(buttonEl) {
  if (!buttonEl) return;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    buttonEl.classList.remove('hidden');
  });

  buttonEl.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    buttonEl.disabled = true;
    try {
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
    } finally {
      deferredInstallPrompt = null;
      buttonEl.classList.add('hidden');
      buttonEl.disabled = false;
    }
  });

  window.addEventListener('appinstalled', () => {
    buttonEl.classList.add('hidden');
  });
}

/**
 * Show / hide a clear sticky Offline / Reconnecting banner.
 * Also marks `document.body.dataset.offline` so bidding can guard against offline taps.
 */
export function setOfflineBanner(isOnline, message = 'Connection lost. Reconnecting to live auction...') {
  document.body.dataset.offline = isOnline ? '0' : '1';
  let banner = document.getElementById('offline-banner');
  if (isOnline) {
    if (banner) banner.remove();
    return;
  }
  if (!banner) {
    banner = document.createElement('div');
    banner.id = 'offline-banner';
    banner.className = 'offline-banner';
    banner.setAttribute('role', 'status');
    const topbar = document.getElementById('app-topbar');
    if (topbar && topbar.nextSibling) {
      topbar.parentNode.insertBefore(banner, topbar.nextSibling);
    } else {
      document.body.prepend(banner);
    }
  }
  banner.textContent = message;
}

export function initNetworkListeners() {
  window.addEventListener('offline', () => setOfflineBanner(false));
  window.addEventListener('online', () => setOfflineBanner(true));
  if (!navigator.onLine) {
    setOfflineBanner(false);
  }
}

registerServiceWorker();
initNetworkListeners();
