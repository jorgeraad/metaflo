"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '../auth/components';
import { useTheme } from '../theme/ThemeProvider';
import './Header.css';
import { FiSearch, FiBell, FiInfo, FiSettings, FiChevronDown } from 'react-icons/fi';

const Header: React.FC = () => {
  const { user } = useAuth();
  const { theme } = useTheme();
  const [isUserDropdownOpen, setIsUserDropdownOpen] = useState(false);

  return (
    <header className="app-header">
      <div className="header-left">
        <div className="search-bar">
          <input 
            type="text" 
            className="search-input" 
            placeholder="Search..." 
          />
          <span className="search-icon">
            <FiSearch />
          </span>
        </div>
      </div>

      <div className="header-center">
        {/* Optional: Add breadcrumbs or page specific controls here */}
      </div>

      <div className="header-right">
        <button className="header-action notification-badge">
          <FiBell />
        </button>
        <button className="header-action">
          <FiInfo />
        </button>
        <button className="header-action">
          <FiSettings />
        </button>

        {user ? (
          <div 
            className={`user-dropdown ${isUserDropdownOpen ? 'open' : ''}`}
            onClick={() => setIsUserDropdownOpen(!isUserDropdownOpen)}
          >
            <div className="user-avatar-small">
              {user.name?.charAt(0) || user.email?.charAt(0) || 'U'}
            </div>
            <span className="user-name-small">
              {user.name || 'User'}
            </span>
            <span className="dropdown-arrow">
              <FiChevronDown />
            </span>
          </div>
        ) : (
          <Link 
            href="/login" 
            className="button button-primary button-small"
          >
            Sign in
          </Link>
        )}
      </div>
    </header>
  );
};

export default Header; 