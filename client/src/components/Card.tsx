import { FC, HTMLAttributes } from 'react';
import React from 'react';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
    variant?: 'default' | 'feature' | 'workflow';
    animationDelay?: number;
    icon?: React.ReactNode;
    title?: string;
    subtitle?: string;
}

const Card: FC<CardProps> = ({
    variant = 'default',
    animationDelay,
    icon,
    title,
    subtitle,
    children,
    className = '',
    style,
    ...props
}) => {
    const baseClass = 'card';
    const variantClass = `card-${variant}`;
    const animationStyle = animationDelay !== undefined ?
        { ...style, '--animation-order': animationDelay } : style;

    return (
        <div
            className={`${baseClass} ${variantClass} ${className}`}
            style={animationStyle}
            {...props}
        >
            {icon && <div className="card-icon">{icon}</div>}
            {title && <h3 className="card-title">{title}</h3>}
            {subtitle && <div className="card-subtitle">{subtitle}</div>}
            <div className="card-content">
                {children}
            </div>
        </div>
    );
};

export default Card;