import "dotenv/config";
import { config } from "dotenv";
import { AiClient, AiModelType, LlmMessage } from "./ai_clients/ai_client";
import { GeminiClient } from "./ai_clients/gemini_client";

config();

export type { LlmMessage } from './ai_clients/ai_client';
export { AiClient, AiModelType } from './ai_clients/ai_client';
export { GeminiClient } from './ai_clients/gemini_client';

// Factory function to create the appropriate AI client
export function createAiClient(model: AiModelType, chat: LlmMessage[] = []): AiClient {
  switch (model) {
    case AiModelType.GEMINI_2_FLASH:
    case AiModelType.GEMINI_2_FLASH_THINKING:
      return new GeminiClient(model, chat);
    default:
      throw new Error(`Unsupported AI model type: ${model}`);
  }
}
