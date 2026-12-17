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

function isLocalHostUrl(url) {
  return /localhost|127\.0\.0\.1/i.test(String(url || ''));
}

/**
 * Resolve API origin for CRM.
 * Mobile DB uses same host + `/__crm_mobile` (website proxies to mobile worker).
 * In DEV against local API, prefer relative paths so the Vite proxy handles CORS.
 */
export function getCrmApiBaseUrl(target = getCrmDbTarget()) {
  const configuredCommon = stripSlash(
    import.meta.env.VITE_COMMON_API_URL || import.meta.env.VITE_API_URL || ''
  );
  const mobileOverride = stripSlash(import.meta.env.VITE_MOBILE_API_URL || '');

  if (target === 'mobile') {
    if (mobileOverride) return mobileOverride;
    if (import.meta.env.DEV && (!configuredCommon || isLocalHostUrl(configuredCommon))) {
      return '/__crm_mobile';
    }
    return configuredCommon ? `${configuredCommon}/__crm_mobile` : '/__crm_mobile';
  }

  if (import.meta.env.DEV && (!configuredCommon || isLocalHostUrl(configuredCommon))) {
    return '';
  }
  return configuredCommon;
}

/** Common API base used to wake/probe the mobile worker (never the /__crm_mobile path). */
function getCommonApiBaseUrl() {
  const configuredCommon = stripSlash(
    import.meta.env.VITE_COMMON_API_URL || import.meta.env.VITE_API_URL || ''
  );
  if (import.meta.env.DEV && (!configuredCommon || isLocalHostUrl(configuredCommon))) {
    return '';
  }
  return configuredCommon;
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

/**
 * Ask website process whether the MOBILE_PORT worker is up.
 * This is the right production check for RN mode=separate (does not need /__crm_mobile nginx).
 */
async function fetchJson(url, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal, cache: 'no-store' });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
  } finally {
    clearTimeout(timer);
  }
}

export async function wakeMobileDbWorker(timeoutMs = 25000) {
  const common = getCommonApiBaseUrl();
  const url = `${common}/api/health/mobile-worker`;
  try {
    const res = await fetchJson(url, timeoutMs);
    if (res.status === 200 && res.data?.mobileWorker === 'up') return true;
    // One retry — cold start / ensureMobileWorker can take a few seconds
    if (res.status === 503 || res.data?.mobileWorker === 'down') {
      await new Promise((r) => setTimeout(r, 2000));
      const res2 = await fetchJson(url, timeoutMs);
      return res2.status === 200 && res2.data?.mobileWorker === 'up';
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * True when CRM can talk to the mobile DB API (/__crm_mobile or VITE_MOBILE_API_URL).
 * Needs nginx to forward /__crm_mobile to the website Node process.
 */
export async function isMobileDbApiReachable(timeoutMs = 25000) {
  const base = getCrmApiBaseUrl('mobile');
  const common = getCrmApiBaseUrl('common');
  if (!base || base === common) return false;

  await wakeMobileDbWorker(timeoutMs);

  try {
    const res = await fetchJson(`${base}/api/health`, timeoutMs);
    if (res.status !== 200 || res.data?.status !== 'ok') return false;
    if (res.data?.role && res.data.role !== 'mobile') return false;
    return true;
  } catch {
    return false;
  }
}

/**
 * Apply the saved CRM DB target on boot and try to reach the mobile worker.
 * Keep the saved choice even if the worker is still starting.
 */
export async function ensureCrmApiTargetHealthy() {
  applyCrmApiTarget();
  if (getCrmDbTarget() !== 'mobile') return 'common';

  const ok = await isMobileDbApiReachable(25000);
  if (ok) return 'mobile';

  // Keep the saved CRM DB choice. Falling back here made a saved mobile switch look like it never applied.
  console.warn('[CRM API] mobile DB selected but worker is not reachable yet');
  return 'mobile';
}
