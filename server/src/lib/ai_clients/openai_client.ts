import OpenAI from "openai";
import "dotenv/config";
import { config } from "dotenv";
import { AiClient, AiModelType, LlmMessage } from "./ai_client";

config();

export class OpenAiClient extends AiClient {
  private openai: OpenAI;

  constructor(model: AiModelType, chat: LlmMessage[] = []) {
    super(model, chat);

    const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
    if (!OPENAI_API_KEY) {
      throw new Error("OPENAI_API_KEY is not set");
    }

    this.openai = new OpenAI({ apiKey: OPENAI_API_KEY });
  }

  async getCompletion(message: LlmMessage): Promise<string> {
    this.chat.push(message);

    const completion = await this.openai.chat.completions.create({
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