import {
  referenceSchema,
  parameterValueSchema,
  parameterInputSchema,
  argDefinitionSchema,
  taskInputsSchema,
  returnMappingSchema
} from './reference_schema';

describe('Reference Schema Validation', () => {
  describe('referenceSchema', () => {
    it('should validate correct references', () => {
      expect(() => referenceSchema.parse({ type: 'reference', reference: 'args.query' })).not.toThrow();
      expect(() => referenceSchema.parse({ type: 'reference', reference: 'tasks.search.results' })).not.toThrow();
      expect(() => referenceSchema.parse({ type: 'reference', reference: 'tasks.process.data.items' })).not.toThrow();
    });

    it('should reject invalid references', () => {
      expect(() => referenceSchema.parse({ type: 'reference', reference: '.query' })).toThrow();
      expect(() => referenceSchema.parse({ type: 'reference', reference: 'invalid' })).toThrow();
      expect(() => referenceSchema.parse({ type: 'reference', reference: 'args.' })).toThrow();
      expect(() => referenceSchema.parse({ type: 'reference', reference: 'args..query' })).toThrow();
      expect(() => referenceSchema.parse({ type: 'reference', reference: 'output.result' })).toThrow();
    });

    it('should reject objects without reference property', () => {
      expect(() => referenceSchema.parse({ type: 'reference' })).toThrow();
      expect(() => referenceSchema.parse({ type: 'value', value: 'test' })).toThrow();
      expect(() => referenceSchema.parse({})).toThrow();
    });
  });

  describe('parameterValueSchema', () => {
    it('should validate various value types', () => {
      expect(() => parameterValueSchema.parse({ type: 'value', value: 'test' })).not.toThrow();
      expect(() => parameterValueSchema.parse({ type: 'value', value: 123 })).not.toThrow();
      expect(() => parameterValueSchema.parse({ type: 'value', value: true })).not.toThrow();
      expect(() => parameterValueSchema.parse({ type: 'value', value: null })).not.toThrow();
      expect(() => parameterValueSchema.parse({ type: 'value', value: { nested: 'object' } })).not.toThrow();
      expect(() => parameterValueSchema.parse({ type: 'value', value: [1, 2, 3] })).not.toThrow();
    });

    it('should reject objects without value property', () => {
      expect(() => parameterValueSchema.parse({ type: 'value' })).toThrow();
      expect(() => parameterValueSchema.parse({ type: 'reference', reference: 'args.query' })).toThrow();
      expect(() => parameterValueSchema.parse({})).toThrow();
    });
  });

  describe('parameterInputSchema', () => {
    it('should validate both reference and value types', () => {
      expect(() => parameterInputSchema.parse({ type: 'reference', reference: 'args.query' })).not.toThrow();
      expect(() => parameterInputSchema.parse({ type: 'value', value: 'test' })).not.toThrow();
    });

    it('should reject invalid objects', () => {
      expect(() => parameterInputSchema.parse({})).toThrow();
      expect(() => parameterInputSchema.parse({ invalid: 'property' })).toThrow();
      expect(() => parameterInputSchema.parse({ type: 'reference', reference: 'invalid' })).toThrow();
      expect(() => parameterInputSchema.parse({ reference: 'args.query' })).toThrow(); // Missing type
      expect(() => parameterInputSchema.parse({ value: 'test' })).toThrow(); // Missing type
    });

    it('should reject objects with invalid type', () => {
      expect(() => 
        parameterInputSchema.parse({ type: 'unknown', reference: 'args.query' })
      ).toThrow();
    });
  });

  describe('argDefinitionSchema', () => {
    it('should validate correct argument definitions', () => {
      expect(() => 
        argDefinitionSchema.parse({ description: 'This is a test argument' })
      ).not.toThrow();
    });

    it('should reject invalid argument definitions', () => {
      expect(() => argDefinitionSchema.parse({})).toThrow();
      expect(() => argDefinitionSchema.parse({ name: 'test' })).toThrow();
      expect(() => argDefinitionSchema.parse({ description: 123 })).toThrow();
    });
  });

  describe('taskInputsSchema', () => {
    it('should validate correct task inputs', () => {
      expect(() => 
        taskInputsSchema.parse({
          query: { type: 'reference', reference: 'args.query' },
          limit: { type: 'value', value: 5 }
        })
      ).not.toThrow();
    });

    it('should validate empty input object', () => {
      expect(() => taskInputsSchema.parse({})).not.toThrow();
    });

    it('should reject invalid task inputs', () => {
      expect(() => 
        taskInputsSchema.parse({
          query: { type: 'reference', reference: 'invalid' },
          limit: { type: 'value', value: 5 }
        })
      ).toThrow();

      expect(() => 
        taskInputsSchema.parse({
          query: 'not an input object',
          limit: { type: 'value', value: 5 }
        })
      ).toThrow();
    });
  });

  describe('returnMappingSchema', () => {
    it('should validate correct return mappings', () => {
      expect(() => 
        returnMappingSchema.parse({ 
          description: 'Search results',
          reference: 'tasks.search.results'
        })
      ).not.toThrow();
    });

    it('should reject references not starting with tasks', () => {
      expect(() => 
        returnMappingSchema.parse({ 
          description: 'Invalid reference',
          reference: 'args.query'
        })
      ).toThrow();
    });

    it('should reject invalid return mappings', () => {
      expect(() => 
        returnMappingSchema.parse({
          description: 'Missing reference'
        })
      ).toThrow();

      expect(() => 
        returnMappingSchema.parse({
          reference: 'tasks.search.results'
        })
      ).toThrow();

      expect(() => 
        returnMappingSchema.parse({
          description: 'Invalid reference',
          reference: 'tasks'
        })
      ).toThrow();
    });
  });
});