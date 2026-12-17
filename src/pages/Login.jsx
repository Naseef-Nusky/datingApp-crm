import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { FaUser } from 'react-icons/fa';
import PasswordInput from '../../components/PasswordInput';
import { applyCrmApiTarget, getCrmDbTarget } from '../crmApiTarget.js';

const Login = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const [dbTarget, setDbTarget] = useState(() => getCrmDbTarget());
  const dbChanged = new URLSearchParams(window.location.search).get('dbChanged') === '1';

  useEffect(() => {
    const target = applyCrmApiTarget(getCrmDbTarget());
    setDbTarget(target);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const result = await login(username, password);
    setLoading(false);

    if (result.success) {
      navigate(result.user?.userType === 'crm_streamer' ? '/users/new' : '/');
    } else {
      setError(result.message || 'Login failed');
    }
  };

  return (
    <div className="min-h-[100dvh] bg-black flex items-center justify-center p-4 sm:p-6 safe-area-pad">
      <div className="bg-white rounded-lg shadow-2xl w-full max-w-md p-5 sm:p-8">
        <div className="text-center mb-8">
          <img 
            src="/logonew.png" 
            alt="Vantage Dating Logo" 
            className="h-20 mx-auto mb-4 object-contain"
            onError={(e) => { e.target.style.display = 'none'; }}
          />
          <p className="text-gray-600">Vantage Dating Administration Panel</p>
          <p className="mt-2 text-xs font-medium text-gray-500">
            Database:{' '}
            <span className="text-nex-orange">
              {dbTarget === 'mobile' ? 'Mobile DB' : 'Common DB'}
            </span>
          </p>
          {dbChanged ? (
            <p className="mt-2 text-sm text-gray-700">
              Database changed. Sign in again to continue.
            </p>
          ) : null}
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Username
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <FaUser className="text-gray-400" />
              </div>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="block w-full pl-10 pr-3 py-3 text-base border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-nex-orange focus:border-transparent"
                placeholder="Enter username"
                required
                autoComplete="username"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Password
            </label>
            <PasswordInput
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              required
              autoComplete="current-password"
              showLockIcon
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-nex text-white py-3 px-4 text-base min-h-[48px] rounded-md hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-nex-orange focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            {loading ? 'Logging in...' : 'Login'}
          </button>
        </form>

        <div className="mt-6 text-center text-sm text-gray-600">
          <p>Only administrators can access this panel</p>
        </div>
      </div>
    </div>
  );
};

export default Login;
