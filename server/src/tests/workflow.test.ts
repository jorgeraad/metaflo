import { WorkflowEngine } from '../model/workflow';
import { Task, Value, TaskInputs, TaskOutputs, InputParameterMapping, OutputParameterMapping } from '../tasks/task';

// Mock task class for testing
class MockTask extends Task<TaskInputs, TaskOutputs> {
    private shouldSucceed: boolean;
    private mockOutput: Value | undefined;

    constructor(
        id: string,
        dependsOn: Task<any, any>[] = [],
        inputParameterMappings: InputParameterMapping[] = [],
        outputParameterMappings: OutputParameterMapping[] = [],
        shouldSucceed = true,
        mockOutput?: Value
    ) {
        super(id, dependsOn, inputParameterMappings, outputParameterMappings);
        this.shouldSucceed = shouldSucceed;
        this.mockOutput = mockOutput;
    }

    protected getRequiredInputParameters(): string[] {
        return this.inputParameterMappings.map(m => m.parameterName);
    }

    protected getRequiredOutputParameters(): string[] {
        return this.outputParameterMappings.map(m => m.parameterName);
    }

    async run(): Promise<TaskOutputs> {
        if (!this.shouldSucceed) {
            throw new Error('Task execution failed');
        }

        // Return mock output if provided, otherwise generate default output
        const output = this.mockOutput || {
            metadata: {
                id: this.outputParameterMappings[0]?.valueId || 'default',
                description: 'Mock output'
            },
            value: 'mock value'
        };

        return {
            [this.outputParameterMappings[0]?.parameterName || 'default']: output
        } as TaskOutputs;
    }
}

describe('Workflow', () => {
    it('should detect cycles in task dependencies', () => {
        // Create tasks with a cycle: A -> B -> C -> A
        const taskA = new MockTask('A');
        const taskB = new MockTask('B', [taskA]);
        const taskC = new MockTask('C', [taskB]);
        taskA.dependsOn.push(taskC); // Create cycle

        const workflow = new WorkflowEngine([], [], [taskA, taskB, taskC]);
        expect(workflow.detectCycle()).toBe(true);
    });

    it('should throw error when missing required workflow inputs', async () => {
        const task = new MockTask('task1', [], [
            { valueId: 'input1', parameterName: 'param1', description: 'Test input' } as InputParameterMapping
        ]);

        const workflow = new WorkflowEngine(
            [{ valueId: 'input1', parameterName: 'param1', description: 'Test input' } as InputParameterMapping],
            [],
            [task]
        );

        // No inputs provided
        await expect(workflow.evaluate([])).rejects.toThrow('Expected 1 inputs but got 0');
    });

    it('should throw error when task requires input not provided by workflow or dependencies', () => {
        const task = new MockTask('task1', [], [
            { valueId: 'missingInput', parameterName: 'param1', description: 'Missing input' } as InputParameterMapping
        ]);

        const workflow = new WorkflowEngine(
            [], // No workflow inputs defined
            [],
            [task]
        );

        // Try to evaluate with empty inputs - should throw because task requires input
        return expect(workflow.evaluate([])).rejects.toThrow(
            'Task task1 requires input "missingInput" but it is not provided as a workflow input and not produced by any dependency'
        );
    });

    it('should throw error when workflow output is not produced by any task', async () => {
        const mockOutput: Value = {
            metadata: {
                id: 'output1',
                description: 'Test output'
            },
            value: 'mock value'
        };

        const task = new MockTask('task1', [], [], [
            { valueId: 'output1', parameterName: 'out1', description: 'Test output' } as OutputParameterMapping
        ], true, mockOutput);

        const workflow = new WorkflowEngine(
            [],
            [{ valueId: 'missingOutput', parameterName: 'out2', description: 'Missing output' } as OutputParameterMapping],
            [task]
        );

        await expect(workflow.evaluate([])).rejects.toThrow('No value found for workflow output missingOutput');
    });

    it('should validate input value IDs match workflow input mappings', async () => {
        const task = new MockTask('task1', [], [
            { valueId: 'input1', parameterName: 'param1', description: 'Test input' } as InputParameterMapping
        ]);

        const workflow = new WorkflowEngine(
            [{ valueId: 'input1', parameterName: 'param1', description: 'Test input' } as InputParameterMapping],
            [],
            [task]
        );

        const wrongInput: Value = {
            metadata: {
                id: 'wrongId', // This ID doesn't match the expected input1
                description: 'Wrong input'
            },
            value: 'test'
        };

        // Input value ID doesn't match workflow input mapping
        await expect(workflow.evaluate([wrongInput])).rejects.toThrow(/No value found for required input/);
    });

    it('should validate task dependencies exist in workflow', () => {
        const nonExistentTask = new MockTask('nonexistent');
        const task = new MockTask('task1', [nonExistentTask]);

        // This should throw because task1 depends on a task that isn't in the workflow
        expect(() => new WorkflowEngine([], [], [task]))
            .toThrow(/depends on non-existent task/);
    });
});