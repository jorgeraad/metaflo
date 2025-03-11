export class WorkflowValidationError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'WorkflowValidationError';
    }
}

export class WorkflowExecutionError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'WorkflowExecutionError';
    }
}