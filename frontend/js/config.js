/**
 * Centralized Frontend Configuration
 * Automatically uses localhost:5000 in local dev, and the Render backend URL in production.
 */
const PRODUCTION_BACKEND_URL = 'https://ipl-auction-0m8d.onrender.com/api/rooms';

const isLocal =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

export const BACKEND_URL = String(
  (typeof window !== 'undefined' && window.IPL_BACKEND_URL) ||
  (isLocal ? 'http://localhost:5000' : PRODUCTION_BACKEND_URL)
)
  .replace(/\/+$/, '')
  .replace(/\/api$/i, '');
