export interface ValueMetadata {
  id: string;
  description: string;
}

export interface Value<T = any> {
  metadata: ValueMetadata;
  value: T;
}

export enum TaskType {
  LLM,
  SEARCH,
}

export abstract class Task<TInputs extends Value[] = Value[], TOutputs extends Value[] = Value[]> {
  id: string;
  dependsOn: Task<any, any>[];
  outputMetdata: ValueMetadata[];

  constructor(
    id: string,
    dependsOn: Task<any, any>[] = [],
    inputMetdata: ValueMetadata[],
    outputMetdata: ValueMetadata[]
  ) {
    this.id = id;
    this.dependsOn = dependsOn;
    this.outputMetdata = outputMetdata;
  }

  abstract run(...inputs: TInputs): Promise<TOutputs>;

  async execute(): Promise<TOutputs> {
    const inputPromises = this.dependsOn.map((task) => task.execute());
    const resolvedInputs = await Promise.all(inputPromises);
    const flattenedInputs = resolvedInputs.flat() as TInputs;

    return await this.run(...flattenedInputs);
  }
}
