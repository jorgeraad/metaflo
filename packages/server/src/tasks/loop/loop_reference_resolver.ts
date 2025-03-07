import { parseLoopReference, LoopReference, IterationSpecifier } from "./loop_reference_schemas";

/**
 * A map of loop task IDs to their current indices
 * This is the minimal information needed to resolve loop references
 */
export type LoopIndicesMap = Map<string, { currentIndex: number }>;

/**
 * Class for resolving loop references to absolute value IDs
 */
export class LoopReferenceResolver {
    /**
     * Resolves a loop reference string to corresponding absolute value ID(s)
     * 
     * @param reference The loop reference string to resolve (e.g., "loop.$current-1.output")
     * @param loopIndices Map of loop task IDs to their current indices
     * @returns A single ID string for references that always resolve to one value,
     *          or an array of ID strings for references that can resolve to multiple values
     */
    getValueIdFromReference(reference: string, loopIndices: LoopIndicesMap): string | string[] {
        // Parse the reference into a structured object
        const parsedRef = typeof reference === 'string'
            ? parseLoopReference(reference)
            : reference;

        const result = this.resolveLoopReference(parsedRef, loopIndices);

        // For references that always return a single value, return the string directly
        if (this.isSingleValueReference(parsedRef) && result.length === 1) {
            return result[0];
        }

        // Otherwise return the array of results
        return result;
    }

    /**
     * Given a reference string, returns all loop task IDs that are referenced.
     * 
     * E.g., reference: "outer-loop.$current-1.inner-loop.$current-1.some-output",
     * returns: ["outer-loop", "inner-loop"]
     * @param reference The reference string to parse
     */
    getAllLoopTaskIdsFromReference(reference: string): string[] {
        // Parse the reference into a structured object
        const parsedRef = parseLoopReference(reference);
        
        switch (parsedRef.type) {
            case 'basic':
                return [parsedRef.taskId];
                
            case 'metadata':
                return [parsedRef.taskId];
                
            case 'nested':
                return [parsedRef.outerTaskId, parsedRef.innerTaskId];
                
            case 'multiple':
                // Flatten all task IDs from multiple references and remove duplicates
                return [...new Set(parsedRef.references.flatMap(ref => 
                    this.getAllLoopTaskIdsFromReference(JSON.stringify(ref))
                ))];
                
            default:
                throw new Error(`Unsupported loop reference type: ${(parsedRef as any).type}`);
        }
    }

    /**
     * Determines if a reference type will always resolve to a single value
     */
    private isSingleValueReference(ref: LoopReference): boolean {
        switch (ref.type) {
            case 'metadata':
                return true;
            case 'basic':
                return ref.iterationSpecifier.type === 'numeric' ||
                    ref.iterationSpecifier.type === 'current' ||
                    ref.iterationSpecifier.type === 'relative';
            case 'nested':
                return ref.outerIterationSpecifier.type !== 'all' &&
                    ref.outerIterationSpecifier.type !== 'range' &&
                    ref.innerIterationSpecifier.type !== 'all' &&
                    ref.innerIterationSpecifier.type !== 'range';
            case 'multiple':
                return false;
            default:
                return false;
        }
    }

    /**
     * Resolves a structured loop reference to absolute value ID(s)
     */
    private resolveLoopReference(
        loopRef: LoopReference,
        loopIndices: LoopIndicesMap
    ): string[] {
        switch (loopRef.type) {
            case 'basic':
                return this.resolveBasicReference(loopRef, loopIndices);

            case 'metadata':
                return this.resolveMetadataReference(loopRef, loopIndices);

            case 'nested':
                return this.resolveNestedReference(loopRef, loopIndices);

            case 'multiple':
                return this.resolveMultipleReferences(loopRef, loopIndices);

            default:
                throw new Error(`Unsupported loop reference type: ${(loopRef as any).type}`);
        }
    }

    /**
     * Resolves a basic loop reference like "loop.$current.output"
     */
    private resolveBasicReference(
        ref: { taskId: string; iterationSpecifier: IterationSpecifier; outputId: string },
        loopIndices: LoopIndicesMap
    ): string[] {
        // Get the loop info for this task ID
        const loopInfo = this.getLoopInfo(ref.taskId, loopIndices);

        // Resolve the iteration indices
        const indices = this.resolveIterationIndices(ref.iterationSpecifier, loopInfo);

        // Generate absolute value IDs for each resolved index
        return indices.map(index => `${ref.taskId}.${index}.${ref.outputId}`);
    }

    /**
     * Resolves a metadata reference like "loop.$current.$metadata.index"
     */
    private resolveMetadataReference(
        ref: { taskId: string; field: string },
        loopIndices: LoopIndicesMap
    ): string[] {
        // Get the loop info for this task ID
        const loopInfo = this.getLoopInfo(ref.taskId, loopIndices);

        // For metadata fields, return a special format ID
        return [`${ref.taskId}.$metadata.${ref.field}`];
    }

    /**
     * Resolves a nested loop reference like "outer-loop.$current.inner-loop.$current.output"
     */
    private resolveNestedReference(
        ref: {
            outerTaskId: string;
            outerIterationSpecifier: IterationSpecifier;
            innerTaskId: string;
            innerIterationSpecifier: IterationSpecifier;
            outputId: string
        },
        loopIndices: LoopIndicesMap
    ): string[] {
        // Get the loop info for the outer task
        const outerLoopInfo = this.getLoopInfo(ref.outerTaskId, loopIndices);

        // Resolve outer iteration indices
        const outerIndices = this.resolveIterationIndices(ref.outerIterationSpecifier, outerLoopInfo);

        // Get the loop info for the inner task
        const innerLoopInfo = this.getLoopInfo(ref.innerTaskId, loopIndices);

        // Resolve inner iteration indices
        const innerIndices = this.resolveIterationIndices(ref.innerIterationSpecifier, innerLoopInfo);

        const result: string[] = [];

        // Generate absolute value IDs for each combination of outer and inner indices
        for (const outerIndex of outerIndices) {
            for (const innerIndex of innerIndices) {
                result.push(`${ref.outerTaskId}.${outerIndex}.${ref.innerTaskId}.${innerIndex}.${ref.outputId}`);
            }
        }

        return result;
    }

    /**
     * Resolves multiple references separated by commas
     */
    private resolveMultipleReferences(
        ref: { references: LoopReference[] },
        loopIndices: LoopIndicesMap
    ): string[] {
        return ref.references.flatMap(r => this.resolveLoopReference(r, loopIndices));
    }

    /**
     * Gets the loop info for a given task ID, throwing an error if not found
     */
    private getLoopInfo(taskId: string, loopIndices: LoopIndicesMap): { currentIndex: number } {
        const info = loopIndices.get(taskId);
        if (!info) {
            throw new Error(`Loop information not found for task ID: ${taskId}`);
        }
        return info;
    }

    /**
     * Resolves an iteration specifier to actual iteration indices
     */
    private resolveIterationIndices(
        specifier: IterationSpecifier,
        loopInfo: { currentIndex: number }
    ): number[] {
        switch (specifier.type) {
            case 'numeric':
                const index = specifier.index;
                if (index < 0 || index > loopInfo.currentIndex) {
                    throw new Error(
                        `Index ${index} is out of bounds (current index: ${loopInfo.currentIndex})`
                    );
                }
                return [index];

            case 'current':
                return [loopInfo.currentIndex];

            case 'relative': {
                const targetIndex = loopInfo.currentIndex - specifier.offset;
                if (targetIndex < 0 || targetIndex > loopInfo.currentIndex) {
                    throw new Error(
                        `Relative index ${targetIndex} is out of bounds (current index: ${loopInfo.currentIndex})`
                    );
                }
                return [targetIndex];
            }

            case 'all': {
                // Return all iteration indices from 0 to currentIndex (inclusive)
                return Array.from({ length: loopInfo.currentIndex + 1 }, (_, i) => i);
            }

            case 'range': {
                // Critical fix: Parse the range correctly
                // First, get the start and end indices
                const start = this.resolveRangeBound(specifier.start, loopInfo);
                const end = this.resolveRangeBound(specifier.end, loopInfo);

                if (start > end) {
                    throw new Error(`Invalid range: start (${start}) is greater than end (${end})`);
                }

                if (start < 0 || end > loopInfo.currentIndex) {
                    throw new Error(
                        `Range [${start}:${end}] is out of bounds (current index: ${loopInfo.currentIndex})`
                    );
                }

                // Generate the range of indices from start to end (inclusive)
                const indices: number[] = [];
                for (let i = start; i <= end; i++) {
                    indices.push(i);
                }

                return indices;
            }

            default:
                throw new Error(`Unsupported iteration specifier type: ${(specifier as any).type}`);
        }
    }

    /**
     * Resolves a range bound expression (start or end) to an actual index
     */
    private resolveRangeBound(
        bound: string,
        loopInfo: { currentIndex: number }
    ): number {
        // Numeric index
        if (/^\d+$/.test(bound)) {
            return parseInt(bound, 10);
        }

        // Current iteration
        if (bound === '$current') {
            return loopInfo.currentIndex;
        }

        // Relative iteration (e.g., $current-2)
        if (bound.startsWith('$current-')) {
            const offset = parseInt(bound.replace('$current-', ''), 10);
            return loopInfo.currentIndex - offset;
        }

        // Relative addition (e.g., $current+2)
        if (bound.startsWith('$current+')) {
            // invalid. Can't refer to future iterations
            throw new Error(`Invalid range bound: ${bound}. Cannot refer to future iterations`);
        }

        throw new Error(`Invalid range bound: ${bound}`);
    }
}