import { FC, ButtonHTMLAttributes } from 'react';
import React from 'react';
import './Button.css';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: 'primary' | 'secondary' | 'ghost' | 'outline' | 'danger';
    size?: 'small' | 'medium' | 'large';
    icon?: React.ReactNode;
}

const Button: FC<ButtonProps> = ({
    variant = 'primary',
    size = 'medium',
    className = '',
    children,
    icon,
    ...props
}) => {
    const baseClass = 'button';
    const variantClass = `button-${variant}`;
    const sizeClass = `button-${size}`;
    const iconClass = icon ? 'button-with-icon' : '';

    return (
        <button
            className={`${baseClass} ${variantClass} ${sizeClass} ${iconClass} ${className}`}
            {...props}
        >
            {icon && <span className="button-icon">{icon}</span>}
            {children}
        </button>
    );
};

export default Button;