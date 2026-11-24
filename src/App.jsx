import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import AdminLayout from './components/AdminLayout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Users from './pages/Users';
import RegistrationWizard from '../components/RegistrationWizard';
import AdminUsers from './pages/AdminUsers';
import WishlistCategories from './pages/WishlistCategories';
import WishlistProducts from './pages/WishlistProducts';
import VirtualGifts from './pages/VirtualGifts';
import Presents from './pages/Presents';
import PresentOrders from './pages/PresentOrders';
import PresentCategories from './pages/PresentCategories';
import Settings from './pages/Settings';
import Conversations from './pages/Conversations';
import ConversationThread from './pages/ConversationThread';
import Payments from './pages/Payments';
import StreamerEngagement from './pages/StreamerEngagement';
import CrmRouteGuard from './components/CrmRouteGuard';
import AiCompanions from './pages/AiCompanions';

const ProtectedRoute = ({ children }) => {
  const { admin, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-admin-light">
        <div className="text-xl text-admin-primary">Loading...</div>
      </div>
    );
  }

  return admin ? children : <Navigate to="/login" />;
};

const CreateUserRoute = () => {
  const { canCreateUsers, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-admin-light">
        <div className="text-xl text-admin-primary">Loading...</div>
      </div>
    );
  }
  if (!canCreateUsers?.()) {
    return <Navigate to="/users" replace />;
  }
  return <RegistrationWizard crmCreateUser onSuccessRedirectTo="/users" />;
};

function App() {
  return (
    <AuthProvider>
      <Router basename={(import.meta.env.BASE_URL || '/').replace(/\/$/, '') || '/'}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            path="/*"
            element={
              <ProtectedRoute>
                <AdminLayout>
                  <CrmRouteGuard>
                  <Routes>
                    <Route path="/" element={<Dashboard />} />
                    <Route path="/users/new" element={<Users defaultTypeFilter="real" newUsersOnly />} />
                    <Route path="/users" element={<Users defaultTypeFilter="real" />} />
                    <Route path="/streamers" element={<Users defaultTypeFilter="streamers" />} />
                    <Route path="/users/dummy" element={<Users defaultTypeFilter="real" dummyUsersOnly />} />
                    <Route path="/users/create" element={<CreateUserRoute />} />
                    <Route path="/admin-users" element={<AdminUsers />} />
                    <Route path="/wishlist-categories" element={<WishlistCategories />} />
                    <Route path="/wishlist-products" element={<WishlistProducts />} />
                    <Route path="/virtual-gifts" element={<VirtualGifts />} />
                    <Route path="/present-categories" element={<PresentCategories />} />
                    <Route path="/presents" element={<Presents />} />
                    <Route path="/present-orders" element={<PresentOrders />} />
                    <Route path="/conversations" element={<Conversations />} />
                    <Route path="/conversations/:chatId" element={<ConversationThread />} />
                    <Route path="/payments" element={<Payments />} />
                    <Route path="/streamer-engagement" element={<StreamerEngagement />} />
                    <Route path="/ai-companions" element={<AiCompanions />} />
                    <Route path="/settings" element={<Settings />} />
                  </Routes>
                  </CrmRouteGuard>
                </AdminLayout>
              </ProtectedRoute>
            }
          />
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;
