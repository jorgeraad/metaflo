import {
  EventBus,
  WorkflowRunStartedEvent,
  WorkflowRunCompletedEvent,
  WorkflowRunFailedEvent,
  eventBus,
  EventType,
} from "../events";
import { db } from "../db/database";

/**
 * Service responsible for persisting workflow run information and ensuring
 * that task runs are properly associated with workflow runs.
 */
export class WorkflowRunPersistenceService {
  private eventBus: EventBus;

  /**
   * Creates a new WorkflowRunPersistenceService.
   *
   * @param eventBus The event bus to listen for events (defaults to global instance)
   */
  constructor(customEventBus?: EventBus) {
    this.eventBus = customEventBus || eventBus;
    this.registerEventHandlers();
  }

  /**
   * Registers event handlers for workflow lifecycle events.
   */
  private registerEventHandlers(): void {
    this.eventBus.on(
      EventType.WORKFLOW_RUN_STARTED,
      this.handleWorkflowRunStarted.bind(this)
    );
    this.eventBus.on(
      EventType.WORKFLOW_RUN_COMPLETED,
      this.handleWorkflowRunCompleted.bind(this)
    );
    this.eventBus.on(
      EventType.WORKFLOW_RUN_FAILED,
      this.handleWorkflowRunFailed.bind(this)
    );

    console.log(
      "[WorkflowRunPersistenceService] Registered event handlers for workflow lifecycle events"
    );
  }

  /**
   * Handles workflow run started events.
   *
   * @param event The workflow run started event
   */
  private async handleWorkflowRunStarted(
    event: WorkflowRunStartedEvent
  ): Promise<void> {
    console.log(
      `[WorkflowRunPersistenceService] Workflow run ${event.workflowRunId} started for workflow ${event.workflowId}`
    );

    // The workflow run was already created in the ExecutionService, so no need to create it here
    // We could add additional processing if needed in the future
  }

  /**
   * Handles workflow run completed events.
   *
   * @param event The workflow run completed event
   */
  private async handleWorkflowRunCompleted(
    event: WorkflowRunCompletedEvent
  ): Promise<void> {
    console.log(
      `[WorkflowRunPersistenceService] Workflow run ${event.workflowRunId} completed`
    );

    try {
      // Get the workflow run
      const workflowRun = await db.getWorkflowRun(event.workflowRunId);
      if (!workflowRun) {
        console.warn(
          `[WorkflowRunPersistenceService] Workflow run ${event.workflowRunId} not found when processing completion`
        );
        return;
      }

      // Get all task runs for this workflow run
      const taskRuns = await db.listTaskRuns(event.workflowRunId);

      // Ensure the workflow run has all task runs properly associated
      // This is a defensive measure in case some tasks weren't properly associated during execution
      if (taskRuns.length > 0) {
        // Check if each task run is in the workflow run tasks array
        if (!workflowRun.run.tasks) {
          workflowRun.run.tasks = [];
        }

        const workflowTaskIds = new Set(
          workflowRun.run.tasks
            .filter((t) => t && t.taskId) // Ensure we only consider valid tasks
            .map((t) => t.taskId)
        );

        let updated = false;
        for (const taskRun of taskRuns) {
          // Only add the task if its taskId is not already in the workflow
          if (
            taskRun.run &&
            taskRun.run.taskId &&
            !workflowTaskIds.has(taskRun.run.taskId)
          ) {
            workflowRun.run.tasks.push(taskRun.run);
            workflowTaskIds.add(taskRun.run.taskId); // Add to set to avoid duplicates
            updated = true;
            console.log(
              `[WorkflowRunPersistenceService] Added missing task ${taskRun.run.taskId} to workflow run ${event.workflowRunId}`
            );
          }
        }

        // Update the workflow run if changes were made
        if (updated) {
          await db.updateWorkflowRun(event.workflowRunId, workflowRun.run);
          console.log(
            `[WorkflowRunPersistenceService] Updated workflow run ${event.workflowRunId} to include all task runs`
          );
        }
      }
    } catch (error) {
      console.error(
        `[WorkflowRunPersistenceService] Error handling workflow run completed event: ${error}`
      );
    }
  }

  /**
   * Handles workflow run failed events.
   *
   * @param event The workflow run failed event
   */
  private async handleWorkflowRunFailed(
    event: WorkflowRunFailedEvent
  ): Promise<void> {
    console.log(
      `[WorkflowRunPersistenceService] Workflow run ${event.workflowRunId} failed: ${event.error}`
    );

    try {
      // Similar to completed event, ensure all task runs are properly associated
      const workflowRun = await db.getWorkflowRun(event.workflowRunId);
      if (!workflowRun) {
        console.warn(
          `[WorkflowRunPersistenceService] Workflow run ${event.workflowRunId} not found when processing failure`
        );
        return;
      }

      // Get all task runs for this workflow run
      const taskRuns = await db.listTaskRuns(event.workflowRunId);

      // Ensure the workflow run has all task runs properly associated
      if (taskRuns.length > 0) {
        if (!workflowRun.run.tasks) {
          workflowRun.run.tasks = [];
        }

        const workflowTaskIds = new Set(
          workflowRun.run.tasks
            .filter((t) => t && t.taskId) // Ensure we only consider valid tasks
            .map((t) => t.taskId)
        );

        let updated = false;
        for (const taskRun of taskRuns) {
          // Only add the task if its taskId is not already in the workflow
          if (
            taskRun.run &&
            taskRun.run.taskId &&
            !workflowTaskIds.has(taskRun.run.taskId)
          ) {
            workflowRun.run.tasks.push(taskRun.run);
            workflowTaskIds.add(taskRun.run.taskId); // Add to set to avoid duplicates
            updated = true;
            console.log(
              `[WorkflowRunPersistenceService] Added missing task ${taskRun.run.taskId} to workflow run ${event.workflowRunId}`
            );
          }
        }

        if (updated) {
          await db.updateWorkflowRun(event.workflowRunId, workflowRun.run);
          console.log(
            `[WorkflowRunPersistenceService] Updated workflow run ${event.workflowRunId} to include all task runs`
          );
        }
      }
    } catch (error) {
      console.error(
        `[WorkflowRunPersistenceService] Error handling workflow run failed event: ${error}`
      );
    }
  }
}

// Export class only, not singleton instance
// The ServiceManager will create and manage the instance
