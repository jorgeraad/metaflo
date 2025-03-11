"use client";

import { useAuth } from './UserProvider';
import { useRouter, usePathname } from 'next/navigation';
import { useEffect } from 'react';

interface ProtectedRouteProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

/**
 * A component that protects routes, redirecting to login if not authenticated.
 * Use this component to wrap pages that require authentication.
 */
export default function ProtectedRoute({ 
  children, 
  fallback 
}: ProtectedRouteProps) {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  
  useEffect(() => {
    // Wait until auth state is determined
    if (!isLoading && !user) {
      // Redirect to login page with the current path as the redirect destination
      const encodedRedirect = encodeURIComponent(pathname);
      router.push(`/login?redirect=${encodedRedirect}`);
    }
  }, [isLoading, user, router, pathname]);
  
  if (isLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center p-4">
        <div className="text-xl">Loading authentication state...</div>
      </div>
    );
  }
  
  // User is authenticated, show the protected content
  if (user) {
    return <>{children}</>;
  }
  
  // User is not authenticated, either show the fallback or a loading message
  // This will usually only show briefly before the redirect happens
  return fallback ? (
    <>{fallback}</>
  ) : (
    <div className="flex min-h-screen flex-col items-center justify-center p-4">
      <div className="text-xl">Redirecting to login...</div>
    </div>
  );
} 