import { ReactNode } from 'react';
import { ThemeVariant, ThemeSize, ComponentVariant } from '../types/theme';

export interface BaseComponentProps {
    className?: string;
    children?: ReactNode;
    testId?: string;
}

export interface ButtonProps extends BaseComponentProps {
    variant?: ThemeVariant;
    size?: ThemeSize;
    disabled?: boolean;
    loading?: boolean;
    onClick?: () => void;
}

export interface CardProps extends BaseComponentProps {
    variant?: ComponentVariant;
    title?: string;
    subtitle?: string;
    icon?: ReactNode;
    animationDelay?: number;
}

export interface InputProps extends BaseComponentProps {
    name: string;
    label?: string;
    value?: string | number;
    type?: 'text' | 'number' | 'password' | 'email' | 'date';
    error?: string;
    required?: boolean;
    placeholder?: string;
    onChange?: (value: string) => void;
    onBlur?: () => void;
}

export interface SelectProps extends Omit<InputProps, 'type'> {
    options: Array<{ value: string; label: string }>;
    name: string;
}