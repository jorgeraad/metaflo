import './globals.css';
import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import ParticleBackground from './components/ParticleBackground';
import Navigation from './components/Navigation';
import { ApolloWrapper } from './apollo-provider';

export const metadata: Metadata = {
  title: 'Metaflo',
  description: 'Workflow management application',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <ApolloWrapper>
          <div className="App">
            <ParticleBackground />
            <Navigation />
            <main className="main-content">
              {children}
            </main>
          </div>
        </ApolloWrapper>
      </body>
    </html>
  );
} 