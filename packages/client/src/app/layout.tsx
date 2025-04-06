import './globals.css';
import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import ParticleBackground from './components/ParticleBackground';
import { ApolloWrapper } from './apollo-provider';
import { auth } from './auth/actions';
import { UserProvider } from './auth/components';
import { User } from './auth/components';
import Sidebar from './components/Sidebar';
import { ThemeProvider } from './theme/ThemeProvider';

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
            <ThemeProvider>
              <div className="App">
                {/* Background effects */}
                <div className="app-background"></div>
                <div className="noise-overlay"></div>
                
                {/* Decorative blobs */}
                <div className="bg-blob bg-blob-1"></div>
                <div className="bg-blob bg-blob-2"></div>
                
                <ParticleBackground />
                <div className="app-container">
                  <Sidebar />
                  <main className="main-content-with-sidebar">
                    {children}
                  </main>
                </div>
              </div>
            </ThemeProvider>
          </UserProvider>
        </ApolloWrapper>
      </body>
    </html>
  );
} 