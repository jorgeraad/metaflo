import { Workflow } from "./model/workflow";

class WorkflowFactory {
  buildWorkflow(): Workflow {
    return {
      evaluate: () => {},
    };
  }
}
