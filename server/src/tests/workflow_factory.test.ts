import { WorkflowFactory } from '../workflow_factory';
import * as path from 'path';
import { Task } from '../tasks/task';

describe('WorkflowFactory', () => {
    it('should properly load and validate workflow from JSON', async () => {
        const jsonPath = path.join(__dirname, '__fixtures__/data_0.json');
        const workflow = await WorkflowFactory.fromWorkflowJsonFile(jsonPath);

        // Verify the workflow was loaded correctly
        expect(workflow.inputMappings.length).toBeGreaterThan(0);
        expect(workflow.outputMappings.length).toBeGreaterThan(0);
        expect(workflow.tasks.length).toBeGreaterThan(0);
    });

    it('should throw error when loading invalid JSON', async () => {
        const invalidPath = path.join(__dirname, '__fixtures__/invalid.json');
        await expect(WorkflowFactory.fromWorkflowJsonFile(invalidPath)).rejects.toThrow();
    });

    it('should correctly validate task dependencies', async () => {
        const jsonPath = path.join(__dirname, '__fixtures__/data_0.json');
        const workflow = await WorkflowFactory.fromWorkflowJsonFile(jsonPath);

        // Verify that all tasks have valid dependencies
        for (const task of workflow.tasks) {
            for (const dep of task.dependsOn) {
                // Find a matching task by ID
                const matchingTask = workflow.tasks.find(t => t.id === dep.id);
                expect(matchingTask).toBeDefined();
                // Compare relevant properties
                expect(matchingTask?.inputParameterMappings).toEqual(dep.inputParameterMappings);
                expect(matchingTask?.outputParameterMappings).toEqual(dep.outputParameterMappings);
            }
        }
    });

    it('should maintain consistent value IDs across tasks', async () => {
        const jsonPath = path.join(__dirname, '__fixtures__/data_0.json');
        const workflow = await WorkflowFactory.fromWorkflowJsonFile(jsonPath);

        // Collect all value IDs from inputs and outputs
        const valueIds = new Set<string>();
        workflow.inputMappings.forEach(mapping => valueIds.add(mapping.valueId));
        workflow.outputMappings.forEach(mapping => valueIds.add(mapping.valueId));

        // Verify that all task parameter mappings reference existing value IDs
        for (const task of workflow.tasks) {
            task.inputParameterMappings.forEach(mapping => {
                expect(valueIds.has(mapping.valueId)).toBeTruthy();
            });
            task.outputParameterMappings.forEach(mapping => {
                valueIds.add(mapping.valueId); // Add output values for next tasks
            });
        }
    });

    it('should create workflows with correct task types', async () => {
        const jsonPath = path.join(__dirname, '__fixtures__/data_0.json');
        const workflow = await WorkflowFactory.fromWorkflowJsonFile(jsonPath);
        const def = WorkflowFactory.toJson(workflow);

        // Verify that each task has a valid type
        for (const taskDef of def.tasks) {
            expect(['LLM', 'SEARCH']).toContain(taskDef.type);
        }
    });

    it('should maintain workflow structure through serialization', async () => {
        const jsonPath = path.join(__dirname, '__fixtures__/data_0.json');
        const originalWorkflow = await WorkflowFactory.fromWorkflowJsonFile(jsonPath);

        // Serialize and deserialize
        const serialized = WorkflowFactory.toJson(originalWorkflow);
        const content = JSON.stringify(serialized);
        await require('fs/promises').writeFile(path.join(__dirname, '__fixtures__/temp.json'), content);
        const deserializedWorkflow = await WorkflowFactory.fromWorkflowJsonFile(path.join(__dirname, '__fixtures__/temp.json'));

        // Compare input mappings
        expect(originalWorkflow.inputMappings).toEqual(deserializedWorkflow.inputMappings);

        // Compare output mappings
        expect(originalWorkflow.outputMappings).toEqual(deserializedWorkflow.outputMappings);

        // Compare tasks (need to sort to ensure consistent order)
        const sortedOriginalTasks = [...originalWorkflow.tasks].sort((a, b) => a.id.localeCompare(b.id));
        const sortedDeserializedTasks = [...deserializedWorkflow.tasks].sort((a, b) => a.id.localeCompare(b.id));

        // Compare each task's properties
        sortedOriginalTasks.forEach((originalTask, index) => {
            const deserializedTask = sortedDeserializedTasks[index];

            expect(originalTask.id).toEqual(deserializedTask.id);
            expect(originalTask.inputParameterMappings).toEqual(deserializedTask.inputParameterMappings);
            expect(originalTask.outputParameterMappings).toEqual(deserializedTask.outputParameterMappings);

            // Compare dependencies (need to sort by ID for consistent comparison)
            const sortedOriginalDeps = [...originalTask.dependsOn].sort((a, b) => a.id.localeCompare(b.id));
            const sortedDeserializedDeps = [...deserializedTask.dependsOn].sort((a, b) => a.id.localeCompare(b.id));
            expect(sortedOriginalDeps.map(d => d.id)).toEqual(sortedDeserializedDeps.map(d => d.id));
        });

        // Clean up temp file
        await require('fs/promises').unlink(path.join(__dirname, '__fixtures__/temp.json'));
    });
});