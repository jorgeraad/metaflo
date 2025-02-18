import { FC } from 'react';
import React from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { ApolloProvider } from '@apollo/client';
import './App.css';
import './components/components.css';

// Import components
import ErrorBoundary from './components/ErrorBoundary';
import Button from './components/Button';
import ParticleBackground from './components/ParticleBackground';

// Import pages
import HomePage from './pages/HomePage';
import WorkflowListPage from './pages/WorkflowListPage';
import CreateWorkflowPage from './pages/CreateWorkflowPage';
import WorkflowDetailsPage from './pages/WorkflowDetailsPage';
import EditWorkflowPage from './pages/EditWorkflowPage';
import WorkflowRunsPage from './pages/WorkflowRunsPage';
import RunDetailsPage from './pages/RunDetailsPage';
import RunWorkflowPage from './pages/RunWorkflowPage';

// Import Apollo client
import { client } from './services/workflowService';

const NavLink: FC<{ to: string; children: React.ReactNode }> = ({ to, children }) => {
    const location = useLocation();
    const isActive = location.pathname === to;

    return (
        <Link to={to} className={`nav-link ${isActive ? 'active' : ''}`}>
            {children}
        </Link>
    );
};

const AppRoutes: FC = () => {
    const location = useLocation();

    return (
        <AnimatePresence mode="wait">
            <Routes location={location} key={location.pathname}>
                <Route path="/" element={
                    <ErrorBoundary>
                        <HomePage />
                    </ErrorBoundary>
                } />
                <Route path="/workflows" element={
                    <ErrorBoundary>
                        <WorkflowListPage />
                    </ErrorBoundary>
                } />
                <Route path="/workflows/create" element={
                    <ErrorBoundary>
                        <CreateWorkflowPage />
                    </ErrorBoundary>
                } />
                <Route path="/workflows/:workflowId" element={
                    <ErrorBoundary>
                        <WorkflowDetailsPage />
                    </ErrorBoundary>
                } />
                <Route path="/workflows/:workflowId/edit" element={
                    <ErrorBoundary>
                        <EditWorkflowPage />
                    </ErrorBoundary>
                } />
                <Route path="/workflows/:workflowId/runs" element={
                    <ErrorBoundary>
                        <WorkflowRunsPage />
                    </ErrorBoundary>
                } />
                <Route path="/workflows/:workflowId/run" element={
                    <ErrorBoundary>
                        <RunWorkflowPage />
                    </ErrorBoundary>
                } />
                <Route path="/workflows/:workflowId/runs/:runId" element={
                    <ErrorBoundary>
                        <RunDetailsPage />
                    </ErrorBoundary>
                } />
            </Routes>
        </AnimatePresence>
    );
};

const App: FC = () => {
    return (
        <ApolloProvider client={client}>
            <Router>
                <div className="App">
                    <ParticleBackground />
                    <nav className="main-nav">
                        <div className="nav-brand">
                            <Link to="/" className="brand-link">
                                <span className="gradient-text">Metaflo</span>
                            </Link>
                        </div>
                        <div className="nav-links">
                            <NavLink to="/workflows">Workflows</NavLink>
                            <NavLink to="/workflows/create">Create Workflow</NavLink>
                        </div>
                        <div className="nav-actions">
                            <Button variant="ghost" size="small">
                                Documentation
                            </Button>
                        </div>
                    </nav>

                    <main className="main-content">
                        <ErrorBoundary>
                            <AppRoutes />
                        </ErrorBoundary>
                    </main>
                </div>
            </Router>
        </ApolloProvider>
    );
}

export default App;