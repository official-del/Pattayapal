import { Outlet, Navigate, useLocation, Link } from 'react-router-dom';
import { useContext, useState, useEffect } from 'react';
import { AuthContext } from '../context/AuthContext';
import DashboardSidebar from './DashboardSidebar';
import { motion, AnimatePresence } from 'framer-motion';
import { FiMenu, FiChevronRight } from 'react-icons/fi';
import { CONFIG } from '../utils/config';

function DashboardLayout() {
  const { user, token } = useContext(AuthContext);
  const location = useLocation();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const currentToken = token || window.safeStorage.getItem('userToken');
  const userInfo = user || JSON.parse(window.safeStorage.getItem('userInfo') || '{}');

  // 🛡️ Access Control
  if (!currentToken || !userInfo?.role) return <Navigate to="/login" />;

  const getPageTitle = () => {
    const path = location.pathname;
    if (path.includes('/admin/dashboard')) return 'System Overview';
    if (path.includes('/admin/overview')) return 'Platform Analytics';
    if (path.includes('/dashboard/wallet')) return 'Financial Hub';
    if (path.includes('/dashboard/hiring')) return 'Job Management';
    if (path === '/rankings') return 'Rankings Hub';
    if (path.includes('/rankings/roles')) return 'Role Leaderboards';
    if (path === '/dashboard') return 'User Workspace';
    return 'Dashboard';
  };

  return (
    <div className="dashboard-layout-shell" style={{ background: '#000', minHeight: '100dvh', display: 'flex' }}>

      {/* 📱 Mobile Sidebar Overlay */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsSidebarOpen(false)}
            style={{
              position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)',
              backdropFilter: 'blur(5px)', zIndex: 9150
            }}
          />
        )}
      </AnimatePresence>

      <DashboardSidebar show={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />

      <main style={{
        flex: 1,
        minHeight: '100dvh',
        overflowY: 'auto',
        overflowX: 'hidden',
        position: 'relative',
        display: 'flex',
        flexDirection: 'column'
      }} className="dashboard-main-area">

        {/* 🏛️ Dashboard Content Stage */}

        {/* ⚡ Content Stage */}
        <div className="dashboard-content-stage" style={{ flex: 1 }}>
          <div className="dashboard-content-inner" style={{ maxWidth: '1180px', margin: '0 auto' }}>
            <button
              type="button"
              className="dashboard-mobile-menu-btn"
              onClick={() => setIsSidebarOpen(true)}
              aria-label="Open workspace menu"
            >
              <FiMenu />
              <span>Workspace menu</span>
            </button>

            {/* 💎 Minimalist Section Indicator */}
            <div className="dashboard-crumb">
               <div className="dashboard-crumb-bar" />
               <span className="dashboard-crumb-text">
                 Workspace <FiChevronRight size={11} /> 
                 <span className="dashboard-crumb-active">{getPageTitle()}</span>
               </span>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                className="dashboard-route-motion"
                key={location.pathname}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
              >
                <Outlet />
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </main>

      <style>{`
        .dashboard-layout-shell {
          width: 100%;
          min-width: 0;
          overflow: visible;
        }

        .dashboard-main-area {
          margin-left: 236px;
          min-width: 0;
          width: 100%;
        }

        .dashboard-content-stage {
          width: 100%;
          min-width: 0;
          padding: 20px 24px 32px;
        }

        .dashboard-content-inner,
        .dashboard-route-motion {
          width: 100%;
          min-width: 0;
        }

        .dashboard-crumb {
          min-height: 38px;
          margin-bottom: 14px;
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .dashboard-crumb-bar {
          width: 3px;
          height: 16px;
          background: var(--accent);
          border-radius: 2px;
          flex-shrink: 0;
        }

        .dashboard-crumb-text {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          flex-wrap: wrap;
          color: var(--text-muted, rgba(255, 255, 255, 0.58));
          font-size: clamp(0.6875rem, 2.2vw, 0.75rem);
          font-weight: 700;
          letter-spacing: 0.06em;
          text-transform: uppercase;
        }

        .dashboard-crumb-active {
          color: var(--accent);
        }

        .dashboard-mobile-menu-btn {
          display: none;
          align-items: center;
          justify-content: center;
          gap: 8px;
          min-height: 40px;
          margin: 0 0 12px;
          padding: 0 12px;
          border: 1px solid rgba(255, 87, 51, 0.42);
          border-radius: var(--pixel-radius, 8px);
          background: rgba(255, 87, 51, 0.12);
          color: #fff;
          font-family: var(--font-main);
          font-size: clamp(0.75rem, 2.6vw, 0.84rem);
          font-weight: 700;
          cursor: pointer;
        }

        .dashboard-mobile-menu-btn svg {
          width: 16px;
          height: 16px;
          color: var(--accent);
        }

        @media (max-width: 1200px) {
          .dashboard-main-area { margin-left: 236px; }
        }

        @media (max-width: 1024px) {
          .dashboard-main-area { margin-left: 0 !important; }
          .dashboard-content-stage {
            padding: 14px 16px calc(28px + env(safe-area-inset-bottom, 0px)) !important;
          }
          .dashboard-mobile-menu-btn { display: inline-flex; }
        }

        @media (max-width: 640px) {
          .dashboard-crumb {
            min-height: auto;
            margin-bottom: 12px !important;
          }
        }

        @media (max-width: 420px) {
          .dashboard-content-stage { padding: 12px 10px 24px !important; }
          .dashboard-mobile-menu-btn {
            width: 100%;
            margin-bottom: 10px;
          }
        }
      `}</style>
    </div>
  );
}

export default DashboardLayout;
