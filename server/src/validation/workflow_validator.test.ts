import { WorkflowValidator } from './workflow_validator';
import { WorkflowValidationError } from '../../../shared/errors';
import { WorkflowConfig, Value, ParameterMapping, TaskConfig } from '../../../shared/types';

describe('WorkflowValidator', () => {
    describe('validateWorkflow', () => {
        it('accepts valid workflow configurations', () => {
            const validator = new WorkflowValidator();
            const config: WorkflowConfig = {
                id: 'test-workflow',
                inputs: [
                    { valueId: 'input1', parameterName: 'in1', description: 'Input 1' }
                ],
                outputs: [
                    { valueId: 'output1', parameterName: 'out1', description: 'Output 1' }
                ],
                tasks: [
                    {
                        id: 'task1',
                        type: 'LLM',
                        inputs: [
                            { valueId: 'input1', parameterName: 'param1', description: 'Task Input' }
                        ],
                        outputs: [
                            { valueId: 'output1', parameterName: 'result', description: 'Task Output' }
                        ]
                    }
                ]
            };

            expect(() => validator.validateWorkflow(config)).not.toThrow();
        });

        it('rejects workflow with invalid schema', () => {
            const validator = new WorkflowValidator();
            const invalidConfig = {
                id: 'test-workflow',
                // Missing required properties
                tasks: []
            } as unknown as WorkflowConfig;

            expect(() => validator.validateWorkflow(invalidConfig)).toThrow(WorkflowValidationError);
        });

        it('rejects workflow without an id', () => {
            const validator = new WorkflowValidator();
            const config: WorkflowConfig = {
                id: '', // Empty ID
                inputs: [],
                outputs: [],
                tasks: []
            };

            expect(() => validator.validateWorkflow(config)).toThrow('missing id');
        });

        it('validates uniqueness of task IDs', () => {
            const validator = new WorkflowValidator();
            const config: WorkflowConfig = {
                id: 'test-workflow',
                inputs: [],
                outputs: [],
                tasks: [
                    { id: 'task1', type: 'LLM', inputs: [], outputs: [] },
                    { id: 'task1', type: 'LLM', inputs: [], outputs: [] }, // Duplicate ID
                ]
            };

            expect(() => validator.validateWorkflow(config)).toThrow(/Duplicate task ID/);
        });

        it('detects cycles in task dependencies', () => {
            const validator = new WorkflowValidator();
            const config: WorkflowConfig = {
                id: 'test-workflow',
                inputs: [],
                outputs: [{ valueId: 'output1', parameterName: 'out', description: 'Output' }],
                tasks: [
                    {
                        id: 'task1',
                        type: 'LLM',
                        inputs: [
                            { valueId: 'value2', parameterName: 'in', description: 'Input' }
                        ],
                        outputs: [
                            { valueId: 'value1', parameterName: 'out', description: 'Output' }
                        ]
                    },
                    {
                        id: 'task2',
                        type: 'LLM',
                        inputs: [
                            { valueId: 'value1', parameterName: 'in', description: 'Input' }
                        ],
                        outputs: [
                            { valueId: 'value2', parameterName: 'out', description: 'Output' },
                            { valueId: 'output1', parameterName: 'final', description: 'Final Output' }
                        ]
                    }
                ]
            };

            expect(() => validator.validateWorkflow(config)).toThrow(/cycle/i);
        });

        it('validates that workflow outputs are produced', () => {
            const validator = new WorkflowValidator();
            const config: WorkflowConfig = {
                id: 'test-workflow',
                inputs: [],
                outputs: [
                    { valueId: 'missing-output', parameterName: 'out', description: 'Missing Output' }
                ],
                tasks: [
                    {
                        id: 'task1',
                        type: 'LLM',
                        inputs: [],
                        outputs: [
                            { valueId: 'different-value', parameterName: 'out', description: 'Different Value' }
                        ]
                    }
                ]
            };

            expect(() => validator.validateWorkflow(config)).toThrow(/Workflow output|missing-output/);
        });
    });

    describe('validateWorkflowInputs', () => {
        it('accepts valid workflow inputs', () => {
            const validator = new WorkflowValidator();
            const inputs: Value[] = [
                { metadata: { id: 'input1', description: 'Input 1' }, value: 'test value' }
            ];
            const inputMappings: ParameterMapping[] = [
                { valueId: 'input1', parameterName: 'param1', description: 'Input 1' }
            ];
            const tasks: TaskConfig[] = [
                {
                    id: 'task1',
                    type: 'LLM',
                    inputs: [
                        { valueId: 'input1', parameterName: 'in', description: 'Task Input' }
                    ],
                    outputs: [
                        { valueId: 'output1', parameterName: 'out', description: 'Task Output' }
                    ]
                }
            ];

            expect(() => validator.validateWorkflowInputs(inputs, inputMappings, tasks)).not.toThrow();
        });

        it('validates static input values', () => {
            const validator = new WorkflowValidator();
            const inputs: Value[] = [];
            const inputMappings: ParameterMapping[] = [];
            const tasks: TaskConfig[] = [
                {
                    id: 'task1',
                    type: 'LLM',
                    inputs: [
                        {
                            valueId: 'staticInput',
                            parameterName: 'in',
                            description: 'Static Input',
                            value: 'This is a static value'
                        }
                    ],
                    outputs: [
                        { valueId: 'output1', parameterName: 'out', description: 'Task Output' }
                    ]
                }
            ];

            expect(() => validator.validateWorkflowInputs(inputs, inputMappings, tasks)).not.toThrow();
        });

        it('rejects workflow with missing required input', () => {
            const validator = new WorkflowValidator();
            const inputs: Value[] = []; // No inputs provided
            const inputMappings: ParameterMapping[] = [
                { valueId: 'requiredInput', parameterName: 'param1', description: 'Required Input' }
            ];
            const tasks: TaskConfig[] = [
                {
                    id: 'task1',
                    type: 'LLM',
                    inputs: [
                        { valueId: 'requiredInput', parameterName: 'in', description: 'Required Input' }
                    ],
                    outputs: [
                        { valueId: 'output1', parameterName: 'out', description: 'Task Output' }
                    ]
                }
            ];

            expect(() => validator.validateWorkflowInputs(inputs, inputMappings, tasks)).toThrow();
        });

        it('rejects workflow with invalid task execution order', () => {
            const validator = new WorkflowValidator();
            const inputs: Value[] = [
                { metadata: { id: 'input1', description: 'Input 1' }, value: 'test value' }
            ];
            const inputMappings: ParameterMapping[] = [
                { valueId: 'input1', parameterName: 'param1', description: 'Input 1' }
            ];
            const tasks: TaskConfig[] = [
                {
                    id: 'task1',
                    type: 'LLM',
                    inputs: [
                        { valueId: 'missingValue', parameterName: 'in', description: 'Missing Input' }
                    ],
                    outputs: [
                        { valueId: 'output1', parameterName: 'out', description: 'Task Output' }
                    ]
                }
            ];

            expect(() => validator.validateWorkflowInputs(inputs, inputMappings, tasks)).toThrow();
        });

        it('handles complex dependency chains in tasks', () => {
            const validator = new WorkflowValidator();
            const inputs: Value[] = [
                { metadata: { id: 'startInput', description: 'Starting Input' }, value: 'initial value' }
            ];
            const inputMappings: ParameterMapping[] = [
                { valueId: 'startInput', parameterName: 'start', description: 'Starting Value' }
            ];
            const tasks: TaskConfig[] = [
                {
                    id: 'task1',
                    type: 'LLM',
                    inputs: [
                        { valueId: 'startInput', parameterName: 'in', description: 'Task 1 Input' }
                    ],
                    outputs: [
                        { valueId: 'midValue1', parameterName: 'out', description: 'Mid Value 1' }
                    ]
                },
                {
                    id: 'task2',
                    type: 'LLM',
                    inputs: [
                        { valueId: 'midValue1', parameterName: 'in', description: 'Task 2 Input' }
                    ],
                    outputs: [
                        { valueId: 'midValue2', parameterName: 'out', description: 'Mid Value 2' }
                    ]
                },
                {
                    id: 'task3',
                    type: 'LLM',
                    inputs: [
                        { valueId: 'midValue2', parameterName: 'in1', description: 'Task 3 Input 1' },
                        { valueId: 'startInput', parameterName: 'in2', description: 'Task 3 Input 2' }
                    ],
                    outputs: [
                        { valueId: 'finalValue', parameterName: 'out', description: 'Final Value' }
                    ]
                }
            ];

            expect(() => validator.validateWorkflowInputs(inputs, inputMappings, tasks)).not.toThrow();
        });
    });

    describe('validateWorkflowTasks', () => {
        test('should handle empty workflow tasks', () => {
            const validator = new WorkflowValidator();
            const config: WorkflowConfig = {
                id: 'test-workflow',
                inputs: [],
                outputs: [],
                tasks: []
            };

            // This should not throw with empty tasks
            expect(() => validator.validateWorkflow(config)).not.toThrow();
        });

        test('should validate task without mandatory dependencies', () => {
            const validator = new WorkflowValidator();
            const config: WorkflowConfig = {
                id: 'test-workflow',
                inputs: [],
                outputs: [],
                tasks: [{
                    id: 'task1',
                    type: 'LLM', // Changed from 'action' to 'LLM'
                    inputs: [],
                    outputs: []
                }]
            };

            // This should not throw
            expect(() => validator.validateWorkflow(config)).not.toThrow();
        });

        test('should validate task with undefined dependencies', () => {
            const validator = new WorkflowValidator();
            const config: WorkflowConfig = {
                id: 'test-workflow',
                inputs: [],
                outputs: [],
                tasks: [{
                    id: 'task1',
                    type: 'LLM',
                    inputs: [],
                    outputs: []
                    // No explicit dependencies
                }]
            };

            // This should not throw
            expect(() => validator.validateWorkflow(config)).not.toThrow();
        });
    });
});
