"use client";

import React from 'react';
import { useTheme } from '../theme/ThemeProvider';

export default function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="theme-toggle" onClick={toggleTheme}>
      {theme === 'dark' ? (
        <>
          <span className="theme-icon">🌙</span>
          <span>Dark Mode</span>
        </>
      ) : (
        <>
          <span className="theme-icon">☀️</span>
          <span>Light Mode</span>
        </>
      )}
    </div>
  );
} 