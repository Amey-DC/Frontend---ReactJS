import { NavLink } from 'react-router-dom';
import {
  BarChart3,
  Users,
  Database,
  DollarSign,
  FileText,
  Upload,
  Code,
  AlertTriangle,
  Shield,
  Menu,
  X
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useState } from 'react';

const menuItems = [
  // { path: '/dashboard', icon: BarChart3, label: 'Dashboard', id: 'dashboard' },
  // { path: '/user-management', icon: Shield, label: 'User Management', id: 'user-management' },
  { path: '/entity-master', icon: Users, label: 'Entity Master', id: 'entity-master' },
  // { path: '/group-coa', icon: Database, label: 'Group Chart of Accounts', id: 'group-coa' },
  { path: '/currency-master', icon: DollarSign, label: 'Currency Master', id: 'currency-master' },
  // { path: '/local-coa', icon: FileText, label: 'Local CoA to Group Master', id: 'local-coa' },
  { path: '/data-upload', icon: Upload, label: 'Data Upload', id: 'data-upload' },
  { path: '/code-trigger', icon: Code, label: 'Code Trigger', id: 'code-trigger' },
  // { path: '/error-logs', icon: AlertTriangle, label: 'Error Logs', id: 'error-logs' },
  // { path: '/other-uploads', icon: Upload, label: 'Other Uploads', id: 'other-uploads' },
  // { path: '/reports', icon: FileText, label: 'Reports', id: 'reports' },
];

const Sidebar = () => {
  const { currentUser, hasPermission } = useApp();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const toggleMobileMenu = () => {
    setIsMobileMenuOpen(!isMobileMenuOpen);
  };

  return (
    <>
      {/* Mobile menu button */}
      <button
        className="lg:hidden fixed bottom-4 right-4 z-50 bg-primary text-white p-3 rounded-full shadow-lg"
        onClick={toggleMobileMenu}
      >
        {isMobileMenuOpen ? (
          <X className="w-6 h-6" />
        ) : (
          <Menu className="w-6 h-6" />
        )}
      </button>

      {/* Sidebar */}
      <aside className={`
        ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}
        lg:translate-x-0
        fixed lg:sticky top-0 left-0 h-[calc(100vh-4rem)] w-64 
        bg-white shadow-md transition-transform duration-300 ease-in-out
        overflow-y-auto z-40 lg:z-0 mt-16 lg:mt-0
      `}>
        <nav className="p-4">
          <div className="space-y-1">
            {menuItems
              .filter((item) => {
                if (currentUser?.role === 'Admin') {
                  return true;
                }
                if (currentUser?.role === 'Finance Manager') {
                  const allowedIds = ['entity-master','group-coa', 'currency-master', 'code-trigger', 'error-logs'];
                  return allowedIds.includes(item.id);
                }
                if (currentUser?.role === 'Finance User') {
                  const allowedIds = ['entity-master', 'code-trigger', 'error-logs'];
                  return allowedIds.includes(item.id);
                }
                return false;
              })
              .map((item) => {
              const hasAccess =
                item.id === 'dashboard' || item.id === 'reports'
                  ? true
                  : hasPermission(item.id as keyof import('../../context/AppContext').PermissionMap, 'view');
              const IconComponent = item.icon;
              
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `w-full flex items-center gap-3 px-4 py-3 text-left rounded-lg transition-colors ${
                      !hasAccess
                        ? 'text-gray-400 cursor-not-allowed'
                        : isActive
                        ? 'bg-primary text-white'
                        : 'text-gray-700 hover:bg-gray-100'
                    }`
                  }
                >
                  <IconComponent className="w-5 h-5" />
                  <span className="text-sm font-medium">{item.label}</span>
                  {!hasAccess && <Shield className="w-3 h-3 ml-auto" />}
                </NavLink>
              );
            })}
          </div>

          {/* System Status Panel */}
          {/* <div className="mt-8 p-4 bg-gray-50 rounded-lg">
            <h4 className="text-sm font-semibold text-gray-700 mb-3">System Status</h4>
            <StatusItem label="SharePoint" status="Connected" />
            <StatusItem label="Python Backend" status="Active" />
            <StatusItem label="Azure VM" status="Running" />
          </div> */}

          {/* User Info Panel */}
          <div className="mt-4 p-4 bg-secondary/20 rounded-lg">
            <h4 className="text-sm font-semibold text-primary mb-2">Current User</h4>
            <div className="text-xs text-gray-700">
              <p className="font-medium">{currentUser?.name}</p>
              <p>{currentUser?.email}</p>
              <p className="mt-1">
                <span className="bg-primary/10 px-2 py-1 rounded text-xs font-medium text-primary">
                  {currentUser?.role}
                </span>
              </p>
            </div>
          </div>
        </nav>
      </aside>

      {/* Overlay for mobile */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-30 lg:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}
    </>
  );
};

const StatusItem = ({ label, status }: { label: string; status: string }) => (
  <div className="flex items-center justify-between mb-2 last:mb-0">
    <span className="text-xs text-gray-600">{label}</span>
    <div className="flex items-center gap-1">
      <div className="w-2 h-2 bg-green-500 rounded-full"></div>
      <span className="text-xs text-green-600">{status}</span>
    </div>
  </div>
);

export default Sidebar;
