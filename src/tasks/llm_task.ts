import { Task, Value, TaskInputs, TaskOutputs, InputParameterMapping, OutputParameterMapping } from "./task";
import { AiClient, AiModelType, LlmMessage, createAiClient } from "../lib/ai_client_factory";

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
    outputParameterMappings: OutputParameterMapping[],
    model: AiModelType = AiModelType.GEMINI_2_FLASH_THINKING
  ) {
    super(id, dependsOn, inputParameterMappings, outputParameterMappings);
    this.aiClient = createAiClient(model);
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

    // Validate that we have at least one output parameter mapping
    if (!this.outputParameterMappings?.length) {
      throw new Error("At least one output parameter mapping is required for LlmTask");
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

    const json = this.parseLlmOutput(response);
    const expectedOutputId = this.outputParameterMappings[0].valueId;

    // Check for input keys being incorrectly returned as outputs
    const inputKeys = Object.keys(json).filter(key => key.startsWith('input.'));
    if (inputKeys.length > 0) {
      throw new Error(
        `LLM response incorrectly includes input keys: ${inputKeys.join(', ')}.\n` +
        'The response should only contain generated output content, not input data.\n' +
        `Expected output key: "${expectedOutputId}"`
      );
    }

    if (!json[expectedOutputId]) {
      throw new Error(
        `LLM response missing expected output key "${expectedOutputId}".\n` +
        `Found keys: ${Object.keys(json).join(', ')}\n` +
        `Full response: ${JSON.stringify(json, null, 2)}`
      );
    }

    const outputValue = json[expectedOutputId];
    if (!outputValue.value) {
      throw new Error(
        `LLM response for "${expectedOutputId}" missing required 'value' property.\n` +
        `Response structure: ${JSON.stringify(outputValue, null, 2)}\n` +
        'Expected structure: { "description": string, "value": any }'
      );
    }

    return {
      generatedContent: {
        metadata: {
          id: expectedOutputId,
          description: this.outputParameterMappings[0].description
        },
        value: outputValue.value
      }
    };
  }

  private parseLlmOutput(text: string): any {
    const JSON_MARKER = '```json';
    const BACKTICK_MARKER = '```';

    // Remove triple backticks if they exist
    let cleanedText = text.trim();
    if (cleanedText.startsWith(JSON_MARKER)) {
      cleanedText = cleanedText.slice(JSON_MARKER.length);
    } else if (cleanedText.startsWith(BACKTICK_MARKER)) {
      cleanedText = cleanedText.slice(BACKTICK_MARKER.length);
    }

    if (cleanedText.endsWith(BACKTICK_MARKER)) {
      cleanedText = cleanedText.slice(0, -BACKTICK_MARKER.length);
    }

    cleanedText = cleanedText.trim();

    try {
      return JSON.parse(cleanedText);
    } catch (error: any) {
      throw new Error(`Failed to parse LLM output as JSON: ${error.message}\nReceived: ${text}`);
    }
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

  const expectedOutputs = outputMappings.map(mapping => `"${mapping.valueId}"`).join(', ');

  return `
    ${query}
    Context:
    ${contextText}
        
    IMPORTANT RESPONSE REQUIREMENTS:
    1. Respond with a single, valid JSON object
    2. Include ONLY these output keys: ${expectedOutputs}
    3. DO NOT include any input data in your response
    4. DO NOT prefix keys with "input."
    5. DO NOT include any text before or after the JSON
    6. Properly escape special characters (\\n, \\", etc.)
    
    Response structure must be exactly:
    {
        ${outputMappings
      .map(
        (mapping) => `
            "${mapping.valueId}": {
                "description": "${mapping.description}",
                "value": YOUR_NEW_GENERATED_CONTENT_HERE
            }`
      )
      .join(",\n")}
    }
    
    where YOUR_NEW_GENERATED_CONTENT_HERE can be a string, number, boolean, array, or JSON object, depending on the task requirements.

    Remember: Your response should contain new generated content, not mirror back the input data.`;
}

