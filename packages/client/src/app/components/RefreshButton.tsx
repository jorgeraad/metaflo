import React, { FC, useState } from 'react';
import Button from './Button';
import './RefreshButton.css';

interface RefreshButtonProps {
    onRefresh: () => void;
    size?: 'small' | 'medium' | 'large';
    variant?: 'primary' | 'secondary' | 'ghost';
    label?: string;
}

const RefreshButton: FC<RefreshButtonProps> = ({
    onRefresh,
    size = 'small',
    variant = 'secondary',
    label = 'Refresh'
}) => {
    const [isRefreshing, setIsRefreshing] = useState(false);

    const handleRefresh = async () => {
        setIsRefreshing(true);
        try {
            await onRefresh();
        } finally {
            // Reset the loading state after a short delay for UX
            setTimeout(() => {
                setIsRefreshing(false);
            }, 500);
        }
    };

    return (
        <Button
            variant={variant}
            size={size}
            onClick={handleRefresh}
            disabled={isRefreshing}
            className={`refresh-button ${isRefreshing ? 'refreshing' : ''}`}
        >
            <span className="refresh-icon">
                {isRefreshing ? '↻' : '↻'}
            </span>
            {label && <span className="refresh-label">{label}</span>}
        </Button>
    );
};

export default RefreshButton; 