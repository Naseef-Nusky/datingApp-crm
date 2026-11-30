import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

const emptyCreateForm = {
  firstName: '',
  gender: 'female',
  age: 25,
  bio: '',
  characterBrief: '',
  humourStyle: 'warm',
  messageLength: 'medium',
  emojiUse: 'light',
  conversationHabits: '',
  giftPreferencesNotes: '',
  giftSuggestMinHours: 72,
  giftSuggestMinActiveDays: 2,
  welcomeEnabled: true,
  favouriteGiftIds: [],
};

const inputClass = 'w-full border rounded-md px-2.5 py-1.5 text-sm';
const labelClass = 'block text-xs sm:text-sm font-medium mb-1';

function photoUrl(companion) {
  const photos = companion?.profile?.photos;
  if (!Array.isArray(photos) || !photos.length) return null;
  const first = photos[0];
  return typeof first === 'string' ? first : first?.url || null;
}

function companionToEditForm(c) {
  return {
    firstName: c.profile?.firstName || '',
    lastName: c.profile?.lastName || '',
    age: c.profile?.age || 25,
    bio: c.profile?.bio || '',
    hometown: c.profile?.location?.city || '',
    characterBrief: c.persona?.characterBrief || '',
    humourStyle: c.persona?.humourStyle || 'warm',
    messageLength: c.persona?.messageLength || 'medium',
    emojiUse: c.persona?.emojiUse || 'light',
    conversationHabits: c.persona?.conversationHabits || '',
    giftPreferencesNotes: c.persona?.giftPreferencesNotes || '',
    giftSuggestMinHours: c.persona?.giftSuggestMinHours ?? 72,
    giftSuggestMinActiveDays: c.persona?.giftSuggestMinActiveDays ?? 2,
    welcomeEnabled: c.persona?.welcomeEnabled !== false,
    favouriteGiftIds: Array.isArray(c.persona?.favouriteGiftIds)
      ? c.persona.favouriteGiftIds.map(String)
      : [],
    isActive: !!c.isActive,
  };
}

function PersonaFields({ form, setForm, gifts, includeGender = false, includeActive = false }) {
  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className={labelClass}>First name</label>
          <input
            className={inputClass}
            value={form.firstName}
            onChange={(e) => set('firstName', e.target.value)}
            required
          />
        </div>
        {includeGender ? (
          <div>
            <label className={labelClass}>Gender</label>
            <select
              className={inputClass}
              value={form.gender}
              onChange={(e) => set('gender', e.target.value)}
            >
              <option value="female">Female</option>
              <option value="male">Male</option>
            </select>
          </div>
        ) : (
          <div>
            <label className={labelClass}>Last name</label>
            <input
              className={inputClass}
              value={form.lastName || ''}
              onChange={(e) => set('lastName', e.target.value)}
            />
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className={labelClass}>Age</label>
          <input
            type="number"
            min={18}
            max={99}
            className={inputClass}
            value={form.age}
            onChange={(e) => set('age', Number(e.target.value))}
            required
          />
        </div>
        <div>
          <label className={labelClass}>Hometown</label>
          <input
            className={inputClass}
            value={form.hometown || ''}
            onChange={(e) => set('hometown', e.target.value)}
            placeholder="Optional"
          />
        </div>
      </div>

      <div>
        <label className={labelClass}>Bio</label>
        <textarea
          className={`${inputClass} h-20`}
          value={form.bio || ''}
          onChange={(e) => set('bio', e.target.value)}
          placeholder="Short public bio"
        />
      </div>

      <div>
        <label className={labelClass}>Character brief</label>
        <textarea
          className={`${inputClass} h-24 sm:h-28`}
          value={form.characterBrief}
          onChange={(e) => set('characterBrief', e.target.value)}
          placeholder="Personality, humour, message habits…"
          required
        />
      </div>

      <div>
        <label className={labelClass}>Conversation habits</label>
        <textarea
          className={`${inputClass} h-16`}
          value={form.conversationHabits || ''}
          onChange={(e) => set('conversationHabits', e.target.value)}
          placeholder="e.g. asks follow-ups, short dry replies"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className={labelClass}>Humour</label>
          <select
            className={inputClass}
            value={form.humourStyle}
            onChange={(e) => set('humourStyle', e.target.value)}
          >
            <option value="warm">Warm</option>
            <option value="light">Light</option>
            <option value="dry">Dry</option>
            <option value="playful">Playful</option>
            <option value="sophisticated">Sophisticated</option>
          </select>
        </div>
        <div>
          <label className={labelClass}>Message length</label>
          <select
            className={inputClass}
            value={form.messageLength}
            onChange={(e) => set('messageLength', e.target.value)}
          >
            <option value="short">Short</option>
            <option value="medium">Medium</option>
            <option value="long">Long</option>
          </select>
        </div>
        <div>
          <label className={labelClass}>Emoji use</label>
          <select
            className={inputClass}
            value={form.emojiUse}
            onChange={(e) => set('emojiUse', e.target.value)}
          >
            <option value="none">None</option>
            <option value="light">Light</option>
            <option value="frequent">Frequent</option>
          </select>
        </div>
      </div>

      <div className="rounded-md border border-amber-200 bg-amber-50/60 p-3 space-y-3">
        <p className="text-xs font-semibold text-amber-900">Gift timing</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Min hours before first suggestion</label>
            <input
              type="number"
              min={0}
              className={inputClass}
              value={form.giftSuggestMinHours}
              onChange={(e) => set('giftSuggestMinHours', Number(e.target.value))}
            />
          </div>
          <div>
            <label className={labelClass}>Min active chat days</label>
            <input
              type="number"
              min={1}
              className={inputClass}
              value={form.giftSuggestMinActiveDays}
              onChange={(e) => set('giftSuggestMinActiveDays', Number(e.target.value))}
            />
          </div>
        </div>
        <p className="text-[10px] text-amber-800">
          Default brief: 72 hours and messages on at least 2 different days.
        </p>
      </div>

      <div>
        <label className={labelClass}>Gift preference notes</label>
        <input
          className={inputClass}
          value={form.giftPreferencesNotes || ''}
          onChange={(e) => set('giftPreferencesNotes', e.target.value)}
          placeholder="e.g. Open to premium gifts"
        />
      </div>

      <div>
        <label className={labelClass}>Favourite gifts</label>
        <select
          multiple
          className={`${inputClass} h-28 sm:h-32`}
          value={form.favouriteGiftIds || []}
          onChange={(e) =>
            set(
              'favouriteGiftIds',
              Array.from(e.target.selectedOptions).map((o) => o.value)
            )
          }
        >
          {gifts.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name} ({g.creditCost} credits)
            </option>
          ))}
        </select>
        <p className="text-[10px] text-gray-500 mt-1">Hold Ctrl/Cmd to select multiple.</p>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <label className="inline-flex items-center gap-2 text-xs sm:text-sm text-gray-700">
          <input
            type="checkbox"
            checked={form.welcomeEnabled !== false}
            onChange={(e) => set('welcomeEnabled', e.target.checked)}
          />
          Welcome new members
        </label>
        {includeActive && (
          <label className="inline-flex items-center gap-2 text-xs sm:text-sm text-gray-700">
            <input
              type="checkbox"
              checked={!!form.isActive}
              onChange={(e) => set('isActive', e.target.checked)}
            />
            Active
          </label>
        )}
      </div>
    </>
  );
}

function PreviewModal({ companion, gifts, onClose, onEdit }) {
  if (!companion) return null;
  const img = photoUrl(companion);
  const favIds = new Set((companion.persona?.favouriteGiftIds || []).map(String));
  const favGifts = gifts.filter((g) => favIds.has(String(g.id)));

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-3 sm:p-6">
      <div className="bg-white w-full max-w-lg rounded-xl shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b px-4 py-3 flex items-center justify-between gap-2">
          <h2 className="text-sm sm:text-base font-semibold text-gray-900">Profile preview</h2>
          <button
            type="button"
            onClick={onClose}
            className="px-2 py-1 rounded-md text-xs bg-gray-100 text-gray-700"
          >
            Close
          </button>
        </div>

        <div className="p-4 space-y-4">
          <div className="flex gap-3 items-start">
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden bg-gray-100 shrink-0 flex items-center justify-center">
              {img ? (
                <img src={img} alt="" className="w-full h-full object-cover" />
              ) : (
                <span className="text-2xl text-gray-400">
                  {(companion.profile?.firstName || '?').slice(0, 1)}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h3 className="text-lg font-semibold text-gray-900 truncate">
                  {companion.profile?.firstName || 'Companion'}
                  {companion.profile?.age ? `, ${companion.profile.age}` : ''}
                </h3>
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-violet-100 text-violet-800">
                  AI companion
                </span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                    companion.profile?.isOnline
                      ? 'bg-green-100 text-green-800'
                      : 'bg-gray-100 text-gray-600'
                  }`}
                >
                  {companion.profile?.isOnline ? 'Online' : 'Offline'}
                </span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                    companion.isActive
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {companion.isActive ? 'Active' : 'Inactive'}
                </span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                    companion.isVerified
                      ? 'bg-blue-100 text-blue-800'
                      : 'bg-gray-100 text-gray-600'
                  }`}
                >
                  {companion.isVerified ? 'Verified' : 'Unverified'}
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-0.5 capitalize">
                {companion.profile?.gender || '—'}
                {companion.profile?.location?.city
                  ? ` · ${companion.profile.location.city}`
                  : ''}
              </p>
              <p className="text-sm text-gray-700 mt-2 whitespace-pre-wrap">
                {companion.profile?.bio || companion.persona?.characterBrief || 'No bio yet.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-lg border p-3 bg-gray-50">
              <p className="font-semibold text-gray-800 mb-1">Persona</p>
              <p className="text-gray-600 whitespace-pre-wrap line-clamp-6">
                {companion.persona?.characterBrief || '—'}
              </p>
              <p className="mt-2 text-gray-500">
                Humour: {companion.persona?.humourStyle || '—'} · Length:{' '}
                {companion.persona?.messageLength || '—'} · Emoji:{' '}
                {companion.persona?.emojiUse || '—'}
              </p>
              {companion.persona?.conversationHabits && (
                <p className="mt-1 text-gray-500">{companion.persona.conversationHabits}</p>
              )}
            </div>
            <div className="rounded-lg border p-3 bg-amber-50/70">
              <p className="font-semibold text-gray-800 mb-1">Gift timing</p>
              <p className="text-gray-600">
                First suggestion after {companion.persona?.giftSuggestMinHours ?? 72}h
              </p>
              <p className="text-gray-600">
                Min active days: {companion.persona?.giftSuggestMinActiveDays ?? 2}
              </p>
              <p className="text-gray-600 mt-2">
                Welcome messages:{' '}
                {companion.persona?.welcomeEnabled !== false ? 'On' : 'Off'}
              </p>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-gray-800 mb-2">Favourite gifts</p>
            {favGifts.length === 0 ? (
              <p className="text-xs text-gray-500">None selected (falls back to catalogue).</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {favGifts.map((g) => (
                  <div
                    key={g.id}
                    className="flex items-center gap-2 rounded-md border px-2 py-1 bg-white"
                  >
                    {g.imageUrl ? (
                      <img src={g.imageUrl} alt="" className="w-7 h-7 object-contain" />
                    ) : (
                      <span className="text-sm">🎁</span>
                    )}
                    <span className="text-[11px] text-gray-700">
                      {g.name} · {g.creditCost} cr
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={onEdit}
              className="px-3 py-1.5 rounded-md text-xs font-medium bg-gradient-nex text-white"
            >
              Edit profile
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-md text-xs font-medium bg-gray-100 text-gray-700"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function EditModal({ companion, form, setForm, gifts, saving, onClose, onSave }) {
  if (!companion || !form) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-3 sm:p-6">
      <div className="bg-white w-full max-w-2xl rounded-xl shadow-xl max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b px-4 py-3 flex items-center justify-between gap-2 z-10">
          <h2 className="text-sm sm:text-base font-semibold text-gray-900">
            Edit · {companion.profile?.firstName || 'Companion'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="px-2 py-1 rounded-md text-xs bg-gray-100 text-gray-700"
          >
            Close
          </button>
        </div>
        <form onSubmit={onSave} className="p-4 space-y-3 sm:space-y-4">
          <PersonaFields form={form} setForm={setForm} gifts={gifts} includeActive />
          <div className="flex flex-wrap gap-2 pt-1 sticky bottom-0 bg-white py-3 border-t -mx-4 px-4">
            <button
              type="submit"
              disabled={saving}
              className="px-3 py-1.5 rounded-md text-xs font-medium bg-gradient-nex text-white disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save changes'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-md text-xs font-medium bg-gray-100 text-gray-700"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function AiCompanions() {
  const navigate = useNavigate();
  const [companions, setCompanions] = useState([]);
  const [callbacks, setCallbacks] = useState([]);
  const [gifts, setGifts] = useState([]);
  const [tab, setTab] = useState('profiles');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(emptyCreateForm);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [previewId, setPreviewId] = useState(null);
  const [chatsCompanion, setChatsCompanion] = useState(null);
  const [chats, setChats] = useState([]);
  const [chatsLoading, setChatsLoading] = useState(false);

  const editingCompanion = useMemo(
    () => companions.find((c) => c.id === editingId) || null,
    [companions, editingId]
  );
  const previewCompanion = useMemo(
    () => companions.find((c) => c.id === previewId) || null,
    [companions, previewId]
  );

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [c, cb, g] = await Promise.allSettled([
        axios.get('/api/admin/ai-companions'),
        axios.get('/api/admin/ai-companions/callbacks?status=open'),
        axios.get('/api/admin/ai-companions/gift-catalog'),
      ]);
      if (c.status === 'fulfilled') setCompanions(c.value.data.companions || []);
      if (cb.status === 'fulfilled') setCallbacks(cb.value.data.callbacks || []);
      if (g.status === 'fulfilled') {
        const list = g.value.data?.gifts || g.value.data;
        setGifts(Array.isArray(list) ? list : []);
      }
      const failed = [c, cb, g].find((r) => r.status === 'rejected');
      if (failed) {
        const msg =
          failed.reason?.response?.data?.message ||
          failed.reason?.message ||
          'Some AI companion data failed to load';
        setError(msg);
      }
    } catch (e) {
      setError(e.response?.data?.message || e.message || 'Failed to load');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const toggleActive = async (id, isActive) => {
    try {
      await axios.put(`/api/admin/ai-companions/${id}`, { isActive: !isActive });
      await load();
    } catch (e) {
      alert(e.response?.data?.message || 'Update failed');
    }
  };

  const toggleOnline = async (id, currentlyOnline) => {
    try {
      await axios.put(`/api/admin/ai-companions/${id}`, { isOnline: !currentlyOnline });
      await load();
    } catch (e) {
      alert(e.response?.data?.message || 'Failed to update online status');
    }
  };

  const toggleVerified = async (id, currentlyVerified) => {
    try {
      await axios.put(`/api/admin/ai-companions/${id}`, { isVerified: !currentlyVerified });
      await load();
    } catch (e) {
      alert(e.response?.data?.message || 'Failed to update verification');
    }
  };

  const openEdit = (c) => {
    setPreviewId(null);
    setEditingId(c.id);
    setEditForm(companionToEditForm(c));
  };

  const openPreview = (c) => {
    setEditingId(null);
    setEditForm(null);
    setPreviewId(c.id);
  };

  const openChats = async (c) => {
    setEditingId(null);
    setPreviewId(null);
    setChatsCompanion(c);
    setChats([]);
    setChatsLoading(true);
    setTab('chats');
    try {
      const res = await axios.get(`/api/admin/ai-companions/${c.id}/chats`);
      setChats(res.data.conversations || []);
    } catch (e) {
      alert(e.response?.data?.message || 'Failed to load chats');
      setChats([]);
    } finally {
      setChatsLoading(false);
    }
  };

  const saveEdit = async (e) => {
    e.preventDefault();
    if (!editingId || !editForm) return;
    setSaving(true);
    try {
      await axios.put(`/api/admin/ai-companions/${editingId}`, {
        firstName: editForm.firstName,
        lastName: editForm.lastName,
        age: editForm.age,
        bio: editForm.bio,
        hometown: editForm.hometown,
        characterBrief: editForm.characterBrief,
        humourStyle: editForm.humourStyle,
        messageLength: editForm.messageLength,
        emojiUse: editForm.emojiUse,
        conversationHabits: editForm.conversationHabits,
        giftPreferencesNotes: editForm.giftPreferencesNotes,
        giftSuggestMinHours: editForm.giftSuggestMinHours,
        giftSuggestMinActiveDays: editForm.giftSuggestMinActiveDays,
        welcomeEnabled: editForm.welcomeEnabled,
        favouriteGiftIds: editForm.favouriteGiftIds,
        isActive: editForm.isActive,
      });
      setEditingId(null);
      setEditForm(null);
      await load();
    } catch (err) {
      alert(err.response?.data?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const createCompanion = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      await axios.post('/api/admin/ai-companions', form);
      setForm(emptyCreateForm);
      await load();
      setTab('profiles');
    } catch (err) {
      alert(err.response?.data?.message || 'Create failed');
    } finally {
      setCreating(false);
    }
  };

  const updateCallback = async (id, status) => {
    try {
      await axios.patch(`/api/admin/ai-companions/callbacks/${id}`, { status });
      await load();
    } catch (e) {
      alert(e.response?.data?.message || 'Update failed');
    }
  };

  const tabBtn =
    'px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-md text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors';
  const actionBtn =
    'inline-flex items-center justify-center px-2 py-1 sm:px-2.5 sm:py-1 rounded-md text-[11px] sm:text-xs font-medium whitespace-nowrap transition-colors';

  return (
    <div className="p-3 sm:p-6 max-w-6xl mx-auto">
      <h1 className="text-xl sm:text-2xl font-bold text-gray-900 mb-1 sm:mb-2">AI Companions</h1>
      <p className="text-xs sm:text-sm text-gray-600 mb-4 sm:mb-6">
        Manage AI dating profiles, gift favourites, and the weekly callback queue.
      </p>

      <div className="flex flex-wrap gap-1.5 sm:gap-2 mb-4 sm:mb-6 overflow-x-auto pb-1 -mx-1 px-1">
        {[
          ['profiles', 'Profiles'],
          ['chats', chatsCompanion ? `Chats · ${chatsCompanion.profile?.firstName || 'AI'}` : 'Chats'],
          ['callbacks', `Callbacks (${callbacks.length})`],
          ['create', 'Create'],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`${tabBtn} ${
              tab === key ? 'bg-gradient-nex text-white' : 'bg-white border border-gray-200 text-gray-700'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && (
        <div className="mb-4 p-2.5 sm:p-3 bg-red-50 text-red-700 rounded-lg text-xs sm:text-sm">
          {error}
        </div>
      )}
      {loading && <p className="text-gray-500 text-sm">Loading…</p>}

      {!loading && tab === 'profiles' && (
        <div className="space-y-2 sm:space-y-3">
          {companions.length === 0 && (
            <p className="text-gray-500 text-sm">
              No AI companions yet. Create one or run the seed script.
            </p>
          )}
          {companions.map((c) => {
            const online = !!c.profile?.isOnline;
            return (
              <div
                key={c.id}
                className="bg-white border border-gray-200 rounded-lg sm:rounded-xl p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-gray-900 flex flex-wrap items-center gap-1.5 sm:gap-2 text-sm sm:text-base">
                    <span className="truncate">{c.profile?.firstName || 'Companion'}</span>
                    <span className="text-[10px] sm:text-xs px-1.5 py-0.5 rounded-full bg-violet-100 text-violet-800">
                      AI
                    </span>
                    <span
                      className={`text-[10px] sm:text-xs px-1.5 py-0.5 rounded-full ${
                        online ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {online ? 'Online' : 'Offline'}
                    </span>
                    <span
                      className={`text-[10px] sm:text-xs px-1.5 py-0.5 rounded-full ${
                        c.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {c.isActive ? 'Active' : 'Inactive'}
                    </span>
                    <span
                      className={`text-[10px] sm:text-xs px-1.5 py-0.5 rounded-full ${
                        c.isVerified ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {c.isVerified ? 'Verified' : 'Unverified'}
                    </span>
                    <span className="text-[10px] sm:text-xs text-gray-500">
                      {c.profile?.gender} · {c.profile?.age}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-gray-600 mt-1 line-clamp-2">
                    {c.persona?.characterBrief || c.profile?.bio || '—'}
                  </p>
                  <p className="text-[10px] sm:text-xs text-gray-400 mt-1">
                    Gift timing: {c.persona?.giftSuggestMinHours ?? 72}h · min days{' '}
                    {c.persona?.giftSuggestMinActiveDays ?? 2}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5 w-full sm:w-auto sm:justify-end">
                  <button
                    type="button"
                    onClick={() => openChats(c)}
                    className={`${actionBtn} flex-1 sm:flex-none bg-violet-600 text-white`}
                  >
                    Chats
                  </button>
                  <button
                    type="button"
                    onClick={() => openPreview(c)}
                    className={`${actionBtn} flex-1 sm:flex-none bg-white border border-gray-200 text-gray-700`}
                  >
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(c)}
                    className={`${actionBtn} flex-1 sm:flex-none bg-blue-600 text-white`}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleOnline(c.id, online)}
                    className={`${actionBtn} flex-1 sm:flex-none ${
                      online
                        ? 'bg-green-100 text-green-800'
                        : 'bg-gray-100 text-gray-700 border border-gray-200'
                    }`}
                    title={online ? 'Set offline' : 'Set online'}
                  >
                    {online ? 'Set offline' : 'Set online'}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleActive(c.id, c.isActive)}
                    className={`${actionBtn} flex-1 sm:flex-none ${
                      c.isActive ? 'bg-red-50 text-red-700' : 'bg-green-100 text-green-800'
                    }`}
                    title={c.isActive ? 'Deactivate' : 'Activate'}
                  >
                    {c.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleVerified(c.id, c.isVerified)}
                    className={`${actionBtn} flex-1 sm:flex-none ${
                      c.isVerified
                        ? 'bg-blue-50 text-blue-700'
                        : 'bg-indigo-600 text-white'
                    }`}
                    title={c.isVerified ? 'Unverify' : 'Verify'}
                  >
                    {c.isVerified ? 'Unverify' : 'Verify'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!loading && tab === 'chats' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 justify-between">
            <p className="text-sm text-gray-600">
              {chatsCompanion
                ? `Conversations for ${chatsCompanion.profile?.firstName || 'AI companion'}`
                : 'Pick an AI profile and click Chats.'}
            </p>
            <button
              type="button"
              onClick={() => navigate('/conversations?type=ai')}
              className="text-xs sm:text-sm text-admin-primary hover:underline"
            >
              View all AI chats
            </button>
          </div>
          {!chatsCompanion && (
            <p className="text-gray-500 text-sm">
              Open the Profiles tab and press <strong>Chats</strong> on an AI person.
            </p>
          )}
          {chatsCompanion && chatsLoading && <p className="text-gray-500 text-sm">Loading chats…</p>}
          {chatsCompanion && !chatsLoading && chats.length === 0 && (
            <p className="text-gray-500 text-sm">No chats yet for this AI companion.</p>
          )}
          {chats.map((row) => (
            <div
              key={row.id}
              className="bg-white border border-gray-200 rounded-lg sm:rounded-xl p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="font-semibold text-sm sm:text-base text-gray-900">
                  {row.member?.profile?.firstName || row.member?.email || 'Member'}
                </p>
                {row.member?.email && (
                  <p className="text-[10px] sm:text-xs text-gray-500 break-all">{row.member.email}</p>
                )}
                <p className="text-xs text-gray-600 mt-1 line-clamp-2">{row.lastMessage || '—'}</p>
                <p className="text-[10px] text-gray-400 mt-1">
                  {row.lastMessageAt ? new Date(row.lastMessageAt).toLocaleString() : '—'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate(`/conversations/${row.id}`)}
                className={`${actionBtn} bg-admin-primary text-white`}
              >
                View chat
              </button>
            </div>
          ))}
        </div>
      )}

      {!loading && tab === 'callbacks' && (
        <div className="space-y-2 sm:space-y-3">
          {callbacks.length === 0 && (
            <p className="text-gray-500 text-sm">No open callback requests.</p>
          )}
          {callbacks.map((cb) => (
            <div key={cb.id} className="bg-white border rounded-lg sm:rounded-xl p-3 sm:p-4">
              <div className="flex flex-col sm:flex-row sm:justify-between gap-2 sm:gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-sm sm:text-base break-words">
                    Member:{' '}
                    {cb.member?.profile?.firstName || cb.member?.email || 'Unknown member'}
                  </p>
                  {cb.member?.email && cb.member?.profile?.firstName && (
                    <p className="text-[10px] sm:text-xs text-gray-500 break-all">
                      {cb.member.email}
                    </p>
                  )}
                  <p className="text-xs sm:text-sm text-gray-600">
                    Via AI: {cb.companion?.profile?.firstName || '—'} · prefers{' '}
                    {cb.preferredCallType}
                  </p>
                  <p className="text-[10px] sm:text-xs text-gray-500 mt-2 whitespace-pre-wrap line-clamp-4">
                    {cb.chatContext || 'No context'}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5 sm:gap-2 sm:flex-col sm:items-stretch">
                  <button
                    type="button"
                    className={`${actionBtn} flex-1 sm:flex-none bg-blue-600 text-white`}
                    onClick={() => updateCallback(cb.id, 'accepted')}
                  >
                    Reviewed
                  </button>
                  <button
                    type="button"
                    className={`${actionBtn} flex-1 sm:flex-none bg-green-600 text-white`}
                    onClick={() => updateCallback(cb.id, 'completed')}
                  >
                    Complete
                  </button>
                  <button
                    type="button"
                    className={`${actionBtn} flex-1 sm:flex-none bg-gray-200 text-gray-700`}
                    onClick={() => updateCallback(cb.id, 'cancelled')}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && tab === 'create' && (
        <form
          onSubmit={createCompanion}
          className="bg-white border rounded-lg sm:rounded-xl p-4 sm:p-6 space-y-3 sm:space-y-4 max-w-2xl"
        >
          <PersonaFields
            form={form}
            setForm={setForm}
            gifts={gifts}
            includeGender
          />
          <button
            type="submit"
            disabled={creating}
            className={`${actionBtn} w-full sm:w-auto bg-gradient-nex text-white disabled:opacity-50 px-3 py-1.5 sm:px-4 sm:py-2`}
          >
            {creating ? 'Creating…' : 'Create AI companion'}
          </button>
        </form>
      )}

      {previewCompanion && (
        <PreviewModal
          companion={previewCompanion}
          gifts={gifts}
          onClose={() => setPreviewId(null)}
          onEdit={() => openEdit(previewCompanion)}
        />
      )}

      {editingCompanion && editForm && (
        <EditModal
          companion={editingCompanion}
          form={editForm}
          setForm={setEditForm}
          gifts={gifts}
          saving={saving}
          onClose={() => {
            setEditingId(null);
            setEditForm(null);
          }}
          onSave={saveEdit}
        />
      )}
    </div>
  );
}
