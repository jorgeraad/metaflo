import React, { FC, ReactNode } from 'react';
import ErrorBoundary from './ErrorBoundary';
import PageLayout from './PageLayout';
import './PageWrapper.css';

interface PageWrapperProps {
    children: ReactNode;
    title?: ReactNode;
    actions?: ReactNode;
}

const PageWrapper: FC<PageWrapperProps> = ({ children, title, actions }) => {
    return (
        <ErrorBoundary>
            <PageLayout title={String(title || '')} actions={actions}>
                {children}
            </PageLayout>
        </ErrorBoundary>
    );
};

export default PageWrapper;