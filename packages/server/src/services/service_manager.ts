import { EventBus, eventBus } from "../events";
import { TaskRunPersistenceService } from "./task_run_persistence_service";
import { WorkflowRunPersistenceService } from "./workflow_run_persistence_service";
import { db } from "../db/database";

/**
 * Manages the lifecycle and initialization of all application services.
 * Uses the Singleton pattern to ensure a single instance throughout the application.
 */
export class ServiceManager {
  private static instance: ServiceManager;

  private _taskRunPersistenceService: TaskRunPersistenceService | null = null;
  private _workflowRunPersistenceService: WorkflowRunPersistenceService | null =
    null;
  private _eventBus: EventBus;

  private constructor(customEventBus?: EventBus) {
    this._eventBus = customEventBus || eventBus;
  }

  /**
   * Gets the singleton instance of ServiceManager
   */
  public static getInstance(customEventBus?: EventBus): ServiceManager {
    if (!ServiceManager.instance) {
      ServiceManager.instance = new ServiceManager(customEventBus);
    }
    return ServiceManager.instance;
  }

  /**
   * Initializes all services and ensures they are properly registered.
   */
  public async initialize(): Promise<void> {
    console.log("Initializing services...");

    // Initialize database first
    await db.initialize();
    console.log("Database initialized");

    // Initialize services
    this._taskRunPersistenceService = new TaskRunPersistenceService(
      this._eventBus
    );
    this._workflowRunPersistenceService = new WorkflowRunPersistenceService(
      this._eventBus
    );

    console.log("Services initialized");

    // Log registered handlers for debugging
    this.logEventHandlerStatus();
  }

  /**
   * Logs the status of all event handlers for diagnostic purposes.
   */
  public logEventHandlerStatus(): void {
    const eventTypes = [
      "TASK_STARTED",
      "TASK_COMPLETED",
      "TASK_FAILED",
      "WORKFLOW_RUN_STARTED",
      "WORKFLOW_RUN_COMPLETED",
      "WORKFLOW_RUN_FAILED",
    ];

    console.log("Event handler registration:");
    for (const eventType of eventTypes) {
      // @ts-ignore - eventBus._handlers is private but useful for diagnostics
      const handlers = this._eventBus._handlers?.[eventType] || [];
      console.log(`${eventType}: ${handlers.length} handler(s) registered`);

      if (handlers.length === 0) {
        console.warn(`⚠️ No handlers registered for ${eventType}`);
      }
    }
  }

  /**
   * Checks task associations in workflow runs.
   * This is a diagnostic method formerly in the scripts directory.
   */
  public async checkTaskAssociations(): Promise<void> {
    try {
      console.log("Checking task associations in workflow runs...");

      // Get all workflows first
      const workflows = await db.listWorkflows();
      console.log(`Found ${workflows.length} workflows`);

      // Check each workflow's runs
      let totalWorkflowRuns = 0;

      for (const workflow of workflows) {
        // Parse the workflow JSON string to get the name
        let workflowData;
        try {
          workflowData = JSON.parse(workflow.workflow);
        } catch (e) {
          workflowData = { name: "unknown" };
        }

        console.log(
          `\nChecking workflow: ${workflow.id} (${workflowData.name || "unnamed"})`
        );

        // Get all runs for this workflow
        const workflowRuns = await db.listWorkflowRuns(workflow.id);
        console.log(`  ${workflowRuns.length} runs found for this workflow`);
        totalWorkflowRuns += workflowRuns.length;

        for (const workflowRun of workflowRuns) {
          console.log(`  - Checking workflow run: ${workflowRun.id}`);

          // Get all task runs for this workflow run
          const taskRuns = await db.listTaskRuns(workflowRun.id);
          console.log(
            `    ${taskRuns.length} task runs found for this workflow run`
          );

          // Check if each task run is in the workflow run tasks array
          const workflowTasks = workflowRun.run.tasks || [];
          console.log(
            `    ${workflowTasks.length} tasks in workflow run tasks array`
          );

          // Check for missing task runs in the workflow
          const workflowTaskIds = new Set(
            workflowTasks.filter((t) => t && t.taskId).map((t) => t.taskId)
          );

          for (const taskRun of taskRuns) {
            if (
              taskRun.run &&
              taskRun.run.taskId &&
              !workflowTaskIds.has(taskRun.run.taskId)
            ) {
              console.log(
                `    ⚠️ Task ${taskRun.run.taskId} (task run ID: ${taskRun.id}) is not in workflow run tasks array`
              );
            }
          }

          // Check for tasks in workflow that have no task run
          const taskRunIds = new Set(
            taskRuns
              .filter((tr) => tr.run && tr.run.taskId)
              .map((tr) => tr.run.taskId)
          );

          for (const task of workflowTasks) {
            if (task && task.taskId && !taskRunIds.has(task.taskId)) {
              console.log(
                `    ⚠️ Task ${task.taskId} in workflow run tasks array has no corresponding task run`
              );
            }
          }
        }
      }

      console.log(
        `\nChecked a total of ${totalWorkflowRuns} workflow runs across ${workflows.length} workflows`
      );
      console.log("Check complete!");
    } catch (error) {
      console.error("Error checking task associations:", error);
    }
  }

  // Getters for services
  get taskRunPersistenceService(): TaskRunPersistenceService {
    if (!this._taskRunPersistenceService) {
      throw new Error(
        "TaskRunPersistenceService not initialized. Call initialize() first."
      );
    }
    return this._taskRunPersistenceService;
  }

  get workflowRunPersistenceService(): WorkflowRunPersistenceService {
    if (!this._workflowRunPersistenceService) {
      throw new Error(
        "WorkflowRunPersistenceService not initialized. Call initialize() first."
      );
    }
    return this._workflowRunPersistenceService;
  }
}

// Export a singleton instance for convenience
export const serviceManager = ServiceManager.getInstance();
