"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

// Define the User interface
export interface User {
  id: string;
  email: string;
  name: string;
}

// Define the AuthContext interface
interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  error: Error | null;
}

// Create the context with a default value
const AuthContext = createContext<AuthContextType>({
  user: null,
  isLoading: true,
  error: null,
});

/**
 * Custom hook to access the authentication context.
 */
export function useAuth() {
  return useContext(AuthContext);
}

interface UserProviderProps {
  initialUser: User | null;
  children: React.ReactNode;
}

/**
 * Authentication provider component.
 * Manages the user state and provides it to child components.
 */
export function UserProvider({ initialUser, children }: UserProviderProps) {
  const [user, setUser] = useState<User | null>(initialUser);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<Error | null>(null);

  // You can add additional logic here for refreshing the user state
  // or handling session updates if needed

  // Provide the context value to children
  return (
    <AuthContext.Provider value={{ user, isLoading, error }}>
      {children}
    </AuthContext.Provider>
  );
}

/**
 * HOC to protect routes that require authentication.
 * Redirects to login if the user is not authenticated.
 */
export function withAuth<P extends object>(
  Component: React.ComponentType<P>
): React.ComponentType<P> {
  return function ProtectedRoute(props: P) {
    const { user, isLoading } = useAuth();
    
    // If authentication is still loading, show a loading indicator
    if (isLoading) {
      return <div>Loading...</div>;
    }
    
    // If not authenticated, show a message or redirect
    if (!user) {
      return (
        <div className="flex flex-col items-center justify-center min-h-screen p-4">
          <h1 className="text-xl font-bold mb-4">Authentication Required</h1>
          <p className="mb-6">You need to be logged in to access this page.</p>
          <a
            href="/"
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            Go to Home
          </a>
        </div>
      );
    }
    
    // If authenticated, render the protected component
    return <Component {...props} />;
  };
} 