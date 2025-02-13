import { Workflow } from "./model/workflow";

class WorkflowFactory {
  buildWorkflow(workflowObject): Workflow {
    return {
      evaluate: () => {},
    };
  }
}
