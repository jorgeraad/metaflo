import OpenAI from "openai";
import "dotenv/config";
import { config } from "dotenv";

config();

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

if (!OPENAI_API_KEY) {
  throw new Error("OPENAI_API_KEY is not set");
}

const openai = new OpenAI({ apiKey: OPENAI_API_KEY });

export interface LlmMessage {
  content: string;
  role: string;
}

export enum AiModelType {
  OPENAI_GPT_4O = "gpt-4o",
  OPENAI_GPT_4O_MINI = "gpt-4o-mini",
  OPENAI_O1_PREVIEW = "o1-preview",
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
      messages: this.chat.map((message) => ({
        role: "system",
        content: message.content,
      })),
      store: true,
    });

    const response = completion.choices[0].message;

    if (!response || !response.content) {
      throw new Error("No response from AI model");
    }

    this.chat.push(response as LlmMessage);

    return response.content;
  }
}
