export interface LlmMessage {
  content: string;
  role: string;
}

export enum AiModelType {
  OPENAI_GPT_4O = "gpt-4o",
  OPENAI_GPT_4O_MINI = "gpt-4o-mini",
  OPENAI_O1_PREVIEW = "o1-preview",
  GEMINI_PRO = "gemini-pro",
  GEMINI_2_FLASH = "gemini-2.0-flash",
  GEMINI_2_FLASH_THINKING = "gemini-2.0-flash-thinking-exp-01-21"
}

export abstract class AiClient {
  protected chat: LlmMessage[];

  constructor(readonly model: AiModelType, chat: LlmMessage[] = []) {
    this.chat = chat;
  }

  abstract getCompletion(message: LlmMessage): Promise<string>;
}