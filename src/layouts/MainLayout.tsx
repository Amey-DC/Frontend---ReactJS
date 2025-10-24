import { Outlet } from 'react-router-dom'; 
import Navbar from '../components/layouts/Navbar';
import Sidebar from '../components/layouts/Sidebar';
const MainLayout = () => {
  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="flex">
        <Sidebar />
        <main className="flex-1 p-6 min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default MainLayout;
