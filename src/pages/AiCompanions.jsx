import { useEffect, useState } from 'react';
import axios from 'axios';

export default function AiCompanions() {
  const [companions, setCompanions] = useState([]);
  const [callbacks, setCallbacks] = useState([]);
  const [gifts, setGifts] = useState([]);
  const [tab, setTab] = useState('profiles');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    firstName: '',
    gender: 'female',
    age: 25,
    bio: '',
    characterBrief: '',
    humourStyle: 'warm',
    messageLength: 'medium',
    emojiUse: 'light',
    favouriteGiftIds: [],
  });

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
      if (g.status === 'fulfilled') setGifts(Array.isArray(g.value.data) ? g.value.data : []);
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

  const createCompanion = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      await axios.post('/api/admin/ai-companions', form);
      setForm({
        firstName: '',
        gender: 'female',
        age: 25,
        bio: '',
        characterBrief: '',
        humourStyle: 'warm',
        messageLength: 'medium',
        emojiUse: 'light',
        favouriteGiftIds: [],
      });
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

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-900 mb-2">AI Companions</h1>
      <p className="text-sm text-gray-600 mb-6">
        Manage AI dating profiles, gift favourites, and the weekly callback queue.
      </p>

      <div className="flex gap-2 mb-6">
        {[
          ['profiles', 'Profiles'],
          ['callbacks', `Callbacks (${callbacks.length})`],
          ['create', 'Create'],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-4 py-2 rounded-lg text-sm font-medium ${
              tab === key ? 'bg-gradient-nex text-white' : 'bg-white border text-gray-700'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && <div className="mb-4 p-3 bg-red-50 text-red-700 rounded-lg text-sm">{error}</div>}
      {loading && <p className="text-gray-500">Loading…</p>}

      {!loading && tab === 'profiles' && (
        <div className="space-y-3">
          {companions.length === 0 && (
            <p className="text-gray-500">No AI companions yet. Create one or run the seed script.</p>
          )}
          {companions.map((c) => (
            <div
              key={c.id}
              className="bg-white border border-gray-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <div className="font-semibold text-gray-900 flex items-center gap-2">
                  {c.profile?.firstName || 'Companion'}
                  <span className="text-xs px-2 py-0.5 rounded-full bg-violet-100 text-violet-800">
                    AI companion
                  </span>
                  <span className="text-xs text-gray-500">
                    {c.profile?.gender} · {c.profile?.age}
                  </span>
                </div>
                <p className="text-sm text-gray-600 mt-1 line-clamp-2">
                  {c.persona?.characterBrief || c.profile?.bio || '—'}
                </p>
                <p className="text-xs text-gray-400 mt-1">
                  Gift timing: {c.persona?.giftSuggestMinHours ?? 72}h · min days{' '}
                  {c.persona?.giftSuggestMinActiveDays ?? 2}
                </p>
              </div>
              <button
                type="button"
                onClick={() => toggleActive(c.id, c.isActive)}
                className={`px-4 py-2 rounded-lg text-sm font-medium ${
                  c.isActive ? 'bg-green-100 text-green-800' : 'bg-gray-200 text-gray-700'
                }`}
              >
                {c.isActive ? 'Active — pause' : 'Paused — activate'}
              </button>
            </div>
          ))}
        </div>
      )}

      {!loading && tab === 'callbacks' && (
        <div className="space-y-3">
          {callbacks.length === 0 && <p className="text-gray-500">No open callback requests.</p>}
          {callbacks.map((cb) => (
            <div key={cb.id} className="bg-white border rounded-xl p-4">
              <div className="flex flex-wrap justify-between gap-2">
                <div>
                  <p className="font-semibold">
                    Member: {cb.member?.profile?.firstName || cb.member?.email}{' '}
                    <span className="text-xs text-gray-500">({cb.memberId})</span>
                  </p>
                  <p className="text-sm text-gray-600">
                    Via AI: {cb.companion?.profile?.firstName || '—'} · prefers {cb.preferredCallType}
                  </p>
                  <p className="text-xs text-gray-500 mt-2 whitespace-pre-wrap line-clamp-4">
                    {cb.chatContext || 'No context'}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-sm"
                    onClick={() => updateCallback(cb.id, 'accepted')}
                  >
                    Mark reviewed
                  </button>
                  <button
                    type="button"
                    className="px-3 py-1.5 rounded-lg bg-green-600 text-white text-sm"
                    onClick={() => updateCallback(cb.id, 'completed')}
                  >
                    Complete
                  </button>
                  <button
                    type="button"
                    className="px-3 py-1.5 rounded-lg bg-gray-200 text-sm"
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
        <form onSubmit={createCompanion} className="bg-white border rounded-xl p-6 space-y-4 max-w-xl">
          <div>
            <label className="block text-sm font-medium mb-1">First name</label>
            <input
              className="w-full border rounded-lg px-3 py-2"
              value={form.firstName}
              onChange={(e) => setForm({ ...form, firstName: e.target.value })}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1">Gender</label>
              <select
                className="w-full border rounded-lg px-3 py-2"
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
              >
                <option value="female">Female</option>
                <option value="male">Male</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Age</label>
              <input
                type="number"
                min={18}
                max={99}
                className="w-full border rounded-lg px-3 py-2"
                value={form.age}
                onChange={(e) => setForm({ ...form, age: Number(e.target.value) })}
                required
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Character brief</label>
            <textarea
              className="w-full border rounded-lg px-3 py-2 h-28"
              value={form.characterBrief}
              onChange={(e) => setForm({ ...form, characterBrief: e.target.value })}
              placeholder="Personality, humour, message habits…"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Favourite gifts (optional)</label>
            <select
              multiple
              className="w-full border rounded-lg px-3 py-2 h-32"
              value={form.favouriteGiftIds}
              onChange={(e) =>
                setForm({
                  ...form,
                  favouriteGiftIds: Array.from(e.target.selectedOptions).map((o) => o.value),
                })
              }
            >
              {gifts.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} ({g.creditCost} credits)
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={creating}
            className="px-5 py-2.5 rounded-lg bg-gradient-nex text-white font-semibold disabled:opacity-50"
          >
            {creating ? 'Creating…' : 'Create AI companion'}
          </button>
        </form>
      )}
    </div>
  );
}
