import axios from 'axios';

const STORAGE_KEY = 'crm_db_target';

/** common = website DB (DB_*); mobile = mobile DB (MOBILE_DB_* via /__crm_mobile). */
export function getCrmDbTarget() {
  const v = String(localStorage.getItem(STORAGE_KEY) || 'common').toLowerCase();
  return v === 'mobile' || v === 'separate' ? 'mobile' : 'common';
}

function stripSlash(url) {
  return String(url || '').replace(/\/$/, '');
}

/**
 * Resolve API origin for CRM.
 * Mobile DB uses same host + `/__crm_mobile` (website proxies to mobile worker).
 * Optional VITE_MOBILE_API_URL overrides that path.
 */
export function getCrmApiBaseUrl(target = getCrmDbTarget()) {
  const common = stripSlash(
    import.meta.env.VITE_COMMON_API_URL ||
      import.meta.env.VITE_API_URL ||
      (import.meta.env.DEV ? 'http://localhost:5001' : '')
  );
  const mobileOverride = stripSlash(import.meta.env.VITE_MOBILE_API_URL || '');

  if (target === 'mobile') {
    if (mobileOverride) return mobileOverride;
    // Same API host; backend proxies to MOBILE_DB_* worker
    return common ? `${common}/__crm_mobile` : '/__crm_mobile';
  }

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
  return getCrmApiBaseUrl('mobile') !== getCrmApiBaseUrl('common');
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
  localStorage.removeItem('adminToken');
  delete axios.defaults.headers.common.Authorization;
  return mode;
}
