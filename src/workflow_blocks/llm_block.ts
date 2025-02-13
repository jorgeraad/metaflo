import { Workflow, WorkflowValue } from "../model/workflow";
import { AiClient, AiModelType, LlmMessage } from "../lib/ai_client";

export interface LlmPromptValue extends WorkflowValue {
  id: string;
  description: string;
  value: Promise<{
    prompt: string;
  }>;
}

export class LlmBlock implements Workflow {
  aiClient: AiClient;

  constructor(
    readonly id: string,
    readonly prompt: LlmPromptValue,
    readonly contextValues: WorkflowValue[],
    readonly outputs: WorkflowValue[]
  ) {
    this.aiClient = new AiClient(AiModelType.OPENAI_GPT_4O_MINI);
  }

  async evaluate() {
    const query = await this.prompt.value;
    const prompt: LlmMessage = {
      role: "system",
      message: createPromptText(query.prompt, this.contextValues, this.outputs),
    };

    console.log(`Prompt for LLM block ${this.id}: ${prompt}`);

    const response = await this.aiClient.getCompletion(prompt);

    console.log(`Response from LLM block ${this.id}: ${response}`);

    const json = JSON.parse(response);

    for (const output of this.outputs) {
      output.value = json[output.id].value;
    }
  }
}

function createPromptText(
  query: string,
  contextValues: WorkflowValue[],
  outputs: WorkflowValue[]
): string {
  return `
    ${query}

    Here is some additional context:
    
    ${contextValues
      .map(
        (contextValue) => `
            id: ${JSON.stringify(contextValue.value)}
            description: ${JSON.stringify(contextValue.description)}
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
