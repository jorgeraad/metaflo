"use client";

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '../auth/components';
import { LoginButton } from '../auth/components';

export default function LoginPage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [redirectTo, setRedirectTo] = useState<string>('/');
  
  // Check for error or redirect parameters
  useEffect(() => {
    const errorParam = searchParams.get('error');
    const redirectParam = searchParams.get('redirect');
    
    if (errorParam) {
      setError(
        errorParam === 'no_code' ? 'Authorization failed. Please try again.' :
        errorParam === 'exchange_failed' ? 'Authentication token exchange failed.' :
        errorParam === 'login_failed' ? 'Login failed. Please try again.' :
        'An error occurred during authentication.'
      );
    }
    
    if (redirectParam) {
      setRedirectTo(redirectParam);
    }
  }, [searchParams]);
  
  // Redirect if already logged in
  useEffect(() => {
    if (!isLoading && user) {
      router.push(redirectTo);
    }
  }, [user, isLoading, router, redirectTo]);
  
  if (isLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center p-4">
        <div className="text-sm text-gray-600">Loading...</div>
      </div>
    );
  }
  
  // Already authenticated - will redirect via effect
  if (user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center p-4">
        <div className="text-sm text-gray-600">Already logged in. Redirecting...</div>
      </div>
    );
  }
  
  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-4 bg-white">
      <div className="w-full max-w-xs p-6 space-y-4">
        <div className="text-center">
          <h1 className="text-xl font-medium text-gray-800">Sign In</h1>
          <p className="mt-1 text-xs text-gray-500">Sign in to access your workflows</p>
        </div>
        
        {error && (
          <div className="p-2 text-xs text-red-600 bg-red-50 rounded border border-red-100">
            {error}
          </div>
        )}
        
        <div className="flex flex-col space-y-3 mt-4">
          <div className="flex flex-col gap-2">
            {/* Current login provider */}
            <div className="text-xs text-gray-500 mb-1 text-center">Continue with</div>
            <LoginButton 
              variant="primary" 
              size="md" 
              className="w-full" 
              label="Google"
            />
            
            {/* Space for future providers */}
            {/* Example of how additional providers might look
            <LoginButton 
              variant="outline" 
              size="md" 
              className="w-full" 
              label="GitHub"
            />
            <LoginButton 
              variant="outline" 
              size="md" 
              className="w-full" 
              label="Microsoft"
            />
            */}
          </div>
          
          <div className="text-center text-xs text-gray-400 mt-4">
            By signing in, you agree to our Terms of Service and Privacy Policy.
          </div>
        </div>
      </div>
    </div>
  );
} 