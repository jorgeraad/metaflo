import { LlmTaskNew } from "./llm_task_new";
import { TaskType } from "../../../../shared/types";
import { ExecutionContext } from "../../utils/reference_resolver";
import { AiClient, LlmMessage, AiModelType } from "../../lib/ai_clients/ai_client";

// Mock AI client for testing
class MockAiClient extends AiClient {
  constructor() {
    super(AiModelType.OPENAI_GPT_4O);
    this.chat = [];
  }
  
  async getCompletion(message: LlmMessage): Promise<string> {
    return `Response to: ${message.content}`;
  }
}

describe("LlmTaskNew", () => {
  let task: LlmTaskNew;
  let mockAiClient: AiClient;
  
  beforeEach(() => {
    mockAiClient = new MockAiClient();
    
    // Create task with reference-based inputs
    task = new LlmTaskNew(
      "test-llm-task",
      {
        mainQuery: { type: "reference" as const, reference: "args.query" },
        content: { type: "reference" as const, reference: "tasks.previous.output" },
        options: { type: "value" as const, value: { temperature: 0.7 } }
      },
      {
        rootTaskRunId: "root-123",
        taskRunId: "task-123",
        parentTaskRunId: "parent-123"
      },
      mockAiClient
    );
  });
  
  it("should have the correct task type", () => {
    expect(task.getTaskType()).toBe(TaskType.LLM);
  });
  
  describe("run", () => {
    it("should process inputs and return generated content", async () => {
      const result = await task.run({
        mainQuery: "Summarize the following:",
        content: "This is test content to summarize.",
        options: { temperature: 0.7 }
      });
      
      expect(result).toHaveProperty("generatedContent");
      expect(result).toHaveProperty("metadata");
      expect(result.generatedContent).toContain("Summarize the following:");
      expect(result.generatedContent).toContain("This is test content to summarize.");
      expect(result.metadata).toHaveProperty("model");
      expect(result.metadata).toHaveProperty("prompt");
    });
    
    it("should handle mainQuery without content", async () => {
      const result = await task.run({
        mainQuery: "Generate a list of ideas",
        options: { temperature: 0.7 }
      });
      
      expect(result.generatedContent).toContain("Generate a list of ideas");
      expect(result.metadata.prompt).toBe("Generate a list of ideas");
    });
    
    it("should handle content without mainQuery", async () => {
      const result = await task.run({
        content: "Process this text",
        options: { temperature: 0.7 }
      });
      
      expect(result.generatedContent).toContain("Process this text");
      expect(result.metadata.prompt).toBe("Process this text");
    });
    
    it("should throw error when neither mainQuery nor content is provided", async () => {
      await expect(task.run({ options: { temperature: 0.7 } })).rejects.toThrow();
    });
  });
  
  describe("execute", () => {
    it("should resolve references and execute the task", async () => {
      // Setup execution context with reference values
      const context: ExecutionContext = {
        args: {
          query: "Analyze this text:"
        },
        taskOutputs: new Map([
          ["previous", { output: "Sample output from previous task." }]
        ])
      };
      
      // Execute task with context
      const result = await task.execute(context);
      
      // Verify results
      expect(result.generatedContent).toContain("Analyze this text:");
      expect(result.generatedContent).toContain("Sample output from previous task.");
      expect(result.metadata.prompt).toContain("Analyze this text:");
      expect(result.metadata.prompt).toContain("Sample output from previous task.");
    });
    
    it("should throw error when references cannot be resolved", async () => {
      // Setup execution context with missing references
      const context: ExecutionContext = {
        args: {},
        taskOutputs: new Map()
      };
      
      // Attempt to execute task
      await expect(task.execute(context)).rejects.toThrow();
    });
  });
});