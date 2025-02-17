import express, { Request, Response, RequestHandler } from "express";
import { WorkflowFactory } from "./workflow_factory";
import * as path from "path";
import { ParamsDictionary } from "express-serve-static-core";
import { ParsedQs } from "qs";

const app = express();
const port = 3000;

app.use(express.json());

app.get("/", async (req: Request, res: Response) => {
  const result = await runExample();
  res.send(result);
});

app.post("/process", (req: Request, res: Response) => {
  const data = req.body;
  res.json({ message: "Data processed successfully", data });
});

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

app.get("/search", handleSearch);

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
      value: await processJsonFile(path.join(__dirname, '../data/filtered/commits.json'))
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
        query: `Based on the provided code changes and web pages visited, create a detailed outline for a technical blog post. The outline should:
1. Focus on the technical implementation details and decisions
2. Include sections for background/context, implementation approach, challenges faced, and lessons learned
3. Structure the content to flow from high-level concepts to specific technical details
4. Identify areas where code examples would be beneficial
5. Consider the target audience of technical developers

Format the outline with clear hierarchical sections using numbers and bullets.`
      }
    },
    {
      metadata: {
        id: "search.query-prompt",
        description: "Instructions for search query generation"
      },
      value: {
        query: `Analyze the code changes and web pages to generate targeted search queries that will help enhance the blog post. Focus on:
1. Technical concepts and frameworks mentioned in the code
2. Best practices and patterns related to the implementation
3. Common challenges and solutions in similar implementations
4. Documentation and reference materials for the technologies used

Generate 3-5 specific search queries that would yield relevant technical documentation, examples, and discussions.`
      }
    },
    {
      metadata: {
        id: "blog.draft-query",
        description: "Instructions for draft generation"
      },
      value: {
        query: `Write a technical blog post draft that follows the provided outline and incorporates insights from the search results. The draft should:
1. Begin with a clear introduction that sets context and explains the technical problem being solved
2. Include relevant code snippets from the provided changes, properly explained
3. Discuss technical decisions and trade-offs made during implementation
4. Reference specific findings from the search results to support technical points
5. Maintain a technical tone while being accessible to other developers
6. Conclude with key takeaways and potential future improvements

Focus on technical accuracy and providing actionable insights for readers.`
      }
    },
    {
      metadata: {
        id: "blog.refinement-query",
        description: "Instructions for post refinement"
      },
      value: {
        query: `Refine the draft blog post to enhance its technical quality and readability. Focus on:
1. Technical accuracy and precision in explanations
2. Proper use of technical terminology
3. Logical flow between sections
4. Clear connections between concepts
5. Effective integration of code examples
6. Consistency in technical depth throughout the post

Additionally:
- Ensure all technical claims are supported by the search results or code
- Verify that code examples are properly contextualized
- Check that technical concepts build upon each other naturally
- Maintain the appropriate technical depth for the target audience`
      }
    },
    {
      metadata: {
        id: "blog.markdown-prompt",
        description: "Instructions for markdown conversion"
      },
      value: {
        query: `Convert the refined blog post to properly formatted markdown, ensuring:
1. Correct heading hierarchy (h1 for title, h2 for major sections, h3 for subsections)
2. Proper code block formatting with language-specific syntax highlighting
3. Appropriate use of markdown features for:
   - Technical term emphasis
   - Code snippets (inline and block)
   - Lists and nested lists
   - Links to references
   - Block quotes for important notes
4. Consistent formatting throughout the document
5. Clear visual hierarchy that enhances readability`
      }
    },
    {
      metadata: {
        id: "input.repo-files",
        description: "Contents of all repository files"
      },
      value: await processJsonFile(path.join(__dirname, '../data/filtered/repo_files.json'))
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

async function processJsonFile(filePath: string): Promise<object> {
  try {
    return require(filePath);
  } catch (error) {
    console.error('Error processing JSON file:', error);
    throw error;
  }
}