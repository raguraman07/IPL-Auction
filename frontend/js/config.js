/**
 * Centralized Frontend Configuration
 * Automatically uses localhost:5000 in local dev, and your Render backend URL in production.
 * Update PRODUCTION_BACKEND_URL after deploying to Render.
 */
const PRODUCTION_BACKEND_URL = 'https://YOUR-RENDER-BACKEND.onrender.com';

const isLocal =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

export const BACKEND_URL =
  (typeof window !== 'undefined' && window.IPL_BACKEND_URL) ||
  (isLocal ? 'http://localhost:5000' : PRODUCTION_BACKEND_URL);
