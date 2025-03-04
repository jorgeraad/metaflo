import { Task, InputParameterMapping, OutputParameterMapping } from "../task";
import { LoopTaskInput, LoopTaskOutput } from "../../validation/task_schemas";
import { LoopReferenceResolver } from "../../lib/loop_reference_resolver";
import { TaskType } from "../../../../shared/types";

export class LoopTask extends Task<LoopTaskInput, LoopTaskOutput> {
  private innerTask: Task;
  private maxIterations: number;
  private iterationResults: Map<number, Map<string, any>>;
  private referenceResolver: LoopReferenceResolver;

  constructor(
    id: string,
    innerTask: Task,
    inputParameterMappings: InputParameterMapping[],
    outputParameterMappings: OutputParameterMapping[],
    maxIterations: number = 10
  ) {
    super(id, inputParameterMappings, outputParameterMappings);
    this.innerTask = innerTask;
    this.maxIterations = maxIterations;
    this.iterationResults = new Map();
    this.referenceResolver = new LoopReferenceResolver(
      id,
      this.iterationResults
    );
  }

  protected getTaskType(): TaskType {
    return TaskType.LOOP;
  }

  /**
   * Simple condition check - just verifies that condition is true
   */
  private checkCondition(conditionValue: LoopTaskInput["condition"]): boolean {
    return conditionValue.value.condition;
  }

  async run(inputs: LoopTaskInput): Promise<LoopTaskOutput> {
    let iterationCount = 0;
    let currentCondition = this.checkCondition(inputs.condition);

    while (currentCondition && iterationCount < this.maxIterations) {
      // Store iteration context
      const iterationContext = new Map<string, any>();
      iterationContext.set("$index", iterationCount);
      iterationContext.set("$isFirst", iterationCount === 0);
      iterationContext.set("$isLast", false);
      this.iterationResults.set(iterationCount, iterationContext);

      // Execute inner task with resolved references for current iteration
      const availableValues = this.referenceResolver.resolveReferences(
        inputs,
        iterationCount
      );
      const taskResult = await this.innerTask.execute(
        new Map(Object.entries(availableValues))
      );

      // Store task outputs in iteration results
      for (const value of taskResult) {
        iterationContext.set(value.metadata.id, value);
      }

      // Update condition for next iteration
      currentCondition = this.checkCondition(inputs.condition);
      iterationCount++;
    }

    // Mark last iteration
    if (this.iterationResults.has(iterationCount - 1)) {
      this.iterationResults.get(iterationCount - 1)?.set("$isLast", true);
    }

    return {
      result: {
        metadata: {
          id: this.outputParameterMappings[0].valueId,
          description: this.outputParameterMappings[0].description,
        },
        value: Array.from(this.iterationResults.values()),
      },
    };
  }
}
