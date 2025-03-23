import { TaskType, TaskInputs } from "../../../../shared/types";
import { Task, TaskContext } from "../task";
import { AiClient, LlmMessage, AiModelType } from "../../lib/ai_clients/ai_client";
import { createAiClient } from "../../lib/ai_client_factory";

/**
 * Task for executing Large Language Model requests with reference-based parameters
 */
export class LlmTask extends Task<Record<string, any>, Record<string, any>> {
  private aiClient: AiClient;
  
  /**
   * Creates a new LLM task instance
   * @param id Unique identifier for the task
   * @param inputs Input parameter mappings
   * @param context Execution context information
   * @param model AI model type to use
   * @param aiClient Optional AI client instance (for testing)
   */
  constructor(
    id: string,
    inputs: TaskInputs,
    context: TaskContext,
    model: AiModelType = AiModelType.GEMINI_2_FLASH_THINKING,
    aiClient?: AiClient
  ) {
    super(id, inputs, context);
    this.aiClient = aiClient || createAiClient(model);
  }
  
  /**
   * Gets the task type
   * @returns LLM task type
   */
  getTaskType(): TaskType {
    return TaskType.LLM;
  }
  
  /**
   * Runs the LLM task with resolved inputs
   * @param inputs Object containing resolved input values
   * @returns Promise resolving to task outputs
   */
  async run(inputs: Record<string, any>): Promise<Record<string, any>> {
    // Prepare prompt from inputs
    const mainQuery = inputs.mainQuery || "";
    const content = inputs.content || "";
    
    // Create full prompt
    const prompt = this.createPromptText(mainQuery, content);
    
    // Optional parameters
    const options = inputs.options || {};
    
    // Create LLM message
    const message: LlmMessage = {
      content: prompt,
      role: "user"
    };
    
    // Get AI completion
    const responseContent = await this.aiClient.getCompletion(message);
    
    // Return standardized output format
    return {
      generatedContent: responseContent,
      metadata: {
        model: this.aiClient.model,
        prompt
      }
    };
  }
  
  /**
   * Creates a formatted prompt text from inputs
   * @param mainQuery Main query or instruction
   * @param content Content to process
   * @returns Formatted prompt
   */
  private createPromptText(mainQuery: string, content: any): string {
    if (!mainQuery && !content) {
      throw new Error("Either mainQuery or content must be provided");
    }
    
    if (!content) {
      return mainQuery;
    }
    
    if (!mainQuery) {
      return typeof content === 'string' ? content : JSON.stringify(content, null, 2);
    }
    
    // If content is an object, stringify it nicely
    const contentStr = typeof content === 'string' 
      ? content 
      : JSON.stringify(content, null, 2);
    
    return `${mainQuery}\n\n${contentStr}`;
  }
}