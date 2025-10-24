import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import Navbar from './components/layouts/Navbar';
import Sidebar from './components/layouts/Sidebar';
import Dashboard from './pages/Dashboard';
import EntityMaster from './pages/EntityMaster';
import GroupCoA from './pages/GroupCoA';
import CurrencyMaster from './pages/CurrencyMaster';
import LocalCoA from './pages/LocalCoA';
import DataUpload from './pages/DataUpload';
import CodeTrigger from './pages/CodeTrigger';
import ErrorLogs from './pages/ErrorLogs';
import UserManagement from './pages/UserManagement';
import { useEffect, ReactNode } from 'react';
import LoginPage from './pages/Index';
import OtherUploads from './pages/OtherUploads';
import Reports from './pages/Reports';

const App = () => {
  // Effect to apply custom scrollbar styles
  useEffect(() => {
    document.body.classList.add('custom-scrollbar');
    return () => {
      document.body.classList.remove('custom-scrollbar');
    };
  }, []);

  return (
    <Router>
      <AppProvider>
        <AppContent />
      </AppProvider>
    </Router>
  );
};

const AppContent = () => {
  const { currentUser } = useApp();

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/*" element={currentUser ? <MainApp /> : <Navigate to="/login" />} />
    </Routes>
  );
};

const ProtectedRoute = ({ children }: { children: ReactNode }) => {
  const { currentUser } = useApp();

  if (currentUser?.role !== 'Admin') {
    if (currentUser?.role === 'Finance Manager' || currentUser?.role === 'Finance User') {
      return <Navigate to="/entity-master" replace />;
    }
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

const MainApp = () => {
  const { currentUser } = useApp();
  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="flex">
        <Sidebar />
        <main className="flex-1 p-6 lg:p-8 min-h-[calc(100vh-4rem)] mt-16 lg:mt-0">
          <Routes>
            <Route path="/" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            <Route path="/entity-master" element={<EntityMaster />} />
            <Route path="/group-coa" element={<GroupCoA />} />
            <Route path="/currency-master" element={<CurrencyMaster />} />
            <Route path="/local-coa" element={<LocalCoA />} />
            <Route path="/data-upload" element={<DataUpload />} />
            <Route path="/code-trigger" element={<CodeTrigger />} />
            <Route path="/error-logs" element={<ErrorLogs />} />
            <Route path="/user-management" element={<UserManagement />} />
            <Route path="/other-uploads" element={<OtherUploads />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="*" element={<Navigate to={
              currentUser?.role === 'Admin' ? "/" :
              currentUser?.role === 'Finance Manager' ? "/group-coa" :
              currentUser?.role === 'Finance User' ? "/entity-master" :
              "/login"
            } replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

export default App;