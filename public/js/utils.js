import { resolvePlayerImage, DEFAULT_PLAYER_ASSET } from './assets.js';

/**
 * Shared utility helpers: formatting, escaping, CSV/Excel export, toasts.
 */

export const DEFAULT_PLAYER_IMG = DEFAULT_PLAYER_ASSET;

export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function formatINR(amount) {
  const value = Number(amount) || 0;
  if (value >= 10000000) {
    const cr = value / 10000000;
    return `₹${Number.isInteger(cr) ? cr : cr.toFixed(2).replace(/\.00$/, '')} Cr`;
  }
  if (value >= 100000) {
    const lk = value / 100000;
    return `₹${Number.isInteger(lk) ? lk : lk.toFixed(2).replace(/\.00$/, '')} L`;
  }
  return `₹${value.toLocaleString('en-IN')}`;
}

export function formatTime(timestamp) {
  if (!timestamp) return '—';
  const d = new Date(Number(timestamp));
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function formatDateTime(timestamp) {
  if (!timestamp) return '—';
  const d = new Date(Number(timestamp));
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function isOverseas(player) {
  const nat = String(player?.nationality || '').trim().toLowerCase();
  return nat !== '' && nat !== 'india' && nat !== 'indian';
}

export function getPlayerPhoto(player) {
  return resolvePlayerImage(player);
}

export function sanitizeId(raw) {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
}

export function showToast(message, type = 'info', duration = 4200) {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    document.body.appendChild(container);
  }
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  const icon =
    type === 'success' ? '✓' : type === 'error' ? '✕' : type === 'warning' ? '!' : 'i';
  el.innerHTML = `<span style="font-weight:800;min-width:16px;">${icon}</span><span>${escapeHtml(message)}</span>`;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(8px)';
    el.style.transition = 'all 0.2s ease';
    setTimeout(() => el.remove(), 220);
  }, duration);
}

export function parseCSV(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && next === '\n') i++;
      row.push(cell.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length || row.length) {
    row.push(cell.trim());
    if (row.some((c) => c !== '')) rows.push(row);
  }
  if (!rows.length) return [];

  const headers = rows[0].map((h) => h.trim().toLowerCase());
  return rows.slice(1).map((r) => {
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = r[idx] ?? '';
    });
    return obj;
  });
}

export function downloadCSV(filename, headers, rows) {
  const escapeCell = (val) => {
    const s = String(val ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replaceAll('"', '""')}"`;
    }
    return s;
  };
  const csv = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => r.map(escapeCell).join(',')),
  ].join('\r\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportToExcel(filename, sheets) {
  if (window.XLSX && typeof window.XLSX.utils?.book_new === 'function') {
    const wb = window.XLSX.utils.book_new();
    for (const sheet of sheets) {
      const ws = window.XLSX.utils.json_to_sheet(sheet.rows);
      window.XLSX.utils.book_append_sheet(wb, ws, sheet.name.slice(0, 31));
    }
    window.XLSX.writeFile(wb, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
    return { format: 'xlsx' };
  }
  const first = sheets[0];
  if (first && first.rows.length) {
    const headers = Object.keys(first.rows[0]);
    downloadCSV(
      filename.replace(/\.xlsx$/i, '') + '.csv',
      headers,
      first.rows.map((r) => headers.map((h) => r[h]))
    );
  }
  return { format: 'csv' };
}

export function friendlyError(err) {
  const raw = String(err?.message || err || 'Unexpected error occurred.');
  const code = String(err?.code || '');
  if (code.includes('invalid-email')) {
    return 'Please enter a valid email address.';
  }
  if (code.includes('user-disabled')) {
    return 'This account has been disabled in Firebase Authentication. Contact the administrator.';
  }
  if (code.includes('wrong-password')) {
    return 'Incorrect password. Please try again.';
  }
  if (code.includes('user-not-found')) {
    return 'No Firebase Authentication account was found for this email address.';
  }
  if (code.includes('invalid-credential')) {
    return 'Invalid email or password. Verify this account exists in Firebase Console → Authentication → Users.';
  }
  if (code.includes('permission-denied') || raw.toUpperCase().includes('PERMISSION_DENIED')) {
    return 'Action rejected by Firebase Security Rules. Check your role, purse, bid increment, and timer.';
  }
  if (code.includes('too-many-requests')) {
    return 'Too many failed attempts. Please wait a moment and try again.';
  }
  if (code.includes('network-request-failed')) {
    return 'Network error. Please check your internet connection.';
  }
  return raw.replace(/^Firebase:\s*/i, '').trim();
}
