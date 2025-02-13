import OpenAI from "openai";
const openai = new OpenAI();

export interface LlmMessage {
  message: string;
  role: string;
}

export enum AiModelType {
  OPENAI_GPT_4O = "gpt-4o",
  OPENAI_GPT_4O_MINI = "gpt-4o-mini",
}

export class AiClient {
  chat: LlmMessage[];

  constructor(readonly model: AiModelType, chat: LlmMessage[] = []) {
    this.chat = chat;
  }

  async getCompletion(message: LlmMessage): Promise<string> {
    this.chat.push(message);

    const completion = await openai.chat.completions.create({
      model: this.model.toString(),
      messages: this.chat,
      store: true,
    });

    const response = completion.choices[0].message;

    this.chat.push(response);

    return response.content;
  }
}
