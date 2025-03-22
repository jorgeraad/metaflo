import {
  parseReference,
  resolvePath,
  validateReference,
  resolveReference,
  isParameterReference,
  isParameterValue,
  extractTaskDependencies,
  ExecutionContext
} from './reference_resolver';

describe('Reference Resolver', () => {
  describe('parseReference', () => {
    it('should parse simple reference', () => {
      const result = parseReference('args.query');
      expect(result.scope).toBe('args');
      expect(result.path).toEqual(['query']);
    });

    it('should parse nested reference', () => {
      const result = parseReference('tasks.search.results');
      expect(result.scope).toBe('tasks');
      expect(result.path).toEqual(['search', 'results']);
    });

    it('should handle deeply nested paths', () => {
      const result = parseReference('tasks.process.data.items.0');
      expect(result.scope).toBe('tasks');
      expect(result.path).toEqual(['process', 'data', 'items', '0']);
    });
  });

  describe('resolvePath', () => {
    it('should resolve simple path', () => {
      const obj = { name: 'test' };
      expect(resolvePath(obj, ['name'])).toBe('test');
    });

    it('should resolve nested path', () => {
      const obj = { user: { id: 123, profile: { name: 'Alice' } } };
      expect(resolvePath(obj, ['user', 'profile', 'name'])).toBe('Alice');
    });

    it('should return undefined for invalid path', () => {
      const obj = { user: { id: 123 } };
      expect(resolvePath(obj, ['user', 'profile', 'name'])).toBeUndefined();
    });

    it('should handle array paths', () => {
      const obj = { items: [{ id: 1 }, { id: 2 }] };
      expect(resolvePath(obj, ['items', '1', 'id'])).toBe(2);
    });
  });

  describe('validateReference', () => {
    it('should validate correct references', () => {
      expect(validateReference('args.query')).toBe(true);
      expect(validateReference('tasks.search.results')).toBe(true);
      expect(validateReference('tasks.process.data.items')).toBe(true);
    });

    it('should reject invalid references', () => {
      expect(validateReference('.query')).toBe(false);
      expect(validateReference('invalid')).toBe(false);
      expect(validateReference('args.')).toBe(false);
      expect(validateReference('args..query')).toBe(false);
      expect(validateReference('output.result')).toBe(false);
    });
  });

  describe('resolveReference', () => {
    let context: ExecutionContext;

    beforeEach(() => {
      context = {
        args: {
          query: 'test query',
          options: { limit: 5 }
        },
        taskOutputs: new Map([
          ['search', { results: ['result1', 'result2'], metadata: { count: 2 } }],
          ['process', { data: { items: [1, 2, 3] } }]
        ])
      };
    });

    it('should resolve args references', () => {
      expect(resolveReference('args.query', context)).toBe('test query');
      expect(resolveReference('args.options.limit', context)).toBe(5);
    });

    it('should resolve task output references', () => {
      expect(resolveReference('tasks.search.results', context)).toEqual(['result1', 'result2']);
      expect(resolveReference('tasks.search.metadata.count', context)).toBe(2);
      expect(resolveReference('tasks.process.data.items.1', context)).toBe(2);
    });

    it('should return undefined for invalid references', () => {
      expect(resolveReference('args.missing', context)).toBeUndefined();
      expect(resolveReference('tasks.missing.output', context)).toBeUndefined();
      expect(resolveReference('tasks.search.missing', context)).toBeUndefined();
    });
  });

  describe('isParameterReference and isParameterValue', () => {
    it('should correctly identify parameter references', () => {
      expect(isParameterReference({ type: 'reference' as const, reference: 'args.query' })).toBe(true);
      expect(isParameterReference({ type: 'value' as const, value: 'test' })).toBe(false);
    });

    it('should correctly identify parameter values', () => {
      expect(isParameterValue({ type: 'value' as const, value: 'test' })).toBe(true);
      expect(isParameterValue({ type: 'reference' as const, reference: 'args.query' })).toBe(false);
    });
  });

  describe('extractTaskDependencies', () => {
    it('should extract task dependencies from inputs', () => {
      const inputs = {
        content: { type: 'reference' as const, reference: 'tasks.search.results' },
        query: { type: 'reference' as const, reference: 'args.query' },
        processor: { type: 'reference' as const, reference: 'tasks.extract.text' },
        limit: { type: 'value' as const, value: 5 }
      };

      const dependencies = extractTaskDependencies(inputs);
      expect(dependencies.size).toBe(2);
      expect(dependencies.has('search')).toBe(true);
      expect(dependencies.has('extract')).toBe(true);
      expect(dependencies.has('query')).toBe(false); // args.query is not a task dependency
    });

    it('should return empty set when no task dependencies', () => {
      const inputs = {
        query: { type: 'reference' as const, reference: 'args.query' },
        limit: { type: 'value' as const, value: 5 }
      };

      const dependencies = extractTaskDependencies(inputs);
      expect(dependencies.size).toBe(0);
    });
  });
});