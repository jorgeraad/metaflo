import { ReactNode } from 'react';

// Workflow Domain Types
export interface Workflow {
    id: string;
    name: string;
    description: string;
    lastRun?: string;
    status: WorkflowStatus;
    tasks: WorkflowTask[];
    createdAt: string;
    updatedAt: string;
}

export interface WorkflowTask {
    id: string;
    type: 'llm' | 'search' | 'custom';
    name: string;
    config: Record<string, any>;
    dependsOn: string[];
}

// Run Domain Types
export interface WorkflowRun {
    id: string;
    workflowId: string;
    status: RunStatus;
    startedAt: string;
    completedAt?: string;
    duration?: string;
    tasks: TaskRun[];
}

export interface TaskRun {
    id: string;
    taskId: string;
    status: TaskStatus;
    startedAt?: string;
    completedAt?: string;
    output?: any;
    error?: string;
}

// Theme and Style Types
export type ThemeVariant = 'primary' | 'secondary' | 'ghost';
export type ThemeSize = 'small' | 'medium' | 'large';
export type ComponentVariant = 'default' | 'feature' | 'workflow';

// Status Types
export type WorkflowStatus = 'ready' | 'running' | 'failed' | 'completed';
export type RunStatus = 'running' | 'completed' | 'failed';
export type TaskStatus = 'pending' | 'running' | 'completed' | 'failed';

// Component Props Types
export interface CardProps {
    variant?: ComponentVariant;
    title?: string;
    subtitle?: string;
    icon?: ReactNode;
    children: ReactNode;
    className?: string;
    animationDelay?: number;
}

export interface ButtonProps {
    variant?: ThemeVariant;
    size?: ThemeSize;
    disabled?: boolean;
    loading?: boolean;
    children: ReactNode;
    className?: string;
    onClick?: () => void;
}

export interface FormFieldProps {
    label?: string;
    error?: string;
    required?: boolean;
    className?: string;
}

export interface TimelineEventProps {
    id: string;
    title: string;
    description?: string;
    timestamp: string;
    status: TaskStatus;
    details?: ReactNode;
}

// API Response Types
export interface ApiResponse<T> {
    success: boolean;
    data?: T;
    error?: string;
}

// Error Types
export interface AppError extends Error {
    code?: string;
    details?: Record<string, any>;
}

// Navigation Types
export interface BreadcrumbItem {
    label: string;
    path: string;
}

// Animation Types
export interface AnimationConfig {
    initial?: Record<string, any>;
    animate?: Record<string, any>;
    exit?: Record<string, any>;
    transition?: Record<string, any>;
}

// Data Loading Types
export interface LoadingState<T> {
    data: T | null;
    isLoading: boolean;
    error: Error | null;
}

// Form Types
export interface FormValidation {
    [key: string]: (value: any) => string | undefined;
}

export interface FormState {
    values: Record<string, any>;
    errors: Record<string, string>;
    touched: Record<string, boolean>;
}