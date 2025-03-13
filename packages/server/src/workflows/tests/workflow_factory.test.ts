// import { WorkflowFactory } from "../workflows/workflow_factory";
// import * as path from "path";
// import { Task } from "../tasks/task";

// describe("WorkflowFactory", () => {
//   let factory: WorkflowFactory;

//   beforeEach(() => {
//     factory = new WorkflowFactory();
//   });

//   it("should properly load and validate workflow from JSON", async () => {
//     const jsonPath = path.join(__dirname, "__fixtures__/data_0.json");
//     const workflow = await factory.fromWorkflowJsonFile(jsonPath);

//     // Verify the workflow was loaded correctly
//     expect(workflow.inputMappings.length).toBeGreaterThan(0);
//     expect(workflow.outputMappings.length).toBeGreaterThan(0);
//     expect(workflow.tasks.length).toBeGreaterThan(0);
//   });

//   it("should throw error when loading invalid JSON", async () => {
//     const invalidPath = path.join(__dirname, "__fixtures__/invalid.json");
//     await expect(factory.fromWorkflowJsonFile(invalidPath)).rejects.toThrow();
//   });

//   it("should correctly validate task dependencies", async () => {});

//   it("should maintain consistent value IDs across tasks", async () => {
//     const jsonPath = path.join(__dirname, "__fixtures__/data_0.json");
//     const workflow = await factory.fromWorkflowJsonFile(jsonPath);

//     // Collect all value IDs from inputs and outputs
//     const valueIds = new Set<string>();
//     workflow.inputMappings.forEach((mapping) => valueIds.add(mapping.valueId));
//     workflow.outputMappings.forEach((mapping) => valueIds.add(mapping.valueId));

//     // Verify that all task parameter mappings reference existing value IDs
//     for (const task of workflow.tasks) {
//       task.inputParameterMappings.forEach((mapping) => {
//         expect(valueIds.has(mapping.valueId)).toBeTruthy();
//       });
//       task.outputParameterMappings.forEach((mapping) => {
//         valueIds.add(mapping.valueId); // Add output values for next tasks
//       });
//     }
//   });

//   it("should create workflows with correct task types", async () => {
//     const jsonPath = path.join(__dirname, "__fixtures__/data_0.json");
//     const workflow = await factory.fromWorkflowJsonFile(jsonPath);
//     const def = factory.toJson(workflow);

//     // Verify that each task has a valid type
//     for (const taskDef of def.tasks) {
//       expect(["LLM", "SEARCH"]).toContain(taskDef.type);
//     }
//   });

//   it("should maintain workflow structure through serialization", async () => {
//     const jsonPath = path.join(__dirname, "__fixtures__/data_0.json");
//     const originalWorkflow = await factory.fromWorkflowJsonFile(jsonPath);

//     // Serialize and deserialize
//     const serialized = factory.toJson(originalWorkflow);
//     const content = JSON.stringify(serialized);
//     await require("fs/promises").writeFile(
//       path.join(__dirname, "__fixtures__/temp.json"),
//       content
//     );
//     const deserializedWorkflow = await factory.fromWorkflowJsonFile(
//       path.join(__dirname, "__fixtures__/temp.json")
//     );

//     // Compare input mappings
//     expect(originalWorkflow.inputMappings).toEqual(
//       deserializedWorkflow.inputMappings
//     );

//     // Compare output mappings
//     expect(originalWorkflow.outputMappings).toEqual(
//       deserializedWorkflow.outputMappings
//     );

//     // Compare tasks (need to sort to ensure consistent order)
//     const sortedOriginalTasks = [...originalWorkflow.tasks].sort((a, b) =>
//       a.id.localeCompare(b.id)
//     );
//     const sortedDeserializedTasks = [...deserializedWorkflow.tasks].sort(
//       (a, b) => a.id.localeCompare(b.id)
//     );

//     // Compare each task's properties
//     sortedOriginalTasks.forEach((originalTask, index) => {
//       const deserializedTask = sortedDeserializedTasks[index];

//       expect(originalTask.id).toEqual(deserializedTask.id);
//       expect(originalTask.inputParameterMappings).toEqual(
//         deserializedTask.inputParameterMappings
//       );
//       expect(originalTask.outputParameterMappings).toEqual(
//         deserializedTask.outputParameterMappings
//       );
//     });

//     // Clean up temp file
//     await require("fs/promises").unlink(
//       path.join(__dirname, "__fixtures__/temp.json")
//     );
//   });
// });
