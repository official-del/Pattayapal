import { Link, useLocation } from 'react-router-dom';
import { useContext, useState, useEffect } from 'react';
import { AuthContext } from '../context/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiHome, FiGrid, FiPackage, FiBriefcase, FiUser, FiArrowLeft, FiMessageCircle, FiSettings, FiZap, FiDollarSign, FiActivity, FiBell, FiSearch, FiGift, FiCalendar, FiX
} from 'react-icons/fi';
import { CoinIcon } from './CoinIcon';

function DashboardSidebar({ show, onClose }) {
  const location = useLocation();
  const { user } = useContext(AuthContext);
  const localUserInfo = JSON.parse(window.safeStorage.getItem('userInfo') || '{}');
  const userInfo = user || localUserInfo;
  const [isNavbarOpen, setIsNavbarOpen] = useState(false);

  useEffect(() => {
    const handleNavbar = (e) => setIsNavbarOpen(e.detail);
    window.addEventListener('navbarToggle', handleNavbar);
    return () => window.removeEventListener('navbarToggle', handleNavbar);
  }, []);

  const isFreelancer = userInfo?.role === 'freelancer' || (userInfo?.profession && userInfo.profession !== 'General');
  const isAdmin = userInfo?.role === 'admin';

  let menuItems = [];

  if (isAdmin) {
    menuItems = [
      { name: 'Admin Dashboard', icon: <FiHome />, href: '/admin/dashboard' },
      { name: 'Platform Analytics', icon: <FiActivity />, href: '/admin/overview' },
      { name: 'Rankings & Hall of Fame', icon: <FiZap />, href: '/rankings' },
      { name: 'Withdrawal Requests', icon: <FiArrowLeft style={{ transform: 'rotate(-45deg)' }} />, href: '/admin/withdrawals' }
    ];
  } else if (isFreelancer) {
    menuItems = [
      { name: 'Creator Overview', icon: <FiHome />, href: '/dashboard' },
      { name: 'Creator Leaderboards', icon: <FiZap />, href: '/rankings' },
      { name: 'Manage Job', icon: <FiBriefcase />, href: '/dashboard/hiring' },
      { name: 'My Calendar', icon: <FiCalendar />, href: '/dashboard/calendar' },
      { name: 'My Coins', icon: <FiDollarSign />, href: '/dashboard/wallet' },
      { name: 'Daily Quests', icon: <FiGift />, href: '/dashboard/quests' }
    ];
  } else {
    menuItems = [
      { name: 'Client Overview', icon: <FiHome />, href: '/dashboard' },
      { name: 'Manage Job', icon: <FiBriefcase />, href: '/dashboard/hiring' },
      { name: 'My Wallet', icon: <FiDollarSign />, href: '/dashboard/wallet' },
      { name: 'Support / Help', icon: <FiMessageCircle />, href: '/messenger' },
      { name: 'Daily Quests', icon: <FiGift />, href: '/dashboard/quests' }
    ];
  }

  const isActive = (href) => location.pathname === href;

  return (
    <aside style={{
      width: '236px',
      maxWidth: 'calc(100vw - 24px)',
      background: '#050505',
      height: '100dvh',
      maxHeight: '100dvh',
      position: 'fixed',
      left: 0,
      top: 0,
      borderRight: '1px solid rgba(255,255,255,0.08)',
      padding: '18px 14px',
      zIndex: isNavbarOpen ? 1 : 1000,
      opacity: isNavbarOpen ? 0 : 1,
      pointerEvents: isNavbarOpen ? 'none' : 'auto',
      display: 'flex',
      flexDirection: 'column',
      boxSizing: 'border-box',
      overflow: 'hidden',
      transform: show ? 'translateX(0)' : 'translateX(-100%)',
      transition: 'transform 0.3s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.2s, z-index 0.2s',
      backgroundColor: '#050505'
    }} className="dashboard-sidebar">

      <div style={{ marginBottom: '16px' }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          marginBottom: '12px'
        }}>
          <Link to="/" style={{
            color: 'rgba(255,255,255,0.68)',
            textDecoration: 'none',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '7px',
            fontSize: '0.75rem',
            fontWeight: '600',
            letterSpacing: '0.02em'
          }}>
            <FiArrowLeft size={14} /> Return to Home
          </Link>

          <button
            type="button"
            onClick={onClose}
            style={{
              width: '34px', height: '34px', flexShrink: 0,
              alignItems: 'center', justifyContent: 'center',
              background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.16)',
              borderRadius: '8px', color: '#fff',
              cursor: 'pointer', display: 'none'
            }}
            className="sidebar-mobile-close"
            aria-label="Close workspace menu"
          >
            <FiX size={18} />
          </button>
        </div>

        <h1 style={{
          fontSize: '1.125rem',
          fontWeight: '800',
          color: '#fff',
          letterSpacing: '0',
          lineHeight: 1.15,
          margin: 0
        }}>
          {isAdmin ? 'ADMIN' : (isFreelancer ? 'WORKSPACE' : 'MY')}{' '}
          <span style={{ color: 'var(--accent)' }}>
            {isAdmin ? 'CONTROL' : (isFreelancer ? 'CENTER' : 'DASHBOARD')}
          </span>
        </h1>
      </div>

      <nav style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'contain', paddingRight: '4px' }} className="sidebar-nav-scroll">
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {menuItems.map((item) => (
            <li key={item.name} style={{ marginBottom: '4px' }}>
              <Link
                to={item.href}
                onClick={() => { if (window.innerWidth < 1024) onClose(); }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '8px 10px',
                  minHeight: '38px',
                  borderRadius: '8px',
                  color: isActive(item.href) ? '#fff' : 'rgba(255,255,255,0.68)',
                  textDecoration: 'none',
                  fontSize: '0.84rem',
                  fontWeight: isActive(item.href) ? '700' : '500',
                  background: isActive(item.href) ? 'rgba(255, 87, 51, 0.12)' : 'transparent',
                  border: `1px solid ${isActive(item.href) ? 'rgba(255, 87, 51, 0.34)' : 'transparent'}`,
                  transition: 'background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease'
                }}
              >
                <span style={{ fontSize: '1rem', display: 'inline-flex', color: isActive(item.href) ? 'var(--accent)' : 'inherit' }}>{item.icon}</span>
                {item.name}
              </Link>
            </li>
          ))}
        </ul>
      </nav>


      <style>{`
        @media (max-width: 1024px) {
          .dashboard-sidebar {
            width: min(272px, calc(100vw - 24px)) !important;
            padding: calc(16px + env(safe-area-inset-top, 0px)) 14px calc(18px + env(safe-area-inset-bottom, 0px)) !important;
            z-index: 9200 !important;
          }
          .sidebar-mobile-close { display: inline-flex !important; }
        }

        @media (max-width: 380px) {
          .dashboard-sidebar {
            width: min(260px, calc(100vw - 16px)) !important;
            padding-left: 12px !important;
            padding-right: 12px !important;
          }
        }

        @media (max-height: 620px) and (max-width: 1024px) {
          .dashboard-sidebar {
            padding-top: calc(14px + env(safe-area-inset-top, 0px)) !important;
          }

          .dashboard-sidebar > div:first-of-type {
            margin-bottom: 12px !important;
          }
        }
        @media (min-width: 1025px) {
          .dashboard-sidebar { transform: none !important; }
        }
        .sidebar-nav-scroll::-webkit-scrollbar { width: 4px; }
        .sidebar-nav-scroll::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 10px; }
      `}</style>
    </aside>
  );
}

export default DashboardSidebar;
