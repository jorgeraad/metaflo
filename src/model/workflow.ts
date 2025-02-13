export interface Workflow {
  evaluate(): void;
}

export interface WorkflowValue {
  id: string;
  description: string;
  value: Promise<object>;
}

export enum WorkflowBlockType {
  LLM,
  SEARCH,
}
