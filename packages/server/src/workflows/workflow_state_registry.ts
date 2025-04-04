import { WorkflowState } from "./workflow_state";

/**
 * Service to manage active workflow states.
 */
export class WorkflowStateRegistry {
  private activeWorkflows: Map<string, WorkflowState> = new Map();

  /**
   * Registers a workflow state.
   * @param workflowRunId - The unique ID for the workflow run.
   * @param state - The workflow state to register.
   */
  register(workflowRunId: string, state: WorkflowState): void {
    this.activeWorkflows.set(workflowRunId, state);
  }

  /**
   * Retrieves a workflow state by its run ID.
   * @param workflowRunId - The unique ID for the workflow run.
   * @returns The workflow state, or undefined if not found.
   */
  get(workflowRunId: string): WorkflowState | undefined {
    return this.activeWorkflows.get(workflowRunId);
  }

  /**
   * Removes a workflow state by its run ID.
   * @param workflowRunId - The unique ID for the workflow run.
   */
  remove(workflowRunId: string): void {
    this.activeWorkflows.delete(workflowRunId);
  }
}
