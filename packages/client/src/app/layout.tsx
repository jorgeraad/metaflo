import './globals.css';
import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import ParticleBackground from './components/ParticleBackground';
import Navigation from './components/Navigation';
import { ApolloWrapper } from './apollo-provider';
import { auth } from './auth/actions';
import { UserProvider } from './auth/components';
import { User } from './auth/components';

export const metadata: Metadata = {
  title: 'Metaflo',
  description: 'Workflow management application',
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Check if user is authenticated
  const userData = await auth();
  
  // Convert the auth result to a User object or null
  let user: User | null = null;
  
  // If we have user data and it's the correct structure, convert it to our User type
  if (userData && typeof userData === 'object' && 'type' in userData && userData.type === 'user') {
    // Transform the auth result to a User object
    // The userData.properties contains the actual user information
    const properties = userData.properties as any;
    
    // Map the properties to our User type, with defaults if properties are missing
    user = {
      id: properties?.id || '',
      email: properties?.email || '',
      name: properties?.name || '',
    };
  }
  
  return (
    <html lang="en">
      <body>
        <ApolloWrapper>
          <UserProvider initialUser={user}>
            <div className="App">
              <ParticleBackground />
              <Navigation />
              <main className="main-content">
                {children}
              </main>
            </div>
          </UserProvider>
        </ApolloWrapper>
      </body>
    </html>
  );
} 