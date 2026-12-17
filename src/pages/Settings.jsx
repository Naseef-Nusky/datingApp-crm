import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { FaSave, FaCog, FaShieldAlt, FaBell, FaTags, FaDatabase } from 'react-icons/fa';
import {
  getCrmDbTarget,
  setCrmDbTarget,
  isMobileDbApiReachable,
  wakeMobileDbWorker,
} from '../crmApiTarget.js';
import { useAuth } from '../context/AuthContext';

const DEFAULT_PACKS = [
  { plan: 'basic', creditsLabel: '150 Credits/Mo', wasPrice: '', price: '18.75', perDay: '0.63', save: '' },
  { plan: 'premium', creditsLabel: '600 Credits/Mo', wasPrice: '', price: '126.00', perDay: '4.00', save: '' },
  { plan: 'vip', creditsLabel: '1500 Credits/Mo', wasPrice: '', price: '285.00', perDay: '9.10', save: '' },
];

function perDayForPack(pack) {
  if (pack?.perDay) return String(pack.perDay);
  const fallback = DEFAULT_PACKS.find(
    (item) => item.plan === pack?.plan && String(item.price) === String(pack?.price)
  );
  if (fallback?.perDay) return fallback.perDay;
  const price = Number(String(pack?.price ?? '').replace(/[^0-9.]/g, ''));
  if (Number.isFinite(price) && price > 0) return (price / 30).toFixed(2);
  return '';
}

const DEFAULT_REFILL_PACKS = [
  { id: 'p20', credits: 20, price: 12, saveLabel: '', offPercent: 25, offLabel: '25% OFF', wasPrice: '16.00', badge: '', imageUrl: '' },
  { id: 'p60', credits: 60, price: 33, saveLabel: '', offPercent: 25, offLabel: '25% OFF', wasPrice: '44.00', badge: '', imageUrl: '' },
  { id: 'p175', credits: 175, price: 86, saveLabel: '', offPercent: 25, offLabel: '25% OFF', wasPrice: '114.67', badge: 'POPULAR', imageUrl: '' },
  { id: 'p420', credits: 420, price: 194, saveLabel: '', offPercent: 25, offLabel: '25% OFF', wasPrice: '258.67', badge: '', imageUrl: '' },
  { id: 'p1000', credits: 1000, price: 425, saveLabel: '', offPercent: 25, offLabel: '25% OFF', wasPrice: '566.67', badge: 'BEST VALUE', imageUrl: '' },
];

function getSavePercent(wasPrice, price) {
  const was = parseFloat(String(wasPrice).replace(/[^0-9.]/g, '')) || 0;
  const p = parseFloat(String(price).replace(/[^0-9.]/g, '')) || 0;
  if (was <= 0 || p >= was) return 0;
  return Math.round(((was - p) / was) * 100);
}

function money2(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100) / 100;
}

function parseOffPercent(pack) {
  if (pack?.offPercent !== '' && pack?.offPercent != null && Number.isFinite(Number(pack.offPercent))) {
    return Math.max(0, Math.min(99, Number(pack.offPercent)));
  }
  const match = String(pack?.offLabel || pack?.saveLabel || '').match(/(\d+(?:\.\d+)?)\s*%/);
  if (!match) return 0;
  return Math.max(0, Math.min(99, Number(match[1])));
}

function calcWasPrice(price, offPercent) {
  const selling = money2(price);
  const off = Number(offPercent) || 0;
  if (selling <= 0 || off <= 0 || off >= 100) return '';
  return money2(selling / (1 - off / 100)).toFixed(2);
}

function normalizeRefillPackOffer(pack = {}) {
  const price = money2(pack.price);
  let was = money2(pack.wasPrice);
  let off = parseOffPercent(pack);
  if (was > price && price > 0) {
    off = getSavePercent(was, price);
  } else if (off > 0 && price > 0) {
    was = money2(calcWasPrice(price, off));
  } else {
    was = 0;
    off = 0;
  }
  return {
    ...pack,
    price,
    wasPrice: was > price ? money2(was).toFixed(2) : '',
    offPercent: off > 0 ? off : '',
    offLabel: off > 0 ? `${off}% OFF` : '',
  };
}

function creditsDisplayValue(creditsLabel) {
  const str = String(creditsLabel ?? '').trim();
  const num = str.replace(/^(\d+).*$/, '$1');
  return num || '';
}

function creditsLabelForSave(value) {
  const str = String(value ?? '').trim();
  if (/^\d+$/.test(str)) return `${str} Credits/Mo`;
  return str || '';
}

const Settings = () => {
  const { logout } = useAuth();
  const [settings, setSettings] = useState({
    siteName: 'Vantage Dating',
    maintenanceMode: false,
    allowRegistrations: true,
    maxUploadSize: 10,
    enableNotifications: true,
    maintenanceMessage: '',
    chatMessage: 0,
    emailSendCredits: 0,
    mingleCredits: 0,
    voiceCallPerMinute: 0,
    videoCallPerMinute: 0,
    photoViewCredits: 15,
    videoViewCredits: 15,
    voiceMessageCredits: 10,
    vipCreditsRequired: 160,
    allowFreeUserChatSend: true,
    lockReceivedChatForFreeUsers: true,
    // Subscription modal (Upgrade modal)
    subscriptionModalTitle: 'Real chemistry starts with a conversation',
    subscriptionStep1Title: 'Get to know someone new or pick up where you left off with a monthly credit pack from Vantage Dating.',
    subscriptionStep2Title: 'Get to know each other better',
    subscriptionPacks: DEFAULT_PACKS,
    // Refill popup packs
    refillPacks: DEFAULT_REFILL_PACKS,
    creditsOfferEnabled: true,
    creditsOfferButtonText: '25%+ OFF CREDITS',
    creditsOfferShowTimer: false,
    creditsOfferEndsAt: '',
  });
  const previousOfferRef = useRef({
    creditsOfferButtonText: '25%+ OFF CREDITS',
    creditsOfferEndsAt: '',
  });
  const [saving, setSaving] = useState(false);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [mobileDbMode, setMobileDbMode] = useState('separate');
  const [pendingMobileDbMode, setPendingMobileDbMode] = useState('separate');
  const [crmDbTarget, setCrmDbTargetState] = useState('common');
  const [pendingCrmDbTarget, setPendingCrmDbTarget] = useState('common');

  const getAuthHeaders = () => {
    const token = localStorage.getItem('adminToken');
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  const handleChange = (key, value) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const handlePackChange = (packIndex, field, value) => {
    setSettings((prev) => {
      const packs = [...(prev.subscriptionPacks || DEFAULT_PACKS)];
      if (!packs[packIndex]) packs[packIndex] = { plan: ['basic', 'premium', 'vip'][packIndex], creditsLabel: '', wasPrice: '', price: '', perDay: '', save: '' };
      packs[packIndex] = { ...packs[packIndex], [field]: value };
      if (field === 'price') {
        packs[packIndex].perDay = perDayForPack({ ...packs[packIndex], perDay: '' });
      }
      return { ...prev, subscriptionPacks: packs };
    });
  };

  const handleRefillPackChange = (packIndex, field, value) => {
    setSettings((prev) => {
      const packs = [...(prev.refillPacks || DEFAULT_REFILL_PACKS)];
      if (!packs[packIndex]) {
        packs[packIndex] = {
          id: `p${packIndex + 1}`,
          credits: 0,
          price: 0,
          saveLabel: '',
          offPercent: 25,
          offLabel: '25% OFF',
          wasPrice: '',
          badge: '',
          imageUrl: '',
        };
      }
      const next = { ...packs[packIndex], [field]: value };
      if (field === 'price' || field === 'offPercent') {
        const off = Number(next.offPercent) || 0;
        next.wasPrice = calcWasPrice(next.price, off);
        next.offLabel = off > 0 ? `${Math.round(off)}% OFF` : '';
      } else if (field === 'wasPrice') {
        const off = getSavePercent(value, next.price);
        next.offPercent = off > 0 ? off : '';
        next.offLabel = off > 0 ? `${off}% OFF` : '';
      }
      packs[packIndex] = next;
      return { ...prev, refillPacks: packs };
    });
  };

  const handleRefillPackImageUpload = async (packIndex, file) => {
    if (!file) return;
    try {
      const formData = new FormData();
      formData.append('image', file);
      const { data } = await axios.post('/api/admin/refill-pack-image', formData, {
        headers: {
          ...getAuthHeaders(),
          'Content-Type': 'multipart/form-data',
        },
      });
      if (data?.url) {
        handleRefillPackChange(packIndex, 'imageUrl', data.url);
      }
    } catch (error) {
      console.error('Error uploading refill pack image:', error);
      const msg =
        error.response?.data?.message ||
        (Array.isArray(error.response?.data?.errors) && error.response.data.errors[0]?.msg) ||
        'Failed to upload image';
      alert(msg);
    }
  };

  const addRefillPack = () => {
    setSettings((prev) => {
      const packs = [...(prev.refillPacks || DEFAULT_REFILL_PACKS)];
      const nextIndex = packs.length;
      const newPack = {
        id: `p${nextIndex + 1}`,
        credits: 0,
        price: 0,
        saveLabel: '',
        offPercent: 25,
        offLabel: '25% OFF',
        wasPrice: '',
        badge: '',
        imageUrl: '',
      };
      return { ...prev, refillPacks: [...packs, newPack] };
    });
  };

  const removeRefillPack = (packIndex) => {
    setSettings((prev) => {
      const packs = [...(prev.refillPacks || DEFAULT_REFILL_PACKS)];
      if (packs.length <= 1) return prev;
      packs.splice(packIndex, 1);
      return { ...prev, refillPacks: packs };
    });
  };

  useEffect(() => {
    const current = getCrmDbTarget();
    setCrmDbTargetState(current);
    setPendingCrmDbTarget(current);
  }, []);

  // Load credit + site + mobile DB settings from backend on mount
  useEffect(() => {
    const loadSettings = async () => {
      const headers = getAuthHeaders();
      try {
        const [creditRes, siteRes, mobileDbRes] = await Promise.all([
          axios.get('/api/admin/credit-settings', { headers }),
          axios.get('/api/admin/site-settings', { headers }),
          axios.get('/api/admin/mobile-db-settings', { headers }),
        ]);
        if (creditRes.data?.settings) {
          const incomingPacks = Array.isArray(creditRes.data.settings.subscriptionPacks)
            ? creditRes.data.settings.subscriptionPacks
            : DEFAULT_PACKS;
          setSettings((prev) => ({
            ...prev,
            ...creditRes.data.settings,
            subscriptionPacks: incomingPacks.map((pack) => ({
              ...pack,
              perDay: perDayForPack(pack),
            })),
            refillPacks: (Array.isArray(creditRes.data.settings.refillPacks)
              ? creditRes.data.settings.refillPacks
              : DEFAULT_REFILL_PACKS
            ).map((pack) => normalizeRefillPackOffer(pack)),
          }));
          previousOfferRef.current = {
            creditsOfferButtonText: String(creditRes.data.settings.creditsOfferButtonText || '').trim() || previousOfferRef.current.creditsOfferButtonText,
            creditsOfferEndsAt: String(creditRes.data.settings.creditsOfferEndsAt || '').trim() || previousOfferRef.current.creditsOfferEndsAt,
          };
        }
        if (siteRes.data?.settings) {
          setSettings((prev) => ({
            ...prev,
            ...siteRes.data.settings,
          }));
        }
        if (mobileDbRes.data?.settings?.mode) {
          setMobileDbMode(mobileDbRes.data.settings.mode);
          setPendingMobileDbMode(mobileDbRes.data.settings.mode);
        }
        setSettingsLoaded(Boolean(creditRes.data?.settings));
      } catch (error) {
        console.error('Error loading settings:', error);
        setSettingsLoaded(false);
      }
    };
    loadSettings();
  }, []);

  /** After DB switch: logout and go to login (each DB has its own admins). */
  const logoutAfterDbChange = () => {
    try {
      logout();
    } catch {
      localStorage.removeItem('adminToken');
      delete axios.defaults.headers.common.Authorization;
    }
    const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '') || '';
    window.location.assign(`${base}/login?dbChanged=1`);
  };

  const handleSelectCrmDbTarget = (target) => {
    setPendingCrmDbTarget(target === 'mobile' ? 'mobile' : 'common');
  };

  const handleSelectMobileDbMode = (mode) => {
    setPendingMobileDbMode(mode === 'common' ? 'common' : 'separate');
  };

  const ensureMobileTargetReady = async (forCrm) => {
    const workerUp = await wakeMobileDbWorker(25000);
    if (!workerUp) {
      alert(
        forCrm
          ? 'Mobile DB worker is down. On the server run: pm2 start ecosystem.config.cjs (startBoth). Check MOBILE_PORT / MOBILE_DB_* and pm2 logs.'
          : 'Cannot switch RN to mobile DB — mobile worker is down.\n\n' +
              'Production:\n' +
              '1) pm2 start ecosystem.config.cjs  (must run startBoth, not only server.js)\n' +
              '2) Confirm GET https://YOUR_API/api/health/mobile-worker → {"mobileWorker":"up"}\n' +
              '3) MOBILE_PORT=5002 and MOBILE_DB_* set in backend .env\n' +
              '4) pm2 logs datingapp-backend — look for [MOBILE] Server is running'
      );
      return false;
    }
    if (!forCrm) return true;
    const ok = await isMobileDbApiReachable(25000);
    if (!ok) {
      alert(
        'Mobile worker is up, but /__crm_mobile is not reachable. In nginx, proxy /__crm_mobile to the website API (same as /api), then rebuild/redeploy CRM.'
      );
      return false;
    }
    return true;
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const crmDbChanged = pendingCrmDbTarget !== getCrmDbTarget();
      const rnDbChanged = pendingMobileDbMode !== mobileDbMode;

      if (crmDbChanged && pendingCrmDbTarget === 'mobile') {
        const ready = await ensureMobileTargetReady(true);
        if (!ready) return;
      }
      if (rnDbChanged && pendingMobileDbMode === 'separate') {
        const ready = await ensureMobileTargetReady(false);
        if (!ready) return;
      }

      const headers = getAuthHeaders();

      if (settingsLoaded) {
        const subscriptionPacks = (settings.subscriptionPacks || DEFAULT_PACKS).map((pack) => {
          const savePercent = getSavePercent(pack.wasPrice, pack.price);
          return {
            ...pack,
            creditsLabel: creditsLabelForSave(pack.creditsLabel),
            perDay: perDayForPack(pack),
            save: `SAVE ${savePercent}%`,
          };
        });
        const payload = {
          chatMessage: settings.chatMessage,
          emailSendCredits: settings.emailSendCredits,
          mingleCredits: settings.mingleCredits,
          voiceCallPerMinute: settings.voiceCallPerMinute,
          videoCallPerMinute: settings.videoCallPerMinute,
          photoViewCredits: settings.photoViewCredits,
          videoViewCredits: settings.videoViewCredits,
          voiceMessageCredits: settings.voiceMessageCredits,
          vipCreditsRequired: settings.vipCreditsRequired,
          allowFreeUserChatSend: settings.allowFreeUserChatSend !== false,
          lockReceivedChatForFreeUsers: settings.lockReceivedChatForFreeUsers !== false,
          subscriptionPacks,
          refillPacks: (settings.refillPacks || DEFAULT_REFILL_PACKS).map((pack) => normalizeRefillPackOffer(pack)),
          creditsOfferEnabled: settings.creditsOfferEnabled !== false,
          creditsOfferButtonText: String(settings.creditsOfferButtonText || '').trim() || previousOfferRef.current.creditsOfferButtonText,
          creditsOfferShowTimer: settings.creditsOfferShowTimer === true,
          creditsOfferEndsAt: String(settings.creditsOfferEndsAt || '').trim() || previousOfferRef.current.creditsOfferEndsAt,
        };
        previousOfferRef.current = {
          creditsOfferButtonText: payload.creditsOfferButtonText,
          creditsOfferEndsAt: payload.creditsOfferEndsAt,
        };
        await Promise.all([
          axios.put('/api/admin/credit-settings', payload, { headers }),
          axios.put(
            '/api/admin/site-settings',
            {
              siteName: settings.siteName,
              maintenanceMode: settings.maintenanceMode,
              allowRegistrations: settings.allowRegistrations,
              maxUploadSize: settings.maxUploadSize,
              enableNotifications: settings.enableNotifications,
              maintenanceMessage: settings.maintenanceMessage || '',
            },
            { headers }
          ),
        ]);
      } else if (!crmDbChanged && !rnDbChanged) {
        alert('Settings could not be loaded. Refresh the page and try again.');
        return;
      }

      if (rnDbChanged) {
        const { data } = await axios.put(
          '/api/admin/mobile-db-settings',
          { mode: pendingMobileDbMode },
          { headers }
        );
        const savedMode = data?.settings?.mode || pendingMobileDbMode;
        setMobileDbMode(savedMode);
        setPendingMobileDbMode(savedMode);
      }

      if (crmDbChanged) {
        setCrmDbTarget(pendingCrmDbTarget);
        setCrmDbTargetState(pendingCrmDbTarget);
        logoutAfterDbChange();
        return;
      }

      alert('Settings saved successfully!');
    } catch (error) {
      console.error('Error saving settings:', error);
      const msg =
        error.response?.data?.message ||
        (Array.isArray(error.response?.data?.errors) && error.response.data.errors[0]?.msg) ||
        'Failed to save settings';
      alert(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200">
        <h2 className="text-2xl font-semibold text-gray-800 mb-6">System Settings</h2>

        <div className="space-y-6">
          <section>
            <div className="flex items-center space-x-2 mb-4">
              <FaCog className="text-admin-primary" />
              <h3 className="text-lg font-semibold text-gray-800">General Settings</h3>
            </div>
            <div className="space-y-4 pl-8">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Site Name
                </label>
                <input
                  type="text"
                  value={settings.siteName}
                  onChange={(e) => handleChange('siteName', e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-admin-primary"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Max Upload Size (MB)
                </label>
                <input
                  type="number"
                  value={settings.maxUploadSize}
                  onChange={(e) => handleChange('maxUploadSize', parseInt(e.target.value))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-admin-primary"
                />
              </div>
            </div>
          </section>

          <section>
            <div className="flex items-center space-x-2 mb-4">
              <FaCog className="text-admin-primary" />
              <h3 className="text-lg font-semibold text-gray-800">Credit Costs (CRM)</h3>
            </div>
            <div className="space-y-4 pl-8">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Chat Message Cost (credits per message)
                </label>
                <input
                  type="number"
                  min={0}
                  value={settings.chatMessage}
                  onChange={(e) => handleChange('chatMessage', parseInt(e.target.value || '0', 10))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-admin-primary"
                />
              </div>
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 space-y-3">
                <p className="text-sm font-semibold text-gray-800">Free user chat trial</p>
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.allowFreeUserChatSend !== false}
                    onChange={(e) => handleChange('allowFreeUserChatSend', e.target.checked)}
                    className="mt-1"
                  />
                  <span className="text-sm text-gray-700">
                    Allow free (non-subscribed) users to <strong>send one</strong> chat message per profile at 0 credits
                  </span>
                </label>
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.lockReceivedChatForFreeUsers !== false}
                    onChange={(e) => handleChange('lockReceivedChatForFreeUsers', e.target.checked)}
                    className="mt-1"
                  />
                  <span className="text-sm text-gray-700">
                    Blur inbound replies for free users and prompt them to <strong>upgrade</strong> to read
                  </span>
                </label>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Send Email Cost (credits per email sent)
                </label>
                <input
                  type="number"
                  min={0}
                  value={settings.emailSendCredits ?? 0}
                  onChange={(e) =>
                    handleChange('emailSendCredits', parseInt(e.target.value || '0', 10))
                  }
                  className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-admin-primary"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Let&apos;s Mingle Cost (credits per mingle)
                </label>
                <input
                  type="number"
                  min={0}
                  value={settings.mingleCredits ?? 0}
                  onChange={(e) =>
                    handleChange('mingleCredits', parseInt(e.target.value || '0', 10))
                  }
                  className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-admin-primary"
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Voice Call Cost (credits per started minute)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={settings.voiceCallPerMinute}
                    onChange={(e) =>
                      handleChange('voiceCallPerMinute', parseInt(e.target.value || '0', 10))
                    }
                    className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-admin-primary"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Video Call Cost (credits per started minute)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={settings.videoCallPerMinute}
                    onChange={(e) =>
                      handleChange('videoCallPerMinute', parseInt(e.target.value || '0', 10))
                    }
                    className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-admin-primary"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    View photo in email / chat (credits per photo)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={settings.photoViewCredits}
                    onChange={(e) =>
                      handleChange('photoViewCredits', parseInt(e.target.value || '0', 10))
                    }
                    className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-admin-primary"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    View video in email / chat (credits per video)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={settings.videoViewCredits}
                    onChange={(e) =>
                      handleChange('videoViewCredits', parseInt(e.target.value || '0', 10))
                    }
                    className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-admin-primary"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Listen to voice in email / chat (credits per voice)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={settings.voiceMessageCredits}
                    onChange={(e) =>
                      handleChange('voiceMessageCredits', parseInt(e.target.value || '0', 10))
                    }
                    className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-admin-primary"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  VIP credits required (per 30 days)
                </label>
                <input
                  type="number"
                  min={1}
                  value={settings.vipCreditsRequired}
                  onChange={(e) =>
                    handleChange('vipCreditsRequired', Math.max(1, parseInt(e.target.value || '160', 10)))
                  }
                  className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-admin-primary max-w-xs"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Credits a Premium user must spend in the last 30 days to qualify for or renew VIP. Applies to new VIP and existing VIP members.
                </p>
              </div>
              <p className="text-xs text-gray-500">
                Chat/voice/video: credits per message or per started minute. Photo/video/voice: credits deducted when a user unlocks an email attachment to view a photo, view a video, or listen to a voice message.
              </p>
            </div>
          </section>

          <section>
            <div className="flex items-center space-x-2 mb-4">
              <FaTags className="text-admin-primary" />
              <h3 className="text-lg font-semibold text-gray-800">Header credits offer button</h3>
            </div>
            <p className="text-sm text-gray-500 mb-4 pl-8">
              This is the header button members tap to open the upgrade or refill popup. Leave a field empty to keep the previous saved text or end time. The header uses the previous Upgrade Account / Refill Account labels until offer text is added.
            </p>
            <div className="space-y-4 pl-8">
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={settings.creditsOfferEnabled !== false}
                  onChange={(e) => handleChange('creditsOfferEnabled', e.target.checked)}
                />
                Show the offer button
              </label>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Button text</label>
                <input
                  type="text"
                  value={settings.creditsOfferButtonText || ''}
                  onChange={(e) => handleChange('creditsOfferButtonText', e.target.value)}
                  placeholder="25%+ OFF CREDITS"
                  className="w-full max-w-md px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-admin-primary"
                />
              </div>
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={settings.creditsOfferShowTimer === true}
                  onChange={(e) => handleChange('creditsOfferShowTimer', e.target.checked)}
                />
                Show countdown on the button
              </label>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Offer ends at</label>
                <input
                  type="datetime-local"
                  value={settings.creditsOfferEndsAt ? String(settings.creditsOfferEndsAt).slice(0, 16) : ''}
                  onChange={(e) => handleChange('creditsOfferEndsAt', e.target.value)}
                  className="w-full max-w-md px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-admin-primary"
                />
              </div>
            </div>
          </section>

          <section>
            <div className="flex items-center space-x-2 mb-4">
              <FaTags className="text-admin-primary" />
              <h3 className="text-lg font-semibold text-gray-800">Subscription Modal (Upgrade)</h3>
            </div>
            <p className="text-sm text-gray-500 mb-4 pl-8">
              Edit credit pack labels and pricing shown in the upgrade modal. Changes appear on the main app after save.
            </p>
            <div className="space-y-4 pl-8">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Credit packs (Pack 1, 2, 3)</label>
                {(settings.subscriptionPacks || DEFAULT_PACKS).map((pack, idx) => (
                  <div key={idx} className="mb-4 p-3 border border-gray-200 rounded-lg bg-gray-50 space-y-2">
                    <span className="text-xs font-medium text-gray-500 uppercase">Pack {idx + 1}</span>
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
                      <div className="flex flex-col space-y-1">
                        <span className="text-xs font-medium text-gray-600">Credits</span>
                        <input
                          type="text"
                          placeholder="e.g. 200"
                          value={creditsDisplayValue(pack.creditsLabel)}
                          onChange={(e) => handlePackChange(idx, 'creditsLabel', e.target.value)}
                          className="px-3 py-2 border border-gray-300 rounded-md text-sm"
                        />
                      </div>
                      <div className="flex flex-col space-y-1">
                        <span className="text-xs font-medium text-gray-600">Was price</span>
                        <input
                          type="text"
                          placeholder="e.g. 69"
                          value={pack.wasPrice ?? ''}
                          onChange={(e) => handlePackChange(idx, 'wasPrice', e.target.value)}
                          className="px-3 py-2 border border-gray-300 rounded-md text-sm"
                        />
                      </div>
                      <div className="flex flex-col space-y-1">
                        <span className="text-xs font-medium text-gray-600">Price</span>
                        <input
                          type="text"
                          placeholder="e.g. 19.99"
                          value={pack.price ?? ''}
                          onChange={(e) => handlePackChange(idx, 'price', e.target.value)}
                          className="px-3 py-2 border border-gray-300 rounded-md text-sm"
                        />
                      </div>
                      <div className="flex flex-col space-y-1">
                        <span className="text-xs font-medium text-gray-600">USD per day</span>
                        <input
                          type="text"
                          placeholder="e.g. 0.63"
                          value={pack.perDay ?? perDayForPack(pack)}
                          onChange={(e) => handlePackChange(idx, 'perDay', e.target.value)}
                          className="px-3 py-2 border border-gray-300 rounded-md text-sm"
                        />
                      </div>
                      <div className="px-3 py-2 border border-gray-200 rounded-md text-sm bg-gray-100 text-gray-700 font-medium flex items-center">
                        SAVE {getSavePercent(pack.wasPrice, pack.price)}%
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section>
            <div className="flex items-center space-x-2 mb-4">
              <FaTags className="text-admin-primary" />
              <h3 className="text-lg font-semibold text-gray-800">Refill Popup Packs</h3>
            </div>
            <p className="text-sm text-gray-500 mb-4 pl-8">
              Configure one-time credit refill packs shown in the refill popup. Price is what members pay. OFF % and was-price calculate from each other.
            </p>
            <div className="space-y-4 pl-8">
              <div className="flex items-center justify-between mb-2">
                <label className="block text-sm font-medium text-gray-700">
                  Refill packs (you can add more than 4)
                </label>
                <button
                  type="button"
                  onClick={addRefillPack}
                  className="inline-flex items-center px-3 py-1.5 text-xs font-semibold rounded-md bg-admin-primary text-white hover:bg-admin-primary-dark"
                >
                  + Add pack
                </button>
              </div>
              {(settings.refillPacks || DEFAULT_REFILL_PACKS).map((pack, idx) => (
                <div key={pack.id || idx} className="mb-4 p-3 border border-gray-200 rounded-lg bg-gray-50 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-gray-500 uppercase">Pack {idx + 1}</span>
                    { (settings.refillPacks || DEFAULT_REFILL_PACKS).length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeRefillPack(idx)}
                        className="text-xs text-red-500 hover:underline"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-6 gap-2">
                    <div className="flex flex-col space-y-1">
                      <span className="text-xs font-medium text-gray-600">Credits</span>
                      <input
                        type="number"
                        min={1}
                        value={pack.credits ?? 0}
                        onChange={(e) => handleRefillPackChange(idx, 'credits', parseInt(e.target.value || '0', 10))}
                        className="px-3 py-2 border border-gray-300 rounded-md text-sm"
                      />
                    </div>
                    <div className="flex flex-col space-y-1">
                      <span className="text-xs font-medium text-gray-600">Price (USD)</span>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={pack.price ?? 0}
                        onChange={(e) => handleRefillPackChange(idx, 'price', parseFloat(e.target.value || '0'))}
                        className="px-3 py-2 border border-gray-300 rounded-md text-sm"
                      />
                    </div>
                    <div className="flex flex-col space-y-1">
                      <span className="text-xs font-medium text-gray-600">OFF %</span>
                      <input
                        type="number"
                        min={0}
                        max={99}
                        step="1"
                        placeholder="e.g. 25"
                        value={pack.offPercent ?? ''}
                        onChange={(e) => handleRefillPackChange(idx, 'offPercent', e.target.value === '' ? '' : parseFloat(e.target.value))}
                        className="px-3 py-2 border border-gray-300 rounded-md text-sm"
                      />
                    </div>
                    <div className="flex flex-col space-y-1">
                      <span className="text-xs font-medium text-gray-600">Was price (USD)</span>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        placeholder="calculated"
                        value={pack.wasPrice ?? ''}
                        onChange={(e) => handleRefillPackChange(idx, 'wasPrice', e.target.value)}
                        className="px-3 py-2 border border-gray-300 rounded-md text-sm"
                      />
                    </div>
                    <div className="flex flex-col space-y-1">
                      <span className="text-xs font-medium text-gray-600">Badge</span>
                      <select
                        value={pack.badge || ''}
                        onChange={(e) => handleRefillPackChange(idx, 'badge', e.target.value)}
                        className="px-3 py-2 border border-gray-300 rounded-md text-sm bg-white"
                      >
                        <option value="">None</option>
                        <option value="BESTSELLER">BESTSELLER</option>
                        <option value="POPULAR">POPULAR</option>
                        <option value="BEST VALUE">BEST VALUE</option>
                      </select>
                    </div>
                    <div className="flex flex-col space-y-1">
                      <span className="text-xs font-medium text-gray-600">Image</span>
                      {pack.imageUrl && (
                        <img
                          src={pack.imageUrl}
                          alt={`Pack ${idx + 1}`}
                          className="h-12 w-12 object-contain mb-1 border border-gray-200 rounded"
                        />
                      )}
                      <label className="inline-flex items-center justify-center px-3 py-1.5 border border-gray-300 rounded-md text-xs font-semibold text-gray-700 bg-white cursor-pointer hover:bg-gray-50 w-fit">
                        Upload
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handleRefillPackImageUpload(idx, file);
                          }}
                        />
                      </label>
                    </div>
                  </div>
                  <p className="text-xs text-gray-600">
                    {normalizeRefillPackOffer(pack).offPercent
                      ? `${normalizeRefillPackOffer(pack).offLabel}: members pay $${money2(pack.price).toFixed(2)} instead of $${normalizeRefillPackOffer(pack).wasPrice}`
                      : 'No discount. Members pay the pack price.'}
                    {Number(pack.credits) > 0 && Number(pack.price) > 0
                      ? ` · ${(money2(pack.price) / Number(pack.credits)).toFixed(2)} USD per Credit`
                      : ''}
                    {normalizeRefillPackOffer(pack).wasPrice && Number(pack.credits) > 0
                      ? ` (was ${(money2(normalizeRefillPackOffer(pack).wasPrice) / Number(pack.credits)).toFixed(2)})`
                      : ''}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section>
            <div className="flex items-center space-x-2 mb-4">
              <FaShieldAlt className="text-admin-primary" />
              <h3 className="text-lg font-semibold text-gray-800">Security Settings</h3>
            </div>
            <div className="space-y-4 pl-8">
              <div className="flex items-center justify-between">
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Maintenance Mode
                  </label>
                  <p className="text-sm text-gray-500">
                    Temporarily disable the member app and API for everyone except CRM admins. Members see a maintenance page.
                  </p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.maintenanceMode}
                    onChange={(e) => handleChange('maintenanceMode', e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                </label>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Maintenance message (optional)
                </label>
                <textarea
                  value={settings.maintenanceMessage || ''}
                  onChange={(e) => handleChange('maintenanceMessage', e.target.value)}
                  rows={3}
                  placeholder="Shown on the member app during maintenance…"
                  className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-admin-primary text-sm"
                />
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Allow New Registrations
                  </label>
                  <p className="text-sm text-gray-500">
                    Enable or disable new user registrations
                  </p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.allowRegistrations}
                    onChange={(e) => handleChange('allowRegistrations', e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                </label>
              </div>

            </div>
          </section>

          <section>
            <div className="flex items-center space-x-2 mb-4">
              <FaBell className="text-admin-primary" />
              <h3 className="text-lg font-semibold text-gray-800">Notification Settings</h3>
            </div>
            <div className="space-y-4 pl-8">
              <div className="flex items-center justify-between">
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Enable Notifications
                  </label>
                  <p className="text-sm text-gray-500">
                    Send email notifications to users
                  </p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.enableNotifications}
                    onChange={(e) => handleChange('enableNotifications', e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                </label>
              </div>
            </div>
          </section>

          <section>
            <div className="flex items-center space-x-2 mb-4">
              <FaDatabase className="text-admin-primary" />
              <h3 className="text-lg font-semibold text-gray-800">CRM database</h3>
            </div>
            <div className="space-y-4 pl-8">
              <p className="text-sm text-gray-500">
                Choose which database this CRM admin panel uses, then click Save Settings.
                After a CRM DB change is saved you are logged out and must sign in again.
              </p>
              <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 space-y-3">
                <p className="text-sm font-medium text-gray-800">
                  Active for CRM:{' '}
                  <span className="font-semibold text-admin-primary">
                    {crmDbTarget === 'mobile' ? 'Mobile DB' : 'Common DB'}
                  </span>
                </p>
                {pendingCrmDbTarget !== crmDbTarget ? (
                  <p className="text-sm text-amber-700">
                    Pending: {pendingCrmDbTarget === 'mobile' ? 'Mobile DB' : 'Common DB'}. Save Settings to apply, then sign in again.
                  </p>
                ) : null}
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSelectCrmDbTarget('common')}
                    className={`px-4 py-2 rounded-md text-sm font-medium disabled:opacity-50 ${
                      pendingCrmDbTarget === 'common'
                        ? 'bg-blue-600 text-white'
                        : 'border border-gray-300 bg-white hover:bg-gray-50'
                    }`}
                  >
                    Use common DB for CRM
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSelectCrmDbTarget('mobile')}
                    className={`px-4 py-2 rounded-md text-sm font-medium disabled:opacity-50 ${
                      pendingCrmDbTarget === 'mobile'
                        ? 'bg-blue-600 text-white'
                        : 'border border-gray-300 bg-white hover:bg-gray-50'
                    }`}
                  >
                    Use mobile DB for CRM
                  </button>
                </div>
              </div>
            </div>
          </section>

          <section>
            <div className="flex items-center space-x-2 mb-4">
              <FaDatabase className="text-admin-primary" />
              <h3 className="text-lg font-semibold text-gray-800">Mobile DB (RN)</h3>
            </div>
            <div className="space-y-4 pl-8">
              <p className="text-sm text-gray-500">
                Choose which database the RN app uses, then click Save Settings. Credentials stay in backend{' '}
                <code>.env</code>.
              </p>
              <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 space-y-3">
                <p className="text-sm font-medium text-gray-800">
                  Active for mobile:{' '}
                  <span className="font-semibold text-admin-primary">
                    {mobileDbMode === 'common' ? 'Common DB' : 'Mobile DB'}
                  </span>
                </p>
                {pendingMobileDbMode !== mobileDbMode ? (
                  <p className="text-sm text-amber-700">
                    Pending: {pendingMobileDbMode === 'common' ? 'Common DB' : 'Mobile DB'}. Save Settings to apply.
                  </p>
                ) : null}
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSelectMobileDbMode('common')}
                    className={`px-4 py-2 rounded-md text-sm font-medium disabled:opacity-50 ${
                      pendingMobileDbMode === 'common'
                        ? 'bg-blue-600 text-white'
                        : 'border border-gray-300 bg-white hover:bg-gray-50'
                    }`}
                  >
                    Use common DB for mobile
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSelectMobileDbMode('separate')}
                    className={`px-4 py-2 rounded-md text-sm font-medium disabled:opacity-50 ${
                      pendingMobileDbMode === 'separate'
                        ? 'bg-blue-600 text-white'
                        : 'border border-gray-300 bg-white hover:bg-gray-50'
                    }`}
                  >
                    Use mobile DB for mobile
                  </button>
                </div>
              </div>
            </div>
          </section>

          <div className="flex justify-end pt-4 border-t border-gray-200">
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-6 py-2 bg-gradient-nex text-white rounded-md hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-nex-orange focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center space-x-2"
            >
              <FaSave />
              <span>{saving ? 'Saving...' : 'Save Settings'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;
