import { Task, Value, TaskInputs, TaskOutputs, InputParameterMapping, OutputParameterMapping } from "./task";
import { AiClient, AiModelType, LlmMessage } from "../lib/ai_client";

export interface LlmQueryValue extends Value<{ query: string }> { }

export interface LlmTaskInputs extends TaskInputs {
  mainQuery: LlmQueryValue;
  [key: string]: Value;  // Allow any additional inputs
}

export interface LlmTaskOutputs extends TaskOutputs {
  generatedContent: Value;
}

export class LlmTask extends Task<LlmTaskInputs, LlmTaskOutputs> {
  aiClient: AiClient;

  constructor(
    id: string,
    dependsOn: Task<any, any>[] = [],
    inputParameterMappings: InputParameterMapping[],
    outputParameterMappings: OutputParameterMapping[]
  ) {
    super(id, dependsOn, inputParameterMappings, outputParameterMappings);
    this.aiClient = new AiClient(AiModelType.OPENAI_GPT_4O_MINI);
  }

  protected getRequiredInputParameters(): string[] {
    // Extract context parameter names from the mappings
    const contextParams = this.inputParameterMappings
      .map(m => m.parameterName)
      .filter(name => name !== "mainQuery");

    return ["mainQuery", ...contextParams];  // Include all mapped parameters as required
  }

  protected getRequiredOutputParameters(): string[] {
    return ["generatedContent"];
  }

  async run(inputs: LlmTaskInputs): Promise<LlmTaskOutputs> {
    // Validate that mainQuery exists
    if (!inputs.mainQuery) {
      throw new Error("mainQuery is required for LlmTask");
    }

    const prompt: LlmMessage = {
      role: "system",
      content: createPromptText(
        inputs.mainQuery.value.query,
        inputs,
        this.outputParameterMappings
      ),
    };

    console.log(`Prompt for LLM block ${this.id}: ${prompt.content}`);
    const response = await this.aiClient.getCompletion(prompt);
    console.log(`Response from LLM block ${this.id}: ${response}`);

    const json = JSON.parse(response);

    return {
      generatedContent: {
        metadata: {
          id: this.outputParameterMappings[0].valueId,
          description: this.outputParameterMappings[0].description
        },
        value: json[this.outputParameterMappings[0].valueId].value
      }
    };
  }
}

function createPromptText(
  query: string,
  inputs: LlmTaskInputs,
  outputMappings: OutputParameterMapping[]
): string {
  // Filter out mainQuery from the context
  const contextInputs = Object.entries(inputs).filter(([key]) => key !== "mainQuery");

  const contextText = contextInputs.map(([key, value]) => `
    ${key}:
    id: ${value.metadata.id}
    description: ${value.metadata.description}
    value: ${JSON.stringify(value.value)}
  `).join('\n');

  return `
    ${query}

    Context:
    ${contextText}
        
    Your response MUST be in perfect JSON format with NO extra information as it will be run through a JSON parser. Fill in the values for the following keys labeled VALUE_HERE:
    
    {
        ${outputMappings
      .map(
        (mapping) => `
                "${mapping.valueId}": {
                    "description": "${mapping.description}",
                    "value": VALUE_HERE
                }`
      )
      .join(",\n")}
    }`;
}
