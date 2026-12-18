import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import ImageCropEditor from '../components/ImageCropEditor';
import {
  PROFILE_IMAGE_ACCEPT,
  PROFILE_IMAGE_HINT,
  isAllowedProfileImageFile,
  prepareProfileImageForUpload,
} from '../utils/profileImage';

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
  giftSuggestMinMessages: 50,
  giftSuggestMinActiveDays: 3,
  giftSuggestMinHours: 72,
  welcomeEnabled: true,
  favouriteGiftIds: [],
  onlineDay: 1,
  isOnline: true,
};

function dayLabel(day) {
  if (day == null || day === '' || day === 'offline') return 'Offline bots';
  return `Day ${day}`;
}

function companionDayValue(c) {
  const d = c?.onlineDay ?? c?.persona?.onlineDay;
  if (d == null || d === '') return 'offline';
  return String(d);
}

const MAX_AI_PHOTOS = 3;
const inputClass = 'w-full border rounded-md px-2.5 py-1.5 text-sm';
const labelClass = 'block text-xs sm:text-sm font-medium mb-1';

function photoUrl(companion) {
  const photos = companion?.profile?.photos;
  if (!Array.isArray(photos) || !photos.length) return null;
  const first = photos[0];
  return typeof first === 'string' ? first : first?.url || null;
}

function normalizePhotoList(photos) {
  if (!Array.isArray(photos)) return [];
  return photos
    .map((p) => {
      if (typeof p === 'string') return { url: p, isPublic: true };
      if (p?.url) return { ...p, url: p.url };
      return null;
    })
    .filter(Boolean);
}

async function uploadPhotosForUser(userId, files) {
  for (const file of files) {
    const fd = new FormData();
    fd.append('photo', file);
    await axios.post(`/api/admin/profiles/${userId}/photos/add`, fd);
  }
}

/** Upload & crop up to 3 profile photos for create/edit AI companions */
function AiPhotoUploader({ existing = [], onExistingChange, pending = [], onPendingChange }) {
  const [cropSource, setCropSource] = useState(null);
  const total = existing.length + pending.length;
  const canAdd = total < MAX_AI_PHOTOS;

  const handleSelect = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!canAdd) {
      alert(`You can upload up to ${MAX_AI_PHOTOS} photos.`);
      return;
    }
    if (!isAllowedProfileImageFile(file)) {
      alert(`Please select a supported image (${PROFILE_IMAGE_HINT})`);
      return;
    }
    try {
      const ready = await prepareProfileImageForUpload(file);
      setCropSource((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(ready);
      });
    } catch (err) {
      console.error('Photo prepare error:', err);
      alert('Could not open this photo. Try JPG or PNG.');
    }
  };

  const handleCropConfirm = (file) => {
    setCropSource((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    if (existing.length + pending.length >= MAX_AI_PHOTOS) return;
    onPendingChange([
      ...pending,
      { file, preview: URL.createObjectURL(file) },
    ]);
  };

  const handleCropCancel = () => {
    setCropSource((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  };

  return (
    <div className="space-y-2">
      <label className={labelClass}>
        Profile photos <span className="font-normal text-gray-500">({total}/{MAX_AI_PHOTOS})</span>
      </label>

      {cropSource ? (
        <ImageCropEditor
          imageSrc={cropSource}
          aspect={3 / 4}
          onConfirm={handleCropConfirm}
          onCancel={handleCropCancel}
        />
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {existing.map((p, idx) => (
              <div
                key={`ex-${p.url}-${idx}`}
                className="relative w-20 h-24 sm:w-24 sm:h-28 rounded-lg overflow-hidden bg-gray-100 border border-gray-200"
              >
                <img src={p.url} alt="" className="w-full h-full object-cover" />
                {onExistingChange && (
                  <button
                    type="button"
                    className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-black/60 text-white text-[10px]"
                    onClick={() => onExistingChange(existing.filter((_, i) => i !== idx))}
                  >
                    Remove
                  </button>
                )}
                {idx === 0 && (
                  <span className="absolute bottom-1 left-1 px-1 rounded bg-black/50 text-white text-[9px]">
                    Main
                  </span>
                )}
              </div>
            ))}
            {pending.map((p, idx) => (
              <div
                key={`pend-${idx}`}
                className="relative w-20 h-24 sm:w-24 sm:h-28 rounded-lg overflow-hidden bg-gray-100 border border-indigo-200"
              >
                <img src={p.preview} alt="" className="w-full h-full object-cover" />
                <button
                  type="button"
                  className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-black/60 text-white text-[10px]"
                  onClick={() => {
                    URL.revokeObjectURL(p.preview);
                    onPendingChange(pending.filter((_, i) => i !== idx));
                  }}
                >
                  Remove
                </button>
                <span className="absolute bottom-1 left-1 px-1 rounded bg-indigo-600/80 text-white text-[9px]">
                  New
                </span>
              </div>
            ))}
            {canAdd && (
              <label className="w-20 h-24 sm:w-24 sm:h-28 rounded-lg border-2 border-dashed border-gray-300 flex flex-col items-center justify-center gap-1 cursor-pointer hover:border-indigo-400 hover:bg-indigo-50/40 text-gray-500">
                <span className="text-lg leading-none">+</span>
                <span className="text-[10px] text-center px-1">Upload</span>
                <input
                  type="file"
                  accept={PROFILE_IMAGE_ACCEPT}
                  className="hidden"
                  onChange={handleSelect}
                />
              </label>
            )}
          </div>
          <p className="text-[10px] text-gray-500">
            Upload & crop up to {MAX_AI_PHOTOS} photos. Supported: {PROFILE_IMAGE_HINT}
          </p>
        </>
      )}
    </div>
  );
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
    giftSuggestMinMessages: c.persona?.giftSuggestMinMessages ?? 50,
    giftSuggestMinActiveDays: c.persona?.giftSuggestMinActiveDays ?? 3,
    giftSuggestMinHours: c.persona?.giftSuggestMinHours ?? 72,
    welcomeEnabled: c.persona?.welcomeEnabled !== false,
    favouriteGiftIds: Array.isArray(c.persona?.favouriteGiftIds)
      ? c.persona.favouriteGiftIds.map(String)
      : [],
    isActive: !!c.isActive,
    isOnline: !!c.profile?.isOnline,
    onlineDay: companionDayValue(c),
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
        <p className="text-xs font-semibold text-amber-900">Gift timing (ask / suggest)</p>
        <div>
          <label className={labelClass}>Min chat messages before first suggestion</label>
          <input
            type="number"
            min={1}
            className={inputClass}
            value={form.giftSuggestMinMessages}
            onChange={(e) => set('giftSuggestMinMessages', Number(e.target.value))}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Min active chat days</label>
            <input
              type="number"
              min={0}
              className={inputClass}
              value={form.giftSuggestMinActiveDays ?? 3}
              onChange={(e) => set('giftSuggestMinActiveDays', Number(e.target.value))}
            />
          </div>
          <div>
            <label className={labelClass}>Hours between suggestions</label>
            <input
              type="number"
              min={1}
              className={inputClass}
              value={form.giftSuggestMinHours ?? 72}
              onChange={(e) => set('giftSuggestMinHours', Number(e.target.value))}
            />
          </div>
        </div>
        <p className="text-[10px] text-amber-800">
          Default: 50 messages, 3 active days, then at most one suggestion every 72 hours (3 days).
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
            Active (bot working)
          </label>
        )}
      </div>

      <div>
        <label className={labelClass}>Online day group</label>
        <select
          className={inputClass}
          value={form.onlineDay ?? 1}
          onChange={(e) => {
            const next = e.target.value === 'offline' ? 'offline' : Number(e.target.value);
            setForm((prev) => ({
              ...prev,
              onlineDay: next,
              isOnline: next === 'offline' ? false : true,
            }));
          }}
        >
          <option value={1}>Day 1 — online new members, day 1</option>
          <option value={2}>Day 2 — online new members, day 2</option>
          <option value={3}>Day 3 — online new members, day 3</option>
          <option value={4}>Day 4 — online new members, day 4</option>
          <option value={5}>Day 5 — online new members, day 5</option>
          <option value="offline">Offline bots — newly joined members who are offline</option>
        </select>
        <p className="text-[10px] text-gray-500 mt-1">
          All AI companions always appear online. Day 1–5 bots are preferred when a new member is online. Offline bots are preferred when a newly joined member is offline (around 11:00, 13:00, 19:00 local). Active bots still reply if messaged.
        </p>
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
                    companionDayValue(companion) === 'offline'
                      ? 'bg-gray-100 text-gray-600'
                      : 'bg-green-100 text-green-800'
                  }`}
                >
                  {companionDayValue(companion) === 'offline'
                    ? 'Offline outreach'
                    : `Online outreach Day ${companionDayValue(companion)}`}
                </span>
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-sky-100 text-sky-800">
                  {dayLabel(companion.onlineDay ?? companion.persona?.onlineDay)}
                </span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                    companion.isActive
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {companion.isActive ? 'Bot working' : 'Inactive'}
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
                First suggestion after {companion.persona?.giftSuggestMinMessages ?? 50} chat
                messages, {companion.persona?.giftSuggestMinActiveDays ?? 3} active days
              </p>
              <p className="text-gray-600">
                Then at most every {companion.persona?.giftSuggestMinHours ?? 72} hours (3 days
                default)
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

function EditModal({
  companion,
  form,
  setForm,
  gifts,
  saving,
  onClose,
  onSave,
  existingPhotos,
  setExistingPhotos,
  pendingPhotos,
  setPendingPhotos,
}) {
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
          <AiPhotoUploader
            existing={existingPhotos}
            onExistingChange={setExistingPhotos}
            pending={pendingPhotos}
            onPendingChange={setPendingPhotos}
          />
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
  const [editExistingPhotos, setEditExistingPhotos] = useState([]);
  const [editPendingPhotos, setEditPendingPhotos] = useState([]);
  const [createPendingPhotos, setCreatePendingPhotos] = useState([]);
  const [previewId, setPreviewId] = useState(null);
  const [chatsCompanion, setChatsCompanion] = useState(null);
  const [chats, setChats] = useState([]);
  const [chatsLoading, setChatsLoading] = useState(false);
  const [dayFilter, setDayFilter] = useState('all');
  const [presenceFilter, setPresenceFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('active');
  const [nameFilter, setNameFilter] = useState('');

  const editingCompanion = useMemo(
    () => companions.find((c) => c.id === editingId) || null,
    [companions, editingId]
  );

  const visibleCompanions = useMemo(() => {
    const query = nameFilter.trim().toLowerCase();
    return companions.filter((c) => {
      const day = companionDayValue(c);
      const appearsOnMemberDay = day !== 'offline';
      const working = !!c.isActive && c.persona?.isActive !== false;
      if (statusFilter === 'active' && !working) return false;
      if (statusFilter === 'inactive' && working) return false;
      if (dayFilter === 'offline' && day !== 'offline') return false;
      if (dayFilter !== 'all' && dayFilter !== 'offline' && day !== String(dayFilter)) return false;
      if (presenceFilter === 'online' && !appearsOnMemberDay) return false;
      if (presenceFilter === 'offline' && appearsOnMemberDay) return false;
      if (query) {
        const haystack = [
          c.profile?.firstName,
          c.profile?.lastName,
          c.email,
          c.persona?.displayLabel,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [companions, dayFilter, presenceFilter, statusFilter, nameFilter]);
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

  const toggleVerified = async (id, currentlyVerified) => {
    try {
      await axios.put(`/api/admin/ai-companions/${id}`, { isVerified: !currentlyVerified });
      await load();
    } catch (e) {
      alert(e.response?.data?.message || 'Failed to update verification');
    }
  };

  const deleteCompanion = async (c) => {
    const name = c.profile?.firstName || c.email || 'this AI companion';
    if (
      !window.confirm(
        `Permanently delete ${name}?\n\nThis removes the AI profile, persona, and their chats. This cannot be undone.`
      )
    ) {
      return;
    }
    try {
      await axios.delete(`/api/admin/ai-companions/${c.id}`);
      if (editingId === c.id) {
        setEditingId(null);
        setEditForm(null);
      }
      if (previewId === c.id) setPreviewId(null);
      if (chatsCompanion?.id === c.id) {
        setChatsCompanion(null);
        setChats([]);
        setTab('profiles');
      }
      await load();
      alert(`${name} deleted.`);
    } catch (e) {
      alert(e.response?.data?.message || 'Failed to delete AI companion');
    }
  };

  const clearPendingPhotos = (items) => {
    items.forEach((p) => {
      if (p?.preview) URL.revokeObjectURL(p.preview);
    });
  };

  const openEdit = (c) => {
    setPreviewId(null);
    setEditingId(c.id);
    setEditForm(companionToEditForm(c));
    setEditExistingPhotos(normalizePhotoList(c.profile?.photos));
    clearPendingPhotos(editPendingPhotos);
    setEditPendingPhotos([]);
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
        giftSuggestMinMessages: editForm.giftSuggestMinMessages,
        giftSuggestMinActiveDays: editForm.giftSuggestMinActiveDays,
        giftSuggestMinHours: editForm.giftSuggestMinHours,
        welcomeEnabled: editForm.welcomeEnabled,
        favouriteGiftIds: editForm.favouriteGiftIds,
        isActive: editForm.isActive,
        isOnline: !!editForm.isOnline,
        onlineDay: editForm.onlineDay === 'offline' ? null : Number(editForm.onlineDay) || null,
        photos: editExistingPhotos,
      });
      if (editPendingPhotos.length) {
        await uploadPhotosForUser(
          editingId,
          editPendingPhotos.map((p) => p.file)
        );
      }
      clearPendingPhotos(editPendingPhotos);
      setEditPendingPhotos([]);
      setEditExistingPhotos([]);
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
      const res = await axios.post('/api/admin/ai-companions', {
        ...form,
        onlineDay: form.onlineDay === 'offline' ? null : Number(form.onlineDay) || 1,
        isOnline: !!form.isOnline,
      });
      const userId = res.data?.user?.id;
      if (userId && createPendingPhotos.length) {
        await uploadPhotosForUser(
          userId,
          createPendingPhotos.map((p) => p.file)
        );
      }
      clearPendingPhotos(createPendingPhotos);
      setCreatePendingPhotos([]);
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
        Manage AI dating profiles, day/offline outreach groups, gift favourites, and the weekly callback queue. Day 1–5 bots message online new members; Offline bots message newly joined members who are offline. All AI companions always appear online.
      </p>

      <div className="flex flex-wrap gap-1.5 sm:gap-2 mb-4 sm:mb-6 overflow-x-auto pb-1 -mx-1 px-1">
        {[
          ['profiles', 'Profiles'],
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
          <div className="flex flex-wrap gap-2 items-center">
            <p className="text-xs sm:text-sm text-gray-500">
              {visibleCompanions.length} of {companions.length} AI companion
              {companions.length === 1 ? '' : 's'}
            </p>
            <input
              type="search"
              value={nameFilter}
              onChange={(e) => setNameFilter(e.target.value)}
              placeholder="Filter by name"
              className="border rounded-md px-2 py-1 text-xs min-w-[140px] sm:min-w-[180px]"
            />
            <select
              className="border rounded-md px-2 py-1 text-xs"
              value={dayFilter}
              onChange={(e) => setDayFilter(e.target.value)}
            >
              <option value="all">All days</option>
              <option value="1">Day 1</option>
              <option value="2">Day 2</option>
              <option value="3">Day 3</option>
              <option value="4">Day 4</option>
              <option value="5">Day 5</option>
              <option value="offline">Offline bots</option>
            </select>
            <select
              className="border rounded-md px-2 py-1 text-xs"
              value={presenceFilter}
              onChange={(e) => setPresenceFilter(e.target.value)}
            >
              <option value="all">All outreach groups</option>
              <option value="online">Day 1–5 online outreach</option>
              <option value="offline">Offline outreach bots</option>
            </select>
            <select
              className="border rounded-md px-2 py-1 text-xs"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="active">Working bots</option>
              <option value="inactive">Inactive</option>
              <option value="all">Working + inactive</option>
            </select>
          </div>
          {visibleCompanions.length === 0 && (
            <p className="text-gray-500 text-sm">
              No AI companions match this filter.
            </p>
          )}
          {visibleCompanions.map((c) => {
            const appearsOnMemberDay = companionDayValue(c) !== 'offline';
            const img = photoUrl(c);
            const photos = Array.isArray(c.profile?.photos) ? c.profile.photos : [];
            return (
              <div
                key={c.id}
                className="bg-white border border-gray-200 rounded-lg sm:rounded-xl p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-3"
              >
                <div className="min-w-0 flex-1 flex gap-3 items-start">
                  <button
                    type="button"
                    onClick={() => openPreview(c)}
                    className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden bg-gray-100 shrink-0 flex items-center justify-center border border-gray-200"
                    title="Preview profile"
                  >
                    {img ? (
                      <img src={img} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-lg text-gray-400 font-semibold">
                        {(c.profile?.firstName || '?').slice(0, 1)}
                      </span>
                    )}
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-gray-900 flex flex-wrap items-center gap-1.5 sm:gap-2 text-sm sm:text-base">
                      <span className="truncate">{c.profile?.firstName || 'Companion'}</span>
                      <span className="text-[10px] sm:text-xs px-1.5 py-0.5 rounded-full bg-violet-100 text-violet-800">
                        AI
                      </span>
                      <span
                        className={`text-[10px] sm:text-xs px-1.5 py-0.5 rounded-full ${
                          appearsOnMemberDay ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {companionDayValue(c) === 'offline'
                          ? 'Offline outreach'
                          : `Online outreach Day ${companionDayValue(c)}`}
                      </span>
                      <span className="text-[10px] sm:text-xs px-1.5 py-0.5 rounded-full bg-sky-100 text-sky-800">
                        {dayLabel(c.onlineDay ?? c.persona?.onlineDay)}
                      </span>
                      <span
                        className={`text-[10px] sm:text-xs px-1.5 py-0.5 rounded-full ${
                          c.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {c.isActive ? 'Bot working' : 'Inactive'}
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
                        {photos.length ? ` · ${photos.length} photo${photos.length === 1 ? '' : 's'}` : ''}
                      </span>
                    </div>
                    {photos.length > 1 && (
                      <div className="flex gap-1 mt-1.5 overflow-x-auto pb-0.5">
                        {photos.slice(0, 3).map((p, idx) => {
                          const url = typeof p === 'string' ? p : p?.url;
                          if (!url) return null;
                          return (
                            <button
                              key={`${c.id}-ph-${idx}`}
                              type="button"
                              onClick={() => openPreview(c)}
                              className="w-9 h-9 rounded-md overflow-hidden bg-gray-100 shrink-0 border border-gray-200"
                            >
                              <img src={url} alt="" className="w-full h-full object-cover" />
                            </button>
                          );
                        })}
                      </div>
                    )}
                    <p className="text-xs sm:text-sm text-gray-600 mt-1 line-clamp-2">
                      {c.persona?.characterBrief || c.profile?.bio || '—'}
                    </p>
                    <p className="text-[10px] sm:text-xs text-gray-400 mt-1">
                      Gift after {c.persona?.giftSuggestMinMessages ?? 50} msgs ·{' '}
                      {c.persona?.giftSuggestMinActiveDays ?? 3}d · every{' '}
                      {c.persona?.giftSuggestMinHours ?? 72}h
                    </p>
                  </div>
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
                  <button
                    type="button"
                    onClick={() => deleteCompanion(c)}
                    className={`${actionBtn} flex-1 sm:flex-none bg-red-600 text-white`}
                    title="Permanently delete AI companion"
                  >
                    Delete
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
          <AiPhotoUploader
            existing={[]}
            pending={createPendingPhotos}
            onPendingChange={setCreatePendingPhotos}
          />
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
          existingPhotos={editExistingPhotos}
          setExistingPhotos={setEditExistingPhotos}
          pendingPhotos={editPendingPhotos}
          setPendingPhotos={setEditPendingPhotos}
          onClose={() => {
            clearPendingPhotos(editPendingPhotos);
            setEditPendingPhotos([]);
            setEditExistingPhotos([]);
            setEditingId(null);
            setEditForm(null);
          }}
          onSave={saveEdit}
        />
      )}
    </div>
  );
}
