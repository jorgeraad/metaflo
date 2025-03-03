import { Value } from "../tasks/task";

/**
 * Loop reference interfaces
 */
export interface LoopRefValue extends Value<{ loopRef: string }> { }
export interface LoopRefsValue extends Value<{ loopRefs: string }> { }
export interface LoopMetadataValue extends Value<{ loopMetadata: string }> { }

/**
 * Interface for storing iteration results
 */
export interface IterationResult {
    iteration: number;
    outputs: Record<string, any>;
}

/**
 * Class for handling loop references and their resolution
 */
export class LoopReferenceResolver {
    private taskId: string;
    private iterationResults: Map<number, Map<string, any>>;

    constructor(taskId: string, iterationResults: Map<number, Map<string, any>> = new Map()) {
        this.taskId = taskId;
        this.iterationResults = iterationResults;
    }

    /**
     * Sets the iteration results store
     */
    public setIterationResults(results: Map<number, Map<string, any>>): void {
        this.iterationResults = results;
    }

    /**
     * Adds a new iteration result
     */
    public addIterationResult(iteration: number, values: Map<string, any>): void {
        this.iterationResults.set(iteration, values);
    }

    /**
     * Validates a loop reference string
     * Format: taskId.iterationSpecifier.valueId
     * Where iterationSpecifier can be:
     * - A number (0, 1, 2, etc) for absolute reference
     * - $all for all iterations
     * - $current for current iteration
     * - $current+N or $current-N for relative references
     * - $last for the last iteration
     */
    public validateLoopReference(reference: string): boolean {
        // Basic format validation using regex
        // Supports taskId.iteration.valueId format with special $ notation for non-absolute references
        const loopRefPattern = /^[a-zA-Z0-9-_]+\.((\d+)|(\$all)|(\$current[+-]?\d*)|(\$last))(\.[a-zA-Z0-9-_]+)+$/;

        if (!loopRefPattern.test(reference)) {
            return false;
        }

        // Check that the reference starts with this task's ID if it's a self-reference
        const parts = reference.split('.');
        if (parts[0] === this.taskId) {
            // For self-references, we need at least 3 parts: taskId.iteration.valueId
            if (parts.length < 3) {
                return false;
            }
        }

        return true;
    }

    /**
     * Validates a range reference in loopRefs
     * Format: start:end (where either can use $current, absolute numbers, etc.)
     */
    public validateRangeReference(range: string): boolean {
        // Check if it's a range (contains :)
        if (!range.includes(':')) {
            return false;
        }

        const [start, end] = range.split(':').map(part => part.trim());

        // Check that both parts are valid iteration references
        const startValid = /^(\d+|\$current[+-]?\d*|\$last)$/.test(start);
        const endValid = /^(\d+|\$current[+-]?\d*|\$last)$/.test(end);

        return startValid && endValid;
    }

    /**
     * Resolves an iteration specifier to an actual iteration index
     * @param iterSpecifier The iteration specifier (number, $current, $last, etc.)
     * @param currentIteration The current iteration index
     * @returns The resolved iteration index or indices
     */
    public resolveIterationSpecifier(iterSpecifier: string, currentIteration: number): number | number[] {
        // Handle $all special case
        if (iterSpecifier === '$all') {
            return Array.from(this.iterationResults.keys());
        }

        // Handle $last special case
        if (iterSpecifier === '$last') {
            const keys = Array.from(this.iterationResults.keys());
            return Math.max(...keys);
        }

        // Handle $current and $current+/-N cases
        if (iterSpecifier.startsWith('$current')) {
            if (iterSpecifier === '$current') {
                return currentIteration;
            }

            // Handle relative offsets like $current+1 or $current-2
            const offsetMatch = iterSpecifier.match(/\$current([+-]\d+)$/);
            if (offsetMatch && offsetMatch[1]) {
                const offset = parseInt(offsetMatch[1]);
                return currentIteration + offset;
            }
        }

        // Handle numeric iteration index
        return parseInt(iterSpecifier);
    }

    /**
     * Resolves a range reference to array of iteration indices
     * @param rangeRef The range reference (e.g., "0:3" or "$current-2:$current")
     * @param currentIteration The current iteration index
     * @returns Array of resolved iteration indices
     */
    public resolveRangeReference(rangeRef: string, currentIteration: number): number[] {
        const [startSpec, endSpec] = rangeRef.split(':').map(part => part.trim());

        // Resolve start and end specifiers to actual indices
        const startIdx = this.resolveIterationSpecifier(startSpec, currentIteration) as number;
        const endIdx = this.resolveIterationSpecifier(endSpec, currentIteration) as number;

        // Create array of indices in the range [startIdx, endIdx]
        const indices: number[] = [];
        for (let i = startIdx; i <= endIdx; i++) {
            if (this.iterationResults.has(i)) {
                indices.push(i);
            }
        }

        return indices;
    }

    /**
     * Gets a value from a specific iteration result
     * @param iteration The iteration index
     * @param valueId The ID of the value to retrieve
     * @returns The value from that iteration, or undefined if not found
     */
    public getIterationValue(iteration: number, valueId: string): any {
        if (!this.iterationResults.has(iteration)) {
            return undefined;
        }

        return this.iterationResults.get(iteration)?.get(valueId);
    }

    /**
     * Resolves a loop reference to its actual value
     * @param reference The loop reference string
     * @param currentIteration The current iteration index
     * @returns The resolved value
     */
    public resolveLoopReference(reference: string, currentIteration: number): any {
        const parts = reference.split('.');
        const taskId = parts[0];
        const iterSpecifier = parts[1];
        const valueId = parts.slice(2).join('.');

        // Currently only supports self-references to the current task
        if (taskId !== this.taskId) {
            throw new Error(`Referenced task ${taskId} is not supported yet. Only self-references are supported.`);
        }

        // Resolve the iteration specifier
        const resolvedIter = this.resolveIterationSpecifier(iterSpecifier, currentIteration);

        // Handle single iteration case
        if (typeof resolvedIter === 'number') {
            return this.getIterationValue(resolvedIter, valueId);
        }

        // Handle multiple iterations case ($all)
        if (Array.isArray(resolvedIter)) {
            return resolvedIter.map(iter => this.getIterationValue(iter, valueId))
                .filter(value => value !== undefined);
        }

        return undefined;
    }

    /**
     * Processes loop metadata and returns the corresponding value
     * @param metadataRef The metadata reference string
     * @param currentIteration The current iteration index
     * @returns The resolved metadata value
     */
    public resolveLoopMetadata(metadataRef: string, currentIteration: number): any {
        const metaParts = metadataRef.split('.');

        if (metaParts[0] !== this.taskId) {
            throw new Error(`Referenced task ${metaParts[0]} is not supported yet. Only self-references are supported.`);
        }

        // Provide metadata based on the property name
        switch (metaParts[1]) {
            case '$currentIndex':
                return currentIteration;

            case '$iterationHistory':
                // Create a simplified version of iteration history
                return Array.from(this.iterationResults.entries())
                    .map(([iter, valueMap]) => ({
                        iteration: iter,
                        values: Object.fromEntries(valueMap)
                    }));

            default:
                throw new Error(`Unknown loop metadata property: ${metaParts[1]}`);
        }
    }

    /**
     * Resolves all loop references in an object
     * @param input The input object that may contain loop references
     * @param currentIteration The current iteration index
     * @returns The input with all loop references resolved
     */
    public resolveReferences<T>(input: T, currentIteration: number): T {
        if (!input || typeof input !== 'object') {
            return input;
        }

        // Handle Value objects with loopRef, loopRefs, or loopMetadata
        if ('value' in (input as any)) {
            const valueObj = input as any;

            // Handle single loop reference
            if (valueObj.value && typeof valueObj.value === 'object' && 'loopRef' in valueObj.value) {
                const loopRef = valueObj.value.loopRef;

                if (typeof loopRef !== 'string') {
                    throw new Error('Loop reference must be a string');
                }

                if (!this.validateLoopReference(loopRef)) {
                    throw new Error(`Invalid loop reference format: ${loopRef}`);
                }

                const resolvedValue = this.resolveLoopReference(loopRef, currentIteration);
                return {
                    ...valueObj,
                    value: resolvedValue
                };
            }

            // Handle multiple loop references
            if (valueObj.value && typeof valueObj.value === 'object' && 'loopRefs' in valueObj.value) {
                const loopRefs = valueObj.value.loopRefs;

                if (typeof loopRefs !== 'string') {
                    throw new Error('Loop references must be a string');
                }

                const refList = loopRefs.split(',').map((ref: string) => ref.trim());
                const resolvedValues: any[] = [];

                for (const ref of refList) {
                    // Handle range references with colon syntax
                    if (ref.includes(':')) {
                        if (!this.validateRangeReference(ref)) {
                            throw new Error(`Invalid range reference format in loopRefs: ${ref}`);
                        }

                        const indices = this.resolveRangeReference(ref, currentIteration);
                        const valueIdParts = ref.split(':')[0].split('.');
                        const valueId = valueIdParts.slice(2).join('.');

                        // Add all values in the range to the resolved values
                        for (const idx of indices) {
                            const val = this.getIterationValue(idx, valueId);
                            if (val !== undefined) {
                                resolvedValues.push(val);
                            }
                        }
                    }
                    // Handle regular references
                    else if (this.validateLoopReference(ref)) {
                        const resolvedValue = this.resolveLoopReference(ref, currentIteration);
                        if (resolvedValue !== undefined) {
                            resolvedValues.push(resolvedValue);
                        }
                    } else {
                        throw new Error(`Invalid loop reference format in loopRefs: ${ref}`);
                    }
                }

                return {
                    ...valueObj,
                    value: resolvedValues
                };
            }

            // Handle loop metadata
            if (valueObj.value && typeof valueObj.value === 'object' && 'loopMetadata' in valueObj.value) {
                const metadataRef = valueObj.value.loopMetadata;

                if (typeof metadataRef !== 'string') {
                    throw new Error('Loop metadata reference must be a string');
                }

                const resolvedValue = this.resolveLoopMetadata(metadataRef, currentIteration);
                return {
                    ...valueObj,
                    value: resolvedValue
                };
            }
        }

        // For objects, recursively resolve references in all properties
        const result = { ...input as any };
        for (const key in result) {
            if (result.hasOwnProperty(key)) {
                result[key] = this.resolveReferences(result[key], currentIteration);
            }
        }

        return result as T;
    }
}