/**
 * Online / Offline Reconnecting Banner Helper (Pure Web — no PWA / no Service Worker).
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
  if (!navigator.onLine) setOfflineBanner(false);
}

initNetworkListeners();
