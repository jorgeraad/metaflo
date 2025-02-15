import express from "express";
import { WorkflowValue } from "./model/workflow";
import { AiWorkflow } from "./model/ai_workflow";
import { LlmBlock, LlmPromptValue } from "./tasks/llm_task";

const app = express();
const port = 3000;

app.use(express.json());

app.get("/", async (req, res) => {
  const result = await runExample();

  res.send(result);
});

app.post("/process", (req, res) => {
  const data = req.body;

  res.json({ message: "Data processed successfully", data });
});

app.listen(port, () => {
  console.log(`Server is running at http://localhost:${port}`);
});

async function runExample() {
  const pagesVisited = ["Home", "About", "Contact"];
  const codeChanges = ["Added contact form", "Updated footer"];
  const initialPrompt =
    "Write an article about the pages you visited and the code changes you made.";
  const outlinePrompt =
    "Write an outline for the article about the pages you visited and the code changes you made.";
  const editorPrompt =
    "You are an editor for a tech blog. Your employee has submitted an article about the pages they visited and the code changes they made. Edit the article for clarity and conciseness.";

  const pagesVisitedValue: WorkflowValue = {
    id: "pagesVisited",
    description: "Pages visited",
    value: Promise.resolve(pagesVisited),
  };

  const codeChangesValue: WorkflowValue = {
    id: "codeChanges",
    description: "Code changes",
    value: Promise.resolve(codeChanges),
  };

  const initialPromptValue: LlmPromptValue = {
    id: "initialPrompt",
    description: "Initial prompt",
    value: Promise.resolve({
      prompt: initialPrompt,
    }),
  };

  const outlinePromptValue: LlmPromptValue = {
    id: "outlinePrompt",
    description: "Outline prompt",
    value: Promise.resolve({
      prompt: outlinePrompt,
    }),
  };

  const editorPromptValue: LlmPromptValue = {
    id: "editorPrompt",
    description: "Editor prompt",
    value: Promise.resolve({
      prompt: editorPrompt,
    }),
  };

  const finalArticleValue: WorkflowValue = {
    id: "finalArticle",
    description: "Final article",
    value: Promise.resolve({}),
  };

  const articleOutlineValue: WorkflowValue = {
    id: "articleOutline",
    description: "Article outline",
    value: Promise.resolve({}),
  };

  const articleDraftValue: WorkflowValue = {
    id: "articleDraft",
    description: "Article draft",
    value: Promise.resolve({}),
  };

  const workflow = new AiWorkflow(
    [pagesVisitedValue, codeChangesValue, initialPromptValue],
    [finalArticleValue],
    [
      new LlmBlock(
        "outline-generation-llm-block",
        outlinePromptValue,
        [pagesVisitedValue, codeChangesValue],
        [articleOutlineValue]
      ),
      new LlmBlock(
        "article-draft-generation-llm-block",
        initialPromptValue,
        [pagesVisitedValue, codeChangesValue, articleOutlineValue],
        [articleDraftValue]
      ),
      new LlmBlock(
        "article-final-draft-generation-llm-block",
        editorPromptValue,
        [articleDraftValue],
        [finalArticleValue]
      ),
    ]
  );

  await workflow.evaluate();

  return await workflow.outputs[0].value;
}
