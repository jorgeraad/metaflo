import { WorkflowStructureValidator } from './workflow_structure_validator';
import { WorkflowValidationError } from '../../../shared/errors';
import { WorkflowConfig, Value, ParameterMapping, TaskConfig } from '../../../shared/types';
import { DependencyGraph } from './dependency_graph';

describe('WorkflowStructureValidator', () => {
    describe('validateUniqueTaskIds', () => {
        it('passes with unique task IDs', () => {
            const validator = new WorkflowStructureValidator();
            const config: WorkflowConfig = {
                id: 'test-workflow',
                inputs: [],
                outputs: [],
                tasks: [
                    { id: 'task1', type: 'LLM', inputs: [], outputs: [] },
                    { id: 'task2', type: 'LLM', inputs: [], outputs: [] },
                ]
            };

            expect(() => validator.validateUniqueTaskIds(config)).not.toThrow();
        });

        it('throws error with duplicate task IDs', () => {
            const validator = new WorkflowStructureValidator();
            const config: WorkflowConfig = {
                id: 'test-workflow',
                inputs: [],
                outputs: [],
                tasks: [
                    { id: 'task1', type: 'LLM', inputs: [], outputs: [] },
                    { id: 'task1', type: 'LLM', inputs: [], outputs: [] },
                ]
            };

            expect(() => validator.validateUniqueTaskIds(config)).toThrow(/Duplicate task ID: task1/);
        });
    });

    describe('validateValueProduction', () => {
        it('passes when all required values are produced', () => {
            const validator = new WorkflowStructureValidator();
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
                            { valueId: 'input1', parameterName: 'param1', description: 'Param 1' }
                        ],
                        outputs: [
                            { valueId: 'output1', parameterName: 'result', description: 'Result' }
                        ]
                    }
                ]
            };

            expect(() => validator.validateValueProduction(config)).not.toThrow();
        });

        it('throws when a required value has no producer', () => {
            const validator = new WorkflowStructureValidator();
            const config: WorkflowConfig = {
                id: 'test-workflow',
                inputs: [],
                outputs: [
                    { valueId: 'missing', parameterName: 'out1', description: 'Missing Output' }
                ],
                tasks: []
            };

            expect(() => validator.validateValueProduction(config)).toThrow(WorkflowValidationError);
        });

        it('accepts static values as valid inputs', () => {
            const validator = new WorkflowStructureValidator();
            const config: WorkflowConfig = {
                id: 'test-workflow',
                inputs: [],
                outputs: [
                    { valueId: 'output1', parameterName: 'out1', description: 'Output 1' }
                ],
                tasks: [
                    {
                        id: 'task1',
                        type: 'LLM',
                        inputs: [
                            {
                                valueId: 'static1',
                                parameterName: 'param1',
                                description: 'Static',
                                value: 'Static Value'
                            }
                        ],
                        outputs: [
                            { valueId: 'output1', parameterName: 'result', description: 'Result' }
                        ]
                    }
                ]
            };

            expect(() => validator.validateValueProduction(config)).not.toThrow();
        });
    });

    describe('validateWorkflowStructure', () => {
        it('passes for linear task dependencies', () => {
            const validator = new WorkflowStructureValidator();
            const config: WorkflowConfig = {
                id: 'test-workflow',
                inputs: [
                    { valueId: 'start', parameterName: 'start', description: 'Start' }
                ],
                outputs: [
                    { valueId: 'final', parameterName: 'final', description: 'Final' }
                ],
                tasks: [
                    {
                        id: 'task1',
                        type: 'LLM',
                        inputs: [
                            { valueId: 'start', parameterName: 'in', description: 'Input' }
                        ],
                        outputs: [
                            { valueId: 'middle', parameterName: 'out', description: 'Middle' }
                        ]
                    },
                    {
                        id: 'task2',
                        type: 'LLM',
                        inputs: [
                            { valueId: 'middle', parameterName: 'in', description: 'Input' }
                        ],
                        outputs: [
                            { valueId: 'final', parameterName: 'out', description: 'Output' }
                        ]
                    }
                ]
            };

            expect(() => validator.validateWorkflowStructure(config)).not.toThrow();
        });

        it('throws on cyclic dependencies', () => {
            const validator = new WorkflowStructureValidator();
            const config: WorkflowConfig = {
                id: 'test-workflow',
                inputs: [],
                outputs: [
                    { valueId: 'output1', parameterName: 'out1', description: 'Output 1' }
                ],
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
                            { valueId: 'value2', parameterName: 'out', description: 'Output' }
                        ]
                    }
                ]
            };

            expect(() => validator.validateWorkflowStructure(config)).toThrow(/cycle/i);
        });

        test('should validate a workflow with no tasks', () => {
            const validator = new WorkflowStructureValidator();
            const workflow: WorkflowConfig = {
                id: 'empty-workflow',
                inputs: [],
                outputs: [],
                tasks: []
            };

            // This will not throw if valid
            expect(() => validator.validateWorkflowStructure(workflow)).not.toThrow();
        });
    });

    describe('validateTaskExecutionOrder', () => {
        it('validates correct execution order', () => {
            const validator = new WorkflowStructureValidator();
            const tasks: TaskConfig[] = [
                {
                    id: 'task1',
                    type: 'LLM',
                    inputs: [],
                    outputs: [
                        { valueId: 'mid', parameterName: 'out', description: 'Output' }
                    ]
                },
                {
                    id: 'task2',
                    type: 'LLM',
                    inputs: [
                        { valueId: 'mid', parameterName: 'in', description: 'Input' }
                    ],
                    outputs: [
                        { valueId: 'final', parameterName: 'out', description: 'Output' }
                    ]
                }
            ];

            const inputs: Value[] = [
                { metadata: { id: 'start', description: 'Start' }, value: 'initial' }
            ];

            expect(() => validator.validateTaskExecutionOrder(tasks, inputs)).not.toThrow();
        });

        it('throws when tasks cannot be executed due to missing values', () => {
            const validator = new WorkflowStructureValidator();
            const tasks: TaskConfig[] = [
                {
                    id: 'task1',
                    type: 'LLM',
                    inputs: [
                        { valueId: 'missing', parameterName: 'in', description: 'Missing Input' }
                    ],
                    outputs: [
                        { valueId: 'output1', parameterName: 'out', description: 'Output' }
                    ]
                }
            ];

            const inputs: Value[] = [];

            expect(() => validator.validateTaskExecutionOrder(tasks, inputs))
                .toThrow(/Unable to execute all tasks/);
        });
    });
});
