import { FC } from 'react';
import React from 'react';
import { TaskStatus, RunStatus } from '../types';

interface StatusBadgeProps {
    status: TaskStatus | RunStatus;
    size?: 'small' | 'medium' | 'large';
}

const StatusBadge: FC<StatusBadgeProps> = ({ status, size = 'medium' }) => {
    const getStatusColor = () => {
        switch (status) {
            case 'completed':
                return 'success';
            case 'failed':
                return 'error';
            case 'running':
                return 'running';
            case 'pending':
                return 'pending';
            default:
                return 'default';
        }
    };

    return (
        <span className={`status-badge status-${getStatusColor()} status-${size}`}>
            {status.charAt(0).toUpperCase() + status.slice(1)}
        </span>
    );
};

export default StatusBadge;