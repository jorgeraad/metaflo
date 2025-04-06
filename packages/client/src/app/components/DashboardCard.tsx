"use client";

import React, { ReactNode } from 'react';
import './DashboardCard.css';

interface DashboardCardProps {
    title: string;
    icon?: ReactNode;
    children: ReactNode;
    variant?: 'default' | 'primary' | 'secondary' | 'glass' | 'gradient';
    metric?: string | number;
    metricLabel?: string;
    trend?: {
        value: number;
        label?: string;
        direction: 'up' | 'down' | 'neutral';
    };
    footer?: ReactNode;
    actions?: ReactNode;
    loading?: boolean;
    className?: string;
}

const DashboardCard: React.FC<DashboardCardProps> = ({
    title,
    icon,
    children,
    variant = 'default',
    metric,
    metricLabel,
    trend,
    footer,
    actions,
    loading = false,
    className = '',
}) => {
    const cardClassName = `dashboard-card ${
        variant !== 'default' ? `dashboard-card-${variant}` : ''
    } ${loading ? 'dashboard-card-loading' : ''} ${className}`;

    const renderTrend = () => {
        if (!trend) return null;
        
        const { value, label, direction } = trend;
        const prefix = direction === 'up' ? '+' : direction === 'down' ? '-' : '';
        const absoluteValue = Math.abs(value);
        
        return (
            <div className={`dashboard-card-trend trend-${direction}`}>
                {direction === 'up' ? '↑' : direction === 'down' ? '↓' : '→'}{' '}
                {prefix}{absoluteValue}%
                {label && ` ${label}`}
            </div>
        );
    };

    return (
        <div className={cardClassName}>
            <div className="dashboard-card-header">
                <h3 className="dashboard-card-title">
                    {icon && <span className="dashboard-card-title-icon">{icon}</span>}
                    {title}
                </h3>
                {actions && <div className="dashboard-card-actions">{actions}</div>}
            </div>

            <div className="dashboard-card-content">
                {metric && (
                    <div className="dashboard-card-metric">
                        {metric}
                        {metricLabel && (
                            <span className="dashboard-card-metric-label">{metricLabel}</span>
                        )}
                    </div>
                )}
                
                {renderTrend()}
                
                {children}
            </div>

            {footer && <div className="dashboard-card-footer">{footer}</div>}
        </div>
    );
};

export default DashboardCard; 