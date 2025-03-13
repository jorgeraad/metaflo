import { Task, InputParameterMapping, OutputParameterMapping } from "../task";
import { WorkflowTaskInput, WorkflowTaskOutput } from "./workflow_schemas";
import { TaskType, Value, WorkflowConfig } from "../../../../shared/types";
import { WorkflowFactory } from "../../workflows/workflow_factory";
import { WorkflowEngine } from "../../workflows/workflow";

/**
 * WorkflowTask executes a nested workflow as a task within a parent workflow.
 * This allows for composition of workflows and enables complex workflow patterns.
 */
export class WorkflowTask extends Task<WorkflowTaskInput, WorkflowTaskOutput> {
  private workflowFactory: WorkflowFactory;

  constructor(
    id: string,
    inputParameterMappings: InputParameterMapping[],
    outputParameterMappings: OutputParameterMapping[],
    workflowFactory?: WorkflowFactory
  ) {
    super(id, inputParameterMappings, outputParameterMappings);
    this.workflowFactory = workflowFactory || new WorkflowFactory();
  }

  protected getTaskType(): TaskType {
    return TaskType.WORKFLOW;
  }

  /**
   * Execute the nested workflow with the provided inputs
   */
  async run(inputs: WorkflowTaskInput): Promise<WorkflowTaskOutput> {
    console.log(
      `[WorkflowTask ${this.id}] Starting execution of nested workflow`
    );

    try {
      // Extract workflow config from inputs
      const workflowConfig = inputs.workflowConfig.value as WorkflowConfig;
      const workflowInputs = inputs.inputs || [];

      // Create a workflow engine instance from the config
      const workflowEngine =
        await this.workflowFactory.fromConfig(workflowConfig);

      // Execute the nested workflow with the provided inputs
      console.log(
        `[WorkflowTask ${this.id}] Executing nested workflow with ${workflowInputs.length} inputs`
      );
      const outputs = await workflowEngine.evaluate(workflowInputs);

      console.log(
        `[WorkflowTask ${this.id}] Nested workflow execution completed successfully with ${outputs.length} outputs`
      );

      // Return the workflow outputs
      return {
        outputs,
      };
    } catch (error) {
      console.error(
        `[WorkflowTask ${this.id}] Nested workflow execution failed:`,
        error
      );
      throw new Error(
        `Nested workflow execution failed: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }
}
