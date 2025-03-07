import { LoopReferenceResolver, LoopIndicesMap } from './loop_reference_resolver';

describe('LoopReferenceResolver', () => {
    let resolver: LoopReferenceResolver;
    let loopIndices: LoopIndicesMap;

    beforeEach(() => {
        resolver = new LoopReferenceResolver();

        // Set up a map of loop task IDs to their current indices
        loopIndices = new Map();

        // Add outer loop
        loopIndices.set('outer-loop', {
            currentIndex: 3
        });

        // Add inner loop
        loopIndices.set('inner-loop', {
            currentIndex: 7
        });

        // Add simple loop
        loopIndices.set('loop', {
            currentIndex: 5
        });
    });

    test('resolves basic loop reference with current index', () => {
        const result = resolver.getValueIdFromReference('loop.$current.output', loopIndices);
        expect(result).toEqual(['loop.5.output']);
    });

    test('resolves basic loop reference with relative index', () => {
        // Test $current-N syntax
        const result = resolver.getValueIdFromReference('loop.$current-2.output', loopIndices);
        expect(result).toEqual(['loop.3.output']);
    });

    test('resolves basic loop reference with all iterations', () => {
        // Setup a smaller loop for easier testing
        loopIndices.set('small-loop', {
            currentIndex: 2
        });

        // Test $all syntax - should include iterations 0 to currentIndex (inclusive)
        const result = resolver.getValueIdFromReference('small-loop.$all.some-output', loopIndices);
        expect(result).toEqual([
            'small-loop.0.some-output',
            'small-loop.1.some-output',
            'small-loop.2.some-output'
        ]);
    });

    test('resolves nested loop reference', () => {
        // Test nested reference with current indices
        const result = resolver.getValueIdFromReference(
            'outer-loop.$current-1.inner-loop.$current-1.some-output',
            loopIndices
        );

        expect(result).toEqual(['outer-loop.2.inner-loop.6.some-output']);
    });

    test('resolves range references', () => {
        // Test range syntax with relative references
        const result = resolver.getValueIdFromReference(
            'loop.$current-2:$current.improvement-summary',
            loopIndices
        );

        expect(result).toEqual([
            'loop.3.improvement-summary',
            'loop.4.improvement-summary',
            'loop.5.improvement-summary'
        ]);
    });

    test('resolves multiple references', () => {
        // Test comma-separated references
        const result = resolver.getValueIdFromReference(
            'loop.0.output,loop.1.output',
            loopIndices
        );

        expect(result).toEqual([
            'loop.0.output',
            'loop.1.output'
        ]);
    });

    test('throws error for out of bounds indices', () => {
        expect(() => {
            // Try to access an index beyond the current index
            resolver.getValueIdFromReference('loop.6.output', loopIndices);
        }).toThrow('out of bounds');
    });

    test('throws error for invalid references', () => {
        expect(() => {
            resolver.getValueIdFromReference('non-existent-loop.$current.output', loopIndices);
        }).toThrow('Loop information not found');
    });
});