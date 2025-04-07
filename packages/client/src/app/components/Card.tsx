'use client';

import React, { ReactNode } from 'react';
import './Card.css';

export interface CardProps {
  children: ReactNode;
  title?: string;
  subtitle?: string;
  icon?: ReactNode;
  variant?: 'default' | 'primary' | 'workflow' | 'glass';
  status?: 'active' | 'inactive' | 'pending' | 'completed' | 'failed';
  footer?: ReactNode;
  className?: string;
  onClick?: () => void;
}

const Card = ({
  children,
  title,
  subtitle,
  icon,
  variant = 'default',
  status,
  footer,
  className = '',
  onClick,
}: CardProps) => {
  const cardClassName = `card card-${variant} ${className} ${onClick ? 'clickable' : ''}`;
  
  return (
    <div className={cardClassName} onClick={onClick}>
      {(title || icon || status) && (
        <div className="card-header">
          {icon && <div className="card-icon">{icon}</div>}
          <div className="card-header-text">
            {title && <h3 className="card-title">{title}</h3>}
            {subtitle && <div className="card-subtitle">{subtitle}</div>}
          </div>
          {status && <div className={`status-badge ${status}`}>{status}</div>}
        </div>
      )}
      <div className="card-body">{children}</div>
      {footer && <div className="card-footer">{footer}</div>}
    </div>
  );
};

export default Card;