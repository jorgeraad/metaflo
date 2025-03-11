"use client";

import Link from 'next/link';
import Button from './Button';
import styles from './navigation.module.css';
import { useAuth } from '../auth/components';
import { LoginButton, ProfileMenu } from '../auth/components';
import { useState, useEffect } from 'react';

function NavLink({ 
  href, 
  children 
}: { 
  href: string; 
  children: React.ReactNode 
}) {
  return (
    <Link href={href} className={styles['nav-link']}>
      {children}
    </Link>
  );
}

export default function Navigation() {
  const { user, isLoading, error } = useAuth();
  const [authError, setAuthError] = useState<string | null>(null);
  
  // Handle any auth errors
  useEffect(() => {
    if (error) {
      console.error('Auth error:', error);
      setAuthError('Authentication failed. Please try again.');
    }
  }, [error]);
  
  return (
    <nav className={styles['main-nav']}>
      <div className={styles['nav-brand']}>
        <Link href="/" className={styles['brand-link']}>
          <span className="gradient-text">Metaflo</span>
        </Link>
      </div>
      <div className={styles['nav-links']}>
        <NavLink href="/workflows">Workflows</NavLink>
        <NavLink href="/workflows/create">Create Workflow</NavLink>
      </div>
      <div className={styles['nav-actions']}>
        <Button variant="ghost" size="small">
          Documentation
        </Button>
        
        {isLoading ? (
          <div className="p-2 text-xs text-gray-500">Loading...</div>
        ) : user ? (
          <ProfileMenu user={user} />
        ) : (
          <LoginButton 
            variant="outline" 
            size="sm" 
            className="ml-2"
            label="Sign in" 
          />
        )}
        
        {authError && (
          <div className="text-xs text-red-500 ml-2">{authError}</div>
        )}
      </div>
    </nav>
  );
} 