import { WorkflowStateNew } from './workflow_state_new';
import { TaskNew, TaskBase } from '../tasks/task_new';
import { TaskContext } from '../tasks/task';
import { ExecutionContext } from '../utils/reference_resolver';
import { WorkflowConfigNew, TaskConfigNew } from '../../../shared/types_new';
import { TaskType, TaskStatus } from '../../../shared/types';

class MockTask extends TaskBase {
  constructor(
    id: string, 
    inputs: Record<string, any>,
    context: TaskContext,
    private readonly mockOutputs: Record<string, any>,
    private readonly simulateFailure: boolean = false
  ) {
    super(id, inputs, context);
  }
  
  getTaskType(): TaskType {
    return TaskType.LLM;
  }
  
  async run(inputs: Record<string, any>): Promise<Record<string, any>> {
    if (this.simulateFailure) {
      throw new Error(`Simulated failure in task ${this.id}`);
    }
    return { ...this.mockOutputs };
  }
}

describe('WorkflowStateNew', () => {
  let workflowConfig: WorkflowConfigNew;
  let tasks: TaskNew[];
  let workflowState: WorkflowStateNew;
  const workflowRunId = 'run-123';
  
  beforeEach(() => {
    // Create a simple workflow config
    workflowConfig = {
      id: 'test-workflow',
      args: {
        query: { description: 'Input query' }
      },
      tasks: [
        {
          id: 'task1',
          type: TaskType.LLM,
          inputs: {
            query: { type: 'reference', reference: 'args.query' }
          }
        },
        {
          id: 'task2',
          type: TaskType.LLM,
          inputs: {
            content: { type: 'reference', reference: 'tasks.task1.generatedContent' }
          }
        }
      ],
      returns: {
        result: {
          description: 'Final result',
          reference: 'tasks.task2.generatedContent'
        }
      }
    };
    
    // Create task instances
    const taskContext: TaskContext = {
      rootTaskRunId: workflowRunId,
      taskRunId: `${workflowRunId}_task1`,
      parentTaskRunId: workflowRunId
    };
    
    tasks = [
      new MockTask('task1', 
        { query: { type: 'reference' as const, reference: 'args.query' } },
        taskContext,
        { generatedContent: 'Task 1 result' }
      ),
      new MockTask('task2',
        { content: { type: 'reference' as const, reference: 'tasks.task1.generatedContent' } },
        taskContext,
        { generatedContent: 'Task 2 result' }
      )
    ];
    
    // Create workflow state
    workflowState = new WorkflowStateNew(workflowConfig, tasks, workflowRunId);
  });
  
  describe('initialization', () => {
    it('should create workflow state with correct initial properties', () => {
      expect(workflowState.workflowRunId).toBe(workflowRunId);
      expect(workflowState.config).toBe(workflowConfig);
      expect(workflowState.getStatus()).toBe(TaskStatus.PENDING);
      expect(workflowState.isComplete()).toBe(false);
    });
  });
  
  describe('dependency management', () => {
    it('should correctly identify task dependencies', () => {
      workflowState.setupTaskDependencies();
      const readyTasks = workflowState.findReadyTasks();
      
      // Only task1 should be ready initially since it only depends on args
      expect(readyTasks.length).toBe(1);
      expect(readyTasks[0].id).toBe('task1');
    });
    
    it('should update ready tasks when dependencies are completed', () => {
      workflowState.setupTaskDependencies();
      
      // First task becomes ready
      const readyTasks1 = workflowState.findReadyTasks();
      expect(readyTasks1.length).toBe(1);
      expect(readyTasks1[0].id).toBe('task1');
      
      // Mark first task as running then complete it
      workflowState.markTaskAsRunning('task1');
      workflowState.completeTask('task1', { generatedContent: 'Task 1 result' });
      
      // Second task should now be ready
      const readyTasks2 = workflowState.findReadyTasks();
      expect(readyTasks2.length).toBe(1);
      expect(readyTasks2[0].id).toBe('task2');
    });
  });
  
  describe('execution context', () => {
    it('should provide execution context with args and task outputs', () => {
      // Set workflow arguments
      workflowState.setArgs({ query: 'Test query' });
      
      // Complete a task
      workflowState.setupTaskDependencies();
      workflowState.markTaskAsRunning('task1');
      workflowState.completeTask('task1', { generatedContent: 'Task 1 result' });
      
      // Get execution context
      const context = workflowState.getExecutionContext();
      
      // Check context structure
      expect(context.args).toEqual({ query: 'Test query' });
      expect(context.taskOutputs.get('task1')).toEqual({ generatedContent: 'Task 1 result' });
    });
    
    it('should resolve references from execution context', () => {
      // Set workflow arguments
      workflowState.setArgs({ query: 'Test query' });
      
      // Complete a task
      workflowState.setupTaskDependencies();
      workflowState.markTaskAsRunning('task1');
      workflowState.completeTask('task1', { generatedContent: 'Task 1 result' });
      
      // Resolve references
      expect(workflowState.resolveReference('args.query')).toBe('Test query');
      expect(workflowState.resolveReference('tasks.task1.generatedContent')).toBe('Task 1 result');
      expect(workflowState.resolveReference('tasks.task2.generatedContent')).toBeUndefined();
    });
  });
  
  describe('task execution flow', () => {
    it('should correctly track task state through execution lifecycle', async () => {
      // Set workflow arguments
      workflowState.setArgs({ query: 'Test query' });
      
      // Setup dependencies
      workflowState.setupTaskDependencies();
      expect(workflowState.getStatus()).toBe(TaskStatus.RUNNING);
      
      // Get first ready task
      const readyTasks1 = workflowState.findReadyTasks();
      expect(readyTasks1.length).toBe(1);
      const task1 = readyTasks1[0];
      
      // Mark first task as running
      workflowState.markTaskAsRunning(task1.id);
      expect(workflowState.hasRunningTasks()).toBe(true);
      
      // Execute first task
      const context1 = workflowState.getExecutionContext();
      const result1 = await task1.execute(context1);
      
      // Complete first task
      workflowState.completeTask(task1.id, result1);
      expect(workflowState.hasRunningTasks()).toBe(false);
      
      // Get second ready task
      const readyTasks2 = workflowState.findReadyTasks();
      expect(readyTasks2.length).toBe(1);
      const task2 = readyTasks2[0];
      
      // Mark second task as running
      workflowState.markTaskAsRunning(task2.id);
      expect(workflowState.hasRunningTasks()).toBe(true);
      
      // Execute second task
      const context2 = workflowState.getExecutionContext();
      const result2 = await task2.execute(context2);
      
      // Complete second task
      workflowState.completeTask(task2.id, result2);
      
      // Workflow should now be complete
      expect(workflowState.isComplete()).toBe(true);
      expect(workflowState.getStatus()).toBe(TaskStatus.COMPLETED);
      
      // Check workflow outputs
      const outputs = workflowState.getOutputs();
      expect(outputs).toEqual({ result: 'Task 2 result' });
    });
    
    it('should handle task failures', () => {
      // Set workflow arguments
      workflowState.setArgs({ query: 'Test query' });
      
      // Setup dependencies
      workflowState.setupTaskDependencies();
      
      // Mark first task as running then fail it
      workflowState.markTaskAsRunning('task1');
      workflowState.failTask('task1', 'Test failure reason');
      
      // Check workflow status
      expect(workflowState.hasFailedTasks()).toBe(true);
      expect(workflowState.getStatus()).toBe(TaskStatus.FAILED);
      
      // Check failure reasons
      const reasons = workflowState.getFailureReasons();
      expect(reasons.get('task1')).toBe('Test failure reason');
    });
  });
});