import { FC, InputHTMLAttributes, TextareaHTMLAttributes } from 'react';
import React from 'react';
import './FormControls.css';

// Input component
interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
    label?: string;
    error?: string;
}

export const Input: FC<InputProps> = ({
    label,
    error,
    className = '',
    ...props
}) => {
    return (
        <div className="form-field">
            {label && <label className="form-label">{label}</label>}
            <input className={`form-input ${error ? 'has-error' : ''} ${className}`} {...props} />
            {error && <span className="form-error">{error}</span>}
        </div>
    );
};

// Textarea component
interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
    label?: string;
    error?: string;
}

export const TextArea: FC<TextAreaProps> = ({
    label,
    error,
    className = '',
    ...props
}) => {
    return (
        <div className="form-field">
            {label && <label className="form-label">{label}</label>}
            <textarea className={`form-textarea ${error ? 'has-error' : ''} ${className}`} {...props} />
            {error && <span className="form-error">{error}</span>}
        </div>
    );
};

// Select component
interface SelectOption {
    value: string;
    label: string;
}

interface SelectProps extends InputHTMLAttributes<HTMLSelectElement> {
    options: SelectOption[];
    label?: string;
    error?: string;
}

export const Select: FC<SelectProps> = ({
    options,
    label,
    error,
    className = '',
    ...props
}) => {
    return (
        <div className="form-field">
            {label && <label className="form-label">{label}</label>}
            <select className={`form-select ${error ? 'has-error' : ''} ${className}`} {...props}>
                {options.map(option => (
                    <option key={option.value} value={option.value}>
                        {option.label}
                    </option>
                ))}
            </select>
            {error && <span className="form-error">{error}</span>}
        </div>
    );
};