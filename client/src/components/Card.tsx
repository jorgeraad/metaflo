import { FC, HTMLAttributes } from 'react';
import React from 'react';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
    variant?: 'default' | 'workflow' | 'code';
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

    const baseStyles = 'rounded-lg shadow-sm overflow-hidden';
    const variantStyles = {
        default: 'bg-white border border-gray-200',
        workflow: 'bg-white border border-gray-200 hover:border-blue-500 transition-colors duration-200',
        code: 'bg-[#1e1e1e] border border-gray-700'
    };

    return (
        <div
            className={`${baseClass} ${variantClass} ${baseStyles} ${variantStyles[variant]} ${className}`}
            style={animationStyle}
            {...props}
        >
            {icon && <div className="card-icon">{icon}</div>}
            {(title || subtitle) && (
                <div className="p-4 border-b border-gray-200">
                    {title && <h3 className="text-lg font-semibold text-gray-900">{title}</h3>}
                    {subtitle && <p className="mt-1 text-sm text-gray-500">{subtitle}</p>}
                </div>
            )}
            <div className={variant === 'code' ? 'p-0' : 'p-4'}>
                {children}
            </div>
        </div>
    );
};

export default Card;