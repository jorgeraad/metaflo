import { Task, Value, ValueMetadata } from "./task";
import { AiClient, AiModelType, LlmMessage } from "../lib/ai_client";

export interface LlmQueryValue extends Value<{ query: string }> {}

type LlmInputs = [LlmQueryValue, ...Value[]];
type LlmOutputs = Value[];

export class LlmTask extends Task<LlmInputs, LlmOutputs> {
  aiClient: AiClient;

  constructor(
    id: string,
    dependsOn: Task<any, any>[] = [],
    inputMetdata: ValueMetadata[],
    outputMetdata: ValueMetadata[]
  ) {
    super(id, dependsOn, inputMetdata, outputMetdata);
    this.aiClient = new AiClient(AiModelType.OPENAI_GPT_4O_MINI);
  }

  async run(query: LlmQueryValue, ...contextValues: Value[]): Promise<LlmOutputs> {
    const prompt: LlmMessage = {
      role: "system",
      content: createPromptText(
        query.value.query,
        contextValues,
        this.outputMetdata
      ),
    };

    console.log(`Prompt for LLM block ${this.id}: ${prompt.content}`);

    const response = await this.aiClient.getCompletion(prompt);

    console.log(`Response from LLM block ${this.id}: ${response}`);

    const json = JSON.parse(response);

    return [
      ...this.outputMetdata.map((metadata) => ({
        metadata,
        value: json[metadata.id].value,
      })),
    ];
  }
}

function createPromptText(
  query: string,
  contextValues: Value[],
  outputs: ValueMetadata[]
): string {
  return `
    ${query}

    Here is some additional context:
    
    ${contextValues
      .map(
        (contextValue) => `
            id: ${JSON.stringify(contextValue.value)}
            description: ${JSON.stringify(contextValue.metadata.description)}
            value: ${JSON.stringify(contextValue.value)}`
      )
      .join("\n")}
        
    Your response MUST be in perfect JSON format with NO extra information as it will be run through a JSON parser. Fill in the values for the following keys labeled VALUE_HERE:
    
    {
        ${outputs
          .map(
            (output) => `
                ${output.id}: {
                    description: ${output.description}
                    value: VALUE_HERE
                }
            `
          )
          .join(",\n")}
    }`;
}
