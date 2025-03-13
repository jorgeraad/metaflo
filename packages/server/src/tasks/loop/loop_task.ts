import { Task, InputParameterMapping, OutputParameterMapping } from "../task";
import { LoopTaskInput, LoopTaskOutput } from "./loop_schemas";
import { LoopReferenceResolver } from "./loop_reference_resolver";
import { TaskType, WorkflowConfig, Value } from "../../../../shared/types";
import { valueSchema } from "../../workflows/validation/workflow_schema";
import { z } from "zod";
import { WorkflowEngine } from "../../workflows/workflow";
import { workflowFactory } from "../../workflows/workflow_factory";

export class LoopTask extends Task<LoopTaskInput, LoopTaskOutput> {
  private referenceResolver: LoopReferenceResolver;
  private maxIterations: number;
  private valueStore: Map<string, any>;
  private workflow: WorkflowEngine | null;

  constructor(
    id: string,
    inputMappings: InputParameterMapping[],
    outputMappings: OutputParameterMapping[]
  ) {
    super(id, inputMappings, outputMappings);
    this.referenceResolver = new LoopReferenceResolver();
    this.maxIterations = 0;
    this.workflow = null;
    this.valueStore = new Map();
  }

  protected getTaskType(): TaskType {
    return TaskType.LOOP;
  }

  private getValueIdPrefix(iteration: number): string {
    return `${this.id}.${iteration}`;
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

  /**
   * Given a reference with loop references, return a map of loop indices
   *
   * Example: Given outer loop is in iteration 3 and inner loop is in iteration 5,
   *          an input of loop-task.$current.inner-loop.$current.output will result
   *          in searching the valueStore for loop-task.$metadata.index and loop-task.3.inner-loop.$metadata.index
   *          resulting in a map of { "loop-task": 3, "inner-loop": 5 }
   * @param reference
   * @returns
   */
  private getLoopIndicesMap(reference: string): Map<string, number> {
    const loopIndices = new Map<string, number>();
    const parts = reference.split(".");
    let currentPath = "";

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];

      // When we find a $current token, we need to look up the index for the current loop
      if (part === "$current") {
        const loopId = parts[i - 1]; // The loop task ID is the previous part
        if (!loopId) continue;

        // Build the path to check in the value store
        // If we already have previous indices, use them to build the correct path
        let lookupPath = loopId;
        for (const [id, index] of loopIndices) {
          if (lookupPath.startsWith(id)) {
            lookupPath = `${id}.${index}${lookupPath.slice(id.length)}`;
          }
        }

        // Look up the current index from the valueStore
        const metadataKey = `${lookupPath}.$metadata.index`;
        const index = this.valueStore.get(metadataKey);

        if (typeof index === "number") {
          loopIndices.set(loopId, index);
        }
      }

      currentPath = currentPath ? `${currentPath}.${part}` : part;
    }

    return loopIndices;
  }

  private resolveReference(reference: string, iteration: number): any {
    const id = this.referenceResolver.getValueIdFromReference(
      reference,
      new Map([[this.id, { currentIndex: iteration }]])
    );

    if (!id) {
      throw new Error(`Failed to resolve reference ${reference}`);
    }

    if (Array.isArray(id)) {
      return id.map((valueId) => this.valueStore.get(valueId));
    } else {
      return this.valueStore.get(id);
    }
  }

  private transformWorkflowConfig(
    config: WorkflowConfig,
    iteration: number
  ): WorkflowConfig {
    return config;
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
      this.valueStore.set(
        `${this.getValueIdPrefix(iterationCount)}.$metadata.index`,
        iterationCount
      );
      try {
        // Execute workflow with resolved references for current iteration
        const resolvedInputs = workflowConfig.inputs.map((input) => ({
          valueId: input.valueId,
          value: this.resolveReference(input.value, iterationCount),
        }));
        const results = await this.workflow.evaluate([
          {
            metadata: currentInput.metadata,
            value: resolvedInputs[0]?.value || currentInput.value,
          },
        ]);

        // Store workflow results in context
        for (const result of results) {
          this.valueStore.set(
            `${this.getValueIdPrefix(iterationCount)}.${result.metadata.id}`,
            result
          );
        }

        allResults.push(results);

        // Update condition for next iteration using current results
        currentCondition = this.checkCondition(inputs.condition);
        iterationCount++;
      } catch (error) {
        throw new Error(`Loop iteration ${iterationCount} failed: ${error}`);
      }
    }

    // Map outputs according to workflow specification
    return {
      finalLoopResult: {
        metadata: {
          id: "finalLoopResult",
          description: "Final output from the last iteration",
        },
        value: this.valueStore.get(
          `${this.getValueIdPrefix(iterationCount - 1)}`
        ),
      },
      allLoopResults: {
        metadata: {
          id: "allLoopResults",
          description: "Results from all iterations",
        },
        value: allResults,
      },
    };
  }
}
