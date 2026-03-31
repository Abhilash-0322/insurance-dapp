import { Routes, Route } from 'react-router-dom';
import { WalletProvider } from './context/WalletContext.jsx';
import Navbar from './components/Navbar.jsx';
import LandingPage  from './pages/LandingPage.jsx';
import Dashboard    from './pages/Dashboard.jsx';
import BuyPolicy    from './pages/BuyPolicy.jsx';
import MyPolicies   from './pages/MyPolicies.jsx';
import Claims       from './pages/Claims.jsx';
import AdminPanel   from './pages/AdminPanel.jsx';

export default function App() {
  return (
    <WalletProvider>
      <div className="app-layout">
        <Navbar />
        <main className="page-content" style={{ paddingTop: 72 }}>
          <Routes>
            <Route path="/"            element={<LandingPage />} />
            <Route path="/dashboard"   element={<Dashboard />} />
            <Route path="/buy-policy"  element={<BuyPolicy />} />
            <Route path="/my-policies" element={<MyPolicies />} />
            <Route path="/claims"      element={<Claims />} />
            <Route path="/admin"       element={<AdminPanel />} />
            <Route path="*"            element={<LandingPage />} />
          </Routes>
        </main>
      </div>
    </WalletProvider>
  );
}
