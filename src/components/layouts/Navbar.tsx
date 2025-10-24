import { LogOut } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import logo from '../../assets/logo.png';
import { useNavigate } from 'react-router-dom';

const Navbar = () => {
  const { currentUser, logout } = useApp();
  const navigate = useNavigate();

  const handleLogout = () => {
    if (window.confirm('Are you sure you want to logout?')) {
      logout();
      navigate('/login');
    }
  };

  return (
    <header className="bg-white shadow-sm border-b sticky top-0 z-50">
      <div className=" mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center py-4">
          <div className="flex items-center gap-4">
            <img src={logo} alt="Taghleef Industries" className="h-10 w-auto" onClick={() => {
              if (currentUser?.role === 'Admin') {
                navigate('/');
              } else if (currentUser?.role === 'Finance Manager') {
                navigate('/entity-master');
              } else if (currentUser?.role === 'Finance User') {
                navigate('/entity-master');
              }
            }} />
          </div>

          <div className="flex items-center gap-4">
            {/* <div className="hidden sm:block">
              <h1 className="text-xl font-bold text-gray-900">Taghleef Industries</h1>
              <p className="text-sm text-gray-600">Taghleef Group Finance System</p>
            </div> */}
            {/* <div className="hidden md:flex items-center gap-2 text-sm text-gray-600">
              <div className="w-3 h-3 bg-green-500 rounded-full"></div>
              <span>SharePoint & Python Backend Connected</span>
            </div> */}

            <div className="flex items-center gap-3">
              <div className="text-right hidden sm:block">
                <p className="text-sm font-medium text-gray-900">{currentUser?.name}</p>
                <p className="text-xs text-gray-500">{currentUser?.role}</p>
              </div>
              <button
                onClick={handleLogout}
                className="flex items-center gap-2 px-3 py-2 text-sm text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Navbar;
