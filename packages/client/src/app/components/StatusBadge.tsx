'use client';

import React from 'react';
import './StatusBadge.css';

export type StatusType = 
  | 'active' 
  | 'inactive' 
  | 'pending' 
  | 'completed' 
  | 'failed' 
  | 'running' 
  | 'error' 
  | 'success' 
  | 'waiting' 
  | 'disabled' 
  | 'in-progress';

interface StatusBadgeProps {
  status: StatusType;
  label?: string;
  size?: 'small' | 'default' | 'large';
  showDot?: boolean;
  icon?: React.ReactNode;
  className?: string;
}

const StatusBadge: React.FC<StatusBadgeProps> = ({ 
  status, 
  label, 
  size = 'default',
  showDot = true,
  icon,
  className = '' 
}) => {
  // Generate label from status if not provided
  const displayLabel = label || status.replace('-', ' ');
  
  // Generate size class
  const sizeClass = size === 'default' ? '' : `badge-${size}`;
  
  return (
    <span className={`status-badge ${status} ${sizeClass} ${className}`}>
      {icon && <span className="badge-icon">{icon}</span>}
      {displayLabel}
    </span>
  );
};

export default StatusBadge;