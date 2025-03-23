import { 
  TaskType, 
  ParameterMapping, 
  WorkflowConfig 
} from '../../../shared/types';
import { WorkflowConfigNew } from '../../../shared/types_new';
import { convertLegacyWorkflow, convertToLegacyWorkflow } from './workflow_converter';

describe('WorkflowConverter', () => {
  describe('convertLegacyWorkflow', () => {
    it('should convert a simple workflow with direct parameter references', () => {
      // Arrange
      const legacyWorkflow: WorkflowConfig = {
        id: 'workflow-query', // Add id to match the test expectation
        inputs: [
          { valueId: 'query', parameterName: 'query', description: 'Search query input', value: undefined },
          { valueId: 'limit', parameterName: 'limit', description: 'Max results', value: 5 }
        ],
        outputs: [
          { valueId: 'search-results', parameterName: 'results', description: 'Search results', value: undefined }
        ],
        tasks: [
          {
            id: 'search',
            type: TaskType.SEARCH,
            inputs: [
              { valueId: 'query', parameterName: 'query', description: 'Query from input', value: undefined },
              { valueId: 'limit', parameterName: 'limit', description: 'Result limit', value: undefined }
            ],
            outputs: [
              { valueId: 'search-results', parameterName: 'results', description: 'Search results', value: undefined }
            ]
          }
        ]
      };

      // Act
      const result = convertLegacyWorkflow(legacyWorkflow);

      // Assert
      expect(result.id).toBe('workflow-query');
      expect(result.args).toEqual({
        'query': { description: 'Search query input' },
        'limit': { description: 'Max results' }
      });
      expect(result.tasks).toHaveLength(1);
      expect(result.tasks[0]).toEqual({
        id: 'search',
        type: TaskType.SEARCH,
        inputs: {
          'query': { type: 'reference', reference: 'args.query' },
          'limit': { type: 'reference', reference: 'args.limit' }
        }
      });
      expect(result.returns).toEqual({
        'results': { description: 'Search results', reference: 'tasks.search.results' }
      });
    });

    it('should convert a workflow with static values', () => {
      // Arrange
      const legacyWorkflow: WorkflowConfig = {
        id: 'content-processor', // Add id to workflow
        inputs: [
          { valueId: 'content', parameterName: 'content', description: 'Content to process', value: undefined }
        ],
        outputs: [
          { valueId: 'generated-content', parameterName: 'result', description: 'Generated content', value: undefined }
        ],
        tasks: [
          {
            id: 'llm',
            type: TaskType.LLM,
            inputs: [
              { valueId: 'content', parameterName: 'content', description: 'Content from input', value: undefined },
              { valueId: 'static-query', parameterName: 'mainQuery', description: 'Static query', value: 'Summarize this:' }
            ],
            outputs: [
              { valueId: 'generated-content', parameterName: 'generatedContent', description: 'Generated content', value: undefined }
            ]
          }
        ]
      };

      // Act
      const result = convertLegacyWorkflow(legacyWorkflow);

      // Assert
      expect(result.tasks[0].inputs).toEqual({
        'content': { type: 'reference', reference: 'args.content' },
        'mainQuery': { type: 'value', value: 'Summarize this:' }
      });
    });

    it('should convert a workflow with task dependencies', () => {
      // Arrange
      const legacyWorkflow: WorkflowConfig = {
        id: 'research-summarizer', // Add id to workflow
        inputs: [
          { valueId: 'topic', parameterName: 'topic', description: 'Topic to research', value: undefined }
        ],
        outputs: [
          { valueId: 'final-summary', parameterName: 'summary', description: 'Final summary', value: undefined }
        ],
        tasks: [
          {
            id: 'search',
            type: TaskType.SEARCH,
            inputs: [
              { valueId: 'topic', parameterName: 'query', description: 'Search query', value: undefined }
            ],
            outputs: [
              { valueId: 'search-results', parameterName: 'results', description: 'Search results', value: undefined }
            ]
          },
          {
            id: 'summarize',
            type: TaskType.LLM,
            inputs: [
              { valueId: 'search-results', parameterName: 'content', description: 'Content to summarize', value: undefined },
              { valueId: 'static-prompt', parameterName: 'mainQuery', description: 'Prompt', value: 'Summarize these search results:' }
            ],
            outputs: [
              { valueId: 'final-summary', parameterName: 'generatedContent', description: 'Summary', value: undefined }
            ]
          }
        ]
      };

      // Act
      const result = convertLegacyWorkflow(legacyWorkflow);

      // Assert
      expect(result.tasks[1].inputs).toEqual({
        'content': { type: 'reference', reference: 'tasks.search.results' },
        'mainQuery': { type: 'value', value: 'Summarize these search results:' }
      });
      expect(result.returns).toEqual({
        'summary': { description: 'Final summary', reference: 'tasks.summarize.generatedContent' }
      });
    });
  });

  describe('convertToLegacyWorkflow', () => {
    it('should convert a reference-based workflow back to value-based format', () => {
      // Arrange
      const newWorkflow: WorkflowConfigNew = {
        id: 'test-workflow',
        args: {
          'query': { description: 'Search query input' }
        },
        tasks: [
          {
            id: 'search',
            type: TaskType.SEARCH,
            inputs: {
              'query': { type: 'reference', reference: 'args.query' },
              'limit': { type: 'value', value: 5 }
            }
          },
          {
            id: 'summarize',
            type: TaskType.LLM,
            inputs: {
              'content': { type: 'reference', reference: 'tasks.search.results' },
              'mainQuery': { type: 'value', value: 'Summarize these results:' }
            }
          }
        ],
        returns: {
          'summary': { description: 'Summary of results', reference: 'tasks.summarize.generatedContent' }
        }
      };

      // Act
      const result = convertToLegacyWorkflow(newWorkflow);

      // Assert
      expect(result.inputs).toHaveLength(1);
      expect(result.inputs[0].valueId).toBe('query');
      expect(result.tasks).toHaveLength(2);
      
      // Check task inputs connections
      const searchTask = result.tasks.find(t => t.id === 'search');
      const summarizeTask = result.tasks.find(t => t.id === 'summarize');
      
      expect(searchTask?.inputs.find(i => i.parameterName === 'query')?.valueId).toBe('query');
      expect(searchTask?.inputs.find(i => i.parameterName === 'limit')?.value).toBe(5);
      
      // Find the search results output value ID
      const searchResultsValueId = searchTask?.outputs.find(o => o.parameterName === 'results')?.valueId;
      expect(summarizeTask?.inputs.find(i => i.parameterName === 'content')?.valueId).toBe(searchResultsValueId);
      
      // Check workflow output connection
      const summaryContentValueId = summarizeTask?.outputs.find(o => o.parameterName === 'generatedContent')?.valueId;
      expect(result.outputs[0].valueId).toBe(summaryContentValueId);
    });
  });

  describe('Bidirectional conversion', () => {
    it('should maintain semantic equivalence after bidirectional conversion', () => {
      // Arrange
      const originalWorkflow: WorkflowConfig = {
        id: 'document-analyzer', // Add id to workflow
        inputs: [
          { valueId: 'document', parameterName: 'document', description: 'Document to analyze', value: undefined }
        ],
        outputs: [
          { valueId: 'final-analysis', parameterName: 'analysis', description: 'Document analysis', value: undefined }
        ],
        tasks: [
          {
            id: 'extract',
            type: TaskType.LLM,
            inputs: [
              { valueId: 'document', parameterName: 'content', description: 'Document content', value: undefined },
              { valueId: 'extract-prompt', parameterName: 'mainQuery', description: 'Extraction prompt', value: 'Extract key points:' }
            ],
            outputs: [
              { valueId: 'extracted-points', parameterName: 'generatedContent', description: 'Extracted points', value: undefined }
            ]
          },
          {
            id: 'analyze',
            type: TaskType.LLM,
            inputs: [
              { valueId: 'extracted-points', parameterName: 'content', description: 'Points to analyze', value: undefined },
              { valueId: 'analyze-prompt', parameterName: 'mainQuery', description: 'Analysis prompt', value: 'Analyze these points:' }
            ],
            outputs: [
              { valueId: 'final-analysis', parameterName: 'generatedContent', description: 'Final analysis', value: undefined }
            ]
          }
        ]
      };

      // Act
      const newFormat = convertLegacyWorkflow(originalWorkflow);
      const roundTrip = convertToLegacyWorkflow(newFormat);

      // Assert - check that the task connections are preserved
      // Input to first task
      const originalExtractTask = originalWorkflow.tasks.find(t => t.id === 'extract');
      const roundTripExtractTask = roundTrip.tasks.find(t => t.id === 'extract');
      expect(originalExtractTask?.inputs.find(i => i.parameterName === 'content')?.valueId)
        .toBe('document');
      expect(roundTripExtractTask?.inputs.find(i => i.parameterName === 'content')?.valueId)
        .toBe('document');

      // Task to task connection
      const originalAnalyzeTask = originalWorkflow.tasks.find(t => t.id === 'analyze');
      const roundTripAnalyzeTask = roundTrip.tasks.find(t => t.id === 'analyze');
      
      // The exact value IDs might change, but they should be consistent within the workflow
      const originalExtractOutputId = originalExtractTask?.outputs.find(o => o.parameterName === 'generatedContent')?.valueId;
      const roundTripExtractOutputId = roundTripExtractTask?.outputs.find(o => o.parameterName === 'generatedContent')?.valueId;
      
      expect(originalAnalyzeTask?.inputs.find(i => i.parameterName === 'content')?.valueId)
        .toBe(originalExtractOutputId);
      expect(roundTripAnalyzeTask?.inputs.find(i => i.parameterName === 'content')?.valueId)
        .toBe(roundTripExtractOutputId);

      // Output connection
      const originalAnalyzeOutputId = originalAnalyzeTask?.outputs.find(o => o.parameterName === 'generatedContent')?.valueId;
      const roundTripAnalyzeOutputId = roundTripAnalyzeTask?.outputs.find(o => o.parameterName === 'generatedContent')?.valueId;
      
      expect(originalWorkflow.outputs[0].valueId).toBe(originalAnalyzeOutputId);
      expect(roundTrip.outputs[0].valueId).toBe(roundTripAnalyzeOutputId);
    });
  });
});