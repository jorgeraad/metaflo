import express, { Request, Response, RequestHandler } from "express";
import { WorkflowFactory } from "./workflow_factory";
import * as path from "path";
import { ParamsDictionary } from "express-serve-static-core";
import { ParsedQs } from "qs";

const app = express();
const port = 3000;

app.use(express.json());

interface BlogPostInput {
  metadata: {
    id: string;
    description: string;
  };
  value: any;
}

const generateBlogPostInputs = async (): Promise<BlogPostInput[]> => {
  return [
    {
      metadata: {
        id: "input.code-changes",
        description: "Sample code changes"
      },
      value: await processJsonFile(path.join(__dirname, '../data/inputs/filtered/commits.json'))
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
        id: "input.repo-files",
        description: "Contents of all repository files"
      },
      value: await processJsonFile(path.join(__dirname, '../data/inputs/filtered/repo_files.json'))
    }
  ];
};

const handleBlogPostGeneration: RequestHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const userQuery = req.query.query;
    if (!userQuery || typeof userQuery !== 'string') {
      res.status(400).json({
        success: false,
        error: "Query parameter 'query' is required and must be a string"
      });
      return;
    }

    const workflowPath = path.join(__dirname, '../data/workflows/write_a_blog_post.json');
    const workflow = await WorkflowFactory.fromJson(workflowPath);
    const inputs = await generateBlogPostInputs();

    const result = await workflow.evaluate(inputs);
    res.json({
      success: true,
      data: result,
      userQuery // Including the query in the response for now
    });
  } catch (error) {
    console.error('Error executing blog post workflow:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'An unknown error occurred'
    });
  }
};

const handleSearch: RequestHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const query = req.query.q;

    if (!query || typeof query !== 'string') {
      res.status(400).json({
        error: "Invalid request",
        details: "Query parameter 'q' is required and must be a string"
      });
      return;
    }

    const workflowPath = path.join(__dirname, '../data/workflows/summarize_search_results.json');
    const workflow = await WorkflowFactory.fromJson(workflowPath);

    const inputs = [
      {
        metadata: {
          id: "search.user-query",
          description: "User's search query"
        },
        value: {
          query: query
        }
      }
    ];

    const results = await workflow.evaluate(inputs);
    res.json(results[0]);
  } catch (error) {
    console.error('Error executing search workflow:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'An unknown error occurred'
    });
  }
};

async function processJsonFile(filePath: string): Promise<object> {
  try {
    return require(filePath);
  } catch (error) {
    console.error('Error processing JSON file:', error);
    throw error;
  }
}

// Route handlers
app.get("/generate-blog", handleBlogPostGeneration);
app.get("/search", handleSearch);
app.post("/process", (req: Request, res: Response) => {
  const data = req.body;
  res.json({ message: "Data processed successfully", data });
});

app.listen(port, () => {
  console.log(`Server is running at http://localhost:${port}`);
});