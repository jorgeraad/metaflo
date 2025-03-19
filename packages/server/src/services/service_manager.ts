import { EventBus, EventType } from "../events";
import { TaskRunPersistenceService } from "./task_run_persistence_service";
import { WorkflowRunPersistenceService } from "./workflow_run_persistence_service";
import { db } from "../db/database";
import { TaskExecutionService } from "./task_execution_service";
import { ExecutionService } from "./execution_service";
import { TaskFactory } from "../workflows/workflow_factory";
import { WorkflowValidator } from "../workflows/validation/workflow_validator";
/**
 * Manages the lifecycle and initialization of all application services.
 */
export class ServiceManager {
  private taskRunPersistenceService: TaskRunPersistenceService | null = null;
  private workflowRunPersistenceService: WorkflowRunPersistenceService | null =
    null;
  private taskExecutionService: TaskExecutionService | null = null;
  private executionService: ExecutionService | null = null;

  constructor(
    private readonly eventBus: EventBus,
    private readonly taskFactory: TaskFactory,
    private readonly workflowValidator: WorkflowValidator
  ) {}

  /**
   * Initializes all services and ensures they are properly registered.
   */
  public async initialize(): Promise<void> {
    console.log("Initializing services...");

    // Initialize database first
    await db.initialize();
    console.log("Database initialized");

    // Initialize services using injected dependencies
    this.taskRunPersistenceService = new TaskRunPersistenceService(
      this.eventBus
    );
    this.workflowRunPersistenceService = new WorkflowRunPersistenceService(
      this.eventBus
    );
    this.taskExecutionService = new TaskExecutionService(this.eventBus);
    this.executionService = new ExecutionService(
      this.taskFactory,
      this.taskExecutionService,
      this.eventBus,
      this.workflowValidator
    );

    // Give a small delay to ensure all event handlers are registered
    await new Promise((resolve) => setTimeout(resolve, 100));

    console.log("Services initialized");

    // Log registered handlers for debugging
    this.logEventHandlerStatus();
  }

  /**
   * Logs the status of all event handlers for diagnostic purposes.
   */
  public logEventHandlerStatus(): void {
    // Get all possible event types from the enum
    const eventTypes = Object.values(EventType);

    console.log("Event handler registration:");

    // Use the public API to get registered event types
    const registeredTypes = this.eventBus.getRegisteredEventTypes();

    for (const eventType of eventTypes) {
      const isRegistered = registeredTypes.includes(eventType);
      console.log(
        `${eventType}: ${isRegistered ? "1" : "0"} handler(s) registered`
      );

      if (!isRegistered) {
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
          const workflowTasks = workflowRun.tasks || [];
          console.log(
            `    ${workflowTasks.length} tasks in workflow run tasks array`
          );

          // Check for missing task runs in the workflow
          const workflowTaskIds = new Set(
            workflowTasks.filter((t) => t && t.taskId).map((t) => t.taskId)
          );

          for (const taskRun of taskRuns) {
            if (taskRun.taskId && !workflowTaskIds.has(taskRun.taskId)) {
              console.log(
                `    ⚠️ Task ${taskRun.taskId} (task run ID: ${taskRun.id}) is not in workflow run tasks array`
              );
            }
          }

          // Check for tasks in workflow that have no task run
          const taskRunIds = new Set(
            taskRuns.filter((tr) => tr && tr.taskId).map((tr) => tr.taskId)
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
  getTaskRunPersistenceService(): TaskRunPersistenceService {
    if (!this.taskRunPersistenceService) {
      throw new Error(
        "TaskRunPersistenceService not initialized. Call initialize() first."
      );
    }
    return this.taskRunPersistenceService;
  }

  getWorkflowRunPersistenceService(): WorkflowRunPersistenceService {
    if (!this.workflowRunPersistenceService) {
      throw new Error(
        "WorkflowRunPersistenceService not initialized. Call initialize() first."
      );
    }
    return this.workflowRunPersistenceService;
  }

  getTaskExecutionService(): TaskExecutionService {
    if (!this.taskExecutionService) {
      throw new Error(
        "TaskExecutionService not initialized. Call initialize() first."
      );
    }
    return this.taskExecutionService;
  }

  getExecutionService(): ExecutionService {
    if (!this.executionService) {
      throw new Error(
        "ExecutionService not initialized. Call initialize() first."
      );
    }
    return this.executionService;
  }
}
