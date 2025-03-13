// import { WorkflowEngine } from "../../workflows/workflow";
// import {
//   Task,
//   Value,
//   TaskInputs,
//   TaskOutputs,
//   InputParameterMapping,
//   OutputParameterMapping,
// } from "../../tasks/task";

// // Mock task class for testing
// class MockTask extends Task<TaskInputs, TaskOutputs> {
//   private shouldSucceed: boolean;
//   private mockOutput: Value | undefined;

//   constructor(
//     id: string,
//     inputParameterMappings: InputParameterMapping[] = [],
//     outputParameterMappings: OutputParameterMapping[] = [],
//     shouldSucceed = true,
//     mockOutput?: Value
//   ) {
//     super(id, inputParameterMappings, outputParameterMappings);
//     this.shouldSucceed = shouldSucceed;
//     this.mockOutput = mockOutput;
//   }

//   protected getRequiredInputParameters(): string[] {
//     return this.inputParameterMappings.map((m) => m.parameterName);
//   }

//   protected getRequiredOutputParameters(): string[] {
//     return this.outputParameterMappings.map((m) => m.parameterName);
//   }

//   async run(): Promise<TaskOutputs> {
//     if (!this.shouldSucceed) {
//       throw new Error("Task execution failed");
//     }

//     // Return mock output if provided, otherwise generate default output
//     const output = this.mockOutput || {
//       metadata: {
//         id: this.outputParameterMappings[0]?.valueId || "default",
//         description: "Mock output",
//       },
//       value: "mock value",
//     };

//     return {
//       [this.outputParameterMappings[0]?.parameterName || "default"]: output,
//     } as TaskOutputs;
//   }
// }

// describe("Workflow", () => {
//   it("should detect cycles in task dependencies", () => {
//     // Create tasks with a cycle based on input/output values
//     // Cycle: A produces value1 -> B needs value1, produces value2 -> C needs value2, produces value3 -> A needs value3
//     const taskA = new MockTask(
//       "A",
//       [{ valueId: "value3", parameterName: "param3", description: "From C" }],
//       [{ valueId: "value1", parameterName: "out1", description: "To B" }]
//     );

//     const taskB = new MockTask(
//       "B",
//       [{ valueId: "value1", parameterName: "param1", description: "From A" }],
//       [{ valueId: "value2", parameterName: "out2", description: "To C" }]
//     );

//     const taskC = new MockTask(
//       "C",
//       [{ valueId: "value2", parameterName: "param2", description: "From B" }],
//       [{ valueId: "value3", parameterName: "out3", description: "To A" }]
//     );

//     const workflow = new WorkflowEngine([], [], [taskA, taskB, taskC]);
//     expect(workflow.detectCycle()).toBe(true);
//   });

//   it("should throw error when missing required workflow inputs", async () => {
//     const task = new MockTask("task1", [
//       { valueId: "input1", parameterName: "param1", description: "Test input" },
//     ]);

//     const workflow = new WorkflowEngine(
//       [
//         {
//           valueId: "input1",
//           parameterName: "param1",
//           description: "Test input",
//         },
//       ],
//       [],
//       [task]
//     );

//     // No inputs provided
//     await expect(workflow.evaluate([])).rejects.toThrow(
//       "Expected 1 inputs but got 0"
//     );
//   });

//   it("should throw error when task requires input not provided by workflow or other tasks", () => {
//     const task = new MockTask("task1", [
//       {
//         valueId: "missingInput",
//         parameterName: "param1",
//         description: "Missing input",
//       },
//     ]);

//     const workflow = new WorkflowEngine(
//       [], // No workflow inputs defined
//       [],
//       [task]
//     );

//     // Try to evaluate with empty inputs - should throw because task requires input
//     return expect(workflow.evaluate([])).rejects.toThrow(
//       /Task task1 requires input "missingInput"/
//     );
//   });

//   it("should throw error when workflow output is not produced by any task", async () => {
//     const mockOutput: Value = {
//       metadata: {
//         id: "output1",
//         description: "Test output",
//       },
//       value: "mock value",
//     };

//     const task = new MockTask(
//       "task1",
//       [],
//       [
//         {
//           valueId: "output1",
//           parameterName: "out1",
//           description: "Test output",
//         },
//       ],
//       true,
//       mockOutput
//     );

//     const workflow = new WorkflowEngine(
//       [],
//       [
//         {
//           valueId: "missingOutput",
//           parameterName: "out2",
//           description: "Missing output",
//         },
//       ],
//       [task]
//     );

//     await expect(workflow.evaluate([])).rejects.toThrow(
//       "No value found for workflow output missingOutput"
//     );
//   });

//   it("should validate input value IDs match workflow input mappings", async () => {
//     const task = new MockTask("task1", [
//       { valueId: "input1", parameterName: "param1", description: "Test input" },
//     ]);

//     const workflow = new WorkflowEngine(
//       [
//         {
//           valueId: "input1",
//           parameterName: "param1",
//           description: "Test input",
//         },
//       ],
//       [],
//       [task]
//     );

//     const wrongInput: Value = {
//       metadata: {
//         id: "wrongId", // This ID doesn't match the expected input1
//         description: "Wrong input",
//       },
//       value: "test",
//     };

//     // Input value ID doesn't match workflow input mapping
//     await expect(workflow.evaluate([wrongInput])).rejects.toThrow(
//       /No value found for required input/
//     );
//   });

//   it("should execute tasks in correct order based on value dependencies", async () => {
//     const executionOrder: string[] = [];

//     // Task that produces a value needed by secondTask
//     const firstTask = new MockTask(
//       "first",
//       [],
//       [
//         {
//           valueId: "intermediateValue",
//           parameterName: "out1",
//           description: "Value for second task",
//         },
//       ],
//       true,
//       {
//         metadata: {
//           id: "intermediateValue",
//           description: "Value for second task",
//         },
//         value: "firstTaskValue",
//       }
//     );

//     // Override run method to track execution order
//     firstTask.run = async () => {
//       executionOrder.push("first");
//       return {
//         out1: {
//           metadata: {
//             id: "intermediateValue",
//             description: "Value for second task",
//           },
//           value: "firstTaskValue",
//         },
//       };
//     };

//     // Task that depends on the value from firstTask
//     const secondTask = new MockTask(
//       "second",
//       [
//         {
//           valueId: "intermediateValue",
//           parameterName: "in1",
//           description: "Value from first task",
//         },
//       ],
//       [
//         {
//           valueId: "finalValue",
//           parameterName: "out2",
//           description: "Final output",
//         },
//       ]
//     );

//     // Override run method to track execution order
//     secondTask.run = async () => {
//       executionOrder.push("second");
//       return {
//         out2: {
//           metadata: {
//             id: "finalValue",
//             description: "Final output",
//           },
//           value: "secondTaskValue",
//         },
//       };
//     };

//     const workflow = new WorkflowEngine(
//       [],
//       [
//         {
//           valueId: "finalValue",
//           parameterName: "result",
//           description: "Final result",
//         },
//       ],
//       [firstTask, secondTask]
//     );

//     // Execute workflow
//     await workflow.evaluate([]);

//     // Verify execution order
//     expect(executionOrder).toEqual(["first", "second"]);
//   });
// });
