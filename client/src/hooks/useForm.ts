import { useState, useCallback } from 'react';
import { FormState, FormValidation } from '../types';

interface UseFormOptions<T> {
    initialValues: T;
    validationSchema?: FormValidation;
    onSubmit?: (values: T) => Promise<void> | void;
}

interface UseFormReturn<T> {
    values: T;
    errors: Record<string, string>;
    touched: Record<string, boolean>;
    isSubmitting: boolean;
    handleChange: (name: string, value: any) => void;
    handleBlur: (name: string) => void;
    handleSubmit: (e: React.FormEvent) => void;
    setFieldValue: (name: string, value: any) => void;
    setFieldTouched: (name: string, isTouched: boolean) => void;
    resetForm: () => void;
}

export function useForm<T extends Record<string, any>>({
    initialValues,
    validationSchema,
    onSubmit
}: UseFormOptions<T>): UseFormReturn<T> {
    const [values, setValues] = useState<T>(initialValues);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [touched, setTouched] = useState<Record<string, boolean>>({});
    const [isSubmitting, setIsSubmitting] = useState(false);

    const validateField = useCallback((name: string, value: any) => {
        if (validationSchema && validationSchema[name]) {
            const error = validationSchema[name](value);
            setErrors(prev => ({
                ...prev,
                [name]: error || ''
            }));
            return !error;
        }
        return true;
    }, [validationSchema]);

    const handleChange = useCallback((name: string, value: any) => {
        setValues(prev => ({
            ...prev,
            [name]: value
        }));
        validateField(name, value);
    }, [validateField]);

    const handleBlur = useCallback((name: string) => {
        setTouched(prev => ({
            ...prev,
            [name]: true
        }));
        validateField(name, values[name]);
    }, [validateField, values]);

    const validateForm = useCallback(() => {
        if (!validationSchema) return true;

        const newErrors: Record<string, string> = {};
        let isValid = true;

        Object.keys(values).forEach(key => {
            if (validationSchema[key]) {
                const error = validationSchema[key](values[key]);
                if (error) {
                    newErrors[key] = error;
                    isValid = false;
                }
            }
        });

        setErrors(newErrors);
        return isValid;
    }, [validationSchema, values]);

    const handleSubmit = useCallback(async (e: React.FormEvent) => {
        e.preventDefault();

        if (!validateForm()) return;

        setIsSubmitting(true);
        try {
            if (onSubmit) {
                await onSubmit(values);
            }
        } finally {
            setIsSubmitting(false);
        }
    }, [validateForm, values, onSubmit]);

    const setFieldValue = useCallback((name: string, value: any) => {
        handleChange(name, value);
    }, [handleChange]);

    const setFieldTouched = useCallback((name: string, isTouched: boolean) => {
        setTouched(prev => ({
            ...prev,
            [name]: isTouched
        }));
    }, []);

    const resetForm = useCallback(() => {
        setValues(initialValues);
        setErrors({});
        setTouched({});
        setIsSubmitting(false);
    }, [initialValues]);

    return {
        values,
        errors,
        touched,
        isSubmitting,
        handleChange,
        handleBlur,
        handleSubmit,
        setFieldValue,
        setFieldTouched,
        resetForm
    };
}