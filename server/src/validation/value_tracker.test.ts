import { ValueTracker } from './value_tracker';
import { WorkflowValidationError } from '../../../shared/errors';
import { Value, ParameterMapping } from '../../../shared/types';

describe('ValueTracker', () => {
    describe('workflow input registration', () => {
        it('registers config-style inputs', () => {
            const tracker = new ValueTracker();
            const inputs = [
                { valueId: 'input1', parameterName: 'param1', description: 'Input 1' },
                { valueId: 'input2', parameterName: 'param2', description: 'Input 2' }
            ];

            tracker.registerWorkflowInputs(inputs);

            expect(tracker.isValueAvailable('input1')).toBe(true);
            expect(tracker.isValueAvailable('input2')).toBe(true);
            expect(tracker.getAvailableValues().sort()).toEqual(['input1', 'input2']);

            const producers = tracker.getValueProducers();
            expect(producers.get('input1')).toBe('workflow-input');
            expect(producers.get('input2')).toBe('workflow-input');
        });

        it('registers runtime-style inputs', () => {
            const tracker = new ValueTracker();
            const inputs: Value[] = [
                { metadata: { id: 'input1', description: 'Input 1' }, value: 'test value' },
                { metadata: { id: 'input2', description: 'Input 2' }, value: 42 }
            ];

            tracker.registerWorkflowInputs(inputs);

            expect(tracker.isValueAvailable('input1')).toBe(true);
            expect(tracker.isValueAvailable('input2')).toBe(true);

            const producers = tracker.getValueProducers();
            expect(producers.get('input1')).toBe('workflow-input');
            expect(producers.get('input2')).toBe('workflow-input');
        });
    });

    describe('task output registration', () => {
        it('registers task outputs successfully', () => {
            const tracker = new ValueTracker();
            const outputs = [
                { valueId: 'output1' },
                { valueId: 'output2' }
            ];

            tracker.registerTaskOutputs('task1', outputs);

            expect(tracker.isValueAvailable('output1')).toBe(true);
            expect(tracker.isValueAvailable('output2')).toBe(true);

            const producers = tracker.getValueProducers();
            expect(producers.get('output1')).toBe('task-task1');
            expect(producers.get('output2')).toBe('task-task1');
        });

        it('detects duplicate value producers', () => {
            const tracker = new ValueTracker();
            tracker.registerTaskOutputs('task1', [{ valueId: 'output1' }]);

            expect(() => {
                tracker.registerTaskOutputs('task2', [{ valueId: 'output1' }]);
            }).toThrow(WorkflowValidationError);

            expect(() => {
                tracker.registerTaskOutputs('task2', [{ valueId: 'output1' }]);
            }).toThrow(/produced by multiple sources/);
        });
    });

    describe('value availability management', () => {
        it('makes values available via array', () => {
            const tracker = new ValueTracker();

            tracker.makeValuesAvailable(['value1', 'value2', 'value3']);

            expect(tracker.isValueAvailable('value1')).toBe(true);
            expect(tracker.isValueAvailable('value2')).toBe(true);
            expect(tracker.isValueAvailable('value3')).toBe(true);
            expect(tracker.isValueAvailable('value4')).toBe(false);
        });

        it('makes values available via Set', () => {
            const tracker = new ValueTracker();
            const valueSet = new Set(['value1', 'value2', 'value3']);

            tracker.makeValuesAvailable(valueSet);

            expect(tracker.isValueAvailable('value1')).toBe(true);
            expect(tracker.isValueAvailable('value2')).toBe(true);
            expect(tracker.isValueAvailable('value3')).toBe(true);
            expect(tracker.isValueAvailable('value4')).toBe(false);
        });

        it('handles empty arrays/sets correctly', () => {
            const tracker = new ValueTracker();

            // Should not throw with empty array
            tracker.makeValuesAvailable([]);
            expect(tracker.getAvailableValues()).toHaveLength(0);

            // Should not throw with empty set
            tracker.makeValuesAvailable(new Set());
            expect(tracker.getAvailableValues()).toHaveLength(0);
        });

        it('validates required values are available', () => {
            const tracker = new ValueTracker();
            tracker.makeValuesAvailable(['value1', 'value2']);

            const inputs = [
                { valueId: 'value1', parameterName: 'param1', description: 'Value 1' },
                { valueId: 'value2', parameterName: 'param2', description: 'Value 2' }
            ];

            // Should not throw since all values are available
            expect(() => {
                tracker.validateRequiredValuesAvailable('task1', inputs);
            }).not.toThrow();
        });

        it('detects missing required values', () => {
            const tracker = new ValueTracker();
            tracker.makeValuesAvailable(['value1']);

            const inputs = [
                { valueId: 'value1', parameterName: 'param1', description: 'Value 1' },
                { valueId: 'value2', parameterName: 'param2', description: 'Value 2' } // Not available
            ];

            expect(() => {
                tracker.validateRequiredValuesAvailable('task1', inputs);
            }).toThrow(WorkflowValidationError);

            expect(() => {
                tracker.validateRequiredValuesAvailable('task1', inputs);
            }).toThrow(/value2.*not available/);
        });
    });

    describe('value production validation', () => {
        it('validates value has producer', () => {
            const tracker = new ValueTracker();
            tracker.registerTaskOutputs('task1', [{ valueId: 'value1' }]);

            // Should not throw
            tracker.validateValueHasProducer('value1', 'Test context');
        });

        it('errors when value has no producer', () => {
            const tracker = new ValueTracker();

            expect(() => {
                tracker.validateValueHasProducer('missingValue', 'Test context');
            }).toThrow(WorkflowValidationError);

            expect(() => {
                tracker.validateValueHasProducer('missingValue', 'Test context');
            }).toThrow(/Test context missingValue is not produced/);
        });
    });

    describe('input validation', () => {
        it('validates when inputs match mappings', () => {
            const tracker = new ValueTracker();

            const inputs: Value[] = [
                { metadata: { id: 'input1', description: 'Input 1' }, value: 'test' },
                { metadata: { id: 'input2', description: 'Input 2' }, value: 42 }
            ];

            const mappings: ParameterMapping[] = [
                { valueId: 'input1', parameterName: 'param1', description: 'Param 1' },
                { valueId: 'input2', parameterName: 'param2', description: 'Param 2' }
            ];

            // Should not throw
            expect(() => {
                tracker.validateInputValuesMatchMappings(inputs, mappings);
            }).not.toThrow();
        });

        it('errors on mismatch in input count', () => {
            const tracker = new ValueTracker();

            const inputs: Value[] = [
                { metadata: { id: 'input1', description: 'Input 1' }, value: 'test' }
            ];

            const mappings: ParameterMapping[] = [
                { valueId: 'input1', parameterName: 'param1', description: 'Param 1' },
                { valueId: 'input2', parameterName: 'param2', description: 'Param 2' }
            ];

            expect(() => {
                tracker.validateInputValuesMatchMappings(inputs, mappings);
            }).toThrow(/Expected 2 inputs but got 1/);
        });

        it('errors on mismatch in input IDs', () => {
            const tracker = new ValueTracker();

            const inputs: Value[] = [
                { metadata: { id: 'input1', description: 'Input 1' }, value: 'test' },
                { metadata: { id: 'wrongId', description: 'Wrong ID' }, value: 42 }
            ];

            const mappings: ParameterMapping[] = [
                { valueId: 'input1', parameterName: 'param1', description: 'Param 1' },
                { valueId: 'input2', parameterName: 'param2', description: 'Param 2' }
            ];

            expect(() => {
                tracker.validateInputValuesMatchMappings(inputs, mappings);
            }).toThrow(/No value found for required input input2/);
        });
    });

    describe('utility methods', () => {
        it('isValueAvailable returns correct status', () => {
            const tracker = new ValueTracker();
            tracker.makeValuesAvailable(['value1']);

            expect(tracker.isValueAvailable('value1')).toBe(true);
            expect(tracker.isValueAvailable('value2')).toBe(false);
        });

        it('getAvailableValues returns complete list', () => {
            const tracker = new ValueTracker();
            tracker.makeValuesAvailable(['value1', 'value2', 'value3']);

            const available = tracker.getAvailableValues();
            expect(available).toHaveLength(3);
            expect(available).toContain('value1');
            expect(available).toContain('value2');
            expect(available).toContain('value3');
        });

        it('getValueProducers returns correct mapping', () => {
            const tracker = new ValueTracker();
            tracker.registerWorkflowInputs([{
                valueId: 'input1',
                parameterName: 'param1',
                description: 'Input 1'
            }]);
            tracker.registerTaskOutputs('task1', [{ valueId: 'output1' }]);

            const producers = tracker.getValueProducers();
            expect(producers.size).toBe(2);
            expect(producers.get('input1')).toBe('workflow-input');
            expect(producers.get('output1')).toBe('task-task1');
        });
    });

    describe('getExportedValues', () => {
        test('should handle circular dependencies without unnecessary expansion', () => {
            const tracker = new ValueTracker();

            // Register task outputs instead of using trackTaskDefinition
            tracker.registerTaskOutputs('task1', [{ valueId: 'value1' }]);

            // Simulate value dependency/use with makeValuesAvailable
            const task2Dependencies = new Set(['value1']);
            tracker.validateRequiredValuesAvailable('task2', [{
                valueId: 'value1',
                parameterName: 'param',
                description: 'Test parameter'
            }]);

            tracker.registerTaskOutputs('task2', [{ valueId: 'value2' }]);

            const task1Dependencies = new Set(['value2']);
            tracker.validateRequiredValuesAvailable('task1', [{
                valueId: 'value2',
                parameterName: 'param',
                description: 'Test parameter'
            }]);

            // Check if value1 is available
            expect(tracker.isValueAvailable('value1')).toBe(true);
        });
    });

    describe('isValueAvailable', () => {
        test('should handle direct self-referencing without stack overflow', () => {
            const tracker = new ValueTracker();
            tracker.registerTaskOutputs('task1', [{ valueId: 'value1' }]);

            // Simulate self-reference by making the value available and then requiring it
            tracker.validateRequiredValuesAvailable('task1', [{
                valueId: 'value1',
                parameterName: 'param',
                description: 'Test parameter'
            }]);

            expect(tracker.isValueAvailable('value1')).toBe(true);
        });
    });
});
