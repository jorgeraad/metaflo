import { Task, InputParameterMapping, OutputParameterMapping } from "../task";
import { LoopTaskInput, LoopTaskOutput } from "./loop_schemas";
import { LoopReferenceResolver } from "./loop_reference_resolver";
import { TaskType, WorkflowConfig, Value } from "../../../../shared/types";
import { valueSchema } from "../../validation/workflow_schema";
import { z } from "zod";
import { WorkflowEngine } from "../../model/workflow";
import { workflowFactory } from "../../workflow_factory";

export class LoopTask extends Task<LoopTaskInput, LoopTaskOutput> {
  private iterationResults: Map<number, Map<string, any>>;
  private referenceResolver: LoopReferenceResolver;
  private maxIterations: number;
  private workflow: WorkflowEngine | null;

  constructor(
    id: string,
    inputMappings: InputParameterMapping[],
    outputMappings: OutputParameterMapping[]
  ) {
    super(id, inputMappings, outputMappings);
    this.iterationResults = new Map();
    this.referenceResolver = new LoopReferenceResolver();
    this.maxIterations = 0;
    this.workflow = null;
  }

  protected getTaskType(): TaskType {
    return TaskType.LOOP;
  }

  private async initializeWorkflow(config: WorkflowConfig): Promise<void> {
    this.workflow = await workflowFactory.fromConfig(config);

    // Subscribe to task events to track nested workflow execution
    this.workflow.onTaskStart = async (taskId) => {
      console.log(`Loop iteration task ${taskId} started`);
    };

    this.workflow.onTaskComplete = async (taskId, output) => {
      console.log(`Loop iteration task ${taskId} completed`);
    };

    this.workflow.onTaskError = async (taskId, error) => {
      console.error(`Loop iteration task ${taskId} failed:`, error);
    };
  }

  private checkCondition(conditionValue: LoopTaskInput["condition"]): boolean {
    return conditionValue.value.condition;
  }

  private mapWorkflowResult(result: Value[]): Value[] {
    return result.map(output => ({
      metadata: {
        id: output.metadata.id,
        description: output.metadata.description
      },
      value: output.value
    }));
  }

  async run(inputs: LoopTaskInput): Promise<LoopTaskOutput> {
    this.maxIterations = inputs.maxIterations.value;
    const workflowConfig = inputs.workflow.value;
    let currentInput = inputs.initialInput;
    let iterationCount = 0;
    let currentCondition = this.checkCondition(inputs.condition);

    await this.initializeWorkflow(workflowConfig);
    if (!this.workflow) {
      throw new Error("Failed to initialize workflow");
    }

    const allResults: z.infer<typeof valueSchema>[][] = [];
    let finalResult: z.infer<typeof valueSchema>[] = [];

    while (currentCondition && iterationCount < this.maxIterations) {
      // Store iteration context
      const iterationContext = new Map<string, any>();
      iterationContext.set("$currentIndex", iterationCount);
      iterationContext.set("$isFirst", iterationCount === 0);
      iterationContext.set("$isLast", false);
      iterationContext.set("$iterationHistory", Array.from(this.iterationResults.values()));
      this.iterationResults.set(iterationCount, iterationContext);

      try {
        // Execute workflow with resolved references for current iteration
        // const resolvedInputs = this.referenceResolver.resolveReferences(workflowConfig.inputs, iterationCount);
        const resolvedInputs = [];
        const result = await this.workflow.evaluate([{
          metadata: currentInput.metadata,
          value: resolvedInputs[0]?.value || currentInput.value // Use resolved input if available, fallback to original
        }]);

        // Map workflow results and store in context
        const iterationOutputs = this.mapWorkflowResult(result);
        for (const output of iterationOutputs) {
          iterationContext.set(output.metadata.id, output);
        }

        allResults.push(iterationOutputs);
        finalResult = iterationOutputs;

        // Update condition for next iteration using current results
        currentCondition = this.checkCondition(inputs.condition);
        iterationCount++;

      } catch (error) {
        throw new Error(`Loop iteration ${iterationCount} failed: ${error}`);
      }
    }

    // Mark last iteration
    if (this.iterationResults.has(iterationCount - 1)) {
      this.iterationResults.get(iterationCount - 1)?.set("$isLast", true);
    }

    // Map outputs according to workflow specification
    return {
      finalLoopResult: {
        metadata: {
          id: "finalLoopResult", // Match the workflow output mapping
          description: "Final output from the last iteration",
        },
        value: finalResult,
      },
      allLoopResults: {
        metadata: {
          id: "allLoopResults", // Match the workflow output mapping
          description: "Results from all iterations",
        },
        value: allResults,
      },
    };
  }
}
