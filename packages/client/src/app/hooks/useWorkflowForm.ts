import { useForm } from './useForm';
import { Workflow } from '../types';

interface WorkflowFormData {
    name: string;
    description: string;
    workflowConfig: Record<string, any>;
}

const workflowValidationSchema = {
    name: (value: string) => {
        if (!value) return 'Name is required';
        if (value.length < 3) return 'Name must be at least 3 characters';
        return '';
    },
    description: (value: string) => {
        if (!value) return 'Description is required';
        return '';
    },
    workflowConfig: (value: Record<string, any>) => {
        if (!value || Object.keys(value).length === 0) {
            return 'Workflow configuration is required';
        }
        return '';
    }
};

export function useWorkflowForm(initialWorkflow?: Partial<WorkflowFormData>) {
    return useForm<WorkflowFormData>({
        initialValues: {
            name: initialWorkflow?.name || '',
            description: initialWorkflow?.description || '',
            workflowConfig: initialWorkflow?.workflowConfig || {}
        },
        validationSchema: workflowValidationSchema
    });
}