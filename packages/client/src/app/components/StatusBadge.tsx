import { FC } from 'react';
import React from 'react';
import { TaskStatus, RunStatus } from '../types';
import './StatusBadge.css';

interface StatusBadgeProps {
    status: TaskStatus | RunStatus;
    size?: 'small' | 'medium' | 'large';
}

const StatusBadge: FC<StatusBadgeProps> = ({ status, size = 'medium' }) => {
    const getStatusColor = () => {
        switch (status) {
            case 'COMPLETED':
                return 'success';
            case 'FAILED':
                return 'error';
            case 'RUNNING':
                return 'running';
            case 'PENDING':
                return 'pending';
            default:
                return 'default';
        }
    };

    return (
        <span className={`status-badge status-${getStatusColor()} status-${size}`}>
            {status.charAt(0).toUpperCase() + status.slice(1).toLowerCase()}
        </span>
    );
};

export default StatusBadge;