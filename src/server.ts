import express from "express";
import { WorkflowFactory } from "./workflow_factory";
import * as path from "path";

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
  const workflowPath = path.join(__dirname, 'tests/__fixtures__/data_0.json');
  const workflow = await WorkflowFactory.fromJson(workflowPath);

  // Create sample input values for the workflow
  const inputs = [
    {
      metadata: {
        id: "input.code-changes",
        description: "Sample code changes"
      },
      value: {
        changes: [
          {
            dateTime: "2025-02-06T15:00:00.000Z",
            commitMessage: "Added new AI feature",
            diff: [
              {
                fileName: "ai.ts",
                lineNumber: 23,
                replaced: {
                  original: "// TODO: Implement AI",
                  new: "const ai = new AI();"
                }
              }
            ]
          }
        ]
      }
    },
    {
      metadata: {
        id: "input.web-pages",
        description: "Sample web pages visited"
      },
      value: {
        webPages: [
          {
            dateTime: "2025-02-06T15:00:00.000Z",
            url: "https://docs.openai.com",
            description: "OpenAI documentation",
            content: "OpenAI provides powerful AI models..."
          }
        ]
      }
    },
    {
      metadata: {
        id: "outline.query",
        description: "Instructions for outline generation"
      },
      value: {
        query: "Generate an outline for a technical blog post about implementing AI features"
      }
    },
    {
      metadata: {
        id: "search.query-prompt",
        description: "Instructions for search query generation"
      },
      value: {
        query: "Generate a search query to find relevant technical documentation about AI implementation"
      }
    },
    {
      metadata: {
        id: "blog.draft-query",
        description: "Instructions for draft generation"
      },
      value: {
        query: "Write a draft blog post following the outline and incorporating the search results"
      }
    },
    {
      metadata: {
        id: "blog.refinement-query",
        description: "Instructions for post refinement"
      },
      value: {
        query: "Refine the draft blog post to improve clarity and technical accuracy"
      }
    },
    {
      metadata: {
        id: "blog.markdown-prompt",
        description: "Instructions for markdown conversion"
      },
      value: {
        query: "Convert the blog post to markdown format, ensuring proper heading hierarchy and code block formatting"
      }
    },
    {
      metadata: {
        id: "input.repo-files",
        description: "Contents of all repository files"
      },
      value: {
        files: [
          {
            path: "src/example.ts",
            content: "// Sample repository file content"
          }
        ]
      }
    }
  ];

  // Run the workflow and return the result
  try {
    const result = await workflow.evaluate(inputs);
    return result;
  } catch (error) {
    console.error('Error executing workflow:', error);
    return { error: error instanceof Error ? error.message : 'An unknown error occurred' };
  }
}
