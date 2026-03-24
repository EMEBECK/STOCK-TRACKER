import { BrowserRouter, Routes, Route, Link, useLocation, Navigate } from 'react-router-dom';
import { Package, LayoutDashboard, AlertTriangle, History, LogOut } from 'lucide-react';
import Dashboard from './pages/Dashboard';
import InventoryList from './pages/InventoryList';
import ItemDetails from './pages/ItemDetails';
import ActivityLog from './pages/ActivityLog';
import Login from './pages/Login';
import PasswordModal from './components/PasswordModal';
import { useStore } from './store';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from './lib/supabase';
import type { Session } from '@supabase/supabase-js';

function Layout({ children, session }: { children: React.ReactNode, session: Session | null }) {
  const location = useLocation();
  const navigate = useNavigate();
  const error = useStore(state => state.error);
  const theme = useStore(state => state.settings.theme);
  const { isAuthorized, setAuthorized } = useStore();
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  // Auto-lock Activity when navigating away
  useEffect(() => {
    if (location.pathname !== '/activity' && isAuthorized) {
      setAuthorized(false);
    }
  }, [location.pathname, isAuthorized, setAuthorized]);
  
  // Prompt for password if accessing /activity without authorization
  useEffect(() => {
    if (location.pathname === '/activity' && !isAuthorized && !isPasswordModalOpen) {
      setIsPasswordModalOpen(true);
    }
  }, [location.pathname, isAuthorized, isPasswordModalOpen]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/login');
  };
  
  if (!session && location.pathname !== '/login') {
    return <Navigate to="/login" replace />;
  }

  if (location.pathname === '/login') {
    return <>{children}</>;
  }

  return (
    <div className={`min-h-screen flex ${theme === 'dark' ? 'bg-slate-950 text-slate-100' : 'bg-background text-slate-900'}`}>
      <aside className="w-64 bg-slate-900 text-white flex flex-col shrink-0 px-2 py-4 shadow-xl border-r border-slate-800">
        <div className="px-4 py-6 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary/20 rounded-xl flex items-center justify-center border border-primary/30">
              <Package className="text-primary w-6 h-6" />
            </div>
            <div>
              <h1 className="font-bold text-lg tracking-tight">Smart Tracker</h1>
              <p className="text-[10px] text-slate-500 uppercase font-semibold tracking-widest">Inventory v2.0</p>
            </div>
          </div>
        </div>
        
        <nav className="flex-1 space-y-1">
          <Link 
            to="/" 
            className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group ${location.pathname === '/' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'hover:bg-slate-800 text-slate-400 hover:text-white'}`}
          >
            <LayoutDashboard size={18} className={location.pathname === '/' ? 'text-white' : 'text-slate-500 group-hover:text-primary transition-colors'} />
            <span className="font-medium">Dashboard</span>
          </Link>
          <Link 
            to="/inventory" 
            className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group ${location.pathname.startsWith('/inventory') ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'hover:bg-slate-800 text-slate-400 hover:text-white'}`}
          >
            <Package size={18} className={location.pathname.startsWith('/inventory') ? 'text-white' : 'text-slate-500 group-hover:text-primary transition-colors'} />
            <span className="font-medium">Inventory</span>
          </Link>
          <button 
            onClick={() => {
              if (isAuthorized) {
                navigate('/activity');
              } else {
                setIsPasswordModalOpen(true);
              }
            }}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group ${location.pathname === '/activity' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'hover:bg-slate-800 text-slate-400 hover:text-white'}`}
          >
            <History size={18} className={location.pathname === '/activity' ? 'text-white' : 'text-slate-500 group-hover:text-primary transition-colors'} />
            <span className="font-medium">Activity Logs</span>
          </button>
        </nav>

        <div className="mt-auto pt-4 border-t border-slate-800 px-2">
          <div className="px-2 py-3 mb-2 flex flex-col gap-1">
            <p className="text-[10px] text-slate-500 font-bold uppercase truncate">{session?.user?.email}</p>
          </div>
          <button 
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-slate-400 hover:text-danger hover:bg-danger/10 transition-all duration-200 group"
          >
            <LogOut size={18} className="text-slate-500 group-hover:text-danger transition-colors" />
            <span className="font-medium">Logout</span>
          </button>
        </div>
      </aside>
      
      {isPasswordModalOpen && (
        <PasswordModal 
          onAuthorize={() => {
            setAuthorized(true);
            setIsPasswordModalOpen(false);
            navigate('/activity');
          }}
          onClose={() => {
            setIsPasswordModalOpen(false);
            if (location.pathname === '/activity') {
               navigate('/');
            }
          }}
        />
      )}
      
      <main className="flex-1 p-8 overflow-y-auto bg-slate-50 dark:bg-slate-950/50">
        {error && (
          <div className="mb-6 bg-danger/10 text-danger px-4 py-3 rounded-xl flex items-center gap-3 border border-danger/20 shadow-sm animate-in fade-in slide-in-from-top-2">
            <AlertTriangle size={20} className="shrink-0" />
            <span className="font-medium">{error}</span>
          </div>
        )}
        <div className="max-w-7xl mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
}

function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [initializing, setInitializing] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setInitializing(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  if (initializing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950">
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
          <p className="text-slate-400 animate-pulse font-medium">Initializing Tracker...</p>
        </div>
      </div>
    );
  }

  return (
    <BrowserRouter>
      <Layout session={session}>
        <Routes>
          <Route path="/login" element={session ? <Navigate to="/" replace /> : <Login />} />
          <Route path="/" element={<Dashboard />} />
          <Route path="/inventory" element={<InventoryList />} />
          <Route path="/inventory/:id" element={<ItemDetails />} />
          <Route path="/activity" element={<ActivityLog />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}

export default App;
