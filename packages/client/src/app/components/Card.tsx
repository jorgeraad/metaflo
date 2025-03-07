import { FC, HTMLAttributes } from 'react';
import React, { ReactNode } from 'react';
import './Card.css';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
    variant?: 'default' | 'workflow' | 'code' | 'metric';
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

    const baseStyles = 'rounded-xl shadow-lg overflow-hidden backdrop-blur-sm';
    const variantStyles = {
        default: 'bg-white/95 border border-gray-100',
        workflow: 'bg-gradient-to-br from-white/95 to-gray-50/95 border border-gray-100 hover:shadow-xl hover:scale-[1.02] hover:border-blue-100 transition-all duration-300',
        code: 'bg-[#1e1e1e] border border-gray-700',
        metric: 'bg-white/95 border border-gray-100 text-center hover:border-blue-100 transition-all duration-300'
    };

    return (
        <div
            className={`${baseClass} ${variantClass} ${baseStyles} ${variantStyles[variant]} ${className}`}
            style={animationStyle}
            {...props}
        >
            {(title || subtitle || icon) && (
                <div className="p-5 border-b border-gray-100">
                    <div className="flex items-center gap-3">
                        {icon && <div className="card-icon text-blue-600">{icon}</div>}
                        <div>
                            {title && <h3 className="text-lg font-semibold text-gray-900 leading-tight">{title}</h3>}
                            {subtitle && <p className="mt-1 text-sm text-gray-500 font-medium">{subtitle}</p>}
                        </div>
                    </div>
                </div>
            )}
            <div className={variant === 'code' ? 'p-0' : 'p-5'}>
                {children}
            </div>
        </div>
    );
};

export default Card;