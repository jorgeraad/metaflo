"use client";

import React from 'react';
import { FiSettings } from 'react-icons/fi';
import PageLayout from '../components/PageLayout';
import './settings.css';

const SettingsPage = () => {
  return (
    <PageLayout>
      <div className="settings-container">
        <div className="settings-header">
          <div className="settings-title">
            <FiSettings size={28} />
            <h1>Settings</h1>
          </div>
          <p className="settings-description">
            Configure your application preferences and account settings.
          </p>
        </div>
        
        <div className="settings-content">
          <div className="settings-card">
            <h2>Coming Soon</h2>
            <p>The settings page is currently under development. Check back later for updates!</p>
          </div>
        </div>
      </div>
    </PageLayout>
  );
};

export default SettingsPage; 