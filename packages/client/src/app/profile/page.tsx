"use client";

import { ProtectedRoute, useAuth } from '../auth/components';
import { LogoutButton } from '../auth/components';

export default function ProfilePage() {
  // Wrap the entire content in a ProtectedRoute to ensure authentication
  return (
    <ProtectedRoute>
      <ProfileContent />
    </ProtectedRoute>
  );
}

// The actual content of the profile page
function ProfileContent() {
  const { user } = useAuth();
  
  return (
    <div className="container mx-auto p-8">
      <div className="max-w-2xl mx-auto bg-white rounded-lg shadow-md overflow-hidden">
        <div className="p-8">
          <h1 className="text-2xl font-bold mb-6">Your Profile</h1>
          
          <div className="space-y-6">
            <div className="flex items-center space-x-4">
              <div className="h-16 w-16 rounded-full bg-blue-100 flex items-center justify-center text-2xl font-bold text-blue-700">
                {user?.name.charAt(0).toUpperCase() || user?.email.charAt(0).toUpperCase()}
              </div>
              <div>
                <h2 className="text-xl font-semibold">{user?.name || 'User'}</h2>
                <p className="text-gray-500">{user?.email}</p>
              </div>
            </div>
            
            <div className="border-t border-gray-200 pt-6">
              <h3 className="text-lg font-medium mb-4">Account Information</h3>
              <dl className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2">
                <div>
                  <dt className="text-sm font-medium text-gray-500">User ID</dt>
                  <dd className="mt-1 text-sm text-gray-900">{user?.id}</dd>
                </div>
                <div>
                  <dt className="text-sm font-medium text-gray-500">Email</dt>
                  <dd className="mt-1 text-sm text-gray-900">{user?.email}</dd>
                </div>
                <div>
                  <dt className="text-sm font-medium text-gray-500">Name</dt>
                  <dd className="mt-1 text-sm text-gray-900">{user?.name || 'Not provided'}</dd>
                </div>
              </dl>
            </div>
            
            <div className="flex justify-end space-x-4 pt-6 border-t border-gray-200">
              <LogoutButton 
                variant="outline" 
                label="Sign Out" 
                className="px-6" 
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
} 