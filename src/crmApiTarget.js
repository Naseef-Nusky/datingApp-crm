import axios from 'axios';

const STORAGE_KEY = 'crm_db_target';

/** common = website DB (port 5001); mobile = mobile backend DB (port 5002). */
export function getCrmDbTarget() {
  const v = String(localStorage.getItem(STORAGE_KEY) || 'common').toLowerCase();
  return v === 'mobile' || v === 'separate' ? 'mobile' : 'common';
}

export function getCrmApiBaseUrl(target = getCrmDbTarget()) {
  const common =
    import.meta.env.VITE_COMMON_API_URL ||
    import.meta.env.VITE_API_URL ||
    (import.meta.env.DEV ? 'http://localhost:5001' : '');
  const mobile =
    import.meta.env.VITE_MOBILE_API_URL ||
    (import.meta.env.DEV ? 'http://localhost:5002' : common);

  if (target === 'mobile') {
    return String(mobile || common).replace(/\/$/, '');
  }

  // Dev: empty baseURL keeps Vite /api proxy → VITE_DEV_PROXY_API (5001)
  if (import.meta.env.DEV && !import.meta.env.VITE_API_URL && !import.meta.env.VITE_COMMON_API_URL) {
    return '';
  }
  return String(common || '').replace(/\/$/, '');
}

export function applyCrmApiTarget(target = getCrmDbTarget()) {
  const mode = target === 'mobile' ? 'mobile' : 'common';
  localStorage.setItem(STORAGE_KEY, mode);
  axios.defaults.baseURL = getCrmApiBaseUrl(mode);
  return mode;
}

export function setCrmDbTarget(target) {
  const mode = applyCrmApiTarget(target);
  // Different DB → different admin users; force re-login
  localStorage.removeItem('adminToken');
  return mode;
}
