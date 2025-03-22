import { GoogleGenerativeAI, GenerativeModel } from "@google/generative-ai";
import "dotenv/config";
import { AiClient, AiModelType, LlmMessage } from "./ai_client";

export class GeminiClient extends AiClient {
  private genAI: GoogleGenerativeAI;
  private geminiModel: GenerativeModel;

  constructor(modelType: AiModelType, chat: LlmMessage[] = []) {
    super(modelType, chat);

    const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
    if (!GEMINI_API_KEY) {
      throw new Error("GEMINI_API_KEY is not set");
    }

    this.genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
    this.geminiModel = this.genAI.getGenerativeModel({
      model: this.mapModelType(modelType),
    });
  }

  private mapModelType(modelType: AiModelType): string {
    switch (modelType) {
      case AiModelType.GEMINI_2_FLASH:
        return "gemini-2.0-flash";
      case AiModelType.GEMINI_2_FLASH_THINKING:
        return "gemini-2.0-flash-thinking-exp-01-21";
      default:
        throw new Error(`Unsupported model type for Gemini: ${modelType}`);
    }
  }

  private mapRole(role: string): string {
    switch (role) {
      case "system":
      case "user":
        return "user";
      case "assistant":
        return "model";
      case "function":
        return "function";
      default:
        return "user"; // Default to user for unknown roles
    }
  }

  async getCompletion(message: LlmMessage): Promise<string> {
    this.chat.push(message);

    const chat = this.geminiModel.startChat({
      history: this.chat.map((msg) => ({
        role: this.mapRole(msg.role),
        parts: [{ text: msg.content }],
      })),
    });

    const result = await chat.sendMessage([{ text: message.content }]);
    const response = await result.response;
    const content = response.text();

    if (!content) {
      throw new Error("No response from Gemini model");
    }

    this.chat.push({ role: "assistant", content });
    return content;
  }
}
