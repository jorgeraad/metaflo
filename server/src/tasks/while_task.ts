import { Task, Value, TaskInputs, TaskOutputs, InputParameterMapping, OutputParameterMapping } from "./task";
import { LoopReferenceResolver } from "../lib/loop_reference_resolver";

// Loop reference interfaces
export interface WhileConditionValue extends Value<{ condition: boolean }> { }
export interface WhileResultValue extends Value<any> { }

export interface WhileTaskInputs extends TaskInputs {
    condition: WhileConditionValue;
    [key: string]: Value;  // Allow additional inputs for the inner task
}

export interface WhileTaskOutputs extends TaskOutputs {
    result: WhileResultValue;
    [key: string]: Value; // Allow additional outputs
}

export class WhileTask extends Task<WhileTaskInputs, WhileTaskOutputs> {
    private innerTask: Task;
    private maxIterations: number;
    private iterationResults: Map<number, Map<string, any>>;
    private referenceResolver: LoopReferenceResolver;

    constructor(
        id: string,
        innerTask: Task,
        dependsOn: Task<any, any>[] = [],
        inputParameterMappings: InputParameterMapping[],
        outputParameterMappings: OutputParameterMapping[],
        maxIterations: number = 10
    ) {
        super(id, dependsOn, inputParameterMappings, outputParameterMappings);
        this.innerTask = innerTask;
        this.maxIterations = maxIterations;
        this.iterationResults = new Map();
        this.referenceResolver = new LoopReferenceResolver(id, this.iterationResults);
    }

    protected getRequiredInputParameters(): string[] {
        return ["condition"];
    }

    protected getRequiredOutputParameters(): string[] {
        return ["result"];
    }

    /**
     * Simple condition check - just verifies that condition is true
     */
    private checkCondition(conditionValue: WhileConditionValue): boolean {
        if (!conditionValue || typeof conditionValue.value !== 'object') {
            throw new Error(`Invalid condition format for while task ${this.id}`);
        }

        // Simplified to just return the boolean condition
        return conditionValue.value.condition === true;
    }

    async run(inputs: WhileTaskInputs): Promise<WhileTaskOutputs> {
        if (!inputs.condition?.value) {
            throw new Error(`Missing condition for while task ${this.id}`);
        }

        let iteration = 0;
        let lastResults: Value[] = [];

        // Store for iteration results
        this.iterationResults.clear();

        // Make sure the resolver has the current iteration results
        this.referenceResolver.setIterationResults(this.iterationResults);

        // If we have an initial input, add it to iteration results for iteration -1
        // This allows future iterations to reference the input
        if (inputs.initialInput) {
            this.iterationResults.set(-1, new Map([
                ['initialInput', inputs.initialInput.value]
            ]));
        }

        // Main loop - simplified to just check boolean condition and max iterations
        while (this.checkCondition(inputs.condition) && iteration < this.maxIterations) {
            // Resolve any loop references in the inputs using the resolver
            const resolvedInputs = this.referenceResolver.resolveReferences(inputs, iteration);

            // Execute the inner task
            const innerResults = await this.innerTask.execute(new Map(
                Object.entries(resolvedInputs).map(([key, value]) => [key, value])
            ));

            lastResults = innerResults;

            // Store the results for this iteration
            const iterationResultMap = new Map(
                innerResults.map(result => [result.metadata.id, result.value])
            );
            this.iterationResults.set(iteration, iterationResultMap);

            // Update the resolver with the latest results
            this.referenceResolver.addIterationResult(iteration, iterationResultMap);

            iteration++;
        }

        // Create outputs
        const outputs: WhileTaskOutputs = {
            // Primary result is the last output from the inner task
            result: {
                metadata: {
                    id: this.outputParameterMappings[0].valueId,
                    description: this.outputParameterMappings[0].description || 'Result'
                },
                value: lastResults[0]?.value
            }
        };

        // Add all results if there's a mapping for them
        const allResultsMapping = this.outputParameterMappings.find(mapping =>
            mapping.parameterName === 'allResults' || mapping.parameterName === 'results'
        );

        if (allResultsMapping) {
            outputs[allResultsMapping.parameterName] = {
                metadata: {
                    id: allResultsMapping.valueId,
                    description: allResultsMapping.description || 'All results'
                },
                value: Array.from(this.iterationResults.entries())
                    .map(([iter, valueMap]) => ({
                        iteration: iter,
                        outputs: Object.fromEntries(valueMap)
                    }))
            };
        }

        // Add final output mapping if present
        const finalOutputMapping = this.outputParameterMappings.find(mapping =>
            mapping.parameterName === 'finalOutput'
        );

        if (finalOutputMapping && lastResults.length > 0) {
            outputs[finalOutputMapping.parameterName] = {
                metadata: {
                    id: finalOutputMapping.valueId,
                    description: finalOutputMapping.description || 'Final output'
                },
                value: lastResults[0].value
            };
        }

        return outputs;
    }
}