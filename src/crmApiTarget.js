import axios from 'axios';

const STORAGE_KEY = 'crm_db_target';

/** common = website API (DB_*); mobile = mobile API process (port MOBILE_PORT). */
export function getCrmDbTarget() {
  const v = String(localStorage.getItem(STORAGE_KEY) || 'common').toLowerCase();
  return v === 'mobile' || v === 'separate' ? 'mobile' : 'common';
}

function stripSlash(url) {
  return String(url || '').replace(/\/$/, '');
}

/**
 * Resolve API origin for CRM.
 * Dev defaults: common → :5001, mobile → :5002 (never silently collapse mobile→common).
 */
export function getCrmApiBaseUrl(target = getCrmDbTarget()) {
  const common = stripSlash(
    import.meta.env.VITE_COMMON_API_URL ||
      import.meta.env.VITE_API_URL ||
      (import.meta.env.DEV ? 'http://localhost:5001' : '')
  );
  const mobileExplicit = stripSlash(import.meta.env.VITE_MOBILE_API_URL || '');
  const mobile = mobileExplicit || (import.meta.env.DEV ? 'http://localhost:5002' : '');

  if (target === 'mobile') {
    if (mobile) return mobile;
    // Production without a distinct mobile API URL — cannot truly switch.
    return common;
  }

  // Dev with no explicit common URL: empty baseURL uses Vite /api proxy.
  if (
    import.meta.env.DEV &&
    !import.meta.env.VITE_API_URL &&
    !import.meta.env.VITE_COMMON_API_URL
  ) {
    return '';
  }
  return common;
}

export function hasDistinctMobileApiUrl() {
  const common = getCrmApiBaseUrl('common');
  const mobile = getCrmApiBaseUrl('mobile');
  return Boolean(mobile) && mobile !== common;
}

export function applyCrmApiTarget(target = getCrmDbTarget()) {
  const mode = target === 'mobile' ? 'mobile' : 'common';
  localStorage.setItem(STORAGE_KEY, mode);
  const base = getCrmApiBaseUrl(mode);
  axios.defaults.baseURL = base;
  if (import.meta.env.DEV) {
    console.info(`[CRM API] target=${mode} baseURL=${base || '(vite proxy)'}`);
  }
  return mode;
}

export function setCrmDbTarget(target) {
  const mode = applyCrmApiTarget(target);
  // Different DB → different admin users; force re-login
  localStorage.removeItem('adminToken');
  delete axios.defaults.headers.common.Authorization;
  return mode;
}
