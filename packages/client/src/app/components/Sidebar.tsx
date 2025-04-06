"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '../auth/components';
import { useTheme } from '../theme/ThemeProvider';
import './Sidebar.css';
import { 
  FiHome, 
  FiList, 
  FiPlus, 
  FiUser, 
  FiSettings, 
  FiMenu, 
  FiX, 
  FiChevronDown,
  FiMoon,
  FiSun,
  FiActivity,
  FiChevronLeft,
  FiChevronRight
} from 'react-icons/fi';

interface NavItemProps {
  href: string;
  icon: React.ReactNode;
  label: string;
  active: boolean;
  collapsed: boolean;
  children?: React.ReactNode;
}

const NavItem: React.FC<NavItemProps> = ({ href, icon, label, active, collapsed, children }) => {
  const [expanded, setExpanded] = useState(false);
  const hasChildren = Boolean(children);
  
  return (
    <div className={`nav-item-container ${active ? 'active' : ''}`}>
      <Link 
        href={href} 
        className={`nav-item ${active ? 'active' : ''}`}
        onClick={(e) => {
          if (hasChildren) {
            e.preventDefault();
            setExpanded(!expanded);
          }
        }}
      >
        <span className="nav-icon">{icon}</span>
        {!collapsed && <span className="nav-label">{label}</span>}
        {hasChildren && !collapsed && (
          <span className={`nav-arrow ${expanded ? 'expanded' : ''}`}>
            <FiChevronDown />
          </span>
        )}
      </Link>
      
      {hasChildren && expanded && !collapsed && (
        <div className="nav-children">
          {children}
        </div>
      )}
    </div>
  );
};

const Sidebar: React.FC = () => {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const pathname = usePathname();
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  
  useEffect(() => {
    // Load collapsed state from localStorage
    const savedCollapsed = localStorage.getItem('sidebarCollapsed');
    if (savedCollapsed) {
      setCollapsed(savedCollapsed === 'true');
    }
  }, []);
  
  const toggleMobileMenu = () => {
    setIsMobileOpen(!isMobileOpen);
  };
  
  const toggleCollapse = () => {
    const newCollapsedState = !collapsed;
    setCollapsed(newCollapsedState);
    localStorage.setItem('sidebarCollapsed', String(newCollapsedState));
  };
  
  return (
    <>
      <div className={`sidebar ${isMobileOpen ? 'open' : ''} ${collapsed ? 'collapsed' : ''}`}>
        <div className="sidebar-header">
          <Link href="/" className="brand-link">
            <span className="brand-icon"><FiActivity /></span>
            <span className="brand-text">Metaflo</span>
          </Link>
          <button className="mobile-close-btn" onClick={toggleMobileMenu}><FiX /></button>
        </div>
        
        {user && (
          <div className={`sidebar-user ${collapsed ? 'collapsed' : ''}`}>
            {!collapsed ? (
              <div className="user-info">
                <div className="user-avatar">
                  {user.name?.charAt(0) || user.email?.charAt(0) || 'U'}
                </div>
                <div className="user-details">
                  <div className="user-name">{user.name || 'User'}</div>
                  <div className="user-email">{user.email}</div>
                </div>
              </div>
            ) : (
              <div className="user-avatar">
                {user.name?.charAt(0) || user.email?.charAt(0) || 'U'}
              </div>
            )}
          </div>
        )}
        
        <nav className="sidebar-nav">
          <NavItem 
            href="/" 
            icon={<FiHome />} 
            label="Home" 
            active={pathname === '/'} 
            collapsed={collapsed}
          />
          <NavItem 
            href="/workflows" 
            icon={<FiList />} 
            label="Workflows" 
            active={pathname === '/workflows'} 
            collapsed={collapsed}
          />
          <NavItem 
            href="/workflows/create" 
            icon={<FiPlus />} 
            label="Create Workflow" 
            active={pathname === '/workflows/create'} 
            collapsed={collapsed}
          />
          <NavItem 
            href="/account" 
            icon={<FiUser />} 
            label="Account" 
            active={pathname === '/account'} 
            collapsed={collapsed}
          />
          <NavItem 
            href="/settings" 
            icon={<FiSettings />} 
            label="Settings" 
            active={pathname === '/settings'} 
            collapsed={collapsed}
          />
        </nav>
        
        <div className="sidebar-footer">
          {!collapsed && (
            <div className={`theme-toggle ${theme === 'dark' ? 'active' : ''}`} onClick={toggleTheme}>
              <span className="theme-icon"><FiMoon /></span>
              <div className="theme-toggle-track">
                <div className="theme-toggle-thumb"></div>
              </div>
              <span className="theme-icon"><FiSun /></span>
            </div>
          )}
          <button 
            className="collapse-toggle" 
            onClick={toggleCollapse}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <FiChevronRight /> : <FiChevronLeft />}
          </button>
        </div>
      </div>
      
      <button 
        className="mobile-menu-btn" 
        onClick={toggleMobileMenu}
        aria-label="Open menu"
      >
        <FiMenu />
      </button>
    </>
  );
};

export default Sidebar; 